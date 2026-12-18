import assert from 'node:assert/strict';
import { test } from 'node:test';
import { curriculumChapter, curriculumCandidates } from './curriculum.js';
import { learningSkills } from './learning-model.js';
import { exerciseTypes, exerciseType, exerciseCandidates, exerciseTaxonomyVersion, validExerciseAssignment } from './exercise-types.js';

test('all seven subjects have controlled specific types with existing chapters and skills', () => {
  assert.equal(new Set(exerciseTypes.map(type => type.id)).size, exerciseTypes.length);
  assert.ok(exerciseTypes.length >= 150);
  for (const type of exerciseTypes) {
    assert.ok(type.label.length <= 120);
    assert.ok(type.chapter_ids.length);
    for (const id of type.chapter_ids) assert.equal(curriculumChapter(id)?.subject, type.subject, `${type.id}: ${id}`);
    for (const skill of type.skills) assert.ok(Object.hasOwn(learningSkills, skill), `${type.id}: ${skill}`);
  }
  for (const grade of ['9', '10', '11', '12']) assert.ok(curriculumCandidates('Sinh học', grade).length);
});

test('specific form validation distinguishes same chapter/skill and rejects stale taxonomy', () => {
  const item = { chapter_id: 'physics-12-2', skill: 'formula', exercise_type: 'physics.gas.isochoric',
    exercise_status: 'verified', taxonomy_version: exerciseTaxonomyVersion };
  assert.equal(validExerciseAssignment(item), true);
  for (const patch of [{ chapter_id: 'physics-12-1' }, { skill: 'vocabulary' }, { exercise_status: 'unresolved' },
    { taxonomy_version: 'old' }, { exercise_type: 'invented' }]) assert.equal(validExerciseAssignment({ ...item, ...patch }), false);
  assert.equal(exerciseType('bio.inheritance.recombination').label, 'Hoán vị gene và bản đồ di truyền');
});

test('retrieval proposes precise candidates without asserting verification', () => {
  assert.ok(exerciseCandidates({ subject: 'Sinh học', text: 'Xác định tần số hoán vị gene từ tỉ lệ giao tử liên kết' })
    .some(type => type.id === 'bio.inheritance.recombination'));
  assert.ok(exerciseCandidates({ subject: 'Vật lý', chapter_id: 'physics-12-2', text: 'Quá trình đẳng tích p/T không đổi' })
    .some(type => type.id === 'physics.gas.isochoric'));
  assert.ok(exerciseCandidates({ subject: 'Hóa học', text: 'Thủy phân hỗn hợp ester và chất béo', limit: 4 })
    .some(type => type.id === 'chem.ester.mixture'));
  assert.deepEqual(exerciseCandidates({ subject: 'Toán', text: '!!!' }), []);
  assert.ok(exerciseCandidates({ subject: 'Tiếng Anh', text: 'Mark the letter A B C or D to indicate the word whose underlined part differs from the other three in pronunciation.' })
    .some(type => type.id === 'eng.phonetics.pronunciation'));
  assert.ok(exerciseCandidates({ subject: 'Hóa học', text: 'Ở điều kiện thường kim loại nào ở trạng thái lỏng? Hg Zn Cu Ag' })
    .some(type => type.id === 'chem.metal.properties'));
});

test('formula notation retrieves integral and logarithm families without certifying them', () => {
  const integral = exerciseCandidates({ subject: 'Toán', text: String.raw`Cho \int_{0}^{1}f(x)dx=2; \int_{0}^{1}g(x)dx=5. \int_{0}^{1}[f(x)-2g(x)]dx bằng`, limit: 10 });
  assert.ok(integral.some(type => type.id === 'math.integral.definite'));
  assert.ok(exerciseCandidates({ subject: 'Toán', text: '∫ f(x) dx' }).some(type => type.id === 'math.integral.antiderivative'));
  assert.ok(exerciseCandidates({ subject: 'Toán', text: String.raw`Với a,b dương, log{\left(ab^2\right)} bằng`, limit: 10 })
    .some(type => type.id === 'math.log.expression'));
  assert.equal(exerciseCandidates({ subject: 'Toán', text: 'Thể tích khối lập phương cạnh 2a bằng' })[0].id, 'math.geometry.volume_synthetic');
  assert.ok(integral.every(type => !Object.hasOwn(type, 'exercise_status')));
  assert.ok(exerciseCandidates({ subject: 'Vật lý', text: String.raw`\int f(x) dx` }).every(type => type.subject === 'Vật lý'));
});
