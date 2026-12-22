# Hướng dẫn sử dụng `study-goal.js`

Component giao diện **Lộ trình học** độc lập, giúp người học tùy chỉnh số lượng câu/thẻ muốn luyện tập (qua thanh trượt hoặc nút **Full**) và chọn chiều học trước khi bắt đầu bài tập.

* **Độc lập hoàn toàn**: Tự động nhúng CSS (`#sg-style`), không phụ thuộc thư viện ngoài.
* **Tự động ghi nhớ**: Lưu mức giới hạn người dùng đã chọn vào `localStorage` cho các lần học sau.

---

## 1. Cài đặt

Nhúng thẻ `<script>` của `study-goal.js` vào file HTML **trước** các file chế độ học cần sử dụng nó:

```html
<!-- Đặt trước các file như vocab-tiles.js, vocab-sprint.js... -->
<script src="study-goal.js"></script>
<script src="vocab-tiles.js"></script>
```

(Lưu ý: Trên dự án này sẽ là `<script src="flash-card-app/study-goal.js"></script>`)

---

## 2. Cú pháp cơ bản

Gọi hàm `window.StudyGoal.render(box, items, options)` tại màn hình khởi tạo của chế độ học:

```javascript
window.StudyGoal.render(box, items, {
  storageKey: 'my_limit',
  itemName: 'câu',
  directions: ['Anh → Việt', 'Việt → Anh'], // tùy chọn
  initialDir: 0,
  onStart: ({ count, dirIndex }) => {
    // Bắt đầu bài học với `count` phần tử và chiều `dirIndex`
  }
});
```

### Tham số đầu vào

| Tham số | Kiểu dữ liệu | Mô tả |
| :--- | :--- | :--- |
| **`box`** | `HTMLElement` | Thẻ container nơi giao diện lộ trình sẽ được vẽ vào (dùng `replaceChildren`). |
| **`items`** | `Array` | Mảng toàn bộ câu hỏi/thẻ hợp lệ hiện có (dùng `items.length` làm mốc tối đa). |
| **`options`** | `Object` | Đối tượng cấu hình hiển thị và hành vi (xem bảng chi tiết bên dưới). |

### Các thuộc tính của `options`

| Thuộc tính | Kiểu | Mặc định | Mô tả |
| :--- | :--- | :--- | :--- |
| **`storageKey`** | `string` | `'sg_limit_default'` | Tên khóa lưu trong `localStorage`. **Nên đặt tên riêng** cho từng chế độ (vd: `'vt_limit'`, `'quiz_limit'`) để không ghi đè nhau. |
| **`itemName`** | `string` | `'câu'` | Đơn vị hiển thị cạnh số lượng (vd: `'câu'`, `'thẻ'`, `'từ'`). |
| **`title`** | `string` | `'🎯 Lộ trình học'` | Tiêu đề chính của khung chọn. |
| **`subtitle`** | `string` | `'Chọn số lượng <itemName>...'` | Dòng mô tả phụ bên dưới tiêu đề. |
| **`directions`** | `string[]` | `undefined` | Danh sách nút chọn chiều học (vd: `['Anh → Việt', 'Việt → Anh']`). Nếu bỏ trống hoặc mảng rỗng, hàng nút này sẽ tự ẩn. |
| **`initialDir`** | `number` | `0` | Chỉ mục (`index`) của chiều học được chọn mặc định trong mảng `directions`. |
| **`startLabel`** | `string` | `'Bắt đầu học'` | Chữ hiển thị trên nút xác nhận bắt đầu. |
| **`onStart`** | `function` | `undefined` | Hàm callback chạy khi người dùng bấm nút bắt đầu. Nhận object `{ count, dirIndex }`. |

---

## 3. Dữ liệu trả về trong `onStart`

Khi người dùng bấm nút **Bắt đầu học**, callback `onStart` nhận được một object gồm 2 giá trị:

1. **`count`** (`number`): Số lượng câu/thẻ người dùng đã chốt (từ `1` đến `items.length`).
2. **`dirIndex`** (`number`): Vị trí nút chiều học đang được chọn (`0`, `1`... tương ứng với mảng `directions`).

> **Cơ chế lưu `localStorage`**:
> * Nếu người dùng chọn nhỏ hơn tổng số (`count < items.length`), `StudyGoal` lưu con số đó vào `storageKey`.
> * Nếu người dùng chọn **Full** (`count >= items.length`), `StudyGoal` lưu giá trị `0` (nghĩa là lần sau mở lên sẽ tự động chọn Full theo kích thước bộ từ mới).

---

## 4. Ví dụ tích hợp thực tế

### Ví dụ 1: Chế độ có chọn chiều học (như Ghép từ / Quiz)

```javascript
function initQuizWithGoal(box, cards) {
  // Kiểm tra fallback: nếu chưa nạp study-goal.js thì chạy luôn toàn bộ
  if (!window.StudyGoal) {
    startQuiz(cards, false);
    return;
  }

  window.StudyGoal.render(box, cards, {
    storageKey: 'quiz_limit',
    itemName: 'câu',
    directions: ['Anh → Việt', 'Việt → Anh'],
    initialDir: quizReverse ? 1 : 0,
    onStart: ({ count, dirIndex }) => {
      quizReverse = (dirIndex === 1);
      const selectedCards = shuffle(cards).slice(0, count);
      startQuiz(selectedCards, quizReverse);
    }
  });
}
```

### Ví dụ 2: Chế độ chỉ chọn số lượng (như Flashcard / Tự luận)

Không truyền `directions`, giao diện sẽ tự ẩn thanh chọn chiều học:

```javascript
function initTypingWithGoal(box, cards) {
  if (!window.StudyGoal) {
    startTyping(cards);
    return;
  }

  window.StudyGoal.render(box, cards, {
    storageKey: 'typing_limit',
    itemName: 'từ',
    title: '✍️ Lộ trình tự luận',
    startLabel: 'Vào luyện gõ',
    onStart: ({ count }) => {
      const selectedCards = shuffle(cards).slice(0, count);
      startTyping(selectedCards);
    }
  });
}
```

---

## 5. Lưu ý quan trọng

* **Không gọi ở cấp toàn cục (top-level)**: Chỉ gọi `window.StudyGoal.render(...)` bên trong hàm khởi tạo màn hình (như `initQuiz`, `initTiles`), nơi biến `box` và danh sách `items` đã sẵn sàng.
* **Kiểm tra mảng rỗng trước khi gọi**: Nếu `items.length === 0`, thanh trượt sẽ hiển thị `1 / 0 câu`. Hãy kiểm tra `if (!items.length)` và báo lỗi thân thiện trước khi gọi `StudyGoal.render`.
