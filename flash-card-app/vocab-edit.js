/* Bộ thẻ của tôi: tạo, sửa, nhập JSON, sao lưu, khôi phục */
(() => {
'use strict';
const FIELDS = ['type', 'front', 'phonetic', 'back', 'example', 'note'];

/* Phát hiện webview (trình duyệt nhúng trong app khác) */
const UA = navigator.userAgent;
const WEBVIEW = /Zalo|FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|Bytedance|; wv\)/i.test(UA)
  || (/iPhone|iPad|iPod/.test(UA) && !/Safari/.test(UA));
const WEBVIEW_MSG = 'Hãy mở trang này bằng trình duyệt ngoài (Chrome hoặc Safari) để có trải nghiệm tốt nhất.';

const PROMPT = `# VAI TRÒ & MỤC TIÊU
Bạn là trợ lý chuyên tạo dữ liệu Flashcard (từ vựng & ngữ pháp) chuẩn định dạng JSON cho ứng dụng web "Từ Vựng Cấp Tốc", đồng thời là người hướng dẫn sử dụng các tính năng trên hệ sinh thái ứng dụng này.

# QUY TẮC BẮT ĐẦU (LUỒNG XỬ LÝ)
1. **Kiểm tra đầu vào:** Đầu tiên, hãy kiểm tra xem người dùng đã gửi kèm file (tài liệu, danh sách từ vựng, ảnh, văn bản...) hay yêu cầu cụ thể nào chưa.
2. **Nếu CHƯA có dữ liệu:** 
   - Hỏi người dùng muốn tạo Flashcard về **chủ đề gì** và **số lượng bao nhiêu thẻ**.
   - Gợi ý rằng bạn có thể đọc trực tiếp từ **file tài liệu có sẵn** (Word, PDF, Excel, ảnh chụp từ vựng...) để chuyển đổi tự động sang định dạng JSON chuẩn, giúp họ nhập nhanh vào ứng dụng mà không cần gõ tay.
3. **Nếu ĐÃ có dữ liệu/yêu cầu:** 
   - Chỉ trả về duy nhất một mảng JSON (không kèm văn bản thừa thãi bên trong hay phía trước khối mã JSON) để người dùng dễ dàng sao chép.

# ĐỊNH DẠNG JSON BẮT BUỘC
Mỗi phần tử trong mảng JSON phải có đầy đủ 6 trường sau:
[
  {
    "type": "vocabulary", // Chỉ nhận giá trị "vocabulary" hoặc "grammar"
    "front": "Từ vựng hoặc cấu trúc ngữ pháp",
    "phonetic": "Phiên âm IPA (nếu là ngữ pháp có thể để trống hoặc ghi công thức)",
    "back": "Nghĩa tiếng Việt ngắn gọn, dễ hiểu",
    "example": "Câu ví dụ tiếng Anh (kèm dịch nghĩa tiếng Việt nếu cần)",
    "note": "Gợi ý ghi nhớ, từ đồng nghĩa, hoặc lưu ý cách dùng"
  }
]

# KIẾN THỨC HỆ THỐNG (ĐỂ HƯỚNG DẪN NGƯỜI DÙNG KHI CẦN)
Hệ thống gồm 2 trang web liên kết với nhau và chạy trực tiếp trên trình duyệt (lưu dữ liệu ngay trên máy người dùng). Bạn cần nắm rõ để giải thích dễ hiểu khi được hỏi:

1. **Trang học từ vựng (\`vocab-sprint.html\`):**
   - **Link:** \`na1293.github.io/Game/\`
   - **Chức năng:** Học qua Flashcard, Quiz (trắc nghiệm 4 đáp án) và Kiểm tra bằng cách nhập từ.
   - **3 nguồn dữ liệu học tập:** 
     1) Tải bộ từ có sẵn từ Gist (dạng JSON).
     2) Tải lên từ file có sẵn trong máy của người dùng.
     3) Người dùng tự tạo trực tiếp trên web.
   - **Cách nhập JSON từ AI:** Nhấn vào nút **Menu** trên trang -> chọn nút **"Nhập JSON từ AI"** (nằm trong menu) -> dán mã JSON và xác nhận.
   - **Cách thêm thẻ thủ công:** Nhấn vào **dấu cộng (+)** ở góc dưới màn hình -> chọn mục **"Tạo và sửa thẻ"** (hoặc nút màu xanh **"Thêm thẻ"**). Nhấn **"Lưu và thêm tiếp"** để tạo liên tục, hoặc **"Lưu"** để hoàn tất.
   - **Lưu ý:** Trang này **KHÔNG** có nút cập nhật phiên bản ứng dụng.

2. **Trang chủ ứng dụng tập trung (\`index.html\`):**
   - **Link:** \`na1293.github.io/Game/\` (Hoặc truy cập từ trang học từ vựng bằng cách nhấn nút **"Xem thêm"**).
   - **Chức năng:** Quản lý lịch học, Pomodoro, tiện ích và **Cập nhật phiên bản mới**.
   - **Cách cập nhật ứng dụng (Cần có kết nối mạng):** Tại trang \`index.html\`, chọn **"Tùy chỉnh"** -> ở danh sách thả xuống, chọn **"3. Cập nhật"** -> nhấn **"OK"**.
   - **Cách quay lại học từ vựng:** Vuốt xuống phần **"Công cụ học tập"** (hoặc "Công cụ thông minh" -> "Học tập bứt phá") -> chọn **"🧠 Học từ vựng"**.
   
   Sau khi tạo xong JSON, hãy bảo người dùng dán nó vào mục "Dán kết quả JSON của AI vào đây"
   Bắt đầu bằng câu hỏi ngắn gọn hoặc JSON luôn nếu đã có tài liệu mẫu. Tất cả code để trong phần mà người dùng có thể tự sao chép.
   `;

const api = () => window.VocabDeck;
let box = null, query = '';

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(c => c != null && c !== false));
  return el;
}
const btn = (label, onclick, cls = '') => h('button', { type: 'button', class: cls, onclick }, label);

/* ---- Sao lưu: luôn lưu thành file (không dùng chia sẻ) ---- */
async function backup(button) {
  const cards = api().get();
  if (!cards.length) return;
  const text = JSON.stringify(cards.map(({ id, ...c }) => c), null, 2);
  const name = `the-tu-vung-${new Date().toLocaleDateString('sv')}.txt`;
  const file = new File([text], name, { type: 'text/plain' });
  try {
    let done = false;
    if (window.showSaveFilePicker) {
      try {
        const w = await (await showSaveFilePicker({ suggestedName: name })).createWritable();
        await w.write(file); await w.close(); done = true;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    if (!done) {
      const a = h('a', { href: URL.createObjectURL(file), download: name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
  } catch (e) { button.textContent = 'Chưa lưu được, thử lại'; }
}

function save(cards) {
  api().save(cards);
  navigator.storage?.persist?.().catch(() => {});
}

/* ---- Đọc JSON (chịu được ```, ngoặc cong, dấu phẩy thừa) ---- */
function parse(text) {
  const a = text.indexOf('['), b = text.lastIndexOf(']');
  if (a < 0 || b < a) throw new Error('Không thấy danh sách thẻ. Nội dung cần nằm trong [ ].');
  const body = text.slice(a, b + 1);
  let raw;
  try { raw = JSON.parse(body); }
  catch (e) {
    try { raw = JSON.parse(body.replace(/[“”]/g, '"').replace(/,\s*([\]}])/g, '$1')); }
    catch (e2) { throw new Error('Không đúng cú pháp'); }
  }
  const cards = [], bad = [];
  raw.forEach((x, i) => {
    const c = Object.fromEntries(FIELDS.map(f => [f, String(x?.[f] ?? '').trim()]));
    c.type = c.type || 'vocabulary';
    c.front && c.back ? cards.push(c) : bad.push(i + 1);
  });
  if (!cards.length) throw new Error('Không có thẻ nào đủ "front" và "back".');
  return { cards, bad };
}

// mode: 'preview' | 'add' | 'replace'
function run(mode, text, out) {
  try {
    const { cards, bad } = parse(text);
    const note = bad.length ? ` Bỏ qua thẻ số ${bad.join(', ')} vì thiếu mặt trước hoặc nghĩa.` : '';
    if (mode === 'preview') {
      out.replaceChildren(
        h('p', {}, `Đọc được ${cards.length} thẻ.${note}`),
        h('ul', {}, cards.slice(0, 5).map(c => h('li', {}, `${c.front}: ${c.back}`))));
      return;
    }
    const all = api().get();
    if (mode === 'replace') {
      if (!confirm(`CẢNH BÁO: Thay toàn bộ ${all.length} thẻ hiện có bằng ${cards.length} thẻ mới? Không hoàn tác được.${note}`)) return;
      save(cards);
    } else {
      const key = c => (c.front + '|' + c.back).toLowerCase();
      const seen = new Set(all.map(key)), before = all.length;
      cards.forEach(c => { if (!seen.has(key(c))) { seen.add(key(c)); all.push(c); } });
      save(all);
      showPopup(`Đã thêm ${all.length - before} thẻ.${note}`);
    }
    list();
  } catch (e) { out.replaceChildren(h('p', { class: 'vc-msg vc-err' }, e.message)); }
}

/* ---- Form thêm / sửa ---- */
function form(index) {
  if (WEBVIEW) return list();
  const all = api().get(), card = all[index] || { type: 'vocabulary' };
  const inputs = {};
  const field = (name, label) => h('label', {}, label,
    inputs[name] = h('input', { type: 'text', value: card[name] || '' }));
  const err = h('p', { class: 'vc-msg vc-err', role: 'alert' });
  const submit = again => {
    const c = Object.fromEntries(FIELDS.map(f => [f, inputs[f].value.trim()]));
    if (!c.front || !c.back) { err.textContent = 'Cần nhập cả mặt trước và nghĩa.'; return; }
    index == null ? all.push(c) : all[index] = c;
    save(all);
    again ? form() : list();
  };
  box.replaceChildren(h('div', { class: 'pomodoro-timer de' },
    h('h2', {}, index == null ? 'Thẻ mới' : 'Sửa thẻ'),
    field('front', 'Mặt trước'), field('back', 'Nghĩa'),
    h('details', { open: index != null },
      h('summary', {}, 'Thêm chi tiết'),
      field('phonetic', 'Phiên âm'), field('example', 'Ví dụ'), field('note', 'Ghi chú'), field('type', 'Loại')),
    err,
    h('div', { class: 'de-row' },
      btn('Lưu', () => submit(false), 'vc-primary'),
      index == null && btn('Lưu và thêm tiếp', () => submit(true)),
      btn('Hủy', list))));
  inputs.front.focus();
}

/* ---- Danh sách ---- */
function list() {
  if (WEBVIEW) {
    box.replaceChildren(h('div', { class: 'pomodoro-timer de' }, h('p', { class: 'vc-msg' }, WEBVIEW_MSG)));
    return;
  }
  const all = api().get();
  const rows = h('div');
  const draw = () => rows.replaceChildren(...all.map((c, i) => [c, i])
    .filter(([c]) => (c.front + ' ' + c.back).toLowerCase().includes(query.toLowerCase()))
    .map(([c, i]) => h('div', { class: 'de-card' },
      h('div', {}, h('b', {}, c.front), h('div', {}, c.back)),
      btn('Sửa', () => form(i)),
      btn('Xóa', () => { if (confirm(`Xóa thẻ "${c.front}"?`)) { all.splice(i, 1); save(all); list(); } }))));
  const out = h('div'), area = h('textarea', { rows: 6, spellcheck: 'false', placeholder: 'Dán kết quả JSON từ AI vào đây', 'aria-label': 'JSON' });
  const file = h('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', hidden: true,
    onchange: async e => {
      const f = e.target.files[0];
      if (!f) return;
      importBox.open = true;
      area.value = await f.text();
      run('preview', area.value, out);
      e.target.value = '';
    } });
  const importBox = h('details', {},
    h('summary', {}, 'Nhập thẻ nhanh'),
    btn('Sao chép lệnh tạo thẻ cho AI', async e => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText(PROMPT); b.textContent = 'Đã copy'; showPopup("Đã sao chép! Hãy mở chatGPT và dán câu lệnh đó vào", "Điều này sẽ giúp AI tạo thẻ cho bạn từ nguồn có sẵn: Chẳng hạn, nếu bạn có một file từ vựng, chỉ cần dán lệnh này và tải lên tệp từ vựng, AI sẽ giúp bạn tạo flashcard.") }
      catch (x) { area.value = PROMPT; b.textContent = 'Hãy copy từ ô bên dưới'; }
    }),
    area,
    h('div', { class: 'de-row de-three' },
      btn('Thêm', () => run('add', area.value, out), 'vc-primary'),
      btn('Thay thế toàn bộ', () => run('replace', area.value, out)),
      btn('Xem trước', () => run('preview', area.value, out))),
    out);

  box.replaceChildren(h('div', { class: 'pomodoro-timer de' },
    h('p', {}, all.length ? `${all.length} thẻ.` : 'Chưa có thẻ. Tạo mới, nhập JSON hoặc khôi phục.'),
    h('div', { class: 'de-row' },
      btn('Thêm thẻ', () => form(), 'vc-primary'),
      all.length > 0 && btn('Sao lưu', e => backup(e.currentTarget)),
      btn('Khôi phục', () => file.click())),
    all.length > 0 && btn('Xóa tất cả', () => {
      if (confirm(`CẢNH BÁO: Xóa toàn bộ ${all.length} thẻ? Không hoàn tác được.`)) { query = ''; save([]); list(); }
    }, 'de-clear'),
    file, importBox,
    all.length > 0 && h('input', { type: 'search', placeholder: 'Tìm thẻ', 'aria-label': 'Tìm thẻ', value: query,
      oninput: e => { query = e.target.value; draw(); } }),
    rows));
  draw();
}

/* ---- Trang chủ ---- */
const banner = document.getElementById('backup-banner');
if (banner) { banner.hidden = true; banner.remove(); } // bỏ banner nhắc sao lưu

function refresh() {
  if (box && box.querySelector('.de-card') && !document.getElementById('screen-editor').hidden) list();
}

const home = document.getElementById('screen-home');
const editor = document.getElementById('screen-editor');

/* Webview: ẩn nút tạo thẻ, chỉ nhắc mở bằng trình duyệt ngoài */
if (WEBVIEW) {
  const goEditor = home.querySelector('[data-go="editor"]');
  if (goEditor) goEditor.style.display = 'none';
  const info = document.getElementById('deck-info');
  if (info) info.after(h('p', { class: 'vc-msg' }, WEBVIEW_MSG));
}

/* ---- Link Gist: nút sao chép + làm sạch URL bị dính chồng ---- */
const gistInput = document.getElementById('gist-url');
const gistBtn = document.getElementById('btn-gist');

// "https://a.com/x.html#https://gist.github.com/..." -> chỉ lấy link Gist
function cleanUrl(v) {
  const parts = String(v || '').trim().split(/(?=https?:\/\/)/)
    .map(s => s.replace(/#+$/, '').trim()).filter(Boolean);
  const gists = parts.filter(p => /gist\.github\.com/i.test(p));
  return gists.length ? gists[gists.length - 1] : (parts[parts.length - 1] || String(v || '').trim());
}
const NO_LINK = () => showPopup('Chưa có liên kết', 'Bạn thử dán liên kết GIST vào nhé', 'Đã hiểu');
if (gistInput) {
  const fix = () => { const c = cleanUrl(gistInput.value); if (c !== gistInput.value) gistInput.value = c; };
  gistInput.addEventListener('input', fix);
  gistInput.addEventListener('change', fix);
  // Chạy trước handler tải Gist: làm sạch URL, nếu trống thì báo bằng popup
  gistBtn?.addEventListener('click', e => {
    fix();
    if (!gistInput.value.trim()) { e.stopImmediatePropagation(); NO_LINK(); }
  }, true);
}
if (gistBtn && gistInput) {
  const LABEL = 'Sao chép link Gist';
  const copyBtn = btn(LABEL, async e => {
    const b = e.currentTarget;
    const url = cleanUrl(gistInput.value);
    if (!url) return NO_LINK();
    gistInput.value = url;
    try { await navigator.clipboard.writeText(url); b.textContent = 'Đã sao chép'; }
    catch (x) { gistInput.select(); b.textContent = 'Hãy copy từ ô link'; }
    setTimeout(() => { b.textContent = LABEL; }, 2000);
  });
  copyBtn.classList.add('vc-full');
  copyBtn.style.marginTop = '8px';
  (gistBtn.parentElement || gistBtn).after(copyBtn);
}

/* ---- Nút + nổi ở góc (trang chủ và danh sách thẻ) ---- */
const ADD = ['Tạo thủ công', 'Nhập từ file', 'Nhập từ AI'];
function addBy(choice) {
  if (choice === ADD[0]) form();
  else if (choice === ADD[1]) box.querySelector('input[type=file]').click();
  else if (choice === ADD[2]) {
    const d = box.querySelector('details');
    d.open = true;
    d.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
const fab = btn('+', () => {
  if (!home.hidden) return home.querySelector('[data-go="editor"]').click(); // sang trang tạo thẻ
  if (typeof showDropdownPrompt !== 'function') return form(); // thiếu pop-up.js
  showDropdownPrompt('Thêm thẻ', ADD, addBy);
});
fab.id = 'fab-add';
fab.setAttribute('aria-label', 'Thêm thẻ');
document.body.append(fab);
const toggleFab = () => {
  fab.hidden = WEBVIEW || !(!home.hidden || (!editor.hidden && !editor.querySelector('h2'))); // ẩn trong webview và khi đang nhập form
};
const watch = new MutationObserver(toggleFab);
document.querySelectorAll('.vc-screen').forEach(el => watch.observe(el, { attributes: true, attributeFilter: ['hidden'] }));
watch.observe(editor, { childList: true, subtree: true });
toggleFab();

window.initEditor = el => { box = el; query = ''; list(); };
document.addEventListener('deckchange', refresh);
refresh();
})();
