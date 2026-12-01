// pop-up.js - Liquid Glass + kéo biến dạng kiểu thạch (jelly) rồi tự bật về chỗ cũ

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

/* ===================== JELLY DRAG ===================== */
const jelly = {
  el: null,
  dragging: false,
  startX: 0, startY: 0,
  x: 0, y: 0,           // vị trí hiện tại (px)
  vx: 0, vy: 0,         // vận tốc (px/s)
  tx: 0, ty: 0,         // vị trí mục tiêu
  raf: 0,
  last: 0,
  justDragged: false,
  MAX: 150              // độ kéo tối đa (càng kéo xa càng "nặng tay")
};

// Kéo càng xa càng bị cản (rubber band)
function rubber(d) {
  return jelly.MAX * Math.tanh(d / jelly.MAX);
}

function jellyApply() {
  const { x, y, vx, vy, el } = jelly;
  const speed = Math.hypot(vx, vy);
  const dist = Math.hypot(x, y);

  // Độ giãn: theo vận tốc + độ lệch → hiệu ứng thạch
  const s = Math.min(0.22, speed / 5000 + dist / 1600);

  // Hướng giãn: theo vận tốc, nếu gần như đứng yên thì theo độ lệch
  const angle = speed > 30 ? Math.atan2(vy, vx) : Math.atan2(y, x);
  const deg = (angle * 180) / Math.PI;

  el.style.transform =
    `translate(${x}px, ${y}px) rotate(${deg}deg) ` +
    `scale(${1 + s}, ${1 - s * 0.7}) rotate(${-deg}deg)`;
}

function jellyStep(now) {
  const dt = Math.min((now - jelly.last) / 1000, 1 / 30);
  jelly.last = now;

  // Lúc kéo: lò xo cứng, ít dao động. Lúc thả: lò xo mềm, dao động như thạch.
  const k = jelly.dragging ? 320 : 150;
  const c = jelly.dragging ? 24 : 9;

  const steps = 4, h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const ax = k * (jelly.tx - jelly.x) - c * jelly.vx;
    const ay = k * (jelly.ty - jelly.y) - c * jelly.vy;
    jelly.vx += ax * h;
    jelly.vy += ay * h;
    jelly.x += jelly.vx * h;
    jelly.y += jelly.vy * h;
  }

  jellyApply();

  const settled =
    !jelly.dragging &&
    Math.abs(jelly.x) < 0.1 && Math.abs(jelly.y) < 0.1 &&
    Math.abs(jelly.vx) < 2 && Math.abs(jelly.vy) < 2;

  if (settled) {
    jelly.raf = 0;
    jelly.x = jelly.y = jelly.vx = jelly.vy = 0;
    jelly.el.style.transform = '';   // trả về trạng thái CSS ban đầu
    return;
  }
  jelly.raf = requestAnimationFrame(jellyStep);
}

function jellyStart() {
  if (jelly.raf) return;
  jelly.last = performance.now();
  jelly.raf = requestAnimationFrame(jellyStep);
}

function jellyReset() {
  cancelAnimationFrame(jelly.raf);
  jelly.raf = 0;
  jelly.dragging = false;
  jelly.x = jelly.y = jelly.vx = jelly.vy = jelly.tx = jelly.ty = 0;
  if (jelly.el) {
    jelly.el.style.transform = '';
    jelly.el.classList.remove('dragging');
  }
}

function initJellyDrag(el) {
  jelly.el = el;

  el.addEventListener('pointerdown', (e) => {
    // Không kéo khi bấm vào input / select / nút
    if (e.target.closest('input, select, textarea, button')) return;
    if (e.button !== undefined && e.button !== 0) return;

    jelly.dragging = true;
    jelly.startX = e.clientX;
    jelly.startY = e.clientY;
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
    jelly.tx = 0; jelly.ty = 0;     // bật về giữa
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
  initJellyDrag(popup); // Kích hoạt lại hiệu ứng kéo biến dạng thạch

  // Tự động đóng khi bấm ra ngoài vùng popup
  document.addEventListener('pointerdown', (e) => {
    if (!popup.classList.contains('active') || jelly.justDragged) return;
    if (!popup.contains(e.target)) {
      window.closePopup();
    }
  });
}

// Hàm đóng Popup (đã gộp gọn thành 1 hàm duy nhất)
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
