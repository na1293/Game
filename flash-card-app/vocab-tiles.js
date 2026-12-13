/* =====================================================================
 * vocab-tiles.js - Chế độ ghép từ (kiểu Duolingo)
 * Hiện "front", người học ghép các ô chữ thành nghĩa trong "back".
 * Nạp SAU vocab-sprint.js. Chỉ dùng window.VocabDeck, không sửa file cũ.
 * ===================================================================== */
(() => {
'use strict';

const MAX_WORDS = 12; // mặt thẻ dài hơn mức này thì bỏ qua
let reverse = false;  // true: hiện tiếng Việt, ghép tiếng Anh

/* ---------- Tiện ích ---------- */
const $ = s => document.querySelector(s);

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter(Boolean));
  return node;
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------- Tách chữ ---------- */

// "Từ bỏ, ruồng bỏ (v)" -> [["từ","bỏ"], ["ruồng","bỏ"]]
// Chữ thường + NFC nên "Gia" và "gia" là một
const segments = back => back
  .normalize('NFC')
  .toLocaleLowerCase('vi')
  .replace(/\([^)]*\)/g, ' ')
  .split(/[,;\/]/)
  .map(s => s.match(/[\p{L}\p{M}\p{N}+'-]+/gu) || [])
  .filter(s => s.length);

// "/" "," ";" đều nghĩa là "hoặc": trả về danh sách các nghĩa
// "cấp / trao học bổng" -> "cấp học bổng", "trao học bổng"
function alternatives(back) {
  return back.replace(/\([^)]*\)/g, ' ').split(/[,;]/).flatMap(group => {
    const parts = group.split('/').flatMap(segments);
    if (parts.length < 2) return parts;
    const first = parts[0], last = parts[parts.length - 1];
    const options = parts.map(p =>
      p.length < last.length ? [...p, ...last.slice(p.length)] :
      p.length < first.length ? [...first.slice(0, first.length - p.length), ...p] : p);
    // viết gộp "cấp trao học bổng" cũng được
    if (parts.some((p, i) => p.length !== options[i].length)) options.push(parts.flat());
    return options;
  });
}

// Từ nhiễu: lấy từ "back" của thẻ khác, ưu tiên cùng số ký tự với một từ đáp án
function distractors(card, answer, deck, side) {
  const used = new Set(answer);
  let pool = shuffle([...new Set(
    deck.filter(c => c.id !== card.id).flatMap(c => segments(c[side]).flat())
  )].filter(w => !used.has(w)));

  const count = answer.length >= 4 || answer.length === 1 ? 3 : 2;
  const targets = shuffle(answer).map(w => [...w].length);
  const out = [];
  for (let i = 0; i < count && pool.length; i++) {
    const len = targets[i % targets.length];
    const diff = w => Math.abs([...w].length - len);
    const best = pool.reduce((a, b) => diff(b) < diff(a) ? b : a);
    out.push(best);
    pool = pool.filter(w => w !== best);
  }
  return out;
}

// Đánh dấu từ thiếu nếu words nằm đúng thứ tự trong alt, ngược lại null
function mark(words, alt) {
  let n = 0;
  const marked = alt.map(w => {
    const missing = w !== words[n];
    if (!missing) n++;
    return { w, missing };
  });
  return n === words.length ? marked : null;
}

const countMissing = rows => rows.flat().filter(x => x.missing).length;

// Chấm bài: null = có từ sai; ngược lại là các nghĩa đã ghép, kèm từ còn thiếu
function grade(words, alts) {
  if (!words.length) return null;
  let best = null;
  alts.forEach((alt, k) => {
    const others = alts.filter((_, n) => n !== k);
    for (let len = 1; len <= words.length; len++) {
      const marked = mark(words.slice(0, len), alt);
      if (!marked) break;
      const rest = len === words.length ? [] : grade(words.slice(len), others);
      if (!rest) continue;
      const rows = [marked, ...rest];
      if (!best || countMissing(rows) < countMissing(best)) best = rows;
    }
  });
  return best;
}

// words có phải phần mở đầu của một đáp án đúng không (dùng cho Gợi ý)
function isPrefix(words, segs) {
  if (!words.length) return true;
  return segs.some((seg, k) => words.length <= seg.length
    ? words.every((w, j) => seg[j] === w)
    : seg.every((w, j) => words[j] === w) &&
      isPrefix(words.slice(seg.length), segs.filter((_, n) => n !== k)));
}

/* ---------- Âm thanh "tinh tinh" ---------- */
let audio;
function ding() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = audio || new Ctx();
  audio.resume();
  [[1047, 0], [1568, 0.13]].forEach(([freq, delay]) => {
    const osc = audio.createOscillator(), gain = audio.createGain();
    const t = audio.currentTime + delay;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.35);
  });
}

// Đáp án với từ còn thiếu in đậm, giữ chữ hoa như trong "back"
function answerWithBold(rows, back) {
  const original = new Map();
  for (const w of back.normalize('NFC').match(/[\p{L}\p{M}\p{N}+'-]+/gu) || []) {
    const key = w.toLocaleLowerCase('vi');
    if (!original.has(key)) original.set(key, w);
  }
  const line = el('div', { className: 'answer-key' });
  rows.forEach((row, r) => {
    if (r) line.append(' / ');
    row.forEach(({ w, missing }, n) => {
      const text = original.get(w) || w;
      line.append(n ? ' ' : '', missing ? el('b', { textContent: text }) : text);
    });
  });
  return line;
}

/* ---------- Phát âm ---------- */
function speakButtons(text) {
  return el('span', {}, ...[['🔊', 1, 'Nghe phát âm'], ['🐢', 0.3, 'Nghe chậm']].map(([icon, rate, label]) =>
    el('button', {
      type: 'button', textContent: icon, ariaLabel: label,
      style: 'width:auto;padding:4px 8px;margin-left:4px',
      onclick: () => {
        if (!window.speechSynthesis) return;
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text.replace(/\([^)]*\)/g, ''));
        u.lang = 'en-US';
        u.rate = rate;
        speechSynthesis.speak(u);
      }
    })));
}

/* ---------- Giao diện ---------- */
document.head.append(el('style', { textContent: `
#screen-tiles .vt-area { display:flex; flex-wrap:wrap; gap:8px; align-content:flex-start; min-height:52px; padding:12px 0; }
#screen-tiles .vt-answer { border-bottom:2px solid #ccc; margin-bottom:8px; }
#screen-tiles button.vt-tile { width:auto; max-width:100%; min-height:46px; flex:0 0 auto; margin:0; padding:9px 14px; font:inherit; cursor:pointer;
  background:#fff; color:#222; border:1px solid #bbb; border-bottom-width:3px; border-radius:10px; overflow-wrap:anywhere; }
#screen-tiles button.vt-used { visibility:hidden; }
#screen-tiles button.vt-swap { display:block; width:auto; min-height:38px; margin:0 auto 12px; padding:7px 16px;
  font-size:.9rem; border-radius:999px; color:#2563eb; background:#eff6ff; border-color:#bfdbfe; box-shadow:none; }
#screen-tiles .vc-sheet { display:grid; grid-template-columns:auto 1fr; column-gap:10px; }
#screen-tiles .vc-sheet-body { grid-column:1 / -1; }
#screen-tiles .vc-sheet-warn .answer-key { font-weight:400; }
#screen-tiles .vc-sheet-warn .answer-key b { font-weight:800; }
#screen-tiles .vc-sheet-warn { background:#fef3c7; color:#854d0e; }
#screen-tiles .vc-sheet-warn > button.vc-primary { background:#a16207; border-color:#a16207; }
` }));

const box = el('div', { id: 'tiles-box' });
const screen = el('section', { className: 'vc-screen', id: 'screen-tiles', hidden: true }, box);
$('#container').append(screen);

$('#screen-home').append(el('div', { className: 'pomodoro-timer' },
  el('h2', { textContent: 'Ghép từ' }),
  el('p', { className: 'vc-msg', textContent: 'Ghép các ô Anh → Việt hoặc Việt → Anh.' }),
  el('button', {
    className: 'vc-primary vc-full', textContent: 'Học',
    onclick: () => { history.pushState({ tiles: true }, ''); open(); }
  })));

function open() {
  document.querySelectorAll('.vc-screen').forEach(s => s.hidden = s !== screen);
  $('#btn-back').hidden = false;
  $('#app-title').textContent = 'Ghép từ';
  start();
}

// vocab-sprint.js tự về trang chủ khi Back; ở đây chỉ xử lý nút Forward
window.addEventListener('popstate', e => { if (e.state?.tiles) open(); });

// Được showScreen() trong vocab-sprint.js gọi khi ôn thẻ đã lưu
window.initTiles = (_, cards) => start(cards);

// saved: danh sách thẻ đã lưu; bỏ trống thì dùng bộ từ theo bộ lọc loại
function start(saved) {
  const deck = window.VocabDeck.get();
  const type = saved ? 'all' : $('#filter-type').value;
  const qs = shuffle((saved || deck).filter(c => {
    const fits = text => { const n = segments(text).flat().length; return n > 0 && n <= MAX_WORDS; };
    return (type === 'all' || c.type === type) && fits(c.front) && fits(c.back);
  }));
  let i = 0, score = 0, answered = -1; // answered: câu gần nhất đã chấm

  if (!qs.length) {
    box.replaceChildren(el('p', { className: 'vc-msg',
      textContent: `Chưa có thẻ phù hợp. Hãy nạp bộ từ có mỗi mặt tối đa ${MAX_WORDS} từ.` }));
    return;
  }
  draw();

  // retry = true: làm lại câu vừa rồi, không tính điểm
  function draw(retry = false) {
    const c = qs[i];
    const side = reverse ? 'front' : 'back';
    const solution = c[side];
    const segs = segments(solution);
    const accepted = alternatives(solution);
    const fits = words => isPrefix(words, accepted);
    const answer = segs.flat();
    const tiles = shuffle([...answer, ...distractors(c, answer, deck, side)]);
    let picked = [], done = false; // picked: vị trí các ô đã chọn
    let noteShown = false, helped = retry; // helped: được điền hộ hoặc làm lại, không tính điểm

    const answerArea = el('div', { className: 'vt-area vt-answer' });
    const bank = el('div', { className: 'vt-area' });
    const feedback = el('div');
    // Che khung ghép chữ cho đến khi người học chạm vào
    const gate = window.recallGate(el('div', {}, answerArea, bank));
    const check = el('button', { className: 'vc-primary', textContent: 'Kiểm tra', onclick: () => submit(false) });
    const dunno = el('button', { textContent: 'Tôi không biết', onclick: () => submit(true) });

    // Gợi ý: lần đầu hiện ghi chú (nếu có), các lần sau điền hộ từng ô đúng
    const hintBox = el('div', { className: 'vc-hintbox', hidden: true });
    const hint = el('button', { textContent: 'Gợi ý', onclick: () => {
      if (c.note && !noteShown) {
        noteShown = true;
        hintBox.textContent = c.note;
        hintBox.hidden = false;
        return;
      }
      const words = () => picked.map(k => tiles[k]);
      const now = grade(words(), accepted);
      if (now && !countMissing(now)) return; // đã đúng
      while (!fits(words())) picked.pop(); // bỏ các ô đang sai
      const next = tiles.findIndex((w, k) => !picked.includes(k) && fits([...words(), w]));
      if (next >= 0) { picked.push(next); helped = true; }
      render();
    } });

    const tile = (k, onclick, extra = '') => el('button', {
      type: 'button', className: 'vt-tile ' + extra, textContent: tiles[k],
      disabled: done || extra === 'vt-used', onclick
    });

    function render() {
      if (picked.length || done) gate.open(); // Gợi ý hoặc chấm bài thì tự mở
      answerArea.replaceChildren(...picked.map(k =>
        tile(k, () => { picked = picked.filter(x => x !== k); render(); })));
      bank.replaceChildren(...tiles.map((_, k) => picked.includes(k)
        ? tile(k, null, 'vt-used')
        : tile(k, () => { picked.push(k); render(); })));
      check.disabled = done || !picked.length;
    }

    function submit(skipped) {
      if (done) return;
      done = true;
      answered = i;
      const rows = skipped ? null : grade(picked.map(k => tiles[k]), accepted);
      const ok = !!rows && !countMissing(rows), partial = !!rows && !ok;
      if (ok) { if (!helped) score++; ding(); }
      dunno.disabled = hint.disabled = true;
      render();
      // Nút Lưu: dùng chung danh sách "thẻ đã lưu" với flashcard, quiz, điền từ
      const save = el('button', {
        type: 'button', textContent: window.VocabSave.label(c.id),
        onclick: () => window.VocabSave.toggle(c, save)
      });
      save.style.cssText = window.VocabSave.style(c.id);
      feedback.replaceChildren(el('div', { className: 'vc-sheet ' + (ok ? 'vc-sheet-ok' : partial ? 'vc-sheet-warn' : 'vc-sheet-bad') },
        el('div', { className: 'vc-sheet-body', role: 'status' },
          el('strong', { textContent: ok ? 'Chính xác!' : partial ? 'Gần đúng' : skipped ? 'Đáp án' : 'Chưa đúng' }),
          ok ? '' : partial ? answerWithBold(rows, solution)
            : el('div', { className: 'answer-key', textContent: solution }),
          c.example ? el('div', { className: 'vc-ex', textContent: c.example }) : '',
          c.note ? el('div', { className: 'vc-note', textContent: c.note }) : ''),
        el('div', { className: 'vc-row' }, save,
          el('button', { textContent: 'Làm lại', onclick: () => draw(true) })),
        el('button', {
          className: 'vc-primary',
          textContent: i === qs.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo',
          onclick: () => { i++; i < qs.length ? draw() : finish(); }
        })));
    }

    box.replaceChildren(
      el('button', {
        type: 'button', className: 'vt-swap',
        textContent: '🔄 Đảo từ: ' + (reverse ? 'Việt → Anh' : 'Anh → Việt'),
        // Đảo giữa chừng thì câu này không tính điểm (đã thấy cả hai mặt)
        onclick: () => { reverse = !reverse; draw(i > 0 || answered === i); }
      }),
      el('div', { className: 'vc-meta' },
        el('span', { textContent: `Câu ${i + 1}/${qs.length}` }),
        el('span', { textContent: `Điểm: ${score}` })),
      el('div', { className: 'vc-bar' }, el('i', { style: `width:${i / qs.length * 100}%` })),
      el('div', { className: 'vc-q' }, reverse ? c.back : c.front,
        reverse ? '' : speakButtons(c.front),
        !reverse && c.phonetic ? el('div', { className: 'vc-ph', textContent: c.phonetic, style: 'font-weight:400;font-size:1rem' }) : ''),
      gate.wrap,
      el('hr', { style: 'border:0;border-top:1px solid #ccc;margin:16px 0' }),
      el('div', { className: 'vc-tools' }, hint, dunno, check),
      hintBox,
      feedback);
    render();
  }

  function finish() {
    box.replaceChildren(el('div', { className: 'pomodoro-timer vc-result' },
      el('h2', { textContent: 'Hoàn thành' }),
      el('div', { className: 'vc-score', textContent: `${score}/${qs.length}` }),
      el('button', { className: 'vc-primary', textContent: 'Làm lại', onclick: () => start(saved && window.VocabSave.list()) })));
  }
}
})();
