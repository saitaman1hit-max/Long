export const learningModelVersion = 'skills-difficulty-v1';
export const learningSkills = Object.freeze({
  concepts: 'Hiểu khái niệm',
  formula: 'Áp dụng công thức và phương trình',
  calculation: 'Tính toán và biến đổi',
  graph: 'Đọc đồ thị, bảng và sơ đồ',
  reasoning: 'Lập luận và giải bài nhiều bước',
  experiment: 'Phân tích thí nghiệm',
  evidence: 'Phân tích tư liệu và bằng chứng',
  procedure: 'Áp dụng quy trình và thuật toán',
  reading: 'Đọc hiểu',
  grammar: 'Ngữ pháp',
  vocabulary: 'Từ vựng và ngữ âm',
  communication: 'Diễn đạt và giao tiếp',
});
export const learningDifficulties = Object.freeze({ basic: -1, intermediate: .5, advanced: 2 });

export function validLearningAssignment(item) {
  return item && (item.chapter_id === ''
    ? item.skill === '' && item.difficulty === ''
    : Object.hasOwn(learningSkills, item.skill) && Object.hasOwn(learningDifficulties, item.difficulty)) &&
    (['verified', 'unresolved'].includes(item.evidence_status) ||
      !item.evidence_status && ['low', 'medium', 'high'].includes(item.confidence)) &&
    typeof item.skill_label === 'string' && item.skill_label.length <= 120;
}

function supportedAssignment(item) {
  return item.evidence_status ? item.evidence_status === 'verified' : item.confidence !== 'low';
}

export function learningObservation(question, assignment, quiz, attempt, created) {
  if (question.answer_status === 'source_unverified' || !validLearningAssignment(assignment) || !assignment.chapter_id || !supportedAssignment(assignment) ||
      !question.given || !Number.isInteger(question.matched) || !Number.isInteger(question.units) ||
      question.units < 1 || question.units > 4 || question.matched < 0 || question.matched > question.units) return null;
  const answered = question.kind === 'true_false' ? [...question.given].filter(value => value === 'D' || value === 'S').length : 1;
  if (!answered || question.matched > answered) return null;
  return {
    key: `${quiz}/${question.id}`, quiz, attempt, created, difficulty: assignment.difficulty,
    correct: question.matched / answered, guess: question.kind === 'mcq' ? .25 : question.kind === 'true_false' ? .5 : 0,
  };
}

export function mergeLearningObservations(record, observations) {
  const previous = record?.model_version === learningModelVersion && Array.isArray(record.observations) ? record.observations : [];
  const unique = new Map(previous.map(item => [item.key, item]));
  for (const observation of observations) if (!unique.has(observation.key)) unique.set(observation.key, observation);
  return [...unique.values()].sort((a, b) => b.created - a.created || a.key.localeCompare(b.key)).slice(0, 120);
}

function expectedSuccess(theta, observation) {
  const sigmoid = 1 / (1 + Math.exp(-(theta - learningDifficulties[observation.difficulty])));
  return observation.guess + (1 - observation.guess - .04) * sigmoid;
}

export function assessLearning(record) {
  const observations = (record?.model_version === learningModelVersion && Array.isArray(record.observations) ? record.observations : []).filter(item =>
    typeof item.key === 'string' && Object.hasOwn(learningDifficulties, item.difficulty) &&
    Number.isFinite(item.correct) && item.correct >= 0 && item.correct <= 1 &&
    [0, .25, .5].includes(item.guess));
  const unique = [...new Map(observations.map(item => [item.key, item])).values()];
  const grid = Array.from({ length: 65 }, (_, index) => -4 + index / 8);
  const logWeights = grid.map(theta => -theta * theta / (2 * 1.5 ** 2) + unique.reduce((sum, observation) => {
    const p = expectedSuccess(theta, observation);
    return sum + observation.correct * Math.log(p) + (1 - observation.correct) * Math.log(1 - p);
  }, 0));
  const maximum = Math.max(...logWeights);
  const weights = logWeights.map(value => Math.exp(value - maximum));
  const total = weights.reduce((sum, value) => sum + value, 0);
  const mean = grid.reduce((sum, theta, index) => sum + theta * weights[index] / total, 0);
  const deviation = Math.sqrt(grid.reduce((sum, theta, index) => sum + (theta - mean) ** 2 * weights[index] / total, 0));
  function quantile(percentile) {
    let sum = 0;
    for (let index = 0; index < grid.length; index++) {
      sum += weights[index] / total;
      if (sum >= percentile) return grid[index];
    }
    return grid.at(-1);
  }
  const lower = quantile(.1);
  const upper = quantile(.9);
  const coverage = Object.fromEntries(Object.keys(learningDifficulties).map(difficulty => {
    const items = unique.filter(item => item.difficulty === difficulty);
    return [difficulty, { count: items.length, correct: items.reduce((sum, item) => sum + item.correct, 0) }];
  }));
  const conflicting = coverage.basic.count >= 2 && coverage.advanced.count >= 2 &&
    coverage.basic.correct / coverage.basic.count <= .3 && coverage.advanced.correct / coverage.advanced.count >= .8;
  const quizzes = new Set(unique.map(item => item.quiz)).size;
  const enough = unique.length >= 8 && quizzes >= 2;
  let level = 'unknown';
  if (enough && !conflicting) {
    if (upper < -.5) level = 'foundation';
    else if (lower > .9) level = 'advanced';
    else if (lower >= -.5 && upper <= .9) level = 'standard';
  }
  const status = conflicting ? 'conflicting' : !enough ? 'insufficient' : level === 'unknown' ? 'developing' : 'stable';
  let target = 'basic';
  if (!conflicting && unique.length) {
    target = Object.keys(learningDifficulties).sort((a, b) => {
      const distance = difficulty => Math.abs(learningDifficulties[difficulty] - mean) + .12 * Math.log1p(coverage[difficulty].count);
      return distance(a) - distance(b);
    })[0];
  }
  return {
    level, assessment_status: status, ability: Math.round(mean * 100) / 100,
    uncertainty: Math.round(deviation * 100) / 100, interval: [lower, upper],
    questions: unique.length, quizzes, coverage, target_difficulty: target,
    difficulty_source: 'ai_estimate', model_version: learningModelVersion,
  };
}

export function chapterSkillSummary(records, curriculumSkills) {
  // Use the chapter's skill records once. Exercise-type records can contain the same responses.
  const bySkill = new Map(records
    .filter(record => record.model_version === learningModelVersion && !record.exercise_type && Object.hasOwn(learningSkills, record.skill))
    .map(record => [record.skill, record]));
  const skills = new Set([...curriculumSkills, ...bySkill.keys()]);
  return Object.entries(learningSkills).filter(([skill]) => skills.has(skill)).map(([skill, label]) => {
    const assessment = assessLearning(bySkill.get(skill));
    const canPlot = ['stable', 'developing'].includes(assessment.assessment_status);
    return {
      skill, label, level: assessment.level, status: assessment.assessment_status,
      questions: assessment.questions, quizzes: assessment.quizzes,
      target_difficulty: assessment.target_difficulty,
      // Normalize the existing model's -4 to +4 estimate for visual placement only.
      position: canPlot ? (assessment.ability + 4) / 8 : null,
    };
  });
}

export function selectPracticeQuestion(candidates, learner, seen) {
  const target = learningDifficulties[learner.target_difficulty || 'basic'];
  return candidates.filter(item => item.assignment.chapter_id === learner.chapter_id && item.assignment.skill === learner.skill &&
    validLearningAssignment(item.assignment) && supportedAssignment(item.assignment) && !seen.has(`${item.quiz}/${item.question.id}`))
    .sort((a, b) => Math.abs(learningDifficulties[a.assignment.difficulty] - target) -
      Math.abs(learningDifficulties[b.assignment.difficulty] - target))[0] || null;
}
