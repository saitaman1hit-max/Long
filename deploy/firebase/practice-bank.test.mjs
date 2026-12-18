import assert from 'node:assert/strict';
import { test } from 'node:test';
import { practiceTargets, rankBankQuestions, validateBankDataset, verifiedPracticeResult } from './practice-bank.js';
import { learningModelVersion } from './learning-model.js';
import { aiReliabilityPolicy } from './ai-quality.js';
import { exerciseTaxonomyVersion } from './exercise-types.js';

const item = { id: 'gas-1', chapter_id: 'physics-12-2', skill: 'formula', skill_label: 'Phương trình trạng thái khí',
  difficulty: 'basic', kind: 'mcq', prompt: 'Khí có thể tích không đổi. Nếu nhiệt độ tuyệt đối tăng gấp đôi, áp suất thay đổi thế nào?',
  items: ['Tăng gấp đôi', 'Giảm một nửa', 'Không đổi', 'Tăng gấp bốn'], answer: 'A', explanation: 'V không đổi nên p/T không đổi.', verified: true,
  exercise_type: 'physics.gas.isochoric', exercise_status: 'verified', taxonomy_version: exerciseTaxonomyVersion };
const record = (difficulty, correct) => ({ ...item,
  model_version: learningModelVersion, observations: Array.from({ length: 30 }, (_, i) => ({ key: `quiz${i % 3}/${i}`,
    quiz: `quiz${i % 3}`, attempt: 'attempt' + i, correct, guess: .25, difficulty, created: i })) });

test('targets use difficulty-aware assessment and actual answered mistakes', () => {
  assert.equal(practiceTargets([record('basic', 0)], []).length, 1);
  assert.equal(practiceTargets([record('advanced', 1)], []).length, 0);
  assert.equal(practiceTargets([{ ...record('basic', 0), exercise_type: '' }], []).length, 0,
    'Legacy broad skill records cannot select bank questions without a verified specific form');
  const mistake = { assignment: { ...item, evidence_status: 'verified' }, question: { given: 'B', matched: 0, units: 1 }, created: 1 };
  assert.equal(practiceTargets([], [mistake]).length, 1);
  const otherForm = { ...mistake, assignment: { ...mistake.assignment, exercise_type: 'physics.gas.isothermal' } };
  assert.equal(practiceTargets([], [mistake, otherForm]).length, 2, 'Two forms within the same chapter and skill stay separate');
  assert.equal(practiceTargets([], [{ ...mistake, question: { ...mistake.question, given: null } }]).length, 0);
  assert.equal(practiceTargets([], [{ ...mistake, assignment: { ...mistake.assignment, evidence_status: 'unresolved' } }]).length, 0);
  assert.equal(practiceTargets([], [{ ...mistake, question: { given: 'A', matched: 1, units: 1 } }]).length, 0);
  assert.equal(practiceTargets([], [{ ...mistake, question: { kind: 'true_false', given: 'D___', matched: 1, units: 4 } }]).length, 0,
    'Unanswered statements are not actual mistakes');
  assert.equal(practiceTargets([], [{ ...mistake, question: { kind: 'true_false', given: 'D___', matched: 0, units: 4 } }]).length, 1);
});

test('ranking isolates chapter and skill, excludes seen/unverified items and prefers appropriate difficulty', () => {
  const candidate = { ...item, active: true };
  const rows = [candidate, { ...candidate, id: 'seen' }, { ...candidate, id: 'advanced', difficulty: 'advanced' },
    { ...candidate, id: 'other', chapter_id: 'physics-12-3' }, { ...candidate, id: 'skill', skill: 'graph' },
    { ...candidate, id: 'unverified', verified: false }, { ...candidate, id: 'inactive', active: false },
    { ...candidate, id: 'wrong-form', exercise_type: 'physics.gas.isothermal' }];
  assert.deepEqual(rankBankQuestions(rows, { ...item, target_difficulty: 'basic' }, new Set(['seen'])).map(row => row.id), ['gas-1', 'advanced']);
});

test('bank contract validates every answer, unique IDs, curriculum and verified explanations', () => {
  const dataset = { version: 'mindclock-bank-v1', items: [item] };
  assert.equal(validateBankDataset(dataset)[0].subject, 'Vật lý');
  for (const invalid of [{ answer: 'E' }, { verified: false }, { explanation: '' }, { chapter_id: 'invented' },
    { items: ['only one'] }, { skill: 'invented' }, { exercise_type: 'invented' }, { exercise_status: 'unresolved' }, { kind: 'short', items: [], answer: 'abc' }]) {
    assert.throws(() => validateBankDataset({ ...dataset, items: [{ ...item, ...invalid }] }));
  }
  assert.throws(() => validateBankDataset({ ...dataset, items: [item, item] }));
  assert.equal(validateBankDataset({ ...dataset, items: [{ ...item, kind: 'short', items: [], answer: '1,50' }] })[0].answer, '1.5');
});

test('generated questions require explicit grounded agreement; missing quality never passes', () => {
  const generated = { ...item, content: { prompt: item.prompt, items: item.items }, assignment: { ...item, evidence_status: 'verified' },
    quality: { policy: aiReliabilityPolicy, status: 'sourced', grounding: { status: 'matched' }, consistency: { status: 'agreement', agreements: 2 } } };
  assert.equal(verifiedPracticeResult(generated, item), true);
  for (const patch of [{ quality: undefined }, { quality: { ...generated.quality, status: 'insufficient' } },
    { quality: { ...generated.quality, grounding: { status: 'missing' } } }, { explanation: '' }, { kind: 'short' }]) {
    assert.equal(verifiedPracticeResult({ ...generated, ...patch }, item), false);
  }
});

test('genetic options preserve meaningful allele case while identical choices remain invalid', () => {
  const biology = { ...item, chapter_id: 'biology-12-3', exercise_type: 'bio.inheritance.monohybrid',
    prompt: 'Ở một locus có hai allele A và a, kiểu gen nào dị hợp?',
    items: ['AA', 'Aa', 'aa', 'Không có kiểu gen dị hợp'], answer: 'B', explanation: 'Aa có hai allele khác nhau ở cùng một locus.' };
  assert.equal(validateBankDataset({ version: 'mindclock-bank-v1', items: [biology] })[0].answer, 'B');
  assert.throws(() => validateBankDataset({ version: 'mindclock-bank-v1', items: [{ ...biology, items: ['AA', 'AA ', 'aa', 'Không có'] }] }));
});
