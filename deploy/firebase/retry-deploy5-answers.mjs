import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const root=resolve('.data/question-sources/vnhsge/prepared');
let retries=0;
while(retries<=3){
 const child=spawn(process.execPath,['deploy/firebase/process-vnhsge-answers5.mjs','--ready-candidates','--batch-size','3'],{cwd:process.cwd(),stdio:'inherit',windowsHide:true});
 const code=await new Promise((done,reject)=>{child.once('error',reject);child.once('close',done)});
 let budget,progress;try {budget=JSON.parse(await readFile(root+'/deploy5-answers-budget.json','utf8'));progress=JSON.parse(await readFile(root+'/deploy5-answers-progress.json','utf8'));}catch{console.log('Không đọc được trạng thái; dừng.');break;}
 if(code!==0 || budget.pending || progress.stopped!=='provider_error' || budget.accounted_usd>=budget.limit_usd){console.log(JSON.stringify({status:'stopped',exit:code,reason:progress.stopped,pending:!!budget.pending}));break;}
 if(retries++===3){console.log(JSON.stringify({status:'stopped',reason:'repeated_provider_error'}));break;}
 console.log(JSON.stringify({status:'retrying',attempt:retries,delay_seconds:20}));
 await new Promise(done=>setTimeout(done,20000));
}
