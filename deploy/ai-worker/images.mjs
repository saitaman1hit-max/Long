import { answerValue, aiReliabilityPolicy } from '../firebase/ai-quality.js';
import { generateGrounded, GatewayError } from './providers.mjs';
import { anchoredSource, arraySchema, evidenceFields, groundingInstruction, independentInstruction,
  integerSchema, objectSchema, publicSource, readImageSources, reliabilityQuality, retrieveSources, stringSchema } from './reliability.mjs';

const kinds = { type: 'string', enum: ['mcq', 'true_false', 'short'] };
const keySchema = objectSchema({ code: stringSchema, answers: arraySchema(objectSchema({
  kind: kinds, number: integerSchema, answer: stringSchema, ...evidenceFields,
})) });
const questionsSchema = objectSchema({ title: stringSchema, questions: arraySchema(objectSchema({
  id: integerSchema, kind: kinds, prompt: stringSchema, items: arraySchema(stringSchema), answer: stringSchema, ...evidenceFields,
})) });
const checkSchema = objectSchema({ answers: arraySchema(objectSchema({ id: integerSchema, answer: stringSchema,
  verdict: { type: 'string', enum: ['supported', 'inconclusive'] }, ...evidenceFields })) });

function keyEvidence(item, sources) {
  const quoted = anchoredSource(item, sources);
  if (quoted) return { source: quoted, quote: item.quote };
  const source = sources.find(source => source.id === item.source);
  if (!source) return null;
  for (const line of source.text.split(/\r?\n/)) {
    const row = line.match(/^\s*(?:(?:Câu|Cau)\s*)?(\d{1,4})[\s.:)|]+(.+?)\s*$/iu);
    if (row && Number(row[1]) === item.number && answerValue(item.kind, row[2].replace(/\s+/g, '')) === answerValue(item.kind, item.answer)) {
      return { source, quote: line };
    }
  }
  return null;
}

function imageRequest(content) {
  let values;
  try { values = JSON.parse(content.find(part => part.text)?.text); }
  catch { values = null; }
  if (values && typeof values.instruction === 'string') return values;
  const instruction = content.filter(part => part.text).map(part => part.text).join('\n');
  return { instruction, count: Number(instruction.match(/Tạo đủ (\d+)/)?.[1] || 10),
    kind: instruction.includes('4 mệnh đề') ? 'true_false' : instruction.includes('items là mảng rỗng') ? 'short' : 'mcq' };
}

export async function imageTask(env, task, content) {
  const request = imageRequest(content);
  const images = content.filter(part => part.inlineData);
  if (!images.length) throw new GatewayError(400, 'Hãy gửi ảnh tài liệu để đọc.');
  const deadline = Date.now() + 88_000;
  const documents = await readImageSources(env, images, deadline);
  const sources = retrieveSources(request.instruction, documents, 30);
  if (!sources.some(source => source.text.trim())) throw new GatewayError(422, 'Ảnh chưa có nội dung đọc rõ.');
  const context = [{ text: JSON.stringify({ request, sources }) }, ...images];
  if (task === 'image-key') {
    const samples = [];
    for (const independent of independentInstruction) samples.push(await generateGrounded(env, {
      instruction: groundingInstruction + independent + 'Chép bảng đáp án theo số câu và từng dạng, ghi code là mã đề đọc được ' +
        'hoặc chuỗi rỗng nếu không có. Chỉ chép đáp án nhìn thấy, không giải bài để điền hàng thiếu. ' +
        'true_false dùng bốn ký tự D/S, short dùng số. Bỏ hàng mờ hoặc sai mã đề.',
      content: context, schema: keySchema, deadline, maxTokens: 8192,
    }));
    const required = Array.isArray(request.questions) ? request.questions : [];
    const first = samples[0].data.answers;
    const used = new Set();
    const codeMatches = !request.code || samples.every(sample => sample.data.code === request.code);
    const answers = codeMatches ? first.flatMap(item => {
      const id = `${item.kind}/${item.number}`;
      if (used.has(id) || first.filter(entry => `${entry.kind}/${entry.number}` === id).length !== 1 ||
          required.length && !required.some(question => question.kind === item.kind && question.number === item.number)) return [];
      const other = samples[1].data.answers.filter(entry => entry.kind === item.kind && entry.number === item.number);
      const value = answerValue(item.kind, item.answer);
      const evidence = keyEvidence(item, sources);
      if (!value || other.length !== 1 || value !== answerValue(item.kind, other[0].answer) ||
          !evidence || !keyEvidence(other[0], sources)) return [];
      used.add(id);
      return [{ kind: item.kind, number: item.number, answer: value, quality: reliabilityQuality({ agreement: 2,
        sources: [publicSource(evidence.source, evidence.quote)], providers: samples.map(sample => sample.provider), retrieval: 'document' }) }];
    }) : [];
    return { answers, reader: samples[0].provider, policy: aiReliabilityPolicy, held: Math.max(first.length, samples[1].data.answers.length) - answers.length };
  }
  if (!['mcq', 'true_false', 'short'].includes(request.kind) || !Number.isInteger(request.count) || request.count < 1 || request.count > 60) {
    throw new GatewayError(400, 'Hãy chọn dạng câu và số câu hợp lệ.');
  }
  const drafted = await generateGrounded(env, {
    instruction: groundingInstruction + independentInstruction[0] + 'Soạn câu hỏi mới từ kiến thức trong đoạn nguồn truy xuất. ' +
      'Mỗi câu phải tự hiểu được, giải được và đúng dạng đã yêu cầu; không dùng kiến thức không có căn cứ trong tài liệu. ' +
      'Có thể tự chọn số liệu của bài luyện mới nếu phù hợp kiến thức nguồn. Ghi answer dự thảo để hệ thống kiểm tra, ' +
      'id duy nhất, source và quote cho từng câu. Trắc nghiệm và Đúng/Sai có 4 items không có tiền tố A/B hay a/b. ' +
      'Trả lời ngắn chỉ có đáp án số, items rỗng. Tạo ít hơn khi tài liệu chưa đủ, tối đa số câu yêu cầu.',
    content: context, schema: questionsSchema, deadline, maxTokens: 12000,
  });
  const draft = drafted.data;
  const candidates = draft.questions.filter(question => question.kind === request.kind && Number.isSafeInteger(question.id) && question.id > 0 &&
    draft.questions.filter(item => item.id === question.id).length === 1 && question.prompt.trim() &&
    question.items.length === (request.kind === 'short' ? 0 : 4) && answerValue(question.kind, question.answer) && anchoredSource(question, sources))
    .slice(0, request.count);
  if (!candidates.length) throw new GatewayError(422, 'Chưa tạo được câu có đủ căn cứ từ ảnh. Hãy dùng ảnh rõ hơn.');
  const checked = await generateGrounded(env, {
    instruction: groundingInstruction + independentInstruction[1] + 'Tự giải các câu dự thảo đã cho, đối chiếu với kiến thức trong nguồn và ảnh gốc. ' +
      'Ghi supported chỉ khi đề rõ, các lựa chọn hợp lệ, có một đáp án phù hợp yêu cầu và có căn cứ từ tài liệu. ' +
      'Không thấy căn cứ, có nhiều đáp án trắc nghiệm đúng hoặc thiếu dữ kiện thì ghi inconclusive. Không tạo câu mới.',
    content: [{ text: JSON.stringify({ sources, questions: candidates.map(({ answer, ...question }) => question) }) }, ...images],
    schema: checkSchema, deadline, maxTokens: 8192,
  });
  const questions = candidates.flatMap(question => {
    const matches = checked.data.answers.filter(item => item.id === question.id);
    const check = matches.length === 1 ? matches[0] : null;
    const source = anchoredSource(question, sources);
    if (check?.verdict !== 'supported' || answerValue(question.kind, question.answer) !== answerValue(question.kind, check.answer) ||
        !anchoredSource(check, sources)) return [];
    return [{ prompt: question.prompt, items: question.items, quality: reliabilityQuality({ agreement: 2, reviewed: true,
      sources: [publicSource(source, question.quote)], providers: [drafted.provider, checked.provider], retrieval: 'document' }) }];
  });
  if (!questions.length) throw new GatewayError(422, 'Các lượt kiểm tra chưa thống nhất về câu hỏi từ ảnh. Hãy thử ảnh rõ hơn hoặc ít câu hơn.');
  return { title: draft.title, questions, reader: drafted.provider, policy: aiReliabilityPolicy, held: draft.questions.length - questions.length };
}
