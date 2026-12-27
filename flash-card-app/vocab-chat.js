// Học qua chat: cô Cú dạy từng thẻ, rồi hỏi lại ngay (kiểu Eggbun).
// Nạp SAU vocab-sprint.js. File đó gọi window.initChat(box, cards) khi mở màn "chat".
(() => {
  const { looseClean, matches } = window.VocabMatch;

  // ===== LỜI THOẠI CỦA CÔ CÚ: sửa, thêm, bớt câu trong [] (mỗi lần lấy ngẫu nhiên 1 câu) =====

// Thoại khi đúng
const TALK_RIGHT = [
  'Chuẩn đét luôn, bạn nhớ bài tốt đấy!', 'Đúng rồi nhé, nghĩa và ngữ cảnh đều khớp.',
  'Chính xác! Tiếp tục giữ nhịp này nha.', 'Quá mượt, câu này không làm khó được bạn rồi.',
  'Đúng ý Cô Cú rồi đó!', 'Ghi điểm tuyệt đối cho sự cẩn thận này.',
  'Chuẩn không cần chỉnh, qua câu tiếp thôi!', 'Bạn nắm chắc phần này rồi đấy, tốt lắm.',
  'Chính xác luôn, nãy giờ tập trung có kết quả rồi.', 'Rất tốt! Cứ bình tĩnh làm như vậy là ổn.'
];

// Thoại khi thiếu từ
const TALK_MISSING = [
  'Ý đúng rồi, nhưng bạn nhìn kỹ xem còn sót từ nào không?', 'Gần chạm đích rồi, bổ sung thêm chỗ trống là chuẩn.',
  'Hướng đi đúng rồi đó, chỉ hơi thiếu một chút thôi.', 'Còn thiếu một mảnh ghép nhỏ nữa, bạn rà lại nhé.',
  'Chưa đủ ý lắm, thử nhớ lại xem còn từ gì đi kèm không?', 'Đúng được một nửa rồi, ráng thêm chút nữa là trọn vẹn.',
  'Cẩn thận kẻo sót từ nhé, đọc nhẩm lại cả câu xem sao.', 'Sắp xong rồi! Điền nốt phần còn khuyết là đẹp.',
  'Bạn làm đúng phần chính rồi, thêm từ phụ nữa là chuẩn.', 'Hơi hụt một xíu, kiểm tra lại độ dài của câu nhé.'
];

// Thoại khi sai
const TALK_WRONG = [
  'Chưa khớp rồi, mình hít thở sâu rồi thử lại nhé.', 'Câu này dễ nhầm thật, bạn xem lại nghĩa gốc xem sao.',
  'Chưa đúng lần này, nhưng biết mình hổng ở đâu là tốt rồi.', 'Hơi lệch hướng một chút, đừng vội, cứ từ từ suy luận.',
  'Sai một câu không sao cả, quan trọng là mình hiểu lý do.', 'Chưa trúng đáp án rồi, thử đổi góc nhìn khác xem nhé.',
  'Từ này hơi đánh lừa thị giác nhỉ? Mình làm lại nào.', 'Không phải từ này rồi, bạn bình tĩnh nhớ lại ngữ cảnh nha.',
  'Trật nhịp một chút thôi, tập trung lại cho lượt sau nhé.', 'Chưa chính xác, coi như mình vừa loại được một đáp án sai.'
];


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
  const shuffle = a => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const speakBtn = text => h('span', {},
    [['🔊', 1, 'Nghe phát âm'], ['🐢', 0.3, 'Nghe chậm']].map(([icon, rate, label]) =>
      h('button', { type: 'button', 'aria-label': label, style: 'width:auto;padding:4px 8px;margin-left:4px',
        onclick: () => {
          if (!window.speechSynthesis) return;
          speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text.replace(/\([^)]*\)/g, ''));
          u.lang = 'en-US';
          u.rate = rate;
          speechSynthesis.speak(u);
        } }, icon)));

  const C = '#container #chat-box .chat-app'; // đủ mạnh để thắng style chung của .vc-screen
  document.head.append(h('style', {}, `
/* Khung chat phủ kín màn hình: chỉ vùng tin nhắn cuộn, ô trả lời luôn nằm dưới đáy */
#container:has(.chat-app), #screen-chat:has(.chat-app) { transform:none !important; filter:none !important; backdrop-filter:none !important; animation:none !important; contain:none !important; }
.chat-app { position:fixed; left:0; right:0; top:0; height:100vh; height:100dvh; z-index:1000; display:flex; flex-direction:column; box-sizing:border-box; background:Canvas; color:CanvasText; text-align:left; }
.chat-app * { box-sizing:border-box; }
.chat-app > * { width:100%; max-width:720px; margin-left:auto; margin-right:auto; }
.chat-head { flex:none; display:flex; align-items:center; gap:10px; padding:calc(8px + env(safe-area-inset-top, 0px)) 12px 8px; border-bottom:1px solid rgba(127,127,127,.25); }
.chat-avatar { flex:none; width:36px; height:36px; border-radius:50%; display:grid; place-items:center; font-size:1.25rem; background:rgba(37,99,235,.15); }
.chat-title { flex:1; min-width:0; }
.chat-title strong { display:block; line-height:1.2; }
.chat-title small { opacity:.7; }
.chat-bar { height:4px; border-radius:4px; margin-top:4px; background:rgba(127,127,127,.25); overflow:hidden; }
.chat-bar i { display:block; height:100%; width:0; background:#16a34a; transition:width .3s; }
.chat-log { flex:1 1 0; min-height:0; overflow-y:auto; overscroll-behavior:contain; display:flex; flex-direction:column; gap:10px; padding:12px; }
.chat-log::before { content:''; margin-top:auto; } /* tin nhắn dồn từ dưới lên như app chat */
.chat-log > .chat-locked { display:none; } /* tin cũ bị che trong lúc kiểm tra */
.chat-saved { align-self:center; font-size:.8rem; opacity:.7; margin-left:4px; }
.chat-row { display:flex; align-items:flex-end; gap:6px; flex:none; }
.chat-row > .chat-avatar { width:28px; height:28px; font-size:1rem; }
.chat-msg { max-width:80%; padding:9px 14px; border-radius:18px; line-height:1.5; overflow-wrap:anywhere; white-space:pre-line; flex:none; }
.chat-bot { background:rgba(127,127,127,.16); border-bottom-left-radius:4px; }
.chat-me { align-self:flex-end; background:#2563eb; color:#fff; border-bottom-right-radius:4px; }
.chat-msg.ok { background:rgba(22,163,74,.22); } .chat-msg.no { background:rgba(220,38,38,.2); } .chat-msg.warn { background:rgba(234,179,8,.32); }
.chat-msg.chat-recalled { background:transparent; color:inherit; border:1px solid rgba(127,127,127,.4); font-style:italic; opacity:.65; }
.chat-big { display:block; font-size:1.35rem; }
.chat-typing { display:flex; gap:4px; padding:14px; }
.chat-typing i { width:7px; height:7px; border-radius:50%; background:currentColor; opacity:.3; animation:chat-blink 1s infinite; }
.chat-typing i:nth-child(2) { animation-delay:.15s; } .chat-typing i:nth-child(3) { animation-delay:.3s; }
@keyframes chat-blink { 40% { opacity:1; } }
@media (prefers-reduced-motion: reduce) { .chat-typing i { animation:none; } }
.chat-system { flex:none; align-self:center; font-size:.85rem; opacity:.6; }
.chat-blocked { min-height:46px; display:grid; place-items:center; padding:8px 16px; border-radius:23px; background:rgba(127,127,127,.14); opacity:.7; font-size:.95rem; text-align:center; }
.chat-composer { flex:none; padding:8px 12px calc(8px + env(safe-area-inset-bottom, 0px)); border-top:1px solid rgba(127,127,127,.25); max-height:65%; overflow-y:auto; }
.chat-dock { display:flex; flex-direction:column; gap:8px; min-height:46px; }
${C} button { width:auto; min-height:40px; margin:0; padding:6px 14px; font-size:16px; line-height:1.3; border-radius:999px; border:1px solid rgba(127,127,127,.4); background:transparent; color:inherit; box-shadow:none; cursor:pointer; }
${C} button.vc-primary { background:#2563eb; border-color:#2563eb; color:#fff; }
${C} button:disabled { opacity:.4; cursor:default; }
${C} .chat-back { border:0; padding:0; width:36px; font-size:1.6rem; }
${C} .chat-send { flex:none; width:46px; height:46px; padding:0; font-size:1.2rem; }
${C} .chat-react button { min-height:28px; padding:0 6px; font-size:.95rem; border:0; opacity:.7; }
.chat-react { display:flex; flex-wrap:wrap; flex:0 1 auto; white-space:nowrap; }
.chat-react:has(> :only-child) { flex:none; }
.chat-quick { display:flex; flex-wrap:wrap; gap:8px; justify-content:flex-end; }
.chat-inputrow { display:flex; align-items:flex-end; gap:8px; }
${C} .chat-inputrow input { flex:1; min-width:0; width:auto; min-height:46px; margin:0; padding:8px 16px; font-size:16px; border-radius:23px; border:1px solid rgba(127,127,127,.4); background:rgba(127,127,127,.08); color:inherit; }
.chat-line { flex:1; min-width:0; min-height:52px; max-height:30vh; overflow-y:auto; display:flex; flex-wrap:wrap; align-content:flex-start; gap:6px; padding:5px; border-radius:23px; border:1px solid rgba(127,127,127,.4); background:rgba(127,127,127,.08); }
.chat-pool { display:flex; flex-wrap:wrap; gap:6px; justify-content:center; }
.chat-setup { display:flex; flex-direction:column; gap:14px; max-width:480px; margin:0 auto; padding:16px; text-align:left; }
.chat-setup h2, .chat-setup h3 { margin:0; }
.chat-setup h3 { font-size:1rem; }
.chat-options { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
#container #chat-box .chat-setup button { width:100%; min-height:48px; margin:0; padding:10px; font-size:16px; line-height:1.4; border-radius:14px; border:2px solid rgba(127,127,127,.35); background:transparent; color:inherit; box-shadow:none; cursor:pointer; }
#container #chat-box .chat-setup button[aria-pressed="true"] { border-color:#2563eb; background:rgba(37,99,235,.15); }
#container #chat-box .chat-setup button.vc-primary { background:#2563eb; border-color:#2563eb; color:#fff; }
.chat-setup small, .chat-timed small { display:block; opacity:.7; }
#container #chat-box button.chat-timed { display:block; width:100%; max-width:448px; min-height:48px; margin:10px auto; padding:10px; font-size:16px; line-height:1.4; border-radius:14px; border:2px solid rgba(127,127,127,.35); background:transparent; color:inherit; box-shadow:none; cursor:pointer; }
#container #chat-box button.chat-timed[aria-pressed="true"] { border-color:#2563eb; background:rgba(37,99,235,.15); }
`));

  const section = h('section', { class: 'vc-screen', id: 'screen-chat', hidden: true }, h('div', { id: 'chat-box' }));
  document.getElementById('container').append(section);

  const modes = document.querySelector('#screen-home .modes');
  modes.insertBefore(h('button', { class: 'mode', type: 'button', 'data-go': 'chat' },
    h('span', { 'aria-hidden': 'true' }, '💬'), h('strong', {}, 'Học qua chat'),
    h('small', {}, 'Trò chuyện cùng cô Cú')), modes.querySelector('#btn-saved-session') || modes.lastElementChild);

  // "It is ... (Trời ...)" -> câu tiếng Anh và bản dịch
  function splitExample(ex) {
    const m = ex.trim().match(/^(.*?)\s*\(([^()]*)\)\s*\.?$/);
    return m && m[1] ? { en: m[1], vi: m[2] } : { en: ex.trim(), vi: '' };
  }

  // Tách mảnh giống vocab-tiles.js, nhưng bỏ dấu "+" của cấu trúc ngữ pháp
  const segments = text => text.normalize('NFC').toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .split(/[,;\/]/)
    .map(s => s.match(/[\p{L}\p{M}\p{N}'’-]+/gu) || [])
    .filter(s => s.length);

  // Chấm tiếng Việt: giữ dấu, nhưng "hòa" và "hoà" coi như nhau
  const viKey = text => (String(text).toLowerCase().normalize('NFD')
    .match(/[\p{L}\p{M}\p{N}]+/gu) || [])
    .map(w => w.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '') + (w.match(/[\u0300\u0301\u0303\u0309\u0323]/g) || []).join(''))
    .join(' ');
  // Nghĩa "xin chào, chào bạn (thân mật)" -> gõ một trong các nghĩa là đúng
  function viMatches(value, back) {
    const parts = t => t.replace(/\([^)]*\)/g, ' ').split(/[,;\/]/).map(viKey).filter(Boolean);
    const accepted = parts(back), typed = parts(value);
    return viKey(value) === viKey(back) || (typed.length > 0 && typed.every(t => accepted.includes(t)));
  }

  // Ba kết quả: Đúng (xanh) / Thiếu (vàng) / Sai (đỏ)
  const RESULT = {
    ok: ['✅', TALK_RIGHT],
    warn: ['🟡', TALK_MISSING],
    no: ['❌', TALK_WRONG]
  };
  function verdict(cls, ...extra) {
    const [label, lines] = RESULT[cls];
    const line = lines[Math.floor(Math.random() * lines.length)] || '';
    return { cls, body: [h('strong', {}, label + ' '), line, ...extra] };
  }

  const enKey = text => (String(text).normalize('NFC').toLowerCase().replace(/’/g, "'")
    .match(/[\p{L}\p{M}\p{N}']+/gu) || []).join(' ');
  // Thiếu = mọi từ đã trả lời đều đúng và đúng thứ tự, nhưng ít từ hơn đáp án
  function isMissing(value, targets, key) {
    const typed = key(value).split(' ').filter(Boolean);
    return typed.length > 0 && targets.some(t => {
      const words = key(t).split(' ');
      let i = 0;
      for (const w of words) if (w === typed[i]) i++;
      return i === typed.length && typed.length < words.length;
    });
  }
  const variants = text => text.replace(/\([^)]*\)/g, ' ').split(/[,;\/]/).map(t => t.trim()).filter(Boolean);

  // Gợi ý: ưu tiên "note" của thẻ (che đáp án nếu note có nhắc tới).
  // Không có note: hé tối đa 3 từ ngẫu nhiên; đáp án chỉ có 1 từ thì hé tối đa 3 chữ cái
  function hintFor(card, key) {
    const answers = variants(card[key]);
    if (card.note && card.note.trim()) {
      const note = answers.reduce((text, a) => text.replace(
        new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), '___'), card.note);
      return '💡 Gợi ý: ' + note;
    }
    const words = (answers[0] || card[key]).split(/\s+/);
    const units = words.length > 1 ? words : [...words[0]];
    const count = Math.min(3, Math.max(1, Math.floor(units.length / 2)));
    const open = new Set(shuffle(units.map((u, i) => i)).slice(0, count));
    const shown = units.map((u, i) => open.has(i) ? u : words.length > 1 ? '___' : '_');
    return '💡 Gợi ý: ' + shown.join(' ');
  }

  // Mảnh của đáp án (phương án đầu tiên) + vài mảnh nhiễu dài tương đương
  function wordTiles(card, deck, key) {
    const answer = segments(card[key])[0] || [card[key]];
    let pool = shuffle([...new Set(deck.filter(c => c.id !== card.id).flatMap(c => segments(c[key]).flat()))]
      .filter(w => !answer.includes(w)));
    const extra = [];
    for (let i = 0; i < (answer.length >= 4 || answer.length === 1 ? 3 : 2) && pool.length; i++) {
      const len = answer[i % answer.length].length;
      const best = pool.reduce((a, b) => Math.abs(b.length - len) < Math.abs(a.length - len) ? b : a);
      extra.push(best);
      pool = pool.filter(w => w !== best);
    }
    return [...answer, ...extra];
  }

  const SEC_MAX = 30, SEC_MIN = 5; // chế độ áp lực thời gian: số giây mỗi câu (tối đa, tối thiểu)
  const clockText = sec => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  const MAX_MESSAGES = 200; // quá mức này thì xóa tin cũ nhất
  const CHECK_FROM = 20;    // bài từ 20 thẻ trở lên thì có chặng kiểm tra
  const CHECK_EVERY = 5;    // cứ 5 thẻ kiểm tra một lần

  // opts.anhViet: hỏi tiếng Anh, trả lời tiếng Việt. opts.quick: kiểm tra thẳng, không dạy trước
  function start(box, cards, count, useTiles, again, relearnWith, { anhViet, quick, timed, seconds }) {
    const ansKey = anhViet ? 'back' : 'front';
    let alive = true, timer = 0, done = 0, right = 0;
    const lesson = shuffle(cards).slice(0, count);
    const relearn = () => relearnWith(lesson);
    const queue = lesson.map(card => ({ card, retry: false }));
    const total = queue.length;
    let current = null;      // thẻ mà tin nhắn của cô Cú đang nói tới
    let batch = [];          // các thẻ vừa học, chờ kiểm tra chặng
    const revealed = new Map(); // id thẻ -> tin nhắn đang lộ đáp án của thẻ đó
    const missed = new Set(); // thẻ chưa đúng ngay lần đầu (không tính lần "Làm lại")
    const reacted = new Map(); // id thẻ -> số tin nhắn của thẻ đó đang có emoji
    const answered = new Set(); // thẻ đã trả lời xong (đúng hoặc đã hiện đáp án)
    let deadline = 0, ticker = 0;
    let draft = () => '';        // câu đang gõ / ghép dở
    let blocked = false;         // hết giờ: ô nhập bị "chặn" cho tới khi chọn lưu hay không
    const blockedBar = () => blocked ? [h('div', { class: 'chat-blocked', role: 'status' }, 'Hiện người dùng không nhận tin nhắn')] : [];
    let submitDraft = () => {};  // chấm câu đang dở khi hết giờ
    const clock = h('small', {}, timed ? ` · ⏱ ${clockText(seconds)}` : '');
    const deck = window.VocabDeck.get();
    const bar = h('i'), counter = h('small', {}, `0/${total} thẻ`);
    const log = h('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite' });
    const dock = h('div', { class: 'chat-dock' });
    const app = h('div', { class: 'chat-app' },
      h('div', { class: 'chat-head' },
        h('button', { type: 'button', class: 'chat-back', 'aria-label': 'Quay lại', onclick: () => history.back() }, '‹'),
        h('span', { class: 'chat-avatar', 'aria-hidden': 'true' }, '🦉'),
        h('div', { class: 'chat-title' }, h('strong', {}, 'Cô Cú'), counter, clock, h('div', { class: 'chat-bar' }, bar))),
      log, h('div', { class: 'chat-composer' }, dock));
    box.replaceChildren(app);

    // Lấy màu nền và chữ của app hiện tại (sáng/tối) cho khung phủ
    for (let el = box; el; el = el.parentElement) {
      const bg = getComputedStyle(el).backgroundColor;
      if (bg !== 'transparent' && !/rgba\(.*,\s*0(\.\d+)?\)$/.test(bg)) { app.style.backgroundColor = bg; break; }
    }
    app.style.color = getComputedStyle(box).color;

    const scroll = () => { log.scrollTop = log.scrollHeight; };
    // Ô trả lời cao/thấp đi thì vùng chat co giãn: tự bám đáy, người dùng khỏi phải vuốt
    const watcher = window.ResizeObserver && new ResizeObserver(scroll);
    watcher?.observe(log);
    // Bàn phím ảo mở lên: co khung theo phần màn hình còn nhìn thấy
    const vv = window.visualViewport;
    const fit = () => {
      if (!vv || vv.scale > 1.01) return; // đang phóng to thì để yên
      app.style.height = vv.height + 'px';
      app.style.top = vv.offsetTop + 'px';
    };
    vv?.addEventListener('resize', fit);
    vv?.addEventListener('scroll', fit);
    fit();

    // Thả emoji vào tin của cô Cú = lưu thẻ (dùng chung danh sách với vocab-sprint); gỡ hết emoji = bỏ lưu
    function setSaved(card, on) {
      const save = window.VocabSave;
      if (save && save.isSaved(card.id) !== on) save.toggle(card, null);
    }
    function reactions(card) {
      const wrap = h('div', { class: 'chat-react' });
      let mine = '';
      const pick = emoji => {
        if (!mine !== !emoji) {
          const n = (reacted.get(card.id) || 0) + (emoji ? 1 : -1);
          reacted.set(card.id, n);
          setSaved(card, n > 0);
        } else if (emoji) setSaved(card, true);
        mine = emoji;
        closed();
      };
      const closed = () => wrap.replaceChildren(...[
        h('button', {
          type: 'button', 'aria-label': mine ? 'Đổi cảm xúc ' + mine : 'Thả cảm xúc để lưu thẻ',
          onclick: open
        }, mine || '☺+'),
        mine && h('span', { class: 'chat-saved' }, 'Đã lưu ✓')
      ].filter(Boolean));
      const open = () => wrap.replaceChildren(...['👍', '❤️', '😂', '😮', '😢', '😡'].map(e =>
        h('button', { type: 'button', onclick: () => pick(e === mine ? '' : e) }, e)));
      closed();
      return wrap;
    }
    const botRow = (...kids) => h('div', { class: 'chat-row' },
      h('span', { class: 'chat-avatar', 'aria-hidden': 'true' }, '🦉'), ...kids);
    function add(cls, ...kids) {
      const msg = h('div', { class: 'chat-msg ' + cls }, ...kids);
      log.append(cls.startsWith('chat-bot') ? botRow(msg, ...(current ? [reactions(current)] : [])) : msg);
      while (log.children.length > MAX_MESSAGES) log.firstElementChild.remove();
      scroll();
    }
    // Thu hồi đúng 1 tin: tin đã hiện đáp án của thẻ sắp được hỏi lại. Đã trả lời đúng thì thôi
    function recall(card) {
      const row = revealed.get(card.id);
      if (!row) return;
      revealed.delete(card.id);
      row.querySelector('.chat-react')?.remove();
      const msg = row.querySelector('.chat-msg');
      msg.className = 'chat-msg chat-bot chat-recalled';
      msg.replaceChildren('Đã thu hồi');
    }
    function say(list, then) {
      dock.replaceChildren(...blockedBar());
      let i = 0;
      const next = () => {
        if (!alive) return;
        if (i >= list.length) return then();
        const typing = botRow(h('div', { class: 'chat-msg chat-bot chat-typing', 'aria-label': 'Cô Cú đang nhập' }, h('i'), h('i'), h('i')));
        log.append(typing);
        scroll();
        timer = setTimeout(() => {
          typing.remove();
          const m = list[i++];
          add('chat-bot ' + (m.cls || ''), ...[].concat(m.body || m));
          next();
        }, 400);
      };
      next();
    }
    function choices(...list) {
      dock.replaceChildren(h('div', { class: 'chat-quick' }, list.map(([label, fn], i) => h('button', {
        type: 'button', class: i ? '' : 'vc-primary',
        onclick: () => { add('chat-me', label); fn(); }
      }, label))), ...blockedBar());
      scroll();
    }

    // Kéo một từ trong câu: bản nổi đi theo ngón tay, các từ khác trượt ra nhường chỗ.
    // Trả về hàm cho biết lần chạm vừa rồi có phải là kéo không
    function movable(chip, line) {
      let dragged = false, busy = false;
      chip.addEventListener('pointerdown', start => {
        if (start.button || busy) return;
        dragged = false;
        let ghost = null, origin;
        const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160;
        const lift = start.pointerType === 'touch' ? 24 : 0; // nhấc lên để ngón tay không che mất từ
        const place = e => {
          ghost.style.transform = `translate(${e.clientX - start.clientX}px, ${e.clientY - start.clientY - lift}px) scale(1.1)`;
        };
        // Chuyển chip tới trước "ref", các từ bị đổi chỗ trượt từ vị trí cũ sang vị trí mới
        const reorder = ref => {
          const others = [...line.children].filter(el => el !== chip);
          const before = others.map(el => el.getBoundingClientRect());
          line.insertBefore(chip, ref);
          others.forEach((el, i) => {
            el.getAnimations().forEach(a => a.cancel());
            const now = el.getBoundingClientRect();
            const x = before[i].left - now.left, y = before[i].top - now.top;
            if (x || y) el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: smooth, easing: 'ease-out' });
          });
        };
        const move = e => {
          if (e.pointerId !== start.pointerId) return;
          if (!ghost) {
            if (Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 6) return;
            dragged = busy = true;
            origin = chip.getBoundingClientRect();
            ghost = chip.cloneNode(true);
            ghost.setAttribute('aria-hidden', 'true');
            Object.assign(ghost.style, {
              position: 'fixed', left: origin.left + 'px', top: origin.top + 'px', width: origin.width + 'px', maxWidth: 'none',
              margin: '0', zIndex: '1001', pointerEvents: 'none', background: 'Canvas', color: 'CanvasText',
              boxShadow: '0 8px 20px rgba(0,0,0,.3)'
            });
            (line.closest('.chat-app') || document.body).append(ghost);
            chip.style.opacity = '.25'; // bóng mờ đánh dấu chỗ sẽ thả
            line.style.position = 'relative';
          }
          place(e);
          const box = line.getBoundingClientRect();
          if (e.clientY < box.top - 60 || e.clientY > box.bottom + 60) return; // kéo ra xa thì giữ nguyên chỗ
          if (e.clientY < box.top + 16) line.scrollTop -= 8;
          else if (e.clientY > box.bottom - 16) line.scrollTop += 8;
          const x = e.clientX - box.left - line.clientLeft;
          const y = Math.max(0, Math.min(e.clientY - box.top, box.height - 1)) - line.clientTop + line.scrollTop;
          // Tính theo offset (không bị hiệu ứng trượt làm lệch) nên các từ không nhảy qua nhảy lại
          const ref = [...line.children].filter(el => el !== chip).find(el =>
            y < el.offsetTop || (y < el.offsetTop + el.offsetHeight + 6 && x < el.offsetLeft + el.offsetWidth / 2)) || null;
          if (ref !== chip.nextElementSibling) reorder(ref);
        };
        const end = e => {
          if (e.pointerId !== start.pointerId) return;
          document.removeEventListener('pointermove', move);
          document.removeEventListener('pointerup', end);
          document.removeEventListener('pointercancel', end);
          if (!ghost) return;
          const done = () => { ghost.remove(); chip.style.opacity = ''; busy = false; };
          const to = chip.getBoundingClientRect();
          const landing = ghost.animate([{ transform: ghost.style.transform },
            { transform: `translate(${to.left - origin.left}px, ${to.top - origin.top}px)` }],
            { duration: smooth, easing: 'ease-out', fill: 'forwards' });
          landing.onfinish = landing.oncancel = done;
        };
        document.addEventListener('pointermove', move);
        document.addEventListener('pointerup', end);
        document.addEventListener('pointercancel', end);
      });
      return () => dragged;
    }

    // Ô trả lời: ghép mảnh hoặc tự gõ
    function answerBox(words, send, giveUp, hint) {
      const skip = giveUp && h('button', { type: 'button', onclick: giveUp }, 'Không biết');
      const help = hint && h('button', { type: 'button', onclick: hint }, 'Gợi ý');
      const submit = value => { if (value) { draft = () => ''; add('chat-me', value); send(value); } };
      const button = h('button', { type: 'button', class: 'vc-primary chat-send', 'aria-label': 'Gửi' }, '➤');
      const quick = skip && h('div', { class: 'chat-quick' }, help, skip);
      const show = (...parts) => dock.replaceChildren(...parts.filter(Boolean));
      if (!useTiles) {
        const input = h('input', { type: 'text', placeholder: 'Nhắn câu trả lời…', 'aria-label': 'Câu trả lời', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
        button.addEventListener('click', () => submit(input.value.trim()));
        input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) button.click(); });
        show(quick, h('div', { class: 'chat-inputrow' }, input, button));
        draft = () => input.value.trim();
        input.focus({ preventScroll: true });
      } else {
        const line = h('div', { class: 'chat-line' });
        const pool = h('div', { class: 'chat-pool' }, shuffle(words).map(w => {
          const chip = h('button', { type: 'button' }, w);
          // Mảnh gốc chỉ ẩn đi để giữ chỗ, dòng trả lời nhận một bản sao
          chip.addEventListener('click', () => {
            const copy = h('button', { type: 'button', style: 'touch-action:none;user-select:none;-webkit-user-select:none' }, w);
            const wasDragged = movable(copy, line);
            copy.addEventListener('click', e => {
              if (wasDragged() && e.detail) return; // vừa kéo xong thì không gỡ từ
              copy.remove();
              chip.style.visibility = '';
              button.disabled = !line.children.length;
            });
            chip.style.visibility = 'hidden';
            line.append(copy);
            line.scrollTop = line.scrollHeight;
            button.disabled = false;
          });
          return chip;
        }));
        button.disabled = true;
        button.addEventListener('click', () => submit([...line.children].map(b => b.textContent).join(' ')));
        show(quick, h('div', { class: 'chat-inputrow' }, line, button), pool);
        draft = () => [...line.children].map(b => b.textContent).join(' ');
        // Giữ sẵn chỗ bằng cả kho mảnh (tối đa 30vh) để nút không nhảy khi ghép
        line.style.height = Math.max(52, pool.offsetHeight + 12) + 'px';
      }
      scroll();
    }

    const timeLeft = () => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    function startClock() {
      if (!timed || deadline) return;
      deadline = Date.now() + seconds * 1000;
      ticker = setInterval(() => {
        const left = timeLeft();
        clock.textContent = ` · ⏱ ${clockText(left)}`;
        clock.style.color = left <= 10 ? '#dc2626' : '';
        if (!left) timeUp();
      }, 250);
    }
    // Hết giờ: dừng cô Cú lại, chấm luôn câu đang dở, thẻ chưa làm tính là chưa thuộc
    function timeUp() {
      clearInterval(ticker);
      clearTimeout(timer);
      log.querySelectorAll('.chat-typing').forEach(el => el.parentElement.remove());
      submitDraft();
      log.append(h('div', { class: 'chat-system' }, '(Hết giờ)'));
      blocked = true;
      const skipped = lesson.filter(c => !answered.has(c));
      counter.textContent = `${answered.size}/${total} thẻ`;
      bar.style.width = (answered.size / total * 100) + '%';
      skipped.forEach(c => missed.add(c));
      queue.length = 0;
      finish(`⏰ Cô tự nộp bài cho bạn rồi. Đúng ngay ${right}/${total} thẻ, còn ${skipped.length} thẻ chưa làm xong.`);
    }

    const checkDue = () => !quick && total >= CHECK_FROM && batch.length >= CHECK_EVERY && queue.some(x => !x.retry);
    function nextCard() {
      if (checkDue()) return checkpoint();
      const item = queue.shift();
      if (!item) return finish();
      if (item.retry) recall(item.card); // sắp hỏi lại từ làm sai
      item.retry || quick ? quiz(item) : teach(item);
    }
    function stepDone() {
      bar.style.width = (++done / total * 100) + '%';
      counter.textContent = `${done}/${total} thẻ`;
      nextCard();
    }

    // Che tin cũ, hỏi lần lượt các thẻ, xong thì mở ra và báo điểm cho done()
    function runTest(cards, intro, done, gate) {
      let i = 0, score = 0;
      current = null;
      [...log.children].forEach(el => el.classList.add('chat-locked'));
      say(intro, () => gate ? choices(['Kiểm tra tôi', ask]) : ask());
      function ask() {
        if (i >= cards.length) {
          current = null;
          log.querySelectorAll('.chat-locked').forEach(el => el.classList.remove('chat-locked'));
          return done(score);
        }
        quiz({ card: cards[i] }, ok => {
          if (ok) score++;
          i++;
          ask();
        });
      }
    }

    // Chặng giữa bài: ôn các thẻ vừa học
    function checkpoint() {
      const cards = shuffle(batch), n = cards.length;
      batch = [];
      runTest(cards, [
        `Mình dừng chân một chút nha! 🌿 Bạn vừa học thêm ${n} thẻ rồi đó, giỏi lắm.`,
        `Cô tạm cất tin nhắn cũ để bạn tự nhớ lại. Bấm “Kiểm tra tôi” nhé, làm xong ${n} câu là cô mở ra ngay. Quên cũng không sao đâu!`
      ], score => say([`Xong chặng này rồi! Bạn nhớ đúng ngay ${score}/${n} thẻ. ${score === n ? '🌟' : '💪'} Cô đã mở lại tin nhắn cũ, bạn kéo lên xem thoải mái nhé.`],
        () => choices(['Học tiếp nào', nextCard])), true);
    }

    function teach(item) {
      const c = item.card;
      current = c;
      say([
        c.type === 'grammar' ? 'Mình học một cấu trúc nhé!' : 'Từ mới đây!',
        { body: [h('strong', { class: 'chat-big' }, c.front), c.phonetic, speakBtn(c.front)] },
        `Nghĩa là: ${c.back}`
      ], () => menu(false));

      // Ba lựa chọn sau mỗi thẻ; đã xem ví dụ rồi thì ẩn nút xem
      function menu(seen) {
        const list = [];
        if (!seen && (c.example || c.note))
          list.push([c.example ? 'Cho mình xem ví dụ' : 'Cho mình xem ghi chú', showExample]);
        list.push(['Tiếp theo', () => quiz(item)]);
        if (c.example) list.push(['Viết lại ví dụ', () => sentence(splitExample(c.example), () => quiz(item))]);
        choices(...list);
      }
      function showExample() {
        const more = [];
        if (c.example) more.push({ body: [c.example, ' ', speakBtn(splitExample(c.example).en)] });
        if (c.note) more.push('💡 ' + c.note);
        say(more, () => menu(true));
      }
    }

    // Sai lần đầu được gợi ý, sai lần hai hiện đáp án và gặp lại ở cuối
    // Có onCheck = đang kiểm tra chặng: không tính điểm bài, không xếp lại hàng, tự sang câu
    // redo = bấm "Làm lại": chỉ để luyện, không tính điểm, không tính vào từ chưa thuộc
    function quiz(item, onCheck, redo) {
      current = item.card;
      const c = item.card, words = wordTiles(c, deck, ansKey);
      let tries = 0, flawless = true, hinted = false;
      say([anhViet
        ? { body: [`“${c.front}” nghĩa là gì?`, speakBtn(c.front)] }
        : `Câu nào trong tiếng Anh có nghĩa là “${c.back}”?`], ask);
      function ask() {
        answerBox(words, check, giveUp, !hinted && showHint);
        startClock();
        submitDraft = () => {
          const value = draft();
          if (!value || onCheck) return;
          add('chat-me', value);
          if (!isRight(value)) return;
          answered.add(c);
          if (flawless && !item.retry) right++;
        };
      }
      const isRight = value => anhViet ? viMatches(value, c.back) : matches(value, c.front);
      // Sai, thiếu hoặc xin gợi ý đều không còn là "đúng ngay" (trừ khi đang "Làm lại")
      function slip() {
        flawless = false;
        if (!redo) missed.add(c);
      }
      function showHint() {
        add('chat-me', 'Gợi ý');
        submitDraft = () => {};
        hinted = true;
        slip();
        say([hintFor(c, ansKey)], ask);
      }
      function giveUp() {
        add('chat-me', 'Mình không biết');
        submitDraft = () => {};
        slip();
        reveal({ cls: 'no', body: ['Đáp án là: ', h('strong', {}, c[ansKey])] });
      }
      function check(value) {
        submitDraft = () => {};
        if (isRight(value)) {
          answered.add(c);
          revealed.delete(c.id);
          if (flawless && !item.retry && !onCheck) right++;
          return say([verdict('ok')], () => {
            if (onCheck) return onCheck(flawless);
            if (!item.retry) batch.push(c);
            after(stepDone);
          });
        }
        slip();
        // Thiếu từ: báo vàng, cho bổ sung, không tính là một lần sai
        if (isMissing(value, variants(c[ansKey]), anhViet ? viKey : enKey))
          return say([verdict('warn')], ask);
        // Sai lần một: chỉ nói thoại rồi hỏi lại. Sai lần hai: hiện đáp án
        if (!tries++) return say([verdict('no')], ask);
        reveal(verdict('no', '\nĐáp án là: ', h('strong', {}, c[ansKey])));
      }
      function reveal(message) {
        answered.add(c);
        say([message], () => {
          revealed.set(c.id, log.lastElementChild);
          if (onCheck) return onCheck(false);
          if (!item.retry) batch.push(c);
          after(() => {
            if (item.retry) return stepDone();
            queue.push({ card: c, retry: true });
            nextCard();
          }, !item.retry);
        });
      }

      // Trả lời xong thì dừng lại, chờ người học chọn rồi mới sang từ khác
      function after(go, again = false) {
        if (timed) return go(); // đang tính giờ: tự sang câu, không có "Làm lại"
        const label = checkDue() ? 'Tiếp theo' : queue.length || again ? (quick ? 'Câu tiếp' : 'Từ mới') : 'Xem kết quả';
        const list = [[label, go]];
        if (quick) list.push(['Làm lại', () => { recall(c); quiz({ card: c }, () => after(go, again), true); }]);
        else if (c.example) list.push(['Viết lại ví dụ', () => sentence(splitExample(c.example), go, label)]);
        choices(...list);
      }
    }

    // Luyện thêm do người học tự chọn; xong thì gọi then()
    function sentence(ex, then, label = 'Tiếp theo') {
      const toVi = anhViet && !!ex.vi;
      const goal = toVi ? ex.vi : ex.en;
      const prompt = toVi ? `Dịch câu này sang tiếng Việt nhé: “${ex.en}”`
        : ex.vi ? `Viết câu này bằng tiếng Anh nhé: “${ex.vi}”` : `Viết lại câu này nhé: “${ex.en}”`;
      const next = () => choices([label, then]);
      say([prompt], () => answerBox(goal.split(/\s+/).filter(Boolean), answer => {
        const ok = toVi ? viKey(answer) === viKey(goal) : looseClean(answer) === looseClean(goal);
        const cls = ok ? 'ok' : isMissing(answer, [goal], toVi ? viKey : enKey) ? 'warn' : 'no';
        say([ok ? verdict(cls) : verdict(cls, `\nCâu đúng là: ${goal}`)], next);
      }, () => { add('chat-me', 'Mình không biết'); say([`Câu đúng là: ${goal}`], next); }));
    }

    function finish(summary) {
      current = null;
      clearInterval(ticker);
      const spare = timed && !summary ? ` Còn dư ${clockText(timeLeft())} nữa đó!` : '';
      say([summary || `Xong bài rồi! Bạn trả lời đúng ngay ${right}/${total} thẻ. ${right === total ? '🏆' : '💪'}${spare}`],
        () => review([...missed], () => {
          blocked = false;
          say(['Giờ mình thử xem bạn còn nhớ được bao nhiêu nhé. Nhớ lại được mới là thuộc thật đó! 🌱'],
            () => choices(
              ['Kiểm tra tôi', pickSize],
              ['Học lại', relearn],
              ['Thoát', () => history.back()]));
        }));
    }

    // Liệt kê tối đa 10 từ chưa thuộc rồi hỏi có lưu không (lưu tất cả, kể cả phần sau dấu "...")
    function review(list, then) {
      current = null;
      if (!list.length) return then();
      const lines = list.slice(0, 10).map(c => `• ${c.front}: ${c.back}`);
      if (list.length > 10) lines.push('...');
      const save = window.VocabSave;
      const unsaved = save ? list.filter(c => !save.isSaved(c.id)) : [];
      const msgs = [`Có ${list.length} từ bạn chưa thuộc nè:\n${lines.join('\n')}`];
      if (save) msgs.push(unsaved.length ? 'Bạn có muốn lưu lại để ôn sau không?' : 'Mấy từ này bạn đã lưu hết rồi đó.');
      say(msgs, () => {
        if (!unsaved.length) return then();
        choices(
          ['Lưu từ', () => {
            unsaved.forEach(c => setSaved(c, true));
            say([`Cô đã lưu ${unsaved.length} từ cho bạn rồi nhé. ✅`], then);
          }],
          ['Không lưu', then]);
      });
    }

    // Dưới 20 thẻ: kiểm tra hết. Từ 20 thẻ: người học chọn sẵn hoặc tự nhập số thẻ
    function pickSize() {
      if (total < CHECK_FROM) return finalTest(total);
      say([`Bạn muốn kiểm tra bao nhiêu thẻ? Chọn sẵn, hoặc nhập số từ 1 đến ${total} nha.`], ask);
      function ask() {
        const input = h('input', { type: 'number', inputmode: 'numeric', min: 1, max: total, placeholder: 'Tự nhập số thẻ…', 'aria-label': 'Số thẻ muốn kiểm tra' });
        const send = () => {
          const n = Number(input.value);
          if (!input.value) return;
          add('chat-me', input.value);
          if (Number.isInteger(n) && n >= 1 && n <= total) return finalTest(n);
          say([`Số này chưa được rồi. Bạn nhập số từ 1 đến ${total} giúp cô nhé.`], ask);
        };
        input.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
        const presets = [10, 20].filter(n => n < total).map(n => [`${n} thẻ`, n]).concat([['Tất cả', total]]);
        dock.replaceChildren(
          h('div', { class: 'chat-quick' }, presets.map(([label, n]) =>
            h('button', { type: 'button', onclick: () => { add('chat-me', label); finalTest(n); } }, label))),
          h('div', { class: 'chat-inputrow' }, input,
            h('button', { type: 'button', class: 'vc-primary chat-send', 'aria-label': 'Gửi', onclick: send }, '➤')));
        scroll();
      }
    }

    // Bốc ngẫu nhiên n thẻ của bài, che tin cũ đến khi làm xong
    function finalTest(n) {
      const before = new Set(missed);
      missed.clear(); // chỉ liệt kê từ sai của lần kiểm tra này
      runTest(shuffle(lesson).slice(0, n),
        [`Bắt đầu nhé! Cô hỏi ${n} thẻ, tin nhắn cũ tạm cất đi để bạn tự nhớ. 🤫`],
        score => say([`Bạn nhớ đúng ngay ${score}/${n} thẻ. ${score === n ? 'Xuất sắc! 🏆' : 'Cố lên, ôn thêm chút là thuộc hết! 💪'} Tin nhắn cũ mở lại rồi đó.`],
          () => {
            const wrong = [...missed];
            before.forEach(c => missed.add(c));
            review(wrong, () => choices(['Học tiếp', again], ['Kiểm tra lại', pickSize], ['Học lại', relearn], ['Về trang chủ', () => history.back()]));
          }));
    }

    say([timed ? `Cô bấm giờ nè! Bạn có ${clockText(seconds)} cho ${total} thẻ, tính từ câu đầu tiên. Hết giờ cô tự nộp bài đó. ⏱`
      : quick ? 'Học nhanh nè! Cô hỏi luôn, không dạy trước. Bạn có thể bấm “Làm lại” sau mỗi câu, nhưng cô nói trước là lần làm lại không tính điểm đâu. Thả cảm xúc ☺+ vào tin nhắn là cô lưu thẻ đó cho bạn.'
      : 'Chào bạn! Mẹo nhỏ: thả cảm xúc ☺+ vào tin nhắn là cô lưu thẻ đó cho bạn.'], nextCard);
    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(ticker);
      watcher?.disconnect();
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
      window.speechSynthesis?.cancel();
    };
  }

  // Màn chọn kiểu học -> màn chọn số thẻ và kiểu nhập (dùng study-goal.js nếu có) -> vào học
  window.initChat = (box, cards) => {
    const KEY = 'vocab-chat-input', TYPE_KEY = 'vocab-chat-type';
    let stop = null;
    const halt = () => { if (stop) stop(); stop = null; };

    function setup() {
      halt();
      const opts = { anhViet: false };
      try { Object.assign(opts, JSON.parse(localStorage.getItem(TYPE_KEY))); } catch (e) {}
      if (opts.mode === 'timed') Object.assign(opts, { mode: 'quick', timed: true }); // lựa chọn lưu từ bản trước
      opts.mode = opts.mode || (opts.quick ? 'quick' : 'full');
      opts.timed = !!opts.timed;

      const group = (title, key, items) => {
        const buttons = items.map(([value, label, note]) => h('button', {
          type: 'button', onclick: () => { opts[key] = value; mark(); }
        }, h('strong', {}, label), h('small', {}, note)));
        const mark = () => buttons.forEach((el, i) => el.setAttribute('aria-pressed', String(opts[key] === items[i][0])));
        mark();
        return [h('h3', {}, title), h('div', { class: 'chat-options', role: 'group', 'aria-label': title }, buttons)];
      };

      box.replaceChildren(h('div', { class: 'chat-setup' },
        h('h2', {}, '💬 Học qua chat'),
        group('Chiều học', 'anhViet', [
          [true, 'Anh - Việt', 'Xem tiếng Anh, trả lời tiếng Việt'],
          [false, 'Việt - Anh', 'Xem tiếng Việt, trả lời tiếng Anh']]),
        group('Cách học', 'mode', [
          ['full', 'Học từ đầu', 'Lâu hơn: học rồi mới hỏi'],
          ['quick', 'Học nhanh', 'Kiểm tra thẳng luôn']]),
        h('button', { type: 'button', class: 'vc-primary', onclick: () => {
          try { localStorage.setItem(TYPE_KEY, JSON.stringify(opts)); } catch (e) {}
          pickAmount({ ...opts, quick: opts.mode !== 'full', timed: opts.mode === 'quick' && opts.timed });
        } }, 'Tiếp tục'),
        h('button', { type: 'button', onclick: () => history.back() }, 'Quay lại')));
    }

    // Nút trong menu "Học nhanh"
    function timedToggle(opts) {
      const label = h('strong', {});
      const button = h('button', { type: 'button', class: 'chat-timed', onclick: () => {
        opts.timed = !opts.timed;
        try { localStorage.setItem(TYPE_KEY, JSON.stringify(opts)); } catch (e) {}
        sync();
      } }, label, h('small', {}, 'Kiểm tra có bấm giờ, hết giờ tự nộp'));
      const sync = () => {
        button.setAttribute('aria-pressed', String(opts.timed));
        label.textContent = `${opts.timed ? 'Bật' : 'Tắt'} học dưới áp lực thời gian`;
      };
      sync();
      return button;
    }

    function pickAmount(opts) {
      let watch = null; // giữ nút bấm giờ trong menu kể cả khi StudyGoal vẽ lại

      let dir = 0;
      try { dir = +localStorage.getItem(KEY) === 1 ? 1 : 0; } catch (e) {}
      const go = ({ count, dirIndex }) => {
        watch?.disconnect();
        try { localStorage.setItem(KEY, dirIndex); } catch (e) {}
        const begin = seconds => {
          const run = list => {
            halt();
            stop = start(box, list, list === cards ? count : list.length, dirIndex === 0, setup, run, { ...opts, seconds });
          };
          run(cards);
        };
        if (opts.timed) pickTime(Math.min(count, cards.length), begin, () => pickAmount(opts));
        else begin();
      };
      if (!window.StudyGoal) {
        if (!opts.quick) return go({ count: cards.length, dirIndex: dir });
        box.replaceChildren(h('div', { class: 'chat-setup' },
          h('h2', {}, '💬 Học nhanh'), timedToggle(opts),
          h('button', { type: 'button', class: 'vc-primary', onclick: () => go({ count: cards.length, dirIndex: dir }) }, 'Bắt đầu trò chuyện'),
          h('button', { type: 'button', onclick: setup }, 'Quay lại')));
        return;
      }
      box.replaceChildren();
      window.StudyGoal.render(box, cards, {
        storageKey: 'chat_limit', itemName: 'thẻ',
        title: `${opts.anhViet ? 'Anh - Việt' : 'Việt - Anh'} · ${opts.timed ? 'Áp lực thời gian' : opts.quick ? 'Học nhanh' : 'Học từ đầu'}`,
        subtitle: 'Chọn số thẻ và cách trả lời',
        directions: ['Nhập kiểu ghép từ', 'Tự nhập'], initialDir: dir,
        startLabel: 'Bắt đầu trò chuyện', onStart: go
      });
      if (!opts.quick) return;
      const toggle = timedToggle(opts);
      const place = () => {
        if (box.contains(toggle)) return;
        const startButton = [...box.querySelectorAll('button')].find(b => b.textContent.includes('Bắt đầu trò chuyện'));
        if (startButton) startButton.before(toggle); else box.append(toggle);
      };
      place();
      watch = new MutationObserver(place);
      watch.observe(box, { childList: true, subtree: true });
    }

    // Chỉnh tổng thời gian theo số thẻ: mỗi câu từ SEC_MIN đến SEC_MAX giây
    function pickTime(n, begin, back) {
      let seconds = n * SEC_MAX;
      const total = h('h2', { 'aria-live': 'polite' }), each = h('small', {});
      const slider = h('input', { type: 'range', min: n * SEC_MIN, max: n * SEC_MAX, step: 5, 'aria-label': 'Tổng thời gian (giây)', oninput: e => set(+e.target.value) });
      const set = value => {
        seconds = value;
        slider.value = value;
        total.textContent = `${clockText(value)}`;
        each.textContent = `${n} thẻ, trung bình ${Math.round(value / n * 10) / 10} giây mỗi câu`;
      };
      box.replaceChildren(h('div', { class: 'chat-setup' },
        h('h3', {}, 'Bạn muốn làm bài trong bao lâu?'), total, each, slider,
        h('div', { class: 'chat-options' }, [10, 15, 20, SEC_MAX].map(sec =>
          h('button', { type: 'button', onclick: () => set(n * sec) },
            h('strong', {}, clockText(n * sec)), h('small', {}, `${sec} giây/câu`)))),
        h('button', { type: 'button', class: 'vc-primary', onclick: () => begin(seconds) }, 'Bắt đầu tính giờ'),
        h('button', { type: 'button', onclick: back }, 'Quay lại')));
      set(seconds);
    }

    setup();
    return () => { halt(); box.replaceChildren(); };
  };
})();

// Cập nhật
