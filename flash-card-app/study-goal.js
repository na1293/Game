/* =====================================================================
 * study-goal.js - Thành phần chọn "Lộ trình học" độc lập (có Debug Log)
 * ===================================================================== */
(() => {
'use strict';

const LOG = (...args) => console.log('%c[StudyGoal]', 'color:#2563eb;font-weight:bold', ...args);
const WARN = (...args) => console.warn('[StudyGoal]', ...args);
const ERR = (...args) => console.error('[StudyGoal]', ...args);

LOG('1. File study-goal.js bắt đầu thực thi.');

if (!document.querySelector('#sg-style')) {
  const style = document.createElement('style');
  style.id = 'sg-style';
  style.textContent =
    '.sg-box { background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:20px 16px; margin:8px 0; text-align:left; }' +
    '.sg-box h3 { margin:0 0 4px; font-size:1.15rem; color:#0f172a; text-align:center; }' +
    '.sg-sub { margin:0 0 18px; font-size:.9rem; color:#64748b; text-align:center; }' +
    '.sg-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; }' +
    '.sg-label { font-size:.95rem; font-weight:600; color:#334155; }' +
    '.sg-val { font-size:1rem; font-weight:700; color:#2563eb; }' +
    '.sg-row { display:flex; align-items:center; gap:12px; margin-bottom:18px; }' +
    '.sg-row input[type="range"] { all:unset; box-sizing:border-box; flex:1; min-width:0; width:100%;' +
    '  height:28px; padding:0; margin:0; background:transparent; cursor:pointer; -webkit-tap-highlight-color:transparent; }' +
    '.sg-row input[type="range"]::-webkit-slider-runnable-track { width:100%; height:8px; border-radius:999px;' +
    '  background:linear-gradient(90deg, #2563eb var(--sg-pct, 100%), #e2e8f0 var(--sg-pct, 100%)); }' +
    '.sg-row input[type="range"]::-webkit-slider-thumb { -webkit-appearance:none; width:22px; height:22px; border-radius:50%;' +
    '  background:#2563eb; border:3px solid #fff; box-shadow:0 1px 4px rgba(0,0,0,.3); margin-top:-7px; }' +
    '.sg-row input[type="range"]::-moz-range-track { width:100%; height:8px; border-radius:999px; background:#e2e8f0; }' +
    '.sg-row input[type="range"]::-moz-range-progress { height:8px; border-radius:999px; background:#2563eb; }' +
    '.sg-row input[type="range"]::-moz-range-thumb { width:22px; height:22px; border-radius:50%;' +
    '  background:#2563eb; border:3px solid #fff; box-shadow:0 1px 4px rgba(0,0,0,.3); }' +
    '.sg-box button, .sg-box button:hover, .sg-box button:active {' +
    '  transition:none !important; transform:none !important; filter:none !important; opacity:1 !important; box-shadow:none !important; }' +
    '.sg-box button.sg-full, .sg-box button.sg-full:hover, .sg-box button.sg-full:active {' +
    '  width:auto; min-height:36px; margin:0; padding:0 14px; font-size:.88rem; font-weight:600;' +
    '  border-radius:10px; background:#f1f5f9 !important; color:#334155 !important; border:1px solid #cbd5e1 !important;' +
    '  cursor:pointer; white-space:nowrap; }' +
    '.sg-box button.sg-full.active, .sg-box button.sg-full.active:hover, .sg-box button.sg-full.active:active {' +
    '  background:#2563eb !important; color:#fff !important; border-color:#2563eb !important; }' +
    '.sg-dirs { display:flex; gap:8px; margin-bottom:16px; }' +
    '.sg-dirs button, .sg-dirs button:hover, .sg-dirs button:active {' +
    '  flex:1; min-height:42px; margin:0; padding:8px; font-size:.92rem; font-weight:600;' +
    '  border-radius:10px; background:#f8fafc !important; color:#475569 !important; border:1px solid #cbd5e1 !important; cursor:pointer; }' +
    '.sg-dirs button.active, .sg-dirs button.active:hover, .sg-dirs button.active:active {' +
    '  background:#eff6ff !important; color:#2563eb !important; border-color:#2563eb !important; }' +
    '.sg-box button.sg-start, .sg-box button.sg-start:hover, .sg-box button.sg-start:active {' +
    '  display:block; width:100%; min-height:46px; margin:0; font-size:1rem; font-weight:600; border-radius:12px;' +
    '  background:#2563eb !important; color:#fff !important; border:1px solid #2563eb !important; cursor:pointer; }';
  document.head.append(style);
  LOG('2. Đã chèn CSS #sg-style vào <head>.');
}

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter(Boolean));
  return node;
}

function render(box, items, opts = {}) {
  LOG('render() được gọi với:', { box, itemsCount: items?.length, opts });

  if (!box || !(box instanceof Element)) {
    ERR('Tham số "box" không hợp lệ hoặc không tìm thấy trong DOM:', box);
    return;
  }
  if (!Array.isArray(items)) {
    ERR('Tham số "items" không phải mảng:', items);
    return;
  }
  if (items.length === 0) {
    WARN('Mảng "items" đang rỗng (0 phần tử).');
  }

  const total = items.length;
  const unit = opts.itemName || 'câu';
  const key = opts.storageKey || 'sg_limit_default';
  let savedLimit = 0;
  try {
    savedLimit = Number(localStorage.getItem(key)) || 0;
  } catch (e) {
    WARN('Không đọc được localStorage:', e);
  }

  let selected = savedLimit > 0 && savedLimit < total ? savedLimit : total;
  let dirIndex = opts.initialDir || 0;

  LOG('Trạng thái khởi tạo:', { key, total, savedLimit, selected, dirIndex });

  const valText = el('span', { className: 'sg-val' });
  const slider = el('input', { type: 'range', ariaLabel: 'Chọn số lượng trong lộ trình học' });
  slider.min = '1';
  slider.max = String(Math.max(1, total));
  slider.step = '1';

  const fullBtn = el('button', {
    type: 'button',
    className: 'sg-full',
    textContent: 'Full',
    onclick: () => {
      selected = total;
      LOG('Bấm nút Full -> selected =', selected);
      syncUI();
    }
  });

  function syncUI() {
    const isFull = selected >= total;
    const pct = total > 1 ? ((selected - 1) / (total - 1)) * 100 : 100;
    slider.value = String(selected);
    slider.style.setProperty('--sg-pct', pct + '%');
    valText.textContent = isFull ? ('Full (' + total + ' ' + unit + ')') : (selected + ' / ' + total + ' ' + unit);
    fullBtn.classList.toggle('active', isFull);
  }

  slider.oninput = () => {
    selected = Number(slider.value);
    LOG('Kéo thanh trượt -> selected =', selected);
    syncUI();
  };

  let dirRow = null;
  if (Array.isArray(opts.directions) && opts.directions.length) {
    const dirBtns = opts.directions.map((label, idx) => el('button', {
      type: 'button',
      textContent: label,
      onclick: () => {
        dirIndex = idx;
        LOG('Chọn chiều học -> dirIndex =', dirIndex, `(${label})`);
        syncDirs();
      }
    }));
    const syncDirs = () => dirBtns.forEach((b, idx) => b.classList.toggle('active', idx === dirIndex));
    syncDirs();
    dirRow = el('div', { className: 'sg-dirs' }, ...dirBtns);
  }

  syncUI();

  box.replaceChildren(el('div', { className: 'sg-box' },
    el('h3', { textContent: opts.title || '🎯 Lộ trình học' }),
    el('p', { className: 'sg-sub', textContent: opts.subtitle || ('Chọn số lượng ' + unit + ' muốn luyện tập trong lượt này') }),
    el('div', { className: 'sg-head' },
      el('span', { className: 'sg-label', textContent: 'Mục tiêu:' }),
      valText),
    el('div', { className: 'sg-row' }, slider, fullBtn),
    dirRow,
    el('button', {
      type: 'button',
      className: 'sg-start',
      textContent: opts.startLabel || 'Bắt đầu học',
      onclick: () => {
        const nextLimit = selected >= total ? 0 : selected;
        LOG('Bấm Bắt đầu học -> gửi callback onStart:', { count: selected, dirIndex, nextLimit });
        try { localStorage.setItem(key, String(nextLimit)); } catch (e) { WARN('Lỗi lưu localStorage:', e); }
        if (typeof opts.onStart === 'function') {
          opts.onStart({ count: selected, dirIndex });
        } else {
          WARN('opts.onStart chưa được truyền hoặc không phải function!');
        }
      }
    })));

  LOG('Đã vẽ xong giao diện .sg-box vào container:', box.id || box);
}

window.StudyGoal = { render };
LOG('3. Đã gắn thành công window.StudyGoal.');
})();
