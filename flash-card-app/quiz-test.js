/* =====================================================================
 * quiz-test.js
 *
 * HỆ THỐNG BÀI KIỂM TRA TỪ JSON:
 * - Hỗ trợ đoạn văn (passages) kèm danh sách câu hỏi đọc hiểu
 * - Hỗ trợ câu hỏi riêng lẻ (standaloneQuestions)
 * - Mỗi câu hỏi bắt buộc có 4 đáp án (1 đúng qua answerIndex, 3 sai)
 *
 * MỤC LỤC
 *   1. Tiện ích chung
 *   2. Dữ liệu bài kiểm tra (kiểm tra, chuẩn hóa, lưu, khôi phục)
 *   2b. Câu hỏi đã lưu (lưu, bỏ lưu, làm lại)
 *   3. Tải bài kiểm tra từ Gist / Link
 *   4. Trang chủ & bộ lọc
 *   5. Điều hướng màn hình
 *   6. Hộp thoại & sao chép
 *   7. Chế độ làm bài kiểm tra
 *   8. Khởi động ứng dụng
 * ===================================================================== */
(() => {
'use strict';

/* =====================================================================
 * 1. TIỆN ÍCH CHUNG
 * ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);

const shuffle = a => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) {
    if (c != null && c !== false) {
      el.append(c.nodeType ? c : document.createTextNode(c));
    }
  }
  return el;
}

// In đậm: **text** -> <strong>text</strong> (dựng bằng DOM, không dùng innerHTML nên an toàn)
// Chuỗi "\\n" gõ nhầm (2 ký tự gạch chéo + n) cũng được coi là xuống dòng
// Đọc JSON có "Enter thật" trong chuỗi: JSON chuẩn không cho phép, nên tự đổi
// xuống dòng/tab nằm trong dấu ngoặc kép thành \n / \t rồi mới parse lại.
function parseExamJson(text) {
  text = String(text ?? '').replace(/^\uFEFF/, '');
  try {
    return JSON.parse(text);
  } catch (firstErr) {
    let out = '';
    let inStr = false;
    let esc = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inStr) {
        if (esc) { out += ch; esc = false; continue; }
        if (ch === '\\') { out += ch; esc = true; continue; }
        if (ch === '"') { out += ch; inStr = false; continue; }
        if (ch === '\r') { if (text[i + 1] === '\n') i++; out += '\\n'; continue; }
        if (ch === '\n') { out += '\\n'; continue; }
        if (ch === '\t') { out += '\\t'; continue; }
        out += ch;
      } else {
        if (ch === '"') inStr = true;
        out += ch;
      }
    }
    try {
      return JSON.parse(out);
    } catch (_) {
      throw firstErr;
    }
  }
}

const unescapeNl = str => String(str ?? '').replace(/\\n/g, '\n');

const stripBold = str => String(str ?? '').replace(/\*\*(.+?)\*\*/g, '$1');

// Tách văn bản theo từng dòng (\n). Kiểu dáng nằm trong css/quiz-question.css:
// vc-q-line = 1 dòng, vc-q-box = dòng nằm trong ô (chỉ khi có nhiều dòng), vc-q-gap = dòng trống.
// - Chạm vào 1 dòng: tô màu đánh dấu (is-active); chạm lại hoặc chạm dòng khác để bỏ/đổi.
// - Nhấn giữ 1 dòng: hiện nút nhỏ phía trên ngón tay với "Sao chép" và "Dịch".
function richLines(str, { box = true } = {}) {
  const lines = String(str ?? '').split('\n');
  const multi = box && lines.filter(l => l.trim()).length > 1;
  return lines.map(line => {
    if (!line.trim()) return h('div', { class: 'vc-q-gap' });

    const el = h('div', {
      class: 'vc-q-line' + (multi ? ' vc-q-box' : ''),
      onclick: e => {
        // Vừa nhấn giữ xong thì bỏ qua cú "click" đi kèm khi nhả tay
        if (el.dataset.lp) { delete el.dataset.lp; return; }
        // Đang bôi đen chữ thì không đổi dấu
        if (String(window.getSelection?.() || '').length) return;
        setActiveLine(el, !el.classList.contains('is-active'));
      }
    }, richText(line));

    attachLongPress(el, (x, y) => {
      setActiveLine(el, true);
      showLinePop(x, y, el.textContent.trim());
    });
    return el;
  });
}

// Bật/tắt màu đánh dấu cho 1 dòng (mỗi nhóm chỉ có 1 dòng được tô)
function setActiveLine(el, on) {
  el.parentElement?.querySelectorAll('.is-active').forEach(x => x.classList.remove('is-active'));
  if (on) el.classList.add('is-active');
}

/* ---------- Nhấn giữ: menu nhỏ "Sao chép" / "Dịch" ---------- */
const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_PX = 10;
let linePop = null;
let transPanel = null;

function attachLongPress(el, onLong) {
  let timer = null;
  let sx = 0;
  let sy = 0;
  const cancel = () => { clearTimeout(timer); timer = null; };

  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sx = e.clientX;
    sy = e.clientY;
    cancel();
    timer = setTimeout(() => {
      timer = null;
      el.dataset.lp = '1';
      onLong(sx, sy);
    }, LONG_PRESS_MS);
  });
  el.addEventListener('pointermove', e => {
    if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > LONG_PRESS_MOVE_PX) cancel();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, cancel));
  // Không cho menu mặc định của trình duyệt bật lên khi nhấn giữ
  el.addEventListener('contextmenu', e => e.preventDefault());
}

function closeLinePop() {
  linePop?.remove();
  linePop = null;
}

function showLinePop(x, y, text) {
  closeLinePop();
  const bCopy = h('button', {
    type: 'button',
    onclick: async e => {
      await copyText(text, e.currentTarget);
      setTimeout(closeLinePop, 900);
    }
  }, 'Sao chép');
  const bTrans = h('button', {
    type: 'button',
    onclick: () => {
      closeLinePop();
      openTranslate(text);
    }
  }, 'Dịch');

  linePop = h('div', { class: 'qt-pop', role: 'menu' }, bCopy, bTrans);
  document.body.append(linePop);

  // Đặt ngay phía trên ngón tay, không để tràn khỏi màn hình
  const w = linePop.offsetWidth;
  const ph = linePop.offsetHeight;
  const left = Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8);
  let top = y - ph - 24;
  if (top < 8) top = y + 28;
  linePop.style.left = left + 'px';
  linePop.style.top = top + 'px';
}

function closeTransPanel() {
  transPanel?.remove();
  transPanel = null;
}

async function copyForTranslate(text) {
  const value = String(text ?? '');
  if (!value) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch (_) {}

  const ta = h('textarea', {
    style: 'position:fixed;opacity:0;pointer-events:none'
  });
  ta.value = value;
  document.body.append(ta);
  ta.focus();
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (_) {}
  ta.remove();
  return ok;
}

// Hàm dùng chung cho cả nút "Mở trong Google Dịch" và khi dịch trên app bị lỗi
async function launchGoogleTranslate(text, outEl, { fromError = false } = {}) {
  const cleanText = String(text ?? '').trim();
  const safeText = cleanText.length > 1800 ? cleanText.slice(0, 1800) : cleanText;
  const link = 'https://translate.google.com/?sl=auto&tl=vi&text=' + encodeURIComponent(safeText);

  const copied = cleanText ? await copyForTranslate(cleanText) : false;
  const tab = window.open(link, '_blank', 'noopener,noreferrer');

  if (!outEl) return;
  outEl.classList.add('is-error');

  const copyMsg = copied
    ? 'Đã sao chép nội dung — qua Google Dịch bấm nút "Dán" là xong.'
    : 'Chưa tự sao chép được — hãy sao chép dòng bên trên rồi dán vào Google Dịch.';

  if (fromError) {
    outEl.textContent = tab
      ? `Không có bản dịch ${copyMsg}`
      : `Không có bản dịch ${copyMsg}`;
  } else {
    outEl.textContent = tab
      ? `Đã mở Google Dịch. ${copyMsg}`
      : `Trình duyệt đã chặn mở tab. ${copyMsg}`;
  }
}

// Dịch ngay trong app (bảng trượt từ dưới lên) để người học không rời mạch đọc.
// Lưu ý: translate.google.com không cho nhúng vào iframe/webview của trang web,
// nên dùng điểm cuối dịch của Google để lấy bản dịch; lỗi thì có nút mở Google Dịch.
async function openTranslate(text) {
  closeTransPanel();

  const cleanText = String(text ?? '').trim();
  const safeText = cleanText.length > 1800 ? cleanText.slice(0, 1800) : cleanText;
  const link = 'https://translate.google.com/?sl=auto&tl=vi&text=' + encodeURIComponent(safeText);
  const out = h('div', { class: 'qt-trans-out' }, 'Đang dịch...');

  const openBtn = h(
    'a',
    {
      class: 'qt-trans-link',
      href: link,
      target: '_blank',
      rel: 'noopener noreferrer',
      onclick: e => {
        e.preventDefault();
        launchGoogleTranslate(cleanText, out, { fromError: false });
      }
    },
    'Mở trong Google Dịch'
  );

  transPanel = h('div', { class: 'qt-trans', role: 'dialog', 'aria-label': 'Bản dịch' },
    h('div', { class: 'qt-trans-head' },
      h('strong', {}, 'Dịch sang tiếng Việt'),
      h('button', { type: 'button', 'aria-label': 'Đóng', onclick: closeTransPanel }, '×')
    ),
    h('div', { class: 'qt-trans-src' }, cleanText || '(Trống)'),
    out,
    openBtn
  );
  const panel = transPanel;
  document.body.append(panel);

  if (!cleanText) {
    out.textContent = 'Không có nội dung để dịch.';
    out.classList.add('is-error');
    return;
  }

  try {
    if (cleanText.length > 1800) throw new Error('too long');
    const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=' +
      encodeURIComponent(cleanText);

    // Giới hạn 4 giây để nếu lỗi vẫn kịp mở tab mới trong khung thời gian cho phép của trình duyệt
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    let res;
    try {
      res = await fetch(url, { signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const result = (data?.[0] || []).map(part => part?.[0] || '').join('').trim();
    if (!result) throw new Error('empty');

    if (transPanel !== panel) return;
    out.classList.remove('is-error');
    out.textContent = result;
  } catch (_) {
    if (transPanel !== panel) return;
    await launchGoogleTranslate(cleanText, out, { fromError: true });
  }
}

// Đóng menu khi chạm ra ngoài hoặc cuộn trang
document.addEventListener('pointerdown', e => {
  if (linePop && !linePop.contains(e.target)) closeLinePop();
}, true);
window.addEventListener('scroll', closeLinePop, true);

function richText(str) {
  str = String(str ?? '');
  const out = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0, m;
  while ((m = re.exec(str))) {
    if (m.index > last) out.push(str.slice(last, m.index));
    out.push(h('strong', {}, m[1]));
    last = re.lastIndex;
  }
  if (last < str.length) out.push(str.slice(last));
  return out;
}

const TITLES = {
  home: 'Bài Kiểm Tra JSON',
  exam: 'Đang làm bài'
};

const STORAGE_KEY = 'qt-exam-data';
const STORAGE_PREV = 'qt-exam-prev';

/* =====================================================================
 * 2. DỮ LIỆU BÀI KIỂM TRA
 * Cấu trúc chuẩn:
 * {
 *   title, description, timeLimitSec,
 *   passages: [{ id, title, content, note, questions: [{ id, topic, question, options[4], answerIndex, hint, explanation }] }],
 *   standaloneQuestions: [{ id, topic, question, options[4], answerIndex, hint, explanation }]
 * }
 * ===================================================================== */
const SAMPLE_EXAM = {
  title: 'Kiểm Tra Đọc Hiểu & Kiến Thức Tổng Hợp',
  description: 'Gồm đoạn văn đọc hiểu và các câu hỏi riêng lẻ (mỗi câu 4 đáp án).',
  timeLimitSec: 0,
  passages: [
    {
      id: 'p-1',
      title: 'Ngủ đủ giấc và hiệu suất học tập',
      content:
        'Nhiều bạn trẻ thường thức khuya làm việc hoặc xem điện thoại rồi ngủ bù vào cuối tuần. ' +
        'Tuy nhiên, việc thiếu ngủ kéo dài làm suy giảm khả năng ghi nhớ ngắn hạn, giảm sự tập trung ' +
        'và khiến phản xạ chậm hơn. Duy trì giờ đi ngủ ổn định giúp não bộ củng cố thông tin đã học trong ngày.',
      note: 'Đọc kỹ đoạn văn để tìm ý về tác hại của thiếu ngủ và lợi ích của giờ ngủ ổn định.',
      questions: [
        {
          id: 'pq-1',
          topic: 'Đọc hiểu',
          question: 'Theo đoạn văn, việc thiếu ngủ kéo dài gây ra tác hại nào?',
          options: [
            'Giảm khả năng ghi nhớ ngắn hạn và tập trung',
            'Tăng sức bền cơ bắp tức thì',
            'Giúp não củng cố thông tin nhanh hơn',
            'Không ảnh hưởng gì đến phản xạ'
          ],
          answerIndex: 0,
          hint: 'Xem câu thứ hai của đoạn văn.',
          explanation: 'Đoạn văn nêu rõ thiếu ngủ kéo dài làm suy giảm khả năng ghi nhớ ngắn hạn, tập trung và phản xạ.'
        },
        {
          id: 'pq-2',
          topic: 'Đọc hiểu',
          question: 'Duy trì giờ đi ngủ ổn định mang lại lợi ích gì cho não bộ?',
          options: [
            'Xóa bớt thông tin thừa không cần thiết',
            'Giúp não bộ củng cố thông tin đã học trong ngày',
            'Thay thế hoàn toàn việc ôn tập',
            'Giúp thức khuya mà không mệt mỏi'
          ],
          answerIndex: 1,
          hint: 'Xem câu cuối cùng của đoạn văn.',
          explanation: 'Câu cuối khẳng định duy trì giờ đi ngủ ổn định giúp não bộ củng cố thông tin đã học trong ngày.'
        }
      ]
    }
  ],
  standaloneQuestions: [
    {
      id: 'sq-1',
      topic: 'Từ vựng',
      question: 'Từ "abandon" trong câu "They had to abandon the plan" gần nghĩa nhất với cụm nào?',
      options: [
        'Give up',
        'Continue',
        'Approve',
        'Measure'
      ],
      answerIndex: 0,
      hint: 'Nghĩa là từ bỏ, ngừng thực hiện.',
      explanation: '"Abandon" (từ bỏ) đồng nghĩa với "give up" trong ngữ cảnh này.'
    },
    {
      id: 'sq-2',
      topic: 'Tư duy logic',
      question: 'Nếu hôm nay là Thứ Sáu, sau 10 ngày nữa là thứ mấy?',
      options: [
        'Thứ Hai',
        'Thứ Tư',
        'Thứ Năm',
        'Chủ Nhật'
      ],
      answerIndex: 0,
      hint: '1 tuần có 7 ngày; 10 ngày = 1 tuần + 3 ngày.',
      explanation: 'Thứ Sáu + 7 ngày là Thứ Sáu tuần sau; thêm 3 ngày nữa là Thứ Hai.'
    }
  ]
};

let examData = null;

// Chuẩn hóa 1 câu hỏi: yêu cầu đúng 4 đáp án và answerIndex hợp lệ (0..3)
function normalizeQuestion(q, fallbackId, passageRef = null) {
  if (!q || typeof q !== 'object') return null;
  const questionText = unescapeNl(q.question || q.prompt || '').trim();
  if (!questionText) return null;

  if (!Array.isArray(q.options) || q.options.length !== 4) {
    throw new Error(`Câu hỏi "${questionText.slice(0, 40)}..." phải có đúng 4 đáp án.`);
  }

  const options = q.options.map(opt => String(opt ?? '').trim());
  if (options.some(opt => !opt)) {
    throw new Error(`Câu hỏi "${questionText.slice(0, 40)}..." có đáp án bị trống.`);
  }

  const ansIdx = Number(q.answerIndex);
  if (!Number.isInteger(ansIdx) || ansIdx < 0 || ansIdx > 3) {
    throw new Error(`Câu hỏi "${questionText.slice(0, 40)}..." có answerIndex không hợp lệ (phải từ 0 đến 3).`);
  }

  return {
    id: String(q.id || fallbackId),
    kind: passageRef ? 'passage' : 'standalone',
    topic: String(q.topic || (passageRef ? 'Đọc hiểu' : 'Câu hỏi riêng')),
    question: questionText,
    options,
    answerIndex: ansIdx,
    hint: String(q.hint || '').trim(),
    explanation: unescapeNl(q.explanation || '').trim(),
    passage: passageRef
  };
}

// Kiểm tra và chuẩn hóa toàn bộ bài kiểm tra JSON
function normalizeExam(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('File JSON bài kiểm tra phải là một object { passages, standaloneQuestions, ... }.');
  }

  const rawPassages = Array.isArray(raw.passages) ? raw.passages : [];
  const rawStandalone = Array.isArray(raw.standaloneQuestions) ? raw.standaloneQuestions : [];

  const passages = [];
  const allQuestions = [];

  rawPassages.forEach((p, pIdx) => {
    if (!p || typeof p !== 'object') return;
    const content = unescapeNl(p.content || p.text || '').trim();
    if (!content) {
      throw new Error(`Đoạn văn thứ ${pIdx + 1} thiếu nội dung "content".`);
    }

    const pObj = {
      id: String(p.id || `passage-${pIdx + 1}`),
      title: String(p.title || `Đoạn văn ${pIdx + 1}`).trim(),
      content,
      note: String(p.note || '').trim()
    };

    const pQs = Array.isArray(p.questions) ? p.questions : [];
    const normalizedPQs = pQs
      .map((q, qIdx) => normalizeQuestion(q, `p${pIdx + 1}-q${qIdx + 1}`, pObj))
      .filter(Boolean);

    if (!normalizedPQs.length) {
      throw new Error(`Đoạn văn "${pObj.title}" cần ít nhất 1 câu hỏi.`);
    }

    passages.push({ ...pObj, questionCount: normalizedPQs.length });
    allQuestions.push(...normalizedPQs);
  });

  const standaloneQuestions = rawStandalone
    .map((q, qIdx) => normalizeQuestion(q, `sq-${qIdx + 1}`, null))
    .filter(Boolean);

  allQuestions.push(...standaloneQuestions);

  if (!allQuestions.length) {
    throw new Error('Bài kiểm tra chưa có câu hỏi hợp lệ nào (cần có trong "passages" hoặc "standaloneQuestions").');
  }

  const timeLimitSec = Math.max(0, Number(raw.timeLimitSec) || 0);

  return {
    title: String(raw.title || 'Bài kiểm tra tự tạo').trim(),
    description: String(raw.description || '').trim(),
    timeLimitSec,
    passages,
    standaloneQuestions,
    questions: allQuestions
  };
}

function commitExam(next, source) {
  const prev = examData;
  examData = next;
  let ok = true;
  try {
    if (prev) localStorage.setItem(STORAGE_PREV, JSON.stringify(prev));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ exam: examData, source }));
  } catch (_) {
    ok = false;
  }
  refreshHome();
  document.dispatchEvent(new Event('examchange'));
  return ok;
}

function setExam(raw, source) {
  const next = normalizeExam(raw);
  if (examData && !confirm('Thay bài kiểm tra hiện tại bằng bộ đề mới?')) {
    throw new Error('Đã giữ nguyên bài kiểm tra cũ.');
  }
  if (!commitExam(next, source)) {
    alert('Trình duyệt không cho lưu trữ cục bộ. Đề sẽ mất khi đóng trang.');
  }
  return next.questions.length;
}

function loadSavedExam() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.exam) {
      examData = normalizeExam(saved.exam);
      return saved.source || 'saved';
    }
  } catch (_) {}
  return null;
}

function msg(text, cls = '') {
  const el = $('#load-msg');
  if (!el) return;
  el.textContent = text;
  el.className = 'vc-msg' + (cls ? ' vc-' + cls : '');
}

/* =====================================================================
 * 2b. CÂU HỎI ĐÃ LƯU
 * Lưu vào localStorage (qt-saved-questions) kèm đủ nội dung câu hỏi,
 * nên vẫn xem lại được dù sau đó bạn nạp đề khác.
 * ===================================================================== */
const SAVED_KEY = 'qt-saved-questions';

function loadSavedList() {
  try {
    const list = JSON.parse(localStorage.getItem(SAVED_KEY));
    return Array.isArray(list) ? list : [];
  } catch (_) {
    return [];
  }
}

let savedList = loadSavedList();

function persistSaved() {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(savedList));
    return true;
  } catch (_) {
    return false;
  }
}

const questionKey = q => `${q.kind}::${q.question}`;
const isSaved = q => savedList.some(s => s.key === questionKey(q));

function updateSavedButton() {
  const btn = $('#btn-saved');
  if (btn) {
    btn.textContent = savedList.length
      ? `Làm lại những câu đã lưu (${savedList.length})`
      : 'Làm lại những câu đã lưu';
    btn.disabled = !savedList.length;
  }
}

// Bật/tắt trạng thái lưu của 1 câu. Trả về { saved, ok }
function toggleSaved(q) {
  const key = questionKey(q);
  const i = savedList.findIndex(s => s.key === key);
  let saved;
  if (i >= 0) {
    savedList.splice(i, 1);
    saved = false;
  } else {
    savedList.push({
      key,
      savedAt: Date.now(),
      examTitle: examData?.title || '',
      kind: q.kind,
      topic: q.topic,
      question: q.question,
      options: [...q.options],
      answerIndex: q.answerIndex,
      hint: q.hint,
      explanation: q.explanation,
      passage: q.passage
        ? { title: q.passage.title, content: q.passage.content, note: q.passage.note }
        : null
    });
    saved = true;
  }
  const ok = persistSaved();
  updateSavedButton();
  return { saved, ok };
}

/* =====================================================================
 * 3. TẢI BÀI KIỂM TRA TỪ GIST / LINK
 * ===================================================================== */
async function fetchExamFromUrl(url) {
  url = url.trim();
  const gistMatch = url.match(/gist\.github\.com\/(?:[^/]+\/)?([0-9a-f]{20,})/i);

  if (gistMatch && !/gist\.githubusercontent\.com/.test(url)) {
    const res = await fetch('https://api.github.com/gists/' + gistMatch[1]);
    if (!res.ok) throw new Error('Không tìm thấy Gist (lỗi ' + res.status + ').');
    const g = await res.json();
    const files = Object.values(g.files || {});
    const target = files.find(f => /\.json$/i.test(f.filename)) || files[0];
    if (!target) throw new Error('Gist không có file nào.');
    if (target.truncated) {
      const rawRes = await fetch(target.raw_url);
      return parseExamJson(await rawRes.text());
    }
    return parseExamJson(target.content);
  }

  const res = await fetch(url);
  if (!res.ok) throw new Error('Không tải được file từ liên kết.');
  return parseExamJson(await res.text());
}

/* =====================================================================
 * 4. TRANG CHỦ & BỘ LỌC
 * ===================================================================== */
function questionsByKind() {
  if (!examData) return [];
  const mode = $('#filter-kind')?.value || 'all';
  if (mode === 'passage') return examData.questions.filter(q => q.kind === 'passage');
  if (mode === 'standalone') return examData.questions.filter(q => q.kind === 'standalone');
  return examData.questions;
}

// Lọc theo dạng câu hỏi, sau đó theo chủ đề ('' = tất cả)
function getFilteredQuestions() {
  const topic = $('#filter-topic')?.value || '';
  const list = questionsByKind();
  return topic ? list.filter(q => q.topic.trim() === topic) : list;
}

// Chỉ liệt kê các chủ đề có trong dạng câu hỏi đang chọn
function fillTopicFilter() {
  const select = $('#filter-topic');
  if (!select) return;
  const current = select.value;
  const topics = [...new Set(questionsByKind().map(q => q.topic.trim()))];
  select.replaceChildren(
    h('option', { value: '' }, 'Tất cả chủ đề'),
    ...topics.map(t => h('option', { value: t }, t)));
  select.value = topics.includes(current) ? current : '';
}

$('#filter-kind')?.addEventListener('change', fillTopicFilter);

function refreshHome() {
  fillTopicFilter();
  const info = $('#deck-info');
  if (!info) return;

  if (!examData) {
    info.textContent = 'Chưa có bài kiểm tra nào. Hãy tải JSON, dán link Gist hoặc dùng đề mẫu.';
    return;
  }

  const pCount = examData.passages.length;
  const pQCount = examData.questions.filter(q => q.kind === 'passage').length;
  const sQCount = examData.standaloneQuestions.length;

  info.textContent =
    `${examData.title} — Tổng ${examData.questions.length} câu ` +
    `(${pCount} đoạn văn / ${pQCount} câu đọc hiểu, ${sQCount} câu riêng lẻ).`;
}

$('#btn-gist')?.addEventListener('click', async () => {
  const url = ($('#gist-url')?.value || '').trim();
  if (!url) return msg('Chưa có bài thi', 'err');
  msg('Đang tải đề kiểm tra...');
  try {
    const raw = await fetchExamFromUrl(url);
    const total = setExam(raw, url);
    msg(`Đã nạp đề thành công (${total} câu hỏi).`, 'ok');
  } catch (err) {
    msg(err instanceof SyntaxError ? 'Nội dung không phải JSON hợp lệ.' : err.message, 'err');
  }
});

$('#btn-file')?.addEventListener('click', () => $('#file-input')?.click());

$('#file-input')?.addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const raw = parseExamJson(await file.text());
    const total = setExam(raw, file.name);
    msg(`Đã nạp ${total} câu hỏi từ "${file.name}".`, 'ok');
  } catch (err) {
    msg(err instanceof SyntaxError ? 'File không đúng định dạng JSON.' : err.message, 'err');
  }
  e.target.value = '';
});

$('#btn-sample')?.addEventListener('click', () => {
  try {
    const total = setExam(SAMPLE_EXAM, 'sample');
    msg(`Đã nạp đề mẫu (${total} câu hỏi).`, 'ok');
  } catch (err) {
    msg(err.message, 'err');
  }
});

/* =====================================================================
 * 5. ĐIỀU HƯỚNG MÀN HÌNH
 * ===================================================================== */
let cleanup = null;
// Bộ câu hỏi chạy riêng (vd: làm lại những câu đã sai), dùng 1 lần rồi xóa
let pendingRun = null;

function showScreen(name) {
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
  document.querySelectorAll('.vc-screen').forEach(s => { s.hidden = true; });
  const target = $('#screen-' + name);
  if (target) target.hidden = false;

  const backBtn = $('#btn-back');
  if (backBtn) backBtn.hidden = name === 'home';

  const titleEl = $('#app-title');
  if (titleEl) titleEl.textContent = TITLES[name] || 'Bài Kiểm Tra JSON';

  if (name === 'exam') {
    const box = $('#exam-box');
    const run = pendingRun;
    pendingRun = null;
    const qs = run ? run.questions : getFilteredQuestions();
    if (!examData || !qs.length) {
      box.replaceChildren(
        h('div', { class: 'pomodoro-timer' },
          h('h2', {}, 'Chưa có câu hỏi phù hợp'),
          h('p', { class: 'vc-msg' }, 'Hãy nạp file JSON hoặc đổi bộ lọc loại câu hỏi ở trang chủ.'),
          h('button', { class: 'vc-primary', onclick: () => history.back() }, 'Quay lại')
        )
      );
      return;
    }
    cleanup = initExam(box, qs, run ? 0 : examData.timeLimitSec, { retry: !!run, label: run?.label || '' }) || null;
  }
}

document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (go) {
    history.pushState({ screen: go.dataset.go }, '');
    showScreen(go.dataset.go);
  }
  if (e.target.closest('#btn-back')) {
    history.back();
  }
});

// Làm bài lại chỉ với các câu đã lưu
function startSavedRun() {
  if (!savedList.length) return;
  pendingRun = {
    label: 'Làm lại câu đã lưu',
    questions: savedList.map(({ key, savedAt, examTitle, ...q }) => ({ ...q, passage: q.passage ? { ...q.passage } : null }))
  };
  history.pushState({ screen: 'exam' }, '');
  showScreen('exam');
}

$('#btn-saved')?.addEventListener('click', startSavedRun);

window.addEventListener('popstate', e => {
  showScreen(e.state?.screen || 'home');
});

/* =====================================================================
 * 6. HỘP THOẠI & SAO CHÉP
 * ===================================================================== */
function alertBox(text) {
  return new Promise(resolve => {
    const d = $('#vc-dlg');
    if (!d || !d.showModal) {
      alert(text);
      return resolve();
    }
    $('#vc-dlg-text').textContent = text;
    d.showModal();
    $('#vc-dlg-ok')?.focus();
    d.addEventListener('close', resolve, { once: true });
  });
}

$('#vc-dlg-ok')?.addEventListener('click', () => $('#vc-dlg')?.close());

async function notify(text) {
  if (typeof window.showPopup === 'function') {
    await window.showPopup(text);
  } else {
    await alertBox(text);
  }
}

function formatQuestionCopy(item, revealed) {
  const lines = [];
  if (item.passage) {
    lines.push(`[Đoạn văn: ${item.passage.title}]`, stripBold(item.passage.content), '');
  }
  lines.push(`Câu hỏi: ${stripBold(item.question)}`);
  item.shuffledOptions.forEach((opt, idx) => {
    lines.push(`${String.fromCharCode(65 + idx)}. ${opt.text}`);
  });
  if (revealed) {
    const rightOpt = item.shuffledOptions.find(o => o.isCorrect);
    if (rightOpt) lines.push(`Đáp án đúng: ${rightOpt.text}`);
    if (item.explanation) lines.push(`Giải thích: ${stripBold(item.explanation)}`);
  }
  return lines.join('\n');
}

async function copyText(text, btn) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (_) {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    try { ok = document.execCommand('copy'); } catch (_) {}
    ta.remove();
  }
  const old = btn.dataset.label || btn.textContent;
  btn.dataset.label = old;
  btn.textContent = ok ? 'Đã sao chép!' : 'Không sao chép được';
  setTimeout(() => { btn.textContent = old; }, 1300);
}

/* =====================================================================
 * 7. CHẾ ĐỘ LÀM BÀI KIỂM TRA
 * Mỗi câu: 4 đáp án (1 đúng, 3 sai), tối đa 3 lượt chọn (2 lần thử lại),
 * hỗ trợ 50/50, gợi ý, không biết, nút Lùi/Tiếp và lớp nổi "Xem thêm".
 * ===================================================================== */
function initExam(box, baseQuestions, timeLimitSec = 0, opts = {}) {
  const shouldShuffle = $('#shuffle-questions')?.checked ?? true;
  const qs = (shouldShuffle ? shuffle(baseQuestions) : [...baseQuestions]).map(q => {
    const taggedOptions = q.options.map((text, idx) => ({
      text,
      isCorrect: idx === q.answerIndex
    }));
    return {
      ...q,
      shuffledOptions: shuffle(taggedOptions)
    };
  });

  const MAX_TRIES = 3;
  // Lưu trạng thái từng câu để khi bấm Lùi / Tiếp không bị mất tiến độ
  const states = qs.map(() => ({
    tries: 0,
    locked: false,      // true khi đã xong câu (đúng, hết lượt hoặc bấm Tôi không biết)
    isOk: null,         // true = đúng, false = sai/bỏ qua, null = chưa xong
    statusText: '',
    wrongIndices: [],   // các index đáp án đã chọn sai
    goneIndices: [],    // các index đáp án bị loại bởi 50/50
    used5050: false,
    hintShown: false,
    scored: false       // tránh cộng điểm 2 lần hoặc push trùng vào wrong
  }));

  let idx = 0;
  let score = 0;
  let left5050 = 3;
  const wrong = [];
  let remainingSec = timeLimitSec > 0 ? timeLimitSec : 0;
  let timerId = null;
  let overviewOverlay = null;

  const formatClock = sec => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (timeLimitSec > 0) {
    timerId = setInterval(() => {
      remainingSec--;
      const clockEl = $('#qt-timer');
      if (clockEl) clockEl.textContent = ` · ${formatClock(Math.max(0, remainingSec))}`;
      if (remainingSec <= 0) {
        clearInterval(timerId);
        timerId = null;
        closeOverview();
        finish(true);
      }
    }, 1000);
  }

  function closeOverview() {
    if (overviewOverlay) {
      overviewOverlay.remove();
      overviewOverlay = null;
    }
  }

  function goTo(nextIdx) {
    if (nextIdx < 0 || nextIdx >= qs.length) return;
    closeOverview();
    idx = nextIdx;
    draw();
  }

  // Mở lớp nổi phía trên chứa toàn bộ bảng câu hỏi (báo vàng câu chưa làm)
  function openOverview() {
    closeOverview();
    const unansweredCount = states.filter(s => !s.locked).length;

    const cells = qs.map((_, i) => {
      const st = states[i];
      const isCurrent = i === idx;

      let bg = '#fef08a';       // Vàng: chưa làm xong
      let color = '#854d0e';
      let border = '1.5px solid #eab308';

      if (st.locked) {
        if (st.isOk) {
          bg = '#dcfce7';       // Xanh lá: đúng
          color = '#166534';
          border = '1.5px solid #22c55e';
        } else {
          bg = '#fee2e2';       // Đỏ: sai / bỏ qua
          color = '#991b1b';
          border = '1.5px solid #ef4444';
        }
      }

      if (isCurrent) {
        border = '2px solid #2563eb';
      }

      return h(
        'button',
        {
          type: 'button',
          title: `Câu ${i + 1}${st.locked ? (st.isOk ? ' (Đã đúng)' : ' (Chưa đúng)') : ' (Chưa làm)'}`,
          style: [
            'min-width:38px',
            'height:38px',
            'padding:0 6px',
            'border-radius:8px',
            'font-weight:600',
            'font-size:14px',
            'cursor:pointer',
            `background:${bg}`,
            `color:${color}`,
            `border:${border}`,
            isCurrent ? 'box-shadow:0 0 0 2px rgba(37,99,235,0.25)' : ''
          ].join(';'),
          onclick: () => goTo(i)
        },
        String(i + 1)
      );
    });

    const modalCard = h(
      'div',
      {
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Danh sách câu hỏi',
        style: [
          'width:min(520px, 92vw)',
          'max-height:80vh',
          'overflow-y:auto',
          'background:#fff',
          'border-radius:14px',
          'padding:0 16px 16px',
          'box-shadow:0 12px 32px rgba(0,0,0,0.28)',
          'text-align:left'
        ].join(';'),
        onclick: e => e.stopPropagation()
      },
      h(
        'div',
        { style: 'display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;z-index:1;background:#fff;padding:16px 0 10px' },
        h(
          'strong',
          { style: 'font-size:16px' },
          unansweredCount > 0 ? `Danh sách câu (Chưa làm: ${unansweredCount}/${qs.length})` : 'Đã hoàn thành tất cả câu!'
        ),
        h(
          'button',
          {
            type: 'button',
            'aria-label': 'Đóng',
            style: 'padding:4px 10px;font-size:18px;line-height:1',
            onclick: closeOverview
          },
          '×'
        )
      ),
      h(
        'div',
        { style: 'display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:#555;margin-bottom:12px' },
        h('span', {}, '🟨 Chưa làm'),
        h('span', {}, '🟩 Đã đúng'),
        h('span', {}, '🟥 Sai / Bỏ qua')
      ),
      h(
        'div',
        { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px' },
        cells
      ),
      h(
        'div',
        { style: 'display:flex;justify-content:flex-end;gap:8px' },
        h('button', { type: 'button', onclick: closeOverview }, 'Đóng'),
        h(
          'button',
          {
            type: 'button',
            class: 'vc-primary',
            style: 'width:auto;padding:8px 14px',
            onclick: () => {
              const left = states.filter(s => !s.locked).length;
              if (left > 0 && !confirm(`Bạn vẫn còn ${left} câu chưa làm. Vẫn muốn nộp bài và xem kết quả?`)) {
                return;
              }
              closeOverview();
              finish(false);
            }
          },
          'Nộp bài'
        )
      )
    );

    overviewOverlay = h(
      'div',
      {
        style: [
          'position:fixed',
          'inset:0',
          'z-index:9999',
          'background:rgba(15, 23, 42, 0.5)',
          'display:flex',
          'align-items:center',
          'justify-content:center',
          'padding:16px'
        ].join(';'),
        onclick: closeOverview
      },
      modalCard
    );

    document.body.append(overviewOverlay);
  }

  // Thanh điều hướng gọn: Lùi | Xem thêm (báo vàng nếu còn câu chưa làm) | Tiếp
  function renderNavBar() {
    const unansweredCount = states.filter(s => !s.locked).length;
    const moreBtnStyle = unansweredCount > 0
      ? 'background:#fef08a;color:#854d0e;border:1.5px solid #eab308;font-weight:600'
      : '';

    return h(
      'div',
      {
        style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin:10px 0 14px'
      },
      h(
        'button',
        {
          type: 'button',
          disabled: idx === 0,
          onclick: () => goTo(idx - 1)
        },
        h('span', { role: 'img', 'aria-label': 'Câu trước', style: 'display:inline-block;width:10px;height:10px;border:solid currentColor;border-width:2px 2px 0 0;transform:rotate(-135deg)' })
      ),
      h(
        'button',
        {
          type: 'button',
          style: moreBtnStyle,
          title: 'Mở bảng danh sách các câu hỏi',
          onclick: openOverview
        },
        unansweredCount > 0 ? `Xem thêm ${unansweredCount} câu đang làm` : 'Xem thêm'
      ),
      idx < qs.length - 1
        ? h(
            'button',
            {
              type: 'button',
              onclick: () => goTo(idx + 1)
            },
            h('span', { role: 'img', 'aria-label': 'Câu tiếp', style: 'display:inline-block;width:10px;height:10px;border:solid currentColor;border-width:2px 2px 0 0;transform:rotate(45deg)' })
          )
        : h(
            'button',
            {
              type: 'button',
              class: 'vc-primary',
              style: 'width:auto;padding:8px 14px',
              onclick: () => {
                const left = states.filter(s => !s.locked).length;
                if (left > 0 && !confirm(`Bạn vẫn còn ${left} câu chưa làm. Vẫn muốn nộp bài và xem kết quả?`)) {
                  openOverview();
                  return;
                }
                finish(false);
              }
            },
            'Nộp bài'
          )
    );
  }

  function draw() {
    const item = qs[idx];
    const st = states[idx];
    const correctOpt = item.shuffledOptions.find(o => o.isCorrect);

    const fb = h('div', { class: 'vc-fb' });
    const hintBox = h('div', { class: 'vc-hintbox', hidden: !st.hintShown });
    if (st.hintShown) {
      hintBox.textContent = item.hint || 'Câu hỏi này chưa có gợi ý.';
    }

    const optionButtons = item.shuffledOptions.map((opt, oIdx) => {
      const label = `${String.fromCharCode(65 + oIdx)}. ${opt.text}`;
      const isWrongPicked = st.wrongIndices.includes(oIdx);
      const isGone = st.goneIndices.includes(oIdx);
      const isRightRevealed = st.locked && opt.isCorrect;

      return h(
        'button',
        {
          class: [
            'vc-opt',
            isWrongPicked ? 'vc-wrong' : '',
            isGone ? 'vc-gone' : '',
            isRightRevealed ? 'vc-right' : ''
          ].filter(Boolean).join(' '),
          disabled: st.locked || isWrongPicked || isGone,
          onclick: e => handlePick(opt, oIdx, e.currentTarget)
        },
        label
      );
    });

    const b5050 = h(
      'button',
      {
        onclick: () => {
          if (st.locked || st.used5050 || left5050 <= 0) return;
          const candidateIndices = item.shuffledOptions
            .map((o, i) => ({ o, i }))
            .filter(({ o, i }) => !o.isCorrect && !st.wrongIndices.includes(i) && !st.goneIndices.includes(i))
            .map(({ i }) => i);

          shuffle(candidateIndices).slice(0, 2).forEach(i => {
            st.goneIndices.push(i);
            optionButtons[i].disabled = true;
            optionButtons[i].classList.add('vc-gone');
          });
          st.used5050 = true;
          left5050--;
          b5050.textContent = `50/50 (${left5050})`;
          b5050.disabled = true;
        },
        disabled: st.locked || st.used5050 || left5050 <= 0
      },
      `50/50 (${left5050})`
    );

    const bHint = h(
      'button',
      {
        disabled: st.locked || st.hintShown,
        onclick: () => {
          st.hintShown = true;
          hintBox.textContent = item.hint || 'Câu hỏi này chưa có gợi ý.';
          hintBox.hidden = false;
          bHint.disabled = true;
        }
      },
      'Gợi ý'
    );

    const bDunno = h(
      'button',
      {
        disabled: st.locked,
        onclick: () => {
          if (st.locked) return;
          if (!st.scored) {
            st.scored = true;
            wrong.push(item);
          }
          reveal('Không sao, cùng xem đáp án đúng nhé.', false);
        }
      },
      'Tôi không biết'
    );

    const saveBtns = [];
    function makeSaveBtn(style = '') {
      const btn = h('button', {
        class: 'vc-copy',
        style,
        onclick: async () => {
          const r = toggleSaved(item);
          setSaveLabel();
          if (!r.ok) await notify('Trình duyệt không cho lưu trữ cục bộ. Câu đã lưu sẽ mất khi đóng trang.');
        }
      }, '');
      saveBtns.push(btn);
      btn.textContent = isSaved(item) ? 'Đã lưu - bấm để bỏ lưu' : 'Lưu câu này';
      return btn;
    }

    function setSaveLabel() {
      const label = isSaved(item) ? 'Đã lưu - bấm để bỏ lưu' : 'Lưu câu này';
      saveBtns.forEach(b => { b.textContent = label; });
    }

    function renderFeedbackSheet() {
      fb.replaceChildren(
        h(
          'div',
          { class: 'vc-sheet ' + (st.isOk ? 'vc-sheet-ok' : 'vc-sheet-bad') },
          h(
            'div',
            { class: 'vc-sheet-body', role: 'status' },
            h('strong', {}, st.statusText),
            !st.isOk && h('div', {}, 'Đáp án đúng: ' + correctOpt.text),
            item.explanation && h('div', { class: 'vc-note', style: 'margin-top:6px;white-space:pre-line' }, 'Giải thích: ', richText(item.explanation))
          ),
          makeSaveBtn('width:100%;margin-bottom:8px'),
          h(
            'button',
            {
              class: 'vc-primary',
              onclick: () => {
                if (idx < qs.length - 1) {
                  goTo(idx + 1);
                } else {
                  const left = states.filter(s => !s.locked).length;
                  if (left > 0 && !confirm(`Bạn vẫn còn ${left} câu chưa làm. Vẫn muốn xem kết quả?`)) {
                    openOverview();
                    return;
                  }
                  finish(false);
                }
              }
            },
            idx === qs.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'
          )
        )
      );
    }

    function reveal(statusText, isOk) {
      st.locked = true;
      st.isOk = isOk;
      st.statusText = statusText;
      [...optionButtons, b5050, bHint, bDunno].forEach(b => { b.disabled = true; });
      optionButtons.forEach((btn, i) => {
        if (item.shuffledOptions[i].isCorrect) {
          btn.classList.add('vc-right');
        }
      });
      renderFeedbackSheet();
      // Cập nhật lại số câu chưa làm trên nút "Xem thêm"
      const navWrap = $('#qt-nav-wrap');
      if (navWrap) navWrap.replaceChildren(renderNavBar());
    }

    async function handlePick(opt, oIdx, btn) {
      if (st.locked) return;

      if (opt.isCorrect) {
        if (!st.scored) {
          st.scored = true;
          if (st.tries === 0) {
            score++;
            reveal('Chính xác!', true);
          } else {
            wrong.push(item);
            reveal('Đúng rồi! Vì đã thử lại nên câu này không tính điểm.', true);
          }
        }
        return;
      }

      st.tries++;
      if (!st.wrongIndices.includes(oIdx)) st.wrongIndices.push(oIdx);
      btn.disabled = true;
      btn.classList.add('vc-wrong');

      if (st.tries >= MAX_TRIES) {
        if (!st.scored) {
          st.scored = true;
          wrong.push(item);
        }
        reveal('Hết lượt thử lại.', false);
      }
    }

    const passageBlock = item.passage
      ? h(
          'article',
          { class: 'pomodoro-timer', style: 'margin-bottom:14px;text-align:left' },
          h('div', { class: 'vc-tag', style: 'margin-bottom:6px' }, 'Đoạn văn đọc hiểu'),
          h('h3', { style: 'margin:0 0 8px' }, item.passage.title),
          h('div', { style: 'line-height:1.6;margin:0' }, richLines(item.passage.content, { box: false })),
          item.passage.note && h('p', { class: 'vc-note', style: 'margin-top:8px' }, item.passage.note)
        )
      : null;

    const doneCount = states.filter(s => s.locked).length;

    box.replaceChildren(
      h(
        'div',
        { class: 'vc-meta' },
        h('span', {}, `${opts.label ? opts.label + ' · ' : ''}Câu ${idx + 1}/${qs.length} · ${item.topic}`),
        h(
          'span',
          {},
          `Điểm: ${score}`,
          timeLimitSec > 0 ? h('span', { id: 'qt-timer', style: 'margin-left:10px' }, ` · ${formatClock(Math.max(0, remainingSec))}`) : null
        )
      ),
      h('div', { class: 'vc-bar' }, h('i', { style: `width:${(doneCount / qs.length) * 100}%` })),
      h('div', { id: 'qt-nav-wrap' }, renderNavBar()),
      passageBlock || '', // replaceChildren sẽ in chữ "null" nếu nhận null
      h('div', { class: 'vc-q', style: 'text-align:left' }, richLines(item.question)),
      h('div', { class: 'vc-opts' }, optionButtons),
      h(
        'button',
        {
          class: 'vc-copy',
          title: 'Sao chép đề và các đáp án',
          style: 'margin-top:8px',
          onclick: e => copyText(formatQuestionCopy(item, st.locked), e.currentTarget)
        },
        'Sao chép'
      ),
      h('hr', { style: 'border:0;border-top:1px solid #ccc;margin:16px 0' }),
      h('div', { class: 'vc-tools' }, b5050, bHint, bDunno),
      hintBox,
      fb
    );

    if (st.locked) {
      renderFeedbackSheet();
    }
  }

  function finish(isTimeout) {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    closeOverview();

    // Những câu chưa làm khi nộp bài / hết giờ cũng tính vào danh sách cần ôn lại
    qs.forEach((q, i) => {
      if (!states[i].locked && !wrong.includes(q)) {
        wrong.push(q);
      }
    });

    const wrongList = [...new Set(wrong)];
    box.replaceChildren(
      h(
        'div',
        { class: 'pomodoro-timer vc-result' },
        h('h2', {}, isTimeout ? 'Hết giờ làm bài!' : (opts.label ? 'Hoàn thành phần ' + opts.label.toLowerCase() : 'Hoàn thành bài kiểm tra')),
        h('div', { class: 'vc-score' }, `${score}/${qs.length}`),
        wrongList.length
          ? h(
              'p',
              { class: 'vc-msg' },
              'Cần ôn lại: ' + wrongList.map(w => stripBold(w.question)).join(' | ')
            )
          : h('p', { class: 'vc-msg vc-ok' }, opts.retry
              ? 'Tuyệt vời! Bạn đã trả lời đúng ngay lần đầu tất cả các câu này.'
              : 'Đỉnh chóp! Bạn trả lời đúng ngay lần đầu tất cả câu hỏi.'),
        h(
          'div',
          { class: 'vc-row', style: 'margin-top:12px;flex-wrap:wrap' },
          wrongList.length
            ? h('button', {
                class: 'vc-primary',
                onclick: () => {
                  pendingRun = { questions: wrongList, label: 'Làm lại câu sai' };
                  showScreen('exam');
                }
              }, `Làm lại những câu đã sai / chưa làm (${wrongList.length})`)
            : null,
          h('button', { class: wrongList.length ? '' : 'vc-primary', onclick: () => showScreen('exam') }, 'Làm lại toàn bộ'),
          h('button', { onclick: () => history.back() }, 'Về trang chủ')
        )
      )
    );
  }

  draw();
  return () => {
    if (timerId) clearInterval(timerId);
    closeOverview();
  };
}

/* =====================================================================
 * 8. KHỞI ĐỘNG
 * ===================================================================== */
function extractHashUrl() {
  let rawHash = location.hash.replace(/^#/, '').trim();
  if (!rawHash) return '';
  try {
    rawHash = decodeURIComponent(rawHash).trim();
  } catch (_) {}

  // Nếu người dùng viết thiếu https:// cho link github/gist
  if (/^(gist\.github\.com|gist\.githubusercontent\.com|raw\.githubusercontent\.com)\//i.test(rawHash)) {
    rawHash = 'https://' + rawHash;
  }

  return /^https?:\/\/\S+$/i.test(rawHash) ? rawHash : '';
}

function fillUrlFromHash({ autoLoad = false } = {}) {
  const url = extractHashUrl();
  if (!url) return;

  const input = $('#gist-url');
  if (!input) return;

  if (input.value.trim() !== url) {
    input.value = url;
  }

  if (autoLoad) {
    $('#btn-gist')?.click();
  } else {
    msg('Đã tự điền link từ #. Bấm "Tải bài học" để nạp đề.', 'ok');
  }
}

function startQuizApp() {
  const loadedSource = loadSavedExam();
  refreshHome();
  updateSavedButton();
  if (loadedSource) msg('Đã khôi phục bài kiểm tra đã lưu.', 'ok');

  fillUrlFromHash({ autoLoad: false });
  window.addEventListener('hashchange', () => fillUrlFromHash({ autoLoad: false }));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startQuizApp, { once: true });
} else {
  startQuizApp();
}

})();