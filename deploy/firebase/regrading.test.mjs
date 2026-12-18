import assert from 'node:assert/strict';
import test from 'node:test';
import { gradingProjection, regradeAttempt } from './regrading.js';

test('corrects all question types using frozen original weights and choices', () => {
  const attempt = { score: 7, max_score: 10, thpt: true, questions: [
    ...Array.from({ length: 5 }, (_, i) => ({ id: i + 1, kind: 'mcq', answer: 'A', given: 'A', max_score: .8 })),
    { id: 6, kind: 'true_false', answer: 'DDDD', given: 'DDDD', max_score: 3, explanation: 'Lời giải cũ' },
    { id: 7, kind: 'short', answer: '1', given: '2,0', max_score: 3 },
  ] };
  const original = structuredClone(attempt);
  const result = regradeAttempt(attempt, { 1: 'B', 6: 'DSDS', 7: '2' });
  assert.equal(result.score, 6.95);
  assert.equal(result.original_score, 7);
  assert.equal(result.questions[0].given, 'A');
  assert.equal(result.questions[5].matched, 2);
  assert.equal(result.questions[5].explanation, undefined);
  assert.equal(result.questions[6].given, '2,0');
  assert.equal(result.questions[6].matched, 1);
  assert.deepEqual(attempt, original);
});

test('keeps blanks wrong and keeps old answers when a question was removed', () => {
  const result = regradeAttempt({ score: 5, max_score: 10, thpt: false, questions: [
    { id: 1, kind: 'mcq', answer: 'A', given: null },
    { id: 2, kind: 'mcq', answer: 'B', given: 'B' },
  ] }, { 1: 'D', 3: 'C' });
  assert.equal(result.score, 5);
  assert.equal(result.answered, 1);
  assert.equal(result.questions[1].answer, 'B');
});

test('repeated corrections re-evaluate the original submission without accumulating marks', () => {
  const original = { score: 10, thpt: false, max_score: 10, questions: [{ id: 1, kind: 'mcq', answer: 'A', given: 'A' }] };
  assert.equal(regradeAttempt(original, { 1: 'B' }).score, 0);
  assert.equal(regradeAttempt(original, { 1: 'A' }).score, 10);
  assert.equal(regradeAttempt(original, { 1: 'A' }).regraded, false);
});

test('derived marks cannot replace the original choices or question content', () => {
  const projected = gradingProjection({ answer_revision: 2,
    questions: [{ id: 1, kind: 'mcq', answer: 'A', given: 'A', content: { prompt: 'Nội dung gốc' } }],
    result: { score: 0, questions: [{ id: 1, answer: 'B', given: 'B', matched: 0, units: 1, content: { prompt: 'Nội dung thay đổi' } }] },
  });
  assert.equal(projected.questions[0].given, 'A');
  assert.equal(projected.questions[0].answer, 'B');
  assert.equal(projected.questions[0].content.prompt, 'Nội dung gốc');
});
