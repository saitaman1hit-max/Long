import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkTokenRouter } from './provider-check.mjs';

test('TokenRouter checks only its own key and does not spend tokens by default', async context => {
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.tokenrouter.com/v1/models');
    assert.equal(options.headers.Authorization, 'Bearer fixture-tokenrouter-key');
    assert.equal(options.method, undefined);
    return Response.json({ data: [{ id: 'deepseek/deepseek-v4.1-flash-1214-free' }] });
  });
  const result = await checkTokenRouter({ TOKENROUTER_API_KEY: 'fixture-tokenrouter-key', DEEPSEEK_API_KEY: 'other-key' });
  assert.equal(result.authenticated, true); assert.equal(result.model_count, 1);
  assert.equal(result.free_probe.requested, false); assert.ok(!JSON.stringify(result).includes('fixture-tokenrouter-key'));
});

test('TokenRouter auth rejection never triggers a model call and redacts echoed keys', async context => {
  let calls = 0;
  context.mock.method(globalThis, 'fetch', async () => { calls++; return Response.json({ error: { code: 'ip_blocked', message: 'Denied fixture-tokenrouter-key sk-fixture-echo' } }, { status: 403 }); });
  const result = await checkTokenRouter({ TOKENROUTER_API_KEY: 'fixture-tokenrouter-key' }, true);
  assert.equal(result.authenticated, false); assert.equal(result.http_status, 403); assert.equal(calls, 1);
  assert.equal(result.error_code, 'ip_blocked');
  assert.ok(!JSON.stringify(result).includes('fixture-tokenrouter-key')); assert.ok(!JSON.stringify(result).includes('sk-fixture-echo'));
});

test('TokenRouter probe is fixed to the free model with a small output cap and no fallback', async context => {
  let calls = 0;
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++;
    if (url.endsWith('/models')) return Response.json({ data: [{ id: 'deepseek/deepseek-v4.1-flash-1214-free' }] });
    assert.equal(url, 'https://api.tokenrouter.com/v1/chat/completions');
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'deepseek/deepseek-v4.1-flash-1214-free'); assert.equal(body.max_tokens, 128);
    return Response.json({ choices: [{ message: { content: 'OK' } }], usage: { prompt_tokens: 5, completion_tokens: 1, total_tokens: 6 } });
  });
  const result = await checkTokenRouter({ TOKENROUTER_API_KEY: 'fixture-tokenrouter-key' }, true);
  assert.equal(calls, 2); assert.equal(result.free_probe.success, true); assert.equal(result.free_probe.tokens.total_tokens, 6);
});

test('TokenRouter uses the 1017 free model when the 1214 free model is unavailable', async context => {
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/models')) return Response.json({ data: [{ id: 'deepseek/deepseek-v4.1-flash-1017-free' }] });
    assert.equal(JSON.parse(options.body).model, 'deepseek/deepseek-v4.1-flash-1017-free');
    return Response.json({ choices: [{ message: { content: 'OK' } }] });
  });
  assert.equal((await checkTokenRouter({ TOKENROUTER_API_KEY: 'fixture-tokenrouter-key' }, true)).free_probe.success, true);
});
