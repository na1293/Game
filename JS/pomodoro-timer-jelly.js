// pomodoro-squish.js — "nhún thạch": lún khi chạm, kéo nặng tay, thả bật 2 nhịp
// Chỉ transform + opacity. Không vòng lặp nền: lúc kéo ghi 1 lần/khung, lúc thả giao cho WAAPI.

(function () {
  const SELECTOR = '.pomodoro-timer:not(.tools-dashboard)';
  const HOLD_DELAY = 0;     
  const SCROLL_CANCEL = 8;    // vuốt sớm → hủy để cuộn trang
  const MAX = 110;            // quãng kéo tối đa (cao su)
  const PRESS_SCALE = 0.94;   // độ lún khi giữ
  const STRETCH = 0.07;       // độ dãn tối đa theo hướng kéo
  const LIFT_OPACITY = 0.75;
  const CLICK_GUARD = 4;
  const IGNORE = 'input, select, textarea, button, a, label, [onclick], [contenteditable="true"]';
  const REST = 'translate3d(0,0,0) matrix(1,0,0,1,0,0) scale(1)';

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rubber = (d) => MAX * Math.tanh(d / MAX);
  const r2 = (n) => Math.round(n * 100) / 100;
  const r3 = (n) => Math.round(n * 1000) / 1000;

  if (!document.getElementById('pomodoro-squish-style')) {
    const style = document.createElement('style');
    style.id = 'pomodoro-squish-style';
    style.textContent = `
      ${SELECTOR} { touch-action: pan-y; transition: opacity .18s ease; }
      ${SELECTOR}.squish-lift {
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        will-change: transform, opacity;
        opacity: ${LIFT_OPACITY};
      }
    `;
    document.head.appendChild(style);
  }

  // Dãn nhẹ theo hướng lệch khỏi gốc, bóp lại vuông góc
  function pose(x, y, sc) {
    const d = Math.hypot(x, y);
    const k = Math.min(d / MAX * STRETCH, STRETCH);
    let m11 = 1, m12 = 0, m22 = 1;
    if (d > 0.5) {
      const ux = x / d, uy = y / d;
      m11 = 1 - 0.7 * k + 1.7 * k * ux * ux;
      m22 = 1 - 0.7 * k + 1.7 * k * uy * uy;
      m12 = 1.7 * k * ux * uy;
    }
    return `translate3d(${r2(x)}px,${r2(y)}px,0) matrix(${r3(m11)},${r3(m12)},${r3(m12)},${r3(m22)},0,0) scale(${r3(sc)})`;
  }

  function createSquish(el) {
    const s = {
      holding: false, holdTimer: 0, pointerId: null,
      downX: 0, downY: 0, startX: 0, startY: 0,
      dragging: false,
      x: 0, y: 0,
      moved: 0, raf: 0,
      anim: null
    };

    function paint() {
      s.raf = 0;
      if (s.dragging) el.style.transform = pose(s.x, s.y, PRESS_SCALE);
    }

    // Thả: tính trước lò xo (vị trí + độ lún), WAAPI chạy trên GPU
    function release() {
      cancelHold();
      if (!s.dragging) return;
      s.dragging = false;
      if (s.raf) { cancelAnimationFrame(s.raf); s.raf = 0; }
      el.classList.remove('squish-lift');

      const H = 1 / 120, EVERY = 6;            // mẫu mỗi 1/20s
      let x = s.x, y = s.y, vx = 0, vy = 0;
      let q = PRESS_SCALE - 1, qv = 0;          // lệch scale so với 1
      const frames = [pose(x, y, 1 + q)];
      let still = 0;

      for (let i = 1; i <= 100; i++) {          // tối đa ~0.85s
        vx += (170 * -x - 10 * vx) * H;
        vy += (170 * -y - 10 * vy) * H;
        x += vx * H; y += vy * H;
        qv += (200 * -q - 9 * qv) * H;
        q += qv * H;
        if (i % EVERY === 0) {
          frames.push(pose(x, y, 1 + q));
          const rest = Math.abs(x) < 0.3 && Math.abs(y) < 0.3 &&
                       Math.abs(vx) < 5 && Math.abs(vy) < 5 &&
                       Math.abs(q) < 0.004 && Math.abs(qv) < 0.1;
          still = rest ? still + 1 : 0;
          if (still >= 1) break;
        }
      }
      frames.push(REST);

      s.x = s.y = 0;
      el.style.transform = '';
      const anim = el.animate(frames.map((t) => ({ transform: t })),
        { duration: (frames.length - 1) * 50, easing: 'linear' });
      s.anim = anim;
      anim.onfinish = () => { if (s.anim === anim) s.anim = null; };
    }

    function activate(clientX, clientY) {
      s.holding = false;

      if (s.anim) {                             // bắt lại nếu đang bật dở
        try {
          const m = new DOMMatrix(getComputedStyle(el).transform);
          s.x = m.m41; s.y = m.m42;
        } catch (_) {}
        s.anim.cancel();
        s.anim = null;
      }

      s.dragging = true;
      s.moved = CLICK_GUARD + 1;
      s.startX = clientX - s.x;
      s.startY = clientY - s.y;

      if (navigator.vibrate) try { navigator.vibrate(10); } catch (_) {}
      el.classList.add('squish-lift');
      try { if (s.pointerId !== null) el.setPointerCapture(s.pointerId); } catch (_) {}

      // Lún xuống mượt (WAAPI), kết thúc khớp với transform inline
      const pressed = pose(s.x, s.y, PRESS_SCALE);
      el.style.transform = pressed;
      el.animate([{ transform: pose(s.x, s.y, 1) }, { transform: pressed }],
        { duration: 140, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }

    function cancelHold() {
      s.holding = false;
      clearTimeout(s.holdTimer);
    }

    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest(IGNORE)) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target.closest(SELECTOR) !== el) return;

      cancelHold();
      s.holding = true;
      s.pointerId = e.pointerId;
      s.downX = e.clientX;
      s.downY = e.clientY;
      s.moved = 0;
      s.holdTimer = setTimeout(() => { if (s.holding) activate(s.downX, s.downY); }, HOLD_DELAY);
    });

    el.addEventListener('pointermove', (e) => {
      if (s.holding && !s.dragging) {
        const dx = e.clientX - s.downX, dy = e.clientY - s.downY;
        if (dx * dx + dy * dy > SCROLL_CANCEL * SCROLL_CANCEL) cancelHold();
        return;
      }
      if (!s.dragging) return;
      s.x = rubber(e.clientX - s.startX);
      s.y = rubber(e.clientY - s.startY);
      if (!s.raf) s.raf = requestAnimationFrame(paint);
    }, { passive: true });

    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);

    el.addEventListener('click', (e) => {
      if (s.moved > CLICK_GUARD) { e.stopPropagation(); e.preventDefault(); }
      s.moved = 0;
    }, true);
  }

  function initPomodoroSquish(root = document) {
    if (reduceMotion) return;
    const list = root.matches && root.matches(SELECTOR) ? [root] : [];
    if (root.querySelectorAll) list.push(...root.querySelectorAll(SELECTOR));
    list.forEach((el) => {
      if (el.dataset.squish === '1') return;
      el.dataset.squish = '1';
      createSquish(el);
    });
  }
  window.initPomodoroSquish = initPomodoroSquish;
  window.initPomodoroJelly = initPomodoroSquish; // tương thích code cũ

  function boot() {
    initPomodoroSquish(document);
    new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.matches(SELECTOR) || n.querySelector(SELECTOR)) initPomodoroSquish(n);
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
