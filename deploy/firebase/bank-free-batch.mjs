import { classifyQuestions } from '../ai-worker/classify.mjs';
import { review } from '../ai-worker/review.mjs';
import { responses } from '../ai-worker/worker.mjs';
import { checkedAIAnswer, formClassification, mergeClassification, isReady } from './bank-preparation.mjs';
import { validExerciseAssignment, exerciseRetrievalVersion, exerciseTaxonomyVersion, exerciseType } from './exercise-types.js';
import { aiReliabilityPolicy, answerValue } from './ai-quality.js';

const stages = new Set(['forms', 'scope', 'answers', 'both']);
export function freePreparationEnv(env) {
  // This boundary remains free-only even when a caller passes production env.
  const result = { ...env, DEEPSEEK_FALLBACK: 'false', PREPARATION_FREE_ONLY: true };
  for (const secret of ['DEEPSEEK_API_KEY', 'DEEPSEEKV4.1_API_KEY', 'DEPLOY_API_KEY', 'DEPLOY2_API_KEY', 'DEPLOY3_API_KEY', 'DEPLOY4_API_KEY', 'DEPLOY_BANK_API_KEY', 'GEMINI_API_KEY', 'GEMINI_API', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY']) delete result[secret];
  return result;
}
const checkedAssignment = item => validExerciseAssignment(item) && item.evidence_status === 'verified' &&
  item.quality?.policy === aiReliabilityPolicy && item.quality.status === 'sourced' && item.quality.grounding?.status === 'matched' &&
  item.quality.consistency?.status === 'agreement' && item.quality.consistency.agreements >= 2;
const checkedForm = item => item?.exercise_status === 'verified' && item.taxonomy_version === exerciseTaxonomyVersion &&
  item.form_quality?.policy === aiReliabilityPolicy && item.form_quality.status === 'sourced' && item.form_quality.grounding?.status === 'matched' &&
  item.form_quality.consistency?.status === 'agreement' && item.form_quality.consistency.agreements >= 2;
function eligible(item, phase, retry) {
  const { row, state } = item;
  if (!row.prompt?.trim() || row.question_images?.length || row.missing_images?.length) return false;
  const last = state.ai_attempts?.[phase];
  if (!retry && last?.source_fingerprint === state.source_fingerprint && last.taxonomy_version === exerciseTaxonomyVersion &&
      (phase === 'answers' || last.retrieval_version === exerciseRetrievalVersion) &&
      (last.outcome === 'checked' || Date.now() - Date.parse(last.at) < 30_000)) return false;
  if (phase === 'forms') return !['verified', 'conflict'].includes(state.classification.form_status);
  if (phase === 'scope') return state.classification.form_status === 'verified' && state.classification.status === 'partial';
  return state.answer.status === 'pending' && answerValue(row.kind, row.answer) && row.items.length === (row.kind === 'short' ? 0 : 4) &&
    !row.review_issues.includes('choices_need_review');
}

export async function runPreparationBatch(context, options) {
  const { stage = 'forms', limit = 8, batchSize = 4, retry = false, onCheckpoint = async () => {} } = options;
  const paid = options.mode === 'deepseek-v4.1';
  const tokenrouter = options.mode === 'tokenrouter-free' || options.mode === 'free-pool';
  const attemptProvider = options.mode === 'free-pool' ? 'free-pool' : tokenrouter ? 'tokenrouter-free' : paid ? 'deepseek-v4.1' : 'free';
  if (!stages.has(stage) || !Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(batchSize) || batchSize < 1 || batchSize > 8) throw Error('Invalid batch options');
  if ((paid || tokenrouter) && (!['forms', 'scope'].includes(stage) || !options.services?.classify)) throw Error('Remote bank mode is classification only through its protected gateway');
  const env = freePreparationEnv(options.env || {});
  const services = options.services || { classify: (env, content) => classifyQuestions(env, content, { separateForm: true }),
    answers: (env, content) => review(env, 'suggest', content, responses, null, { includeExplanations: true }) };
  const touched = new Set(), processed = [];
  let requests = 0, stopped = '', lastSubject = options.startAfter || '', consecutiveTransientFailures = 0;
  const subjects = [...new Set(context.items.map(item => item.row.subject))];
  const after = subjects.indexOf(options.startAfter);
  const order = after >= 0 ? [...subjects.slice(after + 1), ...subjects.slice(0, after + 1)] : subjects;
  const phases = stage === 'both' ? ['forms', 'answers'] : [stage];
  for (const phase of phases) {
    let advanced;
    do {
      advanced = false;
      for (const subject of order) {
        // One representative per review group in a batch. Other members retain
        // their own unverified status; a representative never approves a cluster.
        const seenGroups = new Set();
        const selected = [];
        for (const item of context.items) {
          const differentProvider = item.state.ai_attempts?.[phase]?.provider !== attemptProvider;
          if (item.row.subject !== subject || !eligible(item, phase, retry || (paid || tokenrouter) && differentProvider) || touched.size >= limit && !touched.has(item.row.id)) continue;
          const group = item.state.review_group || item.row.id;
          if (seenGroups.has(group)) continue;
          seenGroups.add(group); selected.push(item); touched.add(item.row.id);
          if (selected.length >= batchSize) break;
        }
        if (!selected.length) continue;
        advanced = true; lastSubject = subject;
        const questions = selected.map(({ row }, index) => ({ id: index + 1, number: index + 1,
          kind: row.kind, content: { prompt: row.prompt, items: row.items }, sources: [] }));
        let failure = null;
        try {
          requests++;
          if (phase === 'forms' || phase === 'scope') {
            const output = await services.classify(env, [{ text: JSON.stringify({ subject, questions }) }]);
            for (const [index, item] of selected.entries()) {
              const assignment = output.assignments?.find(assignment => assignment.id === index + 1);
              if (checkedAssignment(assignment)) mergeClassification(item.state, formClassification(item.row,
                assignment.exercise_type, 'ai-consensus', [{ quote: assignment.quote || '' }], assignment));
              else if (checkedForm(assignment) && exerciseType(assignment.exercise_type)?.subject === item.row.subject) {
                mergeClassification(item.state, formClassification(item.row, assignment.exercise_type,
                  'ai-form-consensus', [{ quote: assignment.quote || '', quality: assignment.form_quality }]));
              }
              else item.state.classification.last_ai_result = 'needs_review';
            }
          } else {
            const output = await services.answers(env, [{ text: JSON.stringify(questions) }]);
            for (const [index, item] of selected.entries()) {
              const answer = output.answers?.find(answer => answer.id === index + 1);
              if (checkedAIAnswer(item.row, answer)) item.state.answer = { status: 'verified', source_answer: item.row.answer,
                answer: answer.answer, explanation: answer.explanation, quality: answer.quality, method: 'ai-consensus' };
              else if (answer?.answer && answer.answer !== answerValue(item.row.kind, item.row.answer)) item.state.answer = {
                status: 'conflict', source_answer: item.row.answer, proposed_answer: answer.answer, method: 'ai-disagreement' };
              else item.state.answer.last_ai_result = 'needs_review';
            }
          }
        } catch (error) {
          failure = { status: error.status || 0, message: error.message };
          const transient = options.continueTransient && [502, 503, 504].includes(error.status) &&
            (tokenrouter || paid && error.safeToContinue === true);
          if (transient) consecutiveTransientFailures++;
          stopped = error.stopReason === 'budget_limit' ? 'budget_limit' : error.status === 402 ? 'balance_or_budget' :
            error.status === 401 ? 'authentication_expired' : error.status === 429 ? (paid ? 'provider_limit' : 'free_quota') : (paid ? 'provider_error' : 'free_service_error');
          if (transient && consecutiveTransientFailures < 3) stopped = '';
        }
        if (!failure) consecutiveTransientFailures = 0;
        for (const item of selected) {
          item.state.ai_attempts ||= {};
          item.state.ai_attempts[phase] = { source_fingerprint: item.state.source_fingerprint,
            provider: attemptProvider,
            taxonomy_version: exerciseTaxonomyVersion, retrieval_version: exerciseRetrievalVersion,
            at: new Date().toISOString(), outcome: failure ? 'service_error' : 'checked',
            ...(failure ? { error: failure } : {}) };
          item.state.ready = isReady(item.state);
          processed.push({ id: item.row.id, subject, stage: phase, classification: item.state.classification.status,
            form_status: item.state.classification.form_status, answer: item.state.answer.status,
            display: item.state.display.status, ...(failure ? { error: failure } : {}) });
        }
        await onCheckpoint(selected);
        if (stopped) break;
      }
    } while (!stopped && advanced && touched.size < limit);
    if (stopped) break;
  }
  return { mode: options.mode === 'free-pool' ? 'hybrid-free-pool' : tokenrouter ? 'hybrid-tokenrouter-free' : paid ? 'hybrid-deepseek-v4.1' : 'hybrid-free-only', stage, paid_fallback: false, questions_touched: touched.size,
    batch_requests: requests, stopped, last_subject: lastSubject, processed };
}
export const runFreeBatch = (context, options) => runPreparationBatch(context, { ...options, mode: 'free' });
