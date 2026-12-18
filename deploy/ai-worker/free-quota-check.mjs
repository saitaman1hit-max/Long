// A single small request per provider. This checks availability, not remaining quota.
export async function checkFreeProviders(env) {
  const [workers, groq] = await Promise.allSettled([
    (async () => {
      if (!env.AI?.run) return { available: false, reason: 'not_configured' };
      try {
        await env.AI.run('@cf/openai/gpt-oss-20b', { messages: [{ role: 'user', content: 'Say OK.' }], max_completion_tokens: 32 });
        return { available: true };
      } catch (error) {
        return { available: false, reason: error.status === 429 || /quota|neurons|daily.limit|limit.exceed/i.test(error.message || '') ? 'quota_or_rate_limit' : 'service_error',
          ...(Number.isInteger(error.status) ? { status: error.status } : {}) };
      }
    })(),
    (async () => {
      const key = env.GROQ_API_KEY || env.GROQ_API_key;
      if (!key) return { available: false, reason: 'not_configured' };
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ model: env.GROQ_CLASSIFIER_MODEL || 'openai/gpt-oss-20b',
          messages: [{ role: 'user', content: 'Say OK.' }], max_completion_tokens: 32, reasoning_effort: 'low' }) });
      await response.body?.cancel();
      const numeric = name => { const value = response.headers.get(name); return value !== null && /^\d+$/.test(value) ? Number(value) : null; };
      return { available: response.ok, status: response.status,
        ...(response.status === 429 ? { reason: 'quota_or_rate_limit' } : !response.ok ? { reason: 'service_or_auth_error' } : {}),
        remaining_requests: numeric('x-ratelimit-remaining-requests'), remaining_tokens: numeric('x-ratelimit-remaining-tokens'),
        reset_requests: response.headers.get('x-ratelimit-reset-requests'), reset_tokens: response.headers.get('x-ratelimit-reset-tokens') };
    })(),
  ]);
  const value = result => result.status === 'fulfilled' ? result.value : { available: false, reason: 'connection_error' };
  return { workers_ai: value(workers), groq: value(groq) };
}
