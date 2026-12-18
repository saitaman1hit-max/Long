import { getDocument, GlobalWorkerOptions, OPS, Util } from '/vendor/pdf/pdf.mjs';

GlobalWorkerOptions.workerSrc = '/vendor/pdf/pdf.worker.mjs';
const sections = { I: 'mcq', II: 'true_false', III: 'short', 1: 'mcq', 2: 'true_false', 3: 'short' };
const codes = /\bmã\s*(?:đề|số)\s*:?\s*(\d{2,8})\b/i;
const sectionHeading = /^\s*(?:phần|part)\s*(III|II|I|[123])\b(?:\s*[.:–-])?/i;
const namedHeading = /^\s*[1-3][.)]\s+(trắc nghiệm|đúng\s*[/–-]?\s*sai|trả lời ngắn)\b/i;
const questionHeading = /^\s*(?:câu|question)\s*(\d{1,4})\s*[.:)]/i;
const solutionHeading = /^\s*(?:đáp\s+án|hướng\s+dẫn\s+giải|lời\s+giải|answer\s+key)\s*(?:[:·–-]|$)/i;
const endHeading = /^[-\s_.–—]*hết[-\s_.–—]*$/i;
const shortResponse = /^\s*(?:đáp\s*số|đs|trả\s*lời|answer)\s*:/i;
const blankAnswerField = /^\s*đáp\s*án\s*:\s*(?:\[[\s_|.\-–—…]*\]|[□▢◻_][□▢◻_\s|.\-–—…]*)\s*$/i;
const pageNumber = /(?:^\s*(?:trang|page)\s*[|:.]?\s*\d+(?:\s*\/\s*\d+)?\s*$|\b(?:trang|page)\s*[|:]\s*\d+\s*$)/i;

function readSection(text) {
  const heading = text.match(sectionHeading);
  if (!heading && !namedHeading.test(text)) return null;
  if (/trả lời ngắn|short answer/i.test(text)) return 'short';
  if (/đúng\s*[/–-]?\s*sai|true\s*[/–-]?\s*false/i.test(text)) return 'true_false';
  return heading ? sections[heading[1].toUpperCase()] : 'mcq';
}

function lineText(items) {
  let value = '';
  let previous;
  for (const item of items) {
    if (previous && (previous.spaceAfter || item.spaceBefore || item.left - previous.right > 1.1)) value += ' ';
    value += item.text;
    previous = item;
  }
  return value.normalize('NFC').replace(/\s+([.:)])/g, '$1');
}

async function readPages(pdf) {
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const viewport = page.getViewport({ scale: 1 });
    const items = (await page.getTextContent()).items.flatMap(item => {
      if (!item.str?.trim()) return [];
      const [, , c, d, x, y] = Util.transform(viewport.transform, item.transform);
      const size = Math.hypot(c, d);
      return [{ x, y, left: x, right: x + item.width, top: y - size * .84, bottom: y + size * .22,
        text: item.str.trim(), spaceBefore: /^\s/.test(item.str), spaceAfter: /\s$/.test(item.str) }];
    }).sort((a, b) => a.y - b.y || a.x - b.x);
    const lines = [];
    for (const item of items) {
      let line = lines.at(-1);
      if (!line || item.y - line.y > 3) {
        line = { y: item.y, top: item.top, bottom: item.bottom, items: [] };
        lines.push(line);
      }
      line.top = Math.min(line.top, item.top);
      line.bottom = Math.max(line.bottom, item.bottom);
      line.items.push(item);
    }
    for (const line of lines) {
      line.items.sort((a, b) => a.x - b.x);
      line.text = lineText(line.items);
    }
    pages.push({ number, page, viewport, lines });
  }
  const repeatCounts = new Map();
  for (const page of pages) {
    const headers = page.lines.filter(line => line.bottom < page.viewport.height * .07 && line.text.length >= 16 &&
      !questionHeading.test(line.text) && !readSection(line.text));
    for (const value of new Set(headers.map(line => line.text.toLowerCase()))) {
      repeatCounts.set(value, (repeatCounts.get(value) || 0) + 1);
    }
  }
  for (const page of pages) {
    const { height } = page.viewport;
    page.top = Math.max(2, ...page.lines.filter(line => line.bottom < height * .07 &&
      repeatCounts.get(line.text.toLowerCase()) > 1).map(line => line.bottom + 9));
    page.bottom = Math.min(height - 3, ...page.lines.filter(line => line.top > height * .9 &&
      (codes.test(line.text) || pageNumber.test(line.text))).map(line => line.top - 9));
    page.code = page.lines.find(line => codes.test(line.text))?.text.match(codes)?.[1] || null;
  }
  return pages;
}

function readCandidates(pages) {
  const versions = [];
  const keys = [];
  let version = null;
  let current = null;
  let kind = null;
  let solutions = false;
  const newVersion = page => ({ code: page.code, questions: [], sections: new Set() });
  for (const page of pages) {
    let top = page.top;
    let rows = [];
    const inBody = page.lines.filter(line => line.y >= page.top && line.y < page.bottom);
    const append = bottom => {
      if (current && bottom > top && (rows.length || bottom - top > 36)) {
        current.parts.push({ page, top, bottom, rows });
      }
      rows = [];
    };
    for (const [index, row] of inBody.entries()) {
      const question = row.text.match(questionHeading);
      const section = readSection(row.text);
      // Empty answer fields belong to the question, not to a final answer-key section.
      const isResponse = current && current.kind !== 'mcq' && current.kind !== 'true_false' &&
        (shortResponse.test(row.text) || blankAnswerField.test(row.text));
      const isAnswer = !isResponse && (solutionHeading.test(row.text) || endHeading.test(row.text));
      if (solutions && section === 'mcq' &&
          inBody.slice(index + 1).some(next => questionHeading.test(next.text)) &&
          !/^\s*phần\s+i[.:]?\s*$/i.test(row.text)) {
        solutions = false;
        version = null;
      }
      if (solutions) {
        keys.push({ text: row.text, page: page.number, code: page.code });
        continue;
      }
      if (!question && !section && !isAnswer && !isResponse) {
        if (current) rows.push(row);
        continue;
      }
      const edge = Math.max(page.top, row.top - (question ? 3 : 2));
      append(edge);
      current = null;
      top = edge;
      if (isAnswer) {
        keys.push({ text: row.text, page: page.number, code: page.code });
        solutions = true;
      } else if (isResponse) {
        const previous = version?.questions.at(-1);
        if (previous && !previous.kind) previous.kind = 'short';
        top = row.bottom + 1;
      } else if (section) {
        if (section === 'mcq' && version?.sections.has('mcq')) version = null;
        kind = section;
      } else if (question) {
        if (!version || (page.code && version.code && page.code !== version.code) ||
            (!kind && version.questions.at(-1)?.number >= Number(question[1]))) {
          version = newVersion(page);
          versions.push(version);
        }
        version.code ||= page.code;
        if (kind) version.sections.add(kind);
        current = { number: Number(question[1]), kind, parts: [], page: page.number };
        version.questions.push(current);
        rows.push(row);
      }
    }
    append(page.bottom);
  }
  return { versions, keys };
}

function normalizeKey(raw, kind) {
  const value = raw.toUpperCase().replaceAll('Đ', 'D');
  if (kind === 'mcq') return /^[ABCD]$/.test(value) ? value : null;
  if (kind === 'true_false') return /^[DS]{4}$/.test(value) ? value : null;
  return /^[+-]?(?:\d+[.,]?\d*|[.,]\d+)$/.test(value) ? value : null;
}

function parseKeys(rows, defaultKind = 'mcq') {
  const answers = new Map();
  let code = null;
  let previousPage = null;
  let kind = defaultKind;
  let columns = [];
  const add = (number, raw, page) => {
    const value = normalizeKey(raw, kind);
    if (!value) return;
    const key = [code, kind, Number(number)].join('|');
    if (answers.has(key) && answers.get(key)?.answer !== value) answers.set(key, null);
    else answers.set(key, { answer: value, page });
  };
  for (const row of rows) {
    const nextCode = row.text.match(codes)?.[1] || (row.page !== previousPage ? row.code : null);
    previousPage = row.page;
    if (nextCode && nextCode !== code) {
      code = nextCode;
      columns = [];
    }
    const section = readSection(row.text);
    if (section) {
      kind = section;
      columns = [];
      continue;
    }
    const heading = row.text.match(/^\s*(?:câu|question)\s+((?:\d+\s+)+\d+)\s*$/i);
    if (heading) {
      columns = heading[1].trim().split(/\s+/);
      continue;
    }
    const values = row.text.replace(/^\s*(?:đáp\s*án|answers?)\s*:?\s*/i, '').trim().split(/\s+/);
    if (columns.length && values.length === columns.length && values.every(value => normalizeKey(value, kind))) {
      values.forEach((value, index) => add(columns[index], value, row.page));
      columns = [];
      continue;
    }
    if (kind === 'mcq') {
      const pairs = [...row.text.matchAll(/(?:^|\s)(\d{1,4})\s*[|.)-]?\s*([A-D])(?=\W|$)/gi)];
      if (pairs.length > 1 || /\|/.test(row.text) || solutionHeading.test(row.text)) {
        for (const match of pairs) add(match[1], match[2], row.page);
      }
    } else {
      const entry = row.text.match(/^\s*(?:câu\s*)?(\d{1,4})\s*\|\s*(.+)$/i);
      if (entry) add(entry[1], entry[2].replace(/\s+/g, ''), row.page);
    }
  }
  return answers;
}

export function parseAnswerText(text, { code, questions }) {
  const kinds = new Set(questions.map(question => question.kind));
  const rows = text.split(/\r?\n/).map(raw => ({
    text: raw.trim().replace(/^phan\s+/i, 'PHẦN ').replace(/^cau\s+/i, 'Câu ').replace(/^dap\s*an\b/i, 'Đáp án'),
    page: 1,
  }));
  const key = parseKeys(rows, kinds.size === 1 ? [...kinds][0] : 'mcq');
  return questions.flatMap(question => {
    const match = key.get([code, question.kind, question.number].join('|')) ||
      key.get(['', question.kind, question.number].join('|'));
    return match ? [{ ...question, answer: match.answer }] : [];
  });
}
function validKind(question) {
  const text = question.parts.flatMap(part => part.rows.map(row => row.text)).join(' ');
  const allChoices = new Set([...text.matchAll(/(?:^|\s)([A-D])[.)](?=\s|$)/g)].map(match => match[1])).size === 4;
  const allStatements = new Set([...text.matchAll(/(?:^|\s)([a-d])\)/g)].map(match => match[1])).size === 4;
  if (question.kind === 'short') return question.parts.length ? 'short' : null;
  if (question.kind === 'true_false') return allStatements ? 'true_false' : null;
  if (question.kind === 'mcq') return allChoices ? 'mcq' : null;
  return allChoices ? 'mcq' : allStatements ? 'true_false' : null;
}

async function figureBoxes(page, parts) {
  const { fnArray, argsArray } = await page.page.getOperatorList();
  const stack = [];
  const figures = [];
  let matrix = [1, 0, 0, 1, 0, 0];
  for (const [index, op] of fnArray.entries()) {
    const args = argsArray[index];
    if (op === OPS.save || op === OPS.paintFormXObjectBegin) {
      stack.push(matrix);
      if (op === OPS.paintFormXObjectBegin && args?.[0]) matrix = Util.transform(matrix, args[0]);
    } else if (op === OPS.restore || op === OPS.paintFormXObjectEnd) {
      matrix = stack.pop() || matrix;
    } else if (op === OPS.transform) {
      matrix = Util.transform(matrix, args);
    } else if (op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject) {
      const placed = Util.transform(page.viewport.transform, matrix);
      const points = [[0, 0], [0, 1], [1, 0], [1, 1]];
      for (const point of points) Util.applyTransform(point, placed);
      const xs = points.map(point => point[0]);
      const ys = points.map(point => point[1]);
      const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
      const width = box.x1 - box.x0;
      if (width <= 60 || width >= page.viewport.width * .93 || box.y1 - box.y0 <= 24) continue;
      const candidates = parts.filter(part => part.top < box.y1 && box.y0 < part.bottom);
      if (!candidates.length) continue;
      const overText = new Set(candidates.filter(part => part.rows.some(row => row.y > box.y0 && row.y < box.y1 &&
        row.items.some(item => item.left < box.x1 && box.x0 < item.right))));
      if (overText.size > 1) continue;
      const overlap = part => Math.min(part.bottom, box.y1) - Math.max(part.top, box.y0);
      const owner = candidates.reduce((first, next) => overlap(next) > overlap(first) ? next : first);
      figures.push({ ...box, owner, overText });
    }
  }
  return figures;
}

async function renderPage(page, parts) {
  const scale = Math.min(2, 1300 / page.viewport.width, 2600 / page.viewport.height);
  const viewport = page.page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.page.render({ canvas, viewport }).promise;
  return { canvas, scale, figures: await figureBoxes(page, parts) };
}

function yellowMarked(part, drawing) {
  const { canvas, scale } = drawing;
  const context = canvas.getContext('2d');
  for (const line of part.rows) {
    for (const item of line.items.filter(item => /^(?:[A-D][.)]|[a-d]\))\s*/.test(item.text))) {
      const x = Math.max(0, Math.round((item.left + 1) * scale));
      const y = Math.max(0, Math.round((item.top + 1) * scale));
      const width = Math.min(22, canvas.width - x);
      const height = Math.min(Math.round(12 * scale), canvas.height - y);
      if (width < 5 || height < 5) continue;
      const data = context.getImageData(x, y, width, height).data;
      let yellow = 0;
      for (let i = 0; i < data.length; i += 4) {
        yellow += Number(data[i] > 218 && data[i + 1] > 218 && data[i + 2] < 100);
      }
      if (yellow > width * height * .46) return true;
    }
  }
  return false;
}

function cropPart(part, drawing) {
  const { canvas, scale, figures } = drawing;
  const attached = figures.filter(figure => figure.owner === part);
  const top = Math.max(0, Math.floor(Math.min(part.top, ...attached.map(figure => figure.y0)) * scale));
  const bottom = Math.min(canvas.height, Math.ceil(Math.max(part.bottom, ...attached.map(figure => figure.y1)) * scale));
  const slice = document.createElement('canvas');
  slice.width = canvas.width;
  slice.height = Math.max(1, bottom - top);
  const context = slice.getContext('2d', { willReadFrequently: true });
  context.fillStyle = '#fff';
  context.fillRect(0, 0, slice.width, slice.height);
  const y0 = Math.max(top, Math.floor(part.top * scale));
  const y1 = Math.min(bottom, Math.ceil(part.bottom * scale));
  context.drawImage(canvas, 0, y0, canvas.width, y1 - y0, 0, y0 - top, canvas.width, y1 - y0);
  for (const figure of figures) {
    const left = Math.max(0, Math.floor(figure.x0 * scale));
    const right = Math.min(canvas.width, Math.ceil(figure.x1 * scale));
    const start = Math.max(top, Math.floor(figure.y0 * scale));
    const end = Math.min(bottom, Math.ceil(figure.y1 * scale));
    if (end <= start || right <= left) continue;
    if (figure.owner === part) {
      context.drawImage(canvas, left, start, right - left, end - start, left, start - top, right - left, end - start);
    } else if (!figure.overText.has(part)) context.fillRect(left, start - top, right - left, end - start);
  }
  const image = context.getImageData(0, 0, slice.width, slice.height).data;
  let first = slice.height;
  let last = -1;
  let left = slice.width;
  let right = -1;
  for (let y = 0; y < slice.height; y++) {
    for (let x = 0; x < slice.width; x++) {
      const index = (y * slice.width + x) * 4;
      if (Math.min(image[index], image[index + 1], image[index + 2]) >= 225) continue;
      first = Math.min(first, y);
      last = y;
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  }
  return last < 0 ? null : {
    slice, x: Math.max(0, left - 15), right: Math.min(slice.width, right + 16),
    y: Math.max(0, first - 7), bottom: Math.min(slice.height, last + 8),
  };
}

async function combine(parts) {
  const left = Math.min(...parts.map(part => part.x));
  const width = Math.max(...parts.map(part => part.right)) - left;
  const height = parts.reduce((total, part) => total + part.bottom - part.y + 8, 0);
  for (const scale of [1, .82, .66, .52]) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const context = canvas.getContext('2d');
    context.scale(scale, scale);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    let offset = 0;
    for (const part of parts) {
      const h = part.bottom - part.y;
      context.drawImage(part.slice, part.x, part.y, part.right - part.x, h, part.x - left, offset, part.right - part.x, h);
      offset += h + 8;
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', scale === 1 ? .89 : .81));
    canvas.width = canvas.height = 0;
    if (blob && blob.size <= 88 * 1024) return new Uint8Array(await blob.arrayBuffer());
  }
  return null;
}

async function readPdf(file, work) {
  if (!(file instanceof Blob) || file.size < 1 || file.size > 15 * 1024 * 1024) throw new Error('Chọn tệp PDF tối đa 15 MB.');
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false,
    cMapUrl: '/vendor/pdf/cmaps/', cMapPacked: true, standardFontDataUrl: '/vendor/pdf/standard_fonts/',
    wasmUrl: '/vendor/pdf/wasm/', iccUrl: '/vendor/pdf/iccs/',
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 60) throw new Error('Bản Firebase nhận PDF tối đa 60 trang.');
    return await work(await readPages(pdf));
  } catch (error) {
    if (error.name === 'PasswordException' || error.name === 'InvalidPDFException') {
      throw new Error('Không đọc được tệp PDF. Hãy chọn tệp hợp lệ và bỏ mật khẩu nếu có.');
    }
    throw error;
  } finally {
    await task.destroy();
  }
}

export async function previewPdfKey(file, quiz) {
  return readPdf(file, pages => {
    const pending = quiz.questions.filter(question => !question.answer);
    if (!pending.length) throw new Error('Đề hiện không có câu nào thiếu đáp án. Mở bảng đáp án để xem hoặc sửa.');
    const kinds = new Set(quiz.questions.map(question => question.kind));
    const key = parseKeys(pages.flatMap(page => page.lines.map(line => ({ text: line.text, page: page.number, code: page.code }))),
      kinds.size === 1 ? [...kinds][0] : 'mcq');
    const recognized = [...key.values()].filter(Boolean).length;
    if (!recognized) {
      if (pages.every(page => !page.lines.length)) {
        throw new Error('PDF không có chữ chọn được. Hãy chụp rõ bảng đáp án rồi dùng Tải ảnh đáp án.');
      }
      throw new Error('Đã đọc chữ trong PDF nhưng chưa nhận ra các dòng đáp án. Hãy kiểm tra tiêu đề từng phần và số câu.');
    }
    const keyCodes = [...new Set([...key.keys()].map(entry => entry.split('|')[0]).filter(Boolean))];
    if (!quiz.code && keyCodes.length > 1) {
      throw new Error(`PDF đáp án có nhiều mã đề (${keyCodes.join(', ')}). Hãy tải bảng đáp án chỉ có mã của đề đang soạn.`);
    }
    const inferredCode = !quiz.code ? keyCodes[0] : undefined;
    const code = quiz.code || inferredCode;
    const answers = pending.flatMap(question => {
      const match = key.get([code, question.kind, question.number].join('|')) ||
        key.get(['', question.kind, question.number].join('|'));
      return match ? [{ ...match, number: question.number, kind: question.kind, id: question.id }] : [];
    });
    if (!answers.length) {
      if (quiz.code && keyCodes.length && !keyCodes.includes(quiz.code)) {
        throw new Error(`PDF đáp án có mã ${keyCodes.join(', ')}, còn đề đang soạn có mã ${quiz.code}. Hãy chọn PDF của đúng mã đề.`);
      }
      throw new Error(`Đã đọc ${recognized} mục trong PDF, nhưng phần và số câu của các mục này không khớp với ${pending.length} câu còn thiếu đáp án trong đề đang soạn.`);
    }
    return { answers, pending: pending.length, ignored: Math.max(0, key.size - answers.length), key_code: inferredCode };
  });
}

export async function parseQuizPdf(file) {
  return readPdf(file, async pages => {
    const { versions, keys } = readCandidates(pages);
    const answers = parseKeys(keys);
    const report = { page_count: pages.length, skipped_questions: [], excluded_versions: [], unused_pages: {} };
    const used = new Set();
    const partsByPage = new Map(pages.map(page => [page.number, []]));
    for (const question of versions.flatMap(version => version.questions)) {
      for (const part of question.parts) partsByPage.get(part.page.number).push(part);
    }
    const groups = [];
    let last = null;
    let drawing = null;
    let total = 0;
    for (const version of versions) {
      const questions = [];
      let highlighted = false;
      const skip = (question, reason) => report.skipped_questions.push({
        code: version.code, kind: question.kind, number: question.number, pages: [question.page], reason,
      });
      const skippedAtStart = report.skipped_questions.length;
      for (const candidate of version.questions) {
        used.add(candidate.page);
        const kind = validKind(candidate);
        if (!kind) {
          skip(candidate, candidate.kind === 'mcq' ? 'missing_choices' : candidate.kind === 'true_false' ? 'missing_statements' : 'unknown_format');
          continue;
        }
        if (total + questions.length >= 60) {
          skip(candidate, 'question_limit');
          continue;
        }
        const pieces = [];
        const pageNumbers = [];
        for (const part of candidate.parts) {
          used.add(part.page.number);
          if (last !== part.page) {
            if (drawing) drawing.canvas.width = drawing.canvas.height = 0;
            if (last) last.page.cleanup();
            last = part.page;
            drawing = await renderPage(last, partsByPage.get(last.number));
          }
          highlighted ||= yellowMarked(part, drawing);
          const piece = cropPart(part, drawing);
          if (piece) {
            pieces.push(piece);
            pageNumbers.push(last.number);
          }
        }
        const bytes = pieces.length ? await combine(pieces) : null;
        for (const piece of pieces) piece.slice.width = piece.slice.height = 0;
        if (!bytes) {
          skip(candidate, 'unreadable_question');
          continue;
        }
        const supplied = answers.get([version.code, kind, candidate.number].join('|')) ||
          (versions.length === 1 ? answers.get(['', kind, candidate.number].join('|')) : null);
        const label = candidate.parts[0]?.rows[0]?.text.replace(questionHeading, '').trim().slice(0, 160) || '';
        questions.push({ kind, number: candidate.number, pages: pageNumbers, bytes, label, ...(supplied || {}) });
      }
      if (highlighted) {
        report.excluded_versions.push({ code: version.code, pages: [...new Set(version.questions.map(question => question.page))] });
      } else if (questions.length) {
        total += questions.length;
        groups.push({ code: version.code, questions, skipped: report.skipped_questions.length - skippedAtStart,
          thpt: questions.some(question => question.kind !== 'mcq') });
      }
    }
    if (drawing) drawing.canvas.width = drawing.canvas.height = 0;
    for (const page of pages.filter(page => !used.has(page.number))) {
      const reason = keys.some(row => row.page === page.number) ? 'answers' : page.lines.length ? 'no_questions' : 'no_text';
      (report.unused_pages[reason] ||= []).push(page.number);
    }
    return { groups, report };
  });
}
