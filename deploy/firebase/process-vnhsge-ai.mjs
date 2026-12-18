import { appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadPreparation, optionalJSON, saveJSON, saveStates, writeProgress } from './bank-preparation-files.mjs';
import { runFreeBatch } from './bank-free-batch.mjs';
import { GatewayError } from '../ai-worker/providers.mjs';
import { cloudflareSession } from './bank-cloudflare-auth.mjs';

const args = process.argv.slice(2);
const option = (name, fallback = '') => { const index = args.indexOf(name); return index < 0 ? fallback : args[index + 1]; };
const context = await loadPreparation(option('--directory', '.data/question-sources/vnhsge/prepared'));
if (!args.includes('--run')) {
  console.log(JSON.stringify(await writeProgress(context), null, 2));
} else {
  const token = await cloudflareSession({ configPath: option('--wrangler-config'), wranglerPath: option('--wrangler') });
  const account = option('--account', 'adbac641f286394430d870e25721f05d');
  if (!/^[a-f0-9]{32}$/.test(account)) throw Error('Invalid account ID');
  let apiCalls = 0;
  const env = { DEEPSEEK_FALLBACK: 'false', WORKERS_AI_CLASSIFIER_MODEL: '@cf/openai/gpt-oss-20b',
    GROQ_API_KEY: process.env.MINDCLOCK_BANK_GROQ_API_KEY || process.env.GROQ_API_KEY || process.env.GROQ_API_key,
    WORKERS_AI_SOLVER_MODEL: '@cf/openai/gpt-oss-120b', AI: { run: async (model, body) => {
      apiCalls++;
      const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(23_000),
      });
      const output = await response.json();
      if (!response.ok || output.success === false) {
        const quota = response.status === 429 || /quota|neurons|daily limit/i.test(JSON.stringify(output.errors || []));
        throw new GatewayError(quota ? 429 : response.status, quota ? 'Free Workers AI quota reached' : 'Workers AI REST request failed: ' + response.status);
      }
      return output.result;
    } } };
  const cursor = await optionalJSON(join(context.root, 'ai-cursor.json'), {});
  const result = await runFreeBatch(context, { env, stage: option('--stage', 'forms'), limit: Number(option('--limit', '8')),
    batchSize: Number(option('--batch-size', '4')), retry: args.includes('--retry-held'), startAfter: cursor.last_subject,
    onCheckpoint: items => saveStates(context, items) });
  const summary = { ...result, api_calls: apiCalls };
  await saveJSON(join(context.root, 'ai-cursor.json'), { last_subject: result.last_subject });
  await saveJSON(join(context.root, 'last-batch.json'), summary);
  await appendFile(join(context.root, 'batch-history.ndjson'), JSON.stringify({ at: new Date().toISOString(), ...summary }) + '\n');
  const progress = await writeProgress(context);
  console.log(JSON.stringify({ ...summary, totals: progress.totals }, null, 2));
}
