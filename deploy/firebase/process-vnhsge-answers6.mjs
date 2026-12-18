import { open, unlink, mkdir, appendFile, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { loadPreparation, optionalJSON, saveJSON } from './bank-preparation-files.mjs';
import { checkedAIAnswer, sourceFingerprint } from './bank-preparation.mjs';
import { answerValue } from './ai-quality.js';
import { reserveRequest, settleRequest, remainingBudget } from './bank-budget.mjs';
import { processorRequest } from './bank-processor-client.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
const limit = Number(option('--limit', '100000'));
const batchSize = Number(option('--batch-size', '3'));
const readyCandidatesOnly = args.includes('--ready-candidates');
if (!Number.isInteger(limit) || limit < 1 || !Number.isInteger(batchSize) || batchSize < 1 || batchSize > 4) throw Error('Invalid batch options');
const context = await loadPreparation(option('--directory', '.data/question-sources/vnhsge/prepared'));
const outputDir = join(context.root, 'answers4');
await mkdir(outputDir, { recursive: true });
const lockPath = join(context.root, '.deploy6-answers.lock');
const lock = await open(lockPath, 'wx');
await lock.writeFile(JSON.stringify({ pid: process.pid, task: 'answer-verification' }));
const accountLockPath = join(context.root, '.deploy6-account.lock');
let accountLock;
try { accountLock = await open(accountLockPath, 'wx'); await accountLock.writeFile(JSON.stringify({ pid: process.pid, task: 'answer-verification' })); }
catch (error) { await lock.close(); await unlink(lockPath); throw Error('Deploy 6 đang có tác vụ khác; không dùng chung ngân sách đồng thời.'); }
try {
  const info = await processorRequest('/api/bank-info', { key_id: 'deploy6' }, 30000);
  if (info.status !== 200 || !info.body.model_available) throw Error(info.body.error || 'Mô hình Deploy 6 chưa sẵn sàng.');
  const file = join(context.root, 'deploy6-budget.json');
  const ledger = await optionalJSON(file, { version: 'deploy6-answer-budget-v1', key_id: 'deploy6', limit_usd: 0.42,
    accounted_usd: 0, requests: [], provider: info.body.provider, model: info.body.model });
  if (ledger.key_id !== 'deploy6' || ledger.limit_usd !== 0.42 || !Number.isFinite(ledger.accounted_usd) || ledger.pending) throw Error('Sổ Deploy 6 không hợp lệ hoặc cần đối chiếu.');
  await saveJSON(file, ledger);
  const done = new Set((await readdir(outputDir)).filter(name => name.endsWith('.json')).map(name => name.slice(0, -5)));
  const previous = { processed: 0, verified: 0, conflict: 0, unresolved: 0 };
  for (const id of done) {
    const item = JSON.parse(await readFile(join(outputDir, id + '.json'), 'utf8'));
    if (Object.hasOwn(previous, item.status) && item.status !== 'processed') { previous.processed++; previous[item.status]++; }
  }
  async function saveProgress(summary) {
    await saveJSON(join(context.root, 'deploy6-answers-progress.json'), summary);
    const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mindclock · Kiểm tra đáp án Deploy 6</title><style>body{font:16px system-ui;max-width:850px;margin:30px auto;padding:0 18px;line-height:1.6;background:#f8f5ff;color:#25324a}section{background:white;border-radius:18px;padding:22px;margin:15px 0}strong{color:#5445a8}</style>
<h1>Kiểm tra đáp án · Deploy 6</h1><section>Đã xử lý: <strong>${summary.processed}</strong> · Đồng thuận và khớp đáp án nguồn: <strong>${summary.verified}</strong> · Bất đồng với nguồn: <strong>${summary.conflict}</strong> · Chưa xác định: <strong>${summary.unresolved}</strong></section>
<section>Chi phí đã ghi nhận: <strong>${summary.accounted_usd.toFixed(6)} / 0,42 USD</strong> · Trạng thái: ${summary.status === 'running' ? 'đang chạy' : 'đã dừng (' + summary.stopped + ')'}<br>Cập nhật: ${summary.updated}</section>
<p>AI giải hai lượt độc lập, sau đó mới so với đáp án nguồn; kết quả đồng thuận vẫn có thể sai. Kết quả được lưu riêng và ghép sau khi đợt phân loại đang chạy kết thúc. Tải lại trang để cập nhật.</p></html>`;
    await writeFile(join(context.root, 'DEPLOY6-TIEN-DO.html'), html);
  }
  const subjects = [...new Set(context.items.map(item => item.row.subject))];
  const queues = new Map(subjects.map(subject => [subject, context.items.filter(({ row, state }) => row.subject === subject &&
    !done.has(row.id) && state.classification.status === 'verified' && state.display.status === 'ready' && state.answer.status === 'pending' && (!readyCandidatesOnly ||
      state.classification.status === 'verified' && state.display.status === 'ready') && answerValue(row.kind, row.answer) && row.prompt?.trim() &&
    !row.question_images?.length && !row.missing_images?.length && !state.display.issues.includes('external_atlas_required') &&
    !state.display.issues.includes('choices_need_review') && Array.isArray(row.items) &&
    row.items.length === (row.kind === 'short' ? 0 : 4) && row.prompt.length <= 12000 && row.items.every(v => typeof v === 'string' && v.length <= 4000))]));
  const totals = { ...previous }; let processedInRun = 0;
  let stopped = '', cursor = 0, empty = 0;
  while (processedInRun < limit && remainingBudget(ledger) > 0 && empty < subjects.length) {
    const subject = subjects[cursor++ % subjects.length], queue = queues.get(subject);
    const selected = queue.splice(0, Math.min(batchSize, limit - processedInRun));
    if (!selected.length) { empty++; continue; }
    empty = 0;
    const questions = selected.map(({ row }, index) => ({ id: index + 1, kind: row.kind, content: { prompt: row.prompt, items: row.items } }));
    const id = randomUUID(), remaining = reserveRequest(ledger, id);
    await saveJSON(file, ledger);
    let response;
    try { response = await processorRequest('/api/bank-classify', { task: 'verify-answers', key_id: 'deploy6', subject, questions,
      request_id: id, max_cost_usd: remaining }, 150000); }
    catch { stopped = 'receipt_missing'; break; }
    if (response.body.billing) settleRequest(ledger, id, response.body.billing);
    else if ([400, 401, 403, 413, 429].includes(response.status)) delete ledger.pending;
    await saveJSON(file, ledger);
    if (response.status !== 200) { stopped = /chưa có quyền/i.test(response.body.error || '') ? 'provider_auth' : response.body.stop_reason || 'provider_error'; console.log(JSON.stringify({ status:'provider_failure', http:response.status, message:response.body.error || '', stop_reason:stopped })); break; }
    for (const [index, { row }] of selected.entries()) {
      const answer = response.body.answers?.find(item => item.id === index + 1);
      const proposed = answerValue(row.kind, answer?.answer), original = answerValue(row.kind, row.answer);
      const status = checkedAIAnswer(row, answer) ? 'verified' : proposed && proposed !== original ? 'conflict' : 'unresolved';
      const record = { version: 'deploy6-answer-review-v1', id: row.id, source_fingerprint: sourceFingerprint(row),
        subject: row.subject, status, source_answer: row.answer, at: new Date().toISOString(),
        ...(status === 'verified' ? { answer: proposed, explanation: answer.explanation, quality: answer.quality } :
          status === 'conflict' ? { proposed_answer: proposed, explanation: answer.explanation, quality: answer.quality } : {}) };
      await saveJSON(join(outputDir, row.id + '.json'), record);
      totals.processed++; processedInRun++; totals[status]++;
    }
    const summary = { ...totals, accounted_usd: ledger.accounted_usd, remaining_usd: remainingBudget(ledger),
      key_id: 'deploy6', status: 'running', updated: new Date().toISOString() };
    await saveProgress(summary);
    await appendFile(join(context.root, 'deploy6-answers-history.ndjson'), JSON.stringify(summary) + '\n');
    console.log(JSON.stringify({ subject, ...summary }));
  }
  if (!stopped) stopped = remainingBudget(ledger) <= 0 ? 'budget_limit' : empty >= subjects.length ? 'no_more_eligible_questions' : 'limit';
  const summary = { ...totals, accounted_usd: ledger.accounted_usd, remaining_usd: remainingBudget(ledger),
    key_id: 'deploy6', status: 'stopped', stopped, updated: new Date().toISOString() };
  await saveProgress(summary);
  console.log(JSON.stringify(summary));
} finally { await accountLock.close(); await unlink(accountLockPath); await lock.close(); await unlink(lockPath); }
