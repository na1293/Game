
(() => {
'use strict';
/* ========= Tiện ích ========= */
const $ = (s, r = document) => r.querySelector(s);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Tạo phần tử an toàn: nội dung từ vựng luôn đi qua textContent
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const TITLES = { home: 'Học từ vựng', flashcard: 'Flashcard', quiz: 'Quiz', typing: 'Nhập từ' };

/* ========= Dữ liệu ========= */
const SAMPLE = [
  { id: 1, type: 'vocabulary', front: 'Abandon (v)', phonetic: '/əˈbæn.dən/', back: 'Từ bỏ, ruồng bỏ', example: 'They had to abandon the car in the snow.', note: 'Thường dùng: abandon + someone/something' },
  { id: 2, type: 'grammar', front: 'Used to + V (nguyên thể)', phonetic: '', back: 'Đã từng làm gì trong quá khứ (nay không còn nữa)', example: 'I used to play football every weekend.', note: "Phủ định: didn't use to + V" },
  { id: 3, type: 'vocabulary', front: 'Take for granted (idiom)', phonetic: '', back: 'Coi điều gì là hiển nhiên (không biết trân trọng)', example: 'We often take our health for granted until we get sick.', note: "Cụm từ cố định, hay đi với 'it' hoặc danh từ" },
  { id: 4, type: 'vocabulary', front: 'Reluctant (adj)', phonetic: '/rɪˈlʌk.tənt/', back: 'Miễn cưỡng, không sẵn lòng', example: 'She was reluctant to admit her mistake.', note: 'reluctant + to V' },
  { id: 5, type: 'vocabulary', front: 'Thrive (v)', phonetic: '/θraɪv/', back: 'Phát triển mạnh, thịnh vượng', example: 'Small businesses thrive in this area.', note: '' }
];
let deck = [];

function normalize(raw) {
  if (!Array.isArray(raw)) throw new Error('File JSON phải là một mảng các thẻ [ {...}, {...} ].');
  const out = raw.filter(x => x && typeof x === 'object' && String(x.front || '').trim() && String(x.back || '').trim())
    .map((x, i) => ({
      id: x.id ?? i + 1, type: String(x.type || 'vocabulary'), front: String(x.front).trim(), phonetic: String(x.phonetic || ''),
      back: String(x.back).trim(), example: String(x.example || ''), note: String(x.note || '')
    }));
  if (!out.length) throw new Error('Không có thẻ hợp lệ. Mỗi thẻ cần có "front" và "back".');
  return out;
}
function setDeck(raw, source) {
  deck = normalize(raw);
  try { localStorage.setItem('vocab-deck', JSON.stringify({ deck, source })); } catch (e) { /* bỏ qua nếu storage bị chặn */ }
  refreshHome();
  return deck.length;
}
function loadSaved() {
  try { const s = JSON.parse(localStorage.getItem('vocab-deck')); if (s && s.deck) { deck = s.deck; return s.source; } } catch (e) { }
  return null;
}
function msg(text, cls = '') { const m = $('#load-msg'); m.textContent = text; m.className = 'vc-msg' + (cls ? ' vc-' + cls : ''); }

/* Gist: nhận link gist.github.com/user/id, link raw, hoặc link .json bất kỳ */
async function fetchGist(url) {
  url = url.trim();
  let m = url.match(/gist\.github\.com\/(?:[^/]+\/)?([0-9a-f]{20,})/i);
  if (m && !/gist\.githubusercontent\.com/.test(url)) {
    const res = await fetch('https://api.github.com/gists/' + m[1]);
    if (!res.ok) throw new Error('Không mở được Gist (mã ' + res.status + '). Gist phải ở chế độ public.');
    const g = await res.json();
    const files = Object.values(g.files || {});
    const f = files.find(f => /\.json$/i.test(f.filename)) || files[0];
    if (!f) throw new Error('Gist không có file nào.');
    if (f.truncated) { const r = await fetch(f.raw_url); return JSON.parse(await r.text()); }
    return JSON.parse(f.content);
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error('Không tải được link (mã ' + res.status + ').');
  return JSON.parse(await res.text());
}

/* ========= Home ========= */
function currentCards() {
  const t = $('#filter-type').value;
  return t === 'all' ? deck : deck.filter(c => c.type === t);
}
function refreshHome() {
  const sel = $('#filter-type'), keep = sel.value;
  sel.replaceChildren(h('option', { value: 'all' }, 'Tất cả loại'));
  [...new Set(deck.map(c => c.type))].forEach(t => sel.append(h('option', { value: t }, t)));
  sel.value = [...sel.options].some(o => o.value === keep) ? keep : 'all';
  $('#deck-info').textContent = deck.length ? `Đang có ${deck.length} thẻ.` : 'Chưa có bộ từ nào. Hãy tải từ Gist, file JSON hoặc dùng bộ mẫu.';
}
$('#btn-gist').addEventListener('click', async () => {
  const url = $('#gist-url').value;
  if (!url.trim()) return msg('Hãy dán link Gist trước.', 'err');
  msg('Đang tải...');
  try { const n = setDeck(await fetchGist(url), url); msg(`Đã nạp ${n} thẻ từ Gist.`, 'ok'); }
  catch (e) { msg(e instanceof SyntaxError ? 'Nội dung không phải JSON hợp lệ.' : e.message, 'err'); }
});
$('#btn-file').addEventListener('click', () => $('#file-input').click());
$('#file-input').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const n = setDeck(JSON.parse(await f.text()), f.name); msg(`Đã nạp ${n} thẻ từ ${f.name}.`, 'ok'); }
  catch (err) { msg(err instanceof SyntaxError ? 'File không phải JSON hợp lệ.' : err.message, 'err'); }
  e.target.value = '';
});
$('#btn-sample')?.addEventListener('click', () => { const n = setDeck(SAMPLE, 'sample'); msg(`Đã nạp ${n} thẻ mẫu.`, 'ok'); });

/* ========= Điều hướng ========= */
let cleanup = null;
function showScreen(name) {
  if (cleanup) { cleanup(); cleanup = null; }
  document.querySelectorAll('.vc-screen').forEach(s => s.hidden = true);
  $('#screen-' + name).hidden = false;
  $('#btn-back').hidden = name === 'home';
  $('#app-title').textContent = TITLES[name];
  if (name !== 'home') {
    const cards = currentCards();
    const need = name === 'quiz' ? 4 : 1;
    const box = $('#' + name + '-box');
    if (cards.length < need) {
      box.replaceChildren(h('div', { class: 'pomodoro-timer' }, h('h2', {}, 'Chưa đủ thẻ'),
        h('p', { class: 'vc-msg' }, name === 'quiz' ? 'Quiz cần ít nhất 4 thẻ để có đủ đáp án. Hãy nạp thêm từ hoặc chọn "Tất cả loại".' : 'Hãy nạp bộ từ ở trang chủ trước.')));
      return;
    }
    cleanup = { flashcard: initFlashcard, quiz: initQuiz, typing: initTyping }[name](box, cards) || null;
  }
}
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (go) { history.pushState({ screen: go.dataset.go }, ''); showScreen(go.dataset.go); }
  if (e.target.closest('#btn-back')) history.back();
});
window.addEventListener('popstate', e => showScreen(e.state?.screen || 'home'));

/* Hộp thoại thay alert() gốc (không chặn luồng của PWA) */
function alertBox(t) {
  return new Promise(res => {
    const d = $('#vc-dlg');
    if (!d.showModal) { alert(t); return res(); }
    $('#vc-dlg-text').textContent = t; d.showModal(); $('#vc-dlg-ok').focus();
    d.addEventListener('close', res, { once: true });
  });
}
$('#vc-dlg-ok').addEventListener('click', () => $('#vc-dlg').close());
const NO_NOTE = 'Thẻ này chưa có ghi chú.';
/* Sao chép: 'front' = mặt từ, 'back' = nghĩa, 'full' = cả thẻ (từ, phiên âm, nghĩa, ví dụ) */
function cardText(c, mode) {
  const front = c.front + (c.phonetic ? ' ' + c.phonetic : '');
  if (mode === 'front') return front;
  if (mode === 'back') return c.back;
  return [front, c.back, c.example].filter(Boolean).join('\n');
}
async function copyText(text, btn) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; }
  catch (e) { // dự phòng khi trình duyệt chặn Clipboard API
    const t = h('textarea', { style: 'position:fixed;opacity:0' }); t.value = text; document.body.append(t); t.select();
    try { ok = document.execCommand('copy'); } catch (e2) { } t.remove();
  }
  const old = btn.dataset.label || btn.textContent; btn.dataset.label = old;
  btn.textContent = ok ? 'Đã sao chép' : 'Không sao chép được';
  setTimeout(() => btn.textContent = old, 1300);
}
const copyBtn = getText => h('button', { class: 'vc-copy', onclick: e => copyText(getText(), e.currentTarget) }, 'Sao chép');
const pattern = s => clean(s).split(' ').map(w => w[0] + '_'.repeat(w.length - 1)).join('  ');

/* ========= Flashcard ========= */
function initFlashcard(box, cards) {
  let list = shuffle(cards), i = 0, flipped = false, dir = 0, busy = false;
  const known = new Set();
  const onKey = e => {
    if (busy || e.target.tagName === 'BUTTON') return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
  };
  function flip() { flipped = !flipped; $('.vc-fc', box).classList.toggle('vc-flip', flipped); }
  // Hiệu ứng thẻ bay ra rồi thẻ mới trượt vào
  function move(n, d, out) {
    busy = true; $('.vc-fc-wrap', box).classList.add(out || (d > 0 ? 'vc-out-left' : 'vc-out-right'));
    setTimeout(() => { i = n; dir = d; busy = false; draw(); }, 220);
  }
  function go(d) { const n = Math.min(list.length - 1, Math.max(0, i + d)); if (n !== i && !busy) move(n, d > 0 ? 1 : -1); }
  function mark(ok) {
    if (busy) return;
    ok ? known.add(list[i].id) : known.delete(list[i].id);
    i < list.length - 1 ? move(i + 1, 1, ok ? 'vc-out-up' : 'vc-out-down') : (dir = 0, draw());
  }
  function draw() {
    const c = list[i]; flipped = false;
    const hint = h('div', { class: 'vc-hintbox', hidden: true }, c.note || NO_NOTE);
    const anim = dir > 0 ? 'vc-in-right' : dir < 0 ? 'vc-in-left' : 'vc-in-pop';
    box.replaceChildren(
      h('div', { class: 'vc-meta' }, h('span', {}, `Thẻ ${i + 1}/${list.length}`), h('span', {}, `Đã nhớ: ${known.size}`)),
      h('div', { class: 'vc-bar' }, h('i', { style: `width:${(i + 1) / list.length * 100}%` })),
      h('div', { class: 'vc-fc-wrap ' + anim },
        h('div', { class: 'vc-fc', onclick: flip, role: 'button', tabindex: 0, 'aria-label': 'Lật thẻ' },
          h('div', { class: 'vc-fc-in' },
            h('div', { class: 'vc-face' }, h('span', { class: 'vc-tag' }, c.type), h('p', { class: 'vc-big' }, c.front), c.phonetic && h('div', { class: 'vc-ph' }, c.phonetic), hint),
            h('div', { class: 'vc-face vc-back' }, h('p', { class: 'vc-big', style: 'font-size:1.3rem' }, c.back),
              c.example && h('div', { class: 'vc-ex' }, c.example), c.note && h('div', { class: 'vc-note' }, c.note))))),
      h('div', { class: 'vc-hint' }, 'Chạm vào thẻ để lật · phím ← → để chuyển'),
      h('div', { class: 'vc-row' }, h('button', { onclick: () => mark(false) }, 'Chưa nhớ'), h('button', { class: 'vc-primary', onclick: () => mark(true) }, 'Đã nhớ')),
      h('div', { class: 'vc-tools' },
        h('button', { onclick: () => { hint.hidden = !hint.hidden; if (flipped) flip(); } }, 'Gợi ý'),
        h('button', { onclick: () => { known.delete(c.id); if (!flipped) flip(); } }, 'Tôi không biết'),
        h('button', { onclick: e => copyText(cardText(c, 'full'), e.currentTarget) }, 'Sao chép')),
      h('div', { class: 'vc-row', style: 'margin-top:8px' },
        h('button', { onclick: () => go(-1), disabled: i === 0 }, '<< Trước '),
        h('button', { onclick: () => go(1), disabled: i === list.length - 1 }, ' Sau >>')));
        h('button', { onclick: () => { if (!busy) { list = shuffle(list); i = 0; dir = 0; draw(); } } }, 'Xáo trộn'),
    dir = 0;
  }
  document.addEventListener('keydown', onKey);
  draw();
  return () => document.removeEventListener('keydown', onKey);
}

/* ========= Quiz: 1 đúng + 3 ngẫu nhiên, thử lại tối đa 2 lần, 50/50, gợi ý ========= */
function initQuiz(box, cards) {
  const qs = shuffle(cards); let i = 0, score = 0; const wrong = [];
  const MAX_TRIES = 3; // 1 lần chọn + 2 lần thử lại
  let left5050 = 3;    // tổng số lần dùng 50/50 cho cả bài
  function draw() {
    const c = qs[i]; let tries = 0, locked = false, used5050 = false, revealed = false;
    const pool = shuffle(deck.filter(x => x.id !== c.id && x.back !== c.back));
    const options = shuffle([c.back, ...[...new Set(pool.map(x => x.back))].slice(0, 3)]);
    const btns = options.map(o => h('button', { class: 'vc-opt', onclick: e => pick(o, e.currentTarget) }, o));
    const fb = h('div', { class: 'vc-fb' });
    const hintBox = h('div', { class: 'vc-hintbox', hidden: true });
    const b5050 = h('button', { onclick: use5050, disabled: left5050 <= 0 }, `50/50 (${left5050})`);
    const bHint = h('button', { onclick: () => { hintBox.textContent = c.note || NO_NOTE; hintBox.hidden = false; bHint.disabled = true; } }, 'Gợi ý');
    const bDunno = h('button', { onclick: () => { if (locked) return; locked = true; wrong.push(c); reveal('Không sao, hãy nhớ đáp án này nhé.'); } }, 'Tôi không biết');
    function use5050() {
      if (locked || used5050 || left5050 <= 0) return;
      shuffle(btns.filter(b => !b.disabled && b.textContent !== c.back)).slice(0, 2).forEach(b => { b.disabled = true; b.classList.add('vc-gone'); });
      used5050 = true; left5050--; b5050.textContent = `50/50 (${left5050})`; b5050.disabled = true;
    }
    function reveal(text) {
      revealed = true;
      [...btns, b5050, bHint, bDunno].forEach(b => b.disabled = true);
      btns.forEach(b => { if (b.textContent === c.back) b.classList.add('vc-right'); });
      fb.replaceChildren(h('div', {}, text), c.example && h('div', { class: 'vc-ex' }, c.example),
        h('button', { class: 'vc-primary', style: 'width:100%;margin-top:12px', onclick: () => { i++; i < qs.length ? draw() : finish(); } }, i === qs.length - 1 ? 'Xem kết quả' : 'Câu tiếp'));
    }
    async function pick(o, b) {
      if (locked) return; locked = true;
      if (o === c.back) {
        if (tries === 0) { score++; reveal('Chính xác!'); }
        else { wrong.push(c); reveal('Đúng rồi, nhưng vì đã thử lại nên không được tính điểm.'); }
        return;
      }
      tries++; b.disabled = true; b.classList.add('vc-wrong');
      if (tries >= MAX_TRIES) { await showPopup('Sai rồi! Bạn đã hết lượt thử lại.'); wrong.push(c); reveal('Đáp án đúng đã được đánh dấu.'); }
      else { await showPopup(`Chưa đúng! Bạn còn ${MAX_TRIES - tries} lần thử lại.`); locked = false; }
    }
    box.replaceChildren(
      h('div', { class: 'vc-meta' }, h('span', {}, `Câu ${i + 1}/${qs.length}`), h('span', {}, `Điểm: ${score}`)),
      h('div', { class: 'vc-bar' }, h('i', { style: `width:${i / qs.length * 100}%` })),
      h('div', { class: 'vc-q' }, c.front, c.phonetic && h('div', { class: 'vc-ph', style: 'font-weight:400;font-size:1rem' }, c.phonetic)),
      h('div', { class: 'vc-opts' }, btns), h('div', { class: 'vc-tools' }, b5050, bHint, bDunno), hintBox,
      copyBtn(() => cardText(c, revealed ? 'full' : 'front')), fb);
  }
  function finish() {
    box.replaceChildren(h('div', { class: 'pomodoro-timer vc-result' }, h('h2', {}, 'Hoàn thành'), h('div', { class: 'vc-score' }, `${score}/${qs.length}`),
      wrong.length ? h('p', { class: 'vc-msg' }, 'Cần ôn lại: ' + wrong.map(w => w.front).join(', ')) : h('p', { class: 'vc-msg vc-ok' }, 'Bạn trả lời đúng tất cả ngay lần đầu.'),
      h('div', { class: 'vc-row', style: 'margin-top:12px' }, h('button', { class: 'vc-primary', onclick: () => showScreen('quiz') }, 'Làm lại'), h('button', { onclick: () => history.back() }, 'Về trang chủ'))));
  }
  draw();
}

/* ========= Nhập từ ========= */
// Bỏ phần loại từ trong ngoặc "(v)", "(idiom)", dấu câu, hoa/thường, khoảng trắng thừa
const clean = s => s.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}+\s']/gu, ' ').replace(/\s+/g, ' ').trim();
function initTyping(box, cards) {
  const qs = shuffle(cards); let i = 0, score = 0; const wrong = [];
  function draw() {
    const c = qs[i]; let done = false, level = 0;
    const hints = [c.note, 'Dạng chữ: ' + pattern(c.front)].filter(Boolean); // gợi ý 1: note, gợi ý 2: dạng chữ
    const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Gõ từ tiếng Anh...', 'aria-label': 'Câu trả lời' });
    const hintBox = h('div', { class: 'vc-hintbox', hidden: true });
    const fb = h('div', { class: 'vc-fb' });
    const bHint = h('button', { onclick: () => {
      if (done || level >= hints.length) return;
      hintBox.hidden = false; hintBox.replaceChildren(...hints.slice(0, ++level).map(t => h('div', {}, t)));
      if (level >= hints.length) bHint.disabled = true;
    } }, 'Gợi ý');
    const check = h('button', { class: 'vc-primary', onclick: () => submit(false) }, 'Kiểm tra');
    const bDunno = h('button', { onclick: () => submit(true) }, 'Tôi không biết');
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(false); } });
    function submit(skipped) {
      if (done) return; done = true;
      const ok = !skipped && clean(input.value) === clean(c.front) && clean(c.front) !== '';
      ok ? score++ : wrong.push(c);
      input.disabled = check.disabled = bDunno.disabled = bHint.disabled = true;
      input.style.borderColor = ok ? 'var(--ok)' : 'var(--bad)';
      fb.replaceChildren(h('div', { class: ok ? 'vc-msg vc-ok' : 'vc-msg vc-err' }, ok ? 'Chính xác!' : skipped ? 'Đáp án:' : 'Chưa đúng. Đáp án:'),
        h('p', { class: 'vc-big', style: 'font-size:1.3rem;margin-top:4px' }, c.front), c.phonetic && h('div', { class: 'vc-ph' }, c.phonetic),
        c.example && h('div', { class: 'vc-ex' }, c.example), c.note && h('div', { class: 'vc-note' }, c.note),
        h('button', { class: 'vc-primary', style: 'width:100%;margin-top:12px', onclick: () => { i++; i < qs.length ? draw() : finish(); } }, i === qs.length - 1 ? 'Xem kết quả' : 'Câu tiếp'));
    }
    box.replaceChildren(
      h('div', { class: 'vc-meta' }, h('span', {}, `Câu ${i + 1}/${qs.length}`), h('span', {}, `Điểm: ${score}`)),
      h('div', { class: 'vc-bar' }, h('i', { style: `width:${i / qs.length * 100}%` })),
      h('div', { class: 'vc-hint' }, 'Nghĩa của từ cần nhập:'), h('div', { class: 'vc-q' }, c.back),
      input, h('div', { class: 'vc-tools' }, bHint, bDunno, check), hintBox,
      copyBtn(() => cardText(c, done ? 'full' : 'back')), fb);
    input.focus();
  }
  function finish() {
    box.replaceChildren(h('div', { class: 'pomodoro-timer vc-result' }, h('h2', {}, 'Hoàn thành'), h('div', { class: 'vc-score' }, `${score}/${qs.length}`),
      wrong.length ? h('p', { class: 'vc-msg' }, 'Cần ôn lại: ' + wrong.map(w => w.front).join(', ')) : h('p', { class: 'vc-msg vc-ok' }, 'Bạn gõ đúng tất cả.'),
      h('div', { class: 'vc-row', style: 'margin-top:12px' }, h('button', { class: 'vc-primary', onclick: () => showScreen('typing') }, 'Làm lại'), h('button', { onclick: () => history.back() }, 'Về trang chủ'))));
  }
  draw();
}

/* ========= Khởi động ========= */
const src = loadSaved();
refreshHome();
if (src) msg(`Đã khôi phục bộ từ đã lưu (${src === 'sample' ? 'bộ mẫu' : src}).`);

/* Link Gist trên URL: index.html#https://gist.github.com/user/id
 * Chỉ điền sẵn vào ô nhập, KHÔNG tự tải: chờ người dùng bấm "Tải từ Gist". */
function fillGistFromHash() {
  let v = location.hash.slice(1);
  try { v = decodeURIComponent(v); } catch (e) { return; }
  if (!/^https?:\/\/\S+$/i.test(v)) return;       // hash khác (không phải link) thì bỏ qua
  $('#gist-url').value = v;
  msg('Đã điền sẵn link từ URL. Bấm "Tải từ Gist" để nạp bộ từ.', 'ok');
}
fillGistFromHash();
window.addEventListener('hashchange', fillGistFromHash);
})();
