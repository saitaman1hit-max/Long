import { open, unlink, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadPreparation, optionalJSON, saveJSON, saveStates, writeProgress } from './bank-preparation-files.mjs';
import { runPreparationBatch } from './bank-free-batch.mjs';
import { processorRequest } from './bank-processor-client.mjs';
import { requestClassification } from './bank-remote-retry.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
const rounds = Number(option('--rounds', '1'));
const freePool = args.includes('--free-pool');
if (!Number.isInteger(rounds) || rounds < 1 || rounds > 5000) throw Error('Invalid rounds');
const context = await loadPreparation(option('--directory', '.data/question-sources/vnhsge/prepared'));
// Shared with the paid runner: only one job can update the local bank at a time.
const lockPath = join(context.root, '.deepseek-job.lock');
let lock;
try { lock = await open(lockPath, 'wx'); await lock.writeFile(JSON.stringify({ pid: process.pid, provider: 'tokenrouter-free' })); }
catch (error) { if (error.code === 'EEXIST') throw Error('Đã có tiến trình xử lý ngân hàng đang chạy.'); throw error; }
try {
  const info = await processorRequest('/api/bank-info', { provider: freePool ? 'free-quota' : 'tokenrouter' }, 45000);
  if (info.status !== 200 || (freePool ? !info.body.workers_ai?.available && !info.body.groq?.available :
      !info.body.authenticated || !info.body.free_models?.includes('deepseek/deepseek-v4.1-flash-1214-free'))) {
    throw Error('TokenRouter chưa xác thực hoặc chưa cấp quyền mô hình miễn phí 1214.');
  }
  const cursorPath = join(context.root, freePool ? 'free-pool-cursor.json' : 'tokenrouter-cursor.json');
  const cursor = await optionalJSON(cursorPath, {});
  let lastStage = cursor.stage || 'scope', lastSubject = cursor.last_subject || '', stopped = '', touched = 0;
  const empty = new Set();
  for (let round = 1; round <= rounds; round++) {
    const stage = option('--stage', '') || (lastStage === 'forms' ? 'scope' : 'forms');
    const result = await runPreparationBatch(context, { mode: freePool ? 'free-pool' : 'tokenrouter-free', stage, continueTransient: true,
      limit: Number(option('--limit', '28')), batchSize: Number(option('--batch-size', '4')), startAfter: lastSubject,
      services: { classify: async (_, content) => {
        const input = JSON.parse(content[0].text);
        return requestClassification(() => processorRequest('/api/bank-classify', { ...input, provider: freePool ? 'free-pool' : 'tokenrouter' }, 200_000)
          .catch(() => { throw Object.assign(Error('Không kết nối được TokenRouter.'), { status: 503 }); }));
      } }, onCheckpoint: async items => { await saveStates(context, items); await writeProgress(context); },
    });
    touched += result.questions_touched; lastStage = stage; lastSubject = result.last_subject;
    await saveJSON(cursorPath, { stage, last_subject: lastSubject });
    await saveJSON(join(context.root, 'last-batch.json'), result);
    await appendFile(join(context.root, 'batch-history.ndjson'), JSON.stringify({ at: new Date().toISOString(), ...result }) + '\n');
    const progress = await writeProgress(context);
    console.log(JSON.stringify({ round, stage, questions: result.questions_touched, stopped: result.stopped, totals: progress.totals }));
    if (result.stopped) { stopped = result.stopped; break; }
    if (!result.questions_touched) empty.add(stage); else empty.delete(stage);
    if (option('--stage', '') && !result.questions_touched || empty.size === 2) { stopped = 'no_more_eligible_questions'; break; }
  }
  console.log(JSON.stringify({ stopped, processed_in_run: touched, totals: (await writeProgress(context)).totals }));
} finally { await lock.close(); await unlink(lockPath); }
