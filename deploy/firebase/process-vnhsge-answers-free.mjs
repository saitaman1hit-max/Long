import { open, unlink, mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadPreparation, saveJSON } from './bank-preparation-files.mjs';
import { checkedAIAnswer, sourceFingerprint } from './bank-preparation.mjs';
import { answerValue } from './ai-quality.js';
import { processorRequest } from './bank-processor-client.mjs';

const root='.data/question-sources/vnhsge/prepared';
const gemini = process.argv.includes('--gemini1');
const limitIndex = process.argv.indexOf('--limit');
const runLimit = limitIndex < 0 ? Infinity : Number(process.argv[limitIndex + 1]);
if (!(runLimit === Infinity || Number.isSafeInteger(runLimit) && runLimit > 0)) throw Error('Invalid limit');
const context=await loadPreparation(root);
const directory=join(root,'answers-groq'); await mkdir(directory,{recursive:true});
const lockPath=join(root,'.free-answers.lock');
const lock=await open(lockPath,'wx'); await lock.writeFile(JSON.stringify({pid:process.pid,task:'free-answer-verification'}));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try {
 const done=new Set((await readdir(directory)).filter(name=>name.endsWith('.json')).map(name=>name.slice(0,-5)));
 const otherDone = new Set();
 for (const name of await readdir(join(root,'answers4')).catch(()=>[])) {
  if (!name.endsWith('.json')) continue;
  try { const record=JSON.parse(await readFile(join(root,'answers4',name),'utf8')); if (['verified','conflict'].includes(record.status)) otherDone.add(record.id); } catch {}
 }
 const rows=context.items.filter(({row,state})=>!otherDone.has(row.id) &&!done.has(row.id) && state.classification.status==='verified' &&
  state.display.status==='ready' && state.answer.status==='pending' && answerValue(row.kind,row.answer) &&
  row.prompt?.trim() && !row.question_images?.length && !row.missing_images?.length && Array.isArray(row.items) &&
  row.items.length===(row.kind==='short'?0:4) && row.prompt.length<=12000 && row.items.every(v=>typeof v==='string'&&v.length<=4000))
  .sort((a,b)=>{const priority={'Toán':0,'Vật lý':1,'Hóa học':2}; return (priority[a.row.subject]??3)-(priority[b.row.subject]??3);});
 let processed=0, verified=0, conflict=0, unresolved=0, quotaRetries=0, transientFailures=0, stop='complete';
 let mode=gemini?'gemini1-answer':'free-answer-mixed';
 for (const {row} of rows) {
   if (processed >= runLimit) { stop='limit'; break; }
   const request={provider:mode,task:'verify-answers',subject:row.subject,
    questions:[{id:1,kind:row.kind,content:{prompt:row.prompt,items:row.items}}]};
   let response;
   try { response=await processorRequest('/api/bank-classify',request,120000); }
   catch(error) { stop='connection_error'; console.log(JSON.stringify({stop,message:error.message})); break; }
   if (gemini) {
     for (let retry = 0; retry < 3 && response.status === 502; retry++) {
       console.log(JSON.stringify({status:'gemini_retry',retry:retry+1,processed}));
       await delay(5000 * (retry + 1));
       try { response=await processorRequest('/api/bank-classify',request,120000); }
       catch(error) { stop='connection_error'; console.log(JSON.stringify({stop,message:error.message})); break; }
     }
     if (stop === 'connection_error') break;
     if (response.status === 502 && !response.body?.upstream_status) {
       const record={version:'free-mixed-answer-review-v1',id:row.id,source_fingerprint:sourceFingerprint(row),
        subject:row.subject,status:'unresolved',source_answer:row.answer,provider:mode,at:new Date().toISOString()};
       await saveJSON(join(directory,row.id+'.json'),record);
       processed++; unresolved++;
       await saveJSON(join(root,'free-answers-progress.json'),{processed,verified,conflict,unresolved,status:'running',updated:new Date().toISOString()});
       console.log(JSON.stringify({subject:row.subject,processed,verified,conflict,unresolved}));
       continue;
     }
   }
   if (response.status===429 && gemini) { stop='free_quota'; break; }
   if (gemini && response.status!==200) { stop='provider_error'; console.log(JSON.stringify({stop,http:response.status,message:response.body?.error})); break; }
   if (response.status===429 && quotaRetries++<2) {
     try {
       const probe=await processorRequest('/api/bank-info',{provider:'free-quota'},45000);
       const w=probe.body.workers_ai?.available===true, g=probe.body.groq?.available===true;
       const next=w&&g?'free-answer-mixed':w?'workers-answer-free':g?'groq-free':'';
       if(next && next!==mode){ mode=next; console.log(JSON.stringify({status:'switch_free_service',mode,processed})); continue; }
     } catch {}
     console.log(JSON.stringify({status:'free_limit_wait',processed})); await delay(60000); continue;
   }
   if(response.status===502 && mode==='free-answer-mixed' && /Workers AI/.test(response.body?.error || '')){
     mode='groq-free'; console.log(JSON.stringify({status:'switch_free_service',mode,reason:'workers_invalid_output',processed})); continue;
   }
   if(response.status===502 && mode==='free-answer-mixed' && /Groq/.test(response.body?.error || '')){
     mode='workers-answer-free'; console.log(JSON.stringify({status:'switch_free_service',mode,reason:'groq_invalid_output',processed})); continue;
   }
   if([502,503,504].includes(response.status) && transientFailures++<3){
     console.log(JSON.stringify({status:'temporary_failure',http:response.status,mode,processed})); await delay(5000); continue;
   }
   if(response.status!==200){stop=response.status===429?'free_quota':'provider_error'; console.log(JSON.stringify({stop,http:response.status,message:response.body?.error}));break;}
   quotaRetries=0; transientFailures=0;
   const answer=response.body.answers?.find(item=>item.id===1);
   const proposed=answerValue(row.kind,answer?.answer), original=answerValue(row.kind,row.answer);
   const status=checkedAIAnswer(row,answer)?'verified':proposed && proposed!==original?'conflict':'unresolved';
   const record={version:'free-mixed-answer-review-v1',id:row.id,source_fingerprint:sourceFingerprint(row),subject:row.subject,
    status,source_answer:row.answer,provider:mode,at:new Date().toISOString(),
    ...(status==='verified'?{answer:proposed,explanation:answer.explanation,quality:answer.quality}:
      status==='conflict'?{proposed_answer:proposed,explanation:answer.explanation,quality:answer.quality}:{})};
   await saveJSON(join(directory,row.id+'.json'),record);processed++;if(status==='verified')verified++;else if(status==='conflict')conflict++;else unresolved++;
   await saveJSON(join(root,'free-answers-progress.json'),{processed,verified,conflict,unresolved,status:'running',updated:new Date().toISOString()});
   console.log(JSON.stringify({subject:row.subject,processed,verified,conflict,unresolved}));
   await delay(2000);
 }
 await saveJSON(join(root,'free-answers-progress.json'),{processed,verified,conflict,unresolved,status:'stopped',stop,updated:new Date().toISOString()});
 console.log(JSON.stringify({processed,verified,conflict,unresolved,stop}));
} finally {await lock.close();await unlink(lockPath);}
