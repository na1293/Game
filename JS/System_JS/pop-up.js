// pop-up.js - Liquid Glass + kéo biến dạng kiểu thạch (jelly) + nhấn lõm kiểu cao su

const popupHTML = `
  <div id="global-popup" class="popup-content">
    <h1 id="popup-title">Tiêu đề</h1>
    <p id="popup-text">Nội dung</p>

    <div id="popup-input-container" style="margin: 1.2rem 0 0 0;"></div>

    <div class="popup-actions">
      <button id="popup-btn-cancel" class="popup-btn secondary" style="display: none;">Hủy</button>
      <button id="popup-btn-confirm" class="popup-btn primary">Đóng</button>
    </div>
  </div>
`;

const popupCSS = ``; // Không xóa dòng này, CSS được chuyển riêng sang file khác

/* ===================== BẢN NHẸ CHO MÁY YẾU ===================== */
// Cần nhúng device-check.js TRƯỚC file này. Thiếu file đó hoặc bị lỗi thì coi là máy yếu.
const isWeak = !(window.DeviceCheck && window.DeviceCheck.isWeak === false);

// Tắt kính mờ, hiệu ứng, chuyển cảnh; dùng màu đặc
const popupLiteCSS = `
  #global-popup.popup-lite,
  #global-popup.popup-lite * {
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
    filter: none !important;
    animation: none !important;
    transition: none !important;
    text-shadow: none !important;
  }
  #global-popup.popup-lite::before,
  #global-popup.popup-lite::after { display: none !important; }
  #global-popup.popup-lite {
    box-sizing: border-box !important;
    background: #fff !important;
    color: #1e293b !important;
    border: 0 !important;
    border-radius: 24px !important;
    padding: 24px 20px 20px !important;
    text-align: center !important;
    /* đổ bóng + làm tối nền phía sau, không dùng blur nên vẫn nhẹ */
    box-shadow: 0 16px 40px rgba(15,23,42,.25), 0 0 0 100vmax rgba(15,23,42,.45) !important;
    touch-action: auto !important;
    cursor: auto !important;
  }
  #global-popup.popup-lite h1 {
    color: #0f172a !important;
    font-size: 1.25rem !important;
    line-height: 1.35 !important;
    margin: 0 !important;
  }
  #global-popup.popup-lite p { color: #64748b !important; line-height: 1.5 !important; margin: 8px 0 0 !important; }
  #global-popup.popup-lite p:empty { display: none !important; }
  #global-popup.popup-lite .popup-control {
    box-sizing: border-box !important;
    width: 100% !important;
    height: 48px !important;
    padding: 0 14px !important;
    font-size: 16px !important; /* 16px để iPhone không tự phóng to */
    color: #0f172a !important;
    background-color: #f1f5f9 !important;
    border: 1.5px solid #e2e8f0 !important;
    border-radius: 14px !important;
    box-shadow: none !important;
    outline: none !important;
  }
  #global-popup.popup-lite .popup-control:focus { border-color: #2f80ed !important; background-color: #fff !important; }
  #global-popup.popup-lite select.popup-control {
    -webkit-appearance: none !important;
    appearance: none !important;
    padding-right: 40px !important;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' fill='none' stroke='%2364748b' stroke-width='2'%3E%3Cpath d='M1 1l5 5 5-5'/%3E%3C/svg%3E") !important;
    background-repeat: no-repeat !important;
    background-position: right 14px center !important;
  }
  #global-popup.popup-lite .popup-actions { display: flex !important; gap: 10px !important; margin-top: 20px !important; }
  #global-popup.popup-lite .popup-btn {
    flex: 1 !important;
    height: 46px !important;
    margin: 0 !important;
    font-size: 15px !important;
    font-weight: 600 !important;
    border: 0 !important;
    border-radius: 14px !important;
    box-shadow: none !important;
  }
  #global-popup.popup-lite .popup-btn.primary { background: #2f80ed !important; color: #fff !important; }
  #global-popup.popup-lite .popup-btn.secondary { background: #eef2f7 !important; color: #475569 !important; }
  #global-popup.popup-lite .popup-btn:active { opacity: .7 !important; }
`;

/* ===================== JELLY + RUBBER PRESS ===================== */
const jelly = {
  el: null,
  dragging: false,      // đang giữ chuột/ngón tay trên popup
  startX: 0, startY: 0,
  x: 0, y: 0,           // vị trí hiện tại (px)
  vx: 0, vy: 0,         // vận tốc (px/s)
  tx: 0, ty: 0,         // vị trí mục tiêu
  svx: 0, svy: 0,       // vận tốc đã làm mượt (dùng cho biến dạng, tránh nhiễu)
  p: 0, pv: 0,          // độ lõm khi nhấn (0 = bình thường, 1 = lõm hết cỡ) + vận tốc
  px: 0, py: 0,         // vị trí nhấn, chuẩn hóa -1..1 so với tâm popup
  raf: 0,
  last: 0,
  acc: 0,               // bộ tích lũy cho bước thời gian cố định
  justDragged: false,
  MAX: 150              // độ kéo tối đa
};

const STEP = 1 / 240;               // bước vật lý cố định → không phụ thuộc FPS
const PRESS_DEPTH = 0.07;           // lõm tối đa: thu nhỏ 7%
const PRESS_TILT = 5;               // nghiêng tối đa (độ) về phía điểm nhấn
// Khi animate, tắt transition của transform (nếu không CSS sẽ "làm mượt" chồng lên mỗi frame → giật)
const ANIM_TRANSITION = 'opacity 0.25s ease, visibility 0.25s';

const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Kéo càng xa càng bị cản (rubber band)
function rubber(d) {
  return jelly.MAX * Math.tanh(d / jelly.MAX);
}

const r2 = (n) => Math.round(n * 100) / 100;

function jellyRender() {
  const { x, y, svx, svy, p, px, py, el } = jelly;

  const sp = Math.hypot(svx, svy);
  const d = Math.hypot(x, y);

  // Độ giãn theo vận tốc + theo độ lệch (giữ công thức cũ)
  let a = sp / 5000;
  let b = d / 1600;
  const tot = a + b;
  if (tot > 0.22) { const f = 0.22 / tot; a *= f; b *= f; }

  // Tensor giãn: không dùng atan2 → không bị "giật xoay" khi đổi hướng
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

  // Lõm: thu nhỏ + nghiêng phía bị nhấn lún xuống. p âm (overshoot) → phồng nhẹ ra như cao su
  const sc = 1 - PRESS_DEPTH * p;
  const rx = -py * PRESS_TILT * p;
  const ry = px * PRESS_TILT * p;

  el.style.transform =
    `translate3d(${r2(x)}px, ${r2(y)}px, 0) ` +
    `matrix(${m11.toFixed(4)}, ${m12.toFixed(4)}, ${m12.toFixed(4)}, ${m22.toFixed(4)}, 0, 0) ` +
    `perspective(900px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) ` +
    `scale(${sc.toFixed(4)})`;
}

function jellyIntegrate(h) {
  // Vị trí: lúc kéo lò xo cứng; lúc thả lò xo mềm → lắc như thạch
  const k = jelly.dragging ? 320 : 150;
  const c = jelly.dragging ? 24 : 9;

  const ax = k * (jelly.tx - jelly.x) - c * jelly.vx;
  const ay = k * (jelly.ty - jelly.y) - c * jelly.vy;
  jelly.vx += ax * h;
  jelly.vy += ay * h;
  jelly.x += jelly.vx * h;
  jelly.y += jelly.vy * h;

  // Độ lõm: nhấn xuống nhanh, ít nảy; thả ra thì nảy mạnh như cao su
  const pt = jelly.dragging ? 1 : 0;
  const pk = jelly.dragging ? 500 : 220;
  const pc = jelly.dragging ? 30 : 8;
  jelly.pv += (pk * (pt - jelly.p) - pc * jelly.pv) * h;
  jelly.p += jelly.pv * h;

  // Làm mượt vận tốc cho phần biến dạng (low-pass)
  const s = 1 - Math.exp(-h * 40);
  jelly.svx += (jelly.vx - jelly.svx) * s;
  jelly.svy += (jelly.vy - jelly.svy) * s;
}

function jellyStep(now) {
  const dt = Math.min((now - jelly.last) / 1000, 1 / 20);
  jelly.last = now;

  jelly.acc += dt;
  while (jelly.acc >= STEP) {
    jellyIntegrate(STEP);
    jelly.acc -= STEP;
  }

  jellyRender();

  const settled =
    !jelly.dragging &&
    Math.abs(jelly.x) < 0.05 && Math.abs(jelly.y) < 0.05 &&
    Math.abs(jelly.vx) < 1 && Math.abs(jelly.vy) < 1 &&
    Math.abs(jelly.p) < 0.002 && Math.abs(jelly.pv) < 0.02;

  if (settled) {
    jelly.raf = 0;
    jelly.x = jelly.y = jelly.vx = jelly.vy = 0;
    jelly.svx = jelly.svy = jelly.p = jelly.pv = 0;
    jelly.el.style.transition = '';
    jelly.el.style.transform = '';   // trả về trạng thái CSS ban đầu
    return;
  }
  jelly.raf = requestAnimationFrame(jellyStep);
}

function jellyStart() {
  if (jelly.raf || !jelly.el) return;
  jelly.el.style.transition = ANIM_TRANSITION;
  jelly.last = performance.now();
  jelly.acc = 0;
  jelly.raf = requestAnimationFrame(jellyStep);
}

function jellyReset() {
  cancelAnimationFrame(jelly.raf);
  jelly.raf = 0;
  jelly.dragging = false;
  jelly.x = jelly.y = jelly.vx = jelly.vy = jelly.tx = jelly.ty = 0;
  jelly.svx = jelly.svy = jelly.p = jelly.pv = jelly.acc = 0;
  if (jelly.el) {
    jelly.el.style.transition = '';
    jelly.el.style.transform = '';
    jelly.el.classList.remove('dragging');
  }
}

function initJellyDrag(el) {
  jelly.el = el;
  if (reduceMotion || isWeak) return; // tắt chuyển động hoặc máy yếu → popup đứng yên

  el.addEventListener('pointerdown', (e) => {
    // Không kéo khi bấm vào input / select / nút
    if (e.target.closest('input, select, textarea, button')) return;
    if (e.button !== undefined && e.button !== 0) return;
    // Trên cảm ứng, vuốt trong vùng nội dung là để cuộn, không phải kéo popup
    if (e.pointerType === 'touch' && e.target.closest('#popup-input-container')) return;

    // Điểm nhấn so với tâm popup → để nghiêng đúng phía bị ấn
    const r = el.getBoundingClientRect();
    jelly.px = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
    jelly.py = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));

    jelly.dragging = true;
    jelly.startX = e.clientX - jelly.x;   // trừ độ lệch hiện tại → bấm giữa lúc đang lắc không bị nhảy
    jelly.startY = e.clientY - jelly.y;
    jelly.tx = jelly.x;
    jelly.ty = jelly.y;
    el.classList.add('dragging');
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    jellyStart();
  });

  el.addEventListener('pointermove', (e) => {
    if (!jelly.dragging) return;
    jelly.tx = rubber(e.clientX - jelly.startX);
    jelly.ty = rubber(e.clientY - jelly.startY);
  });

  const release = () => {
    if (!jelly.dragging) return;
    jelly.dragging = false;
    el.classList.remove('dragging');
    jelly.tx = 0; jelly.ty = 0;     // bật về giữa, đồng thời hết lõm → nảy như cao su
    // Tránh việc thả chuột ngoài popup bị tính là click ra overlay → đóng popup
    jelly.justDragged = true;
    setTimeout(() => { jelly.justDragged = false; }, 0);
    jellyStart();
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
}

/* ===================== KHỞI TẠO ===================== */

function initPopup() {
  if (document.getElementById('global-popup')) return;

  if (popupCSS) {
    const style = document.createElement('style');
    style.textContent = popupCSS;
    document.head.appendChild(style);
  }

  document.body.insertAdjacentHTML('beforeend', popupHTML);

  const popup = document.getElementById('global-popup');

  if (isWeak) {
    const liteStyle = document.createElement('style');
    liteStyle.textContent = popupLiteCSS;
    document.head.appendChild(liteStyle);
    popup.classList.add('popup-lite');
  }

  initJellyDrag(popup);

  // Tự động đóng khi bấm ra ngoài vùng popup
  // iOS 12 (iPhone 6) không hỗ trợ pointer events
  const downEvent = window.PointerEvent ? 'pointerdown'
    : ('ontouchstart' in window ? 'touchstart' : 'mousedown');
  document.addEventListener(downEvent, (e) => {
    if (!popup.classList.contains('active') || jelly.justDragged) return;
    if (!popup.contains(e.target)) {
      window.closePopup();
    }
  });
}

// Hàm đóng Popup
window.closePopup = function () {
  const popup = document.getElementById('global-popup');
  if (popup) popup.classList.remove('active');
  jellyReset();
};

// Mở popup (luôn reset trạng thái kéo)
function openPopup() {
  jellyReset();
  document.getElementById('global-popup').classList.add('active');
}

// Hàm reset nút bấm (chống đè event listener)
function setupButtons(showCancel, confirmText, cancelText, onConfirm) {
  let btnConfirm = document.getElementById('popup-btn-confirm');
  let btnCancel = document.getElementById('popup-btn-cancel');

  const newConfirm = btnConfirm.cloneNode(true);
  const newCancel = btnCancel.cloneNode(true);

  btnConfirm.parentNode.replaceChild(newConfirm, btnConfirm);
  btnCancel.parentNode.replaceChild(newCancel, btnCancel);

  newConfirm.textContent = confirmText || "Đóng";
  newCancel.textContent = cancelText || "Hủy";
  newCancel.style.display = showCancel ? 'inline-block' : 'none';

  newCancel.onclick = () => window.closePopup();
  newConfirm.onclick = () => {
    window.closePopup();
    if (typeof onConfirm === 'function') onConfirm();
  };
}

// 1. Popup Thông báo
window.showPopup = function (title, text, btnText = "Đóng") {
  initPopup();

  document.getElementById('popup-title').textContent = title;
  document.getElementById('popup-text').textContent = text;
  document.getElementById('popup-input-container').innerHTML = '';

  setupButtons(false, btnText, null, null);
  openPopup();
};

// 2. Popup Nhập Text
window.showTextPrompt = function (title, placeholder, onConfirm) {
  initPopup();

  document.getElementById('popup-title').textContent = title;
  document.getElementById('popup-text').textContent = '';

  const container = document.getElementById('popup-input-container');
  container.innerHTML = '';

  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'popup-text-input';
  input.className = 'popup-control';
  input.placeholder = placeholder || '';
  input.autocomplete = 'off';
  container.appendChild(input);

  setupButtons(true, "Xác nhận", "Hủy", () => {
    const val = input.value;
    if (typeof onConfirm === 'function') onConfirm(val);
  });

  openPopup();
  setTimeout(() => input.focus(), 120);
};

// 3. Popup Dropdown List
window.showDropdownPrompt = function (title, optionsArray, onConfirm) {
  initPopup();

  document.getElementById('popup-title').textContent = title;
  document.getElementById('popup-text').textContent = '';

  const container = document.getElementById('popup-input-container');
  container.innerHTML = '';

  const select = document.createElement('select');
  select.id = 'popup-select-input';
  select.className = 'popup-control';

  optionsArray.forEach(opt => {
    const val = typeof opt === 'object' ? opt.value : opt;
    const label = typeof opt === 'object' ? opt.label : opt;

    const option = document.createElement('option');
    option.value = val;
    option.textContent = label;
    select.appendChild(option);
  });

  container.appendChild(select);

  setupButtons(true, "Chọn", "Hủy", () => {
    const val = select.value;
    if (typeof onConfirm === 'function') onConfirm(val);
  });

  openPopup();
};

// Popup Xác nhận 2 nút (Hủy / Xác nhận) → chạy callback tương ứng
window.showConfirmDialog = function (title, text, onConfirm, confirmText = "Xác nhận", cancelText = "Hủy", onCancel) {
  initPopup();

  document.getElementById('popup-title').textContent = title;
  document.getElementById('popup-text').textContent = text;
  document.getElementById('popup-input-container').innerHTML = '';

  setupButtons(true, confirmText, cancelText, onConfirm);

  // Nếu có onCancel thì chạy thêm sau khi đóng popup
  if (typeof onCancel === 'function') {
    document.getElementById('popup-btn-cancel').onclick = () => {
      window.closePopup();
      onCancel();
    };
  }

  openPopup();
};
