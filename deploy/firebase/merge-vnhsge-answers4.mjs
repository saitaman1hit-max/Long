import { open, unlink, readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { loadPreparation, saveStates, writeProgress, saveJSON } from './bank-preparation-files.mjs';
import { applyAnswerOverlay } from './bank-answer-overlay.mjs';

const root = resolve('.data/question-sources/vnhsge/prepared');
const delay = ms => new Promise(resolveDone => setTimeout(resolveDone, ms));
const groq = process.argv.includes('--groq');
const deploy5 = process.argv.includes('--deploy5');
const deploy7 = process.argv.includes('--deploy7');
const deploy6 = process.argv.includes('--deploy6');
const answerDir = groq ? 'answers-groq' : 'answers4';
const queuePath = join(root, groq ? '.groq-merge.lock' : deploy6 ? '.deploy6-merge.lock' : deploy7 ? '.deploy7-merge.lock' : deploy5 ? '.deploy5-merge.lock' : '.deploy4-merge.lock');
const queue = await open(queuePath, 'wx');
await queue.writeFile(JSON.stringify({ pid: process.pid, started: new Date().toISOString() }));
try {
  const deadline = Date.now() + 7 * 24 * 60 * 60 * 1000;
  let bankLock;
  while (!bankLock) {
    if (Date.now() >= deadline) throw Error('Chờ ghép kết quả quá 7 ngày.');
    let busy = false;
    for (const name of [groq ? '.free-answers.lock' : deploy6 ? '.deploy6-answers.lock' : deploy7 ? '.deploy7-answers.lock' : deploy5 ? '.deploy5-answers.lock' : '.deploy4-answers.lock', '.deploy-sequence.lock']) {
      try { await readFile(join(root, name)); busy = true; } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    if (busy) { await delay(15000); continue; }
    try { bankLock = await open(join(root, '.deepseek-job.lock'), 'wx'); }
    catch (error) { if (error.code !== 'EEXIST') throw error; await delay(15000); }
  }
  await bankLock.writeFile(JSON.stringify({ pid: process.pid, task: 'merge-answer-verification' }));
  try {
    const context = await loadPreparation(root);
    const byId = new Map(context.items.map(item => [item.row.id, item]));
    const names = (await readdir(join(root, answerDir))).filter(name => /^[A-Za-z0-9_-]{1,40}\.json$/.test(name));
    const changed = []; let skipped = 0;
    for (const name of names) {
      const item = byId.get(name.slice(0, -5));
      const record = JSON.parse(await readFile(join(root, answerDir, name), 'utf8'));
      if (item && applyAnswerOverlay(item.row, item.state, record)) changed.push(item); else skipped++;
    }
    await saveStates(context, changed);
    const progress = await writeProgress(context, { budgetName: groq ? 'deploy4-answers-budget.json' : undefined });
    const summary = { applied: changed.length, skipped, totals: progress.totals, at: new Date().toISOString() };
    await saveJSON(join(root, groq ? 'groq-answers-merged.json' : deploy6 ? 'deploy6-answers-merged.json' : deploy7 ? 'deploy7-answers-merged.json' : deploy5 ? 'deploy5-answers-merged.json' : 'deploy4-answers-merged.json'), summary);
    console.log(JSON.stringify(summary));
  } finally { await bankLock.close(); await unlink(join(root, '.deepseek-job.lock')); }
} finally { await queue.close(); await unlink(queuePath); }
