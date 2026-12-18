import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { initialPreparation, exportCheckedItem, progressFor, preparationVersion } from './bank-preparation.mjs';
import { exerciseType } from './exercise-types.js';

export async function optionalJSON(path, fallback = null) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
}
export async function saveJSON(path, value) {
  const temp = path + '.tmp-' + process.pid;
  await writeFile(temp, JSON.stringify(value, null, 2) + '\n');
  await rename(temp, path);
}
export async function loadPreparation(directory) {
  const root = resolve(directory);
  const inventory = await optionalJSON(join(root, 'inventory.json'));
  if (!inventory?.subjects) throw Error('Missing prepared inventory');
  await mkdir(join(root, 'states'), { recursive: true });
  const items = [];
  for (const subject of inventory.subjects) {
    const dataset = await optionalJSON(join(root, subject.source + '.json'));
    if (!Array.isArray(dataset?.items)) throw Error('Missing source: ' + subject.source);
    for (let start = 0; start < dataset.items.length; start += 100) {
      const page = await Promise.all(dataset.items.slice(start, start + 100).map(async row => {
        if (!/^[A-Za-z0-9_-]{1,40}$/.test(row.id)) throw Error('Invalid source ID');
        const previous = await optionalJSON(join(root, 'states', row.id + '.json'));
        const legacy = !previous ? await optionalJSON(join(root, 'reviews', row.id + '.json')) : null;
        return { row, state: initialPreparation(row, previous, legacy), file: subject.source };
      }));
      items.push(...page);
    }
  }
  if (new Set(items.map(item => item.row.id)).size !== items.length) throw Error('Duplicate source IDs');
  return { root, inventory, items };
}
export async function saveStates(context, items = context.items) {
  for (let start = 0; start < items.length; start += 50) {
    await Promise.all(items.slice(start, start + 50).map(({ row, state }) => saveJSON(join(context.root, 'states', row.id + '.json'), state)));
  }
}
const labels = { total: 'Tổng câu', form_identified: 'Đã xác định dạng', classification_complete: 'Đủ lớp/chương/kỹ năng/độ khó',
  answer_verified: 'Đáp án đã kiểm tra', display_ready: 'Hiển thị sẵn sàng', ready: 'Đủ điều kiện nhập kho' };
export async function writeProgress(context, options = {}) {
  const billing = await optionalJSON(join(context.root, options.budgetName || 'deepseek-budget.json'));
  const subjects = context.inventory.subjects.map(subject => ({ subject: subject.subject,
    ...progressFor(context.items.filter(item => item.row.subject === subject.subject)) }));
  const progress = { version: preparationVersion, mode: 'hybrid-local-free-ai', paid_fallback: false,
    ...(billing ? { billing: { provider: billing.provider, key_id: billing.key_id || 'deploy1', limit_usd: billing.limit_usd, accounted_usd: billing.accounted_usd,
      remaining_usd: Math.max(0, billing.limit_usd - billing.accounted_usd - (billing.pending?.reserved_usd || 0)), pending: Boolean(billing.pending) } } : {}),
    updated: new Date().toISOString(), totals: progressFor(context.items), subjects };
  await saveJSON(join(context.root, 'progress.json'), progress);
  await mkdir(join(context.root, 'checked'), { recursive: true });
  for (const subject of context.inventory.subjects) await saveJSON(join(context.root, 'checked', subject.source + '.json'), {
    version: 'mindclock-bank-v1', items: context.items.filter(item => item.file === subject.source)
      .map(({ row, state }) => exportCheckedItem(row, state)).filter(Boolean),
  });
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const fields = Object.keys(labels);
  const data = JSON.stringify(context.items.map(({ row, state }) => ({ id: row.id, subject: row.subject,
    prompt: row.prompt.slice(0, 500), classification: { status: state.classification.status, form_status: state.classification.form_status,
      exercise_type: state.classification.exercise_type }, form_label: exerciseType(state.classification.exercise_type)?.label || '', answer: state.answer.status,
    display: state.display, ready: Boolean(exportCheckedItem(row, state)), source_fingerprint: state.source_fingerprint }))).replaceAll('<', '\\u003c');
  const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mindclock — Tiến độ chuẩn bị kho câu hỏi</title><style>
body{font:16px system-ui;background:#f7f4ef;color:#24334b;margin:24px;line-height:1.5}h1{font-size:26px}section,article{background:white;border-radius:18px;padding:20px;margin:16px 0;box-shadow:0 5px 16px #24334b0b}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:10px;border-bottom:1px solid #eee;text-align:left}select,input,button{padding:10px;border:1px solid #ddd;border-radius:10px;margin:4px;font:inherit;max-width:100%;box-sizing:border-box}label{display:inline-block;max-width:100%}p{max-width:1000px}.scroll{overflow:auto}.tags{font-size:14px;color:#566780}.cards{display:flex;flex-wrap:wrap;gap:12px}.cards div{padding:14px;background:#eee6ff;border-radius:14px}a{color:#48339d}article p{white-space:pre-wrap;overflow-wrap:anywhere}</style>
<h1>Mindclock · Chuẩn bị ngân hàng câu hỏi</h1><p>Ba tiến độ độc lập: phân loại, kiểm tra đáp án, hiển thị. “Đã xác định dạng” chưa đồng nghĩa câu đã đủ điều kiện nhập kho. Các kết quả tìm gần giống chỉ là gợi ý. Không gọi API khi mở trang này.</p>
${billing ? `<section>DeepSeek V4.1 (${escape(billing.key_id || 'deploy1')}) · Giới hạn: <strong>${billing.limit_usd.toFixed(2)} USD</strong> · Đã ghi nhận: <strong>${billing.accounted_usd.toFixed(6)} USD</strong>${billing.pending ? ' · Có yêu cầu đang chờ biên nhận' : ''}</section>` : ''}
<div class="cards">${fields.map(field => `<div>${labels[field]}<br><strong>${progress.totals[field].toLocaleString('vi-VN')}</strong></div>`).join('')}</div>
<section class="scroll"><table><tr><th>Môn</th>${fields.map(field => `<th>${labels[field]}</th>`).join('')}</tr>${subjects.map(subject => `<tr><th>${escape(subject.subject)}</th>${fields.map(field => `<td>${subject[field].toLocaleString('vi-VN')}</td>`).join('')}</tr>`).join('')}</table></section>
<section><label>Môn <select id="subject"><option value="">Tất cả</option>${subjects.map(subject => `<option>${escape(subject.subject)}</option>`).join('')}</select></label>
<label>Trạng thái <select id="stage"><option value="all">Tất cả</option><option value="form">Chưa xác định dạng</option><option value="scope">Cần bổ sung lớp/chương/độ khó</option><option value="answer">Đáp án chưa kiểm tra</option><option value="display">Cần xử lý hiển thị</option><option value="conflict">Phân loại mâu thuẫn</option><option value="ready">Đủ điều kiện nhập</option></select></label>
<label>Tìm câu <input id="search" placeholder="Từ khóa hoặc mã câu"></label><button id="download">Tải danh sách đang lọc</button><p id="count"></p></section><main id="questions"></main>
<script type="application/json" id="data">${data}</script><script>
const rows=JSON.parse(document.getElementById('data').textContent);let filtered=[];
const statusName={verified:'đã xác nhận',partial:'đã biết dạng, còn thiếu thông tin',pending:'đang chờ',proposed:'cần đối chiếu',conflict:'còn mâu thuẫn',missing:'còn thiếu',needs_review:'cần rà soát',ready:'sẵn sàng'};
const subject=document.getElementById('subject'),stage=document.getElementById('stage'),search=document.getElementById('search');
function render(){const term=search.value.toLocaleLowerCase('vi');filtered=rows.filter(row=>(!subject.value||row.subject===subject.value)&&(!term||(row.id+' '+row.prompt).toLocaleLowerCase('vi').includes(term))&&({all:true,form:row.classification.form_status!=='verified',scope:row.classification.form_status==='verified'&&row.classification.status!=='verified',answer:row.answer!=='verified',display:row.display.status!=='ready',conflict:row.classification.status==='conflict',ready:row.ready}[stage.value]));
document.getElementById('count').textContent=filtered.length.toLocaleString('vi-VN')+' câu phù hợp · Hiện tối đa 50 câu';const list=document.getElementById('questions');list.replaceChildren();
for(const row of filtered.slice(0,50)){const article=document.createElement('article'),heading=document.createElement('strong'),body=document.createElement('p'),tags=document.createElement('div');heading.textContent=row.subject+' · '+row.id;body.textContent=row.prompt;tags.className='tags';tags.textContent='Dạng: '+(row.form_label||'chưa xác định')+' · Phân loại: '+statusName[row.classification.status]+' · Đáp án: '+statusName[row.answer]+' · Hiển thị: '+statusName[row.display.status];article.append(heading,body,tags);list.append(article);}}
for(const control of [subject,stage,search])control.addEventListener('input',render);document.getElementById('download').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({version:'mindclock-review-queue-v1',items:filtered},null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='mindclock-danh-sach-ra-soat.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};render();</script></html>`;
  await writeFile(join(context.root, 'TIEN-DO.html'), html);
  return progress;
}
