import { join, resolve } from 'node:path';
import { loadPreparation, optionalJSON, saveJSON, saveStates, writeProgress } from './bank-preparation-files.mjs';
import { applyDecision, formClassification, mergeClassification, questionFingerprint, digest, normalize } from './bank-preparation.mjs';
import { localRules, matchRules, validAudits, classifyByRules, LocalExampleIndex, localPolicyVersion } from './bank-local-classifier.mjs';

const args = process.argv.slice(2);
const option = (name, fallback = '') => { const index = args.indexOf(name); return index < 0 ? fallback : args[index + 1]; };
const context = await loadPreparation(option('--directory', '.data/question-sources/vnhsge/prepared'));
const byId = new Map(context.items.map(item => [item.row.id, item]));
for (const item of context.items) if (item.state.classification.method === 'exact-content-match') {
  const anchor = byId.get(item.state.classification.evidence?.[0]?.anchor_id);
  if (!anchor || questionFingerprint(anchor.row) !== questionFingerprint(item.row)) item.state.classification = {
    status: 'pending', form_status: 'pending', exercise_type: '', assignment: null, method: 'template-needs-review', evidence: [],
  };
}
const auditPath = join(context.root, 'rule-audits.json');
if (args.includes('--rule-examples')) {
  const matchesByRule = new Map(localRules.map(rule => [rule.id, []]));
  for (const item of context.items) {
    const hits = matchRules(item.row);
    if (new Set(hits.map(hit => hit.form)).size !== 1) continue;
    for (const hit of hits) matchesByRule.get(hit.id).push(item);
  }
  const examples = localRules.map(entry => {
    const matches = matchesByRule.get(entry.id);
    const example = matches[0]?.row;
    return { rule_id: entry.id, rule_signature: entry.signature, exercise_type: entry.form, matches: matches.length,
      anchor_id: example?.id || '', question_fingerprint: example ? questionFingerprint(example) : '',
      subject: example?.subject || entry.subject, prompt: example?.prompt || '', reviewer: '', note: '' };
  });
  await saveJSON(join(context.root, 'rule-examples.json'), { version: localPolicyVersion, items: examples });
  console.log(JSON.stringify(examples.filter(item => item.anchor_id).map(({ rule_id, exercise_type, matches, anchor_id, prompt }) =>
    ({ rule_id, exercise_type, matches, anchor_id, prompt: prompt.slice(0, 700) })), null, 2));
  process.exit(0);
}
const audits = validAudits(context.items.map(item => item.row), (await optionalJSON(auditPath, { items: [] })).items);
const decisions = option('--decisions') ? await optionalJSON(resolve(option('--decisions'))) : null;
if (decisions) {
  if (decisions.version !== 'mindclock-bank-decisions-v1' || !Array.isArray(decisions.items)) throw Error('Invalid decisions file');
  const replacements = new Map();
  for (const decision of decisions.items) {
    if (replacements.has(decision.id) || !byId.has(decision.id)) throw Error('Duplicate or unknown decision ID');
    const item = byId.get(decision.id);
    replacements.set(decision.id, applyDecision(item.row, item.state, decision));
  }
  // Validate every decision before changing any state.
  for (const [id, state] of replacements) byId.get(id).state = state;
}

for (const item of context.items) {
  const local = classifyByRules(item.row, audits);
  if (local) mergeClassification(item.state, local);
  item.state.local_policy = localPolicyVersion;
}
// Exact content matches can reuse a checked form/scope. Source keys and answer
// checks stay separate and are never copied across questions.
const exact = new Map();
for (const item of context.items) if (item.state.classification.form_status === 'verified') {
  const key = questionFingerprint(item.row);
  if (!exact.has(key)) exact.set(key, []);
  exact.get(key).push(item);
}
for (const item of context.items) {
  if (['verified', 'conflict'].includes(item.state.classification.form_status)) continue;
  const examples = (exact.get(questionFingerprint(item.row)) || []).filter(example => example.row.id !== item.row.id);
  const forms = new Set(examples.map(example => example.state.classification.exercise_type));
  if (forms.size !== 1) continue;
  const first = examples.find(example => example.state.classification.status === 'verified') || examples[0];
  const assignment = first.state.classification.assignment;
  if (assignment && item.row.grade_level && item.row.grade_level !== assignment.chapter_id.split('-')[1]) continue;
  mergeClassification(item.state, formClassification(item.row, first.state.classification.exercise_type, 'exact-content-match',
    [{ anchor_id: first.row.id, question_fingerprint: questionFingerprint(first.row) }], assignment));
}

// Representative approved examples feed a local TF-IDF index. Retrieval never
// changes verification status, even if only one nearest form is found.
const prototypes = [], perForm = new Map();
const anchorIds = new Set([...audits.values()].map(audit => audit.anchor_id));
for (const item of [...context.items].sort((a, b) => Number(anchorIds.has(b.row.id)) - Number(anchorIds.has(a.row.id)))) {
  if (item.state.classification.form_status !== 'verified') continue;
  const form = item.state.classification.exercise_type;
  if ((perForm.get(form) || 0) >= 12) continue;
  perForm.set(form, (perForm.get(form) || 0) + 1);
  prototypes.push({ row: item.row, exercise_type: form });
}
const index = new LocalExampleIndex(prototypes);
const groups = new Map();
for (const item of context.items) {
  if (item.state.classification.form_status !== 'verified') item.state.suggestions = index.find(item.row);
  else delete item.state.suggestions;
  const signature = normalize(item.row.prompt).replace(/^(?:cau|question)\s*\d+\s*[).:]?\s*/, '')
    .replace(/\b\d+(?:[.,]\d+)?\b/g, '#');
  // Clustering is for the review queue only. Near templates do not inherit labels.
  const key = digest([item.row.subject, item.state.classification.exercise_type || item.state.suggestions?.[0]?.exercise_type || '', signature]);
  item.state.review_group = key;
  if (!groups.has(key)) groups.set(key, { id: key, subject: item.row.subject, representative: item.row.id, members: [], propagate_labels: false });
  groups.get(key).members.push(item.row.id);
}
await saveStates(context);
await saveJSON(join(context.root, 'review-groups.json'), { version: localPolicyVersion, items: [...groups.values()] });
const queue = context.items.filter(item => item.state.classification.status !== 'verified').map(({ row, state }) => ({
  id: row.id, subject: row.subject, source_fingerprint: state.source_fingerprint, group: state.review_group,
  stage: state.classification.form_status === 'verified' ? 'scope' : 'form',
  form_status: state.classification.form_status, exercise_type: state.classification.exercise_type,
  suggested_exercise_types: state.suggestions || [], source_text_available: !row.question_images.length && Boolean(row.prompt.trim()),
}));
await saveJSON(join(context.root, 'classification-queue.json'), { version: localPolicyVersion, items: queue });
const progress = await writeProgress(context);
console.log(JSON.stringify({ version: progress.version, totals: progress.totals, reviewed_rules: audits.size,
  local_examples: prototypes.length, review_groups: groups.size, report: join(context.root, 'TIEN-DO.html') }, null, 2));
