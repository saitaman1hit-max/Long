const normalized = value => String(value || '').normalize('NFKC').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('đ', 'd').replace(/[|*]/g, ' ');
const number = '[0-9]{1,12}(?:[,.][0-9]{1,8})?';

function rational(n, d = 1n) {
  if (!d) throw Error('Zero denominator');
  if (d < 0n) { n = -n; d = -d; }
  let a = n < 0n ? -n : n, b = d;
  while (b) [a, b] = [b, a % b];
  return { n: n / (a || 1n), d: d / (a || 1n) };
}
function decimal(value) {
  const [whole, fraction = ''] = value.replace(',', '.').split('.');
  return rational(BigInt(whole + fraction), 10n ** BigInt(fraction.length));
}
const add = (a, b) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
const subtract = (a, b) => rational(a.n * b.d - b.n * a.d, a.d * b.d);
const multiply = (a, b) => rational(a.n * b.n, a.d * b.d);
const divide = (a, b) => rational(a.n * b.d, a.d * b.n);
const equal = (a, b) => a.n * b.d === b.n * a.d;
const hundred = rational(100n);
function rounded(value, places) {
  const scale = 10n ** BigInt(places);
  return rational((value.n * scale * 2n + value.d) / (value.d * 2n), scale);
}
function display(value, places = 6) {
  const scale = 10n ** BigInt(places), roundedValue = rounded(value, places);
  const scaled = roundedValue.n * scale / roundedValue.d;
  const whole = scaled / scale;
  const fraction = (scaled % scale).toString().padStart(places, '0').replace(/0+$/, '');
  return whole.toString() + (fraction ? ',' + fraction : '');
}

// A recipe registry can grow independently of models and answer formats. This
// first recipe verifies a mass balance; unsupported problems stay with the AI.
function solubilityCrystallization(question, source) {
  const text = normalized(source.text);
  if (!question.focus || !/nuoc chi bay hoi/.test(text) || !/khong chua nuoc/.test(text) ||
      !/nuoc ban dau\s+bay hoi/.test(text) || !/khong bay hoi/.test(text) || !/khong bi phan huy/.test(text) || !/khong co hao hut/.test(text)) return null;
  const statement = new RegExp(`(?:^|\\s)${question.focus.statement}[).:]\\s*([\\s\\S]*?)(?=\\s[abcd][).:]|$)`).exec(text)?.[1];
  if (!statement || !/khoi luong.*ket tinh/.test(statement)) return null;
  const mass = new RegExp(`lay\\s+(${number})\\s*(?:gam|g)\\s+dung dich`).exec(text)?.[1];
  const hot = new RegExp(`bao hoa\\s+o\\s*(${number})\\s*(?:°\\s*c|do c)`).exec(text)?.[1];
  const cold = new RegExp(`xuong\\s*(${number})\\s*(?:°\\s*c|do c)`).exec(text)?.[1];
  const evaporated = new RegExp(`(?:de|cho)\\s*(${number})\\s*%\\s*(?:khoi luong|luong)\\s+nuoc ban dau\\s+bay hoi`).exec(text)?.[1];
  const claimed = new RegExp(`ket tinh[\\s\\S]*?la\\s*(${number})\\s*(?:gam|g)\\b`).exec(statement)?.[1];
  const places = /hang phan tram/.test(statement) ? 2 : /hang phan muoi/.test(statement) ? 1 : /hang don vi/.test(statement) ? 0 : null;
  const table = /nhiet do\s*(?:\([^)]*\))?([\s\S]{0,150}?)do tan\s*(?:\([^)]*\))?([\s\S]{0,180}?)(?=\blay\b)/.exec(text);
  if (!mass || !hot || !cold || !evaporated || !claimed || places === null || !table) return { status: 'needs_data' };
  const temperatures = table[1].match(new RegExp(number, 'g')) || [];
  const solubilities = table[2].match(new RegExp(number, 'g')) || [];
  if (temperatures.length !== 2 || solubilities.length !== 2 || Number(cold.replace(',', '.')) >= Number(hot.replace(',', '.')) || Number(evaporated.replace(',', '.')) >= 100) return null;
  const hotIndex = temperatures.findIndex(value => equal(decimal(value), decimal(hot)));
  const coldIndex = temperatures.findIndex(value => equal(decimal(value), decimal(cold)));
  if (hotIndex < 0 || coldIndex < 0 || hotIndex === coldIndex) return null;
  const hotSolubility = decimal(solubilities[hotIndex]), coldSolubility = decimal(solubilities[coldIndex]);
  if (hotSolubility.n <= 0n || coldSolubility.n <= 0n) return null;
  const water = divide(multiply(decimal(mass), hundred), add(hundred, hotSolubility));
  const solute = subtract(decimal(mass), water);
  const waterLeft = multiply(water, divide(subtract(hundred, decimal(evaporated)), hundred));
  const dissolved = divide(multiply(waterLeft, coldSolubility), hundred);
  const crystals = subtract(solute, dissolved);
  if (crystals.n < 0n) return null;
  const result = rounded(crystals, places);
  const inputs = { mass, hot, cold, evaporation_percent: evaporated, hot_solubility: solubilities[hotIndex], cold_solubility: solubilities[coldIndex], claimed, places };
  return { inputs, answer: equal(result, decimal(claimed)) ? 'D' : 'S', value: display(result, places), source,
    explanation: `Độ tan được tính trên 100 g nước, nên phải tách lượng nước và chất tan trong dung dịch ban đầu.\n` +
      `1) Nước ban đầu = ${mass} × 100 / (100 + ${solubilities[hotIndex]}) ≈ ${display(water)} g. Chất tan ban đầu ≈ ${display(solute)} g.\n` +
      `2) Sau khi ${evaporated}% lượng nước ban đầu bay hơi, nước còn lại ≈ ${display(waterLeft)} g.\n` +
      `3) Ở ${cold}°C, chất tan còn hòa tan = lượng nước còn lại × ${solubilities[coldIndex]} / 100 ≈ ${display(dissolved)} g.\n` +
      `4) Khối lượng kết tinh = chất tan ban đầu − chất tan còn hòa tan ≈ ${display(crystals)} g; làm tròn theo đề được ${display(result, places)} g.\n` +
      'Các phép tính dùng phân số chính xác; các số có dấu ≈ chỉ là giá trị hiển thị rút gọn.' };
}

export function verifyQuantitativeStatement(question) {
  try {
    const sources = question.sources.filter(source => source.kind === 'question' || source.kind === 'document');
    const checked = sources.map(source => solubilityCrystallization(question, source)).filter(Boolean);
    const results = checked.filter(result => result.answer);
    if (!results.length) return checked.some(result => result.status === 'needs_data') ? { status: 'needs_data' } : null;
    const signatures = new Set(results.map(result => JSON.stringify(Object.fromEntries(Object.entries(result.inputs)
      .map(([key, value]) => [key, key === 'places' ? value : display(decimal(value), 8)])))));
    if (signatures.size > 1) return { status: 'conflicting_data' };
    return { status: 'verified', method: 'solubility_mass_balance', ...results[0] };
  } catch { return null; }
}
