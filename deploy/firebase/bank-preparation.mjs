import { createHash } from 'node:crypto';
import { exerciseType, exerciseTaxonomyVersion, validExerciseAssignment } from './exercise-types.js';
import { aiReliabilityPolicy, answerValue } from './ai-quality.js';
import { validateBankDataset } from './practice-bank.js';

export const preparationVersion = 'bank-preparation-v2';
export const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replaceAll('đ', 'd').replace(/\s+/g, ' ').trim();
export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const sourceFingerprint = row => digest([row.id, row.source_path, row.source_commit, row.source_id, row.subject, row.kind,
  row.prompt, row.items, row.answer, row.explanation, row.question_images, row.explanation_images, row.missing_images]);
const exactText = value => String(value || '').normalize('NFC').replace(/\s+/g, ' ').trim();
export const questionFingerprint = row => digest([row.subject, row.kind, exactText(row.prompt), row.items.map(exactText), row.question_images]);

export function displayState(row) {
  const issues = [];
  if (!row.prompt?.trim()) issues.push('missing_prompt');
  if (!Array.isArray(row.items) || row.items.length !== (row.kind === 'short' ? 0 : 4) || row.items.some(item => !item?.trim())) issues.push('missing_choices');
  if (Array.isArray(row.items) && new Set(row.items.map(exactText)).size !== row.items.length) issues.push('duplicate_choices');
  if (row.question_images?.length) issues.push('question_image_required');
  if (row.missing_images?.length) issues.push('image_reference_missing');
  if (row.review_issues?.includes('choices_need_review')) issues.push('choices_need_review');
  if (/can cu.*(?:atlat|atlas)|dua vao.*(?:atlat|atlas)/.test(normalize(row.prompt))) issues.push('external_atlas_required');
  if (/\\[a-zA-Z]+|\$[^$]+\$/.test([row.prompt, ...(row.items || [])].join(' '))) issues.push('formatting_required');
  if (row.prompt?.length > 2000 || row.items?.some(item => item.length > 400)) issues.push('text_exceeds_limits');
  return { status: issues.length ? 'needs_review' : 'ready', issues };
}

export function checkedAIAnswer(row, result) {
  const quality = result?.quality;
  return Boolean(answerValue(row.kind, result?.answer) && result.answer === answerValue(row.kind, row.answer) &&
    typeof result.explanation === 'string' && result.explanation.trim() &&
    quality?.policy === aiReliabilityPolicy && quality.status === 'sourced' && quality.grounding?.status === 'matched' &&
    quality.consistency?.status === 'agreement' && quality.consistency.agreements >= 2);
}

export function initialPreparation(row, previous = null, legacy = null) {
  const fingerprint = sourceFingerprint(row);
  const contentFingerprint = questionFingerprint(row);
  const answerFingerprint = digest([contentFingerprint, row.answer, row.explanation, aiReliabilityPolicy]);
  const state = {
      version: preparationVersion, id: row.id, subject: row.subject, source_commit: row.source_commit,
      source_fingerprint: fingerprint, taxonomy_version: exerciseTaxonomyVersion,
      classification: { status: 'pending', form_status: 'pending', exercise_type: '', assignment: null, method: '', evidence: [] },
      answer: { status: answerValue(row.kind, row.answer) ? 'pending' : 'missing', source_answer: row.answer },
      history: [],
    };
  if (previous?.version === preparationVersion && previous.id === row.id) {
    const exactSourceUnchanged = previous.source_fingerprint === fingerprint;
    const sameContent = previous.content_fingerprint_policy === 'exact-nfc-v1' ? previous.content_fingerprint === contentFingerprint : exactSourceUnchanged;
    const sameAnswer = previous.content_fingerprint_policy === 'exact-nfc-v1' ? previous.answer_fingerprint === answerFingerprint : exactSourceUnchanged;
    if (sameContent && previous.taxonomy_version === exerciseTaxonomyVersion) {
      state.classification = structuredClone(previous.classification);
      if (previous.local_policy) state.local_policy = previous.local_policy;
      if (previous.review_group) state.review_group = previous.review_group;
    }
    if (sameContent && sameAnswer) state.answer = structuredClone(previous.answer);
    state.history = structuredClone(previous.history || []);
    if (sameContent && sameAnswer && previous.taxonomy_version === exerciseTaxonomyVersion && previous.ai_attempts) state.ai_attempts = structuredClone(previous.ai_attempts);
  }
  state.content_fingerprint = contentFingerprint;
  state.content_fingerprint_policy = 'exact-nfc-v1';
  state.answer_fingerprint = answerFingerprint;
  // Legacy files were produced from this pinned source. Never migrate a different snapshot.
  if (!previous && legacy?.source_commit === row.source_commit && legacy.taxonomy_version === exerciseTaxonomyVersion) {
    if (legacy.assignment?.evidence_status === 'verified' && validExerciseAssignment(legacy.assignment)) {
      state.classification = { status: 'verified', form_status: 'verified', exercise_type: legacy.assignment.exercise_type,
        assignment: legacy.assignment, method: 'ai-consensus', evidence: [{ source: 'legacy-review', quote: legacy.assignment.quote || '' }] };
    }
    if (checkedAIAnswer(row, legacy.answer_check)) state.answer = { status: 'verified', source_answer: row.answer,
      answer: legacy.answer_check.answer, explanation: legacy.answer_check.explanation, quality: legacy.answer_check.quality, method: 'ai-consensus' };
    else if (legacy.answer_check?.answer && legacy.answer_check.answer !== answerValue(row.kind, row.answer)) {
      state.answer = { status: 'conflict', source_answer: row.answer, proposed_answer: legacy.answer_check.answer };
    }
  }
  // Display issues never erase a classification or a checked answer.
  state.display = displayState(row);
  state.ready = isReady(state);
  return state;
}

export function formClassification(row, typeId, method, evidence, assignment = null) {
  const type = exerciseType(typeId);
  if (!type || type.subject !== row.subject || !Array.isArray(evidence) || !evidence.length) throw Error('Invalid supported form/evidence');
  if (assignment && (!validExerciseAssignment(assignment) || assignment.exercise_type !== typeId || assignment.evidence_status !== 'verified')) throw Error('Invalid curriculum assignment');
  return { status: assignment ? 'verified' : 'partial', form_status: 'verified', exercise_type: typeId,
    assignment, chapter_candidates: type.chapter_ids, skill_candidates: type.skills, method, evidence };
}

export function mergeClassification(state, incoming) {
  const old = state.classification;
  if (old.method === 'manual-review' && old.form_status === 'verified') {
    if (incoming.form_status === 'verified' && incoming.exercise_type !== old.exercise_type) {
      state.automatic_disagreement = { method: incoming.method, exercise_type: incoming.exercise_type };
    }
    return state;
  }
  if (old.form_status === 'verified' && incoming.form_status === 'verified' && old.exercise_type !== incoming.exercise_type) {
    state.classification = { ...old, status: 'conflict', form_status: 'conflict', alternatives: [old, incoming] };
  } else if (old.status !== 'verified' && old.status !== 'conflict' || incoming.status === 'verified' && old.exercise_type === incoming.exercise_type) {
    state.classification = incoming;
  }
  state.ready = isReady(state);
  return state;
}

export function applyDecision(row, state, decision) {
  if (decision.source_fingerprint !== sourceFingerprint(row) || !decision.reviewer?.trim() || !decision.note?.trim()) throw Error('Decision needs current fingerprint, reviewer and note');
  const next = structuredClone(state);
  if ((decision.chapter_id || decision.skill || decision.difficulty) && !decision.exercise_type) throw Error('Scope requires an explicit exercise type');
  if (decision.exercise_type) {
    const type = exerciseType(decision.exercise_type);
    if ((decision.chapter_id || decision.skill || decision.difficulty) && !(decision.chapter_id && decision.skill && decision.difficulty)) throw Error('Scope requires chapter, skill and difficulty together');
    const assignment = decision.chapter_id && decision.difficulty ? { id: 1, chapter_id: decision.chapter_id,
      skill: decision.skill, skill_label: type?.label, difficulty: decision.difficulty, evidence_status: 'verified',
      exercise_type: decision.exercise_type, exercise_status: 'verified', taxonomy_version: exerciseTaxonomyVersion } : null;
    next.classification = formClassification(row, decision.exercise_type, 'manual-review',
      [{ reviewer: decision.reviewer.trim(), quote: decision.note.trim() }], assignment);
  }
  if (decision.confirm_answer === true) {
    const answer = answerValue(row.kind, decision.answer);
    if (!answer || answer !== answerValue(row.kind, row.answer) || !decision.explanation?.trim()) throw Error('Manual answer must match source key and include a checked explanation');
    next.answer = { status: 'verified', answer, source_answer: row.answer, explanation: decision.explanation.trim(),
      method: 'manual-review', reviewer: decision.reviewer.trim(), note: decision.note.trim() };
  }
  next.history.push({ kind: 'manual-review', reviewer: decision.reviewer.trim(), note: decision.note.trim() });
  next.ready = isReady(next);
  return next;
}

export function isReady(state) {
  return state.classification.status === 'verified' && state.classification.form_status === 'verified' &&
    state.classification.exercise_type === state.classification.assignment?.exercise_type &&
    validExerciseAssignment(state.classification.assignment) && state.classification.assignment.evidence_status === 'verified' &&
    state.answer.status === 'verified' && state.display.status === 'ready';
}

export function exportCheckedItem(row, state) {
  if (state.source_fingerprint !== sourceFingerprint(row) || !isReady(state)) return null;
  try {
    return validateBankDataset({ version: 'mindclock-bank-v1', items: [{ ...row, ...state.classification.assignment,
      id: row.id, answer: state.answer.answer, explanation: state.answer.explanation, verified: true,
      source_title: 'VNHSGE · ' + row.source_path.split('/').at(-1).replace(/\.json$/, '') }] })[0];
  } catch { return null; }
}

// Keep source answers distinct from checked answers; conflicts never enter this path.
export function exportSourceAnswerItem(row, state) {
  if (state.source_fingerprint !== sourceFingerprint(row) || state.answer.status !== 'pending' ||
      !isReady({ ...state, answer: { ...state.answer, status: 'verified' } })) return null;
  try {
    return validateBankDataset({ version: 'mindclock-bank-v1', items: [{ ...row, ...state.classification.assignment,
      id: row.id, answer: row.answer, explanation: '', verified: false, answer_status: 'source_unverified',
      source_title: 'VNHSGE · ' + row.source_path.split('/').at(-1).replace(/\.json$/, '') }] })[0];
  } catch { return null; }
}

export function progressFor(items) {
  const count = predicate => items.filter(({ state }) => predicate(state)).length;
  return { total: items.length, form_identified: count(state => state.classification.form_status === 'verified'),
    form_pending: count(state => state.classification.form_status !== 'verified'),
    classification_complete: count(state => state.classification.status === 'verified'),
    classification_conflict: count(state => state.classification.status === 'conflict'),
    classification_pending: count(state => !['verified', 'conflict'].includes(state.classification.status)),
    answer_verified: count(state => state.answer.status === 'verified'), answer_conflict: count(state => state.answer.status === 'conflict'),
    display_ready: count(state => state.display.status === 'ready'), ready: items.filter(({ row, state }) => exportCheckedItem(row, state)).length };
}
