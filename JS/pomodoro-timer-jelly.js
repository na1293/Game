// pomodoro-jelly.js - Thạch "bẻ cong" cho mọi khối .pomodoro-timer (trừ khi đi kèm .tools-dashboard)
// Mỗi khối có 4 góc, mỗi góc là một lò xo riêng. Góc gần điểm nắm bám sát con trỏ,
// góc xa bị trễ và lắc muộn hơn → cả khối (kể cả nội dung bên trong) bị bẻ cong như thạch.
// Biến dạng được tính bằng phép biến đổi phối cảnh (matrix3d) nên khối bất kỳ kích thước nào cũng thích nghi.

(function () {
  const SELECTOR = '.pomodoro-timer:not(.tools-dashboard)';
  const MAX = 150;              // độ kéo tối đa (px)
  const STEP = 1 / 240;         // bước vật lý cố định → không phụ thuộc FPS
  const LAG = 0.55;             // góc xa trễ tối đa bao nhiêu so với góc gần (0..1) - càng lớn càng cong
  const PRESS_DEPTH = 0.07;     // lõm tối đa khi nhấn (7%)
  const TOUCH_DRAG = true;      // false: trên cảm ứng vuốt để cuộn, không kéo khối
  const CLICK_GUARD = 4;        // kéo quá số px này thì không tính là click
  // Khi animate phải tắt transition của transform, nếu không CSS sẽ làm mượt chồng lên → giật
  const ANIM_TRANSITION = 'opacity 0.25s ease, box-shadow 0.25s ease, background-color 0.25s ease';
  // Không bắt kéo khi bấm vào các phần tử tương tác bên trong khối
  const IGNORE = 'input, select, textarea, button, a, label, [onclick], [contenteditable="true"]';
  const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];   // TL, TR, BR, BL

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rubber = (d) => MAX * Math.tanh(d / MAX);   // kéo càng xa càng bị cản
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  if (!document.getElementById('pomodoro-jelly-style')) {
    const style = document.createElement('style');
    style.id = 'pomodoro-jelly-style';
    style.textContent = `
      ${SELECTOR} { will-change: transform; ${TOUCH_DRAG ? 'touch-action: none;' : ''} }
      ${SELECTOR}.dragging { cursor: grabbing; user-select: none; -webkit-user-select: none; }
    `;
    document.head.appendChild(style);
  }

  // Tìm phép biến đổi phối cảnh biến 4 điểm src → 4 điểm dst (giải hệ 8x8)
  function solveHomography(src, dst) {
    const A = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let c = 0; c < 8; c++) {
      let piv = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      if (Math.abs(A[piv][c]) < 1e-9) return null;
      [A[c], A[piv]] = [A[piv], A[c]];
      for (let r = 0; r < 8; r++) {
        if (r === c) continue;
        const f = A[r][c] / A[c][c];
        if (f === 0) continue;
        for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
      }
    }
    return A.map((row, i) => row[8] / row[i]);   // [a,b,c,d,e,f,g,h]
  }

  function createJelly(el) {
    const s = {
      dragging: false, startX: 0, startY: 0, tx: 0, ty: 0,
      ox: Array(4).fill(0), oy: Array(4).fill(0),     // độ lệch từng góc
      vx: Array(4).fill(0), vy: Array(4).fill(0),     // vận tốc từng góc
      svx: 0, svy: 0,                                 // vận tốc trung bình đã làm mượt (cho phần giãn)
      p: 0, pv: 0,                                    // độ lõm + vận tốc
      hw: 0, hh: 0,                                   // nửa kích thước khối (thích nghi theo từng khối)
      lagN: Array(4).fill(0),                         // 0 = góc gần điểm nắm, 1 = góc xa nhất
      near: Array(4).fill(1),                         // mức "gần điểm nắm" từng góc, dùng cho độ lõm
      raf: 0, last: 0, acc: 0, base: '', moved: 0
    };

    function render() {
      const meanX = (s.ox[0] + s.ox[1] + s.ox[2] + s.ox[3]) / 4;
      const meanY = (s.oy[0] + s.oy[1] + s.oy[2] + s.oy[3]) / 4;
      const sp = Math.hypot(s.svx, s.svy);
      const d = Math.hypot(meanX, meanY);

      // Tensor giãn theo vận tốc + độ lệch (giống pop-up.js)
      let a = sp / 5000, b = d / 1600;
      const tot = a + b;
      if (tot > 0.22) { const f = 0.22 / tot; a *= f; b *= f; }
      let sxx = 0, sxy = 0, syy = 0;
      if (sp > 1e-3) { const ux = s.svx / sp, uy = s.svy / sp; sxx += a * ux * ux; sxy += a * ux * uy; syy += a * uy * uy; }
      if (d > 1e-3) { const ux = meanX / d, uy = meanY / d; sxx += b * ux * ux; sxy += b * ux * uy; syy += b * uy * uy; }
      const tr = a + b;
      const m11 = 1 - 0.7 * tr + 1.7 * sxx;
      const m22 = 1 - 0.7 * tr + 1.7 * syy;
      const m12 = 1.7 * sxy;

      const src = [], dst = [];
      for (let i = 0; i < 4; i++) {
        const x = CORNERS[i][0] * s.hw, y = CORNERS[i][1] * s.hh;
        // Lõm: góc phía bị nhấn thu vào nhiều hơn → khối nghiêng/lún về phía đó. p âm → phồng ra
        const depth = PRESS_DEPTH * s.p * (0.4 + 0.6 * s.near[i]);
        src.push([x, y]);
        dst.push([
          m11 * x + m12 * y - x * depth + s.ox[i],
          m12 * x + m22 * y - y * depth + s.oy[i]
        ]);
      }
      const H = solveHomography(src, dst);
      if (!H) return;
      const [h0, h1, h2, h3, h4, h5, h6, h7] = H;
      el.style.transform =
        `${s.base} matrix3d(${h0},${h3},0,${h6}, ${h1},${h4},0,${h7}, 0,0,1,0, ${h2},${h5},0,1)`;
    }

    function integrate(h) {
      for (let i = 0; i < 4; i++) {
        // Lúc kéo: lò xo cứng, góc xa mềm hơn nên trễ. Lúc thả: mềm hơn → lắc như thạch
        const k = s.dragging ? 320 * (1 - 0.5 * s.lagN[i]) : 150 * (1 - 0.35 * s.lagN[i]);
        const zeta = s.dragging ? 0.67 : 0.37;
        const c = 2 * zeta * Math.sqrt(k);
        const w = s.dragging ? 1 - LAG * s.lagN[i] : 0;
        const tx = s.tx * w, ty = s.ty * w;
        s.vx[i] += (k * (tx - s.ox[i]) - c * s.vx[i]) * h;
        s.vy[i] += (k * (ty - s.oy[i]) - c * s.vy[i]) * h;
        s.ox[i] += s.vx[i] * h;
        s.oy[i] += s.vy[i] * h;
      }

      // Độ lõm: nhấn nhanh, ít nảy; thả ra thì nảy mạnh như cao su
      const pt = s.dragging ? 1 : 0;
      const pk = s.dragging ? 500 : 220;
      const pc = s.dragging ? 30 : 8;
      s.pv += (pk * (pt - s.p) - pc * s.pv) * h;
      s.p += s.pv * h;

      const mvx = (s.vx[0] + s.vx[1] + s.vx[2] + s.vx[3]) / 4;
      const mvy = (s.vy[0] + s.vy[1] + s.vy[2] + s.vy[3]) / 4;
      const f = 1 - Math.exp(-h * 40);
      s.svx += (mvx - s.svx) * f;
      s.svy += (mvy - s.svy) * f;
    }

    function finish() {
      s.raf = 0;
      for (let i = 0; i < 4; i++) { s.ox[i] = s.oy[i] = s.vx[i] = s.vy[i] = 0; }
      s.svx = s.svy = s.p = s.pv = 0;
      el.style.transition = '';
      el.style.transform = '';          // trả về trạng thái CSS ban đầu
      el.style.transformOrigin = '';
    }

    function tick(now) {
      // Khối bị ẩn (display:none) hoặc bị gỡ khỏi DOM trong lúc đang lắc → dừng
      if (!el.isConnected || el.getClientRects().length === 0) { s.dragging = false; el.classList.remove('dragging'); finish(); return; }

      const dt = Math.min((now - s.last) / 1000, 1 / 20);
      s.last = now;
      s.acc += dt;
      while (s.acc >= STEP) { integrate(STEP); s.acc -= STEP; }
      render();

      let settled = !s.dragging && Math.abs(s.p) < 0.002 && Math.abs(s.pv) < 0.02;
      for (let i = 0; i < 4 && settled; i++) {
        settled = Math.abs(s.ox[i]) < 0.05 && Math.abs(s.oy[i]) < 0.05 &&
                  Math.abs(s.vx[i]) < 1 && Math.abs(s.vy[i]) < 1;
      }
      if (settled) { finish(); return; }
      s.raf = requestAnimationFrame(tick);
    }

    function start() {
      if (s.raf) return;
      el.style.transform = '';
      const t = getComputedStyle(el).transform;   // giữ transform gốc từ CSS (nếu có)
      s.base = t && t !== 'none' ? t : '';
      el.style.transformOrigin = '50% 50%';       // matrix3d tính quanh tâm khối
      el.style.transition = ANIM_TRANSITION;
      s.last = performance.now();
      s.acc = 0;
      s.raf = requestAnimationFrame(tick);
    }

    el.addEventListener('pointerdown', (e) => {
      if (el.classList.contains('tools-dashboard')) return; // Bỏ qua nếu có thêm class tools-dashboard
      if (e.target.closest(IGNORE)) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (e.pointerType === 'touch' && !TOUCH_DRAG) return;
      if (e.target.closest(SELECTOR) !== el) return;   // khối lồng nhau: chỉ khối trong cùng bắt

      s.hw = Math.max(el.offsetWidth / 2, 1);
      s.hh = Math.max(el.offsetHeight / 2, 1);

      // Điểm nắm (chuẩn hóa -1..1) → xác định góc nào gần / xa
      const r = el.getBoundingClientRect();
      const gx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1);
      const gy = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1);
      const dn = CORNERS.map(([cx, cy]) => Math.hypot(cx - gx, cy - gy) / (2 * Math.SQRT2));
      const dMin = Math.min(...dn);
      // Khối nhỏ thì giảm độ trễ để 4 góc không bị gấp lại
      const sizeK = clamp(Math.min(s.hw, s.hh) * 2 / (MAX * 1.2), 0.3, 1);
      s.lagN = dn.map((v) => (v - dMin) * sizeK);
      s.near = dn.map((v) => 1 - v);

      const mx = (s.ox[0] + s.ox[1] + s.ox[2] + s.ox[3]) / 4;
      const my = (s.oy[0] + s.oy[1] + s.oy[2] + s.oy[3]) / 4;
      s.dragging = true;
      s.moved = 0;
      s.startX = e.clientX - mx;    // bấm giữa lúc đang lắc không bị nhảy
      s.startY = e.clientY - my;
      s.tx = mx; s.ty = my;
      el.classList.add('dragging');
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      start();
    });

    el.addEventListener('pointermove', (e) => {
      if (!s.dragging) return;
      s.tx = rubber(e.clientX - s.startX);
      s.ty = rubber(e.clientY - s.startY);
      s.moved = Math.max(s.moved, Math.hypot(s.tx, s.ty));
    });

    const release = () => {
      if (!s.dragging) return;
      s.dragging = false;
      el.classList.remove('dragging');
      s.tx = 0; s.ty = 0;           // bật về giữa + hết lõm → lắc/nảy
      start();
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);

// Kéo xong thì không kích hoạt click (tránh bấm nhầm nội dung bên trong)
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
if (el.classList.contains('tools-dashboard')) return; // Bỏ qua nếu đi kèm tools-dashboard
if (el.dataset.jelly === '1') return;   // chống khởi tạo trùng
el.dataset.jelly = '1';
createJelly(el);
});
}
window.initPomodoroJelly = initPomodoroJelly;
function boot() {
initPomodoroJelly(document);
// Khối .pomodoro-timer thêm vào sau cũng tự có hiệu ứng
new MutationObserver((muts) => {
for (const m of muts) m.addedNodes.forEach((n) => { if (n.nodeType === 1) initPomodoroJelly(n); });
}).observe(document.body, { childList: true, subtree: true });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
})();