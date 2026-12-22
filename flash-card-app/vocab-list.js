/* =====================================================================
 * vocab-list.js
 *
 * # CHẾ ĐỘ "HỌC QUA DANH SÁCH": hiện bảng Từ | Nghĩa
 * # File độc lập: không dùng hàm hay biến nội bộ của vocab-sprint.js
 *
 * Cách dùng: nạp file này SAU vocab-sprint.js
 *   <script src="vocab-sprint.js"></script>
 *   <script src="vocab-list.js"></script>
 *
 * Chế độ che một nửa: chọn Hiện tất cả / Ẩn từ / Ẩn nghĩa,
 * bấm vào hàng để hiện, bấm lại để che. Mở được nhiều hàng cùng lúc.
 * Thanh chọn dính ở đầu màn hình khi cuộn.
 *
 * Liên kết với vocab-sprint.js:
 *   - File này đăng ký window.initList(box, cards)
 *   - vocab-sprint.js gọi hàm đó và truyền vào các thẻ theo bộ lọc loại
 *   - Tự tạo màn hình danh sách và nút "Danh sách" trong khung
 *     "Bạn muốn học kiểu nào?" (.modes), không cần sửa HTML
 * ===================================================================== */
(() => {
'use strict';

// Tạo phần tử, chữ luôn đi qua textContent nên an toàn
function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

const style = el('style');
style.textContent = `
/* Kiểu iOS. Tiền tố #list-box để CSS chung của trang không ghi đè */
#list-box { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif; }
#list-box .vcl-seg button { all: unset; box-sizing: border-box; flex: 1; min-width: 0;
  display: flex; align-items: center; justify-content: center; text-align: center; white-space: nowrap;
  cursor: pointer; -webkit-tap-highlight-color: transparent; }
#list-box .vcl-seg { display: flex; padding: 2px; border-radius: 9px; background: #d8d8de; }
#list-box .vcl-seg button { min-height: 40px; border-radius: 7px; font-size: 14px; font-weight: 500; color: #000; }
#list-box .vcl-seg button[aria-pressed="true"] { background: #0058d0; color: #fff; font-weight: 600; }
#list-box .vcl-hint { margin: 8px 0 0; font-size: 13px; color: #3c3c43; text-align: center; }
#list-box .vcl-list { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; margin-top: 12px;
  background: #fff; color: #000; border-radius: 12px; overflow: hidden; text-align: left; font-size: 16px; line-height: 1.4; }
#list-box .vcl-list th, #list-box .vcl-list td { border: 0; border-bottom: 1px solid #c6c6c8;
  background: #fff; color: #000; padding: 11px 10px; vertical-align: middle; overflow-wrap: anywhere; }
#list-box .vcl-list th { font-size: 13px; font-weight: 600; color: #3c3c43; }
#list-box .vcl-list td:first-child { font-weight: 600; }
#list-box .vcl-list tbody tr:last-child td { border-bottom: 0; }
#list-box .vcl-list tr.vcl-hideable { cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent; }
#list-box button:focus-visible, #list-box tr.vcl-hideable:focus-visible { outline: 3px solid #007aff; outline-offset: -3px; }
#list-box .vcl-hint[hidden] { display: none; }
/* Tắt hiệu ứng chuyển */
#list-box .vcl-seg, #list-box .vcl-seg button, #list-box .vcl-list tr, #list-box .vcl-list td,
#list-box .vcl-list span { transition: none !important; animation: none !important; }
#list-box .pomodoro-timer { overflow: visible !important; } /* để thanh dính hoạt động */
/* Thanh sắp xếp cắm rễ ở đầu danh sách, trôi đi khi cuộn */
#list-box .vcl-order { margin-bottom: 8px; padding: 4px; border-radius: 13px; background: #fff;
  box-shadow: 0 2px 8px rgba(0,0,0,.08); }
#list-box .vcl-order .vcl-seg button { min-height: 36px; font-size: 13.5px; }
/* Thanh che/mở dính trên cùng màn hình khi cuộn */
#list-box .vcl-bar { display: block; height: auto; min-height: 52px; overflow: visible; flex-shrink: 0;
  position: -webkit-sticky; position: sticky; top: calc(6px + env(safe-area-inset-top, 0px));
  z-index: 50; padding: 4px; border-radius: 13px; background: #fff; box-shadow: 0 4px 14px rgba(0,0,0,.18); }
/* Bỏ hover: chạm hay rê chuột đều không đổi giao diện */
#list-box .vcl-seg button, #list-box .vcl-seg button:hover, #list-box .vcl-seg button:active {
  background: transparent !important; color: #000 !important; box-shadow: none !important;
  transform: none !important; filter: none !important; opacity: 1 !important; }
#list-box .vcl-seg button[aria-pressed="true"], #list-box .vcl-seg button[aria-pressed="true"]:hover,
#list-box .vcl-seg button[aria-pressed="true"]:active { background: #0058d0 !important; color: #fff !important; }
#list-box .vcl-list tr, #list-box .vcl-list tr:hover, #list-box .vcl-list td, #list-box .vcl-list tr:hover td {
  background: #fff !important; transform: none !important; box-shadow: none !important; filter: none !important; }
/* Ô che: tấm thẻ phủ lên chữ, có nút "Chạm để mở" */
#list-box .vcl-list td span { position: relative; display: flex; align-items: center; min-height: var(--vcl-card, 56px); border-radius: 6px; }
#list-box .vcl-list td.vcl-covered span { color: transparent; background: none; }
#list-box .vcl-list td.vcl-covered span::after { content: 'Chạm để mở'; position: absolute; inset: auto 0; top: 50%;
  height: var(--vcl-card, 56px); transform: translateY(-50%);
  display: flex; align-items: center; justify-content: center; box-sizing: border-box; border-radius: 12px;
  border: 1px solid #b9c8f5; background: linear-gradient(180deg, #f5f7ff, #e3e9fd);
  box-shadow: 0 2px 0 #b9c8f5; color: #0047ab; font-size: 14px; font-weight: 600; white-space: nowrap; }
`;
document.head.append(style);

// Lựa chọn của user, giữ nguyên khi đổi bộ lọc hoặc mở lại danh sách
let hideSide = null; // null = không che, 'front' = che Từ, 'back' = che Nghĩa
let isShuffled = false; // false = thứ tự mặc định, true = đảo vị trí

// Vẽ bảng danh sách
window.initList = (box, cards) => {
  const open = new Set(); // các hàng đang được hiện

  const button = (text, onclick) => el('button', { type: 'button', textContent: text, onclick });
  // Bấm lại "Ẩn từ" / "Ẩn nghĩa" sẽ ẩn lại tất cả các hàng đã mở
  const modeButtons = [[null, 'Hiện tất cả'], ['front', 'Ẩn từ'], ['back', 'Ẩn nghĩa']]
    .map(([side, text]) => ({ side, node: button(text, () => { hideSide = side; open.clear(); render(); }) }));
  const hint = el('p', { className: 'vcl-hint', textContent: 'Chạm vào thẻ để mở, chạm lại để che. Bấm nút đang chọn để che tất cả.' });

  const baseRows = cards.map(c => {
    const cells = {
      front: el('td', {}, el('span', { textContent: c.front })),
      back: el('td', {}, el('span', { textContent: c.back }))
    };
    const tr = el('tr', {}, cells.front, cells.back);
    const flip = () => {
      if (!hideSide) return;
      if (!open.delete(tr)) open.add(tr);
      render();
    };
    tr.addEventListener('click', flip);
    tr.addEventListener('keydown', e => {
      if (!hideSide || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      e.stopPropagation();
      flip();
    });
    return { tr, cells };
  });

  const tbody = el('tbody');

  function applyOrder() {
    const ordered = [...baseRows];
    if (isShuffled) {
      for (let i = ordered.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
      }
    }
    tbody.replaceChildren(...ordered.map(r => r.tr));
  }

  // 2 nút tách riêng, cắm rễ ở đầu danh sách
  const orderButtons = [
    { shuffled: false, node: button('Mặc định', () => { isShuffled = false; applyOrder(); render(); }) },
    { shuffled: true, node: button('Đảo vị trí', () => { isShuffled = true; applyOrder(); render(); }) }
  ];

  function render() {
    for (const { side, node } of modeButtons) node.setAttribute('aria-pressed', side === hideSide);
    for (const { shuffled, node } of orderButtons) node.setAttribute('aria-pressed', shuffled === isShuffled);
    hint.hidden = !hideSide;
    for (const { tr, cells } of baseRows) {
      tr.classList.toggle('vcl-hideable', !!hideSide);
      if (hideSide) tr.tabIndex = 0; else tr.removeAttribute('tabindex');
      for (const side of ['front', 'back']) {
        cells[side].classList.toggle('vcl-covered', side === hideSide && !open.has(tr));
      }
    }
  }

  applyOrder();
  render();
  box.replaceChildren(el('div', { className: 'pomodoro-timer' },
    el('div', { className: 'vcl-order' }, el('div', { className: 'vcl-seg' }, ...orderButtons.map(o => o.node))),
    el('div', { className: 'vcl-bar' }, el('div', { className: 'vcl-seg' }, ...modeButtons.map(m => m.node))),
    hint,
    el('table', { className: 'vcl-list' },
      el('thead', {}, el('tr', {}, el('th', { textContent: 'Từ' }), el('th', { textContent: 'Nghĩa' }))),
      tbody)));
  fitCards(box.querySelector('.vcl-list'), baseRows);
};

// Cỡ thẻ = ô chữ cao nhất, tối thiểu CARD_MIN, tối đa CARD_MAX (px).
// ResizeObserver đo lại khi màn hình được mở hoặc xoay ngang/dọc.
const CARD_MIN = 56;
const CARD_MAX = 88;
function fitCards(table, rows) {
  if (!window.ResizeObserver) return;
  const range = document.createRange();
  new ResizeObserver(() => {
    if (!table.offsetWidth) return; // đang ẩn thì chưa đo được
    let tallest = CARD_MIN;
    for (const { cells } of rows) {
      for (const td of [cells.front, cells.back]) {
        range.selectNodeContents(td.firstChild); // đo riêng phần chữ
        tallest = Math.max(tallest, Math.ceil(range.getBoundingClientRect().height));
      }
    }
    const size = Math.min(tallest, CARD_MAX) + 'px';
    if (table.style.getPropertyValue('--vcl-card') !== size) table.style.setProperty('--vcl-card', size);
  }).observe(table);
}

const home = document.querySelector('#screen-home');
if (!home) return console.log('vocab-list.js: không tìm thấy #screen-home');

// Tạo màn hình danh sách
if (!document.querySelector('#screen-list')) {
  home.after(el('section', { id: 'screen-list', className: 'vc-screen', hidden: true },
    el('div', { id: 'list-box' })));
}

// Thêm nút vào chung khung với các kiểu học khác (data-go được vocab-sprint.js tự bắt)
const modes = home.querySelector('.modes');
if (!modes) return console.log('vocab-list.js: không tìm thấy khung .modes');
if (!modes.querySelector('[data-go="list"]')) {
const icon = el('span', { textContent: '📋' });
icon.setAttribute('aria-hidden', 'true');
const button = el('button', { className: 'mode' }, icon,
el('strong', { textContent: 'Danh sách' }),
el('small', { textContent: 'Học từ vựng' }));
button.dataset.go = 'list';
// Đứng trước nút cuối ("Thi thử")
modes.insertBefore(button, modes.lastElementChild);
}
})();