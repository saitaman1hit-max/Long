import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadPreparation } from './bank-preparation-files.mjs';

// Offline inspection only: this does not publish, change status or call AI.
const context = await loadPreparation('.data/question-sources/vnhsge/prepared');
const rows = context.items.filter(({ state }) => state.display.status === 'ready').map(({ row }) => ({
  id: row.id, subject: row.subject, kind: row.kind, prompt: row.prompt, items: row.items,
}));
const data = JSON.stringify(rows).replaceAll('<', '\\u003c');
const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Xem trước câu hỏi · Mindclock</title><link rel="stylesheet" href="../../../../deploy/firebase/public/styles.css"><link rel="stylesheet" href="../../../../deploy/firebase/public/theme.css">
<style>body{padding:20px}.review-shell{max-width:760px;margin:auto}.review-toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:15px 0}.review-toolbar select,.review-toolbar input,.review-toolbar button{font:inherit;padding:9px;max-width:100%}.review-note{line-height:1.5}</style></head>
<body><main class="review-shell"><h1>Xem trước câu hỏi</h1><p class="review-note">Bản xem trước cục bộ, dùng kiểu trình bày câu hỏi văn bản của Mindclock. Chưa đăng câu hỏi lên website; đây không phải ảnh chụp giao diện thực tế. Không có đáp án hoặc lời giải trong trang này.</p>
<div class="review-toolbar"><label>Môn <select id="subject"><option value="">Tất cả</option></select></label><label>Số thứ tự <input id="number" type="number" min="1" value="1"></label><button id="prev">Trước</button><button id="next">Tiếp</button></div><p id="meta"></p><div id="view"></div></main>
<script type="application/json" id="data">${data}</script><script>
const all=JSON.parse(document.getElementById('data').textContent),subject=document.getElementById('subject'),number=document.getElementById('number'),meta=document.getElementById('meta'),view=document.getElementById('view');
for(const name of [...new Set(all.map(x=>x.subject))]){const o=document.createElement('option');o.value=name;o.textContent=name;subject.append(o)}
function render(){const rows=all.filter(x=>!subject.value||x.subject===subject.value),n=Math.max(1,Math.min(rows.length,Number(number.value)||1));number.value=n;number.max=rows.length;const q=rows[n-1];meta.textContent=q?('Câu '+n+'/'+rows.length+' · '+q.subject+' · '+q.id):'Không có câu';view.replaceChildren();if(!q)return;
const card=document.createElement('article');card.className='card question-card';const header=document.createElement('div');header.className='question-head';const title=document.createElement('h3');title.textContent='Câu '+n;header.append(title);card.append(header);
const text=document.createElement('div');text.className='question-text';const prompt=document.createElement('p');prompt.textContent=q.prompt;text.append(prompt);if(q.items.length){const list=document.createElement('ol');list.type=q.kind==='mcq'?'A':'a';for(const item of q.items){const li=document.createElement('li');li.textContent=item;list.append(li)}text.append(list)}card.append(text);
if(q.kind==='mcq'){const field=document.createElement('fieldset');field.className='choices';const legend=document.createElement('legend');legend.textContent='Đáp án của bạn';field.append(legend);for(const v of ['A','B','C','D']){const label=document.createElement('label');label.className='choice';const input=document.createElement('input');input.type='radio';input.name='answer';input.value=v;const span=document.createElement('span');span.textContent=v;label.append(input,span);field.append(label)}card.append(field)}view.append(card)}
subject.onchange=()=>{number.value=1;render()};number.onchange=render;document.getElementById('prev').onclick=()=>{number.value=Number(number.value)-1;render()};document.getElementById('next').onclick=()=>{number.value=Number(number.value)+1;render()};render();</script></body></html>`;
const output = join(context.root, 'XEM-TRUOC-HIEN-THI.html');
await writeFile(output, html);
console.log(JSON.stringify({ output, count: rows.length }));
