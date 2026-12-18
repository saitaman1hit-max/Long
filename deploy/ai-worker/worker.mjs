import { GatewayError } from './providers.mjs';
import { review } from './review.mjs';
import { classifyQuestions } from './classify.mjs';
import { evidenceFields } from './reliability.mjs';
import { imageTask } from './images.mjs';
import { generatePracticeQuestion } from './practice.mjs';
import { verifyProcessor, processorInfo, processorDiagnostics, processBankClassification } from './bank-processor.mjs';
import { checkTokenRouter } from './provider-check.mjs';
import { checkFreeProviders } from './free-quota-check.mjs';

const googleKeys = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const maxBody = 18 * 1024 * 1024;
const maxText = 160_000;

const str = { type: 'string' };
const int = { type: 'integer' };
const list = items => ({ type: 'array', items });
const record = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const responses = {
  candidate: record({ answers: list(record({ id: int, answer: str, explanation: str, search: str,
    review: { type: 'string', enum: ['routine', 'hard', 'missing_data', 'conflict'] }, ...evidenceFields })) }),
  verification: record({ answers: list(record({ id: int, answer: str, explanation: str,
    verdict: { type: 'string', enum: ['supported', 'inconclusive', 'rejected'] }, source: str, quote: str })) }),
  studyCandidate: record({ answers: list(record({ id: int, answer: str, explanation: str, clarification: str, search: str,
    review: { type: 'string', enum: ['routine', 'hard', 'missing_data', 'conflict'] }, ...evidenceFields })) }),
  studyVerification: record({ answers: list(record({ id: int, answer: str, explanation: str, clarification: str, checked_data: str,
    verdict: { type: 'string', enum: ['supported', 'inconclusive', 'rejected'] }, source: str, quote: str })) }),
};


function decode(segment) {
  return Uint8Array.from(atob(segment.replaceAll('-', '+').replaceAll('_', '/')), letter => letter.charCodeAt(0));
}

let signingKeys = new Map();
let keysExpire = 0;
let keysLoadedAt = 0;
let keysPending;

async function loadKeys() {
  const response = await fetch(googleKeys, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('Firebase signing keys unavailable.');
  const { keys } = await response.json();
  const imported = await Promise.all(keys.filter(key => key.kty === 'RSA' && key.kid).map(async key => [key.kid,
    await crypto.subtle.importKey('jwk', key, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']),
  ]));
  signingKeys = new Map(imported);
  keysLoadedAt = Date.now();
  const lifetime = Number(response.headers.get('Cache-Control')?.match(/max-age=(\d+)/i)?.[1] || 300);
  keysExpire = keysLoadedAt + lifetime * 1000;
}

async function authenticate(request, project) {
  const authorization = request.headers.get('Authorization') || '';
  const token = authorization.match(/^Bearer ([a-zA-Z0-9_.-]{1,8192})$/)?.[1];
  const unauthorized = new GatewayError(401, 'Đăng nhập Mindclock để tiếp tục.');
  if (!token || !project) throw unauthorized;
  let header;
  let claims;
  let signature;
  const [head, body, sig, extra] = token.split('.');
  try {
    if (!head || !body || !sig || extra !== undefined) throw unauthorized;
    const reader = new TextDecoder('utf-8', { fatal: true });
    header = JSON.parse(reader.decode(decode(head)));
    claims = JSON.parse(reader.decode(decode(body)));
    signature = decode(sig);
  } catch { throw unauthorized; }
  const now = Math.floor(Date.now() / 1000);
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || !claims ||
      claims.aud !== project || claims.iss !== `https://securetoken.google.com/${project}` ||
      typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128 ||
      !Number.isInteger(claims.exp) || claims.exp <= now || !Number.isInteger(claims.iat) || claims.iat > now ||
      !Number.isInteger(claims.auth_time) || claims.auth_time > now ||
      !claims.firebase?.sign_in_provider || claims.firebase.sign_in_provider === 'anonymous') throw unauthorized;
  if (Date.now() >= keysExpire || (!signingKeys.has(header.kid) && Date.now() - keysLoadedAt > 60_000)) {
    keysPending ||= loadKeys().finally(() => { keysPending = null; });
    try { await keysPending; }
    catch { throw new GatewayError(503, 'Chưa xác thực được tài khoản. Hãy thử lại.'); }
  }
  const key = signingKeys.get(header.kid);
  if (!key || !await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, new TextEncoder().encode(`${head}.${body}`))) {
    throw unauthorized;
  }
  return claims.sub;
}

async function readRequest(request) {
  if (!request.body || !request.headers.get('Content-Type')?.startsWith('application/json')) {
    throw new GatewayError(415, 'Yêu cầu AI phải ở định dạng JSON.');
  }
  const tooLarge = new GatewayError(413, 'Tài liệu gửi đến AI quá lớn. Hãy chia thành nhiều lượt.');
  if (Number(request.headers.get('Content-Length')) > maxBody) throw tooLarge;
  const stream = request.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await stream.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBody) {
      await stream.cancel();
      throw tooLarge;
    }
    chunks.push(decoder.decode(value, { stream: true }));
  }
  chunks.push(decoder.decode());
  try { return JSON.parse(chunks.join('')); }
  catch { throw new GatewayError(400, 'Yêu cầu AI sai định dạng.'); }
}

function contentParts(parts) {
  const badInput = new GatewayError(400, 'Nội dung gửi đến AI không hợp lệ.');
  if (!Array.isArray(parts) || !parts.length || parts.length > 32) throw badInput;
  let textLength = 0;
  let imageCount = 0;
  const content = parts.map(part => {
    if (typeof part === 'string') {
      textLength += part.length;
      return { text: part };
    }
    const image = part?.inlineData;
    if (image?.mimeType !== 'image/jpeg' || typeof image.data !== 'string' ||
        !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(image.data)) throw badInput;
    imageCount++;
    return { inlineData: { mimeType: image.mimeType, data: image.data } };
  });
  if (!textLength || textLength > maxText || imageCount > 15) throw badInput;
  return content;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowOrigin = origin && env.ALLOWED_ORIGINS?.split(',').map(value => value.trim()).includes(origin);
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
    if (allowOrigin) Object.assign(headers, { 'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' });
    const reply = (data, status = 200) => Response.json(data, { status, headers });
    if (!allowOrigin) return reply({ error: 'Nguồn truy cập chưa được phép.' }, 403);
    const path = new URL(request.url).pathname;
    if (!['/api/ai', '/api/bank-info', '/api/bank-classify'].includes(path)) return reply({ error: 'Không tìm thấy chức năng AI.' }, 404);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply({ error: 'Phương thức không được hỗ trợ.' }, 405);
    try {
      if (path !== '/api/ai') {
        await verifyProcessor(request, env);
        const { success } = await env.USER_AI_LIMIT.limit({ key: 'mindclock-bank-processor' });
        if (!success) throw new GatewayError(429, 'Hãy đợi một phút trước khi xử lý đợt tiếp theo.');
        if (path === '/api/bank-info') {
          const body = await readRequest(request);
          if (body.provider === 'deploy8-probe') {
            if (!env.DEPLOY8_API_KEY) return reply({ available: false, reason: 'not_configured' });
            const key = env.DEPLOY8_API_KEY.trim().replace(/^Bearer\s+/i, '');
            const model = 'deepseek-ai/deepseek-v4.1-flash-1214';
            const response = await fetch('https://api-cdn.deploy.com/api/v1/chat/completions', {
              method: 'POST',
              headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
              body: JSON.stringify({ model, max_completion_tokens: 32, reasoning_effort: 'none',
                messages: [{ role: 'user', content: 'Tính 2 + 2. Chỉ trả lời bằng số.' }] }),
              signal: AbortSignal.timeout(30000),
            });
            const data = await response.json().catch(() => ({}));
            return reply({ available: response.ok && Boolean(data.choices?.[0]?.message?.content),
              status: response.status, model, answer: data.choices?.[0]?.message?.content || '',
              reason: response.ok ? '' : String(data.error?.message || 'service_error').replaceAll(key, '[redacted]').slice(0, 300),
              usage: data.usage || null });
          }
          if (body.provider === 'gemini1-models') {
            if (!env.GEMINI1_API_KEY) return reply({ available: false, reason: 'not_configured' });
            const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', {
              headers: { 'x-goog-api-key': env.GEMINI1_API_KEY }, signal: AbortSignal.timeout(20000),
            });
            const data = await response.json().catch(() => ({}));
            return reply({ available: response.ok, status: response.status,
              reason: response.ok ? '' : data.error?.status || 'service_error',
              models: (data.models || []).filter(model => model.supportedGenerationMethods?.includes('generateContent'))
                .map(model => model.name) });
          }
          if (body.provider === 'gemini1-probe') {
            if (!env.GEMINI1_API_KEY) return reply({ available: false, reason: 'not_configured' });
            const model = 'gemini-3.5-flash-lite';
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
              method: 'POST',
              headers: { 'x-goog-api-key': env.GEMINI1_API_KEY, 'Content-Type': 'application/json' },
              body: JSON.stringify({ contents: [{ parts: [{ text: 'Tính 2 + 2. Chỉ trả lời bằng số.' }] }],
                generationConfig: { maxOutputTokens: 128 } }),
              signal: AbortSignal.timeout(20000),
            });
            const data = await response.json().catch(() => ({}));
            return reply({ available: response.ok && Boolean(data.candidates?.[0]?.content?.parts?.some(part => part.text)),
              status: response.status, model, answer: data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('') || '',
              reason: response.ok ? '' : data.error?.status || 'service_error',
              detail: response.ok ? '' : String(data.error?.message || '').replaceAll(env.GEMINI1_API_KEY, '[redacted]').slice(0, 400),
              usage: data.usageMetadata || null });
          }
          if (body.provider === 'free-quota') return reply(await checkFreeProviders(env));
          if (body.provider === 'tokenrouter') return reply(await checkTokenRouter(env, body.free_probe === true, body.key === '1017'));
          return reply(body.diagnose === true ? await processorDiagnostics(env) : await processorInfo(env, body.key_id || 'deploy1'));
        }
        const result = await processBankClassification(env, await readRequest(request));
        return reply(result, result.status || 200);
      }
      const uid = await authenticate(request, env.FIREBASE_PROJECT);
      const { success } = await env.USER_AI_LIMIT.limit({ key: uid });
      if (!success) throw new GatewayError(429, 'Bạn vừa gửi nhiều yêu cầu AI. Hãy thử lại sau một phút.');
      const body = await readRequest(request);
      if (body?.task === 'practice-question') return reply(await generatePracticeQuestion(env, contentParts(body.parts), responses, uid));
      if (body?.task === 'classify-learning') return reply(await classifyQuestions(env, contentParts(body.parts)));
      if (body?.task === 'suggest' || body?.task === 'study') {
        return reply(await review(env, body.task, contentParts(body.parts), responses, uid));
      }
      if (body?.task === 'image-questions' || body?.task === 'image-key') return reply(await imageTask(env, body.task, contentParts(body.parts)));
      throw new GatewayError(400, 'Thao tác AI không hợp lệ.');
    } catch (error) {
      return error instanceof GatewayError ? reply({ error: error.message,
        ...(error.upstreamStatus ? { provider: error.provider, upstream_status: error.upstreamStatus,
          upstream_reason: error.upstreamReason, upstream_parameter: error.upstreamParameter,
          upstream_category: error.upstreamCategory } : {}) }, error.status) :
        reply({ error: 'Mindclock chưa hoàn tất được yêu cầu AI.' }, 500);
    }
  },
};
