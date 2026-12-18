import { readFile, open, unlink } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';

const root = resolve('.data/question-sources/vnhsge/prepared');
const queueLock = join(root, '.deploy3-queue.lock');
const handle = await open(queueLock, 'wx');
await handle.writeFile(JSON.stringify({ pid: process.pid, queued: new Date().toISOString() }));
try {
  const ledger = JSON.parse(await readFile(join(root, 'deploy3-budget.json'), 'utf8'));
  if (ledger.key_id !== 'deploy3' || ledger.pending || ledger.limit_usd !== 1) throw Error('Sổ chi phí khóa 3 cần được đối chiếu.');
  console.log('Đang chờ đợt phân loại hiện tại hoàn tất.');
  const deadline = Date.now() + 24 * 60 * 60 * 1000;
  while (true) {
    try {
      const lock = JSON.parse(await readFile(join(root, '.deepseek-job.lock'), 'utf8'));
      if (!Number.isInteger(lock.pid) || lock.pid < 1) throw Error('Khóa tiến trình không hợp lệ.');
      try { process.kill(lock.pid, 0); } catch (error) { if (error.code === 'ESRCH') throw Error('Khóa tiến trình cũ cần kiểm tra trước khi chạy.'); throw error; }
      if (Date.now() >= deadline) throw Error('Đã chờ quá 24 giờ; cần kiểm tra tiến trình hiện tại.');
      await new Promise(resolveWait => setTimeout(resolveWait, 15000));
    } catch (error) { if (error.code === 'ENOENT') break; throw error; }
  }
  console.log('Bắt đầu phân loại bằng khóa Deploy 3.');
  const child = spawn(process.execPath, ['deploy/firebase/process-vnhsge-deepseek.mjs', '--key', 'deploy3', '--rounds', '5000', '--limit', '28', '--batch-size', '4'],
    { cwd: process.cwd(), stdio: 'inherit', windowsHide: true });
  const code = await new Promise((resolveDone, reject) => { child.once('error', reject); child.once('close', resolveDone); });
  if (code !== 0) process.exitCode = code || 1;
} finally { await handle.close(); await unlink(queueLock); }
