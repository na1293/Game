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
.chat-log > :first-child { margin-top:auto; } /* tin nhắn dồn từ dưới lên như app chat */
.chat-row { display:flex; align-items:flex-end; gap:6px; flex:none; }
.chat-row > .chat-avatar { width:28px; height:28px; font-size:1rem; }
.chat-msg { max-width:80%; padding:9px 14px; border-radius:18px; line-height:1.5; overflow-wrap:anywhere; white-space:pre-line; flex:none; }
.chat-bot { background:rgba(127,127,127,.16); border-bottom-left-radius:4px; }
.chat-me { align-self:flex-end; background:#2563eb; color:#fff; border-bottom-right-radius:4px; }
.chat-msg.ok { background:rgba(22,163,74,.22); } .chat-msg.no { background:rgba(220,38,38,.2); }
.chat-big { display:block; font-size:1.35rem; }
.chat-typing { display:flex; gap:4px; padding:14px; }
.chat-typing i { width:7px; height:7px; border-radius:50%; background:currentColor; opacity:.3; animation:chat-blink 1s infinite; }
.chat-typing i:nth-child(2) { animation-delay:.15s; } .chat-typing i:nth-child(3) { animation-delay:.3s; }
@keyframes chat-blink { 40% { opacity:1; } }
@media (prefers-reduced-motion: reduce) { .chat-typing i { animation:none; } }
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

  const MAX_MESSAGES = 200; // quá mức này thì xóa tin cũ nhất

  function start(box, cards, count, useTiles, again) {
    let alive = true, timer = 0, done = 0, right = 0;
    const queue = shuffle(cards).slice(0, count).map(card => ({ card, retry: false }));
    const total = queue.length;
    const deck = window.VocabDeck.get();
    const bar = h('i'), counter = h('small', {}, `0/${total} thẻ`);
    const log = h('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite' });
    const dock = h('div', { class: 'chat-dock' });
    const app = h('div', { class: 'chat-app' },
      h('div', { class: 'chat-head' },
        h('button', { type: 'button', class: 'chat-back', 'aria-label': 'Quay lại', onclick: () => history.back() }, '‹'),
        h('span', { class: 'chat-avatar', 'aria-hidden': 'true' }, '🦉'),
        h('div', { class: 'chat-title' }, h('strong', {}, 'Cô Cú'), counter, h('div', { class: 'chat-bar' }, bar))),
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
    const botRow = (...kids) => h('div', { class: 'chat-row' },
      h('span', { class: 'chat-avatar', 'aria-hidden': 'true' }, '🦉'), ...kids);
    function add(cls, ...kids) {
      const msg = h('div', { class: 'chat-msg ' + cls }, ...kids);
      log.append(cls.startsWith('chat-bot') ? botRow(msg, reactions()) : msg);
      while (log.children.length > MAX_MESSAGES) log.firstElementChild.remove();
      scroll();
    }
    function say(list, then) {
      dock.replaceChildren();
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
      }, label))));
      scroll();
    }

    // Ô trả lời: ghép mảnh hoặc tự gõ
    function answerBox(words, send, giveUp) {
      const skip = giveUp && h('button', { type: 'button', onclick: giveUp }, 'Không biết');
      const submit = value => { if (value) { add('chat-me', value); send(value); } };
      const button = h('button', { type: 'button', class: 'vc-primary chat-send', 'aria-label': 'Gửi' }, '➤');
      const quick = skip && h('div', { class: 'chat-quick' }, skip);
      const show = (...parts) => dock.replaceChildren(...parts.filter(Boolean));
      if (!useTiles) {
        const input = h('input', { type: 'text', placeholder: 'Nhắn câu trả lời…', 'aria-label': 'Câu trả lời', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
        button.addEventListener('click', () => submit(input.value.trim()));
        input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) button.click(); });
        show(quick, h('div', { class: 'chat-inputrow' }, input, button));
        input.focus({ preventScroll: true });
      } else {
        const line = h('div', { class: 'chat-line' });
        const pool = h('div', { class: 'chat-pool' }, shuffle(words).map(w => {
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
            line.scrollTop = line.scrollHeight;
            button.disabled = false;
          });
          return chip;
        }));
        button.disabled = true;
        button.addEventListener('click', () => submit([...line.children].map(b => b.textContent).join(' ')));
        show(quick, h('div', { class: 'chat-inputrow' }, line, button), pool);
        // Giữ sẵn chỗ bằng cả kho mảnh (tối đa 30vh) để nút không nhảy khi ghép
        line.style.height = Math.max(52, pool.offsetHeight + 12) + 'px';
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
      counter.textContent = `${done}/${total} thẻ`;
      nextCard();
    }

    function teach(item) {
      const c = item.card;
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
          return say([{ cls: 'ok', body: 'Chính xác! 🎉' }], () => after(stepDone));
        }
        if (!tries++) {
          const hint = c.front.replace(/\([^)]*\)/g, '').trim().split(/\s+/)
            .map(w => w[0] + w.slice(1).replace(/\p{L}/gu, '_')).join('  ');
          return say([{ cls: 'no', body: `Chưa đúng. Gợi ý: ${hint}` }], ask);
        }
        say([{ cls: 'no', body: ['Đáp án là: ', h('strong', {}, c.front)] }], () => after(() => {
          if (item.retry) return stepDone();
          queue.push({ card: c, retry: true });
          nextCard();
        }, !item.retry));
      }

      // Trả lời xong thì dừng lại, chờ người học chọn rồi mới sang từ khác
      function after(go, again = false) {
        const label = queue.length || again ? 'Từ mới' : 'Xem kết quả';
        const list = [[label, go]];
        if (c.example) list.push(['Viết lại ví dụ', () => sentence(splitExample(c.example), go, label)]);
        choices(...list);
      }
    }

    // Luyện thêm do người học tự chọn; xong thì gọi then()
    function sentence(ex, then, label = 'Tiếp theo') {
      const prompt = ex.vi ? `Viết câu này bằng tiếng Anh nhé: “${ex.vi}”` : `Viết lại câu này nhé: “${ex.en}”`;
      const next = () => choices([label, then]);
      say([prompt], () => answerBox(ex.en.split(/\s+/).filter(Boolean), answer => {
        const ok = looseClean(answer) === looseClean(ex.en);
        say([{ cls: ok ? 'ok' : 'no', body: ok ? 'Tuyệt vời! Câu chuẩn luôn. 👏' : `Câu đúng là: ${ex.en}` }], next);
      }, () => { add('chat-me', 'Mình không biết'); say([`Câu đúng là: ${ex.en}`], next); }));
    }

    function finish() {
      say([`Xong bài rồi! Bạn trả lời đúng ngay ${right}/${total} thẻ. ${right === total ? '🏆' : '💪'}`],
        () => choices(['Học tiếp', again], ['Về trang chủ', () => history.back()]));
    }

    nextCard();
    return () => {
      alive = false;
      clearTimeout(timer);
      watcher?.disconnect();
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
      window.speechSynthesis?.cancel();
    };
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
