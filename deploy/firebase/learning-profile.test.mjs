import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attemptEvidence, learningScopeId } from './learning-profile.js';
import { curriculumCandidates, curriculumChapters } from './curriculum.js';
import { assessLearning, learningModelVersion, learningObservation, mergeLearningObservations, selectPracticeQuestion } from './learning-model.js';

const assignment = { id: 1, chapter_id: 'physics-12-2', skill: 'formula', skill_label: 'Áp dụng phương trình trạng thái khí lí tưởng',
  difficulty: 'basic', evidence_status: 'verified' };
const observation = (index, difficulty = 'basic', correct = 1) => ({ key: `quiz${index % 3}/${index}`, quiz: `quiz${index % 3}`,
  attempt: String(index), created: index, difficulty, correct, guess: .25, weight: 1 });
const record = observations => ({ model_version: learningModelVersion, observations });

test('difficulty changes ability evidence for identical counts of correct answers', () => {
  const easy = assessLearning(record(Array.from({ length: 12 }, (_, i) => observation(i))));
  const hard = assessLearning(record(Array.from({ length: 12 }, (_, i) => observation(i, 'advanced'))));
  assert.ok(hard.ability > easy.ability + .5);
  const easyWrong = assessLearning(record(Array.from({ length: 12 }, (_, i) => observation(i, 'basic', 0))));
  const hardWrong = assessLearning(record(Array.from({ length: 12 }, (_, i) => observation(i, 'advanced', 0))));
  assert.ok(easyWrong.ability < hardWrong.ability - .5);
  assert.equal(easyWrong.level, 'foundation');
  assert.equal(hard.level, 'advanced');
  assert.equal(hard.difficulty_source, 'ai_estimate');
});

test('keeps sparse, conflicting and legacy evidence uncertain', () => {
  assert.equal(assessLearning(null).level, 'unknown');
  assert.equal(assessLearning({ samples: [{ matched: 100, units: 100 }], self_level: 'advanced' }).level, 'unknown');
  assert.equal(assessLearning(record([observation(1)])).assessment_status, 'insufficient');
  const mixed = [...Array.from({ length: 6 }, (_, i) => observation(i, 'basic', 0)),
    ...Array.from({ length: 6 }, (_, i) => observation(i + 6, 'advanced', 1))];
  const result = assessLearning(record(mixed));
  assert.equal(result.assessment_status, 'conflicting');
  assert.equal(result.level, 'unknown');
  assert.equal(result.confidence, undefined);
  assert.equal(result.target_difficulty, 'basic');
});

test('uses separate questions and chance correction while holding unverified assignments', () => {
  const questions = Array.from({ length: 16 }, (_, i) => observation(i, 'basic', 1));
  const mcq = assessLearning(record(questions));
  const open = assessLearning(record(questions.map(item => ({ ...item, guess: 0 }))));
  assert.ok(open.ability > mcq.ability);
  assert.equal(assessLearning(record([questions[0], questions[0]])).questions, 1);
  const base = { id: 1, kind: 'true_false', given: 'DS__', units: 4, matched: 1 };
  assert.equal(learningObservation(base, assignment, 'quiz', 'attempt', 1).correct, .5);
  assert.equal(learningObservation(base, assignment, 'quiz', 'attempt', 1).guess, .5);
  assert.equal(learningObservation({ ...base, given: null }, assignment, 'quiz', 'attempt', 1), null);
  assert.equal(learningObservation(base, { ...assignment, evidence_status: 'unresolved' }, 'quiz', 'attempt', 1), null);
  assert.equal(learningObservation(base, assignment, 'quiz', 'attempt', 1).weight, undefined);
});

test('merges fresh questions from the same quiz once without overwriting their first outcome', () => {
  const first = observation(1, 'basic', 0);
  const original = record([first]);
  const before = structuredClone(original);
  const merged = mergeLearningObservations(original, [{ ...first, correct: 1 }, observation(4)]);
  assert.equal(merged.length, 2);
  assert.equal(merged.find(item => item.key === first.key).correct, 0);
  assert.deepEqual(original, before);
  assert.equal(mergeLearningObservations(null, Array.from({ length: 130 }, (_, i) => observation(i))).length, 120);
});

test('selects fresh questions of the right skill and changes target after evidence', () => {
  const learner = { ...assessLearning(null), chapter_id: assignment.chapter_id, skill: 'formula' };
  const candidate = (id, difficulty, skill = 'formula') => ({ quiz: 'bank', question: { id }, assignment: { ...assignment, id, difficulty, skill } });
  const candidates = [candidate(1, 'advanced'), candidate(2, 'basic'), candidate(3, 'intermediate'), candidate(4, 'basic', 'graph')];
  assert.equal(selectPracticeQuestion(candidates, learner, new Set()).question.id, 2);
  const stronger = { ...learner, ...assessLearning(record(Array.from({ length: 16 }, (_, i) => observation(i, 'advanced', 1)))) };
  assert.equal(selectPracticeQuestion(candidates, stronger, new Set()).question.id, 1);
  assert.notEqual(selectPracticeQuestion(candidates, stronger, new Set(['bank/1'])).question.id, 1);
  assert.equal(selectPracticeQuestion([candidate(4, 'basic', 'graph')], learner, new Set()), null);
});

test('keeps all curriculum subjects, grades and chapter scopes distinct', async () => {
  assert.equal(new Set(curriculumChapters.map(chapter => chapter.id)).size, curriculumChapters.length);
  assert.equal(curriculumCandidates('Vật lý', '12').length, 4);
  for (const subject of new Set(curriculumChapters.map(chapter => chapter.subject))) {
    for (const grade of ['9', '10', '11', '12']) assert.ok(curriculumCandidates(subject, grade).length);
  }
  assert.notEqual(await learningScopeId('Vật lý', '', '11'), await learningScopeId('Vật lý', '', '12'));
  assert.notEqual(await learningScopeId('Vật lý', 'chapter/formula', '12'), await learningScopeId('Vật lý', 'chapter/graph', '12'));
  assert.equal(attemptEvidence({ questions: [{ units: 1, matched: 2 }] }, 'quiz', 'attempt'), null);
});

