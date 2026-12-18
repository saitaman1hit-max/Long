const maxOutput = 4096;
const bearer = key => ({ Authorization: `Bearer ${key}` });
const imageUrl = image => `data:${image.mimeType};base64,${image.data}`;

const providers = {
  gemini: {
    name: 'Gemini', secret: 'GEMINI_API_KEY',
    url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    headers: key => ({ 'x-goog-api-key': key }),
    body: ({ instruction, content, schema, maxTokens = maxOutput, temperature = .3 }) => ({
      systemInstruction: { parts: [{ text: instruction }] },
      contents: [{ role: 'user', parts: content }],
      generationConfig: { maxOutputTokens: maxTokens, temperature, responseMimeType: 'application/json', responseJsonSchema: schema },
    }),
    output: data => textBlocks(data?.candidates?.[0]?.content?.parts),
  },
  deepseek: {
    name: 'DeepSeek', secret: 'DEEPSEEK_API_KEY', url: 'https://api.deepseek.com/chat/completions', headers: bearer,
    body: ({ instruction, content, schema, model = 'deepseek-flash', maxTokens = maxOutput }) => ({
      model, max_tokens: maxTokens, response_format: { type: 'json_object' },
      thinking: { type: 'disabled' },
      messages: [
        { role: 'system', content: `${instruction} JSON schema: ${JSON.stringify(schema)}` },
        { role: 'user', content: content.map(part => part.inlineData
          ? { type: 'image_url', image_url: { url: imageUrl(part.inlineData) } }
          : { type: 'text', text: part.text }) },
      ],
    }),
    output: data => data?.choices?.[0]?.message?.content,
  },
  deploy: {
    name: 'Deploy (DeepSeek)', secret: 'DEPLOY_BANK_API_KEY', url: 'https://api-cdn.deploy.com/api/v1/chat/completions', headers: bearer,
    body: ({ instruction, content, schema, model = 'deepseek-ai/deepseek-v4.1-flash-1214', maxTokens = maxOutput }) => ({
      model, max_completion_tokens: maxTokens, reasoning_effort: 'none',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: `${instruction} JSON schema: ${JSON.stringify(schema)}` },
        { role: 'user', content: content.map(part => part.text || '').join('\n') },
      ],
    }),
    output: data => data?.choices?.[0]?.message?.content,
  },
  tokenrouter: {
    name: 'TokenRouter', secret: 'TOKENROUTER_API_KEY', url: 'https://api.tokenrouter.com/v1/chat/completions', headers: bearer,
    body: ({ instruction, content, schema, model = 'deepseek/deepseek-v4.1-flash-1214-free', maxTokens = maxOutput }) => ({
      model, max_tokens: maxTokens, reasoning_effort: 'low',
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: `${instruction} JSON schema: ${JSON.stringify(schema)}` },
        { role: 'user', content: content.map(part => part.text || '').join('\n') }],
    }),
    output: data => data?.choices?.[0]?.message?.content,
  },
  groq: {
    name: 'Groq', secret: 'GROQ_API_KEY', url: 'https://api.groq.com/openai/v1/chat/completions', headers: bearer,
    body: ({ instruction, content, schema, model = 'openai/gpt-oss-120b', maxTokens = maxOutput, temperature = .3 }) => ({
      model, max_completion_tokens: maxTokens, temperature, reasoning_effort: 'low', include_reasoning: false,
      response_format: { type: 'json_schema', json_schema: { name: 'mindclock', strict: true, schema } },
      messages: [{ role: 'system', content: instruction }, { role: 'user', content: content.some(part => part.inlineData)
        ? content.map(part => part.inlineData ? { type: 'image_url', image_url: { url: imageUrl(part.inlineData) } } : { type: 'text', text: part.text })
        : content.map(part => part.text || '').join('\n') }],
    }),
    output: data => data?.choices?.[0]?.message?.content,
  },
};

function textBlocks(parts) {
  return (Array.isArray(parts) ? parts : []).filter(part =>
    !part?.thought && typeof part?.text === 'string').map(part => part.text).join('');
}

export class GatewayError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function matchesSchema(value, schema) {
  if (schema.type === 'array') return Array.isArray(value) && value.every(item => matchesSchema(item, schema.items));
  if (schema.type === 'integer') return Number.isSafeInteger(value);
  if (schema.type === 'string') return typeof value === 'string' && (!schema.enum || schema.enum.includes(value));
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === schema.required.length &&
    schema.required.every(key => Object.hasOwn(value, key) && matchesSchema(value[key], schema.properties[key]));
}

export function requireProvider(env, id) {
  const provider = providers[id];
  if (!provider) throw new GatewayError(503, 'Dịch vụ AI chưa được cấu hình.');
  const key = env[provider.secret] || (id === 'gemini' ? env.GEMINI_API : id === 'groq' ? env.GROQ_API_key : undefined);
  if (!key) throw new GatewayError(503, `${provider.name} chưa được cấu hình trên Mindclock.`);
  return { provider, key };
}

export async function generate(env, id, input) {
  if (id === 'workers-ai') return generateWorkersAI(env, input);
  if (id === 'groq' && !input.vision && input.content.some(part => part.inlineData)) throw new GatewayError(400, 'Tác vụ văn bản cần được đọc ảnh trước.');
  const { provider, key: defaultKey } = requireProvider(env, id);
  const key = id === 'tokenrouter' && input.bankModel === 'deepseek/deepseek-v4.1-flash-1017-free' && env.TOKENROUTER_1017_API_KEY
    ? env.TOKENROUTER_1017_API_KEY : defaultKey;
  const { name } = provider;
  const body = provider.body(input);
  if (input.beforeCall) await input.beforeCall({ provider: id, body });
  let response;
  let data;
  try {
    response = await fetch(provider.url, {
      method: 'POST', signal: AbortSignal.timeout(Math.max(1, Math.min(input.timeout || 40_000, (input.deadline || Infinity) - Date.now()))),
      headers: { 'Content-Type': 'application/json', ...provider.headers(key) },
      body: JSON.stringify(body),
    });
    if (response.ok) data = await response.json();
  } catch (error) {
    if (['AbortError', 'TimeoutError'].includes(error.name)) throw new GatewayError(504, `${name} phản hồi chậm. Hãy thử lại.`);
    if (response?.ok) throw new GatewayError(502, `Kết quả ${name} sai định dạng. Hãy thử lại.`);
    throw new GatewayError(502, `Chưa kết nối được với ${name}.`);
  }
  if (response.status === 429) throw new GatewayError(429, `${name} đã chạm hạn mức.`);
  if (response.status === 402 || id === 'deploy' && response.status === 405) throw new GatewayError(402, `Tài khoản ${name} cần kiểm tra số dư API.`);
  if (response.status === 401 || response.status === 403) throw new GatewayError(503, `Mindclock chưa có quyền gọi ${name}.`);
  if (!response.ok || data?.error) {
    const failure = data || await response.json().catch(() => null);
    const reason = failure?.error?.details?.find(detail => typeof detail.reason === 'string')?.reason || failure?.error?.status || '';
    const parameter = ['responseJsonSchema', 'maxOutputTokens', 'temperature', 'thinkingConfig', 'systemInstruction']
      .find(field => failure?.error?.message?.includes(field));
    const category = /location|country|region/i.test(failure?.error?.message || '') ? 'LOCATION_RESTRICTION'
      : /billing|payment/i.test(failure?.error?.message || '') ? 'BILLING_REQUIRED' : undefined;
    throw Object.assign(new GatewayError(502, `${name} chưa trả về kết quả.`), {
      upstreamStatus: response.status, provider: id,
      upstreamReason: /^[A-Z_0-9.-]{1,80}$/.test(reason) ? reason : undefined, upstreamParameter: parameter, upstreamCategory: category,
    });
  }
  if (input.onUsage) await input.onUsage({ provider: id, model: data.model || body.model, usage: data?.usage || {} });
  return parsedOutput(provider.output(data), input.schema, name);
}

function parsedOutput(value, schema, name) {
  try {
    const result = typeof value === 'string' ? JSON.parse(value) : value;
    if (!matchesSchema(result, schema)) throw new Error('Invalid model output.');
    return result;
  } catch { throw new GatewayError(502, `Kết quả ${name} sai định dạng. Hãy thử lại.`); }
}

async function generateWorkersAI(env, input) {
  if (!env.AI?.run) throw new GatewayError(503, 'Workers AI chưa được liên kết với Worker.');
  if (!input.vision && input.content.some(part => part.inlineData)) throw new GatewayError(400, 'Tác vụ văn bản cần được đọc ảnh trước.');
  const timeout = Math.max(1, Math.min(input.timeout || 20_000, (input.deadline || Infinity) - Date.now()));
  let timer;
  try {
    const data = await Promise.race([
      env.AI.run(input.model || '@cf/openai/gpt-oss-20b', input.vision ? {
        messages: [{ role: 'system', content: input.instruction }, { role: 'user', content: input.content.map(part => part.inlineData
          ? { type: 'image_url', image_url: { url: imageUrl(part.inlineData) } } : { type: 'text', text: part.text }) }],
        response_format: { type: 'json_schema', json_schema: { name: 'mindclock', strict: true, schema: input.schema } },
        max_completion_tokens: input.maxTokens || maxOutput, reasoning_effort: 'low', temperature: input.temperature ?? .3,
      } : {
        messages: [{ role: 'system', content: input.instruction },
          { role: 'user', content: input.content.map(part => part.text || '').join('\n') }],
        response_format: { type: 'json_schema', json_schema: input.schema },
        max_tokens: input.maxTokens || maxOutput, temperature: input.temperature ?? .3,
      }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new GatewayError(504, 'Workers AI phản hồi chậm.')), timeout); }),
    ]);
    const text = data?.response ?? data?.choices?.[0]?.message?.content ??
      data?.output?.filter(item => item.type === 'message').flatMap(item => item.content || [])
        .filter(item => item.type === 'output_text').map(item => item.text).join('');
    return parsedOutput(text, input.schema, 'Workers AI');
  } catch (error) {
    if (error instanceof GatewayError) throw error;
    if (error.status === 429 || /quota|rate.limit|neurons|limit.exceed|daily.limit/i.test(error.message || '')) {
      throw new GatewayError(429, 'Workers AI đã chạm hạn mức.');
    }
    throw new GatewayError(502, 'Workers AI chưa trả về kết quả hợp lệ.');
  } finally { clearTimeout(timer); }
}

export async function generateRouted(env, workload, input) {
  const classifier = workload === 'classify';
  let chain = workload === 'verify' || classifier && input.prefer !== 'groq' ? ['workers-ai', 'groq'] : ['groq', 'workers-ai'];
  if (env.DEEPSEEK_FALLBACK !== 'false') chain.push('deepseek');
  if (['deepseek', 'deploy', 'tokenrouter'].includes(input.onlyProvider)) chain = [input.onlyProvider];
  if (env.PREPARATION_FREE_ONLY === true) {
    chain = chain.filter(provider => provider === 'workers-ai' && env.AI?.run ||
      provider === 'groq' && (env.GROQ_API_KEY || env.GROQ_API_key));
    if (input.allowFreeTokenRouter === true && env.TOKENROUTER_API_KEY) chain.push('tokenrouter');
  }
  const models = classifier ? {
    groq: env.GROQ_CLASSIFIER_MODEL || 'openai/gpt-oss-20b',
    'workers-ai': env.WORKERS_AI_CLASSIFIER_MODEL || '@cf/openai/gpt-oss-20b',
    deepseek: env.DEEPSEEK_CLASSIFIER_MODEL || 'deepseek-flash',
    deploy: 'deepseek-ai/deepseek-v4.1-flash-1214',
    tokenrouter: 'deepseek/deepseek-v4.1-flash-1214-free',
  } : {
    groq: env.GROQ_SOLVER_MODEL || 'openai/gpt-oss-120b',
    'workers-ai': env.WORKERS_AI_SOLVER_MODEL || '@cf/openai/gpt-oss-120b',
  };
  const attempts = [];
  let last;
  for (const provider of chain) {
    if (input.deadline && Date.now() >= input.deadline) throw new GatewayError(504, 'AI cần thêm thời gian. Hãy thử lại.');
    try {
      const data = await generate(env, provider, { ...input, model: provider === 'tokenrouter' && input.bankModel ? input.bankModel : models[provider], timeout: provider === 'tokenrouter' ? 80_000 : provider === 'deepseek' ? 25_000 : 18_000 });
      attempts.push({ provider, status: 200 });
      return { data, provider, attempts };
    } catch (error) {
      if (!(error instanceof GatewayError) || ![402, 429, 502, 503, 504].includes(error.status)) throw error;
      attempts.push({ provider, status: error.status });
      last = error;
    }
  }
  throw last || new GatewayError(503, 'Các dịch vụ AI đang bận. Hãy thử lại sau.');
}

let geminiUnavailableUntil = 0;

export async function generateGrounded(env, input) {
  if (Date.now() >= geminiUnavailableUntil) {
    try { return { data: await generate(env, 'gemini', input), provider: 'gemini' }; }
    catch (error) {
      if (!(error instanceof GatewayError) || ![402, 429, 502, 503, 504].includes(error.status)) throw error;
      if (error.upstreamCategory === 'LOCATION_RESTRICTION') geminiUnavailableUntil = Date.now() + 300_000;
    }
  }
  const images = input.content.filter(part => part.inlineData).length;
  if (!images) return generateRouted(env, 'verify', input);
  let failure;
  try {
    return { data: await generate(env, 'workers-ai', { ...input, vision: true,
      model: env.WORKERS_AI_VISION_MODEL || '@cf/qwen/qwen3.8-27b' }), provider: 'workers-ai' };
  } catch (error) {
    if (!(error instanceof GatewayError) || ![402, 429, 502, 503, 504].includes(error.status)) throw error;
    failure = error;
  }
  if (images > 3) throw failure;
  return { data: await generate(env, 'groq', { ...input, vision: true,
    maxTokens: Math.min(input.maxTokens || maxOutput, 3072), timeout: 18_000,
    model: env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b' }), provider: 'groq' };
}
