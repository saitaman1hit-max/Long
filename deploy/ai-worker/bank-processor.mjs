import { GatewayError } from './providers.mjs';
import { classifyQuestions } from './classify.mjs';
import { checkTokenRouter } from './provider-check.mjs';
import { independentlyCheckAnswers } from './bank-answer-check.mjs';

export async function verifyProcessor(request, env) {
  const expected = env.BANK_PROCESSOR_TOKEN;
  const provided = request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{32,128})$/)?.[1] || '';
  if (!expected) throw new GatewayError(503, 'Chưa cấu hình quyền xử lý ngân hàng.');
  // HMAC verification provides a constant-time comparison in Workers and Node tests.
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(expected), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  const message = new TextEncoder().encode('mindclock-bank-processor-v1');
  const candidateKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(provided || '-'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', candidateKey, message);
  if (!await crypto.subtle.verify('HMAC', key, signature, message)) throw new GatewayError(401, 'Chưa xác thực quyền xử lý ngân hàng.');
}
export function normalizeBankKey(value) {
  let key = String(value || '').trim().replace(/^DEEPSEEK(?:V4\.1)?_API_KEY\s*=\s*/, '');
  if (key.length >= 2 && (key.startsWith('"') && key.endsWith('"') || key.startsWith("'") && key.endsWith("'"))) key = key.slice(1, -1).trim();
  return key.replace(/^Bearer\s+/i, '').trim();
}
function bankEnv(env, keyId = 'deploy1') {
  if (!['deploy1', 'deploy2', 'deploy3', 'deploy4', 'deploy5', 'deploy6', 'deploy7'].includes(keyId)) throw new GatewayError(400, 'Khóa phân loại không hợp lệ.');
  const key = normalizeBankKey(keyId === 'deploy7' ? env.DEPLOY7_API_KEY : keyId === 'deploy6' ? env.DEPLOY6_API_KEY : keyId === 'deploy5' ? (env.DEPLOY5_API_KEY || env.deploy5_API_KEY) : keyId === 'deploy4' ? env.DEPLOY4_API_KEY : keyId === 'deploy3' ? env.DEPLOY3_API_KEY : keyId === 'deploy2' ? env.DEPLOY2_API_KEY : env.DEPLOY_API_KEY || env['DEEPSEEKV4.1_API_KEY']);
  if (!key) throw new GatewayError(503, 'Chưa có khóa phân loại Deploy trong Worker.');
  // The new key applies only to this processor; ordinary tutoring is unchanged.
  const provider = env.BANK_CLASSIFIER_PROVIDER || 'deepseek';
  if (!['deepseek', 'deploy'].includes(provider)) throw new GatewayError(503, 'Nhà cung cấp phân loại chưa được hỗ trợ.');
  return { ...env, BANK_CLASSIFIER_PROVIDER: provider, DEPLOY_BANK_API_KEY: provider === 'deploy' ? key : undefined,
    DEEPSEEK_API_KEY: provider === 'deepseek' ? key : undefined, DEEPSEEK_CLASSIFIER_MODEL: 'deepseek-flash',
    PREPARATION_FREE_ONLY: false, DEEPSEEK_FALLBACK: 'true' };
}
const bankModel = env => env.BANK_CLASSIFIER_PROVIDER === 'deploy' ? 'deepseek-ai/deepseek-v4.1-flash-1214' : 'deepseek-flash';
const bankProvider = env => env.BANK_CLASSIFIER_PROVIDER === 'deploy' ? 'deploy-deepseek-v4.1' : 'deepseek-v4.1';
async function deepseekGET(env, path) {
  const response = await fetch('https://api.deepseek.com' + path, {
    headers: { Authorization: 'Bearer ' + env.DEEPSEEK_API_KEY }, signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 401 || response.status === 403) throw Object.assign(new GatewayError(503, 'Khóa DeepSeek mới chưa có quyền gọi API.'), { upstreamStatus: response.status, provider: 'deepseek-v4.1' });
  if (!response.ok) throw new GatewayError(response.status === 402 ? 402 : 503, 'Chưa đọc được trạng thái tài khoản DeepSeek mới.');
  return response.json();
}
async function balance(env) {
  // Deploy documents no public balance endpoint. Do not interpret a public
  // model-list response as proof of valid credentials or positive balance.
  if (env.BANK_CLASSIFIER_PROVIDER === 'deploy') return { available: null, amounts: [], source: 'not_exposed_by_provider' };
  const data = await deepseekGET(env, '/user/balance');
  return { available: data.is_available === true, amounts: (data.balance_infos || []).map(item => ({
    currency: item.currency, total: Number(item.total_balance),
  })).filter(item => ['USD', 'CNY'].includes(item.currency) && Number.isFinite(item.total) && item.total >= 0) };
}
const usd = value => value?.amounts?.find(item => item.currency === 'USD')?.total;
const rounded = value => Math.ceil(Math.max(0, value) * 1e9) / 1e9;
export function flashRates(time = Date.now()) {
  const peak = value => { const date = new Date(value), hour = date.getUTCHours(), day = date.getUTCDay();
    return day >= 1 && day <= 5 && (hour >= 1 && hour < 4 || hour >= 6 && hour < 10); };
  // Keep the higher rate if the request can cross into peak hours. Treating a
  // Chinese holiday as a weekday can only overestimate, never expand the budget.
  return peak(time) || peak(time + 120_000) ? { hit: .006, miss: .30, output: 1.20 } : { hit: .003, miss: .15, output: .60 };
}
export function maximumCallCost(body, provider = 'deepseek') {
  // A byte/token upper bound plus protocol allowance, at the current highest
  // Flash rate: $0.30/M uncached input and $1.20/M output. Balance deltas below
  // reconcile actual discounted/cache-hit billing, never negative credits.
  const input = new TextEncoder().encode(JSON.stringify(body)).byteLength + 2048;
  const rates = provider === 'deploy' ? { miss: .10, output: .35 } : { miss: .30, output: 1.20 };
  return rounded(input * rates.miss / 1e6 + (body.max_completion_tokens ?? body.max_tokens) * rates.output / 1e6);
}
export async function processorInfo(env, keyId = 'deploy1') {
  const scoped = bankEnv(env, keyId);
  if (scoped.BANK_CLASSIFIER_PROVIDER === 'deploy') {
    const response = await fetch('https://api-cdn.deploy.com/api/v1/models', { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new GatewayError(503, 'Chưa đọc được danh mục mô hình Deploy.');
    const models = await response.json();
    return { provider: bankProvider(scoped), model: bankModel(scoped), account: await balance(scoped), auth_checked: false,
      model_available: models.data?.some(item => item.id === bankModel(scoped)) === true,
      pricing: { input_usd_per_million: .10, output_usd_per_million: .35, cache_read_usd_per_million: .003,
        source: 'https://docs.deploy.com/models-and-pricing' } };
  }
  const [account, models] = await Promise.all([balance(scoped), deepseekGET(scoped, '/models')]);
  return { provider: 'deepseek-v4.1', model: 'deepseek-flash', account,
    model_available: models.data?.some(item => item.id === 'deepseek-flash') === true };
}
export async function processorDiagnostics(env) {
  const raw = String(env['DEEPSEEKV4.1_API_KEY'] || '');
  const cleaned = normalizeBankKey(raw);
  if (env.BANK_CLASSIFIER_PROVIDER === 'deploy') {
    return { secret_present: Boolean(raw), normalization_applied: raw !== cleaned, provider: 'deploy-deepseek-v4.1',
      endpoint: 'https://api-cdn.deploy.com/api/v1', auth_checked: false,
      note: 'Deploy xác thực khi gọi mô hình; danh mục mô hình công khai không kiểm tra khóa.' };
  }
  const probe = async key => {
    if (!key) return null;
    const response = await fetch('https://api.deepseek.com/user/balance', {
      headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(10_000),
    });
    await response.body?.cancel();
    return response.status;
  };
  const [newStatus, oldStatus] = await Promise.all([probe(cleaned), probe(normalizeBankKey(env.DEEPSEEK_API_KEY))]);
  return { secret_present: Boolean(raw), normalization_applied: raw !== cleaned,
    resembles_deepseek_key: /^sk-[A-Za-z0-9_-]{16,200}$/.test(cleaned),
    new_key_http_status: newStatus, existing_key_http_status: oldStatus };
}
export async function processBankClassification(env, body) {
  const tokenrouter = body?.provider === 'tokenrouter';
  const freePool = body?.provider === 'free-pool';
  const groqFree = body?.provider === 'groq-free';
  const mixedFree = body?.provider === 'free-answer-mixed';
  const workersFree = body?.provider === 'workers-answer-free';
  const geminiAnswer = body?.provider === 'gemini1-answer';
  const checkAnswers = body?.task === 'verify-answers';
  if (checkAnswers && !groqFree && !mixedFree && !workersFree && !geminiAnswer && (!['deploy4', 'deploy5', 'deploy6', 'deploy7'].includes(body.key_id) || tokenrouter || freePool)) throw new GatewayError(400, 'Tác vụ kiểm tra đáp án cần khóa Deploy 4, 5, 6 hoặc 7.');
  if ((groqFree || mixedFree || workersFree || geminiAnswer) && !checkAnswers) throw new GatewayError(400, 'Dịch vụ này chỉ dùng để kiểm tra đáp án.');
  if (!tokenrouter && !freePool && !groqFree && !mixedFree && !workersFree && !geminiAnswer && env.BANK_DRAIN_KEY && (body?.key_id || 'deploy1') === env.BANK_DRAIN_KEY) {
    throw new GatewayError(400, 'Đợt phân loại tạm dừng để chuyển khóa.');
  }
  const scoped = tokenrouter || freePool || groqFree || mixedFree || workersFree || geminiAnswer ? { ...env, PREPARATION_FREE_ONLY: freePool, DEEPSEEK_FALLBACK: 'false' } : bankEnv(env, body?.key_id || 'deploy1');
  if (!body || !['Toán', 'Vật lý', 'Hóa học', 'Sinh học', 'Tiếng Anh', 'Lịch sử', 'Địa lí'].includes(body.subject) ||
      !Array.isArray(body.questions) || body.questions.length < 1 || body.questions.length > 8 ||
      !tokenrouter && !freePool && !groqFree && !mixedFree && !workersFree && !geminiAnswer && (!Number.isFinite(body.max_cost_usd) || body.max_cost_usd <= 0 || body.max_cost_usd > 1) ||
      body.questions.some(question => question.hasImage || question.image || typeof question.content?.prompt !== 'string' ||
        question.content.prompt.length > 12000 || !['mcq', 'true_false', 'short'].includes(question.kind) ||
        !Array.isArray(question.content.items) || question.content.items.length > 4 ||
        question.content.items.some(item => typeof item !== 'string' || item.length > 4000)) || JSON.stringify(body.questions).length > 160000) {
    throw new GatewayError(400, 'Dữ liệu phân loại hoặc ngân sách chưa hợp lệ.');
  }
  if (groqFree || mixedFree || workersFree) {
    const questions = body.questions.map(({ id, kind, content }) => ({ id, kind, content }));
    const result = await independentlyCheckAnswers(scoped, body.subject, questions, {}, mixedFree ? 'free-mixed' : workersFree ? 'workers-ai' : 'groq');
    return { ...result, provider: mixedFree ? 'free-answer-mixed' : workersFree ? 'workers-answer-free' : 'groq-free' };
  }
  if (geminiAnswer) {
    if (!env.GEMINI1_API_KEY) throw new GatewayError(503, 'Chưa có khóa Gemini 1.');
    const questions = body.questions.map(({ id, kind, content }) => ({ id, kind, content }));
    const result = await independentlyCheckAnswers({ ...scoped, GEMINI_API_KEY: env.GEMINI1_API_KEY }, body.subject, questions, {}, 'gemini');
    return { ...result, provider: 'gemini1-answer' };
  }
  if (freePool) {
    const info1017 = env.TOKENROUTER_1017_API_KEY ? await checkTokenRouter(env, false, true).catch(() => null) : null;
    const sampleModels = ['deepseek/deepseek-v4.1-flash-1214-free',
      info1017?.authenticated && info1017.free_models?.includes('deepseek/deepseek-v4.1-flash-1017-free')
        ? 'deepseek/deepseek-v4.1-flash-1017-free' : 'deepseek/deepseek-v4.1-flash-1214-free'];
    const questions = body.questions.map(({ id, kind, content }) => ({ id, kind, content }));
    const result = await classifyQuestions(scoped, [{ text: JSON.stringify({ subject: body.subject, questions }) }], {
      separateForm: true, compactCatalog: true, provider: 'free-pool', sampleModels,
    });
    return { ...result, provider: 'free-pool' };
  }
  if (tokenrouter) {
    const model1214 = 'deepseek/deepseek-v4.1-flash-1214-free';
    const model1017 = 'deepseek/deepseek-v4.1-flash-1017-free';
    const info = await checkTokenRouter(env);
    if (!info.authenticated) throw new GatewayError(503, 'TokenRouter chưa xác thực khóa.');
    const available = info.free_models || [];
    if (!available.includes(model1214)) throw new GatewayError(503, 'Khóa chưa được cấp model 1214 miễn phí.');
    const info1017 = env.TOKENROUTER_1017_API_KEY ? await checkTokenRouter(env, false, true) : null;
    const has1017 = info1017 ? info1017.authenticated && info1017.free_models?.includes(model1017) : available.includes(model1017);
    const sampleModels = [model1214, has1017 ? model1017 : model1214];
    const questions = body.questions.map(({ id, kind, content }) => ({ id, kind, content }));
    const result = await classifyQuestions(scoped, [{ text: JSON.stringify({ subject: body.subject, questions }) }], {
      separateForm: true, compactCatalog: true, provider: 'tokenrouter', sampleModels,
      beforeCall: ({ provider, body: request }) => {
        if (provider !== 'tokenrouter' || !sampleModels.includes(request.model)) throw new GatewayError(400, 'Sai mô hình miễn phí.');
      },
    });
    return { ...result, provider: 'tokenrouter', models: sampleModels };
  }
  const before = await balance(scoped);
  if (before.available === false) throw new GatewayError(402, 'Tài khoản DeepSeek mới đã hết số dư.');
  const usage = [];
  let spent = 0, previousBalance = before, pendingMaximum = 0, pendingRates = flashRates();
  const beforeCall = ({ provider, body: request }) => {
    if (provider !== scoped.BANK_CLASSIFIER_PROVIDER || request.model !== bankModel(scoped)) throw new GatewayError(400, 'Sai dịch vụ phân loại.');
    const maximum = maximumCallCost(request, provider);
    if (maximum > body.max_cost_usd - spent || (usd(previousBalance) !== undefined && maximum > usd(previousBalance))) {
      throw Object.assign(new GatewayError(402, 'Ngân sách còn lại không đủ cho lượt phân loại có kiểm chứng.'), { stopReason: 'budget_limit' });
    }
    pendingMaximum = maximum;
    pendingRates = provider === 'deploy' ? { hit: .003, miss: .10, output: .35 } : flashRates();
  };
  const onUsage = async entry => {
    const tokens = Object.fromEntries(['prompt_tokens', 'completion_tokens', 'total_tokens', 'prompt_cache_hit_tokens', 'prompt_cache_miss_tokens']
      .filter(key => Number.isSafeInteger(entry.usage[key]) && entry.usage[key] >= 0).map(key => [key, entry.usage[key]]));
    const cached = entry.usage.prompt_cache_hit_tokens ?? entry.usage.prompt_tokens_details?.cached_tokens;
    const hit = Number.isSafeInteger(cached) && cached >= 0 && cached <= tokens.prompt_tokens ? cached : 0;
    if (scoped.BANK_CLASSIFIER_PROVIDER === 'deploy') tokens.prompt_cache_hit_tokens = hit;
    const conservative = tokens.prompt_tokens !== undefined && tokens.completion_tokens !== undefined
      ? rounded(((tokens.prompt_tokens - hit) * pendingRates.miss + hit * pendingRates.hit + tokens.completion_tokens * pendingRates.output) / 1e6) : pendingMaximum;
    let next;
    try { next = await balance(scoped); } catch { /* Keep the conservative reservation if balance is unavailable. */ }
    const actual = next && usd(previousBalance) !== undefined && usd(next) !== undefined && usd(next) < usd(previousBalance)
      ? rounded(usd(previousBalance) - usd(next)) : conservative;
    spent = rounded(spent + actual);
    usage.push({ model: entry.model, tokens, accounted_usd: actual });
    if (next) previousBalance = next;
    pendingMaximum = 0;
  };
  let result, failure;
  try {
    // Accept only the question and options; never include source keys/solutions.
    const questions = body.questions.map(({ id, kind, content }) => ({ id, kind, content }));
    result = checkAnswers ? await independentlyCheckAnswers(scoped, body.subject, questions, { beforeCall, onUsage }) : await classifyQuestions(scoped, [{ text: JSON.stringify({ subject: body.subject, questions }) }], {
      separateForm: true, compactCatalog: true, provider: scoped.BANK_CLASSIFIER_PROVIDER, beforeCall, onUsage,
      ...(body.max_cost_usd < 0.01 && questions.length === 1 ? { maxTokens: 1800 } : {}),
    });
  } catch (error) {
    // A failed/timed-out paid call may still be billed. Its reservation remains
    // charged to this job until a later balance reconciliation proves otherwise.
    spent = rounded(spent + pendingMaximum);
    failure = { status: error.status || 502, message: error instanceof GatewayError ? error.message : 'Chưa hoàn tất phân loại DeepSeek.',
      stop_reason: error.stopReason || (error.status === 402 ? 'balance_or_budget' : 'provider_error') };
  }
  let after = previousBalance;
  try { after = await balance(scoped); } catch { /* Retain accounted upper bounds. */ }
  if (usd(before) !== undefined && usd(after) !== undefined && usd(before) > usd(after)) spent = Math.max(spent, rounded(usd(before) - usd(after)));
  return { ...(result || {}), ...(failure ? { error: failure.message, status: failure.status, stop_reason: failure.stop_reason } : {}),
    provider: bankProvider(scoped), model: bankModel(scoped),
    billing: { budget_usd: body.max_cost_usd, accounted_usd: spent, usage, balance_before: before, balance_after: after,
      basis: scoped.BANK_CLASSIFIER_PROVIDER === 'deploy' ? 'published-token-pricing' : 'balance-and-token-pricing',
      uncertain: pendingMaximum > 0 } };
}
