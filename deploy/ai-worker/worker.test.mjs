import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { test } from 'node:test';
import worker from './worker.mjs';
import { generateRouted } from './providers.mjs';
import { classifyQuestions } from './classify.mjs';
import { anchoredSource, retrieveSources } from './reliability.mjs';

const origin = 'https://mindclock-study.web.app';
const project = 'onde-hoc-tap';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'fixture', alg: 'RS256', use: 'sig' };
const prompt = 'Cho hàm số f(x) = x². Tính đạo hàm tại x = 1.';
const image = { inlineData: { mimeType: 'image/jpeg', data: '/9j/AA==' } };

function token(overrides = {}) {
  const encode = object => Buffer.from(JSON.stringify(object)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const parts = [encode({ alg: 'RS256', kid: jwk.kid }), encode({ aud: project,
    iss: `https://securetoken.google.com/${project}`, sub: 'student', iat: now, exp: now + 1200,
    auth_time: now, firebase: { sign_in_provider: 'password' }, ...overrides })].join('.');
  return `${parts}.${sign('RSA-SHA256', Buffer.from(parts), privateKey).toString('base64url')}`;
}

function request(task, parts, options = {}) {
  return new Request('https://fixture.workers.dev/api/ai', { method: 'POST', headers: {
    Origin: options.origin || origin, Authorization: `Bearer ${options.token || token()}`,
    'Content-Type': 'application/json',
  }, body: JSON.stringify({ task, parts }) });
}

const question = (id = 1) => ({ id, kind: 'mcq', content: { prompt, items: ['2', '1', '0', '4'] }, sources: [], answer: 'A' });
const reviewParts = questions => [JSON.stringify(questions || [question()])];

function fixture(context) {
  const state = { calls: [], candidate: 0, verifier: 'A', flags: 'routine',
    disagreement: false, forgedQuote: false, groqError: 0, cloudflareError: 0, deepseekError: 0, classificationMismatch: false,
    wrongCode: false, keyMismatch: false, geminiError: 0, candidateAnswers: null,
    explanation: 'Đạo hàm là 2x, thay x = 1 được 2.', clarification: 'Kết quả dựa trên phép tính từ dữ kiện, không chỉ dựa vào cách gọi.',
    recoveryAnswer: null, checkedData: '', useRereadSource: false, recoveryForgedQuote: false,
    geminiVerificationError: 0, groqVisionError: 0, groqVerificationError: 0, imageLegibility: 'clear', imageText: null,
    duplicatePractice: false, exerciseMismatch: false };
  function output(schema, content, instruction, provider) {
    if (schema.properties.question) {
      const input = JSON.parse(content[0].text), source = input.sources[0];
      return { question: { prompt: state.duplicatePractice ? prompt : 'Cho hàm số g(x) = x². Tính đạo hàm tại x = 2.',
        items: ['4', '2', '0', '8'], answer: 'A', explanation: 'Đạo hàm là 2x; tại x=2 được 4.', source: source.id, quote: source.text } };
    }
    if (schema.properties.pages) return { pages: [{ image: 1, text: state.imageText || prompt + '\nBảng đáp án: 1 A; 2 B; mã đề 0123.', legibility: state.imageLegibility }] };
    if (schema.properties.assignments) {
      const input = JSON.parse(content[0].text);
      return { assignments: input.questions.map(question => {
        const source = input.sources.find(source => source.id === 'Q' + question.id);
        return { id: question.id, chapter_id: 'math-12-1', skill: 'formula', skill_label: 'Tính đạo hàm tại một điểm',
          exercise_type: state.exerciseMismatch && provider === 'groq' ? '' : 'math.derivative.calculate',
          difficulty: state.classificationMismatch && provider === 'groq' ? 'advanced' : 'basic',
          source: source.id, quote: source.text };
      }) };
    }
    if (schema.properties.code) {
      const { sources } = JSON.parse(content[0].text);
      const code = state.wrongCode && instruction.includes('thứ hai') ? '9999' : '0123';
      return { code, answers: [1, 2].map(number => ({ kind: 'mcq', number,
        answer: number === 1 ? 'A' : state.keyMismatch && instruction.includes('thứ hai') ? 'C' : 'B',
        source: sources[0].id, quote: sources[0].text })) };
    }
    if (schema.properties.title) {
      const { sources } = JSON.parse(content[0].text);
      return { title: 'Đạo hàm', questions: [{ id: 1, kind: 'mcq', prompt, items: ['2', '1', '0', '4'],
        answer: 'A', source: sources[0].id, quote: sources[0].text }] };
    }
    const properties = schema.properties.answers.items.properties;
    const parsed = JSON.parse(content[0].text);
    if (properties.verdict && !properties.explanation) return { answers: parsed.questions.map(question => ({
      id: question.id, answer: state.verifier, verdict: 'supported', source: parsed.sources[0].id, quote: parsed.sources[0].text,
    })) };
    if (properties.review) {
      state.candidate++;
      return { answers: parsed.map(question => {
        assert.equal(question.candidates, undefined, 'Samples must not see previous candidates');
        const source = question.sources.find(source => source.kind === 'question') || question.sources[0];
        return { id: question.id, answer: instruction.includes('BƯỚC XỬ LÝ BẤT ĐỒNG') && state.recoveryAnswer
          ? state.recoveryAnswer : state.candidateAnswers?.[(state.candidate - 1) % 2] ?? (state.disagreement && state.candidate % 2 === 0 ? 'B' : 'A'),
          explanation: state.explanation, ...(properties.clarification ? { clarification: state.clarification } : {}), review: state.flags, search: 'none',
          source: source.id, quote: state.forgedQuote || instruction.includes('BƯỚC XỬ LÝ BẤT ĐỒNG') && state.recoveryForgedQuote
            ? 'Một câu trích dẫn không có trong tài liệu.' : source.text };
      }) };
    }
    return { answers: parsed.map(question => ({ id: question.id, answer: state.verifier, explanation: 'Lời giải đã được đối chiếu.',
      ...(properties.clarification ? { clarification: state.clarification } : {}),
      ...(properties.checked_data ? { checked_data: state.checkedData } : {}),
      verdict: 'supported', source: state.useRereadSource ? `V${question.id}` : question.sources[0].id,
      quote: state.forgedQuote ? 'Một câu trích dẫn không có trong tài liệu.' : state.useRereadSource ? state.checkedData : question.sources[0].text })) };
  }
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.includes('www.googleapis.com')) return Response.json({ keys: [jwk] });
    if (url.includes('vi.wikipedia.org')) return Response.json({ query: { pages: [] } });
    const provider = url.includes('api.groq.com') ? 'groq' : url.includes('api.deepseek.com') ? 'deepseek' : 'gemini';
    const body = JSON.parse(options.body);
    const schema = provider === 'gemini' ? body.generationConfig.responseJsonSchema :
      provider === 'groq' ? body.response_format.json_schema.schema : JSON.parse(body.messages[0].content.split('JSON schema: ')[1]);
    const instruction = provider === 'gemini' ? body.systemInstruction.parts[0].text : body.messages[0].content;
    const content = provider === 'gemini' ? body.contents[0].parts : body.messages[1].content;
    const textContent = typeof content === 'string' ? [{ text: content }] : content;
    state.calls.push({ provider, body, schema, instruction, content: textContent });
    const errorStatus = provider === 'gemini' && schema.properties.answers?.items?.properties?.checked_data && state.geminiVerificationError
      ? state.geminiVerificationError : provider === 'groq' && Array.isArray(content) && state.groqVisionError
        ? state.groqVisionError : provider === 'groq' && schema.properties.answers?.items?.properties?.verdict && state.groqVerificationError
          ? state.groqVerificationError : state[provider + 'Error'];
    if (errorStatus) return Response.json({ error: provider === 'gemini'
      ? { status: 'FAILED_PRECONDITION', message: 'User location is not supported for this API.' } : 'fixture' }, { status: errorStatus });
    const result = output(schema, textContent, instruction, provider);
    return provider === 'gemini' ? Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(result) }] } }] })
      : Response.json({ choices: [{ message: { content: JSON.stringify(result) } }] });
  });
  const env = { FIREBASE_PROJECT: project, ALLOWED_ORIGINS: origin, GEMINI_API: 'gemini-fixture',
    GROQ_API_key: 'groq-fixture', DEEPSEEK_API_KEY: 'deepseek-fixture', DEEPSEEK_FALLBACK: 'true',
    USER_AI_LIMIT: { limit: async () => ({ success: true }) },
    AI: { run: async (model, body) => {
      state.calls.push({ provider: 'workers-ai', model, body });
      if (state.cloudflareError) throw Object.assign(new Error('rate limit exceeded'), { status: state.cloudflareError });
      const schema = body.response_format.json_schema.schema || body.response_format.json_schema;
      const content = typeof body.messages[1].content === 'string' ? [{ text: body.messages[1].content }] : body.messages[1].content;
      const result = output(schema, content, body.messages[0].content, 'workers-ai');
      return { response: JSON.stringify(result) };
    } },
  };
  return { state, env, call: (task, parts, options) => worker.fetch(request(task, parts, options), env) };
}

test('runs independent Groq samples with retrieved sources and no confidence scoring', async context => {
  const { state, call } = fixture(context);
  const response = await call('suggest', reviewParts());
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.answers[0].answer, 'A');
  assert.equal(result.answers[0].quality.consistency.samples, 2);
  assert.equal(result.answers[0].quality.grounding.status, 'matched');
  assert.equal(result.answers[0].quality.policy, 'grounded-consistency-v2');
  assert.equal(result.answers[0].quality.score, undefined);
  assert.equal(result.answers[0].quality.score_method, undefined);
  assert.deepEqual(state.calls.map(call => call.provider), ['groq', 'groq']);
  assert.ok(state.calls.every(call => call.body.model === 'openai/gpt-oss-120b'));
  assert.notEqual(state.calls[0].instruction, state.calls[1].instruction);
});

test('uses Gemini only for flagged or inconsistent answers and holds unresolved results', async context => {
  const { state, call } = fixture(context);
  state.disagreement = true;
  const agreed = await (await call('suggest', reviewParts())).json();
  assert.equal(agreed.answers[0].answer, 'A');
  assert.equal(agreed.answers[0].quality.consistency.samples, 3);
  assert.equal(agreed.answers[0].quality.consistency.agreements, 2);
  assert.deepEqual(state.calls.map(call => call.provider), ['groq', 'groq', 'gemini']);
  state.verifier = 'C';
  const held = await (await call('suggest', reviewParts())).json();
  assert.deepEqual(held.answers, []);
  state.forgedQuote = true;
  state.verifier = 'A';
  assert.deepEqual((await (await call('suggest', reviewParts())).json()).answers, []);
});

test('explains whether tutoring is held for answer disagreement or a mismatched citation', async context => {
  const { state, call } = fixture(context);
  state.disagreement = true;
  state.verifier = 'C';
  let held = await (await call('study', reviewParts())).json();
  assert.equal(held.quality.reason, 'answer_disagreement');
  assert.match(held.reply, /giải thêm một lượt độc lập/);
  state.verifier = 'A';
  state.forgedQuote = true;
  held = await (await call('study', reviewParts())).json();
  assert.equal(held.quality.reason, 'source_unmatched');
  assert.match(held.reply, /đoạn trích nguồn chưa khớp/);
  assert.equal(held.quality.score, undefined);
});

test('checks the requested true-false statement independently of unrelated answer differences', async context => {
  const { state, call } = fixture(context);
  state.candidateAnswers = ['SDSS', 'DDDD'];
  const q = { ...question(), number: 21, kind: 'true_false', answer: 'SDSS', message: 'tôi chưa hiểu câu 21b vì sao lại đúng' };
  const response = await call('study', reviewParts([q]));
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.quality.status, 'sourced');
  assert.equal(result.quality.consistency.samples, 2);
  assert.deepEqual(result.quality.scope, { kind: 'statement', statement: 'b', question: 21 });
  assert.deepEqual(state.calls.map(call => call.provider), ['groq', 'groq']);
  assert.equal(JSON.parse(state.calls[0].content[0].text)[0].focus.index, 1);
});

test('accepts a single focused D/S answer but still holds a verifier disagreement', async context => {
  const { state, call } = fixture(context);
  state.candidateAnswers = ['D', 'D'];
  const q = { ...question(), number: 21, kind: 'true_false', answer: 'SDSS', message: 'giải thích ý b' };
  let result = await (await call('study', reviewParts([q]))).json();
  assert.equal(result.quality.status, 'sourced');
  state.flags = 'hard';
  state.verifier = 'S';
  result = await (await call('study', reviewParts([q]))).json();
  assert.equal(result.quality.status, 'insufficient');
  assert.equal(result.quality.reason, 'answer_disagreement');
});

test('keeps statement verification scoped through a nomenclature follow-up', async context => {
  const { state, call } = fixture(context);
  state.candidateAnswers = ['SDSS', 'DDDD'];
  const q = { ...question(), number: 21, kind: 'true_false', answer: 'SDSS', message: 'phải là alpha-1,2-glycoside chứ',
    history: [{ question: 'tôi chưa hiểu câu 21b vì sao lại đúng', reply: 'Giải thích ý b.' }] };
  const result = await (await call('study', reviewParts([q]))).json();
  assert.equal(result.quality.status, 'sourced');
  assert.equal(result.quality.scope.statement, 'b');
  assert.equal(result.quality.consistency.samples, 2);
  assert.equal(JSON.parse(state.calls[0].content[0].text)[0].focus.index, 1);
});

test('returns the verified result, a causal explanation and a direct clarification', async context => {
  const { state, call } = fixture(context);
  state.candidateAnswers = ['D', 'D'];
  state.explanation = 'Liên kết nối C1 của đơn vị glucose với C2 của đơn vị fructose.';
  state.clarification = 'Glycoside là tên gọi tổng quát; cần xét đơn vị đường tham gia để phân biệt cách gọi cụ thể.';
  const q = { ...question(), number: 21, kind: 'true_false', answer: 'SDSS',
    message: 'câu 21b sai mà phải là liên kết glycoside mới đúng' };
  const result = await (await call('study', reviewParts([q]))).json();
  assert.match(result.reply, /^Kết quả: Ý b: Đúng\./);
  assert.ok(result.reply.includes('Giải thích:\n' + state.explanation));
  assert.ok(result.reply.includes('Điểm bạn đang thắc mắc:\n' + state.clarification));
  assert.ok(state.calls[0].schema.properties.answers.items.required.includes('clarification'));
  assert.match(state.calls[0].instruction, /không tự trở thành bằng chứng/);
});

test('does not expose a final result in hint mode', async context => {
  const { state, call } = fixture(context);
  state.explanation = 'Hãy áp dụng quy tắc đạo hàm của lũy thừa.';
  state.clarification = '';
  const result = await (await call('study', reviewParts([{ ...question(), help_mode: 'hint', message: 'Gợi ý nhỏ' }]))).json();
  assert.match(result.reply, /^Gợi ý:/);
  assert.ok(!result.reply.includes('Kết quả:'));
  assert.ok(!result.reply.includes('Đáp án A'));
  const explicit = await (await call('study', reviewParts([{ ...question(), help_mode: 'explain', message: 'chỉ gợi ý thôi' }]))).json();
  assert.match(explicit.reply, /^Gợi ý:/);
  assert.ok(!explicit.reply.includes('Kết quả:'));
});

test('sends a challenged answer to verification if its clarification is missing', async context => {
  const { state, call } = fixture(context);
  state.clarification = '';
  const result = await (await call('study', reviewParts([{ ...question(), message: 'Đáp án sai mà?' }]))).json();
  assert.equal(result.quality.status, 'sourced');
  assert.equal(result.quality.consistency.samples, 3);
  assert.deepEqual(state.calls.map(call => call.provider), ['groq', 'groq', 'gemini']);
  assert.match(result.reply, /^Kết quả: Đáp án A\./);
});

test('recovers disagreement by blind re-solving the data re-read from the original image', async context => {
  const { state, call } = fixture(context);
  state.candidateAnswers = ['S', 'S'];
  state.verifier = 'D';
  state.recoveryAnswer = 'D';
  state.checkedData = '1000 gam dung dịch bão hòa ở 40 độ C, 10% lượng nước ban đầu bay hơi; độ tan 32,4 và 21,1 g/100 g nước.';
  state.useRereadSource = true;
  const q = { ...question(), number: 22, kind: 'true_false', answer: 'DSDD', given: 'SSSS', hasImage: true,
    message: 'giải thích câu 22d', history: [{ question: 'đáp án là gì', reply: 'Lời đáp cũ' }] };
  const result = await (await call('study', [...reviewParts([q]), image])).json();
  assert.match(result.reply, /^Kết quả: Ý d: Đúng/);
  assert.equal(result.quality.consistency.samples, 4);
  assert.equal(result.quality.consistency.agreements, 2);
  assert.equal(result.quality.recovery.status, 'resolved');
  assert.equal(result.quality.sources[0].quote, state.checkedData);
  const retries = state.calls.filter(item => item.instruction?.includes('BƯỚC XỬ LÝ BẤT ĐỒNG'));
  assert.equal(retries.length, 1);
  const independent = JSON.parse(retries[0].content[0].text)[0];
  assert.equal(independent.image_text, state.checkedData);
  assert.equal(independent.answer, undefined);
  assert.equal(independent.given, undefined);
  assert.equal(independent.history, undefined);
  assert.ok(!independent.sources.some(source => source.image));
});

test('accepts a checked image citation without an extra solve when answers already agree', async context => {
  const { state, call } = fixture(context);
  state.candidateAnswers = ['D', 'D']; state.verifier = 'D'; state.flags = 'hard';
  state.checkedData = 'Khối lượng nước ban đầu là 1000/1,324 gam; phần trăm bay hơi được ghi là 10%.';
  state.useRereadSource = true;
  const q = { ...question(), number: 22, kind: 'true_false', answer: 'DSDD', hasImage: true, message: 'giải thích câu 22d' };
  const result = await (await call('study', [...reviewParts([q]), image])).json();
  assert.equal(result.quality.status, 'sourced');
  assert.equal(result.quality.consistency.samples, 3);
  assert.equal(result.quality.recovery, undefined);
  assert.equal(result.quality.sources[0].title, 'Ảnh câu hỏi (đọc lại)');
});

test('uses the independent answer vote while keeping the source-validated verifier explanation', async context => {
  const { state, call } = fixture(context);
  state.candidateAnswers = ['B', 'B']; state.verifier = 'A'; state.recoveryAnswer = 'A'; state.recoveryForgedQuote = true;
  const result = await (await call('study', reviewParts())).json();
  assert.equal(result.quality.recovery.status, 'resolved');
  assert.equal(result.quality.consistency.samples, 4);
  assert.equal(result.quality.sources[0].quote, prompt + '\n2\n1\n0\n4');
  assert.ok(!result.reply.includes('Một câu trích dẫn không có trong tài liệu.'));
});

test('does not accept a newly invented image source without an actual image', async context => {
  const { state, call } = fixture(context);
  state.flags = 'hard'; state.checkedData = 'Nguồn không được cung cấp trong yêu cầu.'; state.useRereadSource = true;
  const result = await (await call('study', reviewParts())).json();
  assert.equal(result.quality.status, 'insufficient');
  assert.equal(result.quality.reason, 'source_unmatched');
});

test('reuses verified explanations privately and invalidates them when the key changes', async context => {
  const previous = globalThis.caches;
  const entries = new Map();
  globalThis.caches = { default: { match: async key => entries.get(key.url)?.clone(),
    put: async (key, response) => { entries.set(key.url, response.clone()); } } };
  context.after(() => { if (previous === undefined) delete globalThis.caches; else globalThis.caches = previous; });
  const { state, call } = fixture(context);
  const q = { ...question(), number: 1, message: 'giải thích câu 1' };
  await call('study', reviewParts([q]));
  assert.equal(entries.size, 1);
  const calls = state.calls.length;
  const second = await (await call('study', reviewParts([{ ...q, history: [{ question: q.message, reply: 'Hỏi lại' }] }]))).json();
  assert.equal(second.quality.reused, true);
  assert.equal(state.calls.length, calls, 'A repeat request does not call the models again');
  await call('study', reviewParts([q]), { token: token({ sub: 'another-student' }) });
  assert.ok(state.calls.length > calls, 'Accounts never reuse each other’s personalized response');
  const before = state.calls.length;
  await call('study', reviewParts([{ ...q, answer: 'B' }]));
  assert.ok(state.calls.length > before, 'A changed answer key invalidates the old result');
});

test('never caches an unresolved result or a contextual objection', async context => {
  const previous = globalThis.caches;
  const entries = new Map();
  globalThis.caches = { default: { match: async key => entries.get(key.url)?.clone(),
    put: async (key, response) => { entries.set(key.url, response.clone()); } } };
  context.after(() => { if (previous === undefined) delete globalThis.caches; else globalThis.caches = previous; });
  const { state, call } = fixture(context);
  state.candidateAnswers = ['A', 'B']; state.verifier = 'C';
  const held = await (await call('study', reviewParts([{ ...question(), number: 1, message: 'giải thích câu 1' }]))).json();
  assert.equal(held.quality.status, 'insufficient');
  assert.equal(entries.size, 0);
  state.verifier = 'A'; state.candidateAnswers = ['A', 'A'];
  await call('study', reviewParts([{ ...question(), message: 'cách giải đó sai mà' }]));
  assert.equal(entries.size, 0);
});

test('verifies clear OCR text through authorized DeepSeek fallback when free vision is exhausted', async context => {
  const { state, call } = fixture(context);
  state.flags = 'hard'; state.geminiVerificationError = 429; state.groqVisionError = 429;
  state.cloudflareError = 429; state.groqVerificationError = 429;
  const result = await (await call('study', [...reviewParts([{ ...question(), hasImage: true }]), image])).json();
  assert.equal(result.quality.status, 'sourced');
  assert.equal(result.quality.verification_method, 'document_text_fallback');
  assert.ok(result.quality.providers.includes('deepseek'));
  const final = state.calls.findLast(item => item.provider === 'deepseek');
  assert.ok(!final.content.some(item => item.inlineData));
  assert.match(final.instruction, /checked_data phải để trống/);
});

test('does not replace an unreadable image with a text-only verification', async context => {
  const { state, call } = fixture(context);
  state.flags = 'hard'; state.imageLegibility = 'partial'; state.geminiVerificationError = 429;
  state.cloudflareError = 429; state.groqVisionError = 429;
  const response = await call('study', [...reviewParts([{ ...question(), hasImage: true }]), image]);
  assert.equal(response.status, 429);
  assert.equal(state.calls.filter(item => item.provider === 'deepseek').length, 0);
});

test('checks the final numerical conclusion even if every model agrees on the wrong D/S label', async context => {
  const previous = globalThis.caches;
  const entries = new Map();
  globalThis.caches = { default: { match: async key => entries.get(key.url)?.clone(),
    put: async (key, response) => { entries.set(key.url, response.clone()); } } };
  context.after(() => { if (previous === undefined) delete globalThis.caches; else globalThis.caches = previous; });
  const { state, call } = fixture(context);
  state.candidateAnswers = ['S', 'S']; state.verifier = 'S';
  state.imageText = 'Glycine. '.repeat(180) + `\nNhiệt độ (°C) | 20 | 40\nĐộ tan (g/100g nước) | 21,1 | 32,4\n` +
    'Lấy 1000 gam dung dịch glycine bão hòa ở 40°C, cô đặc để 10% khối lượng nước ban đầu bay hơi, làm nguội xuống 20°C. ' +
    'Nước chỉ bay hơi khi cô đặc; glycine không bay hơi, không bị phân hủy; tinh thể không chứa nước và không có hao hụt.\n' +
    'd) Khối lượng glycine kết tinh là 101,28 gam; chỉ làm tròn đến hàng phần trăm.';
  const q = { ...question(), number: 22, kind: 'true_false', answer: 'DSDS', hasImage: true, message: 'giải thích câu 22d' };
  const result = await (await call('study', [...reviewParts([q]), image])).json();
  assert.match(result.reply, /^Kết quả: Ý d: Đúng/);
  assert.equal(result.quality.status, 'calculated');
  assert.equal(result.quality.calculation.value, '101,28');
  assert.equal(result.quality.calculation.status, 'verified');
  assert.equal(result.quality.consistency.agreements, 0, 'Do not pretend the models agreed with the arithmetic check');
  assert.equal(result.quality.consistency.status, 'arithmetic_verified');
  assert.match(result.reply, /khác bảng đáp án đang lưu/);
  const calls = state.calls.length;
  const repeated = await (await call('study', [...reviewParts([q]), image])).json();
  assert.equal(repeated.quality.reused, true);
  assert.equal(repeated.quality.calculation.value, '101,28');
  assert.equal(state.calls.length, calls);
  const direct = await (await call('study', [...reviewParts([{ ...q, answer: 'DSDD' }]), image])).json();
  assert.equal(direct.quality.verification_method, 'exact_arithmetic');
  assert.equal(direct.quality.consistency.samples, 0);
  assert.equal(state.calls.filter(item => item.provider === 'groq').length, 2, 'Matching verified arithmetic does not need extra solver calls');
});

test('uses Workers AI then authorized DeepSeek fallback and respects fallback opt out', async context => {
  const { state, env, call } = fixture(context);
  state.groqError = 429;
  const cloud = await (await call('suggest', reviewParts())).json();
  assert.deepEqual(cloud.answers[0].quality.providers, ['workers-ai']);
  assert.deepEqual(state.calls.map(call => call.provider), ['groq', 'workers-ai', 'groq', 'workers-ai']);
  state.calls.length = 0;
  state.cloudflareError = 429;
  const paid = await (await call('suggest', reviewParts())).json();
  assert.deepEqual(paid.answers[0].quality.providers, ['deepseek']);
  assert.equal(state.calls.filter(call => call.provider === 'deepseek').length, 2);
  state.calls.length = 0;
  env.DEEPSEEK_FALLBACK = 'false';
  assert.equal((await call('suggest', reviewParts())).status, 429);
  assert.equal(state.calls.some(call => call.provider === 'deepseek'), false);
});

test('classifies with Workers AI and Groq and rejects inconsistent skill difficulty', async context => {
  const { state, call } = fixture(context);
  const input = [JSON.stringify({ subject: 'Toán', grade_level: '12', questions: [question()] })];
  const response = await call('classify-learning', input);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.assignments[0].chapter_id, 'math-12-1');
  assert.equal(data.assignments[0].quality.retrieval.method, 'curriculum-and-document');
  assert.deepEqual(state.calls.map(call => call.provider), ['workers-ai', 'groq']);
  assert.equal(state.calls[0].model, '@cf/openai/gpt-oss-20b');
  assert.equal(state.calls[1].body.model, 'openai/gpt-oss-20b');
  state.classificationMismatch = true;
  const held = await (await call('classify-learning', input)).json();
  assert.equal(held.assignments[0].chapter_id, '');
  assert.equal(held.assignments[0].evidence_status, 'unresolved');
  assert.equal(held.assignments[0].confidence, undefined);
  assert.equal(held.assignments[0].quality.consistency.status, 'unresolved');
});

test('reads images with Gemini before free text reasoning and retains learner context', async context => {
  const { state, call } = fixture(context);
  const parts = reviewParts([{ ...question(), hasImage: true, content: undefined,
    learner: { level: 'unknown', assessment_status: 'insufficient', skill: 'formula' }, help_mode: 'hint', message: 'Gợi ý nhỏ' }]);
  parts.push(image);
  const response = await call('study', parts);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.quality.consistency.samples, 2);
  assert.deepEqual(state.calls.map(call => call.provider), ['gemini', 'groq', 'groq']);
  const input = JSON.parse(state.calls[1].content[0].text)[0];
  assert.equal(input.learner.level, 'unknown');
  assert.equal(input.help_mode, 'hint');
  assert.ok(input.image_text.includes('Tính đạo hàm'));
});

test('creates grounded image questions using an independent solution without exposing draft answers', async context => {
  const { state, call } = fixture(context);
  const response = await call('image-questions', [JSON.stringify({ instruction: 'Tạo bài đạo hàm', kind: 'mcq', count: 3 }), image]);
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.questions.length, 1);
  assert.equal(result.questions[0].answer, undefined);
  assert.equal(result.questions[0].quality.consistency.samples, 2);
  assert.equal(result.questions[0].quality.grounding.status, 'matched');
  assert.deepEqual(state.calls.map(call => call.provider), ['gemini', 'gemini', 'gemini']);
  const check = JSON.parse(state.calls[2].content[0].text);
  assert.equal(check.questions[0].answer, undefined);
  state.verifier = 'B';
  assert.equal((await call('image-questions', [JSON.stringify({ instruction: 'Tạo bài', kind: 'mcq', count: 3 }), image])).status, 422);
});

test('reads image answer keys twice, preserves numbering and holds conflicts or wrong codes', async context => {
  const { state, call } = fixture(context);
  const parts = [JSON.stringify({ instruction: 'Đọc đáp án', code: '0123', questions: [{ kind: 'mcq', number: 1 }, { kind: 'mcq', number: 2 }] }), image];
  let result = await (await call('image-key', parts)).json();
  assert.equal(result.answers.length, 2);
  assert.equal(result.answers[1].answer, 'B');
  assert.equal(result.answers[0].quality.score, undefined);
  state.keyMismatch = true;
  result = await (await call('image-key', parts)).json();
  assert.equal(result.answers.length, 1);
  state.wrongCode = true;
  assert.deepEqual((await (await call('image-key', parts)).json()).answers, []);
});

test('retrieves relevant passages and validates exact citations, including short formulas', () => {
  const sources = [{ id: 'A', title: 'Điện học', text: 'Dòng điện chạy qua điện trở.' },
    { id: 'B', title: 'Đạo hàm', text: prompt }, { id: 'C', title: 'Công thức', text: 'E=mc²' }];
  assert.equal(retrieveSources('đạo hàm', sources, 1)[0].id, 'B');
  assert.equal(anchoredSource({ source: 'B', quote: 'Trích dẫn tự bịa không tồn tại' }, sources), null);
  assert.equal(anchoredSource({ source: 'C', quote: 'E=mc²' }, sources).id, 'C');
});

test('repairs citation formatting and source labels while preserving numerical facts', () => {
  const sources = [{ id: 'I1', title: 'Dữ kiện', text: 'Dung dịch ở 40°C, để 10% lượng nước ban đầu bay hơi; lượng nước còn lại là 100 g.' }];
  assert.equal(anchoredSource({ source: 'Q1', quote: 'Dung dịch ở 40 °C, để 10 % lượng nước ban đầu bay hơi' }, sources)?.id, 'I1');
  assert.equal(anchoredSource({ source: 'I1', quote: 'Dung dịch ở 40°C, để 16% lượng nước ban đầu bay hơi' }, sources), null);
  assert.equal(anchoredSource({ source: 'I1', quote: 'lượng nước còn lại là 100g.' }, sources)?.id, 'I1');
  assert.equal(anchoredSource({ source: 'I1', quote: 'lượng nước còn lại là 1000g.' }, sources), null);
});

test('validates auth, origin, unsupported input and request deadlines before billing', async context => {
  const { state, env, call } = fixture(context);
  assert.equal((await call('suggest', reviewParts(), { token: 'invalid' })).status, 401);
  assert.equal((await call('study', reviewParts(), { token: token({ aud: 'other' }) })).status, 401);
  assert.equal((await call('suggest', reviewParts(), { origin: 'https://other.example' })).status, 403);
  assert.equal((await call('unsupported', reviewParts())).status, 400);
  assert.equal((await call('image-key', ['Đọc ảnh'])).status, 400);
  await assert.rejects(generateRouted(env, 'solve', { deadline: Date.now() - 1 }), error => error.status === 504);
  assert.deepEqual(state.calls, []);
});

test('keeps image reading available through a native vision model when Gemini restricts server location', async context => {
  const { state, call } = fixture(context);
  state.geminiError = 400;
  const parts = [JSON.stringify({ instruction: 'Đọc đáp án', code: '0123', questions: [{ kind: 'mcq', number: 1 }] }), image];
  const response = await call('image-key', parts);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.answers[0].answer, 'A');
  assert.deepEqual(data.answers[0].quality.providers, ['workers-ai']);
  const visions = state.calls.filter(call => call.provider === 'workers-ai');
  assert.equal(visions.length, 3);
  assert.ok(visions.every(call => call.model === '@cf/qwen/qwen3.8-27b'));
  assert.ok(visions.every(call => call.body.messages[1].content.some(part => part.type === 'image_url')));
});

const practiceParts = () => [JSON.stringify({ seed: { ...question(), chapter_id: 'math-12-1', skill: 'formula',
  exercise_type: 'math.derivative.calculate', exercise_status: 'verified', taxonomy_version: 'exercise-types-v1',
  explanation: 'Đạo hàm của x² bằng 2x.', source_title: 'Kho đã kiểm tra' },
  target: { chapter_id: 'math-12-1', skill: 'formula', exercise_type: 'math.derivative.calculate', difficulty: 'basic', kind: 'mcq' }, avoid: [] })];

test('practice generates one grounded variation then solves it independently before returning answer and explanation', async context => {
  const { state, call } = fixture(context);
  const response = await call('practice-question', practiceParts());
  assert.equal(response.status, 200);
  const output = (await response.json()).question;
  assert.equal(output.answer, 'A');
  assert.ok(output.explanation);
  assert.equal(output.assignment.chapter_id, 'math-12-1');
  assert.equal(output.quality.grounding.status, 'matched');
  assert.equal(output.quality.consistency.agreements, 2);
  assert.equal(state.calls.length, 5);
  for (const sample of state.calls.slice(1, 3)) {
    const values = JSON.parse(sample.content[0].text);
    assert.equal(values[0].answer, undefined, 'Independent solvers cannot see the proposed answer');
    assert.equal(values[0].explanation, undefined);
  }
});

test('a broad chapter agreement cannot certify a disputed specific exercise type', async context => {
  const { state, call } = fixture(context);
  state.exerciseMismatch = true;
  const result = await (await call('classify-learning', [JSON.stringify({ subject: 'Toán', grade_level: '12', questions: [question()] })])).json();
  assert.equal(result.assignments[0].evidence_status, 'verified');
  assert.equal(result.assignments[0].exercise_status, 'unresolved');
  assert.equal(result.assignments[0].exercise_type, '');
  assert.equal((await call('practice-question', practiceParts())).status, 422);
});

test('bank preparation may preserve a grounded form consensus while grade/difficulty still needs review', async context => {
  const { state, env } = fixture(context);
  state.classificationMismatch = true;
  const result = await classifyQuestions(env, [{ text: JSON.stringify({ subject: 'Toán', grade_level: '12', questions: [question()] }) }], { separateForm: true });
  assert.equal(result.assignments[0].chapter_id, '');
  assert.equal(result.assignments[0].evidence_status, 'unresolved');
  assert.equal(result.assignments[0].exercise_type, 'math.derivative.calculate');
  assert.equal(result.assignments[0].exercise_status, 'verified');
  assert.equal(result.assignments[0].form_quality.consistency.agreements, 2);
});

test('practice withholds duplicated, ungrounded or unresolved questions and requires a real seed', async context => {
  const { state, call } = fixture(context);
  state.duplicatePractice = true;
  assert.equal((await call('practice-question', practiceParts())).status, 422);
  state.duplicatePractice = false;
  state.disagreement = true;
  state.verifier = 'C';
  assert.equal((await call('practice-question', practiceParts())).status, 422);
  state.disagreement = false;
  state.forgedQuote = true;
  assert.equal((await call('practice-question', practiceParts())).status, 422);
  assert.equal((await call('practice-question', [JSON.stringify({ target: {}, seed: {} })])).status, 400);
});
