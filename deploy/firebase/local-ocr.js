let library;

function loadTesseract() {
  library ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/vendor/ocr/tesseract.min.js';
    script.onload = () => resolve(window.Tesseract);
    script.onerror = () => {
      library = null;
      reject(new Error('Chưa tải được công cụ đọc chữ. Hãy thử lại.'));
    };
    document.head.append(script);
  });
  return library;
}

async function readText(files) {
  const { createWorker } = await loadTesseract();
  const worker = await createWorker('vie+eng', 1, {
    workerPath: '/vendor/ocr/worker.min.js',
    corePath: '/vendor/ocr/tesseract-core-lstm.wasm.js',
    langPath: '/vendor/ocr/lang',
    workerBlobURL: false,
  });
  try {
    const pages = [];
    for (const file of files) {
      const result = await worker.recognize(file);
      pages.push(result.data.text.normalize('NFC'));
    }
    return pages.join('\n');
  } finally {
    await worker.terminate();
  }
}

const lower = value => value.charAt(0).toLocaleLowerCase('vi') + value.slice(1);
const sentences = new Intl.Segmenter('vi', { granularity: 'sentence' });

function studyFacts(raw) {
  const rows = raw.split(/\r?\n/).map(row => row.trim()).filter(Boolean);
  const possibleTitle = rows[0] || '';
  const titleIsHeading = possibleTitle.length <= 85 && !/[.!?]/.test(possibleTitle) &&
    !/\b(?:là|gồm|bằng)\s/i.test(possibleTitle);
  const text = (titleIsHeading ? rows.slice(1) : rows).join(' ');
  const facts = [...sentences.segment(text)].map(({ segment }) => segment.trim().replace(/^[•–-]\s*/, ''))
    .filter(line => line.length >= 18 && line.length <= 230 && /\p{L}/u.test(line) &&
      !/^(?:ví dụ|vd[.:]|bài tập|câu\s+\d+|example)\b/i.test(line));
  return { title: titleIsHeading ? possibleTitle : 'Ôn tập từ ảnh tài liệu', facts: [...new Set(facts)] };
}

function rotateOptions(prompt, value, alternatives, index) {
  const correctIndex = index % 4;
  const items = alternatives.slice(0, 3);
  items.splice(correctIndex, 0, value);
  return { prompt, items, answer: 'ABCD'[correctIndex] };
}

function numericFacts(facts) {
  return facts.flatMap(fact => {
    const matches = [...fact.matchAll(/(?<![\p{L}\d])[-+]?\d{1,8}(?:[,.]\d{1,5})?(?![\d])/gu)];
    if (!matches.length) return [];
    const match = matches.at(-1);
    const raw = match[0].replace(',', '.');
    const value = Number(raw);
    const precision = raw.split('.')[1]?.length || 0;
    const label = fact.slice(0, match.index) + '___' + fact.slice(match.index + match[0].length);
    return [{ prompt: `Điền số còn thiếu theo tài liệu. ${label}`, raw, value, precision }];
  });
}

function multipleChoice(facts, numbers, count) {
  const questions = [];
  const terms = facts.flatMap(fact => {
    const definition = fact.match(/^(.{2,65}?)\s+là\s+(.{5,170})$/i);
    return definition ? [{ term: definition[1], explanation: lower(definition[2]) }] : [];
  });
  for (const { term, explanation } of terms) {
    const choices = [...new Set(terms.map(item => item.term))].filter(item => item !== term && !explanation.includes(item.toLowerCase()));
    if (choices.length >= 3) {
      questions.push(rotateOptions(`Theo tài liệu, khái niệm nào ${explanation}`, term, choices, questions.length));
    }
    if (questions.length === count) return questions;
  }
  for (const { prompt, value, precision } of numbers) {
    const format = new Intl.NumberFormat('vi', { maximumFractionDigits: precision, useGrouping: false });
    const step = 10 ** -precision;
    const choices = [1, -1, 2].map(offset => format.format(value + offset * step));
    questions.push(rotateOptions(prompt, format.format(value), choices, questions.length));
    if (questions.length === count) break;
  }
  return questions;
}

export async function questionsFromLocalImage(files, { kind, count }) {
  const { title, facts } = studyFacts(await readText(files));
  const numbers = numericFacts(facts);
  let questions;
  if (kind === 'short') {
    questions = numbers.slice(0, count).map(item => ({ prompt: item.prompt, items: [], answer: item.raw }));
  } else if (kind === 'true_false') {
    questions = [];
    for (let i = 0; i + 4 <= facts.length && questions.length < count; i += 4) {
      questions.push({
        prompt: `Đối chiếu bốn mệnh đề dưới đây với tài liệu đã học (nhóm ${questions.length + 1}).`,
        items: facts.slice(i, i + 4).map((fact, index) => index % 2 ? 'Không đúng rằng ' + lower(fact) : fact),
        answer: 'DSDS',
      });
    }
  } else {
    questions = multipleChoice(facts, numbers, count);
  }
  if (!questions.length) throw new Error('Ảnh chưa đủ câu hoặc dữ kiện rõ để tạo dạng đề đã chọn. Hãy thử ảnh rõ hơn hoặc chọn dạng khác.');
  return { title, questions, reader: 'local' };
}

export async function answersFromLocalImage(files, values) {
  const { parseAnswerText } = await import('./pdf-import.js');
  return { answers: parseAnswerText(await readText(files), values), reader: 'local' };
}
