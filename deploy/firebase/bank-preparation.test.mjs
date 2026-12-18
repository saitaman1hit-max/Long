import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialPreparation, sourceFingerprint, questionFingerprint, formClassification, mergeClassification,
  applyDecision, isReady, exportCheckedItem, progressFor } from './bank-preparation.mjs';
import { localRules, matchRules, validAudits, classifyByRules, LocalExampleIndex } from './bank-local-classifier.mjs';
import { runFreeBatch, runPreparationBatch, freePreparationEnv } from './bank-free-batch.mjs';
import { exerciseTaxonomyVersion } from './exercise-types.js';
import { aiReliabilityPolicy } from './ai-quality.js';
import { parseWranglerSession } from './bank-cloudflare-auth.mjs';
import { generateRouted } from '../ai-worker/providers.mjs';
import { applyAnswerOverlay } from './bank-answer-overlay.mjs';

const row = (patch = {}) => ({ id: 'fixture-1', source_commit: 'pinned', source_id: 'q1', source_path: 'eval/Physics/exam.json',
  subject: 'Vật lý', kind: 'mcq', prompt: 'Một lượng khí có thể tích không đổi. Nhiệt độ tuyệt đối tăng hai lần thì áp suất?',
  items: ['Tăng hai lần', 'Giảm hai lần', 'Không đổi', 'Tăng bốn lần'], answer: 'A', explanation: 'p/T không đổi.',
  question_images: [], explanation_images: [], missing_images: [], review_issues: [], ...patch });
const quality = { policy: aiReliabilityPolicy, status: 'sourced', grounding: { status: 'matched' }, consistency: { status: 'agreement', agreements: 2, samples: 2 } };
const assignment = (patch = {}) => ({ id: 1, chapter_id: 'physics-12-2', skill: 'formula', skill_label: 'Đẳng tích', difficulty: 'basic',
  exercise_type: 'physics.gas.isochoric', exercise_status: 'verified', evidence_status: 'verified', taxonomy_version: exerciseTaxonomyVersion,
  quality, quote: 'Thể tích không đổi', ...patch });
const checkedAnswer = (patch = {}) => ({ id: 1, answer: 'A', explanation: 'Thể tích không đổi nên p/T không đổi.', quality, ...patch });
const legacy = () => ({ source_commit: 'pinned', taxonomy_version: exerciseTaxonomyVersion, assignment: assignment(), answer_check: checkedAnswer() });
const context = rows => ({ items: rows.map(row => ({ row, state: initialPreparation(row) })) });
function auditsFor(source, ruleId) {
  const rule = localRules.find(rule => rule.id === ruleId);
  return validAudits([source], [{ rule_id: ruleId, rule_signature: rule.signature, anchor_id: source.id,
    question_fingerprint: questionFingerprint(source), reviewer: 'Fixture reviewer', note: 'Task and explicit condition match the form.' }]);
}

test('Cloudflare session expiry is checked before a batch without exposing credentials', () => {
  const session = parseWranglerSession('oauth_token = "fixture"\nexpiration_time = "2026-12-16T00:00:00Z"', Date.parse('2026-12-16T01:00:00Z'));
  assert.equal(session.expired, true);
  assert.equal(parseWranglerSession('oauth_token = "fixture"\nexpiration_time = "2026-12-17T00:00:00Z"', Date.parse('2026-12-16T01:00:00Z')).expired, false);
});

test('exact-template reuse preserves diacritics, allele case, negation and mathematical signs', () => {
  for (const [first, second] of [['AA', 'Aa'], ['mã', 'má'], ['x > 0', 'x < 0'], ['đúng', 'không đúng']]) {
    assert.notEqual(questionFingerprint(row({ prompt: first })), questionFingerprint(row({ prompt: second })));
  }
});

test('classification, answer and display migrate independently; blocked formatting does not discard verification', () => {
  const source = row({ prompt: row().prompt + ' $p/T$' });
  const state = initialPreparation(source, null, legacy());
  assert.equal(state.classification.status, 'verified');
  assert.equal(state.answer.status, 'verified');
  assert.equal(state.display.status, 'needs_review');
  assert.equal(isReady(state), false);
  assert.equal(exportCheckedItem(source, state), null);
  const summary = progressFor([{ row: source, state }]);
  assert.equal(summary.classification_complete, 1);
  assert.equal(summary.answer_verified, 1);
  assert.equal(summary.ready, 0);
});

test('answer corrections invalidate only answer evidence; changed question invalidates both phases', () => {
  const source = row(), previous = initialPreparation(source, null, legacy());
  const revisedKey = initialPreparation({ ...source, answer: 'B' }, previous);
  assert.equal(revisedKey.classification.status, 'verified');
  assert.equal(revisedKey.answer.status, 'pending');
  const revisedPrompt = initialPreparation({ ...source, prompt: 'Một câu hỏi khác.' }, previous);
  assert.equal(revisedPrompt.classification.status, 'pending');
  assert.equal(revisedPrompt.answer.status, 'pending');
  assert.equal(previous.answer.status, 'verified');
});

test('partial form labels cannot enter the bank and a source disagreement never becomes a verified answer', () => {
  const source = row();
  const state = initialPreparation(source, null, { ...legacy(), assignment: null });
  mergeClassification(state, formClassification(source, 'physics.gas.isochoric', 'reviewed-local-rule', [{ quote: source.prompt }]));
  assert.equal(state.classification.status, 'partial');
  assert.equal(exportCheckedItem(source, state), null);
  const wrong = initialPreparation(source, null, { ...legacy(), answer_check: checkedAnswer({ answer: 'B' }) });
  assert.equal(wrong.answer.status, 'conflict');
});

test('current fully checked state exports through the existing strict contract', () => {
  const source = row(), state = initialPreparation(source, null, legacy());
  assert.equal(exportCheckedItem(source, state).exercise_type, 'physics.gas.isochoric');
  assert.equal(exportCheckedItem({ ...source, answer: 'B' }, state), null);
  state.classification.exercise_type = 'physics.gas.isothermal';
  assert.equal(isReady(state), false);
});

test('manual decisions require provenance and complete scope; form approval cannot approve answers', () => {
  const source = row(), state = initialPreparation(source);
  const decision = { source_fingerprint: sourceFingerprint(source), reviewer: 'Teacher', note: 'V unchanged, so this is an isochoric process.', exercise_type: 'physics.gas.isochoric' };
  const result = applyDecision(source, state, decision);
  assert.equal(result.classification.form_status, 'verified');
  assert.equal(result.answer.status, 'pending');
  mergeClassification(result, formClassification(source, 'physics.gas.isothermal', 'ai-consensus', [{ quote: 'conflicting automatic result' }]));
  assert.equal(result.classification.exercise_type, 'physics.gas.isochoric');
  assert.equal(result.automatic_disagreement.exercise_type, 'physics.gas.isothermal');
  assert.throws(() => applyDecision(source, state, { ...decision, source_fingerprint: 'stale' }));
  assert.throws(() => applyDecision(source, state, { ...decision, chapter_id: 'physics-12-2' }));
  assert.throws(() => applyDecision(source, state, { ...decision, confirm_answer: true, answer: 'B', explanation: 'wrong key' }));
});

test('opposing verified labels are held rather than silently replaced', () => {
  const source = row(), state = initialPreparation(source);
  mergeClassification(state, formClassification(source, 'physics.gas.isochoric', 'local', [{ quote: 'volume fixed' }]));
  mergeClassification(state, formClassification(source, 'physics.gas.isothermal', 'ai', [{ quote: 'temperature fixed' }]));
  assert.equal(state.classification.status, 'conflict');
  assert.equal(state.classification.alternatives.length, 2);
});

test('a rule needs a current audited source example; nearby vocabulary does not certify a form', () => {
  const source = row(), audits = auditsFor(source, 'physics-isochoric');
  assert.equal(classifyByRules(source, new Map()).form_status, 'proposed');
  assert.equal(classifyByRules(source, audits).form_status, 'verified');
  const rule = localRules.find(rule => rule.id === 'physics-isochoric');
  assert.equal(validAudits([source], [{ rule_id: rule.id, rule_signature: 'outdated', anchor_id: source.id,
    question_fingerprint: questionFingerprint(source), reviewer: 'R', note: 'N' }]).size, 0);
  assert.equal(classifyByRules(row({ prompt: 'Khí lí tưởng ở các trạng thái khác nhau.' }), audits), null);
});

test('rules inspect the question task, preserve condition distinctions and ignore distractor choices', () => {
  assert.equal(matchRules(row({ prompt: 'Một lượng khí biến đổi đẳng nhiệt.' }))[0].form, 'physics.gas.isothermal');
  assert.equal(matchRules(row({ prompt: 'Một lượng khí biến đổi đẳng áp.' }))[0].form, 'physics.gas.isobaric');
  assert.equal(matchRules(row({ prompt: 'Một bài điện trở.', items: ['Khí đẳng nhiệt', 'A', 'B', 'C'] })).length, 0);
  assert.ok(!matchRules(row({ subject: 'Hóa học', prompt: 'Điều chế ester: thêm acid axetic kết tinh, làm lạnh, thêm dung dịch NaCl bão hòa.' })).some(rule => rule.id === 'chem-crystallization'));
  assert.ok(!matchRules(row({ subject: 'Hóa học', prompt: 'Este X. Nung sản phẩm với hỗn hợp NaOH và CaO.' })).some(rule => rule.id === 'chem-ester-mixture'));
  assert.ok(!matchRules(row({ subject: 'Sinh học', prompt: 'Hai gen phân li độc lập cùng quy định một tính trạng.' })).some(rule => rule.id === 'bio-independent'));
  assert.ok(!matchRules(row({ subject: 'Sinh học', prompt: 'Một đột biến mất đoạn NST. Các gen có khả năng nhân đôi không?' })).some(rule => rule.id === 'bio-replication'));
});

test('English reading questions keep their task separate from incidental passage phrases', () => {
  const source = row({ subject: 'Tiếng Anh', prompt: 'Read the following passage. Its title mentions primary stress and closest in meaning. Question 32: The word they refers to what?' });
  assert.deepEqual(matchRules(source).map(rule => rule.id), ['eng-reading-reference']);
  const synonym = row({ subject: 'Tiếng Anh', prompt: 'Mark the word CLOSEST in meaning to the underlined word.' });
  const antonym = row({ subject: 'Tiếng Anh', prompt: 'Mark the word OPPOSITE in meaning to the underlined word.' });
  assert.deepEqual(matchRules(synonym).map(rule => rule.id), ['eng-synonym']);
  assert.deepEqual(matchRules(antonym).map(rule => rule.id), ['eng-antonym']);
});

test('nearest examples are suggestions only and stay within subject and answer format', () => {
  const source = row(), index = new LocalExampleIndex([{ row: source, exercise_type: 'physics.gas.isochoric' }]);
  const results = index.find(row({ id: 'new', prompt: 'Khí có nhiệt độ và áp suất thay đổi.' }));
  assert.equal(results[0].verification, 'suggestion-only');
  assert.equal(results[0].score, undefined);
  assert.deepEqual(index.find(row({ id: 'other', subject: 'Hóa học' })), []);
});

test('free batch uses one request for several unclear questions and does not classify clear local forms again', async () => {
  const data = context([row(), row({ id: 'q2' }), row({ id: 'q3' })]);
  mergeClassification(data.items[0].state, formClassification(data.items[0].row, 'physics.gas.isochoric', 'local', [{ quote: 'fixed volume' }]));
  let calls = 0, checkpoints = 0;
  const output = await runFreeBatch(data, { env: {}, stage: 'forms', limit: 3, batchSize: 4,
    services: { classify: async (_, content) => { calls++; const input = JSON.parse(content[0].text);
      assert.equal(input.questions.length, 2); return { assignments: input.questions.map(q => assignment({ id: q.id })) }; } },
    onCheckpoint: async () => { checkpoints++; } });
  assert.equal(calls, 1);
  assert.equal(checkpoints, 1);
  assert.equal(output.questions_touched, 2);
  assert.equal(data.items[0].state.classification.status, 'partial');
  assert.equal(data.items[1].state.classification.status, 'verified');
});

test('answers can be checked while classification or display is waiting', async () => {
  const data = context([row({ prompt: row().prompt + ' $p$' })]);
  await runFreeBatch(data, { env: {}, stage: 'answers', services: { answers: async () => ({ answers: [checkedAnswer()] }) } });
  assert.equal(data.items[0].state.classification.status, 'pending');
  assert.equal(data.items[0].state.answer.status, 'verified');
  assert.equal(data.items[0].state.display.status, 'needs_review');
});

test('answer overlays preserve concurrent classification and reject stale or conflicting evidence', () => {
  const source = row(), state = initialPreparation(source);
  mergeClassification(state, formClassification(source, 'physics.gas.isochoric', 'local', [{ quote: 'fixed volume' }]));
  const form = structuredClone(state.classification);
  const record = { ...checkedAnswer(), version: 'deploy4-answer-review-v1', id: source.id,
    source_fingerprint: sourceFingerprint(source), status: 'verified' };
  assert.equal(applyAnswerOverlay(source, state, { ...record, source_fingerprint: 'outdated' }), false);
  assert.equal(applyAnswerOverlay(source, state, { ...record, answer: 'B' }), false);
  assert.equal(applyAnswerOverlay(source, state, record), true);
  assert.equal(state.answer.status, 'verified'); assert.deepEqual(state.classification, form);
  assert.equal(applyAnswerOverlay(source, state, { ...record, status: 'conflict', proposed_answer: 'B' }), false);
  const fresh = initialPreparation(source);
  assert.equal(applyAnswerOverlay(source, fresh, { ...record, status: 'conflict', proposed_answer: 'B' }), true);
  assert.equal(fresh.answer.status, 'conflict'); assert.equal(fresh.answer.source_answer, 'A');
});

test('an independently grounded form consensus is stored without inventing chapter or difficulty', async () => {
  const data = context([row()]);
  await runFreeBatch(data, { env: {}, stage: 'forms', services: { classify: async () => ({ assignments: [{ id: 1,
    exercise_type: 'physics.gas.isochoric', exercise_status: 'verified', taxonomy_version: exerciseTaxonomyVersion,
    evidence_status: 'unresolved', form_quality: quality, quote: 'thể tích không đổi' }] }) } });
  assert.equal(data.items[0].state.classification.form_status, 'verified');
  assert.equal(data.items[0].state.classification.status, 'partial');
  assert.equal(data.items[0].state.classification.assignment, null);
  assert.equal(data.items[0].state.answer.status, 'pending');
});

test('quota failure saves progress and cannot enable a paid fallback', async () => {
  const data = context([row()]); let saved = false;
  const output = await runFreeBatch(data, { env: { DEEPSEEK_FALLBACK: 'true', DEEPSEEK_API_KEY: 'secret', GEMINI_API: 'secret' },
    stage: 'forms', services: { classify: async env => {
      assert.equal(env.DEEPSEEK_FALLBACK, 'false'); assert.equal(env.DEEPSEEK_API_KEY, undefined); assert.equal(env.GEMINI_API, undefined);
      throw Object.assign(Error('Quota'), { status: 429 });
    } }, onCheckpoint: async () => { saved = true; } });
  assert.equal(saved, true);
  assert.equal(output.stopped, 'free_quota');
  assert.equal(data.items[0].state.ai_attempts.forms.outcome, 'service_error');
  assert.equal(freePreparationEnv({ GEMINI_API_KEY: 'secret' }).GEMINI_API_KEY, undefined);
});

test('TokenRouter skips a transient failure and keeps the next successful classification', async () => {
  const data = context([row(), row({ id: 'q2' })]); let calls = 0;
  const output = await runPreparationBatch(data, { mode: 'tokenrouter-free', continueTransient: true, stage: 'forms', limit: 2, batchSize: 1,
    services: { classify: async () => { if (++calls === 1) throw Object.assign(Error('timeout'), { status: 504 });
      return { assignments: [assignment()] }; } } });
  assert.equal(output.stopped, ''); assert.equal(calls, 2);
  assert.equal(data.items[0].state.ai_attempts.forms.outcome, 'service_error');
  assert.equal(data.items[1].state.classification.status, 'verified');
});

test('TokenRouter stops after three consecutive failures instead of retrying forever', async () => {
  const data = context([row(), row({ id: 'q2' }), row({ id: 'q3' }), row({ id: 'q4' })]); let calls = 0;
  const output = await runPreparationBatch(data, { mode: 'tokenrouter-free', continueTransient: true, stage: 'forms', limit: 4, batchSize: 1,
    services: { classify: async () => { calls++; throw Object.assign(Error('timeout'), { status: 504 }); } } });
  assert.equal(calls, 3); assert.equal(output.stopped, 'free_service_error');
});

test('paid batches continue past a receipted error but stop for unknown charges', async () => {
  for (const safe of [true, false]) {
    const data = context([row(), row({ id: 'q2' })]); let calls = 0;
    const output = await runPreparationBatch(data, { mode: 'deepseek-v4.1', continueTransient: true, stage: 'forms', limit: 2, batchSize: 1,
      services: { classify: async () => { if (++calls === 1) throw Object.assign(Error('provider error'), { status: 502, safeToContinue: safe });
        return { assignments: [assignment()] }; } } });
    assert.equal(calls, safe ? 2 : 1);
    assert.equal(output.stopped, safe ? '' : 'provider_error');
    if (safe) assert.equal(data.items[1].state.classification.status, 'verified');
  }
});

test('a missing free fallback key cannot hide the actual Workers AI quota error', async () => {
  const env = freePreparationEnv({ AI: { run: async () => { throw Object.assign(Error('daily neurons limit'), { status: 429 }); } } });
  await assert.rejects(generateRouted(env, 'classify', { content: [{ text: 'fixture' }], instruction: 'fixture', schema: { type: 'object' } }), error => error.status === 429);
});
