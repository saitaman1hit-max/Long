const normalized = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd').toLowerCase().trim();

export async function verifiedStudyCacheKey(identity, questions, imagesById) {
  if (!identity || !globalThis.caches?.default || questions.length !== 1) return null;
  const question = questions[0];
  // Reuse only an explicit, neutral request to explain a question. Follow-up
  // objections and open-ended chat still need their actual conversation context.
  if (!/^(?:giai thich|giai|huong dan giai)\s+(?:cau\s*(?:so\s*)?)?\d{1,4}\s*[abcd]?[.!?\s]*$/.test(normalized(question.message))) return null;
  const { history, ...input } = question;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([
    'verified-study-arithmetic-v2', aiReliabilityPolicy, identity, input, [...imagesById.entries()],
  ])));
  const digest = [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, '0')).join('');
  return new Request(`https://mindclock-ai.saitaman1hit.workers.dev/__verified-study/${digest}`);
}

export async function readVerifiedStudy(key) {
  if (!key) return null;
  try {
    const response = await caches.default.match(key);
    if (!response) return null;
    const result = await response.json();
    const calculated = result.quality?.status === 'calculated' && result.quality.calculation?.status === 'verified';
    if (typeof result.reply !== 'string' || !result.reply.trim() || !result.quality.sources?.length ||
        !calculated && (result.quality?.status !== 'sourced' || result.quality.consistency?.agreements < 2)) return null;
    return { ...result, quality: { ...result.quality, reused: true } };
  } catch { return null; }
}

export async function writeVerifiedStudy(key, result, matchesStoredKey = false) {
  const calculated = result.quality.status === 'calculated' && result.quality.calculation?.status === 'verified';
  if (!key || !result.quality.sources?.length || !calculated && (!matchesStoredKey || result.quality.status !== 'sourced' || result.quality.consistency?.agreements < 2)) return;
  try { await caches.default.put(key, Response.json(result, { headers: { 'Cache-Control': 'public, max-age=1800' } })); }
  catch { /* A cache failure must not affect the verified response. */ }
}
import { aiReliabilityPolicy } from '../firebase/ai-quality.js';

