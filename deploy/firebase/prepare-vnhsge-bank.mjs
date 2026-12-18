import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { exerciseTypes, exerciseCandidates, exerciseTaxonomyVersion } from './exercise-types.js';

const directory = resolve(process.argv[2] || '.data/question-sources/vnhsge');
const staged = JSON.parse(await readFile(join(directory, 'staging.json'), 'utf8'));
if (staged.version !== 'mindclock-vnhsge-staging-v1') throw Error('Unknown staging format');
const subjects = ['Toán', 'Vật lý', 'Hóa học', 'Sinh học', 'Tiếng Anh', 'Lịch sử', 'Địa lí'];
const names = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'History', 'Geography'];
const destination = join(directory, 'prepared');
await mkdir(destination, { recursive: true });
const inventory = [];
for (const [index, subject] of subjects.entries()) {
  const items = staged.items.filter(item => item.subject === subject).map(item => ({ ...item,
    exercise_type: '', exercise_status: 'unresolved', taxonomy_version: exerciseTaxonomyVersion,
    suggested_exercise_types: exerciseCandidates({ subject, text: item.raw_question, limit: 8 }).map(type => type.id),
  }));
  await writeFile(join(destination, names[index] + '.json'), JSON.stringify({ version: staged.version,
    taxonomy_version: exerciseTaxonomyVersion, subject, items }, null, 2) + '\n');
  const forms = exerciseTypes.filter(type => type.subject === subject);
  inventory.push({ subject, source: names[index], questions: items.length, exercise_types: forms.length,
    without_candidate: items.filter(item => !item.suggested_exercise_types.length).length,
    verified: 0, ready: 0 });
}
await writeFile(join(destination, 'inventory.json'), JSON.stringify({ taxonomy_version: exerciseTaxonomyVersion,
  total_questions: inventory.reduce((sum, row) => sum + row.questions, 0), subjects: inventory }, null, 2) + '\n');
const guide = ['# Danh mục dạng bài cho ngân hàng Mindclock', '',
  'Môn → lớp → chương → dạng bài → kỹ năng → độ khó. Mã dạng bài chỉ được dùng sau khi khớp chương, kỹ năng và qua kiểm tra độc lập.', '',
  'Danh sách gợi ý bằng từ khóa trong tệp chuẩn bị chưa phải kết quả phân loại. Câu thiếu hình, thiếu đoạn đọc, ngoài chương trình hoặc còn mâu thuẫn được giữ lại để rà soát.', '',
  'Nguồn: https://github.com/Xdao85/VNHSGE — giữ nguồn, mã câu, phiên bản và phân tách train/test/eval.', ''];
for (const row of inventory) {
  guide.push(`## ${row.subject} — ${row.questions.toLocaleString('vi-VN')} câu nguồn, ${row.exercise_types} dạng`, '',
    '| Mã | Dạng bài | Phạm vi nhận diện |', '|---|---|---|');
  for (const form of exerciseTypes.filter(type => type.subject === row.subject)) {
    guide.push(`| ${form.id} | ${form.label} | ${form.description.replaceAll('|', '/')} |`);
  }
  guide.push('');
}
await writeFile(join(destination, 'DANH-MUC-DANG-BAI.md'), guide.join('\n'));
console.log(JSON.stringify({ directory: destination, total_questions: inventory.reduce((sum, row) => sum + row.questions, 0), subjects: inventory }, null, 2));
