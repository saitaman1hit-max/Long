import { open, unlink, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { loadPreparation, optionalJSON, saveJSON, saveStates, writeProgress } from './bank-preparation-files.mjs';
import { runPreparationBatch } from './bank-free-batch.mjs';
import { processorRequest } from './bank-processor-client.mjs';
import { allowedBankBudgetUSD, reserveRequest, settleRequest, remainingBudget } from './bank-budget.mjs';

const args = process.argv.slice(2);
const option = (name, fallback = '') => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
const keyId = option('--key', 'deploy1');
if (!['deploy1', 'deploy2', 'deploy3', 'deploy4', 'deploy6'].includes(keyId)) throw Error('Khóa phân loại không hợp lệ.');
const context = await loadPreparation(option('--directory', '.data/question-sources/vnhsge/prepared'));
const budgetName = keyId === 'deploy1' ? 'deepseek-budget.json' : keyId === 'deploy4' ? 'deploy4-answers-budget.json' : keyId + '-budget.json';
const budgetFile = join(context.root, budgetName);
const progressOptions = { budgetName };
const lockPath = join(context.root, '.deepseek-job.lock');
let lock;
try { lock = await open(lockPath, 'wx'); await lock.writeFile(JSON.stringify({ pid: process.pid })); }
catch (error) { if (error.code === 'EEXIST') throw Error('Đã có đợt DeepSeek đang chạy; không mở đợt trả phí thứ hai.'); throw error; }
const accountLockPath = join(context.root, '.deploy6-account.lock');
let accountLock;
if (keyId === 'deploy6') {
  try { accountLock = await open(accountLockPath, 'wx'); await accountLock.writeFile(JSON.stringify({ pid: process.pid, task: 'classification' })); }
  catch (error) { await lock.close(); await unlink(lockPath); throw Error('Deploy 6 đang có tác vụ khác; không dùng chung ngân sách đồng thời.'); }
}
try {
  const info = await processorRequest('/api/bank-info', { key_id: keyId }, 30_000);
  if (info.status !== 200 || !info.body.model_available) throw Error(info.body.error || 'Khóa hoặc mô hình DeepSeek mới chưa sẵn sàng.');
  if (info.body.account.available === false) throw Error('DeepSeek mới không còn số dư.');
  const ledger = await optionalJSON(budgetFile, { version: 'deepseek-bank-budget-v1', limit_usd: keyId === 'deploy6' ? 0.42 : allowedBankBudgetUSD,
    accounted_usd: 0, requests: [], opening_balance: info.body.account });
  if (ledger.limit_usd > (keyId === 'deploy6' ? 0.42 : allowedBankBudgetUSD) || ledger.limit_usd <= 0 || !Number.isFinite(ledger.accounted_usd)) throw Error('Invalid saved budget');
  if (ledger.pending) throw Error('Cần đối chiếu chi phí của yêu cầu trước trước khi chạy tiếp.');
  if (ledger.provider && ledger.provider !== info.body.provider && ledger.accounted_usd > 0) throw Error('Nhà cung cấp thay đổi; cần đối chiếu sổ chi phí trước khi chạy.');
  if (ledger.key_id && ledger.key_id !== keyId) throw Error('Sổ ngân sách không khớp khóa.');
  ledger.key_id = keyId; ledger.provider = info.body.provider; ledger.model = info.body.model; ledger.balance = info.body.account;
  await saveJSON(budgetFile, ledger);
  const cursor = await optionalJSON(join(context.root, 'deepseek-cursor.json'), {});
  const rounds = Number(option('--rounds', '1'));
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 5000) throw Error('Invalid rounds');
  let stopped = '', lastSubject = cursor.last_subject, lastStage = cursor.stage || 'scope', processedTotal = 0;
  const emptyStages = new Set();
  for (let round = 0; round < rounds && remainingBudget(ledger) > 0; round++) {
    const stage = option('--stage') || (lastStage === 'forms' ? 'scope' : 'forms');
    let requests = 0;
    const result = await runPreparationBatch(context, { mode: 'deepseek-v4.1', stage, continueTransient: true,
      limit: Number(option('--limit', '8')), batchSize: Number(option('--batch-size', '4')), startAfter: lastSubject,
      services: { classify: async (_, content) => {
        const input = JSON.parse(content[0].text), id = randomUUID();
        const remaining = reserveRequest(ledger, id);
        await saveJSON(budgetFile, ledger);
        requests++;
        let response;
        try { response = await processorRequest('/api/bank-classify', { ...input, key_id: keyId, request_id: id, max_cost_usd: remaining }); }
        catch (error) { throw Object.assign(Error('Chưa nhận được biên nhận DeepSeek; đã giữ ngân sách để đối chiếu.'), { status: 503 }); }
        if (response.body.billing) settleRequest(ledger, id, response.body.billing);
        else if ([400, 401, 403, 413, 429].includes(response.status)) { delete ledger.pending; }
        // Never release a reservation for an unknown paid response.
        await saveJSON(budgetFile, ledger);
        if (response.status !== 200) throw Object.assign(Error(response.body.error || 'DeepSeek chưa phân loại được.'), {
          status: response.status, stopReason: response.body.stop_reason,
          safeToContinue: Boolean(response.body.billing && response.body.billing.uncertain === false && !ledger.pending) });
        return response.body;
      } }, onCheckpoint: async items => { await saveStates(context, items); await writeProgress(context, progressOptions); } });
    processedTotal += result.questions_touched;
    lastStage = stage; lastSubject = result.last_subject;
    await saveJSON(join(context.root, 'deepseek-cursor.json'), { stage, last_subject: lastSubject });
    const summary = { ...result, remote_requests: requests, accounted_usd: ledger.accounted_usd,
      remaining_budget_usd: remainingBudget(ledger), round: round + 1 };
    await saveJSON(join(context.root, 'last-batch.json'), summary);
    await appendFile(join(context.root, 'batch-history.ndjson'), JSON.stringify({ at: new Date().toISOString(), ...summary }) + '\n');
    await writeProgress(context, progressOptions);
    console.log(JSON.stringify({ round: round + 1, stage, questions: result.questions_touched,
      accounted_usd: ledger.accounted_usd, remaining_usd: remainingBudget(ledger), stopped: result.stopped }));
    if (result.stopped) { stopped = result.stopped; break; }
    if (!result.questions_touched) emptyStages.add(stage); else emptyStages.delete(stage);
    if (option('--stage') && !result.questions_touched || emptyStages.size === 2) { stopped = 'no_more_eligible_questions'; break; }
  }
  const progress = await writeProgress(context, progressOptions);
  await saveJSON(join(context.root, 'last-stop-' + keyId + '.json'), { key_id: keyId, stopped, processed_in_run: processedTotal,
    budget_usd: ledger.limit_usd, accounted_usd: ledger.accounted_usd, remaining_usd: remainingBudget(ledger),
    pending: Boolean(ledger.pending), at: new Date().toISOString() });
  console.log(JSON.stringify({ stopped, processed_in_run: processedTotal, budget_usd: ledger.limit_usd,
    accounted_usd: ledger.accounted_usd, remaining_usd: remainingBudget(ledger), totals: progress.totals }, null, 2));
} finally {
  if (accountLock) { await accountLock.close(); await unlink(accountLockPath); }
  await lock.close(); await unlink(lockPath);
}
