// Cú Săn Chữ: game mê cung ôn từ. Nhân vật, mê cung, hình vẽ đều tự làm.
// Nạp SAU vocab-sprint.js; file đó gọi window.initGame(box, cards).
(() => {
  const N = 13, T = 32, STEP = 210, ARMED = 28, BOOST = 24, FREEZE = 300; // BOOST: 24 bước ≈ 5 giây ma tăng tốc; FREEZE: ms ma khựng // 28 bước ≈ 6 giây có búa
  // [tên, giây mỗi câu, độ bám đuổi của ma, ma nghỉ 1 bước sau mỗi n bước]
  const LEVELS = [['Dễ', 15, 0.55, 3], ['Khó', 5, 0.85, 6]];
  const ITEMS = ['📦', '☂️', '💣'];
  const MAX_HEARTS = 3, secs = s => Math.round(s * 1000 / STEP); // đổi giây ra số bước
  const EVERY = secs(30), BREATH = secs(5), FLEE = secs(4); // cứ 30s ma trốn 5s; hết tăng tốc ma săn bỏ chạy 4s
  const DIRS = { ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0] };

  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids.flat().filter(k => k != null && k !== false));
    return el;
  };
  const shuffle = a => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // Mê cung mới mỗi ván: đào đường ngẫu nhiên (ô nào cũng tới được), rồi đục thêm tường để có lối vòng né ma
  function makeMap() {
    const g = Array.from({ length: N }, () => Array(N).fill('#'));
    const carve = (x, y) => {
      g[y][x] = '.';
      for (const [a, b] of shuffle(Object.values(DIRS))) {
        const nx = x + a * 2, ny = y + b * 2;
        if (g[ny]?.[nx] === '#') { g[y + b][x + a] = '.'; carve(nx, ny); }
      }
    };
    carve(1, 1);
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++)
      if (g[y][x] === '#' && (x + y) % 2 && Math.random() < 0.35) g[y][x] = '.';
    return g;
  }

  document.head.append(h('style', { textContent: `
.og { max-width:420px; margin:0 auto; text-align:center; display:flex; flex-direction:column; gap:10px; }
.og canvas { width:100%; border-radius:12px; touch-action:none; background:#14213d; }
.og-hud { display:flex; justify-content:space-between; font-weight:600; }
#game-box .og button { width:auto; min-height:48px; margin:0; }
.og-pad { display:grid; grid-template-columns:repeat(3,64px); gap:6px; justify-content:center; }
.og-pad button:first-child { grid-column:2; }
.og-pad button:nth-child(2) { grid-column:1; }
.og-modal { position:fixed; inset:0; z-index:100000; display:flex; overflow-y:auto; padding:16px; box-sizing:border-box; background:rgba(15,23,42,.7); }
.og-modal .og-card { box-sizing:border-box; width:100%; max-width:440px; margin:auto !important; padding:20px; border-radius:20px; background:#fff; color:#1f2937; text-align:center; box-shadow:0 12px 40px rgba(0,0,0,.35); }
.og-modal .og-card button { max-width:none; }
.og-modal .vc-opts { display:flex; flex-direction:column; gap:8px; }
.og-modal .vc-opt { width:100%; margin:0; }
.og-modal .vc-row, .og-modal .vc-tools { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; }
.og-modal .vc-tools button { flex:1; margin:0; }
#container:has(.og-modal), #screen-game:has(.og-modal) { transform:none !important; filter:none !important; backdrop-filter:none !important; animation:none !important; contain:none !important; }
.og-q { display:flex; flex-direction:column; gap:8px; }
.og-time { height:8px; background:#e5383b; border-radius:4px; transform-origin:left; }
` }));

  window.initGame = (box, cards) => {
    let loop = 0, frame = 0, timer = 0, pause = 0, keys = null;
    let modal = null;
    const stop = () => { clearInterval(loop); cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(pause); modal?.remove(); modal = null; };
    const deck = window.VocabDeck.get();

    function menu() {
      stop();
      const enough = new Set(deck.map(c => c.front)).size >= 2;
      box.replaceChildren(h('div', { className: 'og' },
        h('h2', {}, '🦉 Cú Săn Chữ'),
        h('p', {}, enough ? 'Ăn hết hạt để thắng và né ma 👻 (bị bắt mất 1 tim). Chạm 📦 ☂️ 💣 sẽ có câu hỏi: đúng được +100 điểm, +1 tim và búa 🔨 để đuổi ma, sai hoặc hết giờ bị −50 điểm.' : 'Cần ít nhất 2 thẻ khác nhau để chơi.'),
        enough && LEVELS.map(level => h('button', { type: 'button', onclick: () => play(level) }, `${level[0]} (${level[1]} giây mỗi câu)`))));
    }

    function play(level) {
      stop();
      const [, seconds, chase, rest] = level;
      const grid = makeMap();
      const owl = { x: 1, y: 1, px: 1, py: 1 };
      // Ma 1 đuổi thẳng, ma 2 chặn đầu (nhắm 3 ô phía trước cú) để hai con không dính vào nhau
      const ghosts = [[N - 2, N - 2, 0], [N - 2, 1, 3]].map(([x, y, ahead]) =>
        ({ x, y, px: x, py: y, home: [x, y], ahead, last: [0, 0] }));
      const sendHome = m => { jump(m, ...m.home); m.last = [0, 0]; m.flee = 0; };
      let left5050 = 3, breath = 0;
      let dir = null, want = null, hearts = 3, score = 0, armed = 0, boost = 0, frozen = Date.now() + FREEZE, turn = 0, asking = false, moved = 0, pops = [];
      const jump = (m, x, y) => { m.x = m.px = x; m.y = m.py = y; }; // dịch chuyển, không trượt
      const paths = [];
      grid.forEach((row, y) => row.forEach((c, x) => { if (c === '.') paths.push([x, y]); }));
      grid[1][1] = ' ';
      let dots = paths.length - 1;
      const items = [];
      // Chỗ ngẫu nhiên còn trống, cách cú ít nhất 5 bước
      const spot = () => shuffle(paths).find(([x, y]) =>
        Math.abs(x - owl.x) + Math.abs(y - owl.y) > 4 && !items.some(i => i.x === x && i.y === y));
      const drop = item => { const at = spot(); if (at) [item.x, item.y] = at; };
      for (let k = 0; k < 6; k++) { const item = { icon: ITEMS[k % 3] }; drop(item); items.push(item); }
      let bag = [];
      const missed = new Map();
      const canvas = h('canvas', { width: N * T, height: N * T });
      const hud = h('div', { className: 'og-hud' });
      const panel = h('div');
      const pad = h('div', { className: 'og-pad' }, ['▲', '◀', '▼', '▶'].map((s, i) =>
        h('button', { type: 'button', ariaLabel: Object.keys(DIRS)[i], onclick: () => { want = Object.values(DIRS)[i]; } }, s)));
      box.replaceChildren(h('div', { className: 'og' }, hud, canvas, panel));
      panel.append(pad);
      let from = null;
      canvas.onpointerdown = e => { from = [e.clientX, e.clientY]; };
      canvas.onpointerup = e => {
        if (!from) return;
        const dx = e.clientX - from[0], dy = e.clientY - from[1];
        if (Math.hypot(dx, dy) > 20) want = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
      };

      const open = d => d && grid[owl.y + d[1]][owl.x + d[0]] !== '#';
      const pop = text => pops.push({ text, x: owl.x, y: owl.y, at: Date.now() });
      let shown = '';
      function status() {
        const info = ['❤️'.repeat(hearts) || '💔', [armed && `🔨 ${Math.ceil(armed * STEP / 1000)}s`, boost && !breath && `👻⚡ ${Math.ceil(boost * STEP / 1000)}s`, breath && `😮‍💨 ${Math.ceil(breath * STEP / 1000)}s`].filter(Boolean).join(' '), `${score} điểm · còn ${dots} hạt`];
        if (shown === info.join()) return;
        shown = info.join();
        hud.replaceChildren(...info.map(t => h('span', {}, t)));
      }

      const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = canvas.height = N * T * ratio;
      // Vẽ 60 khung/giây, cú và ma trượt dần từ ô cũ sang ô mới
      function draw() {
        const now = Date.now(), k = asking ? 1 : Math.min(1, (now - moved) / STEP), wave = calm ? 0 : Math.sin(now / 180);
        const at = m => [(m.px + (m.x - m.px) * k) * T + T / 2, (m.py + (m.y - m.py) * k) * T + T / 2];
        const g = canvas.getContext('2d');
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        g.clearRect(0, 0, N * T, N * T);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        grid.forEach((row, y) => row.forEach((c, x) => {
          if (c === '#') {
            g.fillStyle = '#31487a'; g.fillRect(x * T, y * T, T, T);
            g.fillStyle = '#4a6fb0'; g.fillRect(x * T + 4, y * T + 4, T - 8, T - 8);
          } else if (c === '.') {
            g.fillStyle = '#ffd166'; g.beginPath(); g.arc(x * T + 16, y * T + 16, 3, 0, 7); g.fill();
          }
        }));
        g.font = '22px sans-serif';
        items.forEach(i => g.fillText(i.icon, i.x * T + 16, i.y * T + 17 + wave * 2));
        const [ox, oy] = at(owl);
        g.font = '26px sans-serif';
        g.globalAlpha = armed || Date.now() < frozen ? 0.45 : 1;
        ghosts.forEach(m => {
          // Đi 2 ô trong một bước thì trượt qua ô giữa, không cắt góc xuyên tường
          let [gx, gy] = at(m);
          if (m.mid) {
            const [a, b, t] = k < 0.5 ? [[m.px, m.py], m.mid, k * 2] : [m.mid, [m.x, m.y], k * 2 - 1];
            gx = (a[0] + (b[0] - a[0]) * t) * T + T / 2; gy = (a[1] + (b[1] - a[1]) * t) * T + T / 2;
          }
          if (boost && !breath && m === ghosts[0]) { g.fillStyle = 'rgba(229,56,59,.55)'; g.beginPath(); g.arc(gx, gy, 16, 0, 7); g.fill(); g.fillStyle = '#fff'; }
          g.fillText('👻', gx, gy + wave * 2);
        });
        g.globalAlpha = 1;
        if (armed) { g.strokeStyle = '#ffd166'; g.lineWidth = 3; g.beginPath(); g.arc(ox, oy, 17 + wave, 0, 7); g.stroke(); }
        g.fillText('🦉', ox, oy + 1);
        g.font = 'bold 15px sans-serif'; g.fillStyle = '#fff';
        pops = pops.filter(p => now - p.at < 800);
        pops.forEach(p => g.fillText(p.text, p.x * T + 16, p.y * T - (now - p.at) / 40));
      }
      const animate = () => { draw(); frame = requestAnimationFrame(animate); };

      // Ma không quay đầu trừ ngõ cụt; thường đuổi theo cú, cú có búa thì chạy trốn
      // Số bước thật (theo đường đi, không xuyên tường) từ mọi ô tới cú
      function stepsTo(tx, ty) {
        const steps = grid.map(row => row.map(() => Infinity));
        const queue = [[tx, ty]];
        steps[ty][tx] = 0;
        for (const [x, y] of queue)
          for (const [a, b] of Object.values(DIRS))
            if (grid[y + b][x + a] !== '#' && steps[y + b][x + a] === Infinity) {
              steps[y + b][x + a] = steps[y][x] + 1;
              queue.push([x + a, y + b]);
            }
        return steps;
      }

      // Cho ma bỏ chạy tới một trong những chỗ xa cú nhất; hai con chọn hai chỗ khác nhau
      function runAway(m, time) {
        const steps = stepsTo(owl.x, owl.y);
        const other = ghosts.find(g => g !== m && g.flee)?.goal;
        m.goal = paths.filter(([x, y]) => !other || Math.abs(x - other[0]) + Math.abs(y - other[1]) > 5)
          .sort((p, q) => steps[q[1]][q[0]] - steps[p[1]][p[0]])[0];
        m.flee = time;
      }

      function moveGhost(m) {
        // Đang trốn: đi tới chỗ trốn. Đang bị phạt: chỉ ma thứ nhất săn theo đường ngắn nhất
        const hunting = boost && !breath && m === ghosts[0];
        if (m.flee || hunting) {
          const target = m.flee ? m.goal : [owl.x, owl.y];
          if (m.x === target[0] && m.y === target[1]) return;
          const steps = stepsTo(...target);
          const way = Object.values(DIRS).filter(([a, b]) => grid[m.y + b][m.x + a] !== '#')
            .sort((p, q) => steps[m.y + p[1]][m.x + p[0]] - steps[m.y + q[1]][m.x + q[0]])[0];
          m.x += way[0]; m.y += way[1]; m.last = way;
          return;
        }
        let ways = Object.values(DIRS).filter(([a, b]) => grid[m.y + b][m.x + a] !== '#');
        const forward = ways.filter(([a, b]) => a !== -m.last[0] || b !== -m.last[1]);
        if (forward.length) ways = forward;
        const [ax, ay] = dir || [0, 0];
        const tx = owl.x + ax * m.ahead, ty = owl.y + ay * m.ahead;
        const far = ([a, b]) => Math.abs(m.x + a - tx) + Math.abs(m.y + b - ty);
        const way = Math.random() < chase
          ? [...ways].sort((p, q) => armed ? far(q) - far(p) : far(p) - far(q))[0]
          : ways[Math.random() * ways.length | 0];
        m.x += way[0]; m.y += way[1]; m.last = way;
      }

      // Trả về true nếu cú chạm một con ma (cùng ô hoặc đi xuyên qua nhau)
      function touch() {
        for (const m of ghosts) {
          const same = m.x === owl.x && m.y === owl.y;
          const passed = m.mid && m.mid[0] === owl.x && m.mid[1] === owl.y;
          const crossed = m.x === owl.px && m.y === owl.py && m.px === owl.x && m.py === owl.y;
          if (!same && !crossed && !passed) continue;
          if (armed) { score += 200; pop('+200'); sendHome(m); continue; }
          hearts--; jump(owl, 1, 1); dir = want = null; frozen = Date.now() + FREEZE; boost = breath = 0;
          ghosts.forEach(sendHome);
          if (!hearts) { status(); end(false); }
          return true;
        }
        return false;
      }

      function tick() {
        if (asking) return;
        turn++; moved = Date.now();
        if (armed) armed--;
        for (const m of [owl, ...ghosts]) { m.px = m.x; m.py = m.y; m.mid = null; }
        if (open(want)) dir = want;
        if (open(dir)) {
          owl.x += dir[0]; owl.y += dir[1];
          if (grid[owl.y][owl.x] === '.') { grid[owl.y][owl.x] = ' '; dots--; score += 10; }
        }
        let caught = touch();
        if (turn % EVERY === 0) { breath = BREATH; ghosts.forEach(m => m.flee = 0); ghosts.forEach(m => runAway(m, BREATH)); }
        if (!caught && Date.now() >= frozen) {
          const hunter = ghosts[0], hunting = boost && !breath;
          // Ma đang săn hoặc đang trốn thì không nghỉ
          const go = m => m.flee || (hunting && m === hunter) || turn % rest;
          ghosts.filter(go).forEach(moveGhost);
          caught = touch();
          if (hunting && !caught && turn % 3 === 0) { // ma săn đi thêm 1 ô
            hunter.mid = [hunter.x, hunter.y]; moveGhost(hunter);
            caught = touch();
          }
          for (const m of ghosts) if (m.flee) m.flee--;
          if (breath) breath--;
          else if (boost && !--boost && !caught) runAway(hunter, FLEE); // hết tăng tốc thì bỏ chạy
        }
        if (!hearts) return;
        status();
        const item = !caught && items.find(i => i.x === owl.x && i.y === owl.y);
        if (item) { drop(item); ask(); }
        else if (!dots) end(true);
      }

      // Pop-up dựng giống màn Quiz của vocab-sprint (cùng các class vc-*)
      let asked = 0;
      function ask() {
        asking = true;
        if (!bag.length) bag = shuffle(cards);
        const card = bag.pop();
        const others = [...new Set(shuffle(deck).map(c => c.front))].filter(f => f !== card.front).slice(0, 3);
        const time = h('i');
        const fb = h('div', { className: 'vc-fb' });
        const buttons = shuffle([card.front, ...others]).map(f =>
          h('button', { type: 'button', className: 'vc-opt', onclick: () => answer(f) }, f));
        const hint = h('div', { className: 'vc-hintbox', hidden: true });
        const b5050 = h('button', { type: 'button', disabled: !left5050, onclick: () => {
          shuffle(buttons.filter(b => b.textContent !== card.front)).slice(0, 2)
            .forEach(b => { b.disabled = true; b.classList.add('vc-gone'); });
          b5050.textContent = `50/50 (${--left5050})`; b5050.disabled = true;
        } }, `50/50 (${left5050})`);
        const bHint = h('button', { type: 'button', onclick: () => {
          hint.textContent = card.note || 'Thẻ này chưa có ghi chú.';
          hint.hidden = false; bHint.disabled = true;
        } }, 'Gợi ý');
        const bDunno = h('button', { type: 'button', onclick: () => answer('') }, 'Tôi không biết');
        const line = h('hr');
        line.style.cssText = 'border:0;border-top:1px solid #ccc;margin:16px 0';
        modal = h('div', { className: 'og-modal' },
          h('div', { className: 'og-card', role: 'dialog', ariaModal: 'true', ariaLabel: 'Câu hỏi' },
            h('div', { className: 'vc-meta' }, h('span', {}, `Câu ${++asked}`), h('span', {}, `Điểm: ${score}`)),
            h('div', { className: 'vc-bar' }, time),
            h('div', { className: 'vc-q' }, card.back),
            h('div', { className: 'vc-opts' }, buttons),
            line,
            h('div', { className: 'vc-tools' }, b5050, bHint, bDunno),
            hint,
            fb));
        box.append(modal);
        buttons[0].focus?.();
        const deadline = Date.now() + seconds * 1000;
        let done = false;
        const count = () => {
          const left = deadline - Date.now();
          time.style.width = Math.max(0, left / (seconds * 10)) + '%';
          if (left <= 0) answer(null); else timer = setTimeout(count, 100);
        };
        count();

        function answer(f) {
          if (done) return;
          done = true; clearTimeout(timer);
          const ok = f === card.front && Date.now() < deadline;
          [b5050, bHint, bDunno].forEach(b => b.disabled = true);
          buttons.forEach(b => {
            b.disabled = true;
            if (b.textContent === card.front) b.classList.add('vc-right');
            else if (b.textContent === f) b.classList.add('vc-wrong');
          });
          if (ok) { score += 100; armed = ARMED; hearts = Math.min(MAX_HEARTS, hearts + 1); }
          else { score = Math.max(0, score - 50); missed.set(card.id, card); boost = BOOST; armed = 0; ghosts[0].flee = 0; }
          pop(ok ? '+100' : '−50'); status();

          const save = window.VocabSave;
          const saveBtn = save && h('button', { type: 'button', onclick: () => {
            save.toggle(card, saveBtn);
          } }, save.label(card.id, 'Lưu'));
          if (saveBtn) saveBtn.style.cssText = save.style(card.id);
          const next = h('button', { type: 'button', className: 'vc-primary', onclick: () => {
            modal.remove(); modal = null;
            if (!dots) return end(true);
            frozen = Date.now() + FREEZE; // cú chạy tiếp ngay, ma chỉ khựng 300ms
            asking = false;
          } }, 'Chơi tiếp');
          next.style.flex = '1';
          fb.replaceChildren(h('div', { className: 'vc-sheet ' + (ok ? 'vc-sheet-ok' : 'vc-sheet-bad') },
            h('div', { className: 'vc-sheet-body', role: 'status' },
              h('strong', {}, ok ? 'Chính xác! +100 điểm, +1 tim ❤️, có búa 🔨' : `${f === null ? 'Hết giờ!' : 'Chưa đúng.'} −50 điểm`),
              !ok && h('div', {}, 'Đáp án: ' + card.front),
              card.example && h('div', { className: 'vc-ex' }, card.example)),
            h('div', { className: 'vc-row' }, saveBtn, next)));
          next.focus?.();
        }
      }

      function end(won) {
        stop(); asking = true;
        const save = window.VocabSave;
        const btn = missed.size && save && h('button', { type: 'button', onclick: () => {
          missed.forEach(c => { if (!save.isSaved(c.id)) save.toggle(c, null); });
          btn.textContent = 'Đã lưu ✓'; btn.disabled = true;
        } }, `Lưu ${missed.size} từ trả lời sai`);
        const title = won ? 'Bạn thắng rồi! 🏆' : 'Hết tim rồi, thử lại nhé! 💪';
        const again = h('button', { type: 'button', className: 'vc-primary', onclick: () => play(level) }, 'Chơi lại');
        modal = h('div', { className: 'og-modal' },
          h('div', { className: 'og-card', role: 'dialog', ariaModal: 'true', ariaLabel: title },
            h('h2', {}, title),
            h('p', {}, `Điểm của bạn: ${score}`),
            !won && [...missed.values()].map(c => h('div', {}, `${c.front}: ${c.back}`)),
            h('div', { className: 'vc-tools' }, !won && btn, again, h('button', { type: 'button', onclick: menu }, 'Đổi độ khó'))));
        box.append(modal);
        again.focus?.();
      }

      keys = e => {
        if (DIRS[e.key]) { e.preventDefault(); want = DIRS[e.key]; }
        else if (asking && /^[1-4]$/.test(e.key)) (modal || panel).querySelectorAll('.vc-opt')[e.key - 1]?.click();
      };
      status();
      animate();
      loop = setInterval(tick, STEP);
    }

    const onKey = e => keys?.(e);
    document.addEventListener('keydown', onKey);
    menu();
    return () => { stop(); document.removeEventListener('keydown', onKey); box.replaceChildren(); };
  };
})();
