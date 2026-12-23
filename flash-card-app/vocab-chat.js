// Học qua chat: cô Cú dạy từng thẻ, rồi hỏi lại ngay (kiểu Eggbun).
// Nạp SAU vocab-sprint.js. File đó gọi window.initChat(box, cards) khi mở màn "chat".
(() => {
  const { looseClean, matches } = window.VocabMatch;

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

  document.head.append(h('style', {}, `
.chat-head { display:flex; align-items:center; gap:10px; margin-bottom:10px; font-weight:700; }
.chat-bar { flex:1; height:12px; border-radius:12px; background:rgba(127,127,127,.25); overflow:hidden; }
.chat-bar i { display:block; height:100%; width:0; background:#16a34a; transition:width .3s; }
.chat-log, .chat-composer { border:1px solid rgba(127,127,127,.35); border-radius:16px; padding:12px; }
.chat-log { height:50vh; height:50dvh; min-height:240px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; text-align:left; background:rgba(127,127,127,.06); }
.chat-composer { margin-top:12px; min-height:68px; box-shadow:0 2px 10px rgba(0,0,0,.08); }
.chat-row { display:flex; flex-direction:column; align-items:flex-start; flex:none; }
.chat-msg { max-width:85%; padding:10px 14px; border-radius:18px; line-height:1.5; overflow-wrap:anywhere; white-space:pre-line; flex:none; }
.chat-bot { background:rgba(127,127,127,.18); border-bottom-left-radius:4px; }
.chat-me { align-self:flex-end; background:#2563eb; color:#fff; border-bottom-right-radius:4px; }
.chat-msg.ok { background:rgba(22,163,74,.22); } .chat-msg.no { background:rgba(220,38,38,.2); }
.chat-big { display:block; font-size:1.35rem; }
#container .vc-screen .chat-react button { width:auto; min-height:32px; margin:2px 2px 0 0; padding:2px 8px; font-size:1rem; box-shadow:none; background:transparent; color:inherit; border:1px solid rgba(127,127,127,.3); border-radius:999px; }
.chat-dock { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; }
.chat-dock input { flex:1 1 180px; min-width:0; min-height:44px; margin:0; font-size:16px; }
#container .vc-screen .chat-dock button { width:auto; margin:0; }
.chat-dock .chat-dock, .chat-line { flex-basis:100%; }
.chat-line { box-sizing:border-box; align-content:flex-start; overflow-y:auto; border-bottom:2px dashed rgba(127,127,127,.5); display:flex; flex-wrap:wrap; gap:6px; justify-content:center; padding-bottom:6px; }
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

  // Mảnh của đáp án (phương án đầu tiên) + vài mảnh nhiễu dài tương đương
  function wordTiles(card, deck) {
    const answer = segments(card.front)[0] || [card.front];
    let pool = shuffle([...new Set(deck.filter(c => c.id !== card.id).flatMap(c => segments(c.front).flat()))]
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

  function start(box, cards, count, useTiles, again) {
    let alive = true, timer = 0, done = 0, right = 0;
    const queue = shuffle(cards).slice(0, count).map(card => ({ card, retry: false }));
    const total = queue.length;
    const deck = window.VocabDeck.get();
    const bar = h('i'), counter = h('span', {}, `0/${total}`);
    const log = h('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite' });
    const dock = h('div', { class: 'chat-dock' });
    box.replaceChildren(h('div', { class: 'pomodoro-timer' },
      h('div', { class: 'chat-head' }, h('div', { class: 'chat-bar' }, bar), counter),
      log, h('div', { class: 'chat-composer' }, dock)));
    const scroll = () => { log.scrollTop = log.scrollHeight; };

    // Người dùng thả emoji vào tin của cô Cú; bấm lại để gỡ
    function reactions() {
      const wrap = h('div', { class: 'chat-react' });
      const closed = picked => wrap.replaceChildren(h('button', {
        type: 'button', 'aria-label': picked ? 'Đổi cảm xúc ' + picked : 'Thả cảm xúc',
        onclick: () => open(picked)
      }, picked || '☺+'));
      const open = picked => wrap.replaceChildren(...['👍', '❤️', '😂', '😮', '😢', '🔥'].map(e =>
        h('button', { type: 'button', onclick: () => closed(e === picked ? '' : e) }, e)));
      closed('');
      return wrap;
    }
    function add(cls, ...kids) {
      const msg = h('div', { class: 'chat-msg ' + cls }, ...kids);
      log.append(cls.startsWith('chat-bot') ? h('div', { class: 'chat-row' }, msg, reactions()) : msg);
      scroll();
    }
    function say(list, then) {
      dock.replaceChildren();
      let i = 0;
      const next = () => {
        if (!alive) return;
        if (i >= list.length) return then();
        const m = list[i++];
        add('chat-bot ' + (m.cls || ''), ...[].concat(m.body || m));
        timer = setTimeout(next, 450);
      };
      next();
    }
    function choices(...list) {
      dock.replaceChildren(...list.map(([label, fn], i) => h('button', {
        type: 'button', class: i ? '' : 'vc-primary',
        onclick: () => { add('chat-me', label); fn(); }
      }, label)));
      scroll();
    }

    // Ô trả lời: ghép mảnh hoặc tự gõ
    function answerBox(words, send, giveUp) {
      const skip = giveUp && h('button', { type: 'button', onclick: giveUp }, 'Không biết');
      const submit = value => { if (value) { add('chat-me', value); send(value); } };
      const button = h('button', { type: 'button', class: 'vc-primary' }, 'Gửi');
      if (!useTiles) {
        const input = h('input', { type: 'text', placeholder: 'Nhắn câu trả lời…', 'aria-label': 'Câu trả lời', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
        button.addEventListener('click', () => submit(input.value.trim()));
        input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) button.click(); });
        dock.replaceChildren(...[input, button, skip].filter(Boolean));
        input.focus({ preventScroll: true });
      } else {
        const line = h('div', { class: 'chat-line' });
        const pool = h('div', { class: 'chat-dock' }, shuffle(words).map(w => {
          const chip = h('button', { type: 'button' }, w);
          // Mảnh gốc chỉ ẩn đi để giữ chỗ, dòng trả lời nhận một bản sao
          chip.addEventListener('click', () => {
            const copy = h('button', { type: 'button' }, w);
            copy.addEventListener('click', () => {
              copy.remove();
              chip.style.visibility = '';
              button.disabled = !line.children.length;
            });
            chip.style.visibility = 'hidden';
            line.append(copy);
            button.disabled = false;
          });
          return chip;
        }));
        button.disabled = true;
        button.addEventListener('click', () => submit([...line.children].map(b => b.textContent).join(' ')));
        dock.replaceChildren(...[line, pool, button, skip].filter(Boolean));
        line.style.height = pool.offsetHeight + 8 + 'px'; // cao bằng cả kho mảnh, không co giãn
      }
      scroll();
    }

    function nextCard() {
      const item = queue.shift();
      if (!item) return finish();
      item.retry ? quiz(item) : teach(item);
    }
    function stepDone() {
      bar.style.width = (++done / total * 100) + '%';
      counter.textContent = `${done}/${total}`;
      nextCard();
    }

    function teach(item) {
      const c = item.card;
      say([
        c.type === 'grammar' ? '🦉 Mình học một cấu trúc nhé!' : '🦉 Từ mới đây!',
        { body: [h('strong', { class: 'chat-big' }, c.front), c.phonetic, speakBtn(c.front)] },
        `Nghĩa là: ${c.back}`
      ], () => {
        const understood = () => choices(['Hiểu rồi, hỏi mình đi', () => quiz(item)]);
        if (!c.example && !c.note) return understood();
        choices(['Cho mình xem ví dụ', () => {
          const more = [];
          if (c.example) more.push({ body: [c.example, ' ', speakBtn(splitExample(c.example).en)] });
          if (c.note) more.push('💡 ' + c.note);
          say(more, understood);
        }]);
      });
    }

    // Sai lần đầu được gợi ý, sai lần hai hiện đáp án và gặp lại ở cuối
    function quiz(item) {
      const c = item.card, words = wordTiles(c, deck);
      let tries = 0;
      say([`Câu nào trong tiếng Anh có nghĩa là “${c.back}”?`], ask);
      function ask() {
        answerBox(words, check, () => { add('chat-me', 'Mình không biết'); tries = 1; check(''); });
      }
      function check(value) {
        const ok = matches(value, c.front);
        if (!tries && ok && !item.retry) right++;
        if (ok) {
          const ex = splitExample(c.example);
          const n = ex.en.split(/\s+/).filter(Boolean).length;
          return say([{ cls: 'ok', body: 'Chính xác! 🎉' }], () => !item.retry && n >= 3 && n <= 14 ? sentence(ex) : stepDone());
        }
        if (!tries++) {
          const hint = c.front.replace(/\([^)]*\)/g, '').trim().split(/\s+/)
            .map(w => w[0] + w.slice(1).replace(/\p{L}/gu, '_')).join('  ');
          return say([{ cls: 'no', body: `Chưa đúng. Gợi ý: ${hint}` }], ask);
        }
        say([{ cls: 'no', body: ['Đáp án là: ', h('strong', {}, c.front)] }], () => choices(['Tiếp tục', () => {
          if (item.retry) return stepDone();
          queue.push({ card: c, retry: true });
          nextCard();
        }]));
      }
    }

    function sentence(ex) {
      const prompt = ex.vi ? `Giờ viết câu này bằng tiếng Anh nhé: “${ex.vi}”` : 'Giờ viết lại câu ví dụ nhé!';
      say([prompt], () => answerBox(ex.en.split(/\s+/).filter(Boolean), answer => {
        const ok = looseClean(answer) === looseClean(ex.en);
        say([{ cls: ok ? 'ok' : 'no', body: ok ? 'Tuyệt vời! Câu chuẩn luôn. 👏' : `Câu đúng là: ${ex.en}` }],
          () => choices(['Tiếp tục', stepDone]));
      }, () => { add('chat-me', 'Mình không biết'); say([`Câu đúng là: ${ex.en}`], () => choices(['Tiếp tục', stepDone])); }));
    }

    function finish() {
      say([`Xong bài rồi! Bạn trả lời đúng ngay ${right}/${total} thẻ. ${right === total ? '🏆' : '💪'}`],
        () => choices(['Học tiếp', again], ['Về trang chủ', () => history.back()]));
    }

    nextCard();
    return () => { alive = false; clearTimeout(timer); window.speechSynthesis?.cancel(); };
  }

  // Màn chọn số thẻ và kiểu nhập (dùng study-goal.js nếu có)
  window.initChat = (box, cards) => {
    const KEY = 'vocab-chat-input';
    let stop = null;
    const halt = () => { if (stop) stop(); stop = null; };
    function setup() {
      halt();
      let dir = 0;
      try { dir = +localStorage.getItem(KEY) === 1 ? 1 : 0; } catch (e) {}
      const go = ({ count, dirIndex }) => {
        try { localStorage.setItem(KEY, dirIndex); } catch (e) {}
        stop = start(box, cards, count, dirIndex === 0, setup);
      };
      if (!window.StudyGoal) return go({ count: cards.length, dirIndex: dir });
      window.StudyGoal.render(box, cards, {
        storageKey: 'chat_limit', itemName: 'thẻ', title: '💬 Học qua chat',
        subtitle: 'Chọn số thẻ và cách trả lời',
        directions: ['Nhập kiểu ghép từ', 'Tự nhập'], initialDir: dir,
        startLabel: 'Bắt đầu trò chuyện', onStart: go
      });
    }
    setup();
    return () => { halt(); box.replaceChildren(); };
  };
})();
