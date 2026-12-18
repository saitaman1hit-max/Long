import { curriculumVersion } from './curriculum.js';

export function normalizedTopic(value) {
  return typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('vi') : '';
}

export async function learningScopeId(subject, topic = '', grade = '') {
  const scope = grade ? [curriculumVersion, subject, grade, topic] : [subject, normalizedTopic(topic)];
  const bytes = new TextEncoder().encode(JSON.stringify(scope));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export function attemptEvidence(result, quiz, attempt, created = Date.now()) {
  const questions = (result.questions || []).filter(question => question.answer_status !== 'source_unverified');
  if (!questions.length || questions.some(question => !Number.isInteger(question.units) || question.units < 1 ||
      question.units > 4 || !Number.isInteger(question.matched) || question.matched < 0 || question.matched > question.units)) return null;
  return {
    quiz, attempt, created,
    matched: questions.reduce((sum, question) => sum + question.matched, 0),
    units: questions.reduce((sum, question) => sum + question.units, 0),
  };
}

