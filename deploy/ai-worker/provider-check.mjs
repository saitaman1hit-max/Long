import { GatewayError } from './providers.mjs';

const endpoint = 'https://api.tokenrouter.com/v1';
const freeModels = ['deepseek/deepseek-v4.1-flash-1214-free', 'deepseek/deepseek-v4.1-flash-1017-free'];

async function failureDetails(response, key) {
  const reader = response.body?.getReader();
  if (!reader) return {};
  const decoder = new TextDecoder();
  let text = '', bytes = 0;
  try {
    while (bytes < 8192) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const remaining = 8192 - bytes;
      text += decoder.decode(chunk.value.subarray(0, remaining), { stream: true });
      bytes += chunk.value.byteLength;
    }
  } finally { await reader.cancel(); }
  let data;
  try { data = JSON.parse(text); } catch { return { error_format: response.headers.get('Content-Type')?.includes('text/html') ? 'html' : 'unrecognized' }; }
  const redact = value => typeof value === 'string' ? value.replaceAll(key, '[redacted]').replace(/sk-[A-Za-z0-9_-]+/g, '[redacted]').slice(0, 300) : undefined;
  return { error_code: redact(data.error?.code), error_type: redact(data.error?.type), error_message: redact(data.error?.message || data.message) };
}

// Admin-only diagnostics. Never accept a caller-provided host, model or prompt.
export async function checkTokenRouter(env, freeProbe = false, use1017Key = false) {
  const key = String((use1017Key ? env.TOKENROUTER_1017_API_KEY : env.TOKENROUTER_API_KEY) || '').trim().replace(/^Bearer\s+/i, '').replace(/^(["'])(.*)\1$/, '$2');
  if (!key) throw new GatewayError(503, 'Chưa có TOKENROUTER_API_KEY trong Worker.');
  const headers = { Authorization: 'Bearer ' + key };
  const response = await fetch(endpoint + '/models', { headers, signal: AbortSignal.timeout(15_000) });
  const result = { provider: 'tokenrouter', endpoint, secret_present: true, http_status: response.status, authenticated: response.ok };
  if (!response.ok) return { ...result, ...await failureDetails(response, key) };
  const data = await response.json();
  const ids = (Array.isArray(data.data) ? data.data : []).map(item => item.id).filter(id => typeof id === 'string');
  result.model_count = ids.length;
  result.free_models = ids.filter(id => /(?:-free|:free)$/.test(id)).slice(0, 20);
  const freeModel = freeModels.find(id => ids.includes(id));
  result.free_probe = { requested: freeProbe, model: freeModel || null, available: Boolean(freeModel) };
  if (!freeProbe || !freeModel) return result;
  const probe = await fetch(endpoint + '/chat/completions', { method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({ model: freeModel, messages: [{ role: 'user', content: 'Reply with exactly OK.' }],
      max_tokens: 128, stream: false }),
  });
  result.free_probe.http_status = probe.status;
  if (!probe.ok) { Object.assign(result.free_probe, await failureDetails(probe, key), { success: false }); return result; }
  const output = await probe.json();
  result.free_probe.success = output.choices?.[0]?.message?.content?.trim() === 'OK';
  result.free_probe.tokens = Object.fromEntries(['prompt_tokens', 'completion_tokens', 'total_tokens']
    .filter(field => Number.isSafeInteger(output.usage?.[field]) && output.usage[field] >= 0).map(field => [field, output.usage[field]]));
  return result;
}
