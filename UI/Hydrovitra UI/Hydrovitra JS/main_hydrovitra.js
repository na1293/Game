(() => {
  const dock  = document.getElementById('dock');
  const lens  = document.getElementById('lens');
  const items = [...dock.querySelectorAll('button')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0;
  let active = 0, shown = 0;           // mục đã chọn / mục đang được quả cầu chỉ vào
  let x = 0, tx = 0, v = 0;            // vị trí hiện tại, đích, vận tốc
  let s = 1, ts = 1;                   // scale hiện tại / đích
  let pressed = false, moved = false, startX = 0, raf = 0;

  const PRESS_SCALE = 1.34;

  /* Bản đồ độ lệch: mép quả cầu "kéo" ánh sáng từ phía trong ra → hiệu ứng thấu kính */
  function buildMap() {
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <defs>
          <linearGradient id="h" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stop-color="rgb(255,0,0)"/><stop offset=".3" stop-color="rgb(128,0,0)"/>
            <stop offset=".7" stop-color="rgb(128,0,0)"/><stop offset="1" stop-color="rgb(0,0,0)"/>
          </linearGradient>
          <linearGradient id="v" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stop-color="rgb(0,0,255)"/><stop offset=".3" stop-color="rgb(0,0,128)"/>
            <stop offset=".7" stop-color="rgb(0,0,128)"/><stop offset="1" stop-color="rgb(0,0,0)"/>
          </linearGradient>
        </defs>
        <rect width="${W}" height="${H}" fill="#000"/>
        <rect width="${W}" height="${H}" fill="url(#h)"/>
        <rect width="${W}" height="${H}" fill="url(#v)" style="mix-blend-mode:screen"/>
      </svg>`;
    document.getElementById('refractMap')
      .setAttribute('href', 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    const f = document.getElementById('refract');
    f.setAttribute('width', W); f.setAttribute('height', H);
    const img = document.getElementById('refractMap');
    img.setAttribute('width', W); img.setAttribute('height', H);
  }

  function measure() {
    W = items[0].offsetWidth; H = items[0].offsetHeight;
    lens.style.width = W + 'px'; lens.style.height = H + 'px';
    lens.style.top = items[0].offsetTop + 'px';
    buildMap();
    tx = x = items[active].offsetLeft; v = 0;
    shown = active;
    render();
  }

  const minX = () => items[0].offsetLeft;
  const maxX = () => items[items.length - 1].offsetLeft;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  function nearest(lensLeft) {
    const c = lensLeft + W / 2;
    let best = 0, d = Infinity;
    items.forEach((el, i) => {
      const dist = Math.abs(el.offsetLeft + W / 2 - c);
      if (dist < d) { d = dist; best = i; }
    });
    return best;
  }

  function setShown(i) {
    if (i === shown && items[i].classList.contains('is-active')) return;
    shown = i;
    items.forEach((el, k) => el.classList.toggle('is-active', k === i));
  }

  function render() {
    // Kéo nhanh → quả cầu giãn ngang, dẹt dọc như giọt chất lỏng
    const stretch = clamp(Math.abs(v) / 60, 0, 0.16);
    lens.style.transform =
      `translate3d(${x}px,0,0) scale(${s * (1 + stretch)}, ${s * (1 - stretch * 0.6)})`;
  }

  function tick() {
    if (reduce) { x = tx; s = ts; v = 0; }
    else {
      v += (tx - x) * 0.16;
      v *= 0.74;
      x += v;
      s += (ts - s) * 0.2;
    }
    render();
    const settled = Math.abs(tx - x) < 0.3 && Math.abs(v) < 0.3 && Math.abs(ts - s) < 0.002;
    if (settled) { x = tx; s = ts; v = 0; render(); raf = 0; }
    else raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  function pointerToTarget(e) {
    const r = dock.getBoundingClientRect();
    tx = clamp(e.clientX - r.left - W / 2, minX(), maxX());
    setShown(nearest(tx));
    kick();
  }

  function choose(i) {
    active = i;
    items.forEach((el, k) => {
      el.classList.toggle('is-active', k === i);
      el.setAttribute('aria-selected', k === i);
    });
    tx = items[i].offsetLeft;
    dock.dispatchEvent(new CustomEvent('dockchange', { detail: { index: i, target: items[i].dataset.target } }));
    kick();
  }

  dock.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    pressed = true; moved = false; startX = e.clientX;
    dock.setPointerCapture(e.pointerId);
    dock.classList.add('pressed');
    ts = PRESS_SCALE;
    pointerToTarget(e);
  });

  dock.addEventListener('pointermove', e => {
    if (!pressed) return;
    if (Math.abs(e.clientX - startX) > 4) moved = true;
    pointerToTarget(e);
  });

  const release = () => {
    if (!pressed) return;
    pressed = false;
    dock.classList.remove('pressed');
    ts = 1;
    choose(nearest(tx));
  };
  dock.addEventListener('pointerup', release);
  dock.addEventListener('pointercancel', release);

  // Chuột/cảm ứng đã xử lý ở pointer events; bàn phím (Enter/Space) kích hoạt click với detail = 0
  items.forEach((btn, i) => btn.addEventListener('click', e => {
    if (e.detail === 0) choose(i);
  }));

  addEventListener('resize', measure);
  (document.fonts?.ready ?? Promise.resolve()).then(measure);
  measure();
})();