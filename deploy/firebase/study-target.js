const normalized = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd').toLowerCase();

export function studyReference(message) {
  const text = normalized(message);
  const numbers = new Set(), statements = new Set();
  for (const match of text.matchAll(/\bcau\s*(?:so\s*)?(\d{1,4})(?:\s*[.:-]?\s*([abcd])(?=$|[\s).,;:?!]))?/g)) {
    numbers.add(Number(match[1]));
    if (match[2]) statements.add(match[2]);
  }
  for (const match of text.matchAll(/\b(\d{1,4})\s*[.)-]?\s*([abcd])\b/g)) {
    numbers.add(Number(match[1])); statements.add(match[2]);
  }
  for (const match of text.matchAll(/\b(?:y|nhan dinh|menh de)\s*([abcd])\b/g)) statements.add(match[1]);
  if (statements.size) {
    for (const match of text.matchAll(/(?:\bva\b|[,/])\s*([abcd])\b/g)) statements.add(match[1]);
  }
  return { numbers: [...numbers], statements: [...statements] };
}

export function resolveStudyQuestion(questions, selectedId, message) {
  const reference = studyReference(message);
  const selected = questions.find(question => question.id === selectedId);
  if (reference.numbers.length > 1) return { error: 'Hãy hỏi một câu mỗi lần để gia sư đối chiếu đúng dữ kiện.' };
  if (!reference.numbers.length) return { question: selected, reference };
  const number = reference.numbers[0];
  const matches = questions.filter(question => question.number === number);
  if (!matches.length) return { error: `Không tìm thấy câu ${number} trong bài làm này. Hãy kiểm tra lại số câu.` };
  if (selected?.number === number) return { question: selected, reference };
  if (matches.length !== 1) return { error: `Có nhiều câu ${number} ở các phần khác nhau. Hãy chọn đúng câu trong ô “Câu muốn hỏi”.` };
  return { question: matches[0], reference };
}

function wholeQuestion(message) {
  return /\b(?:ca cau|toan bo|tat ca|bon y|4 y|cau khac|chuyen cau|cau tiep)\b/.test(normalized(message));
}

function explicitContext(message) {
  const reference = studyReference(message);
  return wholeQuestion(message) || reference.numbers.length > 0 || reference.statements.length > 0;
}

// Keep the latest student-defined scope even in a long thread. Assistant replies
// may mention other statements and must never silently move that scope.
export function studyContextHistory(turns, limit = 6) {
  if (!Array.isArray(turns)) return [];
  const recent = turns.slice(-limit);
  const anchor = turns.findLastIndex(turn => explicitContext(turn?.question));
  return anchor >= 0 && anchor < turns.length - limit ? [turns[anchor], ...recent] : recent;
}

export function studyFocus(question) {
  if (question.kind !== 'true_false') return null;
  let reference = studyReference(question.message);
  if (wholeQuestion(question.message)) return null;
  if (!reference.numbers.length && !reference.statements.length) {
    const history = Array.isArray(question.history) ? question.history.slice(-7) : [];
    for (const turn of [...history].reverse()) {
      if (!explicitContext(turn?.question)) continue;
      if (wholeQuestion(turn.question)) return null;
      reference = studyReference(turn.question);
      break;
    }
  }
  if (reference.numbers.length > 1 || reference.numbers.length && reference.numbers[0] !== question.number || reference.statements.length !== 1) return null;
  const statement = reference.statements[0];
  return { kind: 'statement', statement, index: 'abcd'.indexOf(statement) };
}
