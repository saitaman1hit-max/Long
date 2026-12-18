import { open, unlink, mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadPreparation, saveJSON } from './bank-preparation-files.mjs';
import { checkedAIAnswer, sourceFingerprint } from './bank-preparation.mjs';
import { answerValue } from './ai-quality.js';
import { processorRequest } from './bank-processor-client.mjs';

const root='.data/question-sources/vnhsge/prepared';
const context=await loadPreparation(root);
const directory=join(root,'answers-groq'); await mkdir(directory,{recursive:true});
const lockPath=join(root,'.groq-answers.lock');
const lock=await open(lockPath,'wx'); await lock.writeFile(JSON.stringify({pid:process.pid,task:'groq-free-answer-verification'}));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try {
 const done=new Set((await readdir(directory)).filter(name=>name.endsWith('.json')).map(name=>name.slice(0,-5)));
 const rows=context.items.filter(({row,state})=>!done.has(row.id) && state.classification.status==='verified' &&
  state.display.status==='ready' && state.answer.status==='pending' && answerValue(row.kind,row.answer) &&
  row.prompt?.trim() && !row.question_images?.length && !row.missing_images?.length && Array.isArray(row.items) &&
  row.items.length===(row.kind==='short'?0:4) && row.prompt.length<=12000 && row.items.every(v=>typeof v==='string'&&v.length<=4000));
 let processed=0, verified=0, conflict=0, unresolved=0, quotaRetries=0, stop='complete';
 for (const {row} of rows) {
   const request={provider:'groq-free',task:'verify-answers',subject:row.subject,
    questions:[{id:1,kind:row.kind,content:{prompt:row.prompt,items:row.items}}]};
   let response;
   try { response=await processorRequest('/api/bank-classify',request,120000); }
   catch(error) { stop='connection_error'; console.log(JSON.stringify({stop,message:error.message})); break; }
   if(response.status===429 && quotaRetries++<2){ console.log(JSON.stringify({status:'free_limit_wait',processed})); await delay(60000); continue; }
   if(response.status!==200){stop=response.status===429?'free_quota':'provider_error'; console.log(JSON.stringify({stop,http:response.status,message:response.body?.error}));break;}
   quotaRetries=0;
   const answer=response.body.answers?.find(item=>item.id===1);
   const proposed=answerValue(row.kind,answer?.answer), original=answerValue(row.kind,row.answer);
   const status=checkedAIAnswer(row,answer)?'verified':proposed && proposed!==original?'conflict':'unresolved';
   const record={version:'groq-free-answer-review-v1',id:row.id,source_fingerprint:sourceFingerprint(row),subject:row.subject,
    status,source_answer:row.answer,provider:'groq-free',at:new Date().toISOString(),
    ...(status==='verified'?{answer:proposed,explanation:answer.explanation,quality:answer.quality}:
      status==='conflict'?{proposed_answer:proposed,explanation:answer.explanation,quality:answer.quality}:{})};
   await saveJSON(join(directory,row.id+'.json'),record);processed++;if(status==='verified')verified++;else if(status==='conflict')conflict++;else unresolved++;
   await saveJSON(join(root,'groq-answers-progress.json'),{processed,verified,conflict,unresolved,status:'running',updated:new Date().toISOString()});
   console.log(JSON.stringify({processed,verified,conflict,unresolved}));
   await delay(2000);
 }
 await saveJSON(join(root,'groq-answers-progress.json'),{processed,verified,conflict,unresolved,status:'stopped',stop,updated:new Date().toISOString()});
 console.log(JSON.stringify({processed,verified,conflict,unresolved,stop}));
} finally {await lock.close();await unlink(lockPath);}
