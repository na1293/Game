/* =====================================================================
 * vocab-sprint.js
 *
 * TÓM TẮT CODE:
 * 
 * MỤC LỤC
 *   1. Tiện ích chung
 *   2. Dữ liệu bộ từ (kiểm tra, lưu, khôi phục)
 *   3. Tải bộ từ từ Gist
 *   // Các màn hình
 *   4. Trang chủ
 *   5. Điều hướng giữa các màn hình
 *   6. Hộp thoại và sao chép
 *   7. Chế độ Flashcard
 *   8. Chế độ Quiz
 *   9. Chế độ Nhập từ
 *  10. Khởi động ứng dụng
 *
 * # HỌC QUA DANH SÁCH (bảng Từ | Nghĩa) KHÔNG nằm trong file này.
 * # Xem file: vocab-list.js  (nạp SAU vocab-sprint.js)
 * # File này chỉ khai báo tiêu đề (TITLES.list) và gọi window.initList (mục 5).
 *
 * Toàn bộ code nằm trong một hàm tự gọi IIFE để biến không lọt ra ngoài.
 * ===================================================================== */
(() => {
'use strict';


/* =====================================================================
 * 1. TIỆN ÍCH CHUNG
 * ===================================================================== */

// Viết tắt của querySelector. VD: $('#btn-back')
// Dùng để khai báo cho magic link
const $ = (s, r = document) => r.querySelector(s);

// Xáo trộn mảng (thuật toán Fisher-Yates), trả về bản sao, không sửa mảng gốc
const shuffle = a => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Tạo phần tử an toàn: nội dung từ vựng luôn đi qua textContent
//   tag   : tên thẻ HTML
//   props : class, onclick..., thuộc tính khác
//   kids  : phần tử con hoặc chuỗi null/false bị bỏ qua
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat())
    if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}

// Bỏ phần loại từ trong ngoặc "(v)", "(idiom)", dấu câu, hoa/thường, khoảng trắng thừa
const clean = s => s.toLowerCase()
  .replace(/\([^)]*\)/g, ' ')
  .replace(/[^\p{L}\p{N}+\s']/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

/* ---------------------------------------------------------------------
 * CHẤM ĐÁP ÁN LINH HOẠT
 * Một đáp án chuẩn được "bung" thành nhiều dạng chấp nhận được:
 *   - Dấu "+" và ký tự đặc biệt: bỏ qua      "help + sb + V"  ~ "help sb v"
 *   - Phần trong ngoặc là tùy chọn:          "help sb (to) V" ~ "help sb V" ~ "help sb to V"
 *   - "/", "or", "hoặc" = chọn 1 trong 2 vế: "được kỳ vọng / mong đợi sẽ làm gì"
 *       ~ "được kỳ vọng sẽ làm gì" ~ "được mong đợi sẽ làm gì"
 *     (gõ cả hai vế liền nhau cũng được)
 * Dùng chung được cho mọi chế độ: window.VocabMatch.matches(gõ_vào, đáp_án)
 * ------------------------------------------------------------------- */
const ALT_WORDS = new Set(['/', 'or', 'hoặc']);
const MAX_VARIANTS = 300;
const MAX_ALT_WIDTH = 6; // số từ tối đa của mỗi vế quanh dấu "/"

// Chuẩn hóa 1 dạng: hoa/thường, bỏ "+" và ký tự đặc biệt, gộp khoảng trắng
const looseClean = s => s.toLowerCase().normalize('NFC')
  .replace(/[’‘`´]/g, "'")
  .replace(/[^\p{L}\p{N}\s']/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

// "(to)" -> có hoặc không có
function expandParens(s, out = new Set()) {
  const m = s.match(/\(([^)]*)\)/);
  if (!m || out.size >= MAX_VARIANTS) { out.add(s); return out; }
  const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length);
  expandParens(before + ' ' + m[1] + ' ' + after, out); // giữ nội dung ngoặc
  expandParens(before + ' ' + after, out);              // bỏ nội dung ngoặc
  return out;
}

// Bung các vế "A / B" thành từng phương án, vế rộng 1..MAX_ALT_WIDTH từ
function expandAlts(words, out = new Set()) {
  const k = words.findIndex(w => ALT_WORDS.has(w));
  if (k < 0 || out.size >= MAX_VARIANTS) { out.add(words.join(' ')); return out; }
  // Dạng nguyên văn: bỏ "/" nhưng giữ "or"/"hoặc" như từ thường
  out.add(words.filter(w => w !== '/').join(' '));
  let nextSep = words.findIndex((w, j) => j > k && ALT_WORDS.has(w));
  if (nextSep < 0) nextSep = words.length;
  for (let wl = 1; wl <= Math.min(MAX_ALT_WIDTH, k); wl++) {
    for (let wr = 1; wr <= Math.min(MAX_ALT_WIDTH, nextSep - k - 1); wr++) {
      const before = words.slice(0, k - wl), left = words.slice(k - wl, k);
      const right = words.slice(k + 1, k + 1 + wr), after = words.slice(k + 1 + wr);
      expandAlts([...before, ...left, ...after], out);
      expandAlts([...before, ...right, ...after], out);
    }
  }
  return out;
}

// Tập các dạng được chấp nhận của một đáp án chuẩn
function answerKeys(expected) {
  const keys = new Set();
  for (const v of expandParens(String(expected).toLowerCase())) {
    const spaced = v.replace(/\s*\/\s*/g, ' / ');
    const words = spaced.replace(/[^\p{L}\p{N}\s'/’]/gu, ' ').split(/\s+/).filter(Boolean);
    for (const f of expandAlts(words)) {
      const k = looseClean(f);
      if (k) keys.add(k);
    }
  }
  return keys;
}

const matches = (input, expected) => {
  const got = looseClean(String(input || ''));
  return got !== '' && answerKeys(expected).has(got);
};
window.VocabMatch = { looseClean, answerKeys, matches };

// Gợi ý dạng chữ: giữ chữ cái đầu mỗi từ, còn lại thay bằng "_"
const pattern = s => clean(s).split(' ').map(w => w[0] + '_'.repeat(w.length - 1)).join('  ');

// Tiêu đề hiển thị trên header theo từng màn hình
const TITLES = { game: 'Cú Săn Chữ',
  tiles: 'Ghép từ', 
  home: 'Học từ vựng', 
  flashcard: 'Học qua Flashcard', 
  quiz: 'Bộ câu hỏi', 
  typing: 'Tự luận',
  chat: 'Học qua chat', // # Phần xử lý nằm ở file vocab-chat.js
  list: 'Học qua danh sách', // # Phần xử lý nằm ở file vocab-list.js
  editor: 'Bộ thẻ của tôi' };

// Câu hiển thị khi thẻ không có ghi chú
const NO_NOTE = 'Thẻ này chưa có ghi chú.';

// Chỉnh giao diện dùng chung: nút dễ bấm, thấy rõ nút đang chọn bằng bàn phím
document.head.append(h('style', {}, `
.vc-screen button { min-height: 44px; touch-action: manipulation; }
.vc-screen button:not(:disabled) { cursor: pointer; }
.vc-screen button:active:not(:disabled) { transform: scale(.97); }
.vc-screen button:disabled { opacity: .5; cursor: default; }
.vc-screen .vc-opt:disabled.vc-right, .vc-screen .vc-opt:disabled.vc-wrong { opacity: 1; }
.vc-screen :focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
.vc-screen .vc-row, .vc-screen .vc-tools { flex-wrap: wrap; gap: 8px; }
.vc-screen .vc-bar i { transition: width .25s; }
.vc-review { text-align: left; line-height: 1.6; }
@media (prefers-reduced-motion: reduce) { .vc-screen * { transition: none !important; } }
`));

// Màn hình kết quả (dùng chung cho Quiz và Nhập từ)
function resultView(score, total, wrong, mode) {
  const title = !wrong.length ? 'Tuyệt vời, đúng hết!'
    : score >= total / 2 ? 'Làm tốt lắm!' : 'Xong rồi, ôn thêm chút nhé';
  return h('div', { class: 'pomodoro-timer vc-result' },
    h('h2', {}, title),
    h('div', { class: 'vc-score' }, `${score}/${total}`),
    wrong.length > 0 && h('p', { class: 'vc-msg' }, 'Những từ nên xem lại:'),
    wrong.length > 0 && h('ul', { class: 'vc-review' },
      wrong.map(w => h('li', {}, h('strong', {}, w.front), ': ' + w.back))),
    h('div', { class: 'vc-row', style: 'margin-top:12px' },
      h('button', { class: 'vc-primary', onclick: () => showScreen(mode) }, 'Làm lại'),
      h('button', { onclick: () => history.back() }, 'Về trang chủ')));
}

/* =====================================================================
 * 2. DỮ LIỆU BỘ TỪ
 * Mỗi thẻ gồm: id, type, front, phonetic, back, example, note
 * ===================================================================== */

// Bộ từ mẫu
const SAMPLE = [
  { id: 1, type: 'vocabulary', front: 'Abandon (v)', phonetic: '/əˈbæn.dən/', back: 'Từ bỏ, ruồng bỏ', example: 'They had to abandon the car in the snow.', note: 'Thường dùng: abandon + someone/something' },
  { id: 2, type: 'grammar', front: 'Used to + V (nguyên thể)', phonetic: '', back: 'Đã từng làm gì trong quá khứ (nay không còn nữa)', example: 'I used to play football every weekend.', note: "Phủ định: didn't use to + V" },
  { id: 3, type: 'vocabulary', front: 'Take for granted (idiom)', phonetic: '', back: 'Coi điều gì là hiển nhiên (không biết trân trọng)', example: 'We often take our health for granted until we get sick.', note: "Cụm từ cố định, hay đi với 'it' hoặc danh từ" },
];

// Bộ từ đang dùng
let deck = [];

// Lỗi đã viết sẵn cho người dùng đọc. cls: kiểu hiển thị của msg()
class UserError extends Error {
  constructor(message, cls = 'err') { super(message); this.cls = cls; }
}

// Hiện lỗi bằng lời dễ hiểu. Chi tiết kỹ thuật chỉ ghi bằng console.log
function showError(e, badContent) {
  console.log(e);
  if (e instanceof UserError) return msg(e.message, e.cls);
  msg(e instanceof SyntaxError && badContent ? badContent : 'Có trục trặc nhỏ. Bạn tải lại trang rồi thử lần nữa nhé.', 'err');
}

// Kiểm tra và chuẩn hóa dữ liệu: chỉ giữ thẻ có đủ "front" và "back"
function normalize(raw) {
  if (!Array.isArray(raw)) {
    console.log('Dữ liệu không phải danh sách dạng [ {...}, {...} ]:', raw);
    throw new UserError('Mình chưa tìm thấy danh sách thẻ trong bài học này. Bạn kiểm tra lại xem đã chọn đúng bài chưa nhé.');
  }
  const out = raw
    .filter(x => x && typeof x === 'object' && String(x.front || '').trim() && String(x.back || '').trim())
    .map((x, i) => ({
      id: x.id ?? i + 1,
      type: String(x.type || 'vocabulary'),
      front: String(x.front).trim(),
      phonetic: String(x.phonetic || ''),
      back: String(x.back).trim(),
      example: String(x.example || ''),
      note: String(x.note || '')
    }));
  if (!out.length) {
    console.log('Không thẻ nào có đủ "front" và "back":', raw);
    throw new UserError('Chưa có thẻ nào dùng được. Mỗi thẻ cần có cả từ và nghĩa.');
  }
  return out;
}

// Lưu bộ từ (giữ bản trước để hoàn tác). Trả về false nếu trình duyệt không cho lưu
function commit(next, source) {
  const prev = deck;
  deck = next.map((c, i) => ({ ...c, id: i + 1 })); // id luôn duy nhất
  let ok = true;
  try {
    localStorage.setItem('vocab-deck-prev', JSON.stringify(prev));
    localStorage.setItem('vocab-deck', JSON.stringify({ deck, source }));
  } catch (e) { console.log(e); ok = false; }
  refreshHome();
  document.dispatchEvent(new Event('deckchange'));
  return ok;
}

// Nạp bộ từ mới. Trả về số thẻ
function setDeck(raw, source) {
  const next = normalize(raw);
  if (deck.length && !confirm('Thay toàn bộ thẻ hiện có? Có thể Hoàn tác trong "Bộ thẻ của tôi".'))
    throw new UserError('Đã hủy. Bộ thẻ cũ của bạn vẫn còn nguyên.', '');
  if (!commit(next, source)) alert('Trình duyệt đang không cho lưu. Bạn vẫn học được, nhưng thẻ sẽ mất khi đóng trang.');
  return deck.length;
}

const readPrev = () => {
  try { return JSON.parse(localStorage.getItem('vocab-deck-prev')) || []; } catch (e) { console.log(e); return []; }
};
// Cổng cho deck-editor.js
window.VocabDeck = {
  get: () => deck.map(c => ({ ...c })),
  save: cards => commit(cards.length ? normalize(cards) : [], 'editor'),
  hasPrevious: () => readPrev().length > 0,
  undo: () => commit(readPrev(), 'editor')
};

// Khôi phục bộ từ đã lưu. Trả về nguồn của bộ từ, hoặc null
function loadSaved() {
  try {
    const s = JSON.parse(localStorage.getItem('vocab-deck'));
    if (s && s.deck) { deck = s.deck; return s.source; }
  } catch (e) { console.log(e); }
  return null;
}

// Hiện thông báo ở trang chủ. cls: 'ok' | 'err' | ''
function msg(text, cls = '') {
  const m = $('#load-msg');
  m.setAttribute('aria-live', 'polite');
  m.textContent = text;
  m.className = 'vc-msg' + (cls ? ' vc-' + cls : '');
}

/* ---------------------------------------------------------------------
 * THẺ ĐÃ LƯU
 * Lưu theo "id" của thẻ trong bộ từ hiện tại (dùng chung cho cả các chế độ:
 * flashcard, điền từ, quiz, ghép từ). Khi nạp bộ từ mới, các id cũ không
 * còn ý nghĩa nữa nên danh sách này sẽ được xóa (xem sự kiện 'deckchange').
 * ------------------------------------------------------------------- */
function readSaved() {
  try { return new Set(JSON.parse(localStorage.getItem('vocab-saved')) || []); }
  catch (e) { console.log(e); return new Set(); }
}
const savedIds = readSaved(); // tập hợp id các thẻ đã lưu

function persistSaved() {
  try { localStorage.setItem('vocab-saved', JSON.stringify([...savedIds])); } catch (e) { console.log(e); }
}

const isSaved = id => savedIds.has(id);

// Các thẻ đã lưu, lấy từ bộ từ hiện tại (giữ nguyên thứ tự trong deck)
const savedList = () => deck.filter(c => savedIds.has(c.id));

// Chữ + kiểu hiển thị của nút Lưu theo trạng thái hiện tại (dùng chung mọi nơi)
const SAVED_ON_STYLE = 'border-color:var(--ok, #2e7d32);color:var(--ok, #2e7d32);font-weight:600';
function saveLabel(id, offLabel) { return isSaved(id) ? 'Đã lưu ✓' : offLabel; }
function saveStyle(id) { return isSaved(id) ? SAVED_ON_STYLE : ''; }

// Bật/tắt trạng thái lưu của 1 thẻ, cập nhật luôn nút bấm (nếu có)
// offLabel: chữ hiển thị khi KHÔNG còn được lưu (mỗi màn hình dùng chữ khác nhau)
// Cố ý KHÔNG đổi class (vd: gắn thêm 'vc-primary') để tránh nút đổi kích thước/tràn ra
// khi trộn với các nút khác trong cùng hàng (lỗi UI nút Lưu bị to/tràn ở flashcard).
function toggleSaved(card, btn, offLabel = 'Lưu') {
  isSaved(card.id) ? savedIds.delete(card.id) : savedIds.add(card.id);
  persistSaved();
  if (btn) {
    btn.textContent = saveLabel(card.id, offLabel);
    btn.style.cssText = saveStyle(card.id);
  }
  updateSavedCount();
}

// Cập nhật số đếm trên nút ôn thẻ đã lưu ở trang chủ
function updateSavedCount() {
  // Chỉ đổi dòng chữ nhỏ, giữ nguyên icon và tên của ô
  const count = $('#btn-saved-session small');
  if (count) count.textContent = `Ôn ${savedIds.size} thẻ đã lưu`;
}

// Bộ từ mới được nạp -> id không còn khớp nghĩa cũ -> xóa danh sách đã lưu
document.addEventListener('deckchange', () => {
  if (!savedIds.size) return;
  savedIds.clear();
  persistSaved();
  updateSavedCount();
});

// true khi đang ôn tập "bộ thẻ đã lưu" thay vì bộ từ đang chọn ở trang chủ
let usingSaved = false;

// Hiện hộp chọn cách ôn tập các thẻ đã lưu (flashcard / điền từ / quiz / ghép từ)
// Dùng popup hệ thống (showPopup/showDropdownPrompt) thay vì tự dựng hộp thoại
function openSavedChooser() {
  if (!savedIds.size) {
    showPopup('Chưa có thẻ đã lưu', 'Bạn chưa lưu thẻ nào. Khi học, hãy bấm nút "Lưu" để thêm thẻ vào đây.');
    return;
  }
  const modeByLabel = { 'Flashcard': 'flashcard', 'Điền từ': 'typing', 'Quiz': 'quiz', 'Ghép từ': 'tiles' };
  showDropdownPrompt(`Chọn cách ôn tập ${savedIds.size} thẻ đã lưu`, Object.keys(modeByLabel), val => {
    if (modeByLabel[val]) goSaved(modeByLabel[val]);
  });
}

// Chuyển sang 1 chế độ nhưng dùng bộ thẻ đã lưu thay vì currentCards()
function goSaved(mode) {
  usingSaved = true;
  history.pushState({ screen: mode, saved: true }, '');
  showScreen(mode);
}

// Cổng dùng chung cho các màn hình ngoài như Ghép từ (vocab-tiles.js)
window.VocabSave = {
  isSaved,
  label: (id, offLabel = 'Lưu') => saveLabel(id, offLabel),
  style: id => saveStyle(id),
  toggle: (card, btn, offLabel = 'Lưu') => toggleSaved(card, btn, offLabel),
  list: () => savedList()
};


/* =====================================================================
 * 3. TẢI BỘ TỪ TỪ GIST / LINK
 * Nhận link gist.github.com/user/id, link raw, hoặc link .json bất kỳ
 * ===================================================================== */
// fetch có báo lỗi dễ hiểu (mất mạng, sai link, bị chặn...)
async function download(url) {
  let res;
  try { res = await fetch(url); }
  catch (e) {
    console.log(e);
    throw new UserError('Không kết nối được. Bạn kiểm tra lại mạng và liên kết nhé (cũng có thể trang đó không cho tải trực tiếp).');
  }
  if (res.ok) return res;
  console.log('HTTP ' + res.status, url);
  if (res.status === 404) throw new UserError('Không tìm thấy gì ở liên kết này. Bạn kiểm tra xem đã chép đủ link chưa, hoặc nội dung có bị xóa không.');
  if (res.status === 403 || res.status === 429) throw new UserError('Trang đang từ chối cho tải, có thể do tải quá nhiều lần. Bạn đợi một lúc rồi thử lại nhé.');
  if (res.status >= 500) throw new UserError('Trang chứa bộ từ đang gặp sự cố. Bạn thử lại sau ít phút nhé.');
  throw new UserError('Không tải được bộ từ từ liên kết này. Bạn thử kiểm tra lại link nhé.');
}

async function fetchGist(url) {
  url = url.trim();
  let m = url.match(/gist\.github\.com\/(?:[^/]+\/)?([0-9a-f]{20,})/i);

  // Trường hợp 1: link trang Gist -> gọi GitHub API
  if (m && !/gist\.githubusercontent\.com/.test(url)) {
    const res = await download('https://api.github.com/gists/' + m[1]);
    const g = await res.json();
    const files = Object.values(g.files || {});
    const f = files.find(f => /\.json$/i.test(f.filename)) || files[0]; // ưu tiên file .json
    if (!f) throw new UserError('Bài học này đang trống, chưa có file nào.');
    if (f.truncated) { const r = await download(f.raw_url); return JSON.parse(await r.text()); } // file lớn
    return JSON.parse(f.content);
  }

  // Trường hợp 2: link raw hoặc link khác -> tải trực tiếp
  const res = await download(url);
  return JSON.parse(await res.text());
}


/* =====================================================================
 * 4. TRANG CHỦ
 * ===================================================================== */

// Lấy các thẻ theo bộ lọc loại đang chọn, hoặc bộ thẻ đã lưu nếu usingSaved=true
function currentCards() {
  if (usingSaved) return savedList();
  const t = $('#filter-type').value;
  return t === 'all' ? deck : deck.filter(c => c.type === t);
}

// Cập nhật danh sách loại và số thẻ
function refreshHome() {
  const sel = $('#filter-type'), keep = sel.value;
  sel.replaceChildren(h('option', { value: 'all' }, 'Tất cả loại'));
  [...new Set(deck.map(c => c.type))].forEach(t => sel.append(h('option', { value: t }, t)));
  sel.value = [...sel.options].some(o => o.value === keep) ? keep : 'all';
  $('#deck-info').textContent = deck.length
    ? `Đang có ${deck.length} thẻ.`
    : 'Chưa có bộ từ nào. Hãy tải bài học';

  // Ô "Thẻ đã lưu": tạo 1 lần, nằm chung khung với các kiểu học (.modes), trước "Thi thử"
  const modes = $('#screen-home .modes');
  if (modes && !$('#btn-saved-session')) {
    modes.insertBefore(
      h('button', { id: 'btn-saved-session', class: 'mode', type: 'button', onclick: openSavedChooser },
        h('span', { 'aria-hidden': 'true' }, '⭐'),
        h('strong', {}, 'Thẻ đã lưu'),
        h('small', {})),
      modes.lastElementChild);
  }
  updateSavedCount();
}

// Nút "Tải từ Gist"
$('#btn-gist').addEventListener('click', async () => {
  const url = $('#gist-url').value;
  if (!url.trim()) return msg('Bạn chưa dán liên kết vào ô.', 'err');
  msg('Đang tải...');
  try {
    const n = setDeck(await fetchGist(url), url);
    msg(`Đã nạp ${n} thẻ từ vựng.`, 'ok');
  } catch (e) {
    showError(e, 'Đã mở được liên kết nhưng chưa đọc được bài học. Bạn kiểm tra xem liên kết có đúng là của bộ từ không nhé.');
  }
});

// Nút "Tải lên bài học": mở hộp chọn file
$('#btn-file').addEventListener('click', () => $('#file-input').click());

// Đọc file JSON sau khi người dùng chọn
$('#file-input').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const n = setDeck(JSON.parse(await f.text()), f.name);
    msg(`Đã nạp ${n} thẻ từ ${f.name}.`, 'ok');
  } catch (err) {
    showError(err, 'Mình chưa đọc được file này. Bạn kiểm tra xem đã chọn đúng file bài học chưa, hoặc thử tải lại file đó rồi chọn lần nữa nhé.');
  }
  e.target.value = ''; // cho phép chọn lại cùng một file
});

// Nút bộ mẫu ("?." vì HTML có thể không có nút này)
$('#btn-sample')?.addEventListener('click', () => {
  try {
    const n = setDeck(SAMPLE, 'sample');
    msg(`Đã nạp ${n} thẻ mẫu.`, 'ok');
  } catch (e) {
    showError(e);
  }
});


/* =====================================================================
 * 5. ĐIỀU HƯỚNG
 * ===================================================================== */

// Hàm dọn dẹp của màn hình hiện tại (VD: gỡ phím tắt)
let cleanup = null;

function showScreen(name) {
  if (cleanup) { cleanup(); cleanup = null; }
  document.querySelectorAll('.vc-screen').forEach(s => s.hidden = true);
  $('#screen-' + name).hidden = false;
  $('#btn-back').hidden = name === 'home';
  $('#app-title').textContent = TITLES[name];

  if (name !== 'home') {
    const cards = currentCards();
    const need = name === 'quiz' ? 4 : name === 'editor' ? 0 : 1; // số thẻ tối thiểu
    const box = $('#' + name + '-box');
    if (cards.length < need) {
      const notEnoughMsg = usingSaved
        ? (name === 'quiz'
            ? 'Quiz cần ít nhất 4 thẻ đã lưu để có đủ đáp án. Hãy lưu thêm thẻ khi học.'
            : 'Bạn chưa lưu thẻ nào. Khi học, hãy bấm nút "Lưu" để thêm thẻ vào đây.')
        : (name === 'quiz'
            ? 'Quiz cần ít nhất 4 thẻ để có đủ đáp án. Hãy nạp thêm từ hoặc chọn "Tất cả loại".'
            : 'Hãy nạp bộ từ ở trang chủ trước.');
      box.replaceChildren(h('div', { class: 'pomodoro-timer' },
        h('h2', {}, 'Chưa đủ thẻ'),
        h('p', { class: 'vc-msg' }, notEnoughMsg),
        h('button', { class: 'vc-primary vc-full', onclick: () => history.back() }, 'Về trang chủ')));
      return;
    }
    // # "list" = Học qua danh sách: window.initList được viết ở file vocab-list.js
    cleanup = { chat: window.initChat, list: window.initList, flashcard: initFlashcard, quiz: initQuiz, typing: initTyping, tiles: window.initTiles, game: window.initGame, editor: window.initEditor }[name](box, cards) || null;
  }
}

// Bắt click cho các nút chuyển màn hình (data-go) và nút quay lại
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (go) {
    usingSaved = false; // các nút điều hướng thường luôn dùng bộ thẻ theo bộ lọc, không phải bộ đã lưu
    history.pushState({ screen: go.dataset.go }, '');
    showScreen(go.dataset.go);
  }
  if (e.target.closest('#btn-back')) history.back();
});

// Nút Back của trình duyệt / điện thoại
window.addEventListener('popstate', e => {
  usingSaved = !!(e.state && e.state.saved);
  showScreen(e.state?.screen || 'home');
});


/* =====================================================================
 * 6. HỘP THOẠI VÀ SAO CHÉP
 * ===================================================================== */

/* Hộp thoại thay alert() gốc (không chặn luồng của PWA)
 * Lưu ý: file này chưa gọi alertBox ở đâu; phần Quiz đang dùng showPopup. */
function alertBox(t) {
  return new Promise(res => {
    const d = $('#vc-dlg');
    if (!d.showModal) { alert(t); return res(); } // trình duyệt cũ
    $('#vc-dlg-text').textContent = t;
    d.showModal();
    $('#vc-dlg-ok').focus();
    d.addEventListener('close', res, { once: true });
  });
}
$('#vc-dlg-ok').addEventListener('click', () => $('#vc-dlg').close());

/* Sao chép: 'front' = mặt từ, 'back' = nghĩa, 'full' = cả thẻ (từ, phiên âm, nghĩa, ví dụ) */
function cardText(c, mode) {
  const front = c.front + (c.phonetic ? ' ' + c.phonetic : '');
  if (mode === 'front') return front;
  if (mode === 'back') return c.back;
  return [front, c.back, c.example].filter(Boolean).join('\n');
}

// Chép vào clipboard và báo kết quả ngay trên nút
async function copyText(text, btn) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (e) { // dự phòng khi trình duyệt chặn Clipboard API
    console.log(e);
    const t = h('textarea', { style: 'position:fixed;opacity:0' });
    t.value = text;
    document.body.append(t);
    t.select();
    try { ok = document.execCommand('copy'); } catch (e2) { console.log(e2); }
    t.remove();
  }
  const old = btn.dataset.label || btn.textContent;
  btn.dataset.label = old;
  btn.textContent = ok ? 'Đã sao chép!' : 'Chưa chép được';
  setTimeout(() => btn.textContent = old, 1300);
}

// Tạo nút "Sao chép" (getText được gọi lúc bấm)
const copyBtn = getText => h('button', { class: 'vc-copy', onclick: e => copyText(getText(), e.currentTarget) }, 'Sao chép');


/* =====================================================================
 * 7. CHẾ ĐỘ FLASHCARD
 * ===================================================================== */
function initFlashcard(box, cards) {
  // i: thẻ hiện tại | flipped: đã lật | dir: hướng hiệu ứng | busy: đang chuyển thẻ
  // viewingSaved: đang xem danh sách thẻ đã lưu thay vì bộ thẻ chính của màn hình này
  let list = shuffle(cards), i = 0, flipped = false, dir = 0, busy = false, viewingSaved = usingSaved;

  // Các thẻ "chính" của bộ từ hiện tại (không phụ thuộc usingSaved), dùng để có đường quay lại
  const mainCards = () => {
    const t = $('#filter-type').value;
    return t === 'all' ? deck : deck.filter(c => c.type === t);
  };

  // Phím tắt: Space/Enter lật thẻ, mũi tên chuyển thẻ
  const onKey = e => {
    if (busy || e.target.tagName === 'BUTTON') return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
  };

  function flip() {
    flipped = !flipped;
    $('.vc-fc', box).classList.toggle('vc-flip', flipped);
  }

  // Hiệu ứng thẻ bay ra rồi thẻ mới trượt vào
  function move(n, d) {
    busy = true;
    $('.vc-fc-wrap', box).classList.add(d > 0 ? 'vc-out-left' : 'vc-out-right');
    setTimeout(() => { i = n; dir = d; busy = false; draw(); }, 220);
  }

  // Lùi (-1) hoặc tiến (1) một thẻ
  function go(d) {
    const n = Math.min(list.length - 1, Math.max(0, i + d));
    if (n !== i && !busy) move(n, d > 0 ? 1 : -1);
  }

  // Chuyển danh sách đang học sang các thẻ đã lưu (ôn tập ngay trong màn hình Ghép từ)
  function viewSaved() {
    const sv = savedList();
    if (!sv.length) {
      showPopup('Chưa có thẻ đã lưu', 'Bạn chưa lưu thẻ nào. Hãy bấm "Lưu thẻ này" khi học để thêm vào đây.');
      return;
    }
    list = shuffle(sv);
    viewingSaved = true;
    i = 0; dir = 0;
    draw();
  }

  // Quay lại bộ thẻ chính (thoát khỏi chế độ xem thẻ đã lưu)
  function viewMain() {
    const m = mainCards();
    if (!m.length) { showPopup('Chưa có thẻ', 'Hãy nạp bộ từ ở trang chủ trước.'); return; }
    list = shuffle(m);
    viewingSaved = false;
    i = 0; dir = 0;
    draw();
  }

  // Vẽ giao diện thẻ hiện tại
  function draw() {
    const c = list[i];
    flipped = false;
    const hint = h('div', { class: 'vc-hintbox', hidden: true }, c.note || NO_NOTE);
    const anim = dir > 0 ? 'vc-in-right' : dir < 0 ? 'vc-in-left' : 'vc-in-pop';

    box.replaceChildren(
      // Tiến độ
      h('div', { class: 'vc-meta' },
        h('span', {}, `Thẻ ${i + 1}/${list.length}`)),
      h('div', { class: 'vc-bar' }, h('i', { style: `width:${(i + 1) / list.length * 100}%` })),

      // Thẻ: mặt trước và mặt sau
      h('div', { class: 'vc-fc-wrap ' + anim },
        h('div', { class: 'vc-fc', onclick: flip, role: 'button', tabindex: 0, 'aria-label': 'Lật thẻ' },
          h('div', { class: 'vc-fc-in' },
            h('div', { class: 'vc-face' },
              h('span', { class: 'vc-tag' }, c.type),
              h('p', { class: 'vc-big' }, c.front),
              hint,
              speakBtn(c.front, 'position:absolute;top:8px;right:8px')),
            h('div', { class: 'vc-face vc-back' },
              h('p', { class: 'vc-big', style: 'font-size:1.3rem' }, c.back),
              c.example && h('div', { class: 'vc-ex' }, c.example),
              c.note && h('div', { class: 'vc-note' }, c.note))))),

      // Các nút điều khiển
      h('div', { class: 'vc-hint' }, 'Chạm vào thẻ để lật · phím ← → để chuyển'),
      // Trước / Sau luôn chung một hàng
      h('div', { class: 'vc-row', style: 'margin-bottom:8px' },
        h('button', { onclick: () => go(-1), disabled: i === 0 }, '‹ Trước'),
        h('button', { onclick: () => go(1), disabled: i === list.length - 1 }, 'Sau ›')),
      h('div', { class: 'vc-tools' },
        h('button', { onclick: () => { hint.hidden = !hint.hidden; if (flipped) flip(); } }, 'Gợi ý'),
        h('button', { onclick: e => copyText(cardText(c, 'full'), e.currentTarget) }, 'Sao chép'),
        h('button', { style: saveStyle(c.id),
          onclick: e => toggleSaved(c, e.currentTarget, 'Lưu thẻ này') }, saveLabel(c.id, 'Lưu thẻ này'))),
      h('div', { class: 'vc-row', style: 'margin-top:8px' },
        h('button', { onclick: () => { if (!busy) { list = shuffle(list); i = 0; dir = 0; draw(); } } }, 'Xáo trộn'),
        viewingSaved
          ? h('button', { onclick: viewMain }, 'Quay lại các thẻ chính')
          : h('button', { onclick: viewSaved }, 'Xem thẻ đã lưu')));

    dir = 0;
  }

  document.addEventListener('keydown', onKey);
  draw();
  return () => document.removeEventListener('keydown', onKey); // dọn dẹp khi rời màn hình
}

/* =====================================================================
 * 8. CHẾ ĐỘ QUIZ
 * 1 đúng + 3 ngẫu nhiên, thử lại tối đa 2 lần, 50/50, gợi ý
 * ===================================================================== */
let quizReverse = false; // false: Anh → Việt, true: Việt → Anh

// Che khung đáp án để người học tự gợi nhớ trước (dùng cho Quiz và Ghép từ)
function recallGate(content, onOpen) {
  content.style.visibility = 'hidden';
  const cover = h('button', { type: 'button', onclick: () => open(),
    style: 'position:absolute;inset:0;width:100%;max-width:none;height:100%;margin:0;padding:12px;box-sizing:border-box;' +
      'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;cursor:pointer;' +
      'background:#f3f4f6;color:#4b5563;border:2px dashed #9ca3af;border-radius:16px;box-shadow:none;font:inherit' },
    h('strong', {}, 'Chạm để hiện đáp án'),
    h('small', {}, '(Hãy đọc to đáp án trước khi xem để tự kiểm chứng)'),
    h('small', {}, 'Nếu không nhớ, hãy bấm "Tôi không biết"'));

  const wrap = h('div', { style: 'position:relative;min-height:110px' }, content, cover);
  function open() {
    if (!cover.parentNode) return; // đã mở rồi
    cover.remove();
    content.style.visibility = '';
    if (onOpen) onOpen();
  }
  return { wrap, open };
}
window.recallGate = recallGate;

function initQuiz(box, cards) {
  if (!window.StudyGoal) {
    startQuiz(box, cards, cards.length);
    return;
  }

  window.StudyGoal.render(box, cards, {
    storageKey: 'quiz_limit',
    itemName: 'câu',
    directions: ['Anh → Việt', 'Việt → Anh'],
    initialDir: quizReverse ? 1 : 0,
    onStart: ({ count, dirIndex }) => {
      quizReverse = dirIndex === 1;
      startQuiz(box, cards, count);
    }
  });
}

function startQuiz(box, cards, count) {
  const ask = quizReverse ? 'back' : 'front'; // mặt làm câu hỏi
  const ans = quizReverse ? 'front' : 'back'; // mặt làm đáp án
  const target = count && count < cards.length ? count : cards.length;
  const qs = shuffle(cards).slice(0, target); // danh sách câu hỏi
  let i = 0, score = 0;
  const wrong = [];          // các thẻ cần ôn lại
  const MAX_TRIES = 3; // 1 lần chọn + 2 lần thử lại
  let left5050 = 3;    // tổng số lần dùng 50/50 cho cả bài

  // Vẽ một câu hỏi
  function draw() {
    const c = qs[i];
    let tries = 0, locked = false, used5050 = false, revealed = false;

    // Tạo đáp án: lấy đáp án sai từ toàn bộ deck
    const pool = shuffle(deck.filter(x => x.id !== c.id && x[ans] !== c[ans] && x[ask] !== c[ask]));
    const options = shuffle([c[ans], ...[...new Set(pool.map(x => x[ans]))].slice(0, 3)]);

    // Các thành phần giao diện
    const btns = options.map(o => h('button', { class: 'vc-opt', onclick: e => pick(o, e.currentTarget) }, o));
    const fb = h('div', { class: 'vc-fb' });
    const hintBox = h('div', { class: 'vc-hintbox', hidden: true });
    const line = h('hr', { style: 'border:0;border-top:1px solid #ccc;margin:16px 0' });
    // 50/50 chỉ bật sau khi đã mở khung đáp án
    const b5050 = h('button', { onclick: use5050, disabled: true }, `50/50 (${left5050})`);
    const gate = recallGate(h('div', { class: 'vc-opts' }, btns),
      () => { b5050.disabled = left5050 <= 0; });
    const bHint = h('button', { onclick: () => {
      hintBox.textContent = c.note || NO_NOTE;
      hintBox.hidden = false;
      bHint.disabled = true;
    } }, 'Gợi ý');
    const bDunno = h('button', { onclick: () => {
      if (locked) return;
      locked = true;
      wrong.push(c);
      reveal('Không sao, hãy nhớ đáp án này nhé.');
    } }, 'Tôi không biết');

    // Loại bỏ 2 đáp án sai
    function use5050() {
      if (locked || used5050 || left5050 <= 0) return;
      shuffle(btns.filter(b => !b.disabled && b.textContent !== c[ans]))
        .slice(0, 2)
        .forEach(b => { b.disabled = true; b.classList.add('vc-gone'); });
      used5050 = true;
      left5050--;
      b5050.textContent = `50/50 (${left5050})`;
      b5050.disabled = true;
    }

    // Hiện đáp án đúng và nút sang câu tiếp
    function reveal(text, ok = false) {
      revealed = true;
      gate.open();
      [...btns, b5050, bHint, bDunno].forEach(b => b.disabled = true);
      btns.forEach(b => { if (b.textContent === c[ans]) b.classList.add('vc-right'); });
      const saveBtn = h('button', { style: saveStyle(c.id),
        onclick: e => toggleSaved(c, e.currentTarget) }, saveLabel(c.id, 'Lưu'));
      // Bảng kết quả dính đáy màn hình, gồm lời nhắn, nút Lưu và nút sang câu
      fb.replaceChildren(h('div', { class: 'vc-sheet ' + (ok ? 'vc-sheet-ok' : 'vc-sheet-bad') },
        h('div', { class: 'vc-sheet-body', role: 'status' },
          h('strong', {}, text),
          !ok && h('div', {}, 'Đáp án: ' + c[ans]),
          c.example && h('div', { class: 'vc-ex' }, c.example)),
        h('div', { class: 'vc-row' },
          saveBtn,
          h('button', { class: 'vc-primary', style: 'flex:1', onclick: () => { i++; i < qs.length ? draw() : finish(); } },
            i === qs.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo'))));
    }

    // Xử lý khi chọn đáp án. showPopup không định nghĩa trong file này
    // showPopup dùng bên file system
    // (có lẽ nằm trong JS/System_JS/pop-up.js)
    async function pick(o, b) {
      if (locked) return;
      locked = true;
      if (o === c[ans]) {
        if (tries === 0) { score++; reveal('Chính xác!', true); }
        else { wrong.push(c); reveal('Đúng rồi, nhưng vì đã thử lại nên không được tính điểm.', true); }
        return;
      }
      tries++;
      b.disabled = true;
      b.classList.add('vc-wrong');
      if (tries >= MAX_TRIES) {
        // await showPopup('Sai rồi! Bạn đã hết lượt thử lại.');
        wrong.push(c);
        reveal('Chưa đúng.');
      } else {
        // await showPopup(`Chưa đúng! Bạn còn ${MAX_TRIES - tries} lần thử lại.`);
        locked = false;
      }
    }

    box.replaceChildren(
      // Đổi chiều hỏi thì làm lại từ câu 1 để không lộ đáp án
      h('button', { type: 'button',
        style: 'display:block;width:auto;margin:0 auto;padding:7px 16px;min-height:38px;font-size:.9rem;' +
          'color:#2563eb;background:#eff6ff;border:1px solid #bfdbfe;border-radius:999px;box-shadow:none;cursor:pointer',
        onclick: () => { quizReverse = !quizReverse; startQuiz(box, cards, count); } },
        '🔄 Đảo từ: ' + (quizReverse ? 'Việt → Anh' : 'Anh → Việt')),
      h('hr', { style: 'border:0;border-top:1px solid #ccc;margin:12px 0 16px' }),
      h('div', { class: 'vc-meta' }, h('span', {}, `Câu ${i + 1}/${qs.length}`), h('span', {}, `Điểm: ${score}`)),
      h('div', { class: 'vc-bar' }, h('i', { style: `width:${i / qs.length * 100}%` })),
      h('div', { class: 'vc-q' }, c[ask],
        // Phát âm và phiên âm chỉ hiện khi hỏi tiếng Anh, tránh lộ đáp án
        !quizReverse && speakBtn(c.front),
        !quizReverse && c.phonetic && h('div', { class: 'vc-ph', style: 'font-weight:400;font-size:1rem' }, c.phonetic)),
      gate.wrap,
      line,
      h('div', { class: 'vc-tools' }, b5050, bHint, bDunno),
      hintBox,
      copyBtn(() => revealed ? cardText(c, 'full') : quizReverse ? c.back : cardText(c, 'front')),
      fb);
  }

  // Màn hình kết quả
  function finish() {
    box.replaceChildren(resultView(score, qs.length, wrong, 'quiz'));
  }

  draw();
}

/* =====================================================================
 * 9. CHẾ ĐỘ NHẬP TỪ
 * Đọc nghĩa, gõ lại từ tiếng Anh
 * ===================================================================== */
function initTyping(box, cards) {
  const qs = shuffle(cards);
  let i = 0, score = 0;
  const wrong = [];

  // Vẽ một câu hỏi
  function draw() {
    const c = qs[i];
    let done = false, level = 0; // level: số gợi ý đã mở
    const hints = [c.note, 'Dạng chữ: ' + pattern(c.front)].filter(Boolean); // gợi ý 1: note, gợi ý 2: dạng chữ

    // Các thành phần giao diện
    const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Gõ từ tiếng Anh...', 'aria-label': 'Câu trả lời' });
    const hintBox = h('div', { class: 'vc-hintbox', hidden: true });
    const fb = h('div', { class: 'vc-fb' });
    const bHint = h('button', { onclick: () => {
      if (done || level >= hints.length) return;
      hintBox.hidden = false;
      hintBox.replaceChildren(...hints.slice(0, ++level).map(t => h('div', {}, t)));
      if (level >= hints.length) bHint.disabled = true;
    } }, 'Gợi ý');
    const check = h('button', { class: 'vc-primary', onclick: () => submit(false) }, 'Kiểm tra');
    const bDunno = h('button', { onclick: () => submit(true) }, 'Tôi không biết');
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(false); } });

    // Chấm câu trả lời. skipped = true khi bấm "Tôi không biết"
    function submit(skipped) {
      if (done) return;
      done = true;
      const ok = !skipped && matches(input.value, c.front);
      ok ? score++ : wrong.push(c);
      input.disabled = check.disabled = bDunno.disabled = bHint.disabled = true;
      input.style.borderColor = ok ? 'var(--ok)' : 'var(--bad)';
      const saveBtn = h('button', { style: saveStyle(c.id),
        onclick: e => toggleSaved(c, e.currentTarget) }, saveLabel(c.id, 'Lưu'));
      fb.replaceChildren(
        h('div', { class: ok ? 'vc-msg vc-ok' : 'vc-msg vc-err' }, ok ? 'Chính xác!' : skipped ? 'Đáp án:' : 'Chưa đúng. Đáp án:'),
        h('p', { class: 'vc-big', style: 'font-size:1.3rem;margin-top:4px' }, c.front),
        c.phonetic && h('div', { class: 'vc-ph' }, c.phonetic),
        c.example && h('div', { class: 'vc-ex' }, c.example),
        c.note && h('div', { class: 'vc-note' }, c.note),
        h('div', { class: 'vc-row', style: 'margin-top:12px' },
          saveBtn,
          h('button', { class: 'vc-primary', style: 'flex:1', onclick: () => { i++; i < qs.length ? draw() : finish(); } },
            i === qs.length - 1 ? 'Xem kết quả' : 'Câu tiếp')));
    }

    box.replaceChildren(
      h('div', { class: 'vc-meta' }, h('span', {}, `Câu ${i + 1}/${qs.length}`), h('span', {}, `Điểm: ${score}`)),
      h('div', { class: 'vc-bar' }, h('i', { style: `width:${i / qs.length * 100}%` })),
      h('div', { class: 'vc-hint' }, 'Nghĩa của từ cần nhập:'),
      h('div', { class: 'vc-q' }, c.back),
      input,
      h('div', { class: 'vc-tools' }, bHint, bDunno, check),
      hintBox,
      copyBtn(() => cardText(c, done ? 'full' : 'back')),
      fb);
    input.focus();
  }

  // Màn hình kết quả
  function finish() {
    box.replaceChildren(resultView(score, qs.length, wrong, 'typing'));
  }

  draw();
}

/* =====================================================================
 * 10. TEXT TO SPEACH
 * ===================================================================== */

function speak(text, rate = 1) { // 1. Thêm tham số rate (mặc định là 1)
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\([^)]*\)/g, ''));
  u.lang = 'en-US';
  u.rate = rate; // 2. Gán tốc độ đọc cho đối tượng utterance
  speechSynthesis.speak(u);
}

// Cụm loa: 🔊 đọc thường, 🐢 đọc chậm
const speakBtn = (text, style = '') => h('span', { style },
  [['🔊', 1, 'Nghe phát âm'], ['🐢', 0.3, 'Nghe chậm']].map(([icon, rate, label]) =>
    h('button', {
      type: 'button',
      'aria-label': label,
      style: 'width:auto;padding:4px 8px;margin-left:4px',
      onclick: e => {
        e.stopPropagation(); // không làm lật thẻ
        speak(text, rate);
      }
    }, icon)));

/* =====================================================================
 * 11. KHỞI ĐỘNG
 * ===================================================================== */
const src = loadSaved();
refreshHome();
if (src) msg(`Đã khôi phục bộ từ đã lưu`);

/* Link Gist trên URL: index.html#https://gist.github.com/user/id
 * Chỉ điền sẵn vào ô nhập, KHÔNG tự tải: chờ người dùng bấm "Tải từ Gist". */
function fillGistFromHash() {
  let v = location.hash.slice(1);
  try { v = decodeURIComponent(v); } catch (e) { console.log(e); return; }
  if (!/^https?:\/\/\S+$/i.test(v)) return;       // hash khác (không phải link) thì bỏ qua
  $('#gist-url').value = v;
  msg('Đã điền sẵn liên kết. Bạn bấm "Tải bài học" nhé.', 'ok');
}
fillGistFromHash();
window.addEventListener('hashchange', fillGistFromHash);
})();