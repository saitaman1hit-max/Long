// Administrative importer. Validation is the default; production writes require --apply.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { validateBankDataset } from './practice-bank.js';

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i < 0 ? '' : args[i + 1] || ''; };
const encode = value => {
  if (value === null) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)])) } };
  if (typeof value === 'number') return { integerValue: String(value) };
  return { [typeof value === 'boolean' ? 'booleanValue' : 'stringValue']: value };
};
const decode = value => {
  if ('mapValue' in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([k, v]) => [k, decode(v)]));
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(decode);
  if ('integerValue' in value) return Number(value.integerValue);
  return Object.values(value)[0];
};
const data = document => decode({ mapValue: { fields: document.fields || {} } });

async function main() {
  if (!option('--file')) throw Error('Cần --file <đường dẫn JSON>. Mặc định chỉ kiểm tra, không ghi dữ liệu.');
  const items = validateBankDataset(JSON.parse((await readFile(resolve(option('--file')), 'utf8')).replace(/^\uFEFF/, '')));
  const counts = Object.fromEntries([...new Set(items.map(item => item.chapter_id))].map(chapter =>
    [chapter, items.filter(item => item.chapter_id === chapter).length]));
  if (!args.includes('--apply')) return console.log(JSON.stringify({ mode: 'validate-only', total: items.length, chapters: counts }, null, 2));
  const project = option('--project'), owner = option('--owner');
  if (!/^[a-z][a-z0-9-]+$/.test(project) || !/^[A-Za-z0-9_-]{1,128}$/.test(owner)) throw Error('--apply cần --project và --owner (UID tài khoản quản lý kho đã có).');
  const library = option('--firebase-tools') || process.env.FIREBASE_TOOLS_LIB;
  if (!library) throw Error('Cần --firebase-tools <thư mục firebase-tools/lib> của Firebase CLI đã đăng nhập.');
  const require = createRequire(import.meta.url);
  const { getProjectDefaultAccount } = require(resolve(library, 'auth.js'));
  const { requireAuth } = require(resolve(library, 'requireAuth.js'));
  const { Client } = require(resolve(library, 'apiv2.js'));
  await requireAuth({ project, ...getProjectDefaultAccount(process.cwd()) });
  const api = new Client({ urlPrefix: 'https://firestore.googleapis.com' });
  const root = `projects/${project}/databases/(default)/documents`;
  const read = async path => {
    const response = await api.get('/v1/' + root + '/' + path, { resolveOnHTTPError: true });
    if (response.status === 404) return null;
    if (response.status !== 200) throw Error('Không đọc được ' + path + ': ' + response.status);
    return response.body;
  };
  const authorDoc = await read('profiles/' + owner);
  if (!authorDoc) throw Error('Không tìm thấy tài khoản quản lý kho.');
  const author = data(authorDoc);
  // Inspect the entire incoming file before any write: changed IDs must be new IDs.
  const planned = [];
  for (const item of items) {
    const path = `question-banks/${item.chapter_id}/items/${item.id}`;
    const hash = createHash('sha256').update(JSON.stringify(item)).digest('hex');
    const previous = await read(path);
    if (previous) {
      const stored = data(previous);
      if (stored.content_hash === hash) continue;
      if (stored.answer_status !== 'source_unverified' || item.answer_status !== 'verified')
        throw Error(`Mã ${item.id} đã có nội dung khác. Dùng mã mới để không đổi câu của bài làm cũ.`);
      const quizPath = `quizzes/${stored.quiz_id}`;
      const [quizDoc, keyDoc, solutionDoc] = await Promise.all([read(quizPath), read(quizPath + '/keys/current'), read(quizPath + '/solutions/current')]);
      const quiz = quizDoc && data(quizDoc), key = keyDoc && data(keyDoc), question = quiz?.questions?.[0];
      const stable = ['id', 'chapter_id', 'subject', 'grade_level', 'skill', 'skill_label', 'difficulty', 'kind',
        'exercise_type', 'exercise_status', 'taxonomy_version', 'prompt', 'family', 'topic', 'source_title', 'reference', 'active'];
      if (!quizDoc || !keyDoc || !solutionDoc || key?.answers?.['1'] !== item.answer || question?.answer_status !== 'source_unverified' ||
          question.kind !== item.kind || question.content?.prompt !== item.prompt || JSON.stringify(question.content?.items) !== JSON.stringify(item.items) ||
          stable.some(field => stored[field] !== item[field]))
        throw Error(`Câu ${item.id} có đáp án hoặc nội dung đã đổi; cần kiểm tra và chấm lại riêng trước khi nâng trạng thái.`);
      planned.push({ item, path, hash, promotion: { previous, quizDoc, keyDoc, solutionDoc, quizPath, questions: quiz.questions } });
    } else planned.push({ item, path, hash });
  }
  for (const { item, path, hash, promotion } of planned) {
    if (promotion) {
      const update = (name, value, fields, version) => ({ update: { name: root + '/' + name, fields: encode(value).mapValue.fields },
        updateMask: { fieldPaths: fields }, currentDocument: { updateTime: version } });
      const questions = promotion.questions.map(question => ({ ...question, answer_status: 'verified' }));
      await api.post('/v1/' + root + ':commit', { writes: [
        update(path, { answer_status: 'verified', verified: true, content_hash: hash }, ['answer_status', 'verified', 'content_hash'], promotion.previous.updateTime),
        update(promotion.quizPath, { questions }, ['questions'], promotion.quizDoc.updateTime),
        update(promotion.quizPath + '/solutions/current', { entries: { 1: { text: item.explanation, answer: item.answer } } }, ['entries'], promotion.solutionDoc.updateTime),
      ] });
      continue;
    }
    const quizId = 'bank_' + createHash('sha256').update(item.id).digest('hex').slice(0, 30);
    const quizPath = 'quizzes/' + quizId;
    const question = { id: 1, number: 1, kind: item.kind, pages: [], answer_status: item.answer_status, content: { prompt: item.prompt, items: item.items } };
    const quiz = { owner, author, title: item.source_title, created: new Date(), questions: [question], ready: 1,
      published: false, profile_published: false, practice_only: true, bank_catalog: true, thpt: false, subject: item.subject, grade_level: item.grade_level,
      topic: (item.topic || item.skill_label).slice(0, 100), source: 'manual', code: null };
    const create = (name, value) => ({ update: { name: root + '/' + name, fields: encode(value).mapValue.fields }, currentDocument: { exists: false } });
    await api.post('/v1/' + root + ':commit', { writes: [
      create(quizPath, quiz), create(quizPath + '/keys/current', { answers: { 1: item.answer } }),
      create(quizPath + '/solutions/current', { entries: item.explanation ? { 1: { text: item.explanation, answer: item.answer } } : {} }),
      create(path, { ...Object.fromEntries(Object.entries(item).filter(([key]) => !['answer', 'explanation', 'items'].includes(key))),
        quiz_id: quizId, question_id: 1, content_hash: hash }),
      { update: { name: root + '/question-banks/' + item.chapter_id,
        fields: encode({ active: true, subject: item.subject, grade_level: item.grade_level }).mapValue.fields } },
    ] });
  }
  // Count actual directory entries so a resumable/additive import never loses totals.
  const response = await api.post('/v1/' + root + ':runQuery', { structuredQuery: { from: [{ collectionId: 'items', allDescendants: true }] } });
  const total = response.body.filter(row => row.document && /\/question-banks\/[^/]+\/items\/[^/]+$/.test(row.document.name) && data(row.document).active).length;
  await api.post('/v1/' + root + ':commit', { writes: [{ update: { name: root + '/question-bank-config/current',
    fields: encode({ enabled: total > 0, total_items: total, generation_enabled: true, mode: 'hybrid', version: 'mindclock-bank-v1' }).mapValue.fields } }] });
  console.log(JSON.stringify({ mode: 'applied', added: planned.length, unchanged: items.length - planned.length, total }));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
