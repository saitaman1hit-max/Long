import { exerciseType } from './exercise-types.js';
import { normalize, digest, formClassification, questionFingerprint } from './bank-preparation.mjs';

export const localPolicyVersion = 'bank-local-rules-v1';
const rules = [];
const rule = (id, subject, form, all, not = [], options = {}) => rules.push({ id, subject, form, all, not, ...options });
// Rules read the STEM, never distractor choices or the answer key. Broad keywords
// alone are deliberately insufficient. Approval requires a fingerprinted source example.
rule('eng-pronunciation', 'Tiếng Anh', 'eng.phonetics.pronunciation', [/underlined part/, /differs|different/, /pronunciation/], [/primary stress|position of.*stress/]);
rule('eng-stress', 'Tiếng Anh', 'eng.phonetics.stress', [/primary stress|position of.*stress/], [/underlined part.*pronunciation/]);
rule('eng-synonym', 'Tiếng Anh', 'eng.vocabulary.synonym', [/closest in meaning/], [/opposite in meaning|sentence.*closest in meaning/]);
rule('eng-antonym', 'Tiếng Anh', 'eng.vocabulary.antonym', [/opposite in meaning/], [/closest in meaning/]);
rule('eng-paraphrase', 'Tiếng Anh', 'eng.writing.paraphrase', [/sentence.*closest in meaning|sentence.*same meaning/], [/pair of sentences|combines/]);
rule('eng-combine', 'Tiếng Anh', 'eng.writing.combine', [/combines.*pair of sentences|combines.*two sentences/]);
rule('eng-error', 'Tiếng Anh', 'eng.writing.error', [/underlined part/, /needs correction|need correction|error/], [/pronunciation|closest in meaning|opposite in meaning/]);
rule('eng-reading-reference', 'Tiếng Anh', 'eng.reading.reference', [/\bword\b.*\brefer(?:s)? to\b/]);
rule('eng-reading-title', 'Tiếng Anh', 'eng.reading.main_idea', [/best title|main idea of (?:the|this) passage|mainly discusses/]);

rule('math-derivative', 'Toán', 'math.derivative.calculate', [/tinh dao ham|dao ham (?:cua|cap|tai)/], [/nguyen ham|tiep tuyen|cuc tri|cuc dai|cuc tieu|dong bien|nghich bien|tham so/]);
rule('math-antiderivative', 'Toán', 'math.integral.antiderivative', [/nguyen ham/], [/tich phan|dien tich|the tich/]);
rule('math-integral', 'Toán', 'math.integral.definite', [/tich phan/], [/dien tich|the tich|quang duong|van toc|gia toc|nguyen ham/]);
rule('math-area', 'Toán', 'math.integral.area', [/dien tich hinh phang/, /gioi han|do thi/]);
rule('math-monotonic', 'Toán', 'math.function.monotonicity', [/dong bien|nghich bien/], [/tham so|tiep tuyen|cuc tri/]);
rule('math-extremum', 'Toán', 'math.function.extrema', [/cuc dai|cuc tieu|cuc tri/], [/tham so|\bm\s*[=:]|lon nhat.*nho nhat/]);
rule('math-asymptote', 'Toán', 'math.function.asymptote', [/tiem can/], [/tham so/]);
rule('math-tangent', 'Toán', 'math.function.tangent', [/tiep tuyen/], [/hinh tron|duong tron|mat cau/]);
rule('math-bayes', 'Toán', 'math.probability.bayes', [/bayes/]);
rule('math-variance', 'Toán', 'math.statistics.spread', [/phuong sai|do lech chuan/]);

rule('physics-isothermal', 'Vật lý', 'physics.gas.isothermal', [/khi|boyle/, /dang nhiet|nhiet do (?:khong doi|khong thay doi)/], [/dang ap|dang tich|do thi|chu trinh/]);
rule('physics-isobaric', 'Vật lý', 'physics.gas.isobaric', [/khi|charles/, /dang ap|ap suat (?:khong doi|khong thay doi)/], [/dang nhiet|dang tich|do thi|chu trinh/]);
rule('physics-isochoric', 'Vật lý', 'physics.gas.isochoric', [/khi/, /dang tich|the tich (?:khong doi|khong thay doi)/], [/dang nhiet|dang ap|do thi|chu trinh/]);
rule('physics-half-life', 'Vật lý', 'physics.nucleus.decay', [/phong xa/, /ban ra|so hat|khoi luong|do phong xa/], [/phan ung.*bao toan/]);
rule('physics-standing-wave', 'Vật lý', 'physics.wave.standing', [/song dung/], [/giao thoa/]);
rule('physics-wave-interference', 'Vật lý', 'physics.wave.interference', [/giao thoa/, /song|nguon/], [/anh sang|young|khe/]);
rule('physics-light-interference', 'Vật lý', 'physics.wave.optical_interference', [/giao thoa/, /anh sang|young|khe/]);
rule('physics-oscillation-equation', 'Vật lý', 'physics.oscillation.equation', [/dao dong dieu hoa/, /pha cua|li do|gia toc|van toc|luc keo ve/], [/quang duong|thoi gian|co nang|dong nang|the nang|do thi/]);

rule('chem-metal-state', 'Hóa học', 'chem.metal.properties', [/kim loai/, /trang thai long|dan dien tot|tinh deo|anh kim/], [/an mon|dung dich|phan ung/], { basic: true });
rule('chem-metal-group', 'Hóa học', 'chem.metal.group_identify', [/kim loai (?:kiem|kiem tho)/, /nao|thuoc/], [/phan ung|tac dung|hon hop|dung dich/], { basic: true });
rule('chem-ester-mixture', 'Hóa học', 'chem.ester.mixture', [/hon hop[^.!?;:\n]{0,110}(?:este|ester|chat beo|lipid)/, /thuy phan|xa phong hoa|naoh|koh/]);
rule('chem-ester-hydrolysis', 'Hóa học', 'chem.ester.hydrolysis', [/este|ester/, /thuy phan|xa phong hoa/, /gam|\bmol\b|khoi luong|the tich/], [/hon hop|chat beo|lipid|triglyceride|so cong thuc|dong phan|so este|ten goi/]);
rule('chem-ester-name', 'Hóa học', 'chem.ester.identify', [/este|ester|propionat|acetat|axetat/, /cong thuc|ten goi|danh phap/], [/hon hop|thuy phan|xa phong hoa|dot chay/]);
rule('chem-polymer', 'Hóa học', 'chem.polymer.classify', [/polime|polymer/, /monome|monomer|mat xich|chat deo|to nao|cao su/], [/he so|khoi luong|hieu suat/]);
rule('chem-ph', 'Hóa học', 'chem.acidbase.ph', [/\bph\b/, /dung dich|nong do|h\+|oh/], [/dien phan/]);
rule('chem-crystallization', 'Hóa học', 'chem.solubility.crystallization', [/do tan/, /ket tinh|tinh the/], [/este hoa|isoamylic/]);

rule('bio-pedigree', 'Sinh học', 'bio.human.pedigree', [/pha he/]);
rule('bio-recombination', 'Sinh học', 'bio.inheritance.recombination', [/hoan vi gen|hoan vi gene|tan so hoan vi|ban do di truyen/], [/pha he/]);
rule('bio-linkage', 'Sinh học', 'bio.inheritance.linkage', [/lien ket (?:gen|gene) hoan toan|khong (?:xay ra|co) hoan vi/], [/pha he|gioi tinh/]);
rule('bio-sex-linked', 'Sinh học', 'bio.inheritance.sex_linked', [/nhiem sac the (?:gioi tinh|x|y)|lien ket.*gioi tinh/, /\bgen(?:e)?\b|benh|tinh trang/], [/pha he|hoan vi/]);
rule('bio-independent', 'Sinh học', 'bio.inheritance.independent', [/phan li doc lap/, /moi gen(?:e)? quy dinh (?:mot|1) tinh trang|(?:hai|2) cap tinh trang/], [/pha he|hoan vi|tuong tac gen|tuong tac gene|cung quy dinh|\\frac/]);
rule('bio-hardy-weinberg', 'Sinh học', 'bio.population.hardy_weinberg', [/hardy|hacdi|hac-di|can bang di truyen/, /quan the|tan so/], [/tu thu phan|tu phoi/]);
rule('bio-selfing', 'Sinh học', 'bio.population.selfing', [/quan the/, /tu thu phan|tu phoi|giao phoi gan/], [/ngau phoi|hardy|hacdi/]);
rule('bio-transcription', 'Sinh học', 'bio.gene.transcription', [/phien ma/], [/dich ma|nhan doi|operon/]);
rule('bio-translation', 'Sinh học', 'bio.gene.translation', [/dich ma/], [/phien ma|nhan doi|operon|dieu hoa/]);
rule('bio-replication', 'Sinh học', 'bio.dna.replication', [/nhan doi/, /adn|dna|gen|gene/], [/phien ma|dich ma|dot bien|nhiem sac the|bo nst|mat doan|khong co kha nang/]);
rule('bio-mitosis', 'Sinh học', 'bio.division.mitosis', [/nguyen phan/], [/giam phan|dot bien|khong phan li/]);
rule('bio-meiosis', 'Sinh học', 'bio.division.meiosis', [/giam phan/], [/nguyen phan|dot bien|khong phan li|hoan vi/]);
rule('bio-food-web', 'Sinh học', 'bio.ecology.food_web', [/luoi thuc an|chuoi thuc an/], [/hieu suat|nang luong|sinh khoi/]);
rule('bio-energy', 'Sinh học', 'bio.ecology.energy', [/bac dinh duong|chuoi thuc an|luoi thuc an/, /hieu suat|nang luong|sinh khoi/]);

rule('history-compare', 'Lịch sử', 'history.comparison', [/diem (?:khac|giong)|so sanh|khac biet|net (?:khac|tuong dong)/]);
rule('history-cause', 'Lịch sử', 'history.context.cause', [/nguyen nhan|boi canh/], [/y nghia|ket qua|bai hoc|so sanh|diem khac/]);
rule('history-significance', 'Lịch sử', 'history.event.significance', [/y nghia|tac dong.*lich su/], [/nguyen nhan|ket qua|bai hoc|so sanh/]);
rule('history-lesson', 'Lịch sử', 'history.lesson.application', [/bai hoc|kinh nghiem.*van dung/], [/so sanh/]);
rule('history-order', 'Lịch sử', 'history.chronology.order', [/sap xep|thu tu.*thoi gian/]);

rule('geo-chart-select', 'Địa lí', 'geo.chart.select', [/bieu do/, /thich hop|thich hop nhat|can ve|dang bieu do/]);
rule('geo-data-comment', 'Địa lí', 'geo.chart.interpret', [/bang so lieu|bieu do/, /nhan xet/], [/bieu do.*thich hop/]);
rule('geo-atlas', 'Địa lí', 'geo.map.locate', [/atlat|atlas|ban do/, /can cu|dua vao|cho biet/], [/bieu do.*thich hop/]);
rule('geo-growth', 'Địa lí', 'geo.data.growth', [/toc do tang truong/, /tinh|lay.*100|nam goc/], [/nhan xet|bieu do.*thich hop/]);
rule('geo-density', 'Địa lí', 'geo.data.density', [/mat do dan so/, /tinh|dan so.*dien tich/], [/nhan xet|giai thich/]);

export const localRules = Object.freeze(rules.map(entry => Object.freeze({ ...entry,
  signature: digest([localPolicyVersion, entry.id, entry.subject, entry.form, entry.all.map(regex => regex.source), entry.not.map(regex => regex.source), entry.basic || false]) })));

export function matchRules(row) {
  if (!row.prompt?.trim() || row.kind !== 'mcq') return [];
  const original = normalize(row.prompt);
  const reading = row.subject === 'Tiếng Anh' && /^read\b/.test(original);
  const question = [...original.matchAll(/\bquestion\s+\d+\s*[:.)]/g)].at(-1);
  const text = reading && question ? original.slice(question.index) : original;
  return localRules.filter(entry => entry.subject === row.subject && (!reading || entry.id.startsWith('eng-reading-')) &&
    entry.all.every(pattern => pattern.test(text)) && entry.not.every(pattern => !pattern.test(text)));
}

export function validAudits(rows, audits) {
  const byId = new Map(rows.map(row => [row.id, row]));
  const accepted = new Map();
  for (const audit of audits) {
    const row = byId.get(audit.anchor_id), entry = localRules.find(rule => rule.id === audit.rule_id);
    if (!row || !entry || audit.rule_signature !== entry.signature || audit.question_fingerprint !== questionFingerprint(row) ||
        !audit.reviewer?.trim() || !audit.note?.trim() || !matchRules(row).some(hit => hit.id === entry.id)) continue;
    const forms = new Set(matchRules(row).map(hit => hit.form));
    if (forms.size !== 1 || !exerciseType(entry.form)) continue;
    accepted.set(entry.id, { ...audit, exercise_type: entry.form });
  }
  return accepted;
}

export function classifyByRules(row, audits) {
  const hits = matchRules(row);
  if (!hits.length) return null;
  const forms = [...new Set(hits.map(hit => hit.form))];
  if (forms.length !== 1) return { status: 'proposed', form_status: 'proposed', exercise_type: '',
    candidates: forms, method: 'local-rules-ambiguous', evidence: [] };
  const reviewed = hits.filter(hit => audits.has(hit.id));
  if (!reviewed.length) return { status: 'proposed', form_status: 'proposed', exercise_type: forms[0],
    candidates: forms, method: 'local-rules-awaiting-audit', evidence: [] };
  return formClassification(row, forms[0], 'reviewed-local-rule', reviewed.map(hit => ({ rule_id: hit.id,
    rule_signature: hit.signature, anchor_id: audits.get(hit.id).anchor_id, quote: row.prompt.slice(0, 700) })));
}

// Retrieval is deliberately separate from verification. A nearest example may
// suggest a form; it cannot certify its chapter, answer or exercise type.
const stop = new Set(normalize('câu hỏi nào sau đây một những của trong và hoặc với được bằng là có cho các từ khi the a an in on of to is are which following question mark letter').split(' '));
const terms = text => {
  const words = normalize(text).split(/[^a-z0-9]+/).filter(word => word.length > 1 && !stop.has(word) && !/^\d+$/.test(word));
  return [...new Set([...words, ...words.slice(1).map((word, i) => words[i] + ':' + word)])];
};
export class LocalExampleIndex {
  constructor(examples) {
    this.examples = examples;
    this.documents = examples.map(example => new Set(terms(example.row.prompt)));
    this.postings = new Map();
    this.documents.forEach((doc, index) => { for (const term of doc) {
      if (!this.postings.has(term)) this.postings.set(term, []);
      this.postings.get(term).push(index);
    } });
    this.idf = term => Math.log(1 + examples.length / (this.postings.get(term)?.length || 1));
    this.norms = this.documents.map(doc => Math.sqrt([...doc].reduce((sum, term) => sum + this.idf(term) ** 2, 0)));
  }
  find(row, limit = 3) {
    const scores = new Map();
    for (const term of terms(row.prompt)) for (const index of this.postings.get(term) || []) {
      const example = this.examples[index];
      if (example.row.id === row.id || example.row.subject !== row.subject || example.row.kind !== row.kind) continue;
      scores.set(index, (scores.get(index) || 0) + this.idf(term) ** 2);
    }
    return [...scores].map(([index, value]) => ({ index, value: value / (this.norms[index] || 1) }))
      .sort((a, b) => b.value - a.value || this.examples[a.index].row.id.localeCompare(this.examples[b.index].row.id)).slice(0, limit)
      .map(({ index }) => ({ id: this.examples[index].row.id, exercise_type: this.examples[index].exercise_type,
        method: 'local-text-retrieval', verification: 'suggestion-only',
        shared_terms: terms(row.prompt).filter(term => this.documents[index].has(term) && !term.includes(':')).slice(0, 8) }));
  }
}
