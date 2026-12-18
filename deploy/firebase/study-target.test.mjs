import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveStudyQuestion, studyContextHistory, studyFocus, studyReference } from './study-target.js';

test('recognizes Vietnamese question and statement references', () => {
  for (const message of ['tôi chưa hiểu câu 21b vì sao lại đúng', 'giải câu số 21 b', 'nhận định b của câu 21', '21.b đúng vì sao']) {
    assert.deepEqual(studyReference(message), { numbers: [21], statements: ['b'] });
    assert.equal(studyFocus({ kind: 'true_false', number: 21, message }).index, 1);
  }
  assert.equal(studyFocus({ kind: 'true_false', number: 21, message: 'ý b có đúng không' }).statement, 'b');
});

test('does not silently narrow multi-statement questions or focus another selected question', () => {
  assert.equal(studyFocus({ kind: 'true_false', number: 21, message: 'ý a và b vì sao đúng' }), null);
  assert.equal(studyFocus({ kind: 'true_false', number: 20, message: 'câu 21b' }), null);
  assert.equal(studyFocus({ kind: 'mcq', number: 21, message: 'câu 21b' }), null);
});

test('routes explicit references without guessing when numbering is ambiguous', () => {
  const questions = [{ id: 1, number: 1 }, { id: 21, number: 21, kind: 'true_false' }];
  assert.equal(resolveStudyQuestion(questions, 1, 'vì sao câu 21b đúng').question.id, 21);
  assert.equal(resolveStudyQuestion(questions, 21, 'vì sao ý b đúng').question.id, 21);
  assert.match(resolveStudyQuestion(questions, 1, 'câu 99').error, /Không tìm thấy/);
  assert.match(resolveStudyQuestion([...questions, { id: 33, number: 21 }], 1, 'câu 21b').error, /nhiều câu/);
  assert.match(resolveStudyQuestion(questions, 1, 'câu 1 và câu 21').error, /một câu mỗi lần/);
});

test('keeps the student-defined statement during follow-ups and terminology corrections', () => {
  const question = { kind: 'true_false', number: 21, message: 'phải là alpha-1,2-glycoside chứ',
    history: [{ question: 'tôi chưa hiểu câu 21b vì sao lại đúng', reply: 'Giải thích ý b. Sau đó có thể hỏi ý a.' }] };
  assert.equal(studyFocus(question).statement, 'b');
  assert.equal(studyFocus({ ...question, message: 'vì sao ý c sai' }).statement, 'c');
  assert.equal(studyFocus({ ...question, message: 'giải lại cả câu' }), null);
  assert.equal(studyFocus({ ...question, message: 'giải câu 21' }), null);
  assert.equal(studyFocus({ ...question, history: [...question.history, { question: 'ý a và b', reply: '' }] }), null);
  assert.equal(studyFocus({ ...question, number: 22 }), null);
});

test('retains a scope anchor in long conversations and respects a later full-question reset', () => {
  const turns = [{ question: 'câu 21b đúng vì sao', reply: 'Giải thích ý b.' },
    ...Array.from({ length: 12 }, () => ({ question: 'giải thích tiếp giúp tôi', reply: 'Ví dụ.' }))];
  const history = studyContextHistory(turns);
  assert.equal(history.length, 7);
  assert.equal(studyFocus({ kind: 'true_false', number: 21, message: 'ký hiệu đó nghĩa là gì', history }).statement, 'b');
  const reset = studyContextHistory([...turns, { question: 'giải toàn bộ câu 21', reply: '' }, ...turns.slice(1)]);
  assert.equal(studyFocus({ kind: 'true_false', number: 21, message: 'tiếp theo thì sao', history: reset }), null);
});
