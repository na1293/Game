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
.vc-list { width: 100%; border-collapse: collapse; text-align: left; line-height: 1.5; }
.vc-list th, .vc-list td { border: 1px solid #9ca3af; padding: 8px 10px; vertical-align: top;
  width: 50%; overflow-wrap: anywhere; }
`;
document.head.append(style);

// Vẽ bảng danh sách
window.initList = (box, cards) => {
  const rows = cards.map(c => el('tr', {}, el('td', { textContent: c.front }), el('td', { textContent: c.back })));
  box.replaceChildren(el('div', { className: 'pomodoro-timer' },
    el('table', { className: 'vc-list' },
      el('thead', {}, el('tr', {}, el('th', { textContent: 'Từ' }), el('th', { textContent: 'Nghĩa' }))),
      el('tbody', {}, ...rows))));
};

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
