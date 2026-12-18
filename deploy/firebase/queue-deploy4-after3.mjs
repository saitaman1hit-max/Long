import { open, unlink, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { saveJSON } from './bank-preparation-files.mjs';

const args = process.argv.slice(2);
const expectedPid = Number(args[0]);
const startedAfter = Date.parse(args[1]);
if (!Number.isInteger(expectedPid) || expectedPid < 1 || !Number.isFinite(startedAfter)) throw Error('Missing previous job identity');
const root = resolve('.data/question-sources/vnhsge/prepared');
const queuePath = join(root, '.deploy4-classification-queue.lock');
const queueState = join(root, 'deploy4-classification-queue.json');
const lock = await open(queuePath, 'wx');
await lock.writeFile(JSON.stringify({ pid: process.pid, previous_pid: expectedPid, at: new Date().toISOString() }));
try {
  const previous = JSON.parse(await readFile(join(root, 'deploy3-budget.json'), 'utf8'));
  const next = JSON.parse(await readFile(join(root, 'deploy4-answers-budget.json'), 'utf8'));
  if (previous.key_id !== 'deploy3' || next.key_id !== 'deploy4' || next.limit_usd !== 1 || next.pending ||
      !Number.isFinite(next.accounted_usd) || next.accounted_usd < 0 || next.accounted_usd >= 1) throw Error('Sổ Deploy 3 hoặc 4 cần được kiểm tra.');
  await saveJSON(queueState, { status: 'waiting', previous_pid: expectedPid, next: 'deploy4', at: new Date().toISOString() });
  const deadline = Date.now() + 24 * 60 * 60 * 1000;
  while (true) {
    try {
      const current = JSON.parse(await readFile(join(root, '.deepseek-job.lock'), 'utf8'));
      if (current.pid !== expectedPid) throw Error('Tiến trình phân loại đã đổi; cần kiểm tra trước khi chuyển khóa.');
      try { process.kill(expectedPid, 0); } catch (error) { if (error.code === 'ESRCH') throw Error('Khóa tiến trình cũ còn tồn tại; cần kiểm tra.'); throw error; }
      if (Date.now() >= deadline) throw Error('Đã chờ hơn 24 giờ; cần kiểm tra tiến trình Deploy 3.');
      await new Promise(done => setTimeout(done, 15000));
    } catch (error) { if (error.code === 'ENOENT') break; throw error; }
  }
  const stop = JSON.parse(await readFile(join(root, 'last-stop-deploy3.json'), 'utf8'));
  const budget3 = JSON.parse(await readFile(join(root, 'deploy3-budget.json'), 'utf8'));
  if (Date.parse(stop.at) < startedAfter || stop.pending || budget3.pending ||
      !(['budget_limit', 'balance_or_budget'].includes(stop.stopped) || stop.stopped === '' && stop.remaining_usd <= 0)) {
    throw Error('Deploy 3 chưa được xác nhận hết ngân sách hoặc số dư; không tự chuyển.');
  }
  try { await readFile(join(root, '.deploy4-answers.lock')); throw Error('Deploy 4 đang kiểm tra đáp án; chờ đợt đó kết thúc trước.'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const budget4 = JSON.parse(await readFile(join(root, 'deploy4-answers-budget.json'), 'utf8'));
  if (budget4.pending || budget4.key_id !== 'deploy4' || budget4.limit_usd !== 1) throw Error('Ngân sách Deploy 4 cần đối chiếu.');
  await saveJSON(queueState, { status: 'running', previous: 'deploy3', current: 'deploy4', at: new Date().toISOString() });
  const child = spawn(process.execPath, ['deploy/firebase/process-vnhsge-deepseek.mjs', '--key', 'deploy4', '--rounds', '5000', '--limit', '28', '--batch-size', '4'],
    { cwd: process.cwd(), stdio: 'inherit', windowsHide: true });
  const code = await new Promise((done, reject) => { child.once('error', reject); child.once('close', done); });
  if (code !== 0) throw Error('Tiến trình Deploy 4 dừng với lỗi.');
  const result = JSON.parse(await readFile(join(root, 'last-stop-deploy4.json'), 'utf8'));
  await saveJSON(queueState, { status: 'stopped', current: 'deploy4', result, at: new Date().toISOString() });
} catch (error) {
  await saveJSON(queueState, { status: 'needs_attention', error: error.message, at: new Date().toISOString() });
  throw error;
} finally { await lock.close(); await unlink(queuePath); }
