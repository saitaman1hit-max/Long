export const studyResponseGuide = 'Trả lời gia sư theo hợp đồng sau: ' +
  'answer chứa kết quả bạn tự kiểm tra; explanation giải thích VÌ SAO bằng kiến thức, định nghĩa, cơ chế hoặc phép tính cụ thể. ' +
  'explanation không được chỉ chép lại nhận định rồi nói “đúng như tài liệu”. ' +
  'Các nhận định trong đề là đối tượng cần xét đúng sai, không tự trở thành bằng chứng chỉ vì có trong đề. ' +
  'Bảng đáp án và lời đáp trước chỉ để đối chiếu, không phải chân lý buộc phải đồng ý. ' +
  'clarification trả lời trực tiếp điểm học sinh phản biện hoặc đang nhầm: xác định chỗ đúng/sai và giải thích lý do. ' +
  'Khi tranh luận về thuật ngữ, phân biệt khái niệm tổng quát với trường hợp cụ thể, cách dùng và điều kiện áp dụng; ' +
  'không chỉ lặp lại thuật ngữ trong đề hay tự đồng ý với học sinh. Nếu chưa chắc về cách gọi, nói rõ điểm chưa chắc. ' +
  'Nếu không có phản biện hay điểm cần phân biệt thêm, clarification để trống. ' +
  'Không tự thêm nhãn “Kết quả”, “Giải thích” vào các trường vì giao diện sẽ ghép chúng. ' +
  'Tổng explanation và clarification tối đa 3200 ký tự, ưu tiên đúng trọng tâm hơn nhắc lại cả bài. ' +
  'Với help_mode hint, explanation chỉ đưa gợi ý và clarification chỉ làm rõ khái niệm, không tiết lộ kết quả cuối.';

export function needsStudyClarification(message) {
  const normalized = String(message || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd').toLowerCase();
  return /\b(?:sai|phai la|khong phai|nhung|phan biet|khac gi|chu|dung hon)\b/.test(normalized);
}

export function studyHintRequested(question) {
  if (question.help_mode === 'hint') return true;
  const message = String(question.message || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd').toLowerCase();
  return /^\s*(?:goi y|hint)\b|\bchi\s+(?:can\s+)?(?:cho\s+)?(?:toi\s+|em\s+)?goi y\b/.test(message);
}

export function formatStudyReply(question, result) {
  if (!result.explanation?.trim()) return '';
  const explanation = result.explanation.trim();
  const clarification = result.clarification?.trim();
  const hint = question.help_mode === 'hint';
  const blocks = [];
  if (!hint && result.answer) {
    let conclusion;
    if (question.focus) conclusion = `Ý ${question.focus.statement}: ${result.answer === 'D' ? 'Đúng' : 'Sai'}.`;
    else if (question.kind === 'true_false') conclusion = [...result.answer].map((answer, index) => `${'abcd'[index]}) ${answer === 'D' ? 'Đúng' : 'Sai'}`).join('; ') + '.';
    else conclusion = `${question.kind === 'mcq' ? 'Đáp án' : 'Đáp số'} ${result.answer}.`;
    blocks.push(`Kết quả: ${conclusion}`);
  }
  blocks.push(`${hint ? 'Gợi ý' : 'Giải thích'}:\n${explanation}`);
  if (clarification) blocks.push(`Điểm bạn đang thắc mắc:\n${clarification}`);
  return blocks.join('\n\n');
}
