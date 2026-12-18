const separators = /[^\p{L}\p{N}]+/gu;
export const aiReliabilityPolicy = 'grounded-consistency-v2';
const compact = value => String(value ?? '').normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/gu, ' ').trim();
const words = value => new Set(compact(value).split(separators).filter(word => word.length >= 3));

// Only these public terms may be sent to Wikipedia. Quiz and chat text never form a search query.
export const publicTopics = Object.freeze({
  derivative: 'Đạo hàm', integral: 'Tích phân', probability: 'Xác suất', statistics: 'Thống kê',
  geometry: 'Hình học giải tích', quadratic: 'Phương trình bậc hai', logarithm: 'Logarit', trigonometry: 'Lượng giác',
  mechanics: 'Định luật Newton', electricity: 'Định luật Ohm', wave: 'Sóng cơ học', optics: 'Quang học',
  thermodynamics: 'Nhiệt động lực học', electrochemistry: 'Điện hóa học', acid: 'Acid', ester: 'Ester',
  polymer: 'Polymer', reaction: 'Phản ứng hóa học', periodic: 'Bảng tuần hoàn', genetics: 'Di truyền học',
  cell: 'Tế bào', evolution: 'Tiến hóa', geography: 'Địa lý Việt Nam', algorithm: 'Thuật toán', english: 'Ngữ pháp tiếng Anh',
});

export function answerValue(kind, raw, partial = false) {
  const value = typeof raw === 'string' ? raw.trim().slice(0, 26).toUpperCase().replaceAll('Đ', 'D').replaceAll('−', '-') : '';
  if (kind === 'mcq') return /^[ABCD]$/.test(value) ? value : null;
  if (kind === 'true_false') {
    return (partial ? /^[DS_]{4}$/ : /^[DS]{4}$/).test(value) && value !== '____' ? value : null;
  }
  if (!/^[+-]?(?:\d{1,12}(?:[,.]\d{1,12})?|[,.]\d{1,12})$/.test(value)) return null;
  const [whole, fraction = ''] = value.replace(/^[+-]/, '').split(/[,.]/);
  const integer = whole.replace(/^0+/, '') || '0';
  const decimals = fraction.replace(/0+$/, '');
  const normalized = decimals ? `${integer}.${decimals}` : integer;
  return value.startsWith('-') && normalized !== '0' ? '-' + normalized : normalized;
}

export function relatedSources(question, examples) {
  const terms = words([question.content?.prompt, ...(question.content?.items || []), question.label].join(' '));
  return examples.flatMap(example => {
    const prompt = example.content?.prompt || example.label;
    if (example.id === question.id || !example.answer || !prompt) return [];
    const overlap = [...words(prompt)].filter(term => terms.has(term)).length;
    if (overlap < 2) return [];
    return [{ overlap, kind: 'related', title: `Câu ${example.number} đã được tác giả xác nhận`,
      text: [prompt, ...(example.content?.items || []), `Đáp án đã xác nhận: ${example.answer}`, example.explanation].filter(Boolean).join('\n').slice(0, 2400) }];
  }).sort((a, b) => b.overlap - a.overlap).slice(0, 2).map(({ overlap, ...source }) => source);
}

export async function searchReferences(topic) {
  if (typeof topic !== 'string' || !Object.hasOwn(publicTopics, topic)) return [];
  const query = publicTopics[topic];
  try {
    const url = new URL('https://vi.wikipedia.org/w/api.php');
    url.search = new URLSearchParams({ action: 'query', generator: 'search', gsrsearch: query, gsrnamespace: '0', gsrlimit: '2',
      prop: 'extracts|info', exintro: '1', explaintext: '1', exchars: '1300', inprop: 'url', origin: '*', format: 'json', formatversion: '2' });
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mindclock/1.0 (https://mindclock-study.web.app)' },
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) return [];
    const { query: result } = await response.json();
    return (result?.pages || []).filter(page => page.extract?.trim() && typeof page.title === 'string' &&
      typeof page.fullurl === 'string' && page.fullurl.startsWith('https://vi.wikipedia.org/wiki/')).map(page =>
      ({ kind: 'web', title: page.title.slice(0, 160), url: page.fullurl, text: page.extract.slice(0, 1300) }));
  } catch { return []; }
}

function citationText(value) {
  return compact(value).replace(/[\u200b\ufeff]/g, '')
    .replace(/\\(?:text|mathrm)\{([^{}]*)\}/g, '$1').replace(/\\(?:left|right)\b/g, '')
    .replace(/\$([^$]+)\$/g, '$1').replace(/\\\(|\\\)|\\\[|\\\]/g, '').replace(/\\%/g, '%').replace(/\\circ\b/g, '°')
    .replace(/(\d)\s*°\s*c\b/g, '$1°c').replace(/(\d)\s*%/g, '$1%')
    .replace(/(\d)\s+(?=(?:g|kg|mg|ml|mol|mmol|l|cm|m)\b)/g, '$1');
}

export function verifiedSource(verdict, sources) {
  if (typeof verdict?.quote !== 'string') return null;
  const quote = compact(verdict?.quote);
  const matches = source => {
    const completeShortSource = quote.length >= 3 && quote.length < 12 &&
      source.text.split(/\r?\n/).some(line => compact(line) === quote);
    return (quote.length >= 12 || completeShortSource) && (compact(source.text).includes(quote) ||
      quote.length >= 12 && citationText(source.text).includes(citationText(quote)));
  };
  const declared = sources.find(item => item.id === verdict?.source);
  if (declared && matches(declared)) return declared;
  // A model can cite the correct passage with the wrong source ID. Repair only
  // when that passage actually exists in the supplied sources; never paraphrase
  // it or discard numbers, signs, decimal separators, or negation.
  return quote.length >= 12 ? sources.find(matches) || null : null;
}
