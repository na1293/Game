// pomodoro-squish.js — bản nhẹ: sáng khi chạm + nghiêng khi nhấn + di nhẹ + thạch siêu nhẹ
// Chỉ transform + opacity. Không vòng lặp nền; lúc di chuyển ghi tối đa 1 lần/khung.

(function () {
  const SELECTOR = '.pomodoro-timer:not(.tools-dashboard)';
  const PRESS_SCALE = 0.97;   // độ lún khi nhấn
  const TILT = 7;             // độ nghiêng tối đa (deg)
  const MAX_MOVE = 12;        // quãng di tối đa (px) — "di nhẹ"
  const FOLLOW = 0.25;        // card đi theo ngón bao nhiêu phần (0..1)
  const CLICK_GUARD = 6;      // di quá ngưỡng này thì không tính là click
  const GLOW_OPACITY = 0.14;  // độ sáng khi chạm
  const JELLY = 'cubic-bezier(.34,1.35,.5,1)'; // overshoot rất nhẹ
  const IGNORE = 'input, select, textarea, button, a, label, [onclick], [contenteditable="true"]';
  const REST = 'perspective(600px) translate3d(0,0,0) rotateX(0deg) rotateY(0deg) scale(1)';

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rubber = (d) => MAX_MOVE * Math.tanh(d / MAX_MOVE);
  const r2 = (n) => Math.round(n * 100) / 100;

  if (!document.getElementById('pomodoro-squish-style')) {
    const style = document.createElement('style');
    style.id = 'pomodoro-squish-style';
    style.textContent = `
      ${SELECTOR} {
        touch-action: pan-y;
        -webkit-tap-highlight-color: transparent;
      }
      ${SELECTOR}.squish-active {
        transition: transform .1s ease-out;
        will-change: transform;
        user-select: none;
        -webkit-user-select: none;
      }
    `;
    document.head.appendChild(style);
  }

  function pose(x, y, rx, ry, sc) {
    return `perspective(600px) translate3d(${r2(x)}px,${r2(y)}px,0) ` +
           `rotateX(${r2(rx)}deg) rotateY(${r2(ry)}deg) scale(${sc})`;
  }

  // Lớp sáng tại điểm chạm, tự cắt theo bo góc của card
  function makeGlow(el, e) {
    const r = el.getBoundingClientRect();
    const layer = document.createElement('span');
    layer.style.cssText =
      'position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;' +
      `background:radial-gradient(circle at ${e.clientX - r.left}px ${e.clientY - r.top}px,` +
      'currentColor,transparent 65%);';
    el.appendChild(layer);
    layer.animate([{ opacity: 0 }, { opacity: GLOW_OPACITY }],
      { duration: 150, easing: 'ease-out', fill: 'forwards' });
    return layer;
  }

  function createSquish(el) {
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';

    const s = { down: false, pointerId: null, downX: 0, downY: 0, moved: 0, raf: 0, ev: null, glow: null, anim: null };

    function paint() {
      s.raf = 0;
      if (!s.down || !s.ev) return;
      const e = s.ev;
      const r = el.getBoundingClientRect();
      const nx = clamp((e.clientX - r.left) / r.width - 0.5, -0.6, 0.6);
      const ny = clamp((e.clientY - r.top) / r.height - 0.5, -0.6, 0.6);
      const x = rubber((e.clientX - s.downX) * FOLLOW);
      const y = rubber((e.clientY - s.downY) * FOLLOW);
      el.style.transform = pose(x, y, -ny * TILT, nx * TILT, PRESS_SCALE);
    }

    function release() {
      if (!s.down) return;
      s.down = false;
      if (s.raf) { cancelAnimationFrame(s.raf); s.raf = 0; }

      // Tắt glow
      if (s.glow) {
        const g = s.glow;
        s.glow = null;
        g.animate([{ opacity: GLOW_OPACITY }, { opacity: 0 }], { duration: 350, easing: 'ease-out' })
          .onfinish = () => g.remove();
        g.style.opacity = '0';
      }

      // Thạch siêu nhẹ: 1 keyframe, overshoot nhỏ
      const from = el.style.transform || REST;
      el.classList.remove('squish-active');
      el.style.transform = '';
      const anim = el.animate([{ transform: from }, { transform: REST }],
        { duration: 380, easing: JELLY });
      s.anim = anim;
      anim.onfinish = () => { if (s.anim === anim) s.anim = null; };
    }

    el.addEventListener('pointerdown', (e) => {
      if (s.down) return;
      if (e.target.closest(IGNORE)) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target.closest(SELECTOR) !== el) return;

      if (s.anim) { s.anim.cancel(); s.anim = null; }

      s.down = true;
      s.pointerId = e.pointerId;
      s.downX = e.clientX;
      s.downY = e.clientY;
      s.moved = 0;
      s.ev = e;

      s.glow = makeGlow(el, e);
      el.classList.add('squish-active');
      paint(); // nhấn: lún + nghiêng theo điểm chạm (ghi 1 lần)
    });

    el.addEventListener('pointermove', (e) => {
      if (!s.down || e.pointerId !== s.pointerId) return;
      s.ev = e;
      s.moved = Math.max(s.moved, Math.hypot(e.clientX - s.downX, e.clientY - s.downY));
      if (s.moved > 2 && !s.raf) {
        try { el.setPointerCapture(s.pointerId); } catch (_) {}
        s.raf = requestAnimationFrame(paint);
      }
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
