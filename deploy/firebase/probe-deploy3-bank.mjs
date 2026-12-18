import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { saveJSON } from './bank-preparation-files.mjs';
import { reserveRequest, settleRequest } from './bank-budget.mjs';
import { processorRequest } from './bank-processor-client.mjs';

// A single paid test, tracked in the same ledger as the later bank job.
const file = join('.data/question-sources/vnhsge/prepared', 'deploy3-budget.json');
const id = randomUUID();
const ledger = { version: 'deepseek-bank-budget-v1', key_id: 'deploy3', provider: 'deploy-deepseek-v4.1',
  model: 'deepseek-ai/deepseek-v4.1-flash-1214', limit_usd: 1, accounted_usd: 0, requests: [] };
const budget = reserveRequest(ledger, id);
const handle = await open(file, 'wx');
try { await handle.writeFile(JSON.stringify(ledger, null, 2) + '\n'); } finally { await handle.close(); }
const body = { key_id: 'deploy3', request_id: id, max_cost_usd: budget, subject: 'Vật lý', questions: [{ id: 1, kind: 'mcq',
  content: { prompt: 'Một lượng khí lí tưởng đẳng tích có nhiệt độ tuyệt đối tăng gấp đôi. Áp suất thay đổi như thế nào? Mã kiểm tra ' + id,
    items: ['Tăng gấp đôi', 'Giảm một nửa', 'Không đổi', 'Tăng gấp bốn'] } }] };
let result;
try { result = await processorRequest('/api/bank-classify', body, 150_000); }
catch { throw Error('Chưa nhận được biên nhận; ngân sách được giữ lại để đối chiếu.'); }
if (result.body.billing) settleRequest(ledger, id, result.body.billing);
// No receipt: keep the full reservation, even for authentication failures.
await saveJSON(file, ledger);
console.log(JSON.stringify({ status: result.status, accounted_usd: ledger.accounted_usd,
  pending: Boolean(ledger.pending), verified: result.body.assignments?.[0]?.evidence_status === 'verified',
  error: result.body.error || null }));
if (result.status !== 200 || ledger.pending) process.exitCode = 1;
