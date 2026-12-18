import { open, unlink, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { saveJSON } from './bank-preparation-files.mjs';

const root = resolve('.data/question-sources/vnhsge/prepared');
const lockPath = join(root, '.deploy-sequence.lock');
const lock = await open(lockPath, 'wx');
await lock.writeFile(JSON.stringify({ pid: process.pid, at: new Date().toISOString() }));
const stateFile = join(root, 'deploy-sequence.json');
const keys = ['deploy1', 'deploy2', 'deploy3'];
try {
  for (const key of keys) {
    const budgetName = key === 'deploy1' ? 'deepseek-budget.json' : key + '-budget.json';
    const budget = JSON.parse(await readFile(join(root, budgetName), 'utf8'));
    if (budget.pending) throw Error('Sổ ngân sách ' + key + ' còn khoản chờ đối chiếu.');
    if (budget.limit_usd !== 1 || !Number.isFinite(budget.accounted_usd) || budget.accounted_usd < 0 || budget.accounted_usd > 1) throw Error('Sổ ngân sách không hợp lệ: ' + key);
  }
  for (const key of keys) {
    const before = new Date().toISOString();
    await saveJSON(stateFile, { sequence: keys, current: key, status: 'running', at: before });
    console.log('Bắt đầu: ' + key);
    const child = spawn(process.execPath, ['deploy/firebase/process-vnhsge-deepseek.mjs', '--key', key, '--rounds', '5000', '--limit', '28', '--batch-size', '4'],
      { cwd: process.cwd(), stdio: 'inherit', windowsHide: true });
    const code = await new Promise((resolveDone, reject) => { child.once('error', reject); child.once('close', resolveDone); });
    if (code !== 0) throw Error('Tiến trình ' + key + ' dừng với lỗi; không chuyển khóa tự động.');
    const stop = JSON.parse(await readFile(join(root, 'last-stop-' + key + '.json'), 'utf8'));
    if (stop.at < before || stop.pending) throw Error('Kết quả hoặc chi phí của ' + key + ' chưa xác nhận.');
    await saveJSON(stateFile, { sequence: keys, current: key, status: 'stopped', reason: stop.stopped, at: stop.at });
    console.log('Kết thúc ' + key + ': ' + stop.stopped);
    if (stop.stopped === 'no_more_eligible_questions') break;
    if (!['budget_limit', 'balance_or_budget'].includes(stop.stopped) && !(stop.stopped === '' && stop.remaining_usd <= 0)) {
      throw Error('Đợt ' + key + ' dừng vì ' + (stop.stopped || 'giới hạn số đợt') + '; không tự chuyển khóa.');
    }
  }
  await saveJSON(stateFile, { sequence: keys, status: 'complete', at: new Date().toISOString() });
} catch (error) {
  await saveJSON(stateFile, { sequence: keys, status: 'needs_attention', error: error.message, at: new Date().toISOString() });
  throw error;
} finally { await lock.close(); await unlink(lockPath); }
