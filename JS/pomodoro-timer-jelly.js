// pomodoro-jelly.js - Tối ưu triệt để chống xung đột CSS & giật khung hình

(function () {
  const SELECTOR = '.pomodoro-timer:not(.tools-dashboard)';
  const HOLD_DELAY = 300;       // giữ 0.3s mới kích hoạt
  const SCROLL_CANCEL = 8;      // vuốt > 8px trước 0.3s → hủy để cuộn trang
  const MAX = 150;
  const STEP = 1 / 240;
  const PRESS_DEPTH = 0.07;
  const PRESS_TILT = 5;
  const CLICK_GUARD = 4;
  const IGNORE = 'input, select, textarea, button, a, label, [onclick], [contenteditable="true"]';

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rubber = (d) => MAX * Math.tanh(d / MAX);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r2 = (n) => Math.round(n * 100) / 100;

  if (!document.getElementById('pomodoro-jelly-style')) {
    const style = document.createElement('style');
    style.id = 'pomodoro-jelly-style';
    style.textContent = `
      ${SELECTOR} { touch-action: pan-y; }
      ${SELECTOR}.jelly-active {
        will-change: transform;
        contain: layout style;
      }
      ${SELECTOR}.jelly-ready, ${SELECTOR}.dragging {
        touch-action: none;
        cursor: grabbing;
        user-select: none;
        -webkit-user-select: none;
      }
    `;
    document.head.appendChild(style);
  }

  function createJelly(el) {
    const s = {
      holding: false, holdTimer: 0, pointerId: null,
      downX: 0, downY: 0,
      dragging: false,
      startX: 0, startY: 0,
      x: 0, y: 0,
      vx: 0, vy: 0,
      tx: 0, ty: 0,
      svx: 0, svy: 0,
      p: 0, pv: 0,
      px: 0, py: 0,
      raf: 0, last: 0, acc: 0,
      moved: 0
    };

    function render() {
      const { x, y, svx, svy, p, px, py } = s;

      const sp = Math.hypot(svx, svy);
      const d = Math.hypot(x, y);

      let a = sp / 5000;
      let b = d / 1600;
      const tot = a + b;
      if (tot > 0.22) { const f = 0.22 / tot; a *= f; b *= f; }

      let sxx = 0, sxy = 0, syy = 0;
      if (sp > 1e-3) {
        const ux = svx / sp, uy = svy / sp;
        sxx += a * ux * ux; sxy += a * ux * uy; syy += a * uy * uy;
      }
      if (d > 1e-3) {
        const ux = x / d, uy = y / d;
        sxx += b * ux * ux; sxy += b * ux * uy; syy += b * uy * uy;
      }
      const tr = a + b;
      const m11 = 1 - 0.7 * tr + 1.7 * sxx;
      const m22 = 1 - 0.7 * tr + 1.7 * syy;
      const m12 = 1.7 * sxy;

      const sc = 1 - PRESS_DEPTH * p;
      const rx = -py * PRESS_TILT * p;
      const ry = px * PRESS_TILT * p;

      el.style.transform =
        `translate3d(${r2(x)}px, ${r2(y)}px, 0) ` +
        `matrix(${m11.toFixed(4)}, ${m12.toFixed(4)}, ${m12.toFixed(4)}, ${m22.toFixed(4)}, 0, 0) ` +
        `perspective(900px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) ` +
        `scale(${sc.toFixed(4)})`;
    }

    function integrate(h) {
      const k = s.dragging ? 320 : 150;
      const c = s.dragging ? 24 : 9;

      s.vx += (k * (s.tx - s.x) - c * s.vx) * h;
      s.vy += (k * (s.ty - s.y) - c * s.vy) * h;
      s.x += s.vx * h;
      s.y += s.vy * h;

      const pt = s.dragging ? 1 : 0;
      const pk = s.dragging ? 500 : 220;
      const pc = s.dragging ? 30 : 8;
      s.pv += (pk * (pt - s.p) - pc * s.pv) * h;
      s.p += s.pv * h;

      const f = 1 - Math.exp(-h * 40);
      s.svx += (s.vx - s.svx) * f;
      s.svy += (s.vy - s.svy) * f;
    }

    function tick(now) {
      const dt = Math.min((now - s.last) / 1000, 1 / 20);
      s.last = now;

      s.acc += dt;
      while (s.acc >= STEP) {
        integrate(STEP);
        s.acc -= STEP;
      }

      render();

      const settled =
        !s.dragging &&
        Math.abs(s.x) < 0.05 && Math.abs(s.y) < 0.05 &&
        Math.abs(s.vx) < 1 && Math.abs(s.vy) < 1 &&
        Math.abs(s.p) < 0.002 && Math.abs(s.pv) < 0.02;

      if (settled) {
        s.raf = 0;
        s.x = s.y = s.vx = s.vy = 0;
        s.svx = s.svy = s.p = s.pv = 0;
        el.classList.remove('jelly-active', 'jelly-ready', 'dragging');
        el.style.transform = '';
        return;
      }
      s.raf = requestAnimationFrame(tick);
    }

    function start() {
      if (s.raf) return;
      el.classList.add('jelly-active');
      s.last = performance.now();
      s.acc = 0;
      s.raf = requestAnimationFrame(tick);
    }

    function activateJelly(clientX, clientY) {
      s.holding = false;

      const r = el.getBoundingClientRect();
      s.px = clamp((clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1);
      s.py = clamp((clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1);

      s.dragging = true;
      s.moved = CLICK_GUARD + 1;
      s.startX = clientX - s.x;
      s.startY = clientY - s.y;
      s.tx = s.x;
      s.ty = s.y;

      s.pv = -2.0;
      if (navigator.vibrate) try { navigator.vibrate(12); } catch (_) {}
      el.classList.add('jelly-active', 'jelly-ready', 'dragging');

      try { if (s.pointerId !== null) el.setPointerCapture(s.pointerId); } catch (_) {}
      start();
    }

    function cancelHold() {
      s.holding = false;
      clearTimeout(s.holdTimer);
    }

    el.addEventListener('pointerdown', (e) => {
      if (el.classList.contains('tools-dashboard')) return;
      if (e.target.closest(IGNORE)) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target.closest(SELECTOR) !== el) return;

      cancelHold();
      s.holding = true;
      s.pointerId = e.pointerId;
      s.downX = e.clientX;
      s.downY = e.clientY;
      s.moved = 0;

      s.holdTimer = setTimeout(() => {
        if (s.holding) activateJelly(s.downX, s.downY);
      }, HOLD_DELAY);
    });

    el.addEventListener('pointermove', (e) => {
      if (s.holding && !s.dragging) {
        if (Math.hypot(e.clientX - s.downX, e.clientY - s.downY) > SCROLL_CANCEL) {
          cancelHold();
        }
        return;
      }

      if (!s.dragging) return;
      s.tx = rubber(e.clientX - s.startX);
      s.ty = rubber(e.clientY - s.startY);
      if (s.moved <= CLICK_GUARD) s.moved = CLICK_GUARD + 1;
    }, { passive: true });

    const release = () => {
      cancelHold();
      if (!s.dragging) return;
      s.dragging = false;
      el.classList.remove('jelly-ready', 'dragging');
      s.tx = 0; s.ty = 0;
      start();
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);

    el.addEventListener('click', (e) => {
      if (s.moved > CLICK_GUARD) { e.stopPropagation(); e.preventDefault(); }
      s.moved = 0;
    }, true);
  }

  function initPomodoroJelly(root = document) {
    if (reduceMotion) return;
    const list = root.matches && root.matches(SELECTOR) ? [root] : [];
    if (root.querySelectorAll) list.push(...root.querySelectorAll(SELECTOR));
    list.forEach((el) => {
      if (el.classList.contains('tools-dashboard')) return;
      if (el.dataset.jelly === '1') return;
      el.dataset.jelly = '1';
      createJelly(el);
    });
  }
  window.initPomodoroJelly = initPomodoroJelly;

  function boot() {
    initPomodoroJelly(document);
    new MutationObserver((muts) => {
      for (const m of muts) m.addedNodes.forEach((n) => { if (n.nodeType === 1) initPomodoroJelly(n); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
