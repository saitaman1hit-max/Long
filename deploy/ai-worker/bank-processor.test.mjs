import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from './worker.mjs';
import { flashRates, maximumCallCost, normalizeBankKey } from './bank-processor.mjs';
import { reserveRequest, settleRequest, remainingBudget } from '../firebase/bank-budget.mjs';

const origin = 'https://mindclock-study.web.app';
const token = 'fixture-private-processor-token-0123456789';
const question = { id: 1, kind: 'mcq', content: { prompt: 'Một lượng khí có thể tích không đổi. Tăng nhiệt độ tuyệt đối hai lần thì áp suất thế nào?',
  items: ['Tăng hai lần', 'Giảm hai lần', 'Không đổi', 'Tăng bốn lần'] } };
const request = (path, body = {}, supplied = token) => new Request('https://fixture.workers.dev' + path, {
  method: 'POST', headers: { Origin: origin, Authorization: 'Bearer ' + supplied, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
function fixture(context, provider = 'deepseek') {
  const model = provider === 'deploy' ? 'deepseek-ai/deepseek-v4.1-flash-1214' : 'deepseek-flash';
  const state = { balance: 1, posts: 0, gets: 0, invalid: false, rejection: 0 };
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.startsWith(provider === 'deploy' ? 'https://api-cdn.deploy.com/api/v1/' : 'https://api.deepseek.com/'));
    if (url.endsWith('/models')) return Response.json({ data: [{ id: model }] });
    assert.equal(options.headers.Authorization, 'Bearer new-fixture-key', 'Dedicated key must not reuse old key');
    if (url.endsWith('/user/balance')) { state.gets++; return Response.json({ is_available: state.balance > 0, balance_infos: [{ currency: 'USD', total_balance: state.balance.toFixed(6) }] }); }
    state.posts++;
    if (state.rejection) return Response.json({ error: 'fixture rejection' }, { status: state.rejection });
    const body = JSON.parse(options.body);
    assert.equal(body.model, model);
    if (provider === 'deploy') { assert.equal(body.reasoning_effort, 'none'); assert.equal(body.max_completion_tokens, 6000); assert.equal(body.thinking, undefined); }
    else assert.equal(body.thinking.type, 'disabled');
    state.balance -= .001;
    const input = JSON.parse(provider === 'deploy' ? body.messages[1].content : body.messages[1].content[0].text);
    assert.equal(new Set(input.exercise_catalog.map(type => type.id)).size, input.exercise_catalog.length);
    assert.ok(input.exercise_candidates.every(item => item.candidates.every(id => input.exercise_catalog.some(type => type.id === id))));
    const data = { assignments: input.questions.map(q => ({ id: q.id, chapter_id: 'physics-12-2', skill: 'formula',
      skill_label: 'Đẳng tích', difficulty: 'basic', exercise_type: 'physics.gas.isochoric', source: 'Q' + q.id,
      quote: input.sources.find(source => source.id === 'Q' + q.id).text })) };
    return Response.json({ model: body.model, choices: [{ message: { content: state.invalid ? 'invalid JSON' : JSON.stringify(data) } }],
      usage: { prompt_tokens: 1000, completion_tokens: 100, total_tokens: 1100,
        ...(provider === 'deploy' ? { prompt_tokens_details: { cached_tokens: 200 } } : { prompt_cache_hit_tokens: 0 }) } });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, 'DEEPSEEKV4.1_API_KEY': 'new-fixture-key', DEEPSEEK_API_KEY: 'old-fixture-key',
    BANK_CLASSIFIER_PROVIDER: provider, DEEPSEEK_FALLBACK: 'true', USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  return { state, call: (path, body, provided) => worker.fetch(request(path, body, provided), env) };
}
test('new classifier key remains server-side and info checks do not bill model calls', async context => {
  const { state, call } = fixture(context);
  const response = await call('/api/bank-info');
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.model_available, true); assert.equal(result.account.amounts[0].total, 1);
  assert.equal(state.posts, 0);
  assert.ok(!JSON.stringify(result).includes('fixture-key'));
});
test('common copy/paste wrappers are normalized without exposing key values', () => {
  assert.equal(normalizeBankKey('  DEEPSEEKV4.1_API_KEY="Bearer sk-fixture-value-000000"  '), 'sk-fixture-value-000000');
  assert.equal(normalizeBankKey("'sk-fixture-value-000000'"), 'sk-fixture-value-000000');
});
test('private endpoint rejects unauthorized requests before any provider request', async context => {
  const { state, call } = fixture(context);
  const response = await call('/api/bank-classify', { subject: 'Vật lý', questions: [question], max_cost_usd: .1 }, 'wrong-token-00000000000000000000000000');
  assert.equal(response.status, 401); assert.equal(state.posts, 0); assert.equal(state.gets, 0);
});
test('DeepSeek-only classification runs two independent samples and returns a billing receipt', async context => {
  const { state, call } = fixture(context);
  const response = await call('/api/bank-classify', { subject: 'Vật lý', questions: [question], max_cost_usd: .1 });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.assignments[0].exercise_status, 'verified');
  assert.equal(result.assignments[0].quality.consistency.agreements, 2);
  assert.equal(state.posts, 2);
  assert.ok(result.billing.accounted_usd >= .002 && result.billing.accounted_usd < .002001);
  assert.equal(result.billing.usage.length, 2);
});
test('insufficient budget stops before a billable request', async context => {
  const { state, call } = fixture(context);
  const response = await call('/api/bank-classify', { subject: 'Vật lý', questions: [question], max_cost_usd: .0000001 });
  assert.equal(response.status, 402); assert.equal(state.posts, 0);
  const data = await response.json(); assert.equal(data.stop_reason, 'budget_limit'); assert.equal(data.billing.accounted_usd, 0);
});
test('invalid model JSON still retains its charged token receipt', async context => {
  const { state, call } = fixture(context); state.invalid = true;
  const response = await call('/api/bank-classify', { subject: 'Vật lý', questions: [question], max_cost_usd: .1 });
  assert.equal(response.status, 502);
  const data = await response.json(); assert.ok(data.billing.accounted_usd >= .001); assert.equal(data.billing.usage.length, 1);
});
test('budget ledger reserves unconfirmed calls and never permits a second unknown expense', () => {
  const ledger = { limit_usd: 1, accounted_usd: 0, requests: [] };
  assert.equal(reserveRequest(ledger, 'one'), 1); assert.equal(remainingBudget(ledger), 0);
  assert.throws(() => reserveRequest(ledger, 'two'));
  assert.throws(() => settleRequest(ledger, 'one', {})); assert.equal(remainingBudget(ledger), 0);
  settleRequest(ledger, 'one', { accounted_usd: .02, usage: [] });
  assert.equal(remainingBudget(ledger), .98);
});
test('Flash price bounds include peak-hour transitions and known maximum output', () => {
  assert.equal(flashRates(Date.parse('2026-12-16T00:00:00Z')).miss, .15);
  assert.equal(flashRates(Date.parse('2026-12-16T02:00:00Z')).miss, .30);
  assert.equal(flashRates(Date.parse('2026-12-16T00:59:00Z')).miss, .30);
  assert.equal(flashRates(Date.parse('2026-12-19T02:00:00Z')).miss, .15);
  assert.ok(maximumCallCost({ messages: [{ content: 'fixture' }], max_tokens: 6000 }) > .0072);
});

test('Deploy public catalog does not claim key authentication or invent a balance', async context => {
  const { state, call } = fixture(context, 'deploy');
  const response = await call('/api/bank-info');
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.provider, 'deploy-deepseek-v4.1'); assert.equal(data.auth_checked, false);
  assert.equal(data.account.available, null); assert.deepEqual(data.account.amounts, []);
  assert.equal(state.posts, 0); assert.equal(state.gets, 0);
});

test('new Deploy secret is used exclusively for bank processing', async context => {
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api-cdn.deploy.com/api/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer new-deploy-key');
    return Response.json({ error: 'fixture paused' }, { status: 405 });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, DEPLOY_API_KEY: 'new-deploy-key',
    DEEPSEEK_API_KEY: 'old-tutoring-key', BANK_CLASSIFIER_PROVIDER: 'deploy', USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const response = await worker.fetch(request('/api/bank-classify', { subject: 'Vật lý', questions: [question], max_cost_usd: .1 }), env);
  assert.equal(response.status, 402);
});

test('deploy2 classification sends only the explicitly selected secret and never falls back to deploy1', async context => {
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api-cdn.deploy.com/api/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer fixture-deploy2');
    return Response.json({ error: 'fixture paused' }, { status: 405 });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, DEPLOY_API_KEY: 'fixture-deploy1', DEPLOY2_API_KEY: 'fixture-deploy2',
    BANK_CLASSIFIER_PROVIDER: 'deploy', USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const payload = { key_id: 'deploy2', subject: 'Vật lý', questions: [question], max_cost_usd: .1 };
  assert.equal((await worker.fetch(request('/api/bank-classify', payload), env)).status, 402);
  delete env.DEPLOY2_API_KEY;
  assert.equal((await worker.fetch(request('/api/bank-classify', payload), env)).status, 503);
});

test('deploy3 uses its own key and fails closed if it is missing', async context => {
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api-cdn.deploy.com/api/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer fixture-deploy3');
    return Response.json({ error: 'fixture paused' }, { status: 405 });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, DEPLOY_API_KEY: 'fixture-deploy1',
    DEPLOY2_API_KEY: 'fixture-deploy2', DEPLOY3_API_KEY: 'fixture-deploy3', BANK_CLASSIFIER_PROVIDER: 'deploy',
    USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const payload = { key_id: 'deploy3', subject: 'Vật lý', questions: [question], max_cost_usd: .1 };
  assert.equal((await worker.fetch(request('/api/bank-classify', payload), env)).status, 402);
  delete env.DEPLOY3_API_KEY;
  assert.equal((await worker.fetch(request('/api/bank-classify', payload), env)).status, 503);
});

test('draining a selected bank key rejects before contacting any paid provider', async context => {
  let calls = 0;
  context.mock.method(globalThis, 'fetch', async () => { calls++; throw Error('must not call provider'); });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, DEPLOY2_API_KEY: 'fixture-deploy2',
    BANK_DRAIN_KEY: 'deploy2', BANK_CLASSIFIER_PROVIDER: 'deploy', USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const payload = { key_id: 'deploy2', subject: 'Vật lý', questions: [question], max_cost_usd: .1 };
  assert.equal((await worker.fetch(request('/api/bank-classify', payload), env)).status, 400);
  assert.equal(calls, 0);
});

test('Deploy 4 solves answers independently, never receives the source key, and accounts for both calls', async context => {
  let calls = 0;
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api-cdn.deploy.com/api/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer fixture-deploy4'); calls++;
    const body = JSON.parse(options.body);
    const input = JSON.parse(body.messages[1].content);
    assert.ok(!JSON.stringify(input).includes('secret-source-answer'));
    const output = { answers: [{ id: 1, answer: 'A', explanation: 'Theo định luật đẳng tích p/T không đổi.',
      source: 'Q1', quote: question.content.prompt }] };
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(output) } }],
      usage: { prompt_tokens: 1000, completion_tokens: 100, total_tokens: 1100 } });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, DEPLOY4_API_KEY: 'fixture-deploy4', DEPLOY_API_KEY: 'do-not-use',
    BANK_CLASSIFIER_PROVIDER: 'deploy', USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const payload = { key_id: 'deploy4', task: 'verify-answers', subject: 'Vật lý',
    questions: [{ ...question, answer: 'secret-source-answer' }], max_cost_usd: .1 };
  const response = await worker.fetch(request('/api/bank-classify', payload), env);
  const output = await response.json();
  assert.equal(response.status, 200); assert.equal(calls, 2);
  assert.equal(output.answers[0].answer, 'A'); assert.equal(output.answers[0].quality.consistency.agreements, 2);
  assert.equal(output.billing.usage.length, 2);
});

test('Deploy 4 classification uses its own key and the same paid accounting boundary', async context => {
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer fixture-deploy4');
    return Response.json({ error: 'fixture paused' }, { status: 405 });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, DEPLOY4_API_KEY: 'fixture-deploy4',
    BANK_CLASSIFIER_PROVIDER: 'deploy', USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const response = await worker.fetch(request('/api/bank-classify', { key_id: 'deploy4', subject: 'Vật lý', questions: [question], max_cost_usd: .1 }), env);
  assert.equal(response.status, 402);
  assert.ok((await response.json()).billing);
});

test('Deploy 4 withholds answer when independent solvers disagree', async context => {
  let calls = 0;
  context.mock.method(globalThis, 'fetch', async (_, options) => {
    const body = JSON.parse(options.body); calls++;
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify({ answers: [{ id: 1,
      answer: calls === 1 ? 'A' : 'B', explanation: 'Lời giải mẫu.', source: 'Q1', quote: question.content.prompt }] }) } }],
      usage: { prompt_tokens: 1000, completion_tokens: 100 } });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, DEPLOY4_API_KEY: 'fixture-deploy4',
    BANK_CLASSIFIER_PROVIDER: 'deploy', USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const response = await worker.fetch(request('/api/bank-classify', { key_id: 'deploy4', task: 'verify-answers', subject: 'Vật lý', questions: [question], max_cost_usd: .1 }), env);
  assert.equal((await response.json()).answers[0].answer, '');
});

test('Deploy uses the dedicated key and model, two samples, and its own cached-token prices', async context => {
  const { state, call } = fixture(context, 'deploy');
  const response = await call('/api/bank-classify', { subject: 'Vật lý', questions: [question], max_cost_usd: .1 });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(state.posts, 2); assert.equal(state.gets, 0);
  assert.equal(data.assignments[0].exercise_status, 'verified');
  assert.ok(Math.abs(data.billing.accounted_usd - .0002312) < .00000001);
  assert.equal(data.billing.basis, 'published-token-pricing');
  assert.ok(maximumCallCost({ max_completion_tokens: 6000 }, 'deploy') > .0021);
});

test('Deploy budget rejection precedes billing and paused accounts stop without provider fallback', async context => {
  const { state, call } = fixture(context, 'deploy');
  let response = await call('/api/bank-classify', { subject: 'Vật lý', questions: [question], max_cost_usd: .0000001 });
  assert.equal(response.status, 402); assert.equal(state.posts, 0);
  state.rejection = 405;
  response = await call('/api/bank-classify', { subject: 'Vật lý', questions: [question], max_cost_usd: .1 });
  assert.equal(response.status, 402); assert.equal(state.posts, 1);
});

test('TokenRouter uses two separate authorized free model keys for independent classifications', async context => {
  const seen = [];
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/models')) {
      const model = options.headers.Authorization === 'Bearer key-1017' ? 'deepseek/deepseek-v4.1-flash-1017-free' : 'deepseek/deepseek-v4.1-flash-1214-free';
      return Response.json({ data: [{ id: model }] });
    }
    const body = JSON.parse(options.body);
    seen.push({ model: body.model, auth: options.headers.Authorization });
    const input = JSON.parse(body.messages[1].content);
    const output = { assignments: input.questions.map(q => ({ id: q.id, chapter_id: 'physics-12-2', skill: 'formula',
      skill_label: 'Đẳng tích', difficulty: 'basic', exercise_type: 'physics.gas.isochoric', source: 'Q' + q.id,
      quote: input.sources.find(source => source.id === 'Q' + q.id).text })) };
    return Response.json({ model: body.model, choices: [{ message: { content: JSON.stringify(output) } }] });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, TOKENROUTER_API_KEY: 'key-1214', TOKENROUTER_1017_API_KEY: 'key-1017',
    USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const response = await worker.fetch(request('/api/bank-classify', { provider: 'tokenrouter', subject: 'Vật lý', questions: [question] }), env);
  assert.equal(response.status, 200);
  assert.deepEqual(seen, [
    { model: 'deepseek/deepseek-v4.1-flash-1214-free', auth: 'Bearer key-1214' },
    { model: 'deepseek/deepseek-v4.1-flash-1017-free', auth: 'Bearer key-1017' },
  ]);
  assert.equal((await response.json()).assignments[0].exercise_status, 'verified');
});

test('free bank classification uses free Workers AI and Groq without calling a paid provider', async context => {
  const seen = [];
  const resultFor = body => {
    const input = JSON.parse(body.messages[1].content);
    return { assignments: input.questions.map(q => ({ id: q.id, chapter_id: 'physics-12-2', skill: 'formula',
      skill_label: 'Đẳng tích', difficulty: 'basic', exercise_type: 'physics.gas.isochoric', source: 'Q' + q.id,
      quote: input.sources.find(source => source.id === 'Q' + q.id).text })) };
  };
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.startsWith('https://api.groq.com/')); seen.push('groq');
    const output = resultFor(JSON.parse(options.body));
    return Response.json({ choices: [{ message: { content: JSON.stringify(output) } }] });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, GROQ_API_KEY: 'fixture-groq', DEEPSEEK_API_KEY: 'do-not-use',
    AI: { run: async (_, body) => { seen.push('workers-ai'); return { response: JSON.stringify(resultFor(body)) }; } },
    USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const response = await worker.fetch(request('/api/bank-classify', { provider: 'free-pool', subject: 'Vật lý', questions: [question] }), env);
  assert.equal(response.status, 200); assert.deepEqual(seen, ['workers-ai', 'groq']);
  assert.equal((await response.json()).assignments[0].exercise_status, 'verified');
});

test('Groq free answer check uses only Groq twice and never sends the original answer', async context => {
  let calls = 0;
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'openai/gpt-oss-20b');
    assert.equal(JSON.stringify(body).includes('SECRET_SOURCE_ANSWER'), false);
    calls++;
    return Response.json({ choices: [{ message: { content: JSON.stringify({ answers: [{ id: 1, answer: 'A', explanation: 'p/T không đổi.', source: 'Q1', quote: 'thể tích không đổi' }] }) } }] });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, GROQ_API_KEY: 'test-key', USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const response = await worker.fetch(request('/api/bank-classify', { provider:'groq-free', task:'verify-answers', subject:'Vật lý', questions:[question], source_answer:'SECRET_SOURCE_ANSWER' }), env);
  assert.equal(response.status, 200);
  const result=await response.json();
  assert.equal(result.answers[0].answer,'A');
  assert.equal(calls,2);
});

test('Gemini 1 checks answers twice with its own key and never receives the source answer', async context => {
  let calls = 0;
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.match(url, /gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(options.headers['x-goog-api-key'], 'fixture-gemini1');
    assert.equal(options.body.includes('SECRET_SOURCE_ANSWER'), false);
    calls++;
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({
      answers: [{ id: 1, answer: 'A', explanation: 'p/T không đổi.', source: 'Q1', quote: 'thể tích không đổi' }],
    }) }] } }] });
  });
  const env = { ALLOWED_ORIGINS: origin, BANK_PROCESSOR_TOKEN: token, GEMINI1_API_KEY: 'fixture-gemini1',
    GEMINI_API_KEY: 'other-key', USER_AI_LIMIT: { limit: async () => ({ success: true }) } };
  const response = await worker.fetch(request('/api/bank-classify', {
    provider: 'gemini1-answer', task: 'verify-answers', subject: 'Vật lý', questions: [question],
    source_answer: 'SECRET_SOURCE_ANSWER',
  }), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).answers[0].answer, 'A');
  assert.equal(calls, 2);
});

test('Deploy 5 verification uses only its own key and has paid accounting', async context => {
  let calls=0;
  context.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(options.headers.Authorization,'Bearer fixture-deploy5');
    calls++;
    const body=JSON.parse(options.body);
    return Response.json({model:body.model,choices:[{message:{content:JSON.stringify({answers:[{id:1,answer:'A',explanation:'p/T không đổi.',source:'Q1',quote:question.content.prompt}]})}}],usage:{prompt_tokens:1000,completion_tokens:100,total_tokens:1100}});
  });
  const env={ALLOWED_ORIGINS:origin,BANK_PROCESSOR_TOKEN:token,deploy5_API_KEY:'fixture-deploy5',DEPLOY4_API_KEY:'not-used',BANK_CLASSIFIER_PROVIDER:'deploy',USER_AI_LIMIT:{limit:async()=>({success:true})}};
  const response=await worker.fetch(request('/api/bank-classify',{key_id:'deploy5',task:'verify-answers',subject:'Vật lý',questions:[question],max_cost_usd:.1}),env);
  assert.equal(response.status,200);assert.equal(calls,2);
  assert.equal((await response.json()).billing.usage.length,2);
});

test('Deploy 6 classification uses only its dedicated key', async context => {
  context.mock.method(globalThis,'fetch',async (_url,options)=>{
    assert.equal(options.headers.Authorization,'Bearer fixture-deploy6');
    return Response.json({error:'fixture paused'},{status:405});
  });
  const env={ALLOWED_ORIGINS:origin,BANK_PROCESSOR_TOKEN:token,DEPLOY6_API_KEY:'fixture-deploy6',DEPLOY4_API_KEY:'not-used',BANK_CLASSIFIER_PROVIDER:'deploy',USER_AI_LIMIT:{limit:async()=>({success:true})}};
  const response=await worker.fetch(request('/api/bank-classify',{key_id:'deploy6',subject:'Vật lý',questions:[question],max_cost_usd:.1}),env);
  assert.equal(response.status,402);
  assert.ok((await response.json()).billing);
});

test('Deploy 7 answer checks use only Deploy 7 and account for cost', async context => {
  let calls=0;
  context.mock.method(globalThis,'fetch',async (_url,options)=>{
    assert.equal(options.headers.Authorization,'Bearer fixture-deploy7'); calls++;
    const body=JSON.parse(options.body);
    return Response.json({model:body.model,choices:[{message:{content:JSON.stringify({answers:[{id:1,answer:'A',explanation:'p/T không đổi.',source:'Q1',quote:question.content.prompt}]})}}],usage:{prompt_tokens:1000,completion_tokens:100,total_tokens:1100}});
  });
  const env={ALLOWED_ORIGINS:origin,BANK_PROCESSOR_TOKEN:token,DEPLOY7_API_KEY:'fixture-deploy7',DEPLOY5_API_KEY:'not-used',BANK_CLASSIFIER_PROVIDER:'deploy',USER_AI_LIMIT:{limit:async()=>({success:true})}};
  const response=await worker.fetch(request('/api/bank-classify',{key_id:'deploy7',task:'verify-answers',subject:'Vật lý',questions:[question],max_cost_usd:.1}),env);
  assert.equal(response.status,200);assert.equal(calls,2);assert.equal((await response.json()).billing.usage.length,2);
});

test('Deploy 6 answer checking uses its key only and keeps paid accounting', async context => {
  let calls=0;
  context.mock.method(globalThis,'fetch',async (_url,options)=>{
    assert.equal(options.headers.Authorization,'Bearer fixture-deploy6');calls++;
    const body=JSON.parse(options.body);
    return Response.json({model:body.model,choices:[{message:{content:JSON.stringify({answers:[{id:1,answer:'A',explanation:'p/T không đổi.',source:'Q1',quote:question.content.prompt}]})}}],usage:{prompt_tokens:1000,completion_tokens:100,total_tokens:1100}});
  });
  const env={ALLOWED_ORIGINS:origin,BANK_PROCESSOR_TOKEN:token,DEPLOY6_API_KEY:'fixture-deploy6',DEPLOY7_API_KEY:'unused',BANK_CLASSIFIER_PROVIDER:'deploy',USER_AI_LIMIT:{limit:async()=>({success:true})}};
  const response=await worker.fetch(request('/api/bank-classify',{key_id:'deploy6',task:'verify-answers',subject:'Vật lý',questions:[question],max_cost_usd:.1}),env);
  assert.equal(response.status,200);assert.equal(calls,2);assert.equal((await response.json()).billing.usage.length,2);
});

test('mixed free answer checking uses Workers AI and Groq only, independently', async context => {
  const output={answers:[{id:1,answer:'A',explanation:'p/T không đổi.',source:'Q1',quote:question.content.prompt}]};
  let groqCalls=0,workerCalls=0;
  context.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');groqCalls++;
    assert.equal(JSON.stringify(options.body).includes('secret-original-key'),false);
    return Response.json({choices:[{message:{content:JSON.stringify(output)}}]});
  });
  const env={ALLOWED_ORIGINS:origin,BANK_PROCESSOR_TOKEN:token,GROQ_API_KEY:'fixture',
    AI:{run:async (model,input)=>{workerCalls++;assert.equal(model,'@cf/openai/gpt-oss-20b');assert.equal(JSON.stringify(input).includes('secret-original-key'),false);return {response:JSON.stringify(output)}}},
    USER_AI_LIMIT:{limit:async()=>({success:true})}};
  const res=await worker.fetch(request('/api/bank-classify',{provider:'free-answer-mixed',task:'verify-answers',subject:'Vật lý',questions:[{...question,answer:'secret-original-key'}]}),env);
  assert.equal(res.status,200); assert.equal(workerCalls,1); assert.equal(groqCalls,1);assert.equal((await res.json()).answers[0].answer,'A');
});
