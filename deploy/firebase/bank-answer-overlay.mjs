import { checkedAIAnswer, isReady, sourceFingerprint } from './bank-preparation.mjs';
import { aiReliabilityPolicy, answerValue } from './ai-quality.js';

// Apply only after writers have stopped and while holding the shared bank lock.
export function applyAnswerOverlay(row, state, record) {
  if (!['deploy4-answer-review-v1', 'deploy5-answer-review-v1', 'deploy6-answer-review-v1', 'deploy7-answer-review-v1', 'groq-free-answer-review-v1', 'free-mixed-answer-review-v1'].includes(record?.version) || record.id !== row.id || record.source_fingerprint !== sourceFingerprint(row) ||
      ['verified', 'conflict'].includes(state.answer.status)) return false;
  if (record.status === 'verified' && checkedAIAnswer(row, record)) {
    state.answer = { status: 'verified', source_answer: row.answer, answer: record.answer, explanation: record.explanation,
      quality: record.quality, method: record.version === 'free-mixed-answer-review-v1' ? `${record.provider || 'free-ai'}-consensus` : record.version === 'groq-free-answer-review-v1' ? 'groq-free-ai-consensus' : record.version === 'deploy5-answer-review-v1' ? 'deploy5-ai-consensus' : record.version === 'deploy6-answer-review-v1' ? 'deploy6-ai-consensus' : record.version === 'deploy7-answer-review-v1' ? 'deploy7-ai-consensus' : 'deploy4-ai-consensus' };
  } else if (record.status === 'conflict' && answerValue(row.kind, record.proposed_answer) &&
      record.proposed_answer !== answerValue(row.kind, row.answer) && record.explanation?.trim() &&
      record.quality?.policy === aiReliabilityPolicy && record.quality.status === 'sourced' &&
      record.quality.grounding?.status === 'matched' && record.quality.consistency?.status === 'agreement' &&
      record.quality.consistency.agreements >= 2) {
    state.answer = { status: 'conflict', source_answer: row.answer, proposed_answer: record.proposed_answer,
      explanation: record.explanation, quality: record.quality, method: record.version === 'free-mixed-answer-review-v1' ? `${record.provider || 'free-ai'}-disagreement` : record.version === 'groq-free-answer-review-v1' ? 'groq-free-ai-disagreement' : record.version === 'deploy5-answer-review-v1' ? 'deploy5-ai-disagreement' : record.version === 'deploy6-answer-review-v1' ? 'deploy6-ai-disagreement' : record.version === 'deploy7-answer-review-v1' ? 'deploy7-ai-disagreement' : 'deploy4-ai-disagreement' };
  } else return false;
  state.ready = isReady(state);
  return true;
}
