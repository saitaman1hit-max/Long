const app = document.getElementById('app');
const notice = document.getElementById('notice');
const breadcrumb = document.getElementById('breadcrumb');
const accountLink = document.getElementById('account-link');
const playModeDialog = document.getElementById('play-mode-dialog');
const shareDialog = document.getElementById('quiz-share-dialog');
const deleteQuizDialog = document.getElementById('delete-quiz-dialog');
const deleteQuizForm = document.getElementById('delete-quiz-form');
const deleteQuizSubmit = deleteQuizForm.querySelector('button[type="submit"]');
const deleteQuizCancel = document.getElementById('delete-quiz-cancel');
const deleteQuizStatus = document.getElementById('delete-quiz-status');
const importReportDialog = document.getElementById('import-report-dialog');
const answerKeyDialog = document.getElementById('answer-key-dialog');
const answerKeyUpload = document.getElementById('answer-key-upload');
const answerKeyConfirm = document.getElementById('answer-key-confirm');
const answerKeyMatches = document.getElementById('answer-key-matches');
const answerKeySelectAll = document.getElementById('answer-key-select-all');
const answerKeyStatus = document.getElementById('answer-key-status');
const answerKeyPaste = document.getElementById('answer-key-paste');
const imagePasteTemplate = document.getElementById('image-paste-template');
const avatarDialog = document.getElementById('avatar-dialog');
const avatarForm = document.getElementById('avatar-form');
const avatarPreview = document.getElementById('avatar-preview');
const avatarStatus = document.getElementById('avatar-status');
const avatarSave = document.getElementById('avatar-save');
const avatarCancel = document.getElementById('avatar-cancel');
const avatarReset = document.getElementById('avatar-reset');
const answerTableDialog = document.getElementById('answer-table-dialog');
const answerTableForm = document.getElementById('answer-table-form');
const answerTableFields = document.getElementById('answer-table-fields');
const answerTableUseSuggestions = document.getElementById('answer-table-use-suggestions');
const answerTableSubmit = answerTableForm.querySelector('button[type="submit"]');
const answerTableClose = answerTableDialog.querySelector('[data-answer-table-close]');
const answerTableStatus = document.getElementById('answer-table-status');
const answerTableCount = document.getElementById('answer-table-count');
const questionReader = document.getElementById('question-reader');
const readerImage = document.getElementById('reader-image');
const readerViewport = document.getElementById('reader-viewport');
const readerZoom = document.getElementById('reader-zoom');
const studyChat = document.getElementById('study-chat');
const studyChatQuestion = document.getElementById('study-chat-question');
const studyChatForm = document.getElementById('study-chat-form');
const studyChatLog = document.getElementById('study-chat-log');
const studyChatStatus = document.getElementById('study-chat-status');
const studyTutorBubble = document.getElementById('study-tutor-bubble');
const studyPracticeNext = document.getElementById('study-practice-next');
const quizCommentsDialog = document.getElementById('quiz-comments');
const quizCommentsForm = document.getElementById('quiz-comment-form');
const quizCommentsList = document.getElementById('quiz-comments-list');
const quizCommentsStatus = document.getElementById('quiz-comments-status');
const quizCommentsMore = quizCommentsDialog.querySelector('[data-comments-more]');
let activeComments = null;
const firstScoresDialog = document.getElementById('quiz-first-scores');
const firstScoresBody = firstScoresDialog.querySelector('[data-first-scores-rows]');
const firstScoresStatus = firstScoresDialog.querySelector('[data-first-scores-status]');
const firstScoresMore = firstScoresDialog.querySelector('[data-first-scores-more]');
const firstScoreForm = firstScoresDialog.querySelector('[data-first-score-form]');
const firstScoreStatus = firstScoreForm.querySelector('[data-first-score-status]');
let activeFirstScores = null;
const reactionPalette = document.getElementById('reaction-palette');
const reactionLabels = { like: ['👍', 'Thích'], love: ['❤️', 'Yêu thích'], care: ['🥰', 'Thương thương'], haha: ['😆', 'Haha'],
  wow: ['😮', 'Wow'], sad: ['😢', 'Buồn'], angry: ['😠', 'Phẫn nộ'] };
const quizReactions = new Map();
let activeReaction = null;
let reactionCloseTimer;
const studyThreads = new Map();
let activeStudyThread = null;
let tutorBubblePosition = null;
let tutorBubbleDrag = null;
let suppressTutorClick = false;
let adaptivePracticeLoading = false;
const firebaseDemo = typeof window.ondeFirebaseApi === 'function';
const letters = ['A', 'B', 'C', 'D'];
const propositions = ['a', 'b', 'c', 'd'];
const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];
const maxImageBytes = 8 * 1024 * 1024;
const quizImageLimit = 15;
const quizImageSizeMb = 20;
const maxQuizImageBytes = quizImageSizeMb * 1024 * 1024;
const avatarRequests = new Map();
let avatarCrop = null;
const avatarPointers = new Map();
const practiceModeLabels = { timed: 'Thi thử', quick: 'Luyện nhanh' };
const quickCounts = [5, 6, 7, 8, 9, 10];
const localeNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const localeTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const parts = {
  mcq: { title: 'Phần I · Trắc nghiệm', shortTitle: 'I · Trắc nghiệm', hint: 'Chọn một đáp án A/B/C/D.' },
  true_false: { title: 'Phần II · Đúng/Sai', shortTitle: 'II · Đúng/Sai', hint: 'Đúng 1, 2, 3 hoặc 4 ý được lần lượt 10%, 25%, 50% hoặc 100% điểm của câu.' },
  short: { title: 'Phần III · Trả lời ngắn', shortTitle: 'III · Trả lời ngắn', hint: 'Nhập số theo yêu cầu làm tròn của đề.' },
};
const classificationFields = [
  { key: 'subject', label: 'Môn học' },
  { key: 'grade_level', label: 'Lớp' },
  { key: 'topic', label: 'Chủ đề', example: 'Hàm số và đồ thị', limit: 100 },
];
const state = { workspace: null, file: null, importReport: null, busy: false, generatingImageQuiz: false, submitting: false, view: '', quiz: null, timedExam: null, personalSection: '', classificationDraft: null, communityFilters: { subject: '', grade_level: '', topic: '' }, marked: {}, score: null, reviewFilter: 'all', authReturn: '', authMode: 'login', person: null, people: [], search: '', friends: null };
let deviceAlarm = null;
let studyReminderSequence = 0;
let studyReminderStatus = '';
const studyTimeFormat = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const studyDateFormat = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' });
let partPointsDraft = null;
let toastTimeout;
let transition = 0;
let shareDraft = null;
let notificationState = { signedIn: false, entries: [], unread: 0, loading: true };
let stopAttemptGrade = () => {};
let attemptGradeKey = '';
let streakDayTimer;

function watchVisibleGrade() {
  const attempt = state.view === 'xem-lai' ? state.quiz : state.score;
  const quizId = state.view === 'xem-lai' ? state.quiz?.quiz : state.quiz?.id;
  const id = attempt?.attempt_id;
  const key = id && quizId && state.workspace.account ? `${state.workspace.account.username}/${quizId}/${id}` : '';
  if (key === attemptGradeKey) return;
  stopAttemptGrade(); attemptGradeKey = key;
  if (!key || !window.ondeWatchAttemptGrade) return;
  stopAttemptGrade = window.ondeWatchAttemptGrade(quizId, id, grade => {
    if (attemptGradeKey !== key) return;
    const current = state.view === 'xem-lai' ? state.quiz : state.score;
    if (!current || current.answer_revision === grade.answer_revision) return;
    const changed = current.answer_revision != null && current.answer_revision !== grade.answer_revision;
    grade.questions = grade.questions.map(question => {
      const previous = current.questions.find(item => item.id === question.id);
      return previous?.answer === question.answer && previous.explanation ? { ...question, explanation: previous.explanation } : question;
    });
    Object.assign(current, grade);
    if (changed) {
      studyThreads.clear(); activeStudyThread = null;
      if (studyChat.open) studyChat.close();
      toast('Tác giả đã cập nhật đáp án. Bài làm đã được chấm lại.');
    }
    render();
  });
}

function regradedNotice(attempt) {
  return attempt.regraded ? `<p class="caption" role="status">Đã chấm lại theo đáp án tác giả cập nhật. Điểm ban đầu: ${localeNumber.format(attempt.original_score)}. Câu trả lời bạn đã chọn được giữ nguyên.</p>` : '';
}

function notificationsPage() {
  if (!notificationState.signedIn) return '<section class="card"><h1>Thông báo</h1><p>Đăng nhập để xem tương tác với đề của bạn.</p><a class="button" href="#tai-khoan">Đăng nhập</a></section>';
  const labels = { complete: 'Một học sinh đã làm bài', save: 'đã lưu đề', comment: 'đã bình luận về đề', reaction: 'đã thả cảm xúc cho đề' };
  return `<section class="card notifications-panel"><div class="notification-heading"><h1>Thông báo</h1>
    <button class="button secondary" data-action="read-all-notifications" ${!notificationState.unread ? 'disabled' : ''}>Đánh dấu tất cả đã đọc</button></div>
    <p class="caption">Tương tác mới với đề bạn đã đăng. Thông báo làm bài không hiển thị danh tính và điểm của học sinh.</p>
    ${notificationState.error ? `<p role="alert">${escape(notificationState.error)}</p>` : ''}
    <div class="notification-list">${notificationState.entries.map(item => {
      const anonymous = item.kind === 'complete';
      const name = item.actor?.display_name || item.actor?.username || 'Một người dùng';
      return `<button type="button" class="notification-item ${item.read ? '' : 'is-unread'}" data-action="open-notification" data-notification-id="${escape(item.id)}">
        ${anonymous ? '<span class="avatar" aria-hidden="true">✓</span>' : avatarMarkup(item.actor)}
        <span class="notification-content"><span>${anonymous ? labels.complete : `<strong>${escape(name)}</strong> ${labels[item.kind] || 'đã tương tác với đề'}`}</span>
        <strong class="notification-title">${escape(item.title)}</strong><span class="caption">${attemptTime(item.created)}</span></span>
        ${item.read ? '' : '<span class="unread-dot" aria-label="Chưa đọc"></span>'}</button>`;
    }).join('') || `<p class="empty">${notificationState.loading ? 'Đang tải thông báo…' : 'Chưa có thông báo. Các tương tác mới với đề đã đăng sẽ xuất hiện tại đây.'}</p>`}</div>
    ${notificationState.entries.length === 80 ? '<p class="caption">Đang hiển thị 80 thông báo gần nhất.</p>' : ''}</section>`;
}

function updateNotifications(next) {
  notificationState = { ...notificationState, ...next };
  const bell = document.getElementById('notification-bell');
  const badge = document.getElementById('notification-badge');
  bell.hidden = !notificationState.signedIn;
  if (!notificationState.signedIn) { stopAttemptGrade(); attemptGradeKey = ''; }
  badge.hidden = !notificationState.unread;
  badge.textContent = notificationState.unread >= 100 ? '99+' : notificationState.unread;
  bell.setAttribute('aria-label', notificationState.unread ? `Thông báo, ${notificationState.unread >= 100 ? 'hơn 99' : notificationState.unread} chưa đọc` : 'Thông báo');
  if (state.view === 'thong-bao') render();
}
let answerKeySession = null;
const answerTableDraft = new Map();
const answerSuggestionRuns = new Map();
let imageZoom = 100;
let imageDrag = null;

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function toast(message, error = false) {
  clearTimeout(toastTimeout);
  notice.textContent = message;
  notice.dataset.error = String(error);
  notice.hidden = false;
  toastTimeout = setTimeout(() => { notice.hidden = true; }, error ? 9000 : 6200);
}

async function api(path, options) {
  if (firebaseDemo) return window.ondeFirebaseApi(path, options);
  const response = await fetch(`/api/${path}`, options);
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'Có lỗi khi thực hiện thao tác.'), { data, status: response.status });
  return data;
}

const post = (path, body = {}, options = {}) => api(path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), ...options,
});
const quizPath = (id, action) => `quizzes/${encodeURIComponent(id)}/${action}`;
const profilePath = username => `#ho-so/${encodeURIComponent(username)}`;
const myProfilePath = (section = '') => `#trang-ca-nhan${section ? '/' + section : ''}`;
const avatarPath = username => `avatars/${encodeURIComponent(username)}`;

const iconShapes = {
  document: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 12h8m-8 4h6"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.7 7.6-4.4m-7.6 7 7.6 4.4"/>',
  comment: '<path d="M20 11.5a7 7 0 0 1-7 7H8l-4 2.5v-5a7 7 0 0 1 5-11.5h4a7 7 0 0 1 7 7Z"/><path d="M8 9h8m-8 4h5"/>',
  reaction: '<circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 0 0 8 0M9 9h.01M15 9h.01"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 4v6m4-6v6"/>',
  friends: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-16a3 3 0 0 1 0 6m1 4a4 4 0 0 1 3 4v2"/>',
  following: '<circle cx="7" cy="7" r="3"/><path d="M2 20v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2m2-9h8m-3-3 3 3-3 3"/>',
  followers: '<circle cx="7" cy="7" r="3"/><path d="M2 20v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2m10-9h-8m3-3-3 3 3 3"/>',
};

function uiIcon(name) {
  return `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${iconShapes[name]}</svg>`;
}

function iconLabel(label, tooltip = label) {
  return `aria-label="${escape(label)}" title="${escape(tooltip)}"`;
}

function button(label, action, style = '', extra = '', icon = '') {
  return `<button type="button" class="button ${style}${icon ? ' icon-button' : ''}" data-action="${action}" ${extra}
    ${icon ? iconLabel(label) : ''}>${icon ? uiIcon(icon) : label}</button>`;
}

function playModeButton(quiz, label = 'Làm bài', style = '') {
  if (firebaseDemo) return `<a class="button ${style}" href="#lam-bai/${encodeURIComponent(quiz.id)}"
    ${label === 'Làm bài' ? `data-streak-quiz="${escape(quiz.id)}"` : ''}>${label}</a>`;
  return button(label, 'choose-play-mode', style, `data-quiz-id="${escape(quiz.id)}" aria-haspopup="dialog"`);
}

function openPlayModeDialog(quizId) {
  const id = encodeURIComponent(quizId);
  playModeDialog.querySelector('[data-practice-mode]').href = `#lam-bai/${id}`;
  playModeDialog.querySelector('[data-timed-mode]').href = `#thi-thu/${id}`;
  playModeDialog.showModal();
}

playModeDialog.addEventListener('click', event => {
  if (event.target.closest('[data-practice-mode], [data-timed-mode]')) playModeDialog.close();
});

function selectionTitle(title, description, extra = '') {
  return `<div class="section-head"><h1>${escape(title)}</h1>${description ? `<p>${escape(description)}</p>` : ''}${extra}</div>`;
}

function attemptTime(created) {
  const timestamp = created.replace(' ', 'T') + 'Z';
  return `<time datetime="${escape(timestamp)}">${localeTime.format(new Date(timestamp))}</time>`;
}

function pointsLabel(score, max) {
  return `${localeNumber.format(score)} / ${localeNumber.format(max)}`;
}

const importKindLabels = { mcq: 'Trắc nghiệm A/B/C/D', true_false: 'Đúng/Sai', short: 'Trả lời ngắn' };
const importQuestionReasons = {
  missing_choices: 'Không nhận diện đủ bốn lựa chọn A/B/C/D.',
  missing_statements: 'Không nhận diện đủ bốn ý a), b), c), d).',
  unreadable_question: 'Không đọc được nội dung câu hỏi.',
  unknown_format: 'Không xác định được dạng câu hỏi.',
  question_limit: 'Đã đủ 60 câu cho mỗi lần nhập PDF trên Firebase.',
};
const importPageReasons = {
  answers: 'Trang đáp án hoặc lời giải.',
  no_text: 'Không thấy văn bản có thể chọn.',
  no_questions: 'Không nhận diện được câu hỏi.',
};

function showImportReport({ filename, imported, report }) {
  const kinds = Object.entries(importKindLabels);
  const total = imported.reduce((sum, quiz) => sum + quiz.total, 0);
  const { page_count: pages, skipped_questions: skipped, excluded_versions: excluded, unused_pages: unused } = report;
  const labelPages = values => `Trang ${values.join(', ')}`;
  const skippedItems = skipped.map(item => {
    const location = [item.code && `Mã đề ${item.code}`, importKindLabels[item.kind], `Câu ${item.number}`, labelPages(item.pages)].filter(Boolean).join(' · ');
    return `<li><strong>${escape(location)}</strong><p class="caption">${importQuestionReasons[item.reason]}</p></li>`;
  });
  const excludedItems = excluded.map(item => `<li><strong>${escape(item.code ? `Mã đề ${item.code}` : 'Bản đề')} · ${labelPages(item.pages)}</strong>
    <p class="caption">Có phương án được tô vàng trong bản đề.</p></li>`);
  const unusedItems = Object.entries(unused).map(([reason, values]) =>
    `<li><strong>${labelPages(values)}</strong><p class="caption">${importPageReasons[reason]}</p></li>`);
  importReportDialog.innerHTML = `<div class="share-heading">
      <div><h2 id="import-report-title">Kết quả nhập PDF</h2><p class="caption">${escape(filename)} · ${pages} trang</p></div>
      <button class="button quiet" type="button" data-import-report-close>Đóng</button>
    </div>
    <p class="import-report-total">${imported.length ? `Đã tạo ${imported.length} đề với ${total} câu đọc được.` : 'Chưa trích được câu hỏi. Hãy đối chiếu các mục bên dưới với PDF gốc.'}</p>
    <dl class="import-report-counts">${kinds.map(([key, label]) =>
      `<div><dt>${label}</dt><dd>${imported.reduce((sum, quiz) => sum + (quiz.counts[key] || 0), 0)}</dd></div>`).join('')}</dl>
    ${skippedItems.length ? `<details open><summary>Câu bị bỏ qua (${skippedItems.length})</summary><ul>${skippedItems.join('')}</ul></details>` : ''}
    ${excludedItems.length ? `<details open><summary>Bản đề bị bỏ qua (${excludedItems.length})</summary><ul>${excludedItems.join('')}</ul></details>` : ''}
    ${unusedItems.length ? `<details open><summary>Trang không trích câu hỏi</summary><ul>${unusedItems.join('')}</ul></details>` : ''}
    ${imported.length ? `<div class="import-report-links">${imported.map((quiz, index) => `<div>
      <div><h3>${quiz.code ? `Mã đề ${escape(quiz.code)}` : imported.length === 1 ? 'Đề vừa tạo' : `Đề ${index + 1}`}</h3>
      ${imported.length > 1 ? `<p class="caption">${kinds.map(([key, label]) => `${label} ${quiz.counts[key] || 0}`).join(' · ')}</p>` : ''}</div>
      <a class="button" href="#soan/${encodeURIComponent(quiz.id)}">Kiểm tra đáp án</a>
    </div>`).join('')}</div>` : ''}`;
  importReportDialog.showModal();
}

importReportDialog.addEventListener('click', event => {
  if (event.target.closest('[data-import-report-close], a[href^="#"]')) importReportDialog.close();
});

function pdfUploadCard() {
  const filename = state.file?.name;
  return `<section class="card">
        <h2>Tải tài liệu PDF</h2><p class="caption">${firebaseDemo ?
          'Dùng PDF có chữ chọn được để trích câu hỏi và giữ hình minh họa.' :
          'Chọn A/B/C/D, Đúng/Sai hoặc trả lời ngắn dạng số. Mỗi dạng có thể có số câu tùy ý.'}</p>
        <div class="drop" id="drop">
          <span class="drop-icon" aria-hidden="true">↑</span>
          <strong class="drop-label" id="file-label">${filename ? escape(filename) :
            '<span class="desktop-upload-label">Kéo và thả PDF vào đây</span><span class="mobile-upload-label">Dùng PDF có chữ chọn được</span>'}</strong>
          <span class="drop-hint">Tối đa 15 MB, 60 trang${firebaseDemo ? ' và 60 câu mỗi lần nhập' : ''}</span>
          <input type="file" id="pdf-input" accept=".pdf,application/pdf" aria-label="Chọn tài liệu PDF" hidden>
          <div class="button-row">${button(filename ? 'Đổi PDF' : 'Chọn tệp PDF', 'pick-file', filename ? 'secondary' : '', state.busy ? 'disabled' : '')}
          ${filename ? button(state.busy ? 'Đang trích câu hỏi…' : 'Trích câu hỏi', 'import', '', state.busy ? 'disabled' : '') : ''}</div>
        </div>
      </section>`;
}

function imageQuizEntry() {
  return `<section class="sample image-quiz-entry">
    <div><h2>Tạo đề từ ảnh</h2><p class="caption">Dùng AI soạn câu hỏi mới từ ảnh bài giảng hoặc vở ghi.</p></div>
    <a class="button secondary" href="#tao-de-tu-anh">Tạo đề từ ảnh</a>
  </section>`;
}

function home() {
  if (firebaseDemo) {
    const title = selectionTitle('Tạo đề', 'Tải PDF, tạo từ ảnh tài liệu hoặc tự soạn câu hỏi.');
    if (!state.workspace.account) return `${title}<div class="empty"><p>Đăng nhập để tạo và lưu đề vào tài khoản.</p>
      ${button('Đăng nhập', 'auth-for-profile')} <a class="button secondary" href="#tai-khoan/dang-ky">Tạo tài khoản</a></div>`;
    return `${title}${imageQuizEntry()}<div class="home-grid">${pdfUploadCard()}
      <form class="card account-form manual-create" data-form="create-manual">
        <h2>Nhập câu hỏi bằng tay</h2>
        <label>Tên đề <input name="title" required maxlength="150" placeholder="Ví dụ Ôn tập Toán 12"></label>
        <button class="button" type="submit">Tạo đề mới</button></form></div>`;
  }
  return `<section class="hero">
      <div class="hero-content"><h1>Biến PDF thành<br><span>đề ôn tập.</span></h1>
        <p>Lấy câu hỏi từ tài liệu của bạn để tự luyện hoặc chia sẻ với bạn bè.</p></div>
      <div class="hero-art" aria-hidden="true"><div class="orbit"></div><div class="orbit"></div><div class="orbit"></div>
        <div class="sheet"></div><div class="sheet front"><strong>PDF</strong><i></i><i></i><i></i></div>
        <span class="art-check">✓</span><span class="art-spark">✦</span><span class="art-dot"></span></div>
    </section>
    ${imageQuizEntry()}
    <div class="home-grid">
      ${pdfUploadCard()}
      <section class="card"><h2>Cách tạo đề</h2>
        <ol class="steps">
          <li><span class="step-icon" aria-hidden="true">▤</span><span><strong>Trích câu hỏi từ PDF</strong><small>Giữ lại hình vẽ, bảng và công thức của đề.</small></span></li>
          <li><span class="step-icon" aria-hidden="true">✓</span><span><strong>Kiểm tra đáp án</strong><small>Tải PDF đáp án hoặc nhập cho các câu còn thiếu.</small></span></li>
          <li><span class="step-icon" aria-hidden="true">✓</span><span><strong>Tự luyện hoặc chia sẻ</strong><small>Xác nhận đáp án trước khi đăng đề lên cộng đồng.</small></span></li>
        </ol>
      </section>
    </div>
    ${state.workspace.sample ? `<section class="sample"><span class="sample-icon" aria-hidden="true">PDF</span><div><h3>Thi thử THPT Toán 12 · Lê Thánh Tông</h3><p class="caption">Mã 559 và 869, mỗi mã 22 câu đủ ba phần.</p></div>
      ${button(state.busy ? 'Đang xử lý PDF…' : 'Dùng PDF mẫu <span aria-hidden="true">↗</span>', 'sample', 'secondary', state.busy ? 'disabled' : '')}</section>` : ''}`;
}

function imageQuizPage() {
  const available = state.workspace.image_quiz_available;
  const heading = `<div class="toolbar"><a class="button secondary" href="#tao-de">← Tạo đề</a></div>
    ${selectionTitle('Tạo đề từ ảnh', 'Tải ảnh bài giảng hoặc vở ghi để AI soạn câu hỏi mới.')}`;
  if (firebaseDemo && !state.workspace.account) return heading +
    `<div class="empty"><p>Đăng nhập để tạo đề từ ảnh.</p>${button('Đăng nhập', 'auth-for-profile')}</div>`;
  return `${heading}
    <form class="card image-quiz-form" data-form="image-quiz">
      <fieldset ${state.generatingImageQuiz ? 'disabled' : ''}>
        <legend>Ảnh và số câu</legend>
        <div class="image-upload" data-image-limit="${quizImageLimit}">
          <label for="image-quiz-files">Chọn ảnh bài giảng hoặc vở ghi</label>
          <input id="image-quiz-files" type="file" name="images" accept=".jpg,.jpeg,.png,.webp,${imageTypes.join(',')}" multiple required aria-describedby="image-quiz-hint">
          <div class="image-paste">${imagePasteTemplate.innerHTML}</div>
        </div>
        <p class="caption" id="image-quiz-hint">Tối đa ${quizImageLimit} ảnh JPG, PNG hoặc WebP, tổng dung lượng ${quizImageSizeMb} MB.</p>
        <label class="image-quiz-count">Số câu
          <input type="number" name="count" min="3" max="12" value="5" required aria-describedby="image-quiz-count-hint">
        </label>
        <p class="caption" id="image-quiz-count-hint">Chọn từ 3 đến 12 câu.</p>
        <p class="caption">${firebaseDemo && !state.workspace.answer_suggestions_available ?
          'Mindclock sẽ thử nhận dạng chữ trên thiết bị. Hãy kiểm tra câu hỏi và xác nhận đáp án trong bản nháp.' :
          'Mindclock dùng AI để tạo đề từ ảnh. Hãy kiểm tra câu hỏi và xác nhận đáp án trong bản nháp.'}</p>
        <button class="button" type="submit" ${available ? '' : 'disabled'}>Tạo đề từ ảnh</button>
      </fieldset>
      <p class="caption image-quiz-status" role="status">${!available ? 'Tính năng đọc ảnh đang chờ cấu hình.' :
        state.generatingImageQuiz ? 'Đang đọc ảnh và soạn câu hỏi…' : ''}</p>
    </form>`;
}

function quizRow(quiz, isPersonal, allowDelete = false) {
  const id = encodeURIComponent(quiz.id);
  const author = quiz.author || (quiz.mine || isPersonal ? state.workspace.account : null);
  const authorPicture = author ? `<a class="quiz-author-avatar" href="${profilePath(author.username)}" aria-label="${escape(`Trang cá nhân ${author.display_name}`)}">${avatarMarkup(author)}</a>` :
    '<span class="quiz-author-avatar" aria-hidden="true"><span class="avatar">?</span></span>';
  const ready = quiz.total > 0 && quiz.ready === quiz.total;
  const status = isPersonal ? `<div class="quiz-status">${quiz.profile_published ? '<span class="chip">Hồ sơ công khai</span>' : ''}
    ${quiz.published ? '<span class="chip">Cộng đồng</span>' : ''}
    ${!quiz.profile_published && !quiz.published ? '<span class="chip pending">Đề riêng</span>' : ''}</div>` : '';
  const meta = [`${quiz.total} câu`, quiz.thpt ? 'Chấm theo dạng câu' : 'Chọn A/B/C/D'];
  if (isPersonal) meta.push(`${quiz.ready}/${quiz.total} đáp án`);
  else if (!firebaseDemo) meta.push(`${quiz.plays} lượt làm`);
  return `<article class="card list-card quiz-list-card">${authorPicture}<div class="list-copy"><h3>${escape(quiz.title)}</h3>
    <p class="caption">${meta.join(' · ')}</p>${quizClassificationLabels(quiz)}${isPersonal ? '' : quizAuthor(quiz)}</div>${status}
    <div class="button-row" role="group" aria-label="Thao tác với đề">
      ${isPersonal ? `<a class="button secondary icon-button" href="#soan/${id}" ${iconLabel('Xem đề')}>${uiIcon('eye')}</a>` : ''}
      ${!isPersonal || ready ? playModeButton(quiz) : ''}
      ${!isPersonal || quiz.saved_at != null ? saveQuizButton(quiz, 'bookmark') : ''}
      ${!isPersonal ? quizCommentButton(quiz, 'comment') : ''}
      ${!isPersonal ? quizReactionsButton(quiz, 'reaction') : ''}
      ${!isPersonal || quiz.published || quiz.profile_published ? shareQuizButton(quiz, 'share') : ''}
      ${quiz.published && !isPersonal ? firstScoresButton(quiz) : ''}
      ${allowDelete ? button('Xóa đề', 'delete-quiz', 'quiet delete-quiz-action', `data-quiz-id="${escape(quiz.id)}" aria-haspopup="dialog"`, 'trash') : ''}
      ${state.view === 'cong-dong' && quiz.published && (quiz.mine || state.workspace.can_unpublish_community) ?
        button('Gỡ khỏi Cộng đồng', 'unpublish', 'quiet', `data-quiz-id="${escape(quiz.id)}"`) : ''}</div></article>`;
}

function firstScoresButton(quiz, manage = false) {
  return button(manage ? 'Hiển thị điểm lần đầu' : 'điểm', 'open-first-scores', 'secondary',
    `data-quiz-id="${escape(quiz.quiz ?? quiz.id)}" data-quiz-title="${escape(quiz.title)}" ${manage ? 'data-manage-first-score' : ''} aria-haspopup="dialog"`);
}

async function loadFirstScores(history, reset = false) {
  const request = ++history.request;
  firstScoresMore.disabled = true;
  firstScoresStatus.textContent = 'Đang tải điểm…';
  if (reset) history.before = null;
  try {
    const query = history.before ? `?before=${encodeURIComponent(history.before)}` : '';
    const page = await api(quizPath(history.id, 'first-scores') + query);
    if (activeFirstScores !== history || request !== history.request) return;
    const rows = page.entries.map(entry => `<tr><td>${escape(entry.display_name || 'Ẩn danh')}</td>
      <td>${pointsLabel(entry.score, entry.max_score)}</td></tr>`).join('');
    if (reset) firstScoresBody.innerHTML = rows;
    else firstScoresBody.insertAdjacentHTML('beforeend', rows);
    history.before = page.next_before;
    firstScoresMore.hidden = !history.before;
    firstScoresMore.textContent = 'Xem thêm';
    firstScoresDialog.querySelector('.first-scores-table').hidden = !firstScoresBody.children.length;
    firstScoresStatus.textContent = firstScoresBody.children.length ? '' : 'Chưa có điểm lần đầu được hiển thị.';
  } catch (error) {
    if (activeFirstScores !== history || request !== history.request) return;
    firstScoresStatus.textContent = error.message;
    firstScoresMore.hidden = false;
    firstScoresMore.textContent = 'Thử lại';
  } finally {
    if (activeFirstScores === history && request === history.request) firstScoresMore.disabled = false;
  }
}

async function openFirstScores(id, title, mode = 'view') {
  if (!id || firstScoresDialog.open) return;
  const history = { id, before: null, request: 0, mode };
  activeFirstScores = history;
  firstScoresDialog.querySelector('[data-first-scores-title]').textContent = title;
  firstScoresDialog.querySelector('.first-scores-table').hidden = true;
  firstScoresBody.textContent = '';
  firstScoresMore.hidden = true;
  firstScoresStatus.textContent = '';
  firstScoreForm.reset();
  firstScoreForm.querySelector('fieldset').disabled = false;
  firstScoreForm.hidden = true;
  firstScoreStatus.textContent = '';
  if (mode === 'submitted') {
    firstScoreForm.hidden = false;
    firstScoreStatus.textContent = 'Khi bạn lưu lựa chọn, mọi người sẽ thấy điểm của lần nộp đầu tiên.';
    firstScoresDialog.showModal();
    firstScoreForm.querySelector('input:checked').focus();
    return;
  }
  firstScoresDialog.showModal();
  void loadFirstScores(history, true);
  if (mode !== 'manage' || !state.workspace.account) return;
  try {
    const { entry } = await api(quizPath(id, 'first-scores/mine'));
    if (activeFirstScores !== history) return;
    firstScoreForm.elements.visibility.value = entry?.display_name ? 'named' : 'anonymous';
    firstScoreStatus.textContent = entry ? `Điểm lần đầu của bạn: ${pointsLabel(entry.score, entry.max_score)}.` :
      'Khi bạn lưu lựa chọn, mọi người sẽ thấy điểm của lần nộp đầu tiên.';
    firstScoreForm.hidden = false;
  } catch (error) {
    if (activeFirstScores === history) firstScoresStatus.textContent = error.message;
  }
}

firstScoresDialog.addEventListener('close', () => {
  if (!firstScoresDialog.open) activeFirstScores = null;
});
firstScoresMore.addEventListener('click', () => {
  if (activeFirstScores) void loadFirstScores(activeFirstScores);
});
firstScoreForm.addEventListener('submit', async event => {
  event.preventDefault();
  const history = activeFirstScores;
  if (!history) return;
  const fieldset = firstScoreForm.querySelector('fieldset');
  const visibility = firstScoreForm.elements.visibility.value;
  fieldset.disabled = true;
  firstScoreStatus.textContent = 'Đang lưu lựa chọn…';
  try {
    const { entry } = await post(quizPath(history.id, 'first-scores/mine'), { visibility });
    if (activeFirstScores !== history) return;
    if (history.mode === 'submitted') {
      firstScoresDialog.close();
      toast('Đã hiển thị điểm lần đầu.');
      return;
    }
    firstScoreStatus.textContent = `Đã lưu. Điểm lần đầu của bạn: ${pointsLabel(entry.score, entry.max_score)}.`;
    await loadFirstScores(history, true);
  } catch (error) {
    if (activeFirstScores === history) firstScoreStatus.textContent = error.message;
  } finally {
    if (activeFirstScores === history) fieldset.disabled = false;
  }
});

function quizCommentButton(quiz, icon = '') {
  return quiz.published ? button('Bình luận', 'open-quiz-comments', 'secondary',
    `data-quiz-id="${escape(quiz.id)}" data-quiz-title="${escape(quiz.title)}" aria-haspopup="dialog"`, icon) : '';
}

function quizReactionsButton(quiz, icon = '') {
  return quiz.published ? reactionControl(quizReactions.get(String(quiz.id))?.reactions,
    `data-quiz-reaction-id="${escape(quiz.id)}"`, icon ? uiIcon(icon) : 'Cảm xúc', `button secondary${icon ? ' icon-button' : ''}`) : '';
}

function reactionSummary(reactions) {
  const counts = reactions?.counts || {};
  const received = Object.keys(reactionLabels).filter(name => counts[name] > 0).sort((a, b) => counts[b] - counts[a]);
  if (!received.length) return '';
  const total = received.reduce((sum, name) => sum + counts[name], 0);
  const breakdown = received.map(name => `${reactionLabels[name][1]} ${localeNumber.format(counts[name])}`).join(', ');
  return `<span class="reaction-count" title="${breakdown}" aria-hidden="true"><span>${received.map(name => reactionLabels[name][0]).join('')}</span>
    ${localeNumber.format(total)}</span><span class="sr-only">${localeNumber.format(total)} lượt cảm xúc. ${breakdown}</span>`;
}

function reactionControl(reactions, attributes, content, classes = '') {
  const picked = reactionLabels[reactions?.mine];
  return `<span class="reaction-control"><button type="button" class="${classes}" ${attributes} data-reaction-trigger
    aria-controls="reaction-palette" aria-expanded="false" aria-label="${picked ? `Cảm xúc của bạn: ${picked[1]}` : 'Cảm xúc'}"
    data-reacted="${Boolean(picked)}"><span data-reaction-symbol aria-hidden="true">${picked?.[0] || content}</span></button>
    <span class="reaction-summary" aria-live="polite">${reactionSummary(reactions)}</span></span>`;
}

function syncReactionControl(trigger, reactions) {
  const picked = reactionLabels[reactions?.mine];
  trigger.dataset.reacted = String(Boolean(picked));
  trigger.setAttribute('aria-label', picked ? `Cảm xúc của bạn: ${picked[1]}` : 'Cảm xúc');
  const symbol = trigger.querySelector('[data-reaction-symbol]');
  symbol.innerHTML = picked?.[0] || (trigger.hasAttribute('data-comment-reaction') ? 'Thích' :
    trigger.classList.contains('icon-button') ? uiIcon('reaction') : 'Cảm xúc');
  trigger.parentElement.querySelector('.reaction-summary').innerHTML = reactionSummary(reactions);
}

function syncQuizReactions(id, record) {
  if (quizReactions.get(id) !== record) return;
  for (const trigger of app.querySelectorAll(`[data-quiz-reaction-id="${CSS.escape(id)}"]`)) {
    syncReactionControl(trigger, record.reactions);
  }
  if (activeReaction?.record === record) syncReactionPalette(record.reactions);
}

function readQuizReactions(id, record) {
  if (record.reactions) return Promise.resolve(record.reactions);
  if (!record.read) record.read = api(quizPath(id, 'reactions')).then(reactions => {
    record.reactions = reactions;
    syncQuizReactions(id, record);
    return reactions;
  }).finally(() => { record.read = null; });
  return record.read;
}

function quizReactionRecord(id) {
  if (!quizReactions.has(id)) quizReactions.set(id, {});
  return quizReactions.get(id);
}

const quizReactionObserver = new IntersectionObserver((entries, observer) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting || !target.isConnected) continue;
    observer.unobserve(target);
    const id = target.dataset.quizReactionId;
    void readQuizReactions(id, quizReactionRecord(id)).catch(() => {});
  }
});

reactionPalette.innerHTML = Object.entries(reactionLabels).map(([name, [emoji, label]]) =>
  `<button class="reaction-option" type="button" data-reaction-choice="${name}" aria-pressed="false"
    aria-label="${label}" title="${label}">${emoji}</button>`).join('');

function syncReactionPalette(reactions) {
  for (const button of reactionPalette.children) {
    button.setAttribute('aria-pressed', String(reactions?.mine === button.dataset.reactionChoice));
  }
}

function closeReactionPalette(restoreFocus = false) {
  clearTimeout(reactionCloseTimer);
  if (!activeReaction) return;
  const { trigger } = activeReaction;
  activeReaction = null;
  reactionPalette.hidePopover();
  trigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus && trigger.isConnected) trigger.focus({ preventScroll: true });
}

function positionReactionPalette() {
  if (!activeReaction) return;
  const { trigger } = activeReaction;
  const bounds = trigger.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = reactionPalette;
  const below = bounds.top < height + 12;
  reactionPalette.style.left = `${Math.max(8, Math.min(bounds.left, window.innerWidth - width - 8))}px`;
  reactionPalette.style.top = `${below ? bounds.bottom + 4 : bounds.top - height - 4}px`;
}

function openReactionPalette(trigger, fromHover = false) {
  if (trigger.disabled) return;
  clearTimeout(reactionCloseTimer);
  if (activeReaction?.trigger === trigger) return;
  closeReactionPalette();
  const thread = activeComments;
  const comment = trigger.closest('[data-comment-id]');
  const { commentId, parent } = comment?.dataset || {};
  const id = comment ? thread?.id : trigger.dataset.quizReactionId;
  const record = comment ? (parent ? thread?.replies.get(parent) : thread)?.comments.find(item => item.id === commentId) : quizReactionRecord(id);
  if (!id || !record) return;
  activeReaction = { trigger, id, commentId, parent, record, fromHover };
  (trigger.closest('dialog') || document.body).append(reactionPalette);
  syncReactionPalette(record.reactions);
  reactionPalette.showPopover({ source: trigger });
  trigger.setAttribute('aria-expanded', 'true');
  positionReactionPalette();
  if (!comment) void readQuizReactions(id, record).catch(() => {});
}

document.addEventListener('pointerover', event => {
  if (event.pointerType !== 'mouse') return;
  if (reactionPalette.contains(event.target)) clearTimeout(reactionCloseTimer);
  else {
    const trigger = event.target.closest('[data-reaction-trigger]');
    if (trigger) openReactionPalette(trigger, true);
  }
});

document.addEventListener('pointerout', event => {
  if (event.pointerType !== 'mouse' || !activeReaction?.fromHover) return;
  const { trigger } = activeReaction;
  if (!trigger.contains(event.target) && !reactionPalette.contains(event.target)) return;
  if (!trigger.contains(event.relatedTarget) && !reactionPalette.contains(event.relatedTarget)) {
    clearTimeout(reactionCloseTimer);
    reactionCloseTimer = setTimeout(closeReactionPalette, 180);
  }
});

document.addEventListener('pointerdown', event => {
  if (activeReaction && !activeReaction.trigger.contains(event.target) && !reactionPalette.contains(event.target)) closeReactionPalette();
});

document.addEventListener('keydown', event => {
  if (!activeReaction || event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  closeReactionPalette(reactionPalette.contains(document.activeElement));
}, true);

document.addEventListener('focusin', event => {
  if (activeReaction && !activeReaction.trigger.contains(event.target) && !reactionPalette.contains(event.target)) closeReactionPalette();
});
document.addEventListener('scroll', positionReactionPalette, { capture: true, passive: true });
window.addEventListener('resize', positionReactionPalette);

document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-reaction-trigger]');
  if (!trigger) return;
  if (activeReaction?.trigger === trigger && !activeReaction.fromHover) closeReactionPalette();
  else {
    openReactionPalette(trigger);
    if (event.detail === 0) reactionPalette.firstElementChild.focus({ preventScroll: true });
  }
});

reactionPalette.addEventListener('click', async event => {
  const choice = event.target.closest('[data-reaction-choice]')?.dataset.reactionChoice;
  if (!choice || !activeReaction) return;
  const { id, commentId, parent, record } = activeReaction;
  const thread = activeComments;
  closeReactionPalette(event.detail === 0);
  if (!state.workspace.account) {
    state.authReturn = commentId ? `#lam-bai/${encodeURIComponent(id)}/binh-luan` : location.hash || '#cong-dong';
    location.hash = 'tai-khoan';
    return;
  }
  if (record.savingReaction) return;
  record.savingReaction = true;
  try {
    const previous = commentId ? record.reactions : await readQuizReactions(id, record);
    const reaction = previous?.mine === choice ? null : choice;
    record.reactions = commentId ? await post(quizPath(id, 'comments/reaction'), { id: commentId, parent, reaction }) :
      await post(quizPath(id, 'reactions'), { reaction });
    if (commentId && activeComments === thread) {
      const scope = parent ? `[data-parent="${CSS.escape(parent)}"]` : ':not([data-parent])';
      const control = quizCommentsList.querySelector(`[data-comment-id="${CSS.escape(commentId)}"]${scope} > div > .quiz-comment-tools [data-comment-reaction]`);
      if (control) syncReactionControl(control, record.reactions);
    } else if (!commentId) syncQuizReactions(id, record);
    if (activeReaction?.record === record) syncReactionPalette(record.reactions);
  } catch (error) {
    if (commentId && activeComments?.id === id) showQuizCommentStatus(error.message, true);
    else toast(error.message, true);
  } finally {
    record.savingReaction = false;
  }
});

function showQuizCommentStatus(message, error = false) {
  quizCommentsStatus.textContent = message;
  quizCommentsStatus.dataset.error = String(error);
}

function renderReplyThread(thread, id, replies) {
  const canWrite = Boolean(state.workspace.account);
  const disabled = thread.busy ? 'disabled' : '';
  return `<div class="quiz-reply-thread">
    ${replies.comments.length ? `<ul class="quiz-comment-replies" aria-label="Các câu trả lời">${replies.comments.map(comment =>
      renderQuizComment(thread, comment, id)).join('')}</ul>` : replies.loaded ? '<p class="caption">Chưa có trả lời.</p>' : ''}
    ${replies.before || !replies.loaded && !thread.busy ? `<button class="quiz-comment-more caption" type="button" data-more-replies="${escape(id)}" ${disabled}>${replies.loaded ? 'Xem thêm trả lời' : 'Thử tải lại'}</button>` : ''}
    ${canWrite ? `<form class="chat-compose" data-reply-form="${escape(id)}">
      <textarea name="body" rows="2" maxlength="1000" required aria-label="Nội dung trả lời" placeholder="Viết câu trả lời…" ${thread.busy ? 'readonly' : ''}>${escape(replies.draft)}</textarea>
      <button class="button" type="submit" ${thread.busy || !replies.loaded ? 'disabled' : ''}>Gửi trả lời</button></form>` : ''}</div>`;
}

function renderQuizComment(thread, comment, parent) {
  const { id, author, body, created, mine, reactions } = comment;
  const canWrite = Boolean(state.workspace.account);
  const disabled = thread.busy ? 'disabled' : '';
  const replies = !parent && thread.replies.get(id);
  return `<li class="quiz-comment" data-comment-id="${escape(id)}"${parent ? ` data-parent="${escape(parent)}"` : ''}>
    <span class="quiz-comment-avatar">${avatarMarkup(author)}</span>
    <div>
      <div class="quiz-comment-bubble"><a href="${profilePath(author.username)}">${escape(author.display_name)}</a><p>${escape(body)}</p></div>
      <div class="quiz-comment-tools caption">${attemptTime(created)}
        ${reactionControl(reactions, `data-comment-reaction ${disabled}`, 'Thích')}
        ${!parent ? `<button type="button" data-open-replies aria-expanded="${Boolean(replies?.open)}" ${disabled}>${replies?.open ? 'Ẩn trả lời' : canWrite ? 'Trả lời' : 'Xem trả lời'}</button>` : ''}
        ${mine ? `<button type="button" data-remove-comment="${escape(id)}" aria-label="Xóa bình luận" ${disabled}>Xóa</button>` : ''}
      </div>
      ${replies?.open ? renderReplyThread(thread, id, replies) : ''}
    </div></li>`;
}

function renderQuizComments(thread) {
  if (quizCommentsList.contains(activeReaction?.trigger)) closeReactionPalette();
  quizCommentsList.innerHTML = thread.comments.map(item => renderQuizComment(thread, item)).join('');
  if (thread.loaded && !thread.comments.length) quizCommentsList.innerHTML = '<li class="caption">Chưa có bình luận.</li>';
  loadAvatars(quizCommentsDialog);
  quizCommentsMore.hidden = thread.loaded ? !thread.before : thread.busy;
  quizCommentsMore.disabled = thread.busy;
  quizCommentsMore.textContent = thread.loaded ? 'Xem thêm bình luận' : 'Thử tải lại';
  quizCommentsForm.elements.body.readOnly = thread.busy;
  quizCommentsForm.querySelector('button').disabled = thread.busy || !thread.loaded;
}

async function updateQuizComments(thread, progress, update) {
  if (!thread || thread.busy) return;
  thread.busy = true;
  renderQuizComments(thread);
  showQuizCommentStatus(progress);
  try {
    const message = await update();
    if (activeComments === thread) showQuizCommentStatus(message || '');
  } catch (error) {
    if (activeComments === thread) showQuizCommentStatus(error.message, true);
  } finally {
    thread.busy = false;
    if (activeComments === thread) renderQuizComments(thread);
  }
}

function loadQuizComments(thread, parent) {
  const target = parent ? thread.replies.get(parent) : thread;
  return updateQuizComments(thread, parent ? 'Đang tải trả lời…' : 'Đang tải bình luận…', async () => {
    const params = new URLSearchParams();
    if (parent) params.set('parent', parent);
    if (target.before) params.set('before', target.before);
    const query = params.toString();
    const page = await api(quizPath(thread.id, 'comments') + (query ? `?${query}` : ''));
    target.comments.push(...page.comments);
    target.before = page.next_before;
    target.loaded = true;
  });
}

function openQuizComments(id, title) {
  if (!id || quizCommentsDialog.open) return;
  activeComments = { id, comments: [], before: null, loaded: false, busy: false, replies: new Map() };
  document.getElementById('quiz-comments-subtitle').textContent = title;
  quizCommentsForm.reset();
  quizCommentsForm.hidden = !state.workspace.account;
  document.getElementById('quiz-comment-avatar').innerHTML = state.workspace.account ? avatarMarkup(state.workspace.account) : '';
  quizCommentsDialog.querySelector('[data-comment-login]').hidden = Boolean(state.workspace.account);
  quizCommentsDialog.showModal();
  quizCommentsList.scrollTop = 0;
  void loadQuizComments(activeComments);
}

quizCommentsDialog.addEventListener('close', () => {
  if (!quizCommentsDialog.open) {
    if (quizCommentsDialog.contains(activeReaction?.trigger)) closeReactionPalette();
    activeComments = null;
  }
});

quizCommentsDialog.addEventListener('click', event => {
  const thread = activeComments;
  if (!thread) return;
  const link = event.target.closest('a');
  if (link?.matches('[data-comment-login]')) state.authReturn = `#lam-bai/${encodeURIComponent(thread.id)}/binh-luan`;
  if (link) quizCommentsDialog.close();
  if (event.target.closest('[data-comments-more]')) void loadQuizComments(thread);
  const more = event.target.closest('[data-more-replies]')?.dataset.moreReplies;
  if (more) void loadQuizComments(thread, more);
  const comment = event.target.closest('[data-comment-id]');
  if (!comment || thread.busy) return;
  const { commentId: id, parent } = comment.dataset;
  const target = parent ? thread.replies.get(parent) : thread;
  if (event.target.closest('[data-open-replies]')) {
    const replies = thread.replies.get(id) || { comments: [], before: null, loaded: false, open: false, draft: '' };
    replies.open = !replies.open;
    thread.replies.set(id, replies);
    if (replies.open && !replies.loaded) void loadQuizComments(thread, id);
    else renderQuizComments(thread);
  }
  if (event.target.closest('[data-remove-comment]')) void updateQuizComments(thread, 'Đang xóa bình luận…', async () => {
    await post(quizPath(thread.id, 'comments/remove'), { id, parent });
    target.comments = target.comments.filter(item => item.id !== id);
    if (!parent) thread.replies.delete(id);
    return 'Đã xóa bình luận.';
  });
});

quizCommentsList.addEventListener('input', event => {
  const parent = event.target.form?.dataset.replyForm;
  const replies = activeComments?.replies.get(parent);
  if (replies) replies.draft = event.target.value;
});

quizCommentsList.addEventListener('submit', event => {
  event.preventDefault();
  const thread = activeComments;
  const parent = event.target.dataset.replyForm;
  const body = event.target.elements.body.value.trim();
  if (!thread || !parent || !body) return;
  void updateQuizComments(thread, 'Đang gửi trả lời…', async () => {
    const replies = thread.replies.get(parent);
    const { comment } = await post(quizPath(thread.id, 'comments'), { body, parent });
    replies.comments.unshift(comment);
    replies.draft = '';
    return 'Đã gửi trả lời.';
  });
});

quizCommentsForm.addEventListener('submit', event => {
  event.preventDefault();
  const thread = activeComments;
  const field = quizCommentsForm.elements.body;
  const body = field.value.trim();
  if (!body) { showQuizCommentStatus('Nhập nội dung bình luận.', true); return; }
  void updateQuizComments(thread, 'Đang gửi bình luận…', async () => {
    const { comment } = await post(quizPath(thread.id, 'comments'), { body });
    thread.comments.unshift(comment);
    if (activeComments === thread) {
      field.value = '';
      quizCommentsList.scrollTop = 0;
    }
    return 'Đã gửi bình luận.';
  });
});

function openDeleteQuiz(quizId, questionId = '') {
  const quiz = questionId ? state.quiz : state.workspace.personal.find(item => item.id === quizId);
  if (!quiz) return;
  const question = questionId && quiz.questions.find(item => String(item.id) === questionId);
  if (questionId && !question) return;
  deleteQuizForm.dataset.quizId = quizId;
  deleteQuizForm.dataset.questionId = questionId;
  const label = question ? 'Xóa câu hỏi' : 'Xóa đề';
  document.getElementById('delete-quiz-title').textContent = deleteQuizSubmit.textContent = label;
  document.getElementById('delete-quiz-name').textContent = question
    ? `${quiz.thpt ? `${parts[question.kind].shortTitle} · ` : ''}Câu ${question.number}` : quiz.title;
  document.getElementById('delete-quiz-description').textContent = question
    ? 'Câu hỏi và đáp án đi kèm sẽ bị xóa khỏi đề hiện tại.'
    : 'Đề sẽ bị gỡ khỏi các danh sách và liên kết chia sẻ sẽ hết hiệu lực.';
  deleteQuizStatus.textContent = '';
  deleteQuizDialog.showModal();
}

deleteQuizCancel.addEventListener('click', () => deleteQuizDialog.close());
deleteQuizDialog.addEventListener('cancel', event => {
  if (deleteQuizSubmit.disabled) event.preventDefault();
});
deleteQuizForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (deleteQuizSubmit.disabled) return;
  const { quizId, questionId } = deleteQuizForm.dataset;
  const initial = transition;
  deleteQuizSubmit.disabled = deleteQuizCancel.disabled = true;
  deleteQuizStatus.textContent = questionId ? 'Đang xóa câu hỏi…' : 'Đang xóa đề…';
  deleteQuizStatus.dataset.error = 'false';
  try {
    await post(quizPath(quizId, questionId ? 'remove-question' : 'delete'), questionId ? { question_id: Number(questionId) } : {});
    if (initial === transition) {
      let focus;
      if (questionId) {
        const id = Number(questionId);
        const index = state.quiz.questions.findIndex(question => question.id === id);
        const questions = state.quiz.questions.filter(question => question.id !== id);
        state.quiz = { ...state.quiz, questions };
        answerTableDraft.delete(id);
        const next = questions[Math.min(index, questions.length - 1)];
        focus = next ? `#q-${next.id}` : '.editor-title';
      } else {
        for (const list of ['personal', 'saved', 'community']) {
          state.workspace[list] = state.workspace[list].filter(quiz => quiz.id !== quizId);
        }
        focus = '.personal-tabs [aria-current="page"]';
      }
      deleteQuizDialog.close();
      render();
      app.querySelector(focus)?.focus({ preventScroll: true });
    }
    toast(questionId ? 'Đã xóa câu hỏi.' : 'Đã xóa đề.');
  } catch (error) {
    if (initial === transition && deleteQuizDialog.open) {
      deleteQuizStatus.textContent = error.message;
      deleteQuizStatus.dataset.error = 'true';
    } else toast(error.message, true);
  } finally {
    deleteQuizSubmit.disabled = deleteQuizCancel.disabled = false;
  }
});

function saveQuizButton(quiz, icon = '') {
  const saved = state.workspace.saved?.some(item => item.id === quiz.id) || false;
  return button(saved ? 'Bỏ lưu' : 'Lưu đề', 'save-quiz', icon ? 'secondary' : 'quiet',
    `data-quiz-id="${escape(quiz.id)}" aria-pressed="${saved}"`, icon);
}

function quizClassificationLabels(quiz) {
  const labels = classificationFields.filter(field => quiz[field.key]).map(field => {
    const value = quiz[field.key];
    const prefix = field.key === 'grade_level' && /^lớp\s/i.test(value) ? '' : `<span>${field.label}</span> `;
    return `<li class="chip">${prefix}${escape(value)}</li>`;
  });
  return labels.length ? `<ul class="quiz-classification-labels" aria-label="Phân loại đề">${labels.join('')}</ul>` : '';
}

function quizAuthor(quiz) {
  if (quiz.author) {
    const { username, display_name: displayName } = quiz.author;
    return `<p class="caption quiz-author">Tác giả · <a href="${profilePath(username)}">${escape(displayName)}</a></p>`;
  }
  return quiz.published && quiz.author === null ? '<p class="caption quiz-author">Đề cũ chưa gắn tác giả</p>' : '';
}

function shareQuizButton(quiz, icon = '') {
  return button('Chia sẻ đề', 'share-quiz', 'secondary',
    `data-quiz-id="${escape(quiz.id)}" data-quiz-title="${escape(quiz.title)}" aria-haspopup="dialog"`, icon);
}

function showShareDialog(draft) {
  const { url } = draft;
  const publicLink = url.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  shareDialog.innerHTML = `<div class="share-heading"><div><h2 id="share-dialog-title">Chia sẻ đề</h2>
    <p class="caption">${escape(draft.title)}</p></div>
    <button type="button" class="button quiet share-close" data-share-close aria-label="Đóng">×</button></div>
    <section class="share-link-panel" aria-labelledby="share-link-title">
      <h3 id="share-link-title">Gửi liên kết đề</h3>
      <input type="url" aria-label="Liên kết truy cập bộ đề" value="${escape(url.href)}" readonly data-share-link>
      <button class="button" type="button" data-share-copy>Sao chép link</button>
      ${publicLink ? '' : '<p class="caption">Link này dùng trong mạng hiện tại. Mở Mindclock bằng địa chỉ công khai để gửi cho người ngoài mạng.</p>'}
      <p class="caption" role="status" data-share-link-status></p>
    </section>`;
}

function openShareDialog(quizId, title) {
  const url = new URL(`/de/${encodeURIComponent(quizId)}`, state.workspace.public_url || location.origin);
  shareDraft = { title, url };
  showShareDialog(shareDraft);
  shareDialog.showModal();
}

shareDialog.addEventListener('close', () => {
  if (!shareDialog.open) shareDraft = null;
});

shareDialog.addEventListener('click', async event => {
  if (event.target.closest('[data-share-close]')) shareDialog.close();
  const draft = shareDraft;
  if (!draft || !event.target.closest('[data-share-copy]')) return;
  let copied = false;
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(draft.url.href);
      copied = true;
    }
  } catch {
    // The selected field below lets the user copy when clipboard access is unavailable.
  }
  if (shareDraft !== draft || !shareDialog.open) return;
  const link = shareDialog.querySelector('[data-share-link]');
  const status = shareDialog.querySelector('[data-share-link-status]');
  if (!copied) {
    link.focus();
    link.select();
  }
  status.textContent = copied ? 'Đã sao chép link đề.' : 'Hãy sao chép link đã chọn.';
});

function personal() {
  const { personal: quizzes, attempts, account, saved = [] } = state.workspace;
  const title = selectionTitle('Đề của tôi', '');
  const sections = [
    { path: '', label: 'Đề đã tạo' },
    { path: 'da-luu', label: `Đề đã lưu (${saved.length})` },
    { path: 'ket-qua', label: 'Kết quả luyện tập' },
  ];
  const current = sections.find(section => section.path === state.personalSection) || sections[0];
  const nav = `<nav class="button-row personal-tabs" aria-label="Các mục trong Đề của tôi">${sections.map(section =>
    `<a class="button ${section === current ? '' : 'secondary'}" href="#de-cua-toi${section.path ? `/${section.path}` : ''}"
      ${section === current ? 'aria-current="page"' : ''}>${section.label}</a>`).join('')}
    ${firebaseDemo ? '<a class="button secondary" href="#lich-hoc">Lịch học</a>' : ''}</nav>`;
  if (current.path === 'da-luu') {
    return `${title}${nav}${saved.length ? `<div class="toolbar"><a class="button" href="#luyen-nhanh">Luyện nhanh 5–10 câu</a></div>
      <div class="list">${saved.map(quiz => quizRow(quiz, Boolean(quiz.mine))).join('')}</div>` :
      '<div class="empty"><p>Bấm Lưu đề để thêm đề vào danh sách này.</p><a class="button secondary" href="#cong-dong">Xem đề Cộng đồng</a></div>'}`;
  }
  if (current.path === 'ket-qua') {
    return `${title}${nav}<section aria-labelledby="practice-history-title">
      <div class="toolbar"><h2 id="practice-history-title" tabindex="-1">Kết quả luyện tập</h2>${firebaseDemo ? '<a class="button" href="#vuon-on-tap">📚 Vườn ôn tập</a>' : ''}</div>
      ${attempts.length ? `<div class="list">${attempts.map(result => `<article class="card list-card attempt-card"><div class="list-copy"><h3>${escape(result.title)}</h3>
        <p class="caption">${attemptTime(result.created)}${practiceModeLabels[result.mode] ? ` · ${practiceModeLabels[result.mode]}` : ''}${result.review_available ? '' : ' · Chỉ lưu điểm tổng'}</p></div>
        <strong class="attempt-score">${pointsLabel(result.score, result.max_score)}</strong>
        ${result.review_available ? `<a class="button secondary" href="#xem-lai/${encodeURIComponent(result.id)}">Xem lại bài làm</a>` : ''}</article>`).join('')}</div>` : '<div class="empty">Điểm sẽ xuất hiện ở đây sau khi bạn nộp bài.</div>'}
    </section>`;
  }
  return `${title}${nav}
    <div class="toolbar"><h2>Đề đã tạo</h2><div class="button-row">${account ? `<a class="button secondary" href="${myProfilePath()}">Trang cá nhân của tôi</a>` : ''}<a class="button" href="#tao-de">＋ Tạo đề mới</a></div></div>
    ${quizzes.length ? `<div class="list">${quizzes.map(quiz => quizRow(quiz, true, true)).join('')}</div>` : '<div class="empty">Bạn chưa tạo đề nào.</div>'}`;
}

function petCharacterMarkup() {
  return `<svg class="pet-character" viewBox="0 0 180 200" role="img" aria-label="Bạn học sinh dễ thương" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="90" cy="187" rx="60" ry="9" fill="#809d9a" opacity=".16"/>
      <path d="M47 181c1-34 13-53 43-53s42 19 43 53" fill="#7ba7f4" stroke="#385482" stroke-width="4" stroke-linejoin="round"/>
      <path d="M69 131l21 23 21-23" fill="#fff9ec" stroke="#385482" stroke-width="3" stroke-linejoin="round"/>
      <path d="M79 148l11 9 11-9-4 17H83z" fill="#ff9b88"/>
      <rect x="42" y="46" width="96" height="97" rx="44" fill="#ffe1c0" stroke="#553e43" stroke-width="4"/>
      <path d="M43 91c-5-36 12-59 46-59 31 0 51 19 49 55-13-4-24-12-31-25-15 17-38 26-64 29z" fill="#5a4047" stroke="#553e43" stroke-width="4" stroke-linejoin="round"/>
      <path d="M61 34c9-14 22-20 36-17 12 2 20 9 24 19" fill="#5a4047" stroke="#553e43" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="68" cy="100" rx="5" ry="7" fill="#342f45"/><ellipse cx="112" cy="100" rx="5" ry="7" fill="#342f45"/>
      <ellipse cx="55" cy="113" rx="9" ry="5" fill="#ff9c9c" opacity=".65"/><ellipse cx="125" cy="113" rx="9" ry="5" fill="#ff9c9c" opacity=".65"/>
      <path d="M80 114q10 10 20 0" fill="none" stroke="#9b5c5f" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M34 158q15-8 27 3v21q-13-9-27-3zM61 161q13-11 27-3v21q-14-6-27 3z" fill="#fff7db" stroke="#d98272" stroke-width="3" stroke-linejoin="round"/>
      <path d="M61 161v20" stroke="#d98272" stroke-width="2"/>
    </svg>`;
}

const petUpgradeDialog = document.createElement('dialog');
petUpgradeDialog.className = 'pet-upgrade-dialog';
petUpgradeDialog.setAttribute('aria-labelledby', 'pet-upgrade-title');
document.body.append(petUpgradeDialog);
let petUpgradeRequest = 0;

function petUpgradeShell(content) {
  petUpgradeDialog.innerHTML = `<div class="pet-upgrade-wrap"><header class="pet-upgrade-header">
    <h1 id="pet-upgrade-title">Nâng cấp bạn học</h1>
    <button type="button" class="button secondary" data-pet-upgrade="close" aria-label="Đóng màn hình nâng cấp">✕</button>
    </header><main class="pet-upgrade-content">${content}</main></div>`;
}

function showPetUpgrade(pet, message = '') {
  const level = Math.floor(pet.fed / 5) + 1;
  state.petStatus = pet;
  const profileLevel = app.querySelector('[data-profile-pet-level]');
  if (profileLevel) profileLevel.textContent = `Cấp ${level}`;
  petUpgradeShell(`<section class="card pet-home pet-upgrade-card">${petCharacterMarkup()}<h2>Bạn học</h2>
    <p>Cấp <strong>${level}</strong> · ${pet.fed % 5}/5 lần học để lên cấp</p>
    <p>📚 Sách: <strong>${pet.food}</strong></p>
    <button type="button" class="button" data-pet-upgrade="study" ${pet.food ? '' : 'disabled'}>Học</button>
    <p class="caption" role="status">${escape(message || (pet.food ? 'Dùng một quyển sách để học.' : 'Làm đúng câu từng sai để nhận sách.'))}</p>
    <a class="button secondary" href="#vuon-on-tap" data-pet-upgrade="practice">Ôn tập để nhận sách</a></section>`);
}

async function openPetUpgrade() {
  const request = ++petUpgradeRequest;
  petUpgradeShell('<p class="empty" role="status">Đang tải tiến trình…</p>');
  petUpgradeDialog.showModal();
  try {
    const pet = await api('pet-game/status');
    if (petUpgradeDialog.open && request === petUpgradeRequest) showPetUpgrade(pet);
  } catch (error) {
    if (petUpgradeDialog.open && request === petUpgradeRequest) {
      petUpgradeShell(`<div class="empty" role="alert"><p>${escape(error.message)}</p><button type="button" class="button" data-pet-upgrade="retry">Thử lại</button></div>`);
    }
  }
}

petUpgradeDialog.addEventListener('close', () => { petUpgradeRequest++; });
petUpgradeDialog.addEventListener('click', async event => {
  const control = event.target.closest('[data-pet-upgrade]');
  if (!control) return;
  const action = control.dataset.petUpgrade;
  if (action === 'close' || action === 'practice') { petUpgradeDialog.close(); return; }
  if (action === 'retry') { petUpgradeDialog.close(); await openPetUpgrade(); return; }
  if (action === 'study') {
    const request = petUpgradeRequest;
    control.disabled = true;
    try {
      const pet = await post('pet-game/feed');
      if (petUpgradeDialog.open && request === petUpgradeRequest) showPetUpgrade(pet, 'Bạn học đã học xong một quyển sách!');
    } catch (error) {
      if (petUpgradeDialog.open && request === petUpgradeRequest) {
        control.disabled = false;
        petUpgradeDialog.querySelector('[role="status"]').textContent = error.message;
      }
    }
  }
});

function gardenQuestionContext() {
  const scope = state.gardenScope;
  return {
    game: scope?.chapter ? scope.game : state.petGame,
    feedback: scope?.chapter ? scope.feedback : state.petFeedback,
  };
}

function petGamePage() {
  const back = '<div class="toolbar"><a class="button secondary" href="#de-cua-toi/ket-qua">← Kết quả luyện tập</a></div>';
  if (!firebaseDemo) return `${back}<section class="card"><h1>Vườn ôn tập</h1><p>Vườn ôn tập hiện có trên Mindclock trực tuyến.</p><a class="button" href="https://mindclock-study.web.app/#vuon-on-tap">Mở Mindclock</a></section>`;
  if (!state.workspace.account) return `${back}<section class="card"><h1>Vườn ôn tập</h1><p>Đăng nhập để cùng bạn học của mình ôn tập.</p><a class="button" href="#tai-khoan">Đăng nhập</a></section>`;
  const scope = state.gardenScope;
  const { game, feedback } = gardenQuestionContext();
  const question = game?.question;
  const options = question ? (question.kind === 'true_false' ? propositions.map((label, index) => `<fieldset class="tf-row"><legend>Ý ${label}</legend><div>${[['D','Đúng'],['S','Sai']].map(([value, text]) => `<label class="choice"><input required type="radio" name="answer${index}" value="${value}"><span>${text}</span></label>`).join('')}</div></fieldset>`).join('') : question.kind === 'short' ? '<label>Đáp án<input name="answer" type="text" maxlength="26" required placeholder="Nhập đáp án bằng số"></label>' : `<fieldset class="choices"><legend>Chọn một đáp án</legend>${letters.map(letter => `<label class="choice"><input required type="radio" name="answer" value="${letter}"><span>${letter}</span></label>`).join('')}</fieldset>`) : '';
  const unverified = question?.answer_status === 'source_unverified';
  const detail = scope.chapter && game ? `<p><strong>${escape(game.skill_label)}</strong> · ${escape(game.exercise_label)} ·
    ${{ basic: 'Cơ bản', intermediate: 'Vận dụng', advanced: 'Vận dụng cao' }[game.difficulty]}</p><p class="caption">${escape(game.reason)}</p>` : '';
  const score = feedback ? `<div class="pet-feedback" role="status"><strong>${feedback.correct ?
    (unverified ? 'Khớp đáp án gốc! 📚' : 'Chính xác! 🎉') : (unverified ? 'Chưa khớp đáp án gốc.' : 'Chưa đúng, mình cùng xem lại nhé.')}</strong>
    <p>${unverified ? 'Đáp án gốc (chưa kiểm chứng)' : 'Đáp án'}: ${escape(answerText(question, feedback.answer))}</p>
    ${feedback.explanation ? `<p>${escape(feedback.explanation)}</p>` : ''}
    ${feedback.correct ? `<p>${feedback.awarded ? 'Bạn nhận được 1 quyển sách.' : 'Phần thưởng của câu này đã được nhận.'}</p>` : ''}</div>
    <button class="button secondary" type="button" data-action="pet-next">Câu tiếp theo</button>` : '';
  const empty = scope.chapter ? `<p role="status">${escape(scope.message || (scope.loading ? 'Đang tìm câu phù hợp…' : 'Bắt đầu luyện để lấy câu hỏi trong chương đã chọn.'))}</p>` :
    `<div class="empty"><p>${escape(game?.message || (state.gardenSeen.size ? 'Bạn đã ôn hết các câu sai phù hợp trong lượt này.' : 'Chưa có câu sai phù hợp trong 40 bài gần nhất. Hãy làm một đề rồi quay lại nhé!'))}</p><a class="button secondary" href="#cong-dong">Khám phá đề</a> <button type="button" class="button secondary" data-action="pet-bank">Tìm câu tương tự trong ngân hàng</button></div>`;
  return `${back}${selectionTitle('Vườn ôn tập', 'Ôn lại câu từng làm sai hoặc luyện theo chương để nhận sách.',
    '<a class="button secondary" href="#lich-hoc">Lịch học</a>')}
    ${gardenScopeSection(scope)}
    <section class="card pet-question"><h2 tabindex="-1">Thử thách ôn tập</h2>
      ${question ? `<p class="caption">${scope.chapter ? escape(game.title) : `Câu ${question.number} · ${escape(game.title)}`}</p>${detail}
        ${unverified ? '<p class="caption" role="note">Đáp án gốc chưa được kiểm chứng; kết quả chỉ mang tính tham khảo.</p>' : ''}
        ${questionContent({ quiz: game.quiz }, question)}${score || `<form data-form="pet-answer">${options}<button class="button" type="submit">Kiểm tra đáp án</button></form>`}` : empty}
    </section>${scope.chapter ? '' : gardenRecommendations()}`;
}

function gardenScopeSection(scope) {
  return `<section class="card skill-assessment" aria-labelledby="garden-scope-title">
    <h2 id="garden-scope-title">Luyện theo chương</h2>
    ${scope.catalog ? `${chapterScopeFields(scope, 'garden')}
      <p class="caption">Mindclock chọn câu trong ngân hàng theo kỹ năng và độ khó phù hợp với đánh giá của bạn.</p>
      ${scope.game || scope.loading ? '' : button('Bắt đầu luyện', 'garden-chapter-start', '', !scope.chapter ? 'disabled' : '')}` :
    `<p role="status">Chưa tải được danh mục chương trình.</p>${button('Tải lại danh mục', 'retry-garden-catalog', 'secondary')}`}
  </section>`;
}

async function startGardenChapter() {
  const scope = state.gardenScope;
  if (!scope?.chapter || scope.loading) return;
  const initial = transition;
  Object.assign(scope, { loading: true, game: null, feedback: null, message: '' });
  render();
  try {
    const result = await post('pet-game/bank-start', { chapter_id: scope.chapter });
    if (result.available) scope.game = result;
    else scope.message = result.message;
  } catch (error) { scope.message = error.message; }
  finally {
    scope.loading = false;
    if (initial === transition && state.gardenScope === scope) {
      render();
      app.querySelector('.pet-question h2')?.focus();
    }
  }
}

const gardenSkillStatus = {
  advanced: { label: 'Điểm mạnh', tone: 'strong' },
  standard: { label: 'Nắm được kiến thức', tone: 'steady' },
  foundation: { label: 'Cần củng cố', tone: 'needs-work' },
  developing: { label: 'Đang hình thành', tone: 'developing' },
  conflicting: { label: 'Kết quả chưa nhất quán', tone: 'unknown' },
  insufficient: { label: 'Chưa đủ dữ liệu', tone: 'unknown' },
};

function gardenStatus(skill) {
  return gardenSkillStatus[skill.status === 'stable' ? skill.level : skill.status] || gardenSkillStatus.insufficient;
}

function gardenRadar(skills) {
  const center = 170;
  const radius = 128;
  const axisCount = Math.max(skills.length, 3);
  const point = (index, strength) => {
    const angle = index / axisCount * 2 * Math.PI - Math.PI / 2;
    return [center + Math.cos(angle) * radius * strength, center + Math.sin(angle) * radius * strength].map(value => value.toFixed(2));
  };
  const coordinates = skills.map((skill, index) => skill.position === null ? null : point(index, skill.position));
  const complete = coordinates.length >= 3 && coordinates.every(Boolean);
  return `<svg class="garden-radar" viewBox="0 0 340 340" role="img" aria-label="Biểu đồ mạng nhện theo kỹ năng. Xem kết quả từng kỹ năng ở danh sách kèm theo.">
    ${[.2, .4, .6, .8, 1].map(strength => `<polygon class="garden-radar-grid" points="${Array.from({ length: axisCount }, (_, index) => point(index, strength).join(',')).join(' ')}"></polygon>`).join('')}
    ${skills.map((skill, index) => {
      const [x, y] = point(index, 1);
      const [labelX, labelY] = point(index, 1.15);
      return `<line class="garden-radar-axis ${skill.position === null ? 'is-unrated' : ''}" x1="${center}" y1="${center}" x2="${x}" y2="${y}"></line>
        <text class="garden-radar-index" x="${labelX}" y="${labelY}">${index + 1}</text>`;
    }).join('')}
    ${complete ? `<polygon class="garden-radar-shape" points="${coordinates.map(item => item.join(',')).join(' ')}"></polygon>` :
      coordinates.map((start, index) => {
        const end = coordinates[(index + 1) % coordinates.length];
        return coordinates.length >= 3 && start && end ? `<line class="garden-radar-segment" x1="${start[0]}" y1="${start[1]}" x2="${end[0]}" y2="${end[1]}"></line>` : '';
      }).join('')}
    ${coordinates.map((entry, index) => entry ? `<circle class="garden-radar-point ${gardenStatus(skills[index]).tone}" cx="${entry[0]}" cy="${entry[1]}" r="5.5"></circle>` : '').join('')}
  </svg>`;
}

function skillAssessmentResult() {
  const selected = state.skillAssessment;
  if (!selected.chapter) return '<p class="caption">Chọn lớp, môn và chương để xem đánh giá của bạn.</p>';
  if (selected.loading) return '<p class="caption" role="status">Đang tải đánh giá của chương…</p>';
  if (!selected.result) return `<p class="caption" role="status">Chưa tải được đánh giá của chương.</p>${button('Thử tải lại đánh giá', 'retry-skill-assessment', 'secondary')}`;
  const { chapter, skills } = selected.result;
  const community = '#cong-dong/' + new URLSearchParams({ subject: chapter.subject, grade_level: chapter.grade_level });
  if (!skills.length) return `<h3>${escape(chapter.chapter)}</h3><p>Chưa có kỹ năng được phân loại cho chương này.</p><a class="button secondary" href="${escape(community)}">Tìm đề cùng môn và lớp</a>`;
  const canPlot = skills.some(skill => skill.position !== null);
  return `<h3>${escape(chapter.chapter)}</h3><div class="skill-assessment-plot">
      <figure class="garden-radar-figure">${gardenRadar(skills)}
        <figcaption class="caption">${canPlot ? 'Điểm càng xa tâm, mức kỹ năng ước tính càng cao. Trục nét đứt chưa có kết luận.' : 'Chưa đủ dữ liệu để vẽ mức kỹ năng.'}</figcaption></figure>
      <ul class="garden-skill-list" aria-label="Đánh giá từng kỹ năng">${skills.map((skill, index) => {
        const status = gardenStatus(skill);
        return `<li><span class="garden-skill-index" aria-hidden="true">${index + 1}</span>
          <div><strong>${escape(skill.label)}</strong><p class="caption">${skill.questions} câu · ${skill.quizzes} đề</p></div>
          <span class="garden-skill-status ${status.tone}">${status.label}</span></li>`;
      }).join('')}</ul></div>
    <p class="caption">Mỗi kỹ năng cần ít nhất 8 câu khác nhau từ 2 đề. Đánh giá có xét độ khó và chỉ dùng những câu có dữ liệu chấm đủ tin cậy.</p>
    ${canPlot ? '' : `<a class="button secondary" href="${escape(community)}">Tìm đề cùng môn và lớp</a>`}`;
}

function chapterScopeFields(selected, purpose) {
  const grades = [...new Set(selected.catalog.map(chapter => chapter.grade_level))].sort((a, b) => Number(a) - Number(b));
  const subjects = [...new Set(selected.catalog.filter(chapter => chapter.grade_level === selected.grade).map(chapter => chapter.subject))];
  const chapters = selected.catalog.filter(chapter => chapter.grade_level === selected.grade && chapter.subject === selected.subject);
  return `<div class="skill-assessment-filters">
    <label><span id="${purpose}-grade-label">Lớp</span><select data-${purpose}-scope="grade" aria-labelledby="${purpose}-grade-label">${filterDropdown(new Map(grades.map(grade => [grade, 'Lớp ' + grade])), selected.grade, 'Chọn lớp')}</select></label>
    <label><span id="${purpose}-subject-label">Môn</span><select data-${purpose}-scope="subject" aria-labelledby="${purpose}-subject-label" ${selected.grade ? '' : 'disabled'}>${filterDropdown(new Map(subjects.map(subject => [subject, subject])), selected.subject, 'Chọn môn')}</select></label>
    <label><span id="${purpose}-chapter-label">Chương</span><select data-${purpose}-scope="chapter" aria-labelledby="${purpose}-chapter-label" ${selected.subject ? '' : 'disabled'}>${filterDropdown(new Map(chapters.map(chapter => [chapter.id, chapter.chapter])), selected.chapter, 'Chọn chương')}</select></label>
    </div>`;
}

function skillAssessment() {
  const selected = state.skillAssessment;
  const title = '<h2 id="skill-assessment-title">Đánh giá kỹ năng theo chương</h2>';
  if (!selected?.catalog) return `${title}<p class="caption" role="status">Chưa tải được danh mục chương trình.</p>
    ${button('Tải lại danh mục', 'retry-skill-catalog', 'secondary')}`;
  return `${title}${chapterScopeFields(selected, 'assessment')}
    <div data-skill-assessment-result aria-live="polite" aria-busy="${selected.loading === true}">${skillAssessmentResult()}</div>`;
}

function displaySkillAssessment(focusField) {
  const section = app.querySelector('[data-skill-assessment]');
  if (!section) return;
  section.innerHTML = skillAssessment();
  if (focusField) section.querySelector(`[data-assessment-scope="${focusField}"]`)?.focus({ preventScroll: true });
}

async function readSkillAssessment(selection) {
  const initial = transition;
  let result;
  try { result = await api('garden-assessment/' + encodeURIComponent(selection.chapter)); }
  catch { result = null; }
  if (initial !== transition || state.skillAssessment !== selection) return;
  Object.assign(selection, { loading: false, result });
  const output = app.querySelector('[data-skill-assessment-result]');
  if (output) {
    output.innerHTML = skillAssessmentResult();
    output.setAttribute('aria-busy', 'false');
  }
}

function updateChapterScope(previous, field, value) {
  const selection = { ...previous, [field]: value };
  if (field === 'grade') selection.subject = '';
  if (field === 'grade' || field === 'subject') selection.chapter = '';
  return selection;
}

function selectAssessmentScope(field, value) {
  const selection = updateChapterScope(state.skillAssessment, field, value);
  selection.result = null;
  selection.loading = Boolean(selection.chapter);
  state.skillAssessment = selection;
  displaySkillAssessment(field);
  if (selection.loading) void readSkillAssessment(selection);
}

function gardenRecommendations() {
  const plan = state.practicePlan;
  if (!plan) return `<section class="card garden-recommendations"><h2>Gợi ý theo kiến thức cần ôn</h2><p>Chưa tải được gợi ý. Bạn vẫn có thể làm lại câu sai ở phía trên.</p>${button('Thử tải lại', 'reload-garden-recommendations', 'secondary')}</section>`;
  return `<section class="garden-recommendations" aria-labelledby="garden-recommendation-title">
    <div class="toolbar"><h2 id="garden-recommendation-title">Gợi ý theo kiến thức cần ôn</h2>${plan.ready ? button('Cập nhật gợi ý', 'refresh-practice-plan', 'secondary') : ''}</div>
    <div class="card"><p>${plan.ready ? 'Chọn môn và dạng bài để ôn. Ưu tiên đáp án đã kiểm tra; đáp án gốc chưa kiểm chứng được ghi rõ. Làm đúng sẽ nhận sách cho bạn học.' : 'Ngân hàng câu hỏi đang được phân loại và kiểm tra. Bạn vẫn có thể làm lại câu sai ở phía trên để nhận sách.'}</p>
      ${plan.unclassified ? '<p class="caption">Một số câu sai chưa xác định rõ dạng bài; gợi ý sẽ xuất hiện khi có đủ thông tin.</p>' : ''}</div>
    <div class="list" aria-label="Gợi ý luyện cá nhân">${[...plan.targets].sort((a, b) => Number(b.focused) - Number(a.focused)).map(target => `<article class="card list-card">
      <div class="list-copy"><h3>${escape(target.exercise_label || target.skill_label)}</h3><p>${escape(target.subject)} · Lớp ${escape(target.grade_level)} · ${escape(target.chapter)}</p>
        <p class="caption">${target.focused ? 'Kỹ năng của câu bạn vừa chọn. ' : ''}${target.reason === 'previous_mistake' ? 'Có câu từng làm sai về kỹ năng này.' : 'Ôn thêm theo độ khó và kết quả các bài đã làm.'}${target.source_title ? ` · ${escape(target.source_title)}` : ''}</p></div>
      ${button('Luyện trong vườn', 'pet-bank', 'secondary', `data-target-id="${escape(target.id)}" ${plan.ready ? '' : 'disabled'}`)}</article>`).join('') ||
      '<div class="empty">Sau khi bạn làm bài và có đủ thông tin về từng câu, gợi ý phù hợp sẽ xuất hiện tại đây.</div>'}</div></section>`;
}

function useDeviceAlarm(action, settings) {
  window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'onde-alarm', action, settings }));
}

function updateAlarmStatus(section, message = '') {
  if (!section) return;
  section.querySelector('[data-alarm-status]').textContent = message ||
    (deviceAlarm ? `Báo thức lúc ${deviceAlarm.time} hằng ngày.` : 'Chưa đặt báo thức.');
  section.querySelector('[data-cancel-alarm]').hidden = !deviceAlarm;
}

window.addEventListener('onde-alarm', event => {
  const { action, alarm, message } = event.detail;
  const firstRead = action === 'read' && alarm && !deviceAlarm;
  deviceAlarm = alarm;
  const form = app.querySelector('[data-form="quick-practice"]');
  if (firstRead && state.view === 'luyen-nhanh' && form && !form.matches(':focus-within') && !state.quickPreset) render();
  updateAlarmStatus(app.querySelector('[data-practice-alarm]'), message);
});

function quickAlarmSection(canSchedule) {
  return `<section class="quick-alarm" data-practice-alarm aria-labelledby="quick-alarm-title">
    <h2 id="quick-alarm-title">Báo thức ôn tập</h2>
    ${canSchedule ? `<label>Giờ nhắc mỗi ngày<input type="time" name="alarm_time" value="${escape(deviceAlarm?.time || '19:00')}"></label>` : ''}
    <div class="button-row">${canSchedule ? '<button class="button secondary" type="submit" name="action" value="alarm">Đặt báo thức</button>' : ''}
      ${button('Tắt báo thức', 'cancel-practice-alarm', 'quiet', `data-cancel-alarm ${deviceAlarm ? '' : 'hidden'}`)}</div>
    <p class="caption" role="status" data-alarm-status>${deviceAlarm ? `Báo thức lúc ${escape(deviceAlarm.time)} hằng ngày.` : 'Chưa đặt báo thức.'}</p>
  </section>`;
}

function quickPracticePage() {
  const candidates = (state.workspace.saved || []).filter(quiz => quiz.mcq_ready >= 5);
  const title = selectionTitle('Luyện nhanh', 'Rút ngẫu nhiên 5–10 câu A/B/C/D có đáp án từ một đề đã lưu.');
  const back = '<div class="toolbar"><a class="button secondary" href="#de-cua-toi/da-luu">← Đề đã lưu</a></div>';
  const native = Boolean(window.ReactNativeWebView);
  if (firebaseDemo && !state.workspace.account) {
    return `${back}${title}<div class="empty"><p>Đăng nhập để dùng các đề đã lưu.</p>
      ${button('Đăng nhập', 'auth-for-profile')}${native && deviceAlarm ? quickAlarmSection(false) : ''}</div>`;
  }
  if (!candidates.length) {
    return `${back}${title}<div class="card quick-practice"><p>Hãy lưu một đề có ít nhất 5 câu A/B/C/D đã có đáp án.</p>
      ${native ? quickAlarmSection(false) : ''}</div>`;
  }
  const preset = state.quickPreset || deviceAlarm;
  const quiz = candidates.find(item => item.id === preset?.quizId) || candidates[0];
  const missingPreset = state.quickPreset && quiz.id !== state.quickPreset.quizId;
  const count = Math.min(preset?.count || 5, quiz.mcq_ready);
  return `${back}${title}<form class="card account-form quick-practice" data-form="quick-practice">
    ${missingPreset ? '<p class="caption">Đề trong báo thức hiện không dùng được. Hãy chọn một đề đã lưu khác.</p>' : ''}
    <label>Đề đã lưu<select name="quiz_id" required>${candidates.map(item =>
      `<option value="${escape(item.id)}" data-total="${item.mcq_ready}" ${item.id === quiz.id ? 'selected' : ''}>${escape(item.title)} (${item.mcq_ready} câu A/B/C/D)</option>`).join('')}</select></label>
    <label>Số câu<select name="count">${quickCounts.map(value =>
      `<option value="${value}" ${value === count ? 'selected' : ''} ${value > quiz.mcq_ready ? 'disabled' : ''}>${value} câu</option>`).join('')}</select></label>
    <button class="button" type="submit" name="action" value="start">Làm ngay</button>
    ${native ? quickAlarmSection(true) : ''}
  </form>`;
}

const studyScheduleAppReady = () => window.ondeStudyScheduleVersion === 2 && Boolean(window.ReactNativeWebView);
const warmupPath = id => '#khoi-dong/' + encodeURIComponent(id);

function tomorrowStudyDate() {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
}

function updateStudyReminderStatus() {
  const output = app.querySelector('[data-study-reminder-status]');
  if (!output) return;
  output.textContent = studyScheduleAppReady() ? (studyReminderStatus || 'Báo thức được cài trên thiết bị này.') :
    window.ReactNativeWebView ? 'Chuông báo thức cần bản Mindclock Android mới.' :
      'Mở lịch này trong ứng dụng Mindclock Android để cài chuông báo thức.';
  app.querySelector('[data-study-reminder-enable]').hidden = !studyScheduleAppReady() || !state.studySessions.some(item => item.starts_at > Date.now());
  for (const button of app.querySelectorAll('[data-study-trial]')) button.hidden = !studyScheduleAppReady();
}

async function syncStudyReminders(sessions, requestPermission = false, trialId = '') {
  if (!studyScheduleAppReady()) return;
  const sequence = ++studyReminderSequence;
  const owner = state.workspace?.account?.username;
  try {
    const entries = sessions ?? (owner ? (await api('study-schedule')).sessions : []);
    if (sequence !== studyReminderSequence) return;
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'onde-study-schedule', sequence,
      entries: entries.filter(item => item.starts_at > Date.now() || item.id === trialId), requestPermission, trialId }));
  } catch {
    if (sequence !== studyReminderSequence) return;
    studyReminderStatus = 'Chưa đồng bộ được báo thức. Hãy mở lại lịch khi có mạng.';
    updateStudyReminderStatus();
  }
}

window.addEventListener('onde-study-ready', () => {
  updateStudyReminderStatus();
  if (state.workspace) void syncStudyReminders(state.view === 'lich-hoc' ? state.studySessions : undefined);
});
window.addEventListener('onde-study-schedule', ({ detail }) => {
  if (detail.sequence !== studyReminderSequence) return;
  studyReminderStatus = detail.message;
  updateStudyReminderStatus();
});

function studySchedulePage() {
  const title = selectionTitle('Lịch học', 'Đặt giờ học ngày mai và khởi động buổi học với 3 câu lý thuyết dễ theo môn.');
  if (!firebaseDemo) return `${title}<p class="empty">Lịch học có trên Mindclock trực tuyến.</p>`;
  if (!state.workspace.account) return `${title}<div class="empty"><p>Đăng nhập để lưu lịch học của bạn.</p>${button('Đăng nhập', 'auth-for-profile')}</div>`;
  const tomorrow = tomorrowStudyDate();
  const editing = state.studySessions.find(session => session.id === state.studySessionEdit);
  const subjects = state.workspace.classification_choices.subject;
  const cards = state.studySessions.map(session => {
    const nextDay = session.starts_at >= tomorrow.getTime();
    return `<article class="card study-session"><div><p class="caption">${nextDay ? 'Ngày mai' : 'Hôm nay'} ·
      <time datetime="${new Date(session.starts_at).toISOString()}">${studyTimeFormat.format(session.starts_at)}</time></p>
      <h3>${escape(session.subject)}</h3>${session.completed ? '<p class="caption">Đã làm bài khởi động</p>' : ''}</div>
      <div class="button-row"><a class="button secondary" href="${warmupPath(session.id)}">${session.completed ? 'Xem lại 3 câu' : 'Làm 3 câu'}</a>
      ${button('Thử chuông', 'try-study-alarm', 'quiet', `data-session-id="${escape(session.id)}" data-study-trial hidden`)}
      ${nextDay && !session.completed ? button('Sửa', 'edit-study-session', 'quiet', `data-session-id="${escape(session.id)}"`) : ''}
      ${button('Xóa', 'delete-study-session', 'quiet', `data-session-id="${escape(session.id)}" aria-label="Xóa lịch ${escape(session.subject)} lúc ${studyTimeFormat.format(session.starts_at)}"`)}</div></article>`;
  }).join('');
  return `${title}<div class="study-schedule-layout">
    <form class="card account-form study-schedule-form" data-form="study-schedule">
      <h2>${editing ? 'Sửa lịch học' : 'Thêm lịch ngày mai'}</h2>
      <p class="caption">${studyDateFormat.format(tomorrow)}</p>
      <label><span id="study-schedule-subject">Môn học</span><select name="subject" required aria-labelledby="study-schedule-subject">${filterDropdown(new Map(subjects.map(subject => [subject, subject])), editing?.subject || '', 'Chọn môn')}</select></label>
      <label>Giờ học<input name="time" type="time" required value="${editing ? studyTimeFormat.format(editing.starts_at) : '19:00'}"></label>
      <div class="button-row"><button type="submit" class="button">${editing ? 'Lưu thay đổi' : 'Lưu lịch học'}</button>
        ${editing ? button('Hủy sửa', 'cancel-study-session-edit', 'quiet') : ''}</div>
      <p class="caption" role="status" data-study-reminder-status></p>
      ${button('Bật báo thức', 'enable-study-reminders', 'secondary', 'data-study-reminder-enable hidden')}
    </form>
    <section class="study-session-list" aria-labelledby="study-session-title">
      <h2 id="study-session-title">Các buổi học</h2>
      ${cards || '<p class="empty">Chưa có buổi học nào. Hãy chọn môn và giờ để thêm lịch ngày mai.</p>'}
    </section></div>`;
}

function studyWarmupPage() {
  const back = '<div class="toolbar"><a class="button secondary" href="#lich-hoc">← Lịch học</a></div>';
  if (!state.workspace.account) return `${back}${selectionTitle('Khởi động buổi học', '')}
    <div class="empty"><p>Đăng nhập để mở 3 câu khởi động của lịch học này.</p>${button('Đăng nhập', 'auth-for-profile')}</div>`;
  const warmup = state.studyWarmup;
  if (!warmup) return `${back}${selectionTitle('Khởi động buổi học', '')}<p class="empty">Lịch học này không còn hoặc thuộc tài khoản khác.</p>`;
  const result = warmup.result;
  return `${back}${selectionTitle(`Khởi động · ${warmup.subject}`, result ? '' : '3 câu lý thuyết dễ để bắt đầu buổi học.')}
    ${result ? `<p class="card study-warmup-score" role="status">Bạn trả lời đúng <strong>${result.correct}/3 câu</strong>.</p>` : ''}
    <form class="study-warmup-form" data-form="study-warmup">
      ${warmup.questions.map((question, index) => {
        const review = result?.answers[index];
        const optionText = letter => `${letter}. ${question.content.items[letters.indexOf(letter)]}`;
        return `<fieldset class="card study-warmup-question">
          <legend>Câu ${question.number}</legend><p>${escape(question.content.prompt)}</p>
          ${review ? `<div class="study-warmup-feedback" data-correct="${review.given === review.answer}">
            <p>Bạn chọn <strong>${escape(optionText(review.given))}</strong></p>
            <p>Đáp án <strong>${escape(optionText(review.answer))}</strong></p>
            <p>${escape(review.explanation)}</p></div>` :
            `<div class="study-warmup-choices">${question.content.items.map((item, i) =>
              `<label class="study-warmup-choice"><input required type="radio" name="warmup-${index}" value="${letters[i]}">
                <span><strong>${letters[i]}.</strong> ${escape(item)}</span></label>`).join('')}</div>`}
        </fieldset>`;
      }).join('')}
      <div class="button-row">${result ? `${button('Làm lại', 'retry-study-warmup', 'secondary')}<a class="button" href="#lich-hoc">Về lịch học</a>` :
        '<button type="submit" class="button">Kiểm tra 3 câu</button>'}</div>
    </form>`;
}

async function reloadStudySchedule(initial, requestPermission = false) {
  const { sessions } = await api('study-schedule');
  if (initial === transition) {
    state.studySessions = sessions;
    state.studySessionEdit = '';
    render();
  }
  void syncStudyReminders(sessions, requestPermission);
}

function communityFilterKey(value, field) {
  const key = (value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').trim().replace(/\s+/g, ' ');
  return field === 'grade_level' ? key.replace(/^lop (?=\d)/, '') : key;
}

function communityFilterOptions(quizzes, field) {
  const options = new Map();
  for (const quiz of quizzes) {
    const key = communityFilterKey(quiz[field], field);
    if (key && !options.has(key)) options.set(key, quiz[field]);
  }
  return options;
}

function filterDropdown(options, selected, allLabel) {
  const items = [...options].sort(([, first], [, second]) => first.localeCompare(second, 'vi', { numeric: true }));
  if (selected && !options.has(selected)) items.push([selected, selected]);
  return `<option value="">${allLabel}</option>${items.map(([key, label]) =>
    `<option value="${escape(key)}" ${selected === key ? 'selected' : ''}>${escape(label)}</option>`).join('')}`;
}

function communityPath(filters) {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  return params.size ? `#cong-dong/${params}` : '#cong-dong';
}

function communityBySubject(quizzes, subject) {
  return subject ? quizzes.filter(quiz => communityFilterKey(quiz.subject) === subject) : quizzes;
}

function communityMatches(quizzes, filters) {
  const topic = communityFilterKey(filters.topic);
  return communityBySubject(quizzes, filters.subject).filter(quiz =>
    (!filters.grade_level || communityFilterKey(quiz.grade_level, 'grade_level') === filters.grade_level) &&
    (!topic || communityFilterKey(quiz.topic).includes(topic)));
}

function communityResults(matches) {
  return matches.length ? matches.map(quiz => quizRow(quiz, false)).join('') :
    '<p class="empty">Chưa tìm thấy đề phù hợp với bộ lọc.</p>';
}

function community() {
  const { community: quizzes } = state.workspace;
  const title = selectionTitle('Cộng đồng', 'Làm đề do cộng đồng chia sẻ và xem điểm ngay sau khi nộp.');
  if (!quizzes.length) return `${title}<div class="empty"><h2>Chưa có đề được chia sẻ</h2><p>Đề sẽ xuất hiện ở đây sau khi người tạo đăng.</p><a class="button" href="#tao-de">${firebaseDemo ? 'Tạo đề' : 'Tạo đề từ PDF'}</a></div>`;
  const filters = state.communityFilters;
  const matches = communityMatches(quizzes, filters);
  const hasLabels = quizzes.some(quiz => quiz.subject || quiz.grade_level || quiz.topic);
  return `${title}
    <form class="card community-filter-form" data-form="community-filters" aria-label="Lọc đề cộng đồng">
      <div class="community-filter-fields">
        <label><span>Môn học</span><select name="subject">${filterDropdown(communityFilterOptions(quizzes, 'subject'), filters.subject, 'Tất cả môn học')}</select></label>
        <label><span>Lớp</span><select name="grade_level">${filterDropdown(communityFilterOptions(communityBySubject(quizzes, filters.subject), 'grade_level'), filters.grade_level, 'Tất cả lớp')}</select></label>
        <label><span>Chủ đề</span><input name="topic" type="search" value="${escape(filters.topic)}" maxlength="100"></label>
      </div>
      ${hasLabels ? '' : '<p class="caption">Các đề trên Cộng đồng hiện chưa được phân loại. Lựa chọn sẽ xuất hiện khi người đăng lưu nhãn cho đề.</p>'}
      <div class="community-filter-footer">
        <p class="caption" id="community-filter-count" role="status">${matches.length}/${quizzes.length} đề</p>
        ${button('Xóa bộ lọc', 'clear-community-filters', 'quiet', Object.values(filters).some(Boolean) ? '' : 'disabled')}
      </div>
    </form>
    <div class="list" id="community-filter-results">${communityResults(matches)}</div>`;
}

function updateCommunityFilters(form, refreshGrades = false) {
  const { community: quizzes } = state.workspace;
  const { subject, grade_level: grade, topic } = form.elements;
  if (refreshGrades) {
    const gradeOptions = communityFilterOptions(communityBySubject(quizzes, subject.value), 'grade_level');
    const selected = gradeOptions.has(grade.value) ? grade.value : '';
    grade.innerHTML = filterDropdown(gradeOptions, selected, 'Tất cả lớp');
  }
  const filters = { subject: subject.value, grade_level: grade.value, topic: topic.value.trim() };
  const matches = communityMatches(quizzes, filters);
  state.communityFilters = filters;
  const next = communityPath(filters);
  if (location.hash !== next) history.replaceState(history.state, '', next);
  document.getElementById('community-filter-count').textContent = `${matches.length}/${quizzes.length} đề`;
  const results = document.getElementById('community-filter-results');
  quizReactionObserver.disconnect();
  results.innerHTML = communityResults(matches);
  loadAvatars(results);
  for (const trigger of results.querySelectorAll('[data-quiz-reaction-id]')) quizReactionObserver.observe(trigger);
  form.querySelector('[data-action="clear-community-filters"]').disabled = !Object.values(filters).some(Boolean);
}

function accountPage() {
  const account = state.workspace.account;
  if (account) {
    return `${selectionTitle('Tài khoản', '')}<section class="card account-card"><h2>${escape(account.display_name)}</h2>
      <p class="caption">@${escape(account.username)}</p>
      <div class="button-row account-actions"><a class="button" href="${myProfilePath()}">Mở trang cá nhân</a>
      ${button('Đăng xuất', 'logout', 'secondary')}</div></section>`;
  }
  const registering = state.authMode === 'register';
  return `${selectionTitle(registering ? 'Tạo tài khoản' : 'Đăng nhập', registering && !firebaseDemo ? 'Đăng ký trên trình duyệt này để đưa đề và kết quả đang có vào tài khoản mới.' : '')}
    <section class="card account-card"><form data-form="account" class="account-form">
      ${registering ? '<label><span>Tên hiển thị</span><input name="display_name" maxlength="60" placeholder="Tên người khác sẽ thấy"></label>' : ''}
      <label><span>Tên tài khoản</span><input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="24" ${registering ? 'pattern="[A-Za-z0-9_]+" aria-describedby="username-hint"' : ''}></label>
      ${registering ? '<p class="caption" id="username-hint">3–24 ký tự. Dùng chữ không dấu, số hoặc dấu gạch dưới.</p>' : ''}
      <label><span>Mật khẩu</span><input name="password" type="password" autocomplete="${registering ? 'new-password' : 'current-password'}" required ${registering ? 'minlength="8"' : ''} maxlength="128"></label>
      ${registering ? '<p class="caption">Ít nhất 8 ký tự.</p>' : ''}
      <button class="button" type="submit">${registering ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
    </form><p class="caption account-switch">${registering ? 'Đã có tài khoản? <a href="#tai-khoan">Đăng nhập</a>' : 'Chưa có tài khoản? <a href="#tai-khoan/dang-ky">Đăng ký</a>'}</p></section>`;
}

function peopleSearch() {
  return `${selectionTitle('Tìm hồ sơ', 'Tìm bằng tên hiển thị hoặc @tên_tài_khoản.')}
    <form class="people-search" role="search" data-form="people-search"><input type="search" name="query" aria-label="Tên hoặc tên tài khoản" placeholder="Nhập tên hoặc @tên_tài_khoản" maxlength="100" value="${escape(state.search)}"><button class="button" type="submit">Tìm kiếm</button></form>
    ${state.people.length ? `<div class="list">${state.people.map(person => `<a class="card list-card person-card" href="${profilePath(person.username)}">
      ${avatarMarkup(person)}
      <div class="list-copy"><h3>${escape(person.display_name)}</h3><p class="caption">@${escape(person.username)}</p></div><span aria-hidden="true">›</span></a>`).join('')}</div>` :
      state.search ? '<p class="empty">Không tìm thấy hồ sơ nào.</p>' : ''}`;
}

function followButton(username, label, following, style = 'secondary') {
  return button(label, 'follow-person', style,
    `data-username="${escape(username)}" data-following="${following}"`);
}

function friendControls(username, relationship) {
  if (relationship === 'guest') return button('Đăng nhập để theo dõi', 'auth-for-friend', 'secondary');
  if (relationship === 'none') return followButton(username, 'Theo dõi', true, '');
  if (relationship === 'follower') return followButton(username, 'Theo dõi lại', true, '');
  if (relationship === 'following') return `<span class="chip">Đang theo dõi</span>${followButton(username, 'Bỏ theo dõi', false)}`;
  if (relationship === 'friend') return `<span class="chip">Bạn bè</span>${followButton(username, 'Bỏ theo dõi', false, 'quiet')}`;
  return '';
}

const profileContactSections = [
  { key: 'ban-be', data: 'friends', title: 'Bạn bè', empty: 'Bạn bè là những người đang theo dõi lẫn nhau.' },
  { key: 'dang-theo-doi', data: 'following', title: 'Đang theo dõi', empty: 'Bạn chưa theo dõi ai.' },
  { key: 'nguoi-theo-doi', data: 'followers', title: 'Người theo dõi', empty: 'Bạn chưa có người theo dõi.' },
];

function profileContacts(section) {
  const people = state.friends[section.data];
  return people.length ? `<div class="list">${people.map(person => `<article class="card list-card friend-row">
      <a class="friend-person" href="${profilePath(person.username)}">${avatarMarkup(person)}
      <span><strong>${escape(person.display_name)}</strong><small class="caption">@${escape(person.username)}</small></span></a>
      <div class="button-row">${friendControls(person.username, person.relationship)}</div>
    </article>`).join('')}</div>` : `<p class="empty">${section.empty}</p>`;
}

function myProfile() {
  const { account, personal: quizzes } = state.workspace;
  if (!account) {
    return `${selectionTitle('Trang cá nhân', '')}<div class="empty"><p>Đăng nhập để xem đề đã đăng, bạn bè và danh sách theo dõi.</p>${button('Đăng nhập', 'auth-for-profile')}</div>`;
  }
  const published = quizzes.filter(quiz => quiz.profile_published);
  const sections = [{ key: '', title: 'Đề đã đăng', icon: 'document', total: published.length }, ...profileContactSections.map(section =>
    ({ ...section, icon: section.data, total: state.friends[section.data].length }))];
  const showAssessment = firebaseDemo && state.profileSection === 'danh-gia-ky-nang';
  const active = showAssessment ? null : sections.find(section => section.key === state.profileSection) || sections[0];
  const contactNavigation = `<nav class="profile-contacts-nav" aria-label="Bạn bè và theo dõi">${sections.slice(1).map(section =>
      `<a class="button ${section === active ? '' : 'secondary'}" href="${myProfilePath(section.key)}"
        ${iconLabel(`${section.title} (${section.total})`, section.title)} ${section === active ? 'aria-current="page"' : ''}>
        ${uiIcon(section.icon)}<span class="profile-section-count" aria-hidden="true">${section.total}</span></a>`).join('')}</nav>`;
  return `${profileHeader({ ...account, study_streak: state.profileStreak }, `<button type="button" class="profile-study-character" data-action="open-pet-upgrade" aria-label="Nâng cấp bạn học" aria-haspopup="dialog">${petCharacterMarkup()}<span data-profile-pet-level>${state.petStatus ? `Cấp ${Math.floor(state.petStatus.fed / 5) + 1}` : ''}</span></button>`, true, contactNavigation)}
    <nav class="profile-sections profile-content-nav" aria-label="Nội dung trang cá nhân">
      <a class="button ${active === sections[0] ? '' : 'secondary'}" href="${myProfilePath()}"
        ${iconLabel(`${sections[0].title} (${sections[0].total})`, sections[0].title)} ${active === sections[0] ? 'aria-current="page"' : ''}>
        ${uiIcon(sections[0].icon)}<span class="profile-section-count" aria-hidden="true">${sections[0].total}</span></a>
      ${firebaseDemo ? `<a class="button profile-assessment-tab ${showAssessment ? '' : 'secondary'}"
        href="${myProfilePath('danh-gia-ky-nang')}" ${showAssessment ? 'aria-current="page"' : ''}>Đánh giá kỹ năng</a>` : ''}</nav>
    ${showAssessment ? `<section class="card skill-assessment" data-skill-assessment aria-labelledby="skill-assessment-title">${skillAssessment()}</section>`
      : `<section aria-labelledby="profile-section-title">
        <h2 id="profile-section-title">${active.title}</h2>
        ${active.data ? profileContacts(active) : profileQuizzes(published)}
      </section>`}`;
}

function avatarMarkup(person) {
  return `<span class="avatar" aria-hidden="true" data-avatar="${escape(person.username)}">${escape(Array.from(person.display_name)[0].toLocaleUpperCase())}</span>`;
}

async function fetchAvatar(username) {
  const path = avatarPath(username);
  if (firebaseDemo) return api(path);
  const response = await fetch(`/api/${path}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Không tải được ảnh đại diện.');
  return response.blob();
}

function loadAvatars(root) {
  for (const avatar of root.querySelectorAll('[data-avatar]')) {
    const username = avatar.dataset.avatar;
    if (!avatarRequests.has(username)) {
      const request = fetchAvatar(username).then(file => file && URL.createObjectURL(file)).catch(error => {
        if (error.status !== 404 && avatarRequests.get(username) === request) avatarRequests.delete(username);
        return null;
      });
      avatarRequests.set(username, request);
    }
    const request = avatarRequests.get(username);
    request.then(url => {
      if (!url || !avatar.isConnected || avatar.dataset.avatar !== username || avatarRequests.get(username) !== request || avatar.firstElementChild?.src === url) return;
      const image = new Image();
      image.alt = '';
      image.onload = () => {
        if (avatar.dataset.avatar !== username || avatarRequests.get(username) !== request) return;
        avatar.replaceChildren(image);
        const adjust = avatar.closest('.profile-hero')?.querySelector('[data-action="adjust-avatar"]');
        if (adjust) adjust.hidden = false;
      };
      image.src = url;
    });
  }
}

async function openAvatarEditor(load, control) {
  const username = state.workspace.account?.username;
  if (!username || control.disabled || avatarDialog.open) return;
  const initial = transition;
  control.disabled = true;
  try {
    const file = await load();
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) throw new Error('Hãy chọn ảnh tối đa 20 MB.');
    if (file.type === 'image/svg+xml' || /\.svgz?$/i.test(file.name || '')) throw new Error('Hãy chọn ảnh từ thư viện ảnh.');
    const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Không mở được ảnh. Hãy thử chọn ảnh JPG, PNG hoặc WebP.'); });
    if (initial !== transition || avatarDialog.open) {
      bitmap.close();
      return;
    }
    avatarCrop = { username, bitmap, x: .5, y: .5, zoom: 1, saving: false };
    avatarStatus.textContent = '';
    setAvatarSaving(false);
    drawAvatarCrop(avatarPreview, avatarCrop);
    avatarDialog.showModal();
    avatarPreview.focus();
  } catch (error) {
    if (initial === transition) toast(error.message, true);
  } finally {
    control.disabled = false;
  }
}

function avatarCropSize({ bitmap, zoom }) {
  return Math.min(bitmap.width, bitmap.height) / zoom;
}

function drawAvatarCrop(canvas, crop) {
  const { bitmap, x, y } = crop;
  const side = avatarCropSize(crop);
  const context = canvas.getContext('2d', { alpha: false });
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, (bitmap.width - side) * x, (bitmap.height - side) * y, side, side, 0, 0, canvas.width, canvas.height);
}

function zoomAvatarCrop(factor, from, to = from) {
  if (!avatarCrop || avatarCrop.saving) return;
  const bounds = avatarPreview.getBoundingClientRect();
  const oldSide = avatarCropSize(avatarCrop);
  avatarCrop.zoom = Math.min(3, Math.max(1, avatarCrop.zoom * factor));
  const side = avatarCropSize(avatarCrop);
  function anchoredPosition(dimension, position, start, end, edge, size) {
    if (dimension <= side) return .5;
    const origin = (dimension - oldSide) * position + (start - edge) / size * oldSide;
    return Math.max(0, Math.min(1, (origin - (end - edge) / size * side) / (dimension - side)));
  }
  avatarCrop.x = anchoredPosition(avatarCrop.bitmap.width, avatarCrop.x, from.x, to.x, bounds.left, bounds.width);
  avatarCrop.y = anchoredPosition(avatarCrop.bitmap.height, avatarCrop.y, from.y, to.y, bounds.top, bounds.height);
  drawAvatarCrop(avatarPreview, avatarCrop);
}

function moveAvatarCrop(dx, dy) {
  if (!avatarCrop || avatarCrop.saving) return;
  const side = avatarCropSize(avatarCrop);
  const factor = side / avatarPreview.getBoundingClientRect().width;
  const move = (position, delta, available) => available > 0 ? Math.max(0, Math.min(1, position - delta * factor / available)) : position;
  avatarCrop.x = move(avatarCrop.x, dx, avatarCrop.bitmap.width - side);
  avatarCrop.y = move(avatarCrop.y, dy, avatarCrop.bitmap.height - side);
  drawAvatarCrop(avatarPreview, avatarCrop);
}

function setAvatarSaving(saving) {
  avatarCrop.saving = saving;
  avatarSave.disabled = avatarCancel.disabled = avatarReset.disabled = saving;
}

avatarReset.addEventListener('click', () => {
  Object.assign(avatarCrop, { x: .5, y: .5, zoom: 1 });
  drawAvatarCrop(avatarPreview, avatarCrop);
});
function avatarGesture() {
  const [first, second] = avatarPointers.values();
  if (!second) return { ...first, span: 0 };
  return {
    x: (first.x + second.x) / 2, y: (first.y + second.y) / 2,
    span: Math.hypot(first.x - second.x, first.y - second.y),
  };
}
avatarPreview.addEventListener('pointerdown', event => {
  if (!avatarCrop || avatarCrop.saving || avatarPointers.size === 2 || event.button !== 0) return;
  avatarPreview.setPointerCapture(event.pointerId);
  avatarPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  avatarPreview.dataset.dragging = '';
});
avatarPreview.addEventListener('pointermove', event => {
  if (!avatarPointers.has(event.pointerId)) return;
  const from = avatarGesture();
  avatarPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  const to = avatarGesture();
  if (avatarPointers.size === 2) {
    if (from.span > 0 && to.span > 0) zoomAvatarCrop(to.span / from.span, from, to);
  } else moveAvatarCrop(to.x - from.x, to.y - from.y);
});
avatarPreview.addEventListener('lostpointercapture', event => {
  avatarPointers.delete(event.pointerId);
  if (!avatarPointers.size) delete avatarPreview.dataset.dragging;
});
avatarPreview.addEventListener('wheel', event => {
  if (!avatarCrop || avatarCrop.saving) return;
  event.preventDefault();
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 160 : 1);
  zoomAvatarCrop(Math.exp(-delta / 360), { x: event.clientX, y: event.clientY });
}, { passive: false });
avatarPreview.addEventListener('keydown', event => {
  if (['+', '=', '-', '−'].includes(event.key)) {
    event.preventDefault();
    const bounds = avatarPreview.getBoundingClientRect();
    zoomAvatarCrop(event.key === '+' || event.key === '=' ? 1.15 : 1 / 1.15,
      { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 });
    return;
  }
  const movement = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
  if (!movement) return;
  event.preventDefault();
  moveAvatarCrop(...movement);
});
avatarCancel.addEventListener('click', closeAvatarEditor);
avatarDialog.addEventListener('cancel', event => {
  event.preventDefault();
  if (!avatarCrop?.saving) closeAvatarEditor();
});

function closeAvatarEditor() {
  avatarCrop?.bitmap.close();
  avatarCrop = null;
  avatarPointers.clear();
  delete avatarPreview.dataset.dragging;
  avatarDialog.close();
}

avatarForm.addEventListener('submit', async event => {
  event.preventDefault();
  const crop = avatarCrop;
  if (!crop || crop.saving) return;
  const { username } = crop;
  setAvatarSaving(true);
  avatarStatus.textContent = 'Đang lưu ảnh…';
  avatarStatus.dataset.error = 'false';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    drawAvatarCrop(canvas, crop);
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .82));
    if (!jpeg) throw new Error('Chưa xử lý được ảnh đại diện. Hãy thử ảnh khác.');
    await api(avatarPath(username), { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: jpeg });
    const previous = avatarRequests.get(username);
    avatarRequests.set(username, Promise.resolve(URL.createObjectURL(jpeg)));
    previous?.then(url => { if (url) URL.revokeObjectURL(url); });
    loadAvatars(document);
    if (avatarCrop === crop) closeAvatarEditor();
    toast('Đã đổi ảnh đại diện.');
  } catch (error) {
    if (avatarCrop === crop && avatarDialog.open) {
      avatarStatus.dataset.error = 'true';
      avatarStatus.textContent = error.message;
    }
  } finally {
    if (avatarCrop === crop) setAvatarSaving(false);
  }
});

function profileStreakMarkup({ days, activeToday }) {
  const asset = !activeToday ? '/assets/streak/flame-inactive.svg' :
    days >= 100 ? '/assets/streak/flame-100-plus-white.svg' :
    days >= 50 ? '/assets/streak/flame-50-99-purple-white.svg' :
    days >= 30 ? '/assets/streak/flame-30-49-purple.svg' :
    days >= 10 ? '/assets/streak/flame-10-29-gold-purple.svg' : '/assets/streak/flame-01-09-orange.svg';
  const label = `${days} ngày liên tiếp · ${activeToday ? 'Đã nối chuỗi hôm nay' : 'Chưa nối chuỗi hôm nay'}`;
  return `<img src="${asset}" alt="" width="28" height="28"><span aria-hidden="true">${days}</span><span class="sr-only">${label}</span>`;
}

function refreshProfileStreak() {
  clearTimeout(streakDayTimer);
  const badge = app.querySelector('[data-profile-streak]');
  if (!badge) return;
  const streak = state.view === 'ho-so' ? state.person.study_streak : state.profileStreak;
  const status = window.ondeStudyStreakState(streak);
  badge.innerHTML = profileStreakMarkup(status);
  streakDayTimer = setTimeout(refreshProfileStreak, Math.max(100, status.nextDay - Date.now() + 100));
}

function notifyStudyActivity(result) {
  if (result.earned_streak_days) toast(`Đã nối chuỗi hôm nay · ${result.earned_streak_days} ngày.`);
}

function profileHeader(person, controls, editableAvatar = false, contactNavigation = '') {
  const avatar = editableAvatar ? `<details class="profile-avatar-menu">
    <summary aria-label="Tùy chọn ảnh đại diện">${avatarMarkup(person)}</summary>
    <div class="profile-avatar-actions" aria-label="Tùy chọn ảnh đại diện">
      ${button('Đổi ảnh đại diện', 'choose-avatar', 'secondary')}
      ${button('Căn chỉnh ảnh', 'adjust-avatar', 'quiet', 'hidden aria-haspopup="dialog"')}
      <input type="file" data-avatar-input accept="image/*" aria-label="Chọn ảnh đại diện từ thiết bị" hidden>
    </div></details>` : avatarMarkup(person);
  return `<header class="card profile-hero ${contactNavigation ? 'has-profile-contacts' : ''}">${avatar}
      <div class="profile-identity"><div class="profile-name"><h1>${escape(person.display_name)}</h1>
        ${person.study_streak && firebaseDemo ? '<span class="profile-streak" data-profile-streak></span>' : ''}
      </div><p class="caption">@${escape(person.username)}</p></div>
      ${controls ? `<div class="button-row profile-friendship">${controls}</div>` : ''}
      ${contactNavigation}</header>`;
}

document.addEventListener('click', event => {
  const menu = app.querySelector('.profile-avatar-menu[open]');
  if (menu && !menu.contains(event.target)) menu.open = false;
});
document.addEventListener('keydown', event => {
  const menu = app.querySelector('.profile-avatar-menu[open]');
  if (menu && event.key === 'Escape') { menu.open = false; menu.querySelector('summary').focus(); }
});

function profileQuizzes(quizzes, author = state.workspace.account) {
  return quizzes.length ? `<div class="list">${quizzes.map(quiz => quizRow({ ...quiz, author: quiz.author || author }, false)).join('')}</div>` :
    '<p class="empty">Chưa có đề được đăng lên trang cá nhân.</p>';
}

function publicProfile() {
  const { username, quizzes, relationship } = state.person;
  const results = state.search ? `/${encodeURIComponent(state.search)}` : '';
  return `<div class="toolbar"><a class="button secondary" href="#tim-ho-so${results}">← Tìm hồ sơ</a></div>
    ${profileHeader(state.person, friendControls(username, relationship))}
    <div class="toolbar"><h2>Đề trên trang cá nhân</h2></div>
    ${profileQuizzes(quizzes, state.person)}`;
}

function questionContent(quiz, question) {
  if (question.content) {
    const { prompt, items } = question.content;
    return `<div class="question-text"><p>${escape(prompt)}</p>
      ${items.length ? `<ol type="${question.kind === 'mcq' ? 'A' : 'a'}">${items.map(item => `<li>${escape(item)}</li>`).join('')}</ol>` : ''}</div>`;
  }
  const alternative = question.label ? `Câu ${question.number}. ${question.label}` : `Nội dung và lựa chọn của Câu ${question.number}`;
  const src = quiz.attempt_id ? `/api/attempts/${quiz.attempt_id}/image/${question.id}` : `/api/${quizPath(quiz.id, `image/${question.id}`)}`;
  const imageAttributes = firebaseDemo ? `data-firebase-image="${escape(quizPath(quiz.quiz || quiz.id, `image/${question.id}`))}"` : `src="${src}"`;
  return `<button class="question-preview" type="button" data-action="read-question" ${firebaseDemo ? 'disabled' : ''} data-number="${question.number}" aria-haspopup="dialog" aria-label="${escape(`Phóng to ${alternative}`)}">
    <img class="question-image" ${imageAttributes} alt="${escape(alternative)}" loading="lazy">
    <span class="image-disclosure"><span aria-hidden="true">↗</span> Phóng to ảnh</span></button>`;
}

const firebaseImageRequests = new Map();
const firebaseImageObserver = firebaseDemo ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const image = entry.target;
    firebaseImageObserver.unobserve(image);
    const key = image.dataset.firebaseImage;
    if (!firebaseImageRequests.has(key)) {
      firebaseImageRequests.set(key, api(key).then(blob => URL.createObjectURL(blob)).catch(error => {
        firebaseImageRequests.delete(key);
        throw error;
      }));
    }
    firebaseImageRequests.get(key).then(url => {
      if (!image.isConnected) return;
      image.src = url;
      image.closest('button').disabled = false;
    }).catch(() => {
      if (image.isConnected) image.alt = 'Chưa tải được ảnh câu hỏi. Hãy tải lại trang.';
    });
  }
}, { rootMargin: '300px' }) : null;

function releaseFirebaseImages() {
  firebaseImageObserver?.disconnect();
  for (const request of firebaseImageRequests.values()) request.then(url => URL.revokeObjectURL(url)).catch(() => {});
  firebaseImageRequests.clear();
}

function setReaderZoom(next, preserve = true) {
  const { scrollLeft, scrollTop, clientWidth, clientHeight, scrollWidth, scrollHeight } = readerViewport;
  const x = (scrollLeft + clientWidth / 2) / scrollWidth;
  const y = (scrollTop + clientHeight / 2) / scrollHeight;
  imageZoom = Math.min(350, Math.max(100, next));
  readerImage.style.width = `${imageZoom}%`;
  readerZoom.value = `${imageZoom}%`;
  questionReader.querySelector('[data-reader-zoom="out"]').disabled = imageZoom === 100;
  questionReader.querySelector('[data-reader-zoom="in"]').disabled = imageZoom === 350;
  readerViewport.scrollTo(preserve ? x * readerViewport.scrollWidth - clientWidth / 2 : 0,
    preserve ? y * readerViewport.scrollHeight - clientHeight / 2 : 0);
}

function openQuestionReader(control) {
  const question = control.querySelector('img');
  document.getElementById('reader-title').textContent = `Câu ${control.dataset.number}`;
  readerImage.alt = question.alt;
  readerImage.src = question.src;
  questionReader.showModal();
  setReaderZoom(matchMedia('(max-width: 660px)').matches ? 200 : 100, false);
}

questionReader.addEventListener('click', event => {
  if (event.target.closest('[data-reader-close]')) questionReader.close();
  const action = event.target.closest('[data-reader-zoom]')?.dataset.readerZoom;
  if (action === 'in') setReaderZoom(imageZoom + 25);
  if (action === 'out') setReaderZoom(imageZoom - 25);
  if (action === 'fit') setReaderZoom(100, false);
});

questionReader.addEventListener('keydown', event => {
  if (event.key !== '+' && event.key !== '-') return;
  event.preventDefault();
  setReaderZoom(imageZoom + (event.key === '+' ? 25 : -25));
});

readerViewport.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'mouse' || event.button !== 0 || event.target !== readerImage) return;
  imageDrag = { x: event.clientX, y: event.clientY, left: readerViewport.scrollLeft, top: readerViewport.scrollTop };
  readerViewport.setPointerCapture(event.pointerId);
  readerViewport.classList.add('dragging');
});

readerViewport.addEventListener('pointermove', event => {
  if (!imageDrag) return;
  readerViewport.scrollTo(imageDrag.left + imageDrag.x - event.clientX, imageDrag.top + imageDrag.y - event.clientY);
});

readerViewport.addEventListener('lostpointercapture', () => {
  imageDrag = null;
  readerViewport.classList.remove('dragging');
});

function answerText(question, raw) {
  if (question.kind === 'true_false') return [...raw].map((value, index) => `${propositions[index]}) ${value === 'D' ? 'Đúng' : 'Sai'}`).join(' · ');
  return question.kind === 'short' ? raw.replace('.', ',') : raw;
}

function showAnswerKeyStatus(message, error = false) {
  answerKeyStatus.textContent = message;
  answerKeyStatus.dataset.error = String(error);
}

function resetAnswerKeyPreview() {
  answerKeyConfirm.hidden = true;
  answerKeyMatches.replaceChildren();
  updateAnswerKeySelection();
  showAnswerKeyStatus('');
}

function openAnswerKey(quiz, source) {
  const fromImage = source === 'image';
  answerKeySession = { quiz, source, answers: [] };
  answerKeyUpload.reset();
  const file = answerKeyUpload.elements.file;
  file.accept = fromImage ? imageTypes.join(',') : '.pdf,application/pdf';
  file.disabled = false;
  answerKeyPaste.hidden = !fromImage;
  resetImagePaste(answerKeyPaste);
  answerKeyPaste.querySelector('[data-paste-image]').disabled = false;
  document.getElementById('answer-key-title').textContent = fromImage ? 'Tải ảnh đáp án' : 'Tải PDF đáp án';
  document.getElementById('answer-key-file-label').textContent = fromImage ? 'Chọn ảnh bảng đáp án' : 'Chọn PDF có chữ chọn được';
  document.getElementById('answer-key-limit').textContent = fromImage
    ? 'Một ảnh JPG, PNG hoặc WebP tối đa 8 MB. Ảnh cần thấy rõ số câu và đáp án.'
    : 'Tối đa 15 MB và 60 trang.';
  answerKeyUpload.querySelector('button[type="submit"]').disabled = false;
  answerKeySelectAll.disabled = false;
  resetAnswerKeyPreview();
  answerKeyDialog.showModal();
}

function answerKeyIsOpen(session) {
  return answerKeyDialog.open && answerKeySession === session;
}

function updateAnswerKeySelection() {
  const total = answerKeyMatches.querySelectorAll('input').length;
  const selected = answerKeyMatches.querySelectorAll('input:checked').length;
  answerKeySelectAll.checked = total > 0 && selected === total;
  answerKeySelectAll.indeterminate = selected > 0 && selected < total;
  answerKeyConfirm.querySelector('button[type="submit"]').disabled = !selected;
}

answerKeyDialog.querySelector('[data-answer-key-close]').addEventListener('click', () => answerKeyDialog.close());
answerKeyDialog.addEventListener('close', () => {
  if (!answerKeyDialog.open) answerKeySession = null;
});

answerKeyUpload.elements.file.addEventListener('change', resetAnswerKeyPreview);
answerKeyUpload.addEventListener('submit', async event => {
  event.preventDefault();
  const session = answerKeySession;
  const fileInput = answerKeyUpload.elements.file;
  const file = fileInput.files[0];
  const submit = answerKeyUpload.querySelector('button[type="submit"]');
  if (!session || submit.disabled) return;
  resetAnswerKeyPreview();
  const fromImage = session.source === 'image';
  const validImage = file?.size > 0 && file.size <= maxImageBytes;
  if (fromImage ? !validImage : !validPdfUpload(file)) {
    showAnswerKeyStatus(fromImage ? 'Hãy chọn ảnh JPG, PNG hoặc WebP tối đa 8 MB.' : 'Hãy chọn PDF đáp án tối đa 15 MB.', true);
    return;
  }
  fileInput.disabled = submit.disabled = true;
  showAnswerKeyStatus('Đang đọc bảng đáp án…');
  try {
    const upload = fromImage ? await normalizeImageFile(file) : file;
    const result = await api(quizPath(session.quiz.id, fromImage ? 'answer-key-image' : 'answer-key'), {
      method: 'POST', headers: { 'Content-Type': fromImage ? upload.type : 'application/pdf' }, body: upload,
    });
    if (!answerKeyIsOpen(session)) return;
    session.answers = result.answers;
    answerKeyMatches.innerHTML = result.answers.map(item => `<label>
      <input type="checkbox" name="question" value="${item.id}">
      <span>${session.quiz.thpt ? `<small class="caption">${parts[item.kind].shortTitle} · </small>` : ''}Câu ${item.number}: <strong>${escape(answerText(item, item.answer))}</strong>
      <small class="caption"> · ${fromImage ? 'Ảnh tải lên' : `Trang ${item.page}`}</small></span></label>`).join('');
    const ignored = result.ignored ? ` ${result.ignored} mục đã có đáp án hoặc không ghép được.` : '';
    const codeNotice = result.key_code ? ` PDF đáp án ghi mã đề ${result.key_code}, còn đề đang soạn không có mã.` : '';
    showAnswerKeyStatus(`Ghép được ${result.answers.length}/${result.pending} câu còn thiếu.${ignored}${codeNotice} Hãy đối chiếu rồi chọn đáp án để lưu.`);
    answerKeyConfirm.hidden = false;
    updateAnswerKeySelection();
    answerKeySelectAll.focus();
  } catch (error) {
    if (answerKeyIsOpen(session)) showAnswerKeyStatus(error.message, true);
  } finally {
    if (answerKeyIsOpen(session)) fileInput.disabled = submit.disabled = false;
  }
});

answerKeyConfirm.addEventListener('change', event => {
  if (event.target === answerKeySelectAll) {
    for (const choice of answerKeyMatches.querySelectorAll('input')) choice.checked = answerKeySelectAll.checked;
  }
  updateAnswerKeySelection();
});

answerKeyConfirm.addEventListener('submit', async event => {
  event.preventDefault();
  const session = answerKeySession;
  const submit = answerKeyConfirm.querySelector('button[type="submit"]');
  if (!session || submit.disabled) return;
  const selected = new Set(new FormData(answerKeyConfirm).getAll('question'));
  const answers = Object.fromEntries(session.answers.filter(item => selected.has(String(item.id))).map(item => [item.id, item.answer]));
  const controls = answerKeyDialog.querySelectorAll('input, #answer-key-upload button');
  controls.forEach(control => { control.disabled = true; });
  showAnswerKeyStatus('Đang lưu bảng đáp án…');
  const initial = transition;
  try {
    let saved;
    await quizAction(submit, async quiz => {
      ({ saved } = await post(quizPath(quiz.id, 'confirm-key'), { answers, confirmed: true }));
      if (transition === initial) for (const id of selected) answerTableDraft.delete(Number(id));
    });
    if (answerKeyIsOpen(session)) {
      answerKeyDialog.close();
      app.querySelector(`[data-answer-source="${session.source}"]`)?.focus({ preventScroll: true });
      toast(saved ? `Đã lưu ${saved} đáp án.` : 'Các đáp án đã chọn đã được lưu trước đó.');
    }
  } catch (error) {
    if (answerKeyIsOpen(session)) showAnswerKeyStatus(error.message, true);
  } finally {
    if (answerKeyIsOpen(session)) {
      controls.forEach(control => { control.disabled = false; });
      updateAnswerKeySelection();
    }
  }
});

function answerTableSuggestion(question) {
  if (question.answer || !question.suggested_answer) return '';
  return `<div class="answer-table-suggestion">
    <span class="caption">Gợi ý: ${escape(answerText(question, question.suggested_answer))}</span>
    <button class="button secondary" type="button" data-use-suggested-answer aria-label="Dùng gợi ý cho câu ${question.number}">Dùng gợi ý</button>
    ${aiQuality(question.suggestion_quality)}
  </div>`;
}

function answerTableRow(question) {
  const { id, kind, number, answer } = question;
  const value = answerTableDraft.get(id) ?? answer ?? '';
  const label = `Câu ${number}`;
  const select = (name, selected, choices) => `<select aria-label="${name}">
    <option value="" ${answer ? 'disabled' : ''}>—</option>
    ${choices.map(([key, text]) => `<option value="${key}" ${selected === key ? 'selected' : ''}>${text}</option>`).join('')}
  </select>`;
  let fields;
  if (kind === 'true_false') {
    fields = propositions.map((letter, index) => `<label><span>${letter})</span>
      ${select(`${label}, ý ${letter}`, value[index], [['D', 'Đúng'], ['S', 'Sai']])}</label>`).join('');
  } else if (kind === 'short') {
    fields = `<input type="text" aria-label="${label}" value="${escape(value.replace('.', ','))}" maxlength="26" autocomplete="off" placeholder="Ví dụ 4,03">`;
  } else {
    fields = select(label, value, letters.map(letter => [letter, letter]));
  }
  return `<div class="answer-table-row" data-answer-row="${id}">
    <button class="answer-table-question" type="button" aria-label="Xem ${label.toLowerCase()}" data-view-question="${id}">${label}</button>
    <div class="answer-table-values">${fields}</div>
    ${answerTableSuggestion(question)}
  </div>`;
}

function suggestionForEmptyFields(question) {
  if (question.answer || !question.suggested_answer) return null;
  const draft = answerTableDraft.get(question.id);
  if (!draft) return question.kind === 'short' ? answerText(question, question.suggested_answer) : question.suggested_answer;
  if (question.kind !== 'true_false' || !draft.includes('_')) return null;
  return [...draft].map((choice, index) => choice === '_' ? question.suggested_answer[index] : choice).join('');
}

function showAnswerTableStatus(message, error = false) {
  answerTableStatus.textContent = message;
  answerTableStatus.dataset.error = String(error);
}

function updateAnswerTable() {
  const questions = state.quiz.questions;
  const unfinished = questions.filter(question => {
    const value = answerTableDraft.get(question.id) ?? question.answer;
    return !value || value.includes('_');
  });
  const missingSuggestions = unfinished.filter(question => !question.suggested_answer).length;
  answerTableCount.textContent = `${questions.length - unfinished.length}/${questions.length} câu đã điền.` +
    (missingSuggestions ? ` ${missingSuggestions} câu còn thiếu đáp án và chưa có gợi ý.` : '');
  answerTableUseSuggestions.hidden = !questions.some(question => !question.answer && question.suggested_answer);
  answerTableUseSuggestions.disabled = answerTableFields.disabled || !questions.some(suggestionForEmptyFields);
  answerTableSubmit.disabled = answerTableFields.disabled || answerTableDraft.size === 0;
}

function openAnswerTable(questionId) {
  const quiz = state.quiz;
  document.getElementById('answer-table-help').textContent = quiz.published || quiz.profile_published
    ? firebaseDemo ? 'Bài đã nộp giữ điểm và đáp án lúc chấm.'
      : 'Bài đã nộp giữ điểm cũ. Bài thi thử và lượt luyện nhanh đang làm vẫn dùng đáp án lúc bắt đầu.'
    : 'Chọn đáp án cho các câu rồi lưu một lần. Bạn có thể lưu phần đã điền và bổ sung các câu còn thiếu sau.';
  showAnswerTableStatus('');
  answerTableFields.innerHTML = Object.entries(parts).map(([kind, part]) => {
    const questions = quiz.questions.filter(question => question.kind === kind);
    return questions.length ? `<section class="answer-table-part"><h3>${part.title}</h3>${questions.map(answerTableRow).join('')}</section>` : '';
  }).join('');
  updateAnswerTable();
  answerTableDialog.showModal();
  answerTableFields.scrollTop = 0;
  if (questionId) answerTableFields.querySelector(`[data-answer-row="${questionId}"] :is(select, input)`)?.focus();
}

function applyAnswerSuggestion(row, question, value = question.kind === 'short' ?
  answerText(question, question.suggested_answer) : question.suggested_answer) {
  const fields = [...row.querySelectorAll('select, input')];
  if (question.kind === 'true_false') fields.forEach((field, index) => { field.value = value[index]; });
  else fields[0].value = value;
  answerTableDraft.set(question.id, value);
}

function refreshOpenAnswerTableSuggestions() {
  for (const question of state.quiz.questions) {
    const row = answerTableFields.querySelector(`[data-answer-row="${question.id}"]`);
    if (row && !row.querySelector('.answer-table-suggestion')) {
      row.insertAdjacentHTML('beforeend', answerTableSuggestion(question));
    }
  }
  updateAnswerTable();
}

answerTableUseSuggestions.addEventListener('click', () => {
  let filled = 0;
  for (const question of state.quiz.questions) {
    const value = suggestionForEmptyFields(question);
    if (!value) continue;
    const row = answerTableFields.querySelector(`[data-answer-row="${question.id}"]`);
    if (!row) continue;
    applyAnswerSuggestion(row, question, value);
    filled++;
  }
  updateAnswerTable();
  showAnswerTableStatus(`Đã điền chỗ còn trống ở ${filled} câu có gợi ý. Hãy kiểm tra rồi bấm Lưu bảng đáp án.`);
});

answerTableClose.addEventListener('click', () => answerTableDialog.close());
answerTableDialog.addEventListener('cancel', event => {
  if (answerTableFields.disabled) event.preventDefault();
});
answerTableFields.addEventListener('click', event => {
  const useSuggestion = event.target.closest('[data-use-suggested-answer]');
  if (useSuggestion) {
    const row = useSuggestion.closest('[data-answer-row]');
    const question = state.quiz.questions.find(item => item.id === Number(row.dataset.answerRow));
    if (!question.answer && question.suggested_answer) applyAnswerSuggestion(row, question);
    showAnswerTableStatus('');
    updateAnswerTable();
    return;
  }
  const control = event.target.closest('[data-view-question]');
  if (!control) return;
  answerTableDialog.close();
  document.getElementById(`q-${control.dataset.viewQuestion}`)?.focus();
});
answerTableFields.addEventListener('input', event => {
  const row = event.target.closest('[data-answer-row]');
  if (!row) return;
  const question = state.quiz.questions.find(item => item.id === Number(row.dataset.answerRow));
  const fields = [...row.querySelectorAll('select, input')];
  const value = question.kind === 'true_false'
    ? fields.map(field => field.value || '_').join('').replace(/^____$/, '')
    : fields[0].value.trim();
  const previous = question.kind === 'short' ? question.answer?.replace('.', ',') : question.answer;
  if (value === previous || (!value && !question.answer)) answerTableDraft.delete(question.id);
  else answerTableDraft.set(question.id, value);
  showAnswerTableStatus('');
  updateAnswerTable();
});

answerTableForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (answerTableSubmit.disabled) return;
  const answers = {};
  for (const question of state.quiz.questions) {
    const answer = answerTableDraft.get(question.id);
    if (answer === undefined) continue;
    if (!answer) {
      showAnswerTableStatus(`Hãy nhập đáp án mới cho câu ${question.number}.`, true);
      answerTableFields.querySelector(`[data-answer-row="${question.id}"] input`)?.focus();
      return;
    }
    if (question.kind === 'true_false' && answer.includes('_')) {
      showAnswerTableStatus(`Hãy chọn đủ bốn ý Đúng/Sai ở câu ${question.number}.`, true);
      answerTableFields.querySelector(`[data-answer-row="${question.id}"] select:has(option:checked[value=""])`)?.focus();
      return;
    }
    answers[question.id] = { answer, previous_answer: question.answer };
  }
  const initial = transition;
  answerTableFields.disabled = answerTableClose.disabled = true;
  updateAnswerTable();
  showAnswerTableStatus('Đang lưu bảng đáp án…');
  try {
    let saved, regraded = 0, regradePending = false;
    await quizAction(answerTableSubmit, async quiz => {
      ({ saved, regraded = 0, regrade_pending: regradePending = false } = await post(quizPath(quiz.id, 'answer-table'), { answers }));
      if (initial === transition) answerTableDraft.clear();
    });
    if (initial === transition) {
      answerTableDialog.close();
      app.querySelector('.answer-table-trigger')?.focus({ preventScroll: true });
      toast(regradePending ? 'Đã lưu đáp án. Chấm lại chưa hoàn tất; hãy bấm Chấm lại bài đã nộp.' :
        saved ? `Đã lưu ${saved} đáp án.${regraded ? ` Đã chấm lại ${regraded} bài làm.` : ''}` : 'Bảng đáp án đã được lưu.', regradePending);
    }
  } catch (error) {
    if (initial === transition) showAnswerTableStatus(error.message, true);
  } finally {
    answerTableFields.disabled = answerTableClose.disabled = false;
    if (initial === transition) updateAnswerTable();
  }
});

function answerOptions(question, chosen, legend) {
  const inputAttrs = `data-role="play" data-id="${question.id}"`;
  const name = `q${question.id}`;
  if (question.kind === 'short') {
    return `<label class="number-answer"><span>${legend}</span><input type="text" ${inputAttrs} name="${name}" value="${escape(chosen)}" maxlength="26" autocomplete="off" placeholder="Ví dụ 4,03"></label>`;
  }
  if (question.kind === 'true_false') {
    return `<fieldset class="tf-choices"><legend>${legend}</legend>${propositions.map((label, index) => `
      <fieldset class="tf-row"><legend>Ý ${label}</legend><div>${[['D', 'Đúng'], ['S', 'Sai']].map(([value, text]) => `
        <label class="choice"><input type="radio" name="${name}-${index}" value="${value}" ${inputAttrs} data-index="${index}" ${chosen?.[index] === value ? 'checked' : ''}><span>${text}</span></label>`).join('')}</div></fieldset>`).join('')}</fieldset>`;
  }
  return `<fieldset class="choices"><legend>${legend}</legend>${letters.map(letter => `<label class="choice"><input type="radio" name="${name}" value="${letter}" ${inputAttrs} ${chosen === letter ? 'checked' : ''}><span>${letter}</span></label>`).join('')}</fieldset>`;
}

function partNavigation(quiz) {
  if (!quiz.thpt) return '';
  return `<nav class="part-nav" aria-label="Các phần của đề">${Object.entries(parts).filter(([kind]) => quiz.questions.some(q => q.kind === kind)).map(([kind, part]) =>
    button(part.shortTitle, 'jump', 'secondary', `data-part="${kind}"`)).join('')}</nav>`;
}

function questionList(quiz, renderQuestion, showHint = true) {
  if (!quiz.thpt) return quiz.questions.map(renderQuestion).join('');
  return Object.entries(parts).map(([kind, part]) => {
    const questions = quiz.questions.filter(question => question.kind === kind);
    if (!questions.length) return '';
    const points = quiz.part_points_valid ? quiz.part_points?.[kind] : null;
    const hint = `${points ? `${localeNumber.format(points / 100)} điểm tối đa. ` : ''}${part.hint}`;
    return `<section id="part-${kind}" class="part-group" aria-labelledby="heading-${kind}">
      <div class="part-heading"><h2 id="heading-${kind}" tabindex="-1">${part.title}</h2>${showHint ? `<p class="caption">${hint}</p>` : ''}</div>
      <div class="list">${questions.map(renderQuestion).join('')}</div></section>`;
  }).join('');
}

function explanationEditor(question) {
  return `<details class="question-explanation"><summary>${question.explanation ? 'Sửa lời giải' : 'Thêm lời giải'}</summary>
    <form data-form="question-explanation" data-question-id="${question.id}">
      <label class="sr-only" for="explanation-${question.id}">Lời giải câu ${question.number}</label>
      <textarea id="explanation-${question.id}" name="explanation" rows="4" maxlength="2000" placeholder="Viết các bước giải hoặc giải thích đáp án…">${escape(question.explanation)}</textarea>
      <p class="caption" data-explanation-stale ${question.explanation_stale ? '' : 'hidden'}>Đáp án đã thay đổi. Kiểm tra và lưu lại lời giải cho đáp án hiện tại.</p>
      <p class="caption">Học sinh xem lời giải sau khi nộp bài. Để trống rồi lưu để xóa lời giải.</p>
      <div class="form-actions"><button class="button secondary" type="submit">Lưu lời giải</button>
        <span class="caption" data-explanation-status role="status"></span></div>
    </form></details>`;
}

function questionEditor(quiz, question) {
  const { answer, answer_page: answerPage, suggested_answer: suggestedAnswer } = question;
  const title = answer ? (answerPage ? 'Đáp án từ PDF' : 'Đã xác nhận') :
    suggestedAnswer ? 'Chờ xác nhận' : 'Thiếu đáp án';
  const remove = !quiz.published && !quiz.profile_published ? button('Xóa câu hỏi', 'remove-question', 'quiet delete-quiz-action',
    `data-question-id="${question.id}" aria-haspopup="dialog"`) : '';
  return `<article class="card question-card" id="q-${question.id}" tabindex="-1">
    <div class="question-head"><h3>Câu ${question.number}</h3><span class="chip ${answer ? '' : 'pending'}">${title}${answer && question.kind !== 'true_false' ? ` · ${escape(answerText(question, answer))}` : ''}</span>
      ${question.pages.length ? `<span class="caption">Trang ${question.pages.join(', ')}</span>` : ''}</div>
    ${questionContent(quiz, question)}${aiQuality(question.source_quality)}
    ${answer && question.kind === 'true_false' ? `<p class="answer-values">${escape(answerText(question, answer))}</p>` : ''}
    ${answerPage ? `<p class="caption">Đáp án từ bảng ở trang ${answerPage}.</p>` : ''}
    ${suggestedAnswer ? `<p class="caption">${firebaseDemo ? 'Đáp án gợi ý' : 'AI đề xuất'}: ${escape(answerText(question, suggestedAnswer))}. Bạn có thể sửa đáp án trước khi xác nhận.</p>${aiQuality(question.suggestion_quality)}` : ''}
    ${!answer || remove ? `<div class="form-actions">
      ${!answer ? button('Chọn đáp án', 'edit-answer-table', 'secondary', `data-question-id="${question.id}" aria-haspopup="dialog" aria-label="Chọn đáp án câu ${question.number}"`) : ''}
      ${remove}</div>` : ''}
    ${explanationEditor(question)}</article>`;
}

function answerKeyTools(generated) {
  const imageUpload = state.workspace.answer_image_available
    ? button('Tải ảnh đáp án', 'import-answer-key', 'secondary', 'aria-haspopup="dialog" data-answer-source="image"') : '';
  if (generated && !firebaseDemo) return imageUpload;
  return button('Tải PDF đáp án', 'import-answer-key', 'secondary', 'aria-haspopup="dialog" data-answer-source="pdf"') + imageUpload;
}

function answerSuggestionTools(quiz) {
  const pending = quiz.questions.some(question => !question.answer && !question.suggested_answer);
  if (!firebaseDemo || !state.workspace.answer_suggestions_available || quiz.published || quiz.profile_published || !pending) return '';
  const running = answerSuggestionRuns.get(quiz.id);
  return `${button('AI gợi ý đáp án', 'suggest-answers', 'secondary', running ? 'disabled' : '')}
    <p class="caption answer-suggestion-status" role="status">${running || 'AI sẽ xem các câu còn thiếu đáp án. Hãy đối chiếu gợi ý trước khi lưu.'}</p>`;
}

function classificationInput({ key, label, example, limit }, value, saved) {
  if (key === 'topic') {
    return `<input type="text" name="${key}" value="${escape(value)}" maxlength="${limit}" placeholder="Ví dụ ${example}">`;
  }
  const choices = state.workspace.classification_choices?.[key] || [];
  const savedChoice = choices.find(choice => communityFilterKey(choice, key) === communityFilterKey(saved, key));
  const selected = value === saved && savedChoice ? savedChoice : value;
  const legacy = saved && !savedChoice
    ? `<option value="${escape(saved)}" ${value === saved ? 'selected' : ''}>${escape(saved)} (nhãn đã lưu)</option>` : '';
  return `<select name="${key}"><option value="">Chưa chọn ${label.toLowerCase()}</option>${legacy}${choices.map(choice =>
    `<option value="${escape(choice)}" ${selected === choice ? 'selected' : ''}>${escape(key === 'grade_level' ? `Lớp ${choice}` : choice)}</option>`).join('')}</select>`;
}

function classificationForm(quiz) {
  const values = state.classificationDraft || quiz;
  return `<form class="card quiz-classification-form" data-form="classification" aria-labelledby="classification-title">
    <h2 id="classification-title">Phân loại đề</h2>
    <p class="caption">Bạn có thể để trống các mục.</p>
    <div class="quiz-classification-fields">${classificationFields.map(field =>
      `<label><span>${field.label}</span>${classificationInput(field, values[field.key], quiz[field.key])}</label>`).join('')}</div>
    <button class="button secondary" type="submit">Lưu phân loại</button>
  </form>`;
}

function parsePartPoints(values) {
  const points = { mcq: 0, true_false: 0, short: 0 };
  let valid = true;
  for (const [kind, value] of Object.entries(values)) {
    const trimmed = value.trim();
    const amount = /^\d{1,2}(?:[.,]\d{1,2})?$/.test(trimmed) ? Math.round(Number(trimmed.replace(',', '.')) * 100) : 0;
    if (amount < 1 || amount > 1000) valid = false;
    points[kind] = amount;
  }
  const total = Object.values(points).reduce((sum, amount) => sum + amount, 0);
  return { points, total, valid: valid && total === 1000 };
}

function partPointsForm(quiz) {
  const counts = {};
  for (const { kind } of quiz.questions) counts[kind] = (counts[kind] || 0) + 1;
  const kinds = Object.keys(parts).filter(kind => counts[kind]);
  if (!kinds.length) return '';
  if (quiz.published || quiz.profile_published) {
    return `<section class="card quiz-classification-form"><h2>Phân bổ điểm</h2>
      <p class="caption">${quiz.part_points ? kinds.map(kind => `${importKindLabels[kind]} ${localeNumber.format(quiz.part_points[kind] / 100)} điểm`).join(' · ') : 'Đề đang dùng cách chia điểm mặc định.'}</p>
      <p class="caption">Gỡ đề khỏi nơi đã đăng để sửa phân bổ điểm.</p></section>`;
  }
  const values = Object.fromEntries(kinds.map(kind => {
    const saved = quiz.part_points?.[kind];
    return [kind, partPointsDraft?.[kind] ?? (saved ? localeNumber.format(saved / 100) : kinds.length === 1 ? '10' : '')];
  }));
  const { total, valid } = parsePartPoints(values);
  return `<form class="card quiz-classification-form" data-form="part-points" aria-labelledby="part-points-title">
    <h2 id="part-points-title">Phân bổ điểm</h2>
    <p class="caption">Điểm mỗi phần được chia đều cho các câu trong phần đó. Tổng điểm phải bằng 10.</p>
    ${quiz.part_points_valid === false ? '<p class="caption">Các phần trong đề đã thay đổi. Hãy chia lại điểm trước khi làm hoặc đăng đề.</p>' : ''}
    <div class="quiz-classification-fields">${kinds.map(kind => `<label><span>${importKindLabels[kind]} · ${counts[kind]} câu</span>
      <input name="${kind}" inputmode="decimal" maxlength="5" autocomplete="off" value="${escape(values[kind])}"></label>`).join('')}</div>
    <div class="button-row"><button class="button secondary" type="submit" ${valid ? '' : 'disabled'}>Lưu phân bổ điểm</button>
      <output class="caption" data-part-points-total>Tổng ${localeNumber.format(total / 100)} / 10 điểm</output></div>
  </form>`;
}

function manualQuestionForm() {
  return `<form class="card account-form manual-question" data-form="manual-question">
    <h2>Thêm câu hỏi</h2>
    <label>Dạng câu hỏi
      <select name="kind">${Object.entries(importKindLabels).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select>
    </label>
    <label>Nội dung câu hỏi <textarea name="prompt" required rows="3" maxlength="2000"></textarea></label>
    <fieldset data-manual-options aria-label="Lựa chọn hoặc mệnh đề">
      ${letters.map(letter => `<label><span data-manual-label>Lựa chọn ${letter}</span><input name="item" required maxlength="400"></label>`).join('')}
    </fieldset>
    <button class="button" type="submit">Thêm câu</button>
  </form>`;
}

function editor() {
  const quiz = state.quiz;
  const ready = quiz.questions.filter(q => q.answer).length;
  const complete = quiz.questions.length > 0 && ready === quiz.questions.length;
  const playable = complete && quiz.part_points_valid !== false;
  const account = state.workspace.account;
  const communityPublish = quiz.published ? `<p><span class="chip">Đã đăng lên cộng đồng</span></p>
    ${button('Gỡ khỏi Cộng đồng', 'unpublish', 'secondary')}` :
    account ? button('Đăng lên cộng đồng', 'publish', '', playable ? '' : 'disabled') :
      button('Đăng nhập để đăng lên cộng đồng', 'auth-for-profile', 'secondary');
  const hasReport = state.importReport?.imported.some(item => item.id === quiz.id);
  const generated = Boolean(quiz.questions[0]?.content);
  return `<div class="toolbar"><a class="button secondary" href="#de-cua-toi">← Đề của tôi</a><div class="button-row">
    ${hasReport ? button('Xem kết quả nhập PDF', 'view-import-report', 'secondary', 'aria-haspopup="dialog"') : ''}
    ${button('Đổi tên đề', 'toggle-rename', 'quiet')}</div></div>
    <div class="section-head"><h1 class="editor-title" tabindex="-1">${escape(quiz.title)}</h1><p>${escape(quiz.filename)}</p></div>
    <form data-form="rename" id="rename" class="rename-form button-row" hidden><input name="title" aria-label="Tên đề" value="${escape(quiz.title)}" required maxlength="150"><button class="button" type="submit">Lưu tên</button></form>
    ${classificationForm(quiz)}
    ${partPointsForm(quiz)}
    ${partNavigation(quiz)}
    <div class="editor">
      <section class="list" aria-label="Câu hỏi trong đề">${questionList(quiz, question => questionEditor(quiz, question))}
        ${firebaseDemo && !quiz.published && !quiz.profile_published ? manualQuestionForm() : ''}</section>
      <aside class="card sticky"><h2>Đáp án</h2><progress class="progress" value="${ready}" max="${Math.max(1, quiz.questions.length)}" aria-label="Tiến độ xác nhận đáp án"></progress>
        <p class="caption">${ready}/${quiz.questions.length} câu có đáp án.</p>
        ${firebaseDemo ? '<p class="caption">Khi sửa đáp án, các bài đã nộp sẽ được chấm lại tự động.</p>' : ''}
        ${quiz.regrade_pending ? `<p role="status" class="caption">Chấm lại bài cũ chưa hoàn tất.</p>${button('Chấm lại bài đã nộp', 'regrade-submissions', 'secondary')}` : ''}
        ${quiz.published || quiz.profile_published ? '<p class="caption">Gỡ đề khỏi nơi đã đăng để xóa câu hỏi.</p>' : ''}
        ${button(ready ? 'Sửa bảng đáp án' : 'Nhập bảng đáp án', 'edit-answer-table', 'answer-table-trigger',
          `aria-haspopup="dialog" ${quiz.questions.length ? '' : 'disabled'}`)}
        ${answerSuggestionTools(quiz)}
        ${!complete && !quiz.published && !quiz.profile_published && quiz.questions.length ? answerKeyTools(generated) : ''}
        ${communityPublish}
        ${!complete ? '<p class="caption">Hoàn tất đáp án để làm bài hoặc đăng đề.</p>' :
        playable ? playModeButton(quiz, 'Làm bài', 'secondary') : '<p class="caption">Cập nhật phân bổ điểm để làm bài hoặc đăng đề.</p>'}
        ${firebaseDemo ? '' : `<form class="exam-settings" data-form="exam-minutes">
          <label for="exam-minutes">Thời gian thi thử (phút)</label>
          <div class="button-row"><input id="exam-minutes" name="minutes" type="number" min="1" max="180" required value="${quiz.exam_minutes}">
            <button type="submit" class="button secondary">Lưu</button></div>
        </form>`}
        ${quiz.published || quiz.profile_published ? shareQuizButton(quiz) : ''}
        <div class="profile-publishing"><h3>Trang cá nhân</h3>
          ${account ? quiz.profile_published ? `<a class="button secondary" href="${myProfilePath()}">Xem trên trang cá nhân</a>
             ${button('Gỡ khỏi trang cá nhân', 'hide-profile', 'quiet')}` :
             button('Đăng lên trang cá nhân', 'publish-profile', 'secondary', playable ? '' : 'disabled') :
             button('Đăng nhập để đăng đề', 'auth-for-profile', 'secondary')}</div>
      </aside>
    </div>`;
}

function quizBack(quiz) {
  return quiz.author && !quiz.published ? profilePath(quiz.author.username) :
    quiz.published ? communityPath(state.communityFilters) : '#de-cua-toi';
}

function timedPage() {
  if (state.timedExam) return play();
  const quiz = state.quiz;
  return `<div class="toolbar"><a class="button secondary" href="${quizBack(quiz)}">← Quay lại</a></div>
    <section class="card exam-intro">
      ${selectionTitle(quiz.title, `Thi thử · ${quiz.questions.length} câu · ${quiz.exam_minutes} phút`, quizClassificationLabels(quiz) + quizAuthor(quiz))}
      <p>Đồng hồ chạy từ khi bạn bấm bắt đầu. Hết giờ, Mindclock sẽ chấm các câu đã lưu.</p>
      <div class="button-row">${button('Bắt đầu thi', 'start-timed-exam')}
        ${playModeButton(quiz, 'Đổi chế độ', 'secondary')}</div>
    </section>`;
}

function timedExamFromRun(quizId, run) {
  return run.id && !run.result ? {
    id: run.id, quizId, transition, endsAt: performance.now() + run.deadline - run.server_now,
    unsaved: new Map(), pending: Promise.resolve(), submitting: false, completed: false, retryAt: 0,
  } : null;
}

function completeTimedExam(exam, score) {
  exam.completed = true;
  if (state.timedExam !== exam || exam.transition !== transition) return;
  state.timedExam = null;
  if (questionReader.open) questionReader.close();
  showSubmittedResult(state.quiz, score);
}

function saveTimedAnswer(exam, id, value) {
  exam.unsaved.set(id, value);
  exam.pending = exam.pending.then(async () => {
    if (exam.completed || !exam.unsaved.has(id)) return;
    const answer = exam.unsaved.get(id);
    try {
      const run = await post(quizPath(exam.quizId, 'timed'), { action: 'save', id: exam.id, answers: { [id]: answer } },
        { keepalive: true, signal: AbortSignal.timeout(8000) });
      if (exam.unsaved.get(id) === answer) exam.unsaved.delete(id);
      if (run.result) completeTimedExam(exam, run.result);
    } catch {
      if (exam.transition === transition) toast('Chưa lưu được đáp án. Mindclock sẽ thử gửi lại khi nộp bài.', true);
    }
  });
}

function lockTimedControls(locked) {
  for (const control of app.querySelectorAll('[data-action="submit-timed-exam"], [data-role="play"]')) {
    control.disabled = locked;
  }
}

async function submitTimedExam(exam) {
  if (exam.submitting || exam.completed) return;
  exam.submitting = true;
  lockTimedControls(true);
  try {
    await exam.pending;
    if (exam.completed) return;
    const run = await post(quizPath(exam.quizId, 'timed'), {
      action: 'submit', id: exam.id, answers: Object.fromEntries(exam.unsaved),
    }, { signal: AbortSignal.timeout(8000) });
    completeTimedExam(exam, run.result);
  } catch (error) {
    exam.retryAt = performance.now() + 3000;
    if (exam.transition === transition) {
      toast(error.message, true);
      if (error.status === 409) await navigate();
    }
  } finally {
    exam.submitting = false;
    if (state.timedExam === exam && exam.transition === transition && performance.now() < exam.endsAt) lockTimedControls(false);
  }
}

function tickTimedExam() {
  const exam = state.timedExam;
  const timer = document.getElementById('exam-countdown');
  if (!timer || !exam || exam.transition !== transition) return;
  const seconds = Math.max(0, Math.ceil((exam.endsAt - performance.now()) / 1000));
  const label = [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
  if (timer.textContent !== label) timer.textContent = label;
  timer.parentElement.dataset.ending = String(seconds < 60);
  if (!seconds) {
    lockTimedControls(true);
    if (performance.now() >= exam.retryAt) void submitTimedExam(exam);
  }
}

function play() {
  const quiz = state.quiz;
  const timed = state.view === 'thi-thu';
  const quick = state.view === 'bai-luyen';
  const total = quiz.questions.length;
  const answered = Object.keys(state.marked).length;
  const back = state.adaptivePractice ? `#xem-lai/${encodeURIComponent(state.adaptivePractice.attempt_id)}` : quick ? '#luyen-nhanh' : quizBack(quiz);
  const toolbar = `<div class="toolbar play-toolbar"><a class="button secondary" href="${back}">← Quay lại</a></div>`;
  let heading = `<h1 class="sr-only">${escape(quiz.title)}</h1>`;
  if (quick) heading = state.adaptivePractice
    ? selectionTitle('Luyện cùng gia sư', state.adaptivePractice.reason, `<p class="caption">${escape(quiz.title)}</p>`)
    : selectionTitle('Luyện nhanh', `${quiz.title} · ${total} câu A/B/C/D`);
  if (timed) heading = selectionTitle(quiz.title, `${total} câu · ${localeNumber.format(quiz.max_score)} điểm tối đa.`,
    quizClassificationLabels(quiz) + quizAuthor(quiz));
  if (firebaseDemo && !state.workspace.account) {
    return `${toolbar}${heading}<div class="empty"><p>Đăng nhập để làm bài và lưu kết quả.</p>${button('Đăng nhập', 'auth-for-profile')}</div>`;
  }
  const submit = button('Nộp bài', timed ? 'submit-timed-exam' : 'grade', '', timed || answered ? '' : 'disabled');
  return `${toolbar}
    ${heading}
    ${timed ? '<div class="exam-clock"><span>Thời gian còn lại</span><time id="exam-countdown" role="timer" aria-label="Thời gian còn lại"></time></div>' : ''}
    ${timed || quick ? partNavigation(quiz) : ''}
    <div class="editor"><section class="list" aria-label="Bài làm">${questionList(quiz, question => `<article class="card question-card">
      <div class="question-head"><h3>Câu ${question.number}</h3></div>${questionContent(quiz, question)}
      ${answerOptions(question, state.marked[question.id], 'Đáp án của bạn')}</article>`)}
      <div class="mobile-submit">${submit}</div></section>
      <aside class="card sticky play-progress"><h2>Bài làm của bạn</h2><progress class="progress" id="play-progress" value="${answered}" max="${total}" aria-label="Tiến độ làm bài"></progress>
        <p class="caption" id="play-count">Đã nhập đáp án cho ${answered}/${total} câu.</p>${submit}
        <p class="caption">Câu hoặc ý bỏ trống không được tính điểm.</p></aside></div>`;
}

function result() {
  const { score, correct, total, answered, max_score: max, parts: breakdown, attempt_id: attemptId, mode, expired, first_score_warning: firstScoreWarning } = state.score;
  return `<section class="card result"><h1>Kết quả bài làm</h1><p class="muted">${escape(state.quiz.title)}</p>
    ${regradedNotice(state.score)}
    ${practiceModeLabels[mode] ? `<p class="caption">${practiceModeLabels[mode]}${expired ? ' · Hết giờ, bài đã được nộp.' : ''}</p>` : ''}
    <strong class="number">${localeNumber.format(score)} <small>/ ${localeNumber.format(max)}</small></strong>
    ${Object.keys(breakdown || {}).length ? `<ul class="score-parts">${Object.entries(parts).filter(([kind]) => breakdown[kind]).map(([kind, part]) => {
      const details = breakdown[kind];
      return `<li><div><strong>${part.shortTitle}</strong><span>Đúng ${details.correct}/${details.total} ${kind === 'true_false' ? 'ý' : 'câu'}</span></div>
        <strong>${localeNumber.format(details.score)} / ${localeNumber.format(details.max_score)}</strong></li>`;
    }).join('')}</ul>` : `<p>Đúng <strong>${correct}/${total}</strong> câu · Đã trả lời ${answered} câu</p>`}
    ${firstScoreWarning ? '<p class="caption">Bài đã lưu. Bạn có thể chọn cách hiển thị trong mục Hiển thị điểm lần đầu.</p>' : ''}
    <div class="button-row"><a class="button" href="#xem-lai/${encodeURIComponent(attemptId)}">Xem lại bài làm</a>
      ${state.quiz.published && state.workspace.account && mode !== 'quick' ? firstScoresButton(state.quiz, true) : ''}
      ${quizCommentButton(state.quiz)}${quizReactionsButton(state.quiz)}
      ${state.adaptivePractice ? button('Luyện tiếp cùng kỹ năng', 'next-adaptive-practice', 'secondary') :
        mode === 'quick' ? '<a class="button secondary" href="#luyen-nhanh">Luyện lượt mới</a>' : button(mode === 'timed' ? 'Thi lại' : 'Làm lại', 'retry', 'secondary')}
      <a class="button quiet" href="#de-cua-toi/ket-qua">Kết quả luyện tập</a></div></section>`;
}

function reviewBadge(label, tone) {
  return `<span class="chip review-badge ${tone}">${label}</span>`;
}

function trueFalseReview(question) {
  function label(value) {
    return value === 'D' ? 'Đúng' : value === 'S' ? 'Sai' : '—';
  }
  return `<table class="review-table" aria-label="Kết quả từng ý của câu ${question.number}">
    <thead><tr><th scope="col">Ý</th><th scope="col">Bạn chọn</th><th scope="col">Đáp án</th><th scope="col">Kết quả</th></tr></thead>
    <tbody>${propositions.map((item, index) => {
      const given = question.given?.[index];
      const right = question.answer[index];
      const blank = !given || given === '_';
      const badge = blank ? reviewBadge('Bỏ trống', 'blank') : given === right ? reviewBadge('Đúng', 'correct') : reviewBadge('Sai', 'incorrect');
      return `<tr><th scope="row">${item})</th><td>${label(given)}</td><td>${label(right)}</td><td>${badge}</td></tr>`;
    }).join('')}</tbody></table>`;
}

function reviewQuestion(quiz, question) {
  let badge = reviewBadge('Sai', 'incorrect');
  if (!question.given) badge = reviewBadge('Bỏ trống', 'blank');
  else if (question.matched === question.units) badge = reviewBadge('Đúng', 'correct');
  else if (question.matched) badge = reviewBadge(`Đúng ${question.matched}/${question.units} ý`, 'partial');
  return `<article class="card question-card review-question">
    <div class="question-head"><h3>Câu ${question.number}</h3>${badge}
      ${question.max_score !== undefined ? `<span class="caption">${pointsLabel(question.score, question.max_score)} điểm</span>` : ''}</div>
    ${question.answer_status === 'source_unverified' ? '<p class="caption" role="note">Đáp án gốc chưa được kiểm chứng; kết quả chỉ mang tính tham khảo.</p>' : ''}
    ${questionContent(quiz, question)}
    ${question.kind === 'true_false' ? trueFalseReview(question) : `<dl class="review-answers">
      <div><dt>Bạn trả lời</dt><dd>${escape(question.given ?? 'Bỏ trống')}</dd></div>
      <div><dt>${question.answer_status === 'source_unverified' ? 'Đáp án gốc (chưa kiểm chứng)' : 'Đáp án đúng'}</dt><dd>${escape(answerText(question, question.answer))}</dd></div>
    </dl>`}
    ${question.explanation ? `<details class="question-explanation"><summary>Lời giải của tác giả</summary>
      <p class="explanation-text">${escape(question.explanation)}</p></details>` : ''}
    ${firebaseDemo && question.given && question.matched < question.units ? button('Luyện câu tương tự', 'practice-from-mistake', 'secondary', `data-question-id="${question.id}"`) : ''}
  </article>`;
}

function aiQuality(quality) {
  if (!quality) return '';
  const labels = { proposed: 'AI đề xuất, chưa kiểm tra lại', sourced: 'Đã đối chiếu đoạn nguồn', reviewed: 'AI đã kiểm tra lại', agreement: 'Hai lượt đồng ý, chưa kiểm chứng bằng nguồn',
    insufficient: 'Chưa đủ căn cứ kiểm chứng', calculated: 'Đã kiểm tra bằng phép tính', author: 'Lời giải đã lưu' };
  const sources = (Array.isArray(quality.sources) ? quality.sources : []).map(source => {
    const title = escape(source.title);
    const url = typeof source.url === 'string' && source.url.startsWith('https://vi.wikipedia.org/wiki/') ? source.url : '';
    return `<li>${url ? `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${title}</a>` : title}
      ${source.quote ? `<q>${escape(source.quote)}</q>` : ''}</li>`;
  }).join('');
  return `<div class="ai-quality caption"><span>${escape(labels[quality.status])}</span>${sources ? `<ul>${sources}</ul>` : ''}</div>`;
}

function renderStudyChat(thread) {
  const bubble = (message, fromStudent, quality) => `<div class="chat-message ${fromStudent ? 'mine' : ''}">
    <strong class="chat-message-meta">${fromStudent ? 'Bạn' : quality?.status === 'author' ? 'Tác giả' : 'Gia sư AI'}</strong>
    <div class="chat-message-body">${escape(message)}</div>${aiQuality(quality)}</div>`;
  studyChatLog.innerHTML = thread.turns.map(turn => bubble(turn.question, true) + bubble(turn.reply, false, turn.quality)).join('') +
    (thread.pending ? bubble(thread.pending, true) : '');
  if (!thread.turns.length && !thread.pending) {
    studyChatLog.innerHTML = '<p class="caption">Bạn có thể hỏi vì sao đáp án đúng, chỗ mình nhầm hoặc cách giải khác.</p>';
  }
  studyChatLog.scrollTop = studyChatLog.scrollHeight;
  studyChatStatus.textContent = thread.pending ? 'Gia sư đang trả lời…' : thread.error;
  studyChatStatus.dataset.error = String(Boolean(thread.error));
  studyChatForm.querySelector('button').disabled = Boolean(thread.pending || thread.savingFeedback);
  studyPracticeNext.hidden = !firebaseDemo || thread.garden;
  studyPracticeNext.disabled = Boolean(thread.pending || thread.savingFeedback || adaptivePracticeLoading);
  studyChatForm.elements.message.disabled = Boolean(thread.pending);
  if (studyChatForm.elements.help_mode) studyChatForm.elements.help_mode.disabled = Boolean(thread.pending);
  const learner = thread.learner;
  document.getElementById('study-chat-context').textContent = [
    importKindLabels[thread.kind], thread.garden && thread.title,
    learner?.subject, learner?.chapter,
  ].filter(Boolean).join(' · ');
  const feedback = studyChat.querySelector('[data-study-feedback]');
  const latest = thread.turns.at(-1);
  feedback.hidden = !latest?.quality || latest.quality.status === 'author' || Boolean(thread.pending);
  for (const control of feedback.querySelectorAll('button')) {
    control.disabled = Boolean(thread.savingFeedback);
    control.setAttribute('aria-pressed', String(latest?.rating === control.value));
  }
}

studyChat.addEventListener('click', async event => {
  const control = event.target.closest('button[data-ai-rating]');
  const thread = activeStudyThread;
  const turn = thread?.turns.at(-1);
  if (!control || !turn || thread.pending || thread.savingFeedback) return;
  thread.savingFeedback = true;
  studyChatForm.querySelector('button').disabled = true;
  for (const button of control.parentElement.querySelectorAll('button')) button.disabled = true;
  try {
    await post(`attempts/${encodeURIComponent(thread.attemptId)}/study-feedback`, { question_id: thread.questionId, rating: control.value });
    turn.rating = control.value;
    thread.error = '';
    if (activeStudyThread === thread && studyChat.open) studyChatStatus.textContent = 'Đã lưu phản hồi.';
  } catch (error) {
    thread.error = error.message;
    if (activeStudyThread === thread && studyChat.open) studyChatStatus.textContent = error.message;
  } finally {
    thread.savingFeedback = false;
    if (activeStudyThread === thread && studyChat.open) {
      studyChatForm.querySelector('button').disabled = Boolean(thread.pending);
      studyChatStatus.dataset.error = String(Boolean(thread.error));
      for (const button of control.parentElement.querySelectorAll('button')) {
        button.disabled = false;
        button.setAttribute('aria-pressed', String(turn.rating === button.value));
      }
    }
  }
});

function selectStudyQuestion(questionId) {
  let thread = studyThreads.get(questionId);
  if (!thread) {
    thread = { attemptId: state.quiz.attempt_id, questionId, kind: state.quiz.questions.find(item => item.id === questionId)?.kind,
      turns: [], pending: '', draft: '', error: '',
      learner: state.quiz.learner, help_mode: 'explain' };
    studyThreads.set(questionId, thread);
  }
  activeStudyThread = thread;
  studyChatForm.elements.message.value = thread.draft;
  studyChatForm.elements.help_mode.value = thread.help_mode;
  renderStudyChat(thread);
}

async function startAdaptivePractice(control, attemptId, questionId, afterAttempt) {
  if (control.disabled || adaptivePracticeLoading) return;
  adaptivePracticeLoading = true;
  const initial = transition;
  const thread = activeStudyThread;
  control.disabled = true;
  if (thread && studyChat.open) {
    studyChatStatus.textContent = 'Đang tìm câu luyện phù hợp…';
  }
  try {
    const next = await post(`attempts/${encodeURIComponent(attemptId)}/adaptive-practice`, {
      question_id: questionId, ...(afterAttempt ? { after_attempt: afterAttempt } : {}),
      ...(state.adaptivePractice?.catalog ? { bank: true } : {}),
    });
    if (initial !== transition) return;
    if (!next.available) {
      if (studyChat.open) studyChatStatus.textContent = next.message;
      else toast(next.message);
      return;
    }
    if (studyChat.open) studyChat.close();
    location.hash = `#bai-luyen/${encodeURIComponent(next.id)}`;
  } catch (error) {
    if (initial !== transition) return;
    if (studyChat.open) studyChatStatus.textContent = error.message;
    else toast(error.message, true);
  } finally {
    adaptivePracticeLoading = false;
    if (control.isConnected) control.disabled = false;
  }
}

studyPracticeNext.addEventListener('click', () => {
  if (activeStudyThread) void startAdaptivePractice(studyPracticeNext, activeStudyThread.attemptId, activeStudyThread.questionId);
});

function openStudyChat() {
  if (!state.workspace.study_chat_available || studyChat.open) return;
  if (state.view === 'vuon-on-tap') {
    const { game, feedback } = gardenQuestionContext();
    const question = game?.question;
    const attemptId = feedback?.attempt_id || game?.attempt_id;
    if (!question || !feedback || !attemptId) return;
    if (activeStudyThread?.result !== feedback) {
      activeStudyThread = { garden: true, result: feedback, attemptId, questionId: question.id, question,
        kind: question.kind, title: game.title, practiceAnswer: game.run_id ? null : feedback.given,
        turns: [], pending: '', draft: '', error: '', help_mode: 'explain' };
    }
    studyChatQuestion.innerHTML = `<option value="${escape(question.id)}">Câu ${escape(question.number)}${!feedback.correct ? ' · Cần xem lại' : ''}</option>`;
    studyChatQuestion.disabled = true;
    studyChatForm.elements.message.value = activeStudyThread.draft;
    studyChatForm.elements.help_mode.value = activeStudyThread.help_mode;
    renderStudyChat(activeStudyThread);
    studyChat.showModal();
    studyChatLog.scrollTop = studyChatLog.scrollHeight;
    return;
  }
  if (state.view !== 'xem-lai') return;
  const { questions, thpt } = state.quiz;
  if (!questions.length) return;
  studyChatQuestion.disabled = false;
  studyChatQuestion.innerHTML = Object.entries(parts).map(([kind, part]) => {
    const options = questions.filter(question => question.kind === kind).map(question =>
      `<option value="${escape(question.id)}">Câu ${escape(question.number)}${question.matched < question.units ? ' · Cần xem lại' : ''}</option>`).join('');
    return options ? `<optgroup label="${thpt ? part.title : importKindLabels[kind]}">${options}</optgroup>` : '';
  }).join('');
  const firstQuestion = questions.find(question => question.matched < question.units) ?? questions[0];
  const questionId = activeStudyThread?.questionId ?? firstQuestion.id;
  studyChatQuestion.value = String(questionId);
  selectStudyQuestion(questionId);
  studyChat.showModal();
  studyChatLog.scrollTop = studyChatLog.scrollHeight;
}

function positionTutorBubble(x, y) {
  const viewport = window.visualViewport;
  const left = (viewport?.offsetLeft ?? 0) + 12;
  const top = (viewport?.offsetTop ?? 0) + 12;
  const right = left + (viewport?.width ?? document.documentElement.clientWidth) - studyTutorBubble.offsetWidth - 24;
  const bottom = top + (viewport?.height ?? window.innerHeight) - studyTutorBubble.offsetHeight - 24;
  tutorBubblePosition = {
    x: Math.max(left, Math.min(x, right)),
    y: Math.max(top, Math.min(y, bottom)),
  };
  Object.assign(studyTutorBubble.style, {
    left: `${tutorBubblePosition.x}px`, top: `${tutorBubblePosition.y}px`, right: 'auto', bottom: 'auto',
  });
}

studyTutorBubble.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  const bounds = studyTutorBubble.getBoundingClientRect();
  tutorBubbleDrag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: bounds.left, top: bounds.top };
  suppressTutorClick = false;
  studyTutorBubble.setPointerCapture(event.pointerId);
});

studyTutorBubble.addEventListener('pointermove', event => {
  if (tutorBubbleDrag?.pointerId !== event.pointerId) return;
  const dx = event.clientX - tutorBubbleDrag.x;
  const dy = event.clientY - tutorBubbleDrag.y;
  if (!suppressTutorClick && Math.hypot(dx, dy) < 6) return;
  suppressTutorClick = true;
  studyTutorBubble.dataset.dragging = 'true';
  positionTutorBubble(tutorBubbleDrag.left + dx, tutorBubbleDrag.top + dy);
});

studyTutorBubble.addEventListener('lostpointercapture', event => {
  if (tutorBubbleDrag?.pointerId !== event.pointerId) return;
  tutorBubbleDrag = null;
  delete studyTutorBubble.dataset.dragging;
});

studyTutorBubble.addEventListener('click', event => {
  if (suppressTutorClick && event.detail !== 0) {
    suppressTutorClick = false;
    return;
  }
  openStudyChat();
});

studyTutorBubble.addEventListener('keydown', event => {
  const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  if (!direction) return;
  event.preventDefault();
  const bounds = studyTutorBubble.getBoundingClientRect();
  const distance = event.shiftKey ? 40 : 12;
  positionTutorBubble(bounds.left + direction[0] * distance, bounds.top + direction[1] * distance);
});

function keepTutorBubbleVisible() {
  if (!studyTutorBubble.hidden && tutorBubblePosition) positionTutorBubble(tutorBubblePosition.x, tutorBubblePosition.y);
}
window.addEventListener('resize', keepTutorBubbleVisible);
window.visualViewport?.addEventListener('resize', keepTutorBubbleVisible);
window.visualViewport?.addEventListener('scroll', keepTutorBubbleVisible);

studyChatQuestion.addEventListener('change', () => selectStudyQuestion(Number(studyChatQuestion.value)));

studyChatForm.addEventListener('input', () => {
  if (activeStudyThread) {
    activeStudyThread.draft = studyChatForm.elements.message.value;
    activeStudyThread.help_mode = studyChatForm.elements.help_mode.value;
  }
});

studyChatForm.addEventListener('submit', async event => {
  event.preventDefault();
  let thread = activeStudyThread;
  const message = studyChatForm.elements.message.value.trim();
  if (!thread || thread.pending || thread.savingFeedback || !message) return;
  if (window.ondeResolveStudyQuestion) {
    const target = window.ondeResolveStudyQuestion(thread.garden ? [thread.question] : state.quiz.questions, thread.questionId, message);
    if (target.error) { thread.error = target.error; renderStudyChat(thread); return; }
    if (target.question && target.question.id !== thread.questionId) {
      const next = studyThreads.get(target.question.id);
      if (next?.pending || next?.savingFeedback) { thread.error = 'Gia sư đang xử lý câu này. Hãy đợi câu trả lời.'; renderStudyChat(thread); return; }
      const mode = thread.help_mode;
      thread.draft = '';
      studyChatQuestion.value = String(target.question.id);
      selectStudyQuestion(target.question.id);
      thread = activeStudyThread;
      thread.help_mode = mode;
      studyChatForm.elements.help_mode.value = mode;
    }
  }
  thread.pending = message;
  thread.draft = '';
  thread.error = '';
  studyChatForm.elements.message.value = '';
  renderStudyChat(thread);
  try {
    const { reply, quality, learner } = await post(`attempts/${encodeURIComponent(thread.attemptId)}/study-chat`, {
      question_id: thread.questionId, message, history: window.ondeStudyHistory?.(thread.turns) || thread.turns.slice(-6), help_mode: thread.help_mode,
      ...(thread.practiceAnswer == null ? {} : { practice_answer: thread.practiceAnswer }),
    });
    thread.turns.push({ question: message, reply, quality });
    if (learner) thread.learner = learner;
  } catch (error) {
    thread.error = error.message;
    thread.draft = message;
  } finally {
    thread.pending = '';
    if (studyChat.open && activeStudyThread === thread) {
      studyChatForm.elements.message.value = thread.draft;
      renderStudyChat(thread);
    }
  }
});

function attemptReview() {
  const quiz = state.quiz;
  const needsReview = quiz.questions.filter(question => question.matched < question.units);
  const filtered = state.reviewFilter === 'missed';
  const visible = { ...quiz, questions: filtered ? needsReview : quiz.questions };
  return `<div class="toolbar"><a class="button secondary" href="#de-cua-toi/ket-qua">← Kết quả luyện tập</a></div>
    <header class="card review-summary"><div><h1>Xem lại bài làm</h1><p class="review-title">${escape(quiz.title)}</p><p class="caption">${attemptTime(quiz.created)}${practiceModeLabels[quiz.mode] ? ` · ${practiceModeLabels[quiz.mode]}` : ''}</p></div>
      <strong class="review-score">${pointsLabel(quiz.score, quiz.max_score)} <small>điểm</small></strong>
      ${quiz.published && state.workspace.account && quiz.mode !== 'quick' ? firstScoresButton(quiz, true) : ''}</header>
    ${regradedNotice(quiz)}
    <div class="toolbar review-toolbar"><div class="button-row" role="group" aria-label="Lọc kết quả">
      ${button(`Cần xem lại (${needsReview.length})`, 'filter-review', filtered ? '' : 'secondary', `data-filter="missed" aria-pressed="${filtered}"`)}
      ${button(`Tất cả (${quiz.questions.length})`, 'filter-review', filtered ? 'secondary' : '', `data-filter="all" aria-pressed="${!filtered}"`)}
    </div>${partNavigation(visible)}</div>
    ${visible.questions.length ? `<section class="list" aria-label="Đáp án từng câu">${questionList(visible, question => reviewQuestion(quiz, question), false)}</section>` :
      '<div class="empty">Bạn đã trả lời đúng tất cả các câu.</div>'}`;
}

const views = { 'tao-de': home, 'tao-de-tu-anh': imageQuizPage, 'de-cua-toi': personal, 'cong-dong': community, soan: editor, 'lam-bai': play, 'thi-thu': timedPage, 'xem-lai': attemptReview,
  'luyen-nhanh': quickPracticePage, 'bai-luyen': play, 'vuon-on-tap': petGamePage, 'lich-hoc': studySchedulePage, 'khoi-dong': studyWarmupPage,
  'thong-bao': notificationsPage, 'tai-khoan': accountPage, 'tim-ho-so': peopleSearch, 'ho-so': publicProfile, 'trang-ca-nhan': myProfile };
const navLabels = { 'tao-de': 'Tạo đề', 'tao-de-tu-anh': 'Tạo đề từ ảnh', 'de-cua-toi': 'Đề của tôi', 'cong-dong': 'Cộng đồng', soan: 'Kiểm tra đề', 'lam-bai': 'Làm bài', 'thi-thu': 'Thi thử',
  'luyen-nhanh': 'Luyện nhanh', 'bai-luyen': 'Luyện nhanh', 'vuon-on-tap': 'Vườn ôn tập', 'lich-hoc': 'Lịch học', 'khoi-dong': 'Khởi động buổi học',
  'thong-bao': 'Thông báo', 'xem-lai': 'Xem lại bài làm', 'tai-khoan': 'Tài khoản', 'tim-ho-so': 'Tìm hồ sơ', 'ho-so': 'Trang cá nhân', 'trang-ca-nhan': 'Trang cá nhân' };

function render() {
  firebaseImageObserver?.disconnect();
  if (app.contains(activeReaction?.trigger)) closeReactionPalette();
  quizReactionObserver.disconnect();
  app.innerHTML = state.score ? result() : views[state.view]();
  document.body.dataset.view = state.view;
  const garden = state.view === 'vuon-on-tap' ? gardenQuestionContext() : null;
  studyTutorBubble.hidden = !state.workspace.study_chat_available || !(
    (state.view === 'xem-lai' && state.quiz.questions.length) ||
    (garden?.game?.question && garden.feedback && (garden.feedback.attempt_id || garden.game.attempt_id))
  );
  keepTutorBubbleVisible();
  for (const trigger of app.querySelectorAll('[data-quiz-reaction-id]')) quizReactionObserver.observe(trigger);
  loadAvatars(app);
  if (firebaseImageObserver) {
    for (const image of app.querySelectorAll('[data-firebase-image]')) firebaseImageObserver.observe(image);
  }
  app.setAttribute('aria-busy', String(state.view === 'tao-de' && state.busy));
  tickTimedExam();
  watchVisibleGrade();
  refreshProfileStreak();
  updateStudyReminderStatus();
}

async function workspace() {
  const firstLoad = !state.workspace;
  const previousAccount = state.workspace?.account?.username;
  state.workspace = await api('workspace');
  const account = state.workspace.account;
  accountLink.textContent = account ? `@${account.username}` : 'Đăng nhập';
  const sidebarProfile = document.querySelector('.profile');
  sidebarProfile.querySelector('strong').textContent = account?.display_name || 'Tài khoản';
  sidebarProfile.querySelector('small').textContent = account ? `@${account.username}` : 'Đăng nhập hoặc đăng ký';
  const avatar = sidebarProfile.querySelector('.avatar');
  if (avatar.dataset.avatar !== account?.username || !avatar.firstElementChild) {
    avatar.textContent = account ? Array.from(account.display_name)[0].toLocaleUpperCase() : 'Ô';
  }
  if (account) avatar.dataset.avatar = account.username;
  else delete avatar.dataset.avatar;
  loadAvatars(sidebarProfile);
  if (firstLoad || previousAccount !== account?.username) {
    studyReminderStatus = '';
    void syncStudyReminders();
  }
}

async function navigate() {
  stopAttemptGrade(); attemptGradeKey = '';
  studyTutorBubble.hidden = true;
  closeReactionPalette();
  quizReactionObserver.disconnect();
  quizReactions.clear();
  if (playModeDialog.open) playModeDialog.close();
  if (avatarDialog.open) closeAvatarEditor();
  if (petUpgradeDialog.open) petUpgradeDialog.close();
  if (shareDialog.open) shareDialog.close();
  if (deleteQuizDialog.open) deleteQuizDialog.close();
  if (importReportDialog.open) importReportDialog.close();
  if (answerKeyDialog.open) answerKeyDialog.close();
  if (answerTableDialog.open) answerTableDialog.close();
  answerTableDraft.clear();
  if (questionReader.open) questionReader.close();
  if (studyChat.open) studyChat.close();
  if (quizCommentsDialog.open) quizCommentsDialog.close();
  activeComments = null;
  if (firstScoresDialog.open) firstScoresDialog.close();
  activeFirstScores = null;
  activeStudyThread = null;
  studyThreads.clear();
  releaseFirebaseImages();
  const thisTransition = ++transition;
  let [view, id, count] = location.hash.slice(1).split('/');
  const sharedId = location.pathname.match(/^\/de\/([A-Za-z0-9_-]{1,40})\/?$/)?.[1];
  if (sharedId) {
    if (view) history.replaceState(null, '', `/${location.hash}`);
    else [view, id] = ['lam-bai', sharedId];
  }
  if (view === 'de-cua-toi' && id === 'nang-luc') {
    location.replace('#de-cua-toi');
    return;
  }
  if (view === 'ban-be') {
    const section = profileContactSections.find(item => item.key === id);
    location.replace(myProfilePath(section?.key || 'ban-be'));
    return;
  }
  if (view === 'tin-nhan') {
    location.replace(myProfilePath());
    return;
  }
  if (view === 'lam-bai' && count === 'cam-xuc') {
    location.replace('#cong-dong');
    return;
  }
  if (view === 'luyen-diem-yeu') {
    location.replace(`#vuon-on-tap${id && count ? `/${encodeURIComponent(id)}/${encodeURIComponent(count)}` : ''}`);
    return;
  }
  if (!Object.hasOwn(views, view)) view = 'tao-de';
  if (firebaseDemo && view === 'thi-thu') {
    const destination = id ? `lam-bai/${id}` : 'tao-de';
    location.replace(`#${destination}`);
    return;
  }
  const nav = { 'tao-de-tu-anh': 'tao-de', soan: 'de-cua-toi', 'xem-lai': 'de-cua-toi', 'lam-bai': 'cong-dong', 'thi-thu': 'cong-dong',
    'luyen-nhanh': 'de-cua-toi', 'bai-luyen': 'de-cua-toi', 'ho-so': 'tim-ho-so', 'lich-hoc': 'vuon-on-tap', 'khoi-dong': 'vuon-on-tap' }[view] || view;
  for (const link of document.querySelectorAll('a[data-nav]')) {
    if (link.dataset.nav === nav) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  breadcrumb.textContent = navLabels[view];
  app.setAttribute('aria-busy', 'true');
  app.innerHTML = '<p class="empty">Đang tải…</p>';
  try {
    if (!state.workspace || ['cong-dong', 'de-cua-toi', 'tai-khoan', 'trang-ca-nhan', 'luyen-nhanh', 'vuon-on-tap'].includes(view)) await workspace();
    let detail = null;
    const extras = {};
    if (view === 'vuon-on-tap' && firebaseDemo && state.workspace.account) {
      const [game, plan, catalog] = await Promise.all([api('pet-game'), api('practice-recommendations' +
        (id && count ? `?attempt=${encodeURIComponent(id)}&question=${encodeURIComponent(count)}` : '')).catch(() => null),
        api('garden-assessment').catch(() => null)]);
      extras.petGame = game; extras.petFeedback = null; extras.practicePlan = plan; extras.gardenSeen = new Set();
      extras.gardenScope = { catalog: catalog?.chapters, grade: '', subject: '', chapter: '' };
    }
    if (view === 'soan' || view === 'lam-bai') detail = await api(quizPath(id, view === 'soan' ? 'edit' : 'play'));
    if (view === 'luyen-nhanh' && id) extras.quickPreset = { quizId: id, count: quickCounts.includes(Number(count)) ? Number(count) : 5 };
    if (view === 'lich-hoc') {
      extras.studySessions = firebaseDemo && state.workspace.account ? (await api('study-schedule')).sessions : [];
      extras.studySessionEdit = '';
    }
    if (view === 'khoi-dong') {
      extras.studyWarmup = firebaseDemo && state.workspace.account && id ?
        await api(`study-schedule/${encodeURIComponent(id)}/warmup`).catch(error => {
          if (error.status === 404) return null;
          throw error;
        }) : null;
    }
    if (view === 'bai-luyen') {
      const run = await api(`quick-runs/${encodeURIComponent(id)}`);
      detail = run.quiz;
      extras.score = run.result;
      extras.quickRun = id;
      extras.adaptivePractice = run.adaptive || null;
    }
    if (view === 'thi-thu') {
      const [quiz, run] = await Promise.all([api(quizPath(id, 'play')), api(quizPath(id, 'timed'))]);
      detail = Object.hasOwn(run, 'part_points') ? { ...quiz, part_points: run.part_points, part_points_valid: true } : quiz;
      extras.timedExam = timedExamFromRun(id, run);
      extras.marked = run.answers || {};
      extras.score = run.result || null;
    }
    if (view === 'de-cua-toi') extras.personalSection = id || '';
    if (view === 'xem-lai') detail = await api(`attempts/${encodeURIComponent(id)}`);
    if (view === 'cong-dong') {
      const filters = new URLSearchParams(id);
      extras.communityFilters = {
        subject: communityFilterKey(filters.get('subject')),
        grade_level: communityFilterKey(filters.get('grade_level'), 'grade_level'),
        topic: (filters.get('topic') || '').trim().slice(0, 100),
      };
    }
    if (view === 'ho-so') {
      extras.person = await api(`people/${encodeURIComponent(id || '')}`);
      if (extras.person.relationship === 'self' && transition === thisTransition) {
        location.replace(myProfilePath());
        return;
      }
    }
    if (view === 'trang-ca-nhan') {
      if (state.workspace.account) {
        [extras.petStatus, extras.friends, extras.profileStreak] = await Promise.all([
          api('pet-game/status').catch(() => null), api('friends'), firebaseDemo ? api('study-streak').catch(() => null) : null,
        ]);
      }
      extras.profileSection = id || '';
      if (state.workspace.account && id === 'danh-gia-ky-nang' && firebaseDemo) {
        const catalog = await api('garden-assessment').catch(() => null);
        extras.skillAssessment = { catalog: catalog?.chapters, grade: '', subject: '', chapter: '', loading: false, result: null };
      }
    }
    if (view === 'tai-khoan') extras.authMode = id === 'dang-ky' ? 'register' : 'login';
    if (view === 'tim-ho-so') {
      extras.search = decodeURIComponent(id || '').trim();
      extras.people = extras.search ? (await api(`people?q=${encodeURIComponent(extras.search)}`)).people : [];
    }
    if (transition !== thisTransition) return;
    const reviewFilter = view === 'xem-lai' && detail.questions.some(question => question.matched < question.units) ? 'missed' : 'all';
    partPointsDraft = null;
    Object.assign(state, { view, quiz: detail, timedExam: null, quickRun: null, quickPreset: null, adaptivePractice: null, classificationDraft: null, score: null, marked: {}, reviewFilter, ...extras });
    render();
    if (view === 'lam-bai' && count === 'binh-luan' && detail.published) openQuizComments(detail.id, detail.title);
    if (view === 'luyen-nhanh') useDeviceAlarm('read');
    if (view === 'lich-hoc') void syncStudyReminders(state.studySessions);
    window.scrollTo(0, 0);
    if (view === 'de-cua-toi' && id === 'ket-qua') document.getElementById('practice-history-title').focus({ preventScroll: true });
  } catch (error) {
    if (transition !== thisTransition) return;
    app.setAttribute('aria-busy', 'false');
    app.innerHTML = `<div class="empty"><p>${escape(error.message)}</p><a class="button secondary" href="#tao-de">Về trang tạo đề</a></div>`;
  }
}

function validPdfUpload(file) {
  return file && file.name.toLowerCase().endsWith('.pdf') && file.size > 0 && file.size <= 15 * 1024 * 1024;
}

function setFile(file) {
  if (state.busy || !file) return;
  if (!validPdfUpload(file)) {
    toast('Hãy chọn tệp PDF hợp lệ có dung lượng tối đa 15 MB.', true);
    return;
  }
  state.file = file;
  render();
  app.querySelector('[data-action="import"]').focus();
}

async function importFile(sample) {
  if (state.busy || (!sample && !state.file)) return;
  state.busy = true;
  const initial = transition;
  let result;
  render();
  try {
    result = sample ? await post('sample') : await api('import', { method: 'POST', headers: {
      'Content-Type': 'application/pdf', 'X-Filename': encodeURIComponent(state.file.name),
    }, body: state.file });
    state.file = null;
    state.importReport = result;
    if (transition !== initial) {
      toast(`Đã tạo ${result.imported.length} đề. Bạn có thể mở trong Đề của tôi.`);
      if (state.view === 'de-cua-toi') {
        const current = transition;
        await workspace();
        if (current === transition) render();
      }
    }
  } catch (error) {
    if (!error.data?.report || transition !== initial) throw error;
    result = { ...error.data, imported: [] };
  } finally {
    state.busy = false;
    if (transition === initial && state.view === 'tao-de') {
      render();
      if (result) showImportReport(result);
    }
  }
}

function encodeImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(new Error('Không đọc được ảnh đã chọn.'));
    reader.readAsDataURL(file);
  });
}

function setImagePasteStatus(area, message, error = false) {
  const status = area.querySelector('.image-paste-status');
  status.textContent = message;
  status.dataset.error = String(error);
}

function resetImagePaste(area) {
  area.querySelector('[data-image-paste-target]').value = '';
  setImagePasteStatus(area, '');
}

function imagePasteInput(area) {
  if (!area?.isConnected || area.hidden || (area === answerKeyPaste && !answerKeyDialog.open)) return null;
  const input = area.closest('.image-upload').querySelector('input[type="file"]');
  return input.matches(':disabled') ? null : input;
}

function validImageSelection(files, limit, maxBytes) {
  return files.length > 0 && files.length <= limit && files.every(file => file.size) &&
    files.reduce((total, file) => total + file.size, 0) <= maxBytes;
}

function imageAttachment(file) {
  return file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name);
}

async function normalizeImageFile(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matches = (signature, offset = 0) => signature.every((value, index) => bytes[index + offset] === value);
  let type;
  if (matches([255, 216, 255])) type = 'image/jpeg';
  else if (matches([137, 80, 78, 71, 13, 10, 26, 10])) type = 'image/png';
  else if (matches([82, 73, 70, 70]) && matches([87, 69, 66, 80], 8)) type = 'image/webp';
  if (!type) throw new Error(`Không nhận ra định dạng của “${file.name}”. Hãy lưu ảnh dưới dạng JPG, PNG hoặc WebP rồi thử lại.`);
  return type === file.type ? file : new File([file], file.name, { type, lastModified: file.lastModified });
}

function applyPastedImages(area, files) {
  const input = imagePasteInput(area);
  if (!input) return;
  if (!files.length) {
    setImagePasteStatus(area, 'Chưa có ảnh để dán. Hãy sao chép ảnh hoặc ảnh chụp màn hình rồi thử lại.', true);
    return;
  }
  const limit = Number(area.closest('.image-upload').dataset.imageLimit);
  const selected = input.multiple ? [...input.files, ...files] : files;
  if (!validImageSelection(selected, limit, limit === 1 ? maxImageBytes : maxQuizImageBytes)) {
    setImagePasteStatus(area, limit === 1 ? 'Chỉ dán một ảnh JPG, PNG hoặc WebP tối đa 8 MB.' :
      `Chọn hoặc dán tối đa ${limit} ảnh JPG, PNG hoặc WebP, tổng dung lượng không quá ${quizImageSizeMb} MB.`, true);
    return;
  }
  try {
    const transfer = new DataTransfer();
    for (const file of selected) transfer.items.add(file);
    input.files = transfer.files;
    if (input.files.length !== selected.length) throw new Error('File input did not accept pasted images');
  } catch {
    setImagePasteStatus(area, 'Trình duyệt chưa nhận được ảnh dán. Hãy lưu ảnh rồi chọn tệp.', true);
    return;
  }
  input.dispatchEvent(new Event('change', { bubbles: true }));
  setImagePasteStatus(area, limit === 1 ? 'Đã dán ảnh. Bấm “Đọc bảng đáp án” để tiếp tục.' :
    `Đã dán ${files.length} ảnh. Đang chọn ${selected.length}/${limit} ảnh.`);
}

answerKeyPaste.append(imagePasteTemplate.content.cloneNode(true));

document.addEventListener('paste', event => {
  const area = event.target.closest('.image-upload')?.querySelector('.image-paste');
  if (!imagePasteInput(area)) return;
  const clipboard = event.clipboardData;
  const files = [...(clipboard?.files || [])].filter(imageAttachment);
  if (!files.length) {
    for (const item of clipboard?.items || []) {
      if (item.kind !== 'file' || !item.type.startsWith('image/')) continue;
      const file = item.getAsFile();
      if (file) files.push(file);
    }
  }
  if (!files.length && !event.target.matches('[data-image-paste-target]')) return;
  event.preventDefault();
  applyPastedImages(area, files);
});

document.addEventListener('change', event => {
  if (!event.target.matches('.image-upload input[type="file"]')) return;
  resetImagePaste(event.target.closest('.image-upload').querySelector('.image-paste'));
});

document.addEventListener('input', event => {
  if (event.target.matches('[data-image-paste-target]')) event.target.value = '';
});

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-paste-image]');
  if (!button) return;
  const area = button.closest('.image-paste');
  if (!imagePasteInput(area)) return;
  const session = answerKeySession;
  button.disabled = true;
  try {
    const items = await navigator.clipboard.read();
    const files = [];
    for (const item of items) {
      const type = imageTypes.find(format => item.types.includes(format)) || item.types.find(format => format.startsWith('image/'));
      if (!type) continue;
      const blob = await item.getType(type);
      const extension = type === 'image/jpeg' ? 'jpg' : type.split('/')[1];
      files.push(new File([blob], `anh-dan-${files.length + 1}.${extension}`, { type }));
    }
    if (area !== answerKeyPaste || session === answerKeySession) applyPastedImages(area, files);
  } catch {
    if (imagePasteInput(area) && (area !== answerKeyPaste || session === answerKeySession)) {
      area.querySelector('[data-image-paste-target]').focus();
      setImagePasteStatus(area, 'Hãy dán trực tiếp vào ô bằng Ctrl+V, ⌘+V hoặc menu Dán.');
    }
  } finally {
    if (area !== answerKeyPaste || session === answerKeySession) button.disabled = false;
  }
});

async function generateImageQuiz(form, values) {
  if (state.generatingImageQuiz) return;
  const selected = Array.from(form.elements.images.files);
  const fieldset = form.querySelector('fieldset');
  const status = form.querySelector('.image-quiz-status');
  if (!validImageSelection(selected, quizImageLimit, maxQuizImageBytes)) {
    status.textContent = `Chọn từ 1 đến ${quizImageLimit} ảnh, tổng dung lượng không quá ${quizImageSizeMb} MB. Hãy thử cắt bớt nếu ảnh chụp quá lớn.`;
    return;
  }
  const initial = transition;
  const count = Number(values.get('count'));
  state.generatingImageQuiz = true;
  fieldset.disabled = true;
  status.textContent = 'Đang kiểm tra ảnh…';
  try {
    const files = await Promise.all(selected.map(normalizeImageFile));
    if (form.isConnected) status.textContent = 'Đang đọc ảnh và soạn câu hỏi…';
    const kind = 'mcq';
    const draft = firebaseDemo ? await api('image-quiz', { method: 'POST', body: {
      files, kind, count, onLocal: () => { if (form.isConnected) status.textContent = 'Đang nhận dạng chữ trên thiết bị…'; },
    } }) :
      await post('image-quiz', { images: await Promise.all(files.map(encodeImage)), kind, count });
    const message = draft.reader === 'local' ? `Đã tạo ${draft.total}/${count} câu bằng nhận dạng chữ trên thiết bị.` :
      `Đã tạo ${draft.total}/${count} câu. Bạn có thể kiểm tra đáp án trong đề nháp.`;
    toast(message);
    if (transition === initial) location.hash = `soan/${encodeURIComponent(draft.id)}`;
    else if (state.view === 'de-cua-toi') {
      const current = transition;
      await workspace();
      if (current === transition) render();
    }
  } catch (error) {
    if (form.isConnected) status.textContent = error.message;
    else toast(error.message, true);
  } finally {
    state.generatingImageQuiz = false;
    if (form.isConnected) fieldset.disabled = false;
    else if (state.view === 'tao-de-tu-anh') render();
  }
}

function showSubmittedResult(quiz, score) {
  state.score = score;
  render();
  window.scrollTo(0, 0);
  if (score.first_score_prompt) void openFirstScores(quiz.id, quiz.title, 'submitted');
}

async function quizAction(control, work) {
  const initial = transition;
  const quiz = state.quiz;
  control.disabled = true;
  try {
    const next = await work(quiz);
    if (initial !== transition) return;
    if (next?.score !== undefined) {
      showSubmittedResult(quiz, next);
    } else {
      const updated = await api(quizPath(quiz.id, 'edit'));
      if (initial !== transition) return;
      state.quiz = updated;
      render();
    }
  } finally {
    if (control.isConnected) control.disabled = false;
  }
}

async function suggestAnswers(control) {
  const { id } = state.quiz;
  if (answerSuggestionRuns.has(id)) return;
  const initial = transition;
  function progress(message) {
    answerSuggestionRuns.set(id, message);
    if (state.view === 'soan' && state.quiz?.id === id) {
      const status = app.querySelector('.answer-suggestion-status');
      if (status) status.textContent = message;
    }
  }
  progress('AI đang đọc và giải câu hỏi…');
  try {
    let results;
    await quizAction(control, async () => {
      results = await api(quizPath(id, 'suggest-answers'), { method: 'POST', body: {
        onProgress: (tried, total) => progress(`Đã xử lý ${tried}/${total} câu…`),
      } });
    });
    if (initial !== transition) return;
    const { saved, pending, interrupted } = results;
    const message = saved
      ? `AI đã gợi ý ${saved} câu.${pending ? ` Còn ${pending} câu chưa có gợi ý.` : ''}${interrupted ? ' Hãy thử lại sau để lấy thêm gợi ý.' : ''}`
      : 'Chưa có gợi ý mới. Bạn có thể nhập đáp án hoặc tải bảng đáp án lên.';
    if (answerTableDialog.open) {
      refreshOpenAnswerTableSuggestions();
      showAnswerTableStatus(message);
    } else if (saved && !document.querySelector('dialog[open]')) {
      openAnswerTable();
      showAnswerTableStatus(`${message} Kiểm tra từng gợi ý trước khi lưu.`);
    } else toast(message);
  } catch (error) {
    if (initial === transition) {
      if (answerTableDialog.open) showAnswerTableStatus(error.message, true);
      else toast(error.message, true);
    }
  } finally {
    answerSuggestionRuns.delete(id);
    if (state.view === 'soan' && state.quiz?.id === id) {
      const activeControl = app.querySelector('[data-action="suggest-answers"]');
      if (activeControl) {
        activeControl.disabled = false;
        app.querySelector('.answer-suggestion-status').textContent = 'AI sẽ xem các câu còn thiếu đáp án. Hãy đối chiếu gợi ý trước khi lưu.';
      }
    }
  }
}

app.addEventListener('click', async event => {
  const studyLink = event.target.closest('[data-streak-quiz]');
  if (studyLink && state.workspace?.account) {
    void post(quizPath(studyLink.dataset.streakQuiz, 'streak-start')).then(notifyStudyActivity).catch(() => {});
  }
  const control = event.target.closest('[data-action]');
  if (!control || control.disabled) return;
  const action = control.dataset.action;
  try {
    if (action === 'edit-study-session' || action === 'cancel-study-session-edit') {
      state.studySessionEdit = control.dataset.sessionId || '';
      render();
      app.querySelector('[data-form="study-schedule"] select')?.focus();
    }
    if (action === 'delete-study-session') {
      const initial = transition;
      control.disabled = true;
      try {
        await post(`study-schedule/${encodeURIComponent(control.dataset.sessionId)}/delete`);
        await reloadStudySchedule(initial);
        toast('Đã xóa lịch học.');
      } finally { if (control.isConnected) control.disabled = false; }
    }
    if (action === 'enable-study-reminders') void syncStudyReminders(state.studySessions, true);
    if (action === 'try-study-alarm') void syncStudyReminders(state.studySessions, true, control.dataset.sessionId);
    if (action === 'retry-study-warmup') {
      state.studyWarmup = { ...state.studyWarmup, result: null };
      render();
      app.querySelector('.study-warmup-question input')?.focus();
    }
    if (action === 'open-pet-upgrade') await openPetUpgrade();
    if (action === 'retry-skill-assessment') selectAssessmentScope('chapter', state.skillAssessment.chapter);
    if (action === 'retry-skill-catalog' || action === 'retry-garden-catalog') {
      const initial = transition;
      control.disabled = true;
      try {
        const { chapters } = await api('garden-assessment');
        if (initial === transition) {
          if (action === 'retry-garden-catalog') {
            state.gardenScope.catalog = chapters;
            render();
            app.querySelector('[data-garden-scope="grade"]')?.focus({ preventScroll: true });
          } else {
            state.skillAssessment.catalog = chapters;
            displaySkillAssessment('grade');
          }
        }
      } finally { if (control.isConnected) control.disabled = false; }
    }
    if (action === 'practice-from-mistake') {
      location.hash = `#vuon-on-tap/${encodeURIComponent(state.score?.attempt_id || state.quiz?.attempt_id || '')}/${encodeURIComponent(control.dataset.questionId)}`;
    }
    if (action === 'reload-garden-recommendations') {
      const initial = transition;
      control.disabled = true;
      try { const plan = await api('practice-recommendations'); if (initial === transition) { state.practicePlan = plan; render(); } }
      finally { if (control.isConnected) control.disabled = false; }
    }
    if (action === 'refresh-practice-plan') {
      const initial = transition;
      control.disabled = true;
      try { const plan = await post('practice-recommendations/refresh'); if (initial === transition) { state.practicePlan = plan; render(); } }
      finally { if (control.isConnected) control.disabled = false; }
    }
    if (action === 'regrade-submissions') {
      await quizAction(control, async quiz => {
        const { regraded } = await post(quizPath(quiz.id, 'regrade'));
        toast(`Đã chấm lại ${regraded} bài làm.`);
      });
    }
    if (action === 'read-all-notifications') {
      control.disabled = true;
      try {
        await post('notifications/read-all');
        toast('Đã đánh dấu tất cả thông báo là đã đọc.');
      } finally { if (control.isConnected) control.disabled = !notificationState.unread; }
    }
    if (action === 'open-notification') {
      const item = notificationState.entries.find(entry => entry.id === control.dataset.notificationId);
      if (!item) return;
      control.disabled = true;
      try { if (!item.read) await post(`notifications/${encodeURIComponent(item.id)}`); }
      catch (error) { toast(error.message, true); }
      location.hash = `#lam-bai/${encodeURIComponent(item.quiz)}${item.kind === 'comment' ? '/binh-luan' : ''}`;
    }
    if (action === 'choose-play-mode') openPlayModeDialog(control.dataset.quizId);
    if (action === 'next-adaptive-practice' && state.adaptivePractice) {
      await startAdaptivePractice(control, state.adaptivePractice.attempt_id, state.adaptivePractice.question_id, state.score.attempt_id);
    }
    if (action === 'cancel-practice-alarm') useDeviceAlarm('cancel');
    if (action === 'pick-file') document.getElementById('pdf-input').click();
    if (action === 'delete-quiz') openDeleteQuiz(control.dataset.quizId);
    if (action === 'remove-question') openDeleteQuiz(state.quiz.id, control.dataset.questionId);
    if (action === 'save-quiz') {
      const initial = transition;
      const saved = control.getAttribute('aria-pressed') !== 'true';
      control.disabled = true;
      try {
        await post(quizPath(control.dataset.quizId, 'save'), { saved });
        if (initial !== transition) return;
        await workspace();
        if (initial !== transition) return;
        if (state.view === 'de-cua-toi' && state.personalSection === 'da-luu') render();
        if (control.isConnected) {
          const label = saved ? 'Bỏ lưu' : 'Lưu đề';
          if (control.classList.contains('icon-button')) {
            control.setAttribute('aria-label', label);
            control.title = label;
          } else control.textContent = label;
          control.setAttribute('aria-pressed', String(saved));
        }
        toast(saved ? 'Đã lưu vào Đề của tôi → Đề đã lưu.' : 'Đã bỏ lưu đề.');
      } finally {
        if (control.isConnected) control.disabled = false;
      }
    }
    if (action === 'start-timed-exam') {
      const initial = transition;
      const quizId = state.quiz.id;
      control.disabled = true;
      try {
        const run = await post(quizPath(quizId, 'timed'), { action: 'start' });
        if (initial !== transition) return;
        state.quiz = { ...state.quiz, part_points: run.part_points, part_points_valid: true };
        state.timedExam = timedExamFromRun(quizId, run);
        state.marked = run.answers;
        render();
        window.scrollTo(0, 0);
      } finally {
        if (control.isConnected) control.disabled = false;
      }
    }
    if (action === 'submit-timed-exam' && state.timedExam) await submitTimedExam(state.timedExam);
    if (action === 'view-import-report') showImportReport(state.importReport);
    if (action === 'clear-community-filters') {
      const form = control.form;
      form.elements.subject.value = form.elements.grade_level.value = form.elements.topic.value = '';
      updateCommunityFilters(form, true);
      form.elements.subject.focus();
    }
    if (action === 'read-question') openQuestionReader(control);
    if (action === 'open-quiz-comments') openQuizComments(control.dataset.quizId, control.dataset.quizTitle);
    if (action === 'open-first-scores') void openFirstScores(control.dataset.quizId, control.dataset.quizTitle,
      control.hasAttribute('data-manage-first-score') ? 'manage' : 'view');
    if (action === 'choose-avatar') app.querySelector('[data-avatar-input]').click();
    if (action === 'adjust-avatar') await openAvatarEditor(() => fetchAvatar(state.workspace.account.username), control);
    if (action === 'edit-answer-table') openAnswerTable(control.dataset.questionId);
    if (action === 'import-answer-key') openAnswerKey(state.quiz, control.dataset.answerSource);
    if (action === 'suggest-answers') await suggestAnswers(control);
    if (action === 'import' || action === 'sample') await importFile(action === 'sample');
    if (action === 'toggle-rename') {
      const form = document.getElementById('rename');
      form.hidden = !form.hidden;
      if (!form.hidden) form.elements.title.focus();
    }
    if (action === 'jump') {
      const part = document.getElementById(`heading-${control.dataset.part}`);
      part.scrollIntoView({ block: 'start' });
      part.focus({ preventScroll: true });
    }
    if (action === 'filter-review') {
      state.reviewFilter = control.dataset.filter;
      render();
      app.querySelector('[data-action="filter-review"][aria-pressed="true"]').focus({ preventScroll: true });
    }
    if (action === 'publish') await quizAction(control, async quiz => {
      await post(quizPath(quiz.id, 'publish'));
      toast('Đề đã xuất hiện ở trang Cộng đồng.');
    });
    if (action === 'unpublish') {
      const initial = transition;
      const { quizId } = control.dataset;
      if (quizId) {
        control.disabled = true;
        try {
          await post(quizPath(quizId, 'unpublish'));
          if (initial === transition) {
            await workspace();
            if (initial === transition) render();
          }
        } finally {
          if (control.isConnected) control.disabled = false;
        }
      } else await quizAction(control, quiz => post(quizPath(quiz.id, 'unpublish')));
      toast('Đã gỡ đề khỏi Cộng đồng.');
    }
    if (action === 'auth-for-profile' || action === 'auth-for-friend') {
      state.authReturn = location.hash || (state.view === 'lam-bai' ? `#lam-bai/${state.quiz.id}` : '#tao-de');
      location.hash = 'tai-khoan';
    }
    if (action === 'follow-person') {
      const initial = transition;
      const { username } = control.dataset;
      const following = control.dataset.following === 'true';
      control.disabled = true;
      try {
        const { relationship } = await post(`people/${encodeURIComponent(username)}/follow`, { following });
        toast(relationship === 'friend' ? 'Hai bạn đã là bạn bè.' : following ? 'Đã theo dõi.' : 'Đã bỏ theo dõi.');
      } finally {
        if (initial === transition) await navigate();
        if (control.isConnected) control.disabled = false;
      }
    }
    if (action === 'publish-profile' || action === 'hide-profile') {
      const visible = action === 'publish-profile';
      await quizAction(control, async quiz => {
        await post(quizPath(quiz.id, 'profile-visibility'), { visible });
        toast(visible ? 'Đề đã hiện trên trang cá nhân của bạn.' : 'Đã gỡ đề khỏi trang cá nhân.');
      });
    }
    if (action === 'logout') {
      control.disabled = true;
      try {
        await post('account/logout');
        state.authReturn = '';
        toast('Đã đăng xuất.');
        await navigate();
      } finally { if (control.isConnected) control.disabled = false; }
    }
    if (action === 'grade' && !state.submitting) {
      state.submitting = true;
      const controls = app.querySelectorAll('[data-action="grade"]');
      controls.forEach(button => { button.disabled = true; });
      try {
        await quizAction(control, quiz => post(state.quickRun ? `quick-runs/${encodeURIComponent(state.quickRun)}` : quizPath(quiz.id, 'grade'),
          { answers: { ...state.marked } }));
      } finally {
        state.submitting = false;
        const empty = Object.keys(state.marked).length === 0;
        controls.forEach(button => { button.disabled = empty; });
      }
    }
    if (action === 'retry') {
      state.marked = {};
      state.score = null;
      render();
      window.scrollTo(0, 0);
    }
    if (action === 'garden-chapter-start') await startGardenChapter();
    if (action === 'pet-bank') {
      const initial = transition;
      const scope = state.gardenScope;
      control.disabled = true;
      try {
        const bank = await post('pet-game/bank-start', { target_id: control.dataset.targetId || null });
        if (initial !== transition || state.gardenScope !== scope) return;
        if (!bank.available) toast(bank.message);
        else {
          state.petGame = { ...bank, target_id: control.dataset.targetId || null };
          state.petFeedback = null;
          render();
          app.querySelector('.pet-question')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } finally { if (control.isConnected) control.disabled = false; }
    }
    if (action === 'pet-next') {
      if (state.gardenScope.chapter) { await startGardenChapter(); return; }
      const initial = transition;
      const scope = state.gardenScope;
      control.disabled = true;
      try {
        const current = state.petGame;
        const game = current.run_id
          ? { ...await post('pet-game/bank-start', { target_id: current.target_id }), target_id: current.target_id }
          : await post('pet-game/next', { seen: [...state.gardenSeen] });
        if (initial !== transition || state.gardenScope !== scope) return;
        state.petGame = game;
        state.petFeedback = null;
        render();
        app.querySelector('.pet-question h2')?.focus();
      } finally { if (control.isConnected) control.disabled = false; }
    }
    if (action === 'share-quiz') openShareDialog(control.dataset.quizId, control.dataset.quizTitle);
  } catch (error) { toast(error.message, true); }
});

app.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  if (form.dataset.form === 'community-filters') return;
  const control = event.submitter || form.querySelector('button[type="submit"], button:not([type])');
  if (!control || control.disabled) return;
  const values = new FormData(form);
  try {
    if (form.dataset.form === 'study-schedule') {
      const initial = transition;
      const tomorrow = tomorrowStudyDate();
      const time = values.get('time');
      if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error('Hãy chọn giờ học hợp lệ.');
      const [hour, minute] = time.split(':').map(Number);
      tomorrow.setHours(hour, minute, 0, 0);
      if (tomorrow.getHours() !== hour || tomorrow.getMinutes() !== minute) throw Error('Giờ này không tồn tại vào ngày mai trên thiết bị. Hãy chọn giờ khác.');
      const id = state.studySessionEdit;
      const path = id ? `study-schedule/${encodeURIComponent(id)}` : 'study-schedule';
      control.disabled = true;
      try {
        await post(path, { subject: values.get('subject'), starts_at: tomorrow.getTime() });
        await reloadStudySchedule(initial, true);
        toast('Đã lưu lịch học ngày mai.');
      } finally { if (control.isConnected) control.disabled = false; }
      return;
    }
    if (form.dataset.form === 'study-warmup') {
      const warmup = state.studyWarmup;
      control.disabled = true;
      try {
        const updated = await post(`study-schedule/${encodeURIComponent(warmup.id)}/warmup`,
          { subject: warmup.subject, answers: warmup.questions.map((_, index) => values.get(`warmup-${index}`)) });
        if (form.isConnected) {
          state.studyWarmup = updated;
          notifyStudyActivity(updated);
          render();
          const result = app.querySelector('.study-warmup-score');
          result?.setAttribute('tabindex', '-1');
          result?.focus();
        }
      } finally { if (control.isConnected) control.disabled = false; }
      return;
    }
    if (form.dataset.form === 'pet-answer') {
      const scope = state.gardenScope;
      const { game } = gardenQuestionContext();
      const question = game.question;
      const answer = question.kind === 'true_false' ? propositions.map((_, index) => values.get(`answer${index}`) || '_').join('') : values.get('answer');
      control.disabled = true;
      try {
        const feedback = await post(game.run_id ? 'pet-game/bank-answer' : 'pet-game/answer',
          { attempt_id: game.attempt_id, run_id: game.run_id, question_id: question.id, answer });
        if (form.isConnected) {
          if (!game.run_id) state.gardenSeen.add(`${game.attempt_id}_${question.id}`);
          if (scope.chapter) scope.feedback = feedback;
          else state.petFeedback = feedback;
          notifyStudyActivity(feedback);
          render();
        }
      } finally { if (form.isConnected) control.disabled = false; }
      return;
    }
    if (form.dataset.form === 'create-manual') {
      control.disabled = true;
      try {
        const quiz = await post('quizzes/manual', { title: values.get('title') });
        if (form.isConnected) location.hash = `soan/${quiz.id}`;
      } finally { if (form.isConnected) control.disabled = false; }
      return;
    }
    if (form.dataset.form === 'manual-question') {
      await quizAction(control, quiz => post(quizPath(quiz.id, 'question'), {
        kind: values.get('kind'), prompt: values.get('prompt'), items: values.getAll('item'),
      }));
      return;
    }
    if (form.dataset.form === 'question-explanation') {
      const quiz = state.quiz;
      const id = Number(form.dataset.questionId);
      const field = form.elements.explanation;
      const status = form.querySelector('[data-explanation-status]');
      field.readOnly = control.disabled = true;
      status.textContent = '';
      try {
        const { explanation } = await post(quizPath(quiz.id, 'explanation'), { question_id: id, explanation: values.get('explanation') });
        const current = state.view === 'soan' && state.quiz?.id === quiz.id && state.quiz.questions.find(q => q.id === id);
        if (current) Object.assign(current, { explanation, explanation_stale: false });
        if (form.isConnected) {
          field.value = explanation;
          form.querySelector('[data-explanation-stale]').hidden = true;
          form.closest('details').querySelector('summary').textContent = explanation ? 'Sửa lời giải' : 'Thêm lời giải';
          status.textContent = explanation ? 'Đã lưu lời giải.' : 'Đã xóa lời giải.';
        }
      } finally { field.readOnly = control.disabled = false; }
      return;
    }
    if (form.dataset.form === 'quick-practice') {
      const quizId = values.get('quiz_id');
      const count = Number(values.get('count'));
      if (control.value === 'alarm') {
        const time = values.get('alarm_time');
        if (!time) { updateAlarmStatus(form, 'Hãy chọn giờ nhắc.'); return; }
        useDeviceAlarm('save', { quizId, count, time });
      } else {
        const initial = transition;
        control.disabled = true;
        try {
          const run = await post('quick-runs', { quiz_id: quizId, count });
          if (initial === transition) location.hash = `bai-luyen/${encodeURIComponent(run.id)}`;
        } finally { if (control.isConnected) control.disabled = false; }
      }
      return;
    }
    if (form.dataset.form === 'image-quiz') {
      await generateImageQuiz(form, values);
      return;
    }
    if (form.dataset.form === 'people-search') {
      const query = values.get('query').trim();
      const next = query ? `#tim-ho-so/${encodeURIComponent(query)}` : '#tim-ho-so';
      if (location.hash === next) await navigate();
      else location.hash = next;
      return;
    }
    if (form.dataset.form === 'account') {
      const mode = state.authMode;
      control.disabled = true;
      try {
        await post(`account/${mode}`, Object.fromEntries(values));
        const destination = state.authReturn;
        const next = destination && (firebaseDemo || mode === 'register' || /^#(?:trang-ca-nhan|ho-so|cong-dong|lam-bai)(?:\/|$)/.test(destination)) ? destination : '#de-cua-toi';
        state.authReturn = '';
        await workspace();
        toast(mode === 'register' ? 'Đã tạo tài khoản.' : 'Đã đăng nhập.');
        location.hash = next;
      } finally { if (control.isConnected) control.disabled = false; }
      return;
    }
    if (form.dataset.form === 'rename') await quizAction(control, quiz => post(quizPath(quiz.id, 'rename'), { title: values.get('title') }));
    if (form.dataset.form === 'exam-minutes') {
      await quizAction(control, async quiz => {
        await post(quizPath(quiz.id, 'exam-minutes'), { minutes: Number(values.get('minutes')) });
        toast('Đã lưu thời gian thi thử.');
      });
    }
    if (form.dataset.form === 'classification') {
      const initial = transition;
      const draft = state.classificationDraft;
      await quizAction(control, async quiz => {
        await post(quizPath(quiz.id, 'classification'), Object.fromEntries(values));
        if (transition === initial) {
          if (state.classificationDraft === draft) state.classificationDraft = null;
          toast('Đã lưu phân loại đề.');
        }
      });
    }
    if (form.dataset.form === 'part-points') {
      const { points, valid } = parsePartPoints(Object.fromEntries(values));
      if (!valid) return;
      const initial = transition;
      const draft = partPointsDraft;
      form.inert = true;
      try {
        await quizAction(control, async quiz => {
          await post(quizPath(quiz.id, 'part-points'), { part_points: points });
          if (transition === initial) {
            if (partPointsDraft === draft) partPointsDraft = null;
            toast('Đã lưu phân bổ điểm.');
          }
        });
      } finally {
        form.inert = false;
      }
    }
  } catch (error) { toast(error.message, true); }
});

function recordAnswer(target) {
  const { role, id, index } = target.dataset;
  if (role !== 'play') return;
  const exam = state.timedExam;
  if (exam && (exam.submitting || exam.endsAt <= performance.now())) return;
  const answers = state.marked;
  let value = target.value;
  if (index !== undefined) {
    const selected = [...(answers[id] || '____')];
    selected[Number(index)] = value;
    value = selected.join('');
  }
  if (value.trim()) answers[id] = value;
  else delete answers[id];
  if (exam) saveTimedAnswer(exam, id, answers[id] || '');
  const count = Object.keys(answers).length;
  const total = state.quiz.questions.length;
  document.getElementById('play-progress').value = count;
  document.getElementById('play-count').textContent = `Đã nhập đáp án cho ${count}/${total} câu.`;
  app.querySelectorAll('[data-action="grade"]').forEach(control => { control.disabled = state.submitting || count === 0; });
}

app.addEventListener('change', event => {
  const gardenScope = event.target.dataset.gardenScope;
  if (gardenScope) {
    state.gardenScope = { ...updateChapterScope(state.gardenScope, gardenScope, event.target.value),
      game: null, feedback: null, loading: false, message: '' };
    render();
    app.querySelector(`[data-garden-scope="${gardenScope}"]`)?.focus({ preventScroll: true });
    return;
  }
  const scope = event.target.dataset.assessmentScope;
  if (scope) { selectAssessmentScope(scope, event.target.value); return; }
  if (event.target.matches('[data-avatar-input]')) {
    const file = event.target.files[0];
    event.target.value = '';
    openAvatarEditor(() => file, app.querySelector('[data-action="choose-avatar"]'));
    return;
  }
  const target = event.target;
  if (target.form?.dataset.form === 'manual-question' && target.name === 'kind') {
    const fieldset = target.form.querySelector('[data-manual-options]');
    fieldset.disabled = fieldset.hidden = target.value === 'short';
    fieldset.querySelectorAll('[data-manual-label]').forEach((label, index) => {
      label.textContent = target.value === 'true_false' ? `Mệnh đề ${propositions[index]}` : `Lựa chọn ${letters[index]}`;
    });
  }
  if (target.id === 'pdf-input') setFile(target.files[0]);
  if (target.form?.dataset.form === 'quick-practice' && target.name === 'quiz_id') {
    const count = target.form.elements.count;
    const max = Number(target.selectedOptions[0].dataset.total);
    for (const option of count.options) option.disabled = Number(option.value) > max;
    if (Number(count.value) > max) count.value = String(max);
  }
  if (target.form?.dataset.form === 'community-filters' && target.tagName === 'SELECT') {
    updateCommunityFilters(target.form, target.name === 'subject');
  }
  if (target.type === 'radio') recordAnswer(target);
});

app.addEventListener('input', event => {
  const target = event.target;
  if (target.form?.dataset.form === 'community-filters' && target.name === 'topic') {
    updateCommunityFilters(target.form);
  } else if (target.form?.dataset.form === 'classification') {
    state.classificationDraft = Object.fromEntries(new FormData(target.form));
  } else if (target.form?.dataset.form === 'part-points') {
    partPointsDraft = Object.fromEntries(new FormData(target.form));
    const { total, valid } = parsePartPoints(partPointsDraft);
    target.form.querySelector('[data-part-points-total]').textContent = `Tổng ${localeNumber.format(total / 100)} / 10 điểm`;
    target.form.querySelector('button[type="submit"]').disabled = !valid;
  } else if (target.type === 'text') recordAnswer(target);
});

app.addEventListener('dragover', event => {
  const drop = event.target.closest('#drop');
  if (!drop) return;
  event.preventDefault();
  if (!state.busy) drop.dataset.drag = 'true';
});

app.addEventListener('dragleave', event => {
  const drop = event.target.closest('#drop');
  if (drop && !drop.contains(event.relatedTarget)) delete drop.dataset.drag;
});

app.addEventListener('drop', event => {
  const drop = event.target.closest('#drop');
  if (!drop) return;
  event.preventDefault();
  delete drop.dataset.drag;
  setFile(event.dataTransfer.files[0]);
});

window.addEventListener('hashchange', navigate);
window.ondeWatchNotifications?.(updateNotifications);
setInterval(tickTimedExam, 250);
navigate();
