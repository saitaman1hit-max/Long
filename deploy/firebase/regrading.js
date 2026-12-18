import { answerValue } from './ai-quality.js';

// The submitted choices and original question weights never change. Only the
// answer key and the derived marks change when an author corrects an answer.
export function regradeAttempt(attempt, answers = {}) {
  const maximum = attempt.max_score || 10;
  let score = 0, correct = 0, answered = 0, changed = false;
  const parts = {};
  const questions = attempt.questions.map(question => {
    const answer = answerValue(question.kind, answers[question.id]) || question.answer;
    const given = question.given == null ? null : answerValue(question.kind, question.given, true);
    const units = question.kind === 'true_false' ? 4 : 1;
    const matched = units === 4 ? [...answer].filter((letter, i) => given?.[i] === letter).length : Number(given === answer);
    const available = question.max_score ?? maximum / attempt.questions.length;
    const earned = available * (units === 4 ? [0, .1, .25, .5, 1][matched] : matched);
    score += earned;
    correct += Number(matched === units);
    answered += Number(given !== null);
    changed ||= answer !== question.answer;
    if (attempt.thpt || question.max_score != null) {
      const part = parts[question.kind] ||= { correct: 0, total: 0, score: 0, max_score: 0 };
      part.correct += matched; part.total += units; part.score += earned; part.max_score += available;
    }
    // Omit explanations bound to the old answer; they must be checked by the author.
    const { explanation, explanation_stale, ...original } = question;
    return { ...original, ...(answer === question.answer && explanation ? { explanation } : {}),
      answer, units, matched, score: earned, max_score: available };
  });
  return { score: Math.round(100 * score + 1e-9) / 100, max_score: maximum,
    correct, answered, total: questions.length, parts, questions, regraded: changed,
    original_score: attempt.original_score ?? attempt.score };
}

export function gradingSource(attempt) {
  return { questions: attempt.questions, thpt: attempt.thpt, max_score: attempt.max_score,
    original_score: attempt.score, created: attempt.created };
}

export function gradingProjection(source) {
  const marks = new Map(source.result.questions.map(question => [question.id, question]));
  return { ...source.result, answer_revision: source.answer_revision,
    questions: source.questions.map(original => {
      const mark = marks.get(original.id);
      const { explanation, ...baseline } = original;
      return mark ? { ...baseline, ...(explanation && mark.answer === original.answer ? { explanation } : {}),
        answer: mark.answer, matched: mark.matched, units: mark.units,
        ...(mark.score != null ? { score: mark.score, max_score: mark.max_score } : {}) } : original;
    }) };
}
