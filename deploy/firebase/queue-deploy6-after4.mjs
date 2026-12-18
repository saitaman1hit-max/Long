import { open, unlink, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { saveJSON } from './bank-preparation-files.mjs';
const expectedPid=Number(process.argv[2]), startedAfter=Date.parse(process.argv[3]);
if(!Number.isInteger(expectedPid)||!Number.isFinite(startedAfter))throw Error('Thiếu danh tính tiến trình Deploy 4.');
const root=resolve('.data/question-sources/vnhsge/prepared'), queuePath=join(root,'.deploy6-queue.lock'), statePath=join(root,'deploy6-queue.json');
const queue=await open(queuePath,'wx');await queue.writeFile(JSON.stringify({pid:process.pid,previous_pid:expectedPid,at:new Date().toISOString()}));
const delay=ms=>new Promise(done=>setTimeout(done,ms));
try{
 await saveJSON(statePath,{status:'waiting',previous:'deploy4',next:'deploy6',limit_usd:.42,at:new Date().toISOString()});
 const deadline=Date.now()+24*60*60*1000;
 while(true){
  try{const lock=JSON.parse(await readFile(join(root,'.deepseek-job.lock'),'utf8'));if(lock.pid!==expectedPid)break;
   try{process.kill(expectedPid,0)}catch(e){if(e.code==='ESRCH')throw Error('Tiến trình Deploy 4 dừng bất thường, cần đối chiếu.');throw e}
   if(Date.now()>=deadline)throw Error('Chờ quá 24 giờ.'); await delay(15000);
  }catch(e){if(e.code==='ENOENT')break;throw e}
 }
 const stop=JSON.parse(await readFile(join(root,'last-stop-deploy4.json'),'utf8'));
 const budget=JSON.parse(await readFile(join(root,'deploy4-answers-budget.json'),'utf8'));
 if(Date.parse(stop.at)<startedAfter||stop.pending||budget.pending||!(['budget_limit','balance_or_budget'].includes(stop.stopped)||stop.stopped===''&&stop.remaining_usd<=0))
  throw Error('Deploy 4 chưa xác nhận hết hạn mức hoặc còn lượt chưa đối chiếu; không chuyển.');
 const budget6Path=join(root,'deploy6-budget.json');
 try{const budget6=JSON.parse(await readFile(budget6Path,'utf8'));if(budget6.key_id!=='deploy6'||budget6.limit_usd!==.42||budget6.pending)throw Error('Sổ Deploy 6 cần kiểm tra.');}
 catch(e){if(e.code!=='ENOENT')throw e;await saveJSON(budget6Path,{version:'deepseek-bank-budget-v1',key_id:'deploy6',limit_usd:.42,accounted_usd:0,requests:[]});}
 // The merge process may briefly hold the shared lock when Deploy 4 stops.
 for(let attempt=0;attempt<120;attempt++){
  try{await readFile(join(root,'.deepseek-job.lock'));await delay(5000);continue}catch(e){if(e.code!=='ENOENT')throw e}
  await saveJSON(statePath,{status:'running',previous:'deploy4',current:'deploy6',limit_usd:.42,at:new Date().toISOString()});
  const child=spawn(process.execPath,['deploy/firebase/process-vnhsge-deepseek.mjs','--key','deploy6','--rounds','5000','--limit','28','--batch-size','4'],{cwd:process.cwd(),stdio:'inherit',windowsHide:true});
  const code=await new Promise((done,reject)=>{child.once('error',reject);child.once('close',done)});
  if(code===0){const result=JSON.parse(await readFile(join(root,'last-stop-deploy6.json'),'utf8'));await saveJSON(statePath,{status:'stopped',current:'deploy6',result,at:new Date().toISOString()});break;}
  try{await readFile(join(root,'.deepseek-job.lock'));await delay(5000);continue}catch(e){if(e.code!=='ENOENT')throw e}
  throw Error('Tiến trình Deploy 6 dừng lỗi; cần kiểm tra.');
 }
}catch(error){await saveJSON(statePath,{status:'needs_attention',error:error.message,at:new Date().toISOString()});throw error;}
finally{await queue.close();await unlink(queuePath);}
