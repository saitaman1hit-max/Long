import { assessLearning, learningModelVersion, learningDifficulties, validLearningAssignment } from './learning-model.js';
import { curriculumChapter } from './curriculum.js';
import { aiReliabilityPolicy, answerValue } from './ai-quality.js';
import { exerciseTaxonomyVersion, validExerciseAssignment } from './exercise-types.js';

export function verifiedPracticeResult(question, target) {
  const quality = question?.quality;
  return Boolean(question?.kind === target.kind && answerValue(question.kind, question.answer) &&
    typeof question.explanation === 'string' && question.explanation.trim() &&
    typeof question.content?.prompt === 'string' && question.content.prompt.trim() && question.content.prompt.length <= 2000 &&
    Array.isArray(question.content.items) && question.content.items.length === (question.kind === 'short' ? 0 : 4) &&
    question.content.items.every(item => typeof item === 'string' && item.trim() && item.length <= 400) &&
    question.assignment?.evidence_status === 'verified' && question.assignment.chapter_id === target.chapter_id &&
    question.assignment.skill === target.skill && validLearningAssignment(question.assignment) &&
    question.assignment.exercise_type === target.exercise_type && validExerciseAssignment(question.assignment) &&
    question.assignment.difficulty === (target.difficulty || target.target_difficulty) &&
    quality?.policy === aiReliabilityPolicy && quality.status === 'sourced' && quality.grounding?.status === 'matched' &&
    quality.consistency?.status === 'agreement' && quality.consistency.agreements >= 2);
}

const tokens = text => new Set(String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replaceAll('đ', 'd').split(/[^a-z0-9]+/).filter(word => word.length > 2));
export const practiceScopeKey = target => [target.chapter_id, target.skill, target.exercise_type || ''].join('~');
export const practiceFingerprint = question => JSON.stringify([question.kind,
  String(question.content?.prompt || question.label || '').normalize('NFC').replace(/\s+/g, ' ').trim(), question.content?.items || []]);

export function hasPracticeMistake(question) {
  const answered = question?.kind === 'true_false' ? [...String(question.given || '')].filter(value => value === 'D' || value === 'S').length : Number(Boolean(question?.given));
  return answered > 0 && Number.isInteger(question.matched) && question.matched >= 0 && question.matched < answered;
}

export function practiceTargets(records, mistakes) {
  const targets = new Map();
  for (const record of records) {
    if (record.model_version !== learningModelVersion || !validExerciseAssignment(record)) continue;
    const assessment = assessLearning(record);
    if (assessment.level !== 'foundation' && assessment.assessment_status !== 'conflicting') continue;
    targets.set(practiceScopeKey(record), { ...record, ...assessment, reason: 'needs_review', priority: 2 });
  }
  for (const mistake of mistakes) {
    if (!mistake.assignment || !validLearningAssignment(mistake.assignment) ||
        mistake.assignment.evidence_status !== 'verified' || !validExerciseAssignment(mistake.assignment) ||
        !hasPracticeMistake(mistake.question)) continue;
    const scope = { chapter_id: mistake.assignment.chapter_id, skill: mistake.assignment.skill, exercise_type: mistake.assignment.exercise_type,
      exercise_status: 'verified', taxonomy_version: exerciseTaxonomyVersion };
    const key = practiceScopeKey(scope);
    const record = records.find(item => practiceScopeKey(item) === key);
    const assessment = assessLearning(record);
    const current = targets.get(key);
    if (current?.seed && current.seed.created >= mistake.created) continue;
    targets.set(key, { ...record, ...scope, ...assessment, skill_label: mistake.assignment.skill_label,
      reason: 'previous_mistake', priority: current?.priority || 1,
      seed: mistake, target_difficulty: assessment.target_difficulty });
  }
  return [...targets.values()].sort((a, b) => b.priority - a.priority || (b.seed?.created || 0) - (a.seed?.created || 0))
    .slice(0, 12).map(target => ({ ...target, id: practiceScopeKey(target) }));
}

export function rankBankQuestions(items, target, exposed = new Set()) {
  const query = tokens([target.skill_label, target.seed?.question.content?.prompt, target.seed?.question.label,
    ...(target.seed?.question.content?.items || [])].join(' '));
  const distance = level => Math.abs(learningDifficulties[level] - learningDifficulties[target.target_difficulty || 'basic']);
  return items.filter(item => item.active === true && (item.verified === true || item.answer_status === 'source_unverified') && item.chapter_id === target.chapter_id &&
    item.skill === target.skill && item.exercise_type === target.exercise_type && validExerciseAssignment(item) &&
    Object.hasOwn(learningDifficulties, item.difficulty) &&
    ['mcq', 'true_false', 'short'].includes(item.kind) && !exposed.has(item.id))
    .map(item => ({ ...item, similarity: [...tokens([item.skill_label, item.topic, item.family, item.prompt].join(' '))]
      .filter(token => query.has(token)).length }))
    .sort((a, b) => Number(a.answer_status === 'source_unverified') - Number(b.answer_status === 'source_unverified') || distance(a.difficulty) - distance(b.difficulty) || b.similarity - a.similarity || a.id.localeCompare(b.id));
}

export function chapterBankPriorities(skills, records) {
  const skillPriority = skill => {
    if (skill.level === 'foundation' || skill.status === 'conflicting') return 0;
    if (skill.status === 'developing') return 1;
    if (skill.status === 'insufficient') return 2;
    return skill.level === 'advanced' ? 4 : 3;
  };
  const forms = new Map(records.filter(record => record.model_version === learningModelVersion && validExerciseAssignment(record))
    .map(record => {
      const assessment = assessLearning(record);
      const recent = record.observations?.slice(0, 5) || [];
      const priority = assessment.level === 'foundation' || assessment.assessment_status === 'conflicting' ? 0 :
        recent.some(observation => observation.correct < 1) ? 1 : 2;
      return [practiceScopeKey(record), priority];
    }));
  return {
    skills: [...skills].sort((a, b) => skillPriority(a) - skillPriority(b) ||
      (a.position ?? 0) - (b.position ?? 0) || a.questions - b.questions).map(skill => ({
      ...skill, target_difficulty: skill.status === 'insufficient' ? 'basic' : skill.target_difficulty,
    })),
    forms,
  };
}

export function validateBankDataset(dataset) {
  if (dataset?.version !== 'mindclock-bank-v1' || !Array.isArray(dataset.items) || !dataset.items.length || dataset.items.length > 10000) {
    throw Error('Kho cần version mindclock-bank-v1 và từ 1 đến 10.000 câu trong items.');
  }
  const ids = new Set();
  return dataset.items.map((item, index) => {
    const invalid = message => { throw Error(`Câu ${index + 1}: ${message}`); };
    if (typeof item.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(item.id) || ids.has(item.id)) invalid('mã câu phải duy nhất, gồm 1–40 ký tự không dấu, số, _ hoặc -.');
    ids.add(item.id);
    const chapter = curriculumChapter(item.chapter_id);
    if (!chapter || !validLearningAssignment({ ...item, evidence_status: 'verified' }) || !item.skill || !item.difficulty ||
        !validExerciseAssignment(item)) invalid('cần chương, dạng bài, kỹ năng và độ khó đã kiểm tra, đúng phiên bản phân loại.');
    if (!['mcq', 'true_false', 'short'].includes(item.kind) || typeof item.prompt !== 'string' || !item.prompt.trim() || item.prompt.length > 2000) invalid('nội dung hoặc dạng câu hỏi chưa hợp lệ.');
    if (!Array.isArray(item.items) || item.items.length !== (item.kind === 'short' ? 0 : 4) ||
        item.items.some(value => typeof value !== 'string' || !value.trim() || value.length > 400)) invalid('cần đủ lựa chọn hoặc mệnh đề, tối đa 400 ký tự mỗi mục.');
    if (new Set(item.items.map(value => value.normalize('NFC').replace(/\s+/g, ' ').trim())).size !== item.items.length) invalid('các lựa chọn hoặc mệnh đề không được trùng nhau.');
    const answer = answerValue(item.kind, item.answer);
    const status = item.answer_status || (item.verified === true ? 'verified' : '');
    const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : '';
    if (!answer || !['verified', 'source_unverified'].includes(status) ||
        (status === 'verified' && (item.verified !== true || !explanation)) ||
        (status === 'source_unverified' && item.verified !== false) || explanation.length > 2000)
      invalid('cần đáp án hợp lệ và trạng thái kiểm tra rõ ràng.');
    return { id: item.id, chapter_id: chapter.id, subject: chapter.subject, grade_level: chapter.grade_level,
      skill: item.skill, skill_label: item.skill_label, difficulty: item.difficulty, kind: item.kind,
      exercise_type: item.exercise_type, exercise_status: 'verified', taxonomy_version: exerciseTaxonomyVersion,
      prompt: item.prompt.trim(), items: item.items.map(value => value.trim()), answer, explanation, answer_status: status,
      family: String(item.family || '').slice(0, 120), topic: String(item.topic || '').slice(0, 100),
      source_title: String(item.source_title || 'Kho tài liệu Mindclock').trim().slice(0, 150) || 'Kho tài liệu Mindclock',
      reference: String(item.reference || '').slice(0, 500), active: true, verified: status === 'verified' };
  });
}
