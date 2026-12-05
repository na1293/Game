// Đảm bảo các biến toàn cục được khởi tạo rõ ràng ngay trên đầu file
window.alarmAudio = window.alarmAudio || new Audio("Music/audley_fergine-warning-alarm.mp3");

let timerDisplay = document.getElementById("timer-display");
let startBtn = document.getElementById("start-btn");
let resetBtn = document.getElementById("reset-btn");
let breakBtn = document.getElementById("break-btn");
let say = document.getElementById("say");
let event_news = document.querySelector(".event_news");


let setting_link = document.getElementById("setting-link");

let timer;
let isRunning = false;
let isBreakMode = false; // false: Học (25p), true: Nghỉ (5p)

let sayst = typeof cau_noi_hay !== 'undefined' ? cau_noi_hay : ["Đang tải câu nói..."]; 
let endTime; 

let day_week = new Date().getDay();
let btnSleep = document.getElementById("btn-sleep");

if ('Notification' in window && Notification.permission !== 'granted') {
    Notification.requestPermission();
}

// =========================================== //
// 1. Lưu trữ dữ liệu vào một Object
const schedule = scheduleData;

function updateSchedule(day_week) {
    const newsElements = document.querySelectorAll(".event_news");
    const content = schedule[day_week] || "Không có lịch học";
    newsElements.forEach(el => {
        el.innerHTML = content;
    });
}

const today = new Date().getDay(); 
updateSchedule(today);

// =========================================== //

// Biến cờ chặn spam (Throttle)
let dang_cho = false; 
// Mảng lưu trữ các câu nói chưa được đọc
let mang_chua_doc = []; 

let current_index = null; // Lưu vị trí (ID) của câu hiện tại trong mảng sayst
let saved_quote_ids = JSON.parse(localStorage.getItem('saved_quotes')) || []; // Danh sách các ID đã lưu

function Bat_dau_cau_noi() {
    if (dang_cho) return; 
    
    const phan_tu_say = document.getElementById("say");
    if (phan_tu_say && sayst.length > 0) {
        
        if (mang_chua_doc.length === 0) {
            mang_chua_doc = [...sayst]; 
        }

        const vi_tri_random = Math.floor(Math.random() * mang_chua_doc.length);
        const cau_duoc_chon = mang_chua_doc[vi_tri_random];
        
        // Lấy vị trí gốc trong mảng sayst làm ID nhận diện
        current_index = sayst.indexOf(cau_duoc_chon); 

        mang_chua_doc.splice(vi_tri_random, 1);
        phan_tu_say.innerHTML = cau_duoc_chon;

        // Cập nhật lại chữ trên nút dựa vào trạng thái đã lưu hay chưa
        cap_nhat_trang_thai_nut();

        dang_cho = true;
        setTimeout(() => {
            dang_cho = false;
        }, 300);
    }
}

function luu_cau_noi() {
    if (current_index === null) return;

    const btn = document.getElementById("btn-save-quote");
    const vi_tri_da_luu = saved_quote_ids.indexOf(current_index);

    if (vi_tri_da_luu === -1) {
        // Chưa lưu -> Thêm vào danh sách và đổi nút thành "Bỏ Lưu"
        saved_quote_ids.push(current_index);
        if (btn) btn.innerText = "Bỏ Lưu";
    } else {
        // Đã lưu rồi -> Xóa khỏi danh sách và đổi nút về "Lưu câu nói"
        saved_quote_ids.splice(vi_tri_da_luu, 1);
        if (btn) btn.innerText = "Lưu câu nói";
    }

    // Lưu vào localStorage để lần sau load lại trang vẫn giữ nguyên
    localStorage.setItem('saved_quotes', JSON.stringify(saved_quote_ids));
}

function cap_nhat_trang_thai_nut() {
    const btn = document.getElementById("btn-save-quote");
    if (!btn) return;
    
    if (saved_quote_ids.includes(current_index)) {
        btn.innerText = "Bỏ Lưu";
    } else {
        btn.innerText = "Lưu câu nói";
    }
}

// Chạy lần đầu tiên khi tải trang
document.addEventListener("DOMContentLoaded", () => {
    // Nếu có câu đã lưu trước đó, ưu tiên hiển thị câu đã lưu gần nhất
    if (saved_quote_ids.length > 0 && document.getElementById("say")) {
        current_index = saved_quote_ids[saved_quote_ids.length - 1];
        if (sayst[current_index]) {
            document.getElementById("say").innerHTML = sayst[current_index];
            cap_nhat_trang_thai_nut();
            return;
        }
    }
    
    // Nếu không có gì được lưu, chạy bốc thăm bình thường
    if (document.getElementById("say") && sayst.length > 0) {
        Bat_dau_cau_noi();
    }
});

// === Hàm chứa cài đặt mở rộng === //

function quote_setting() {
    showDropdownPrompt("Chọn tùy chỉnh", ["1. Câu nói khác", "2. Tải lại", "3. Cập nhật"], function(setting_quote) {
        if (setting_quote[0] == "1") {
            Bat_dau_cau_noi();
        }
        else if (setting_quote[0] == "2") {
            window.location.reload()
        } else if (setting_quote[0] == "3") {
            reloadAndClearCache();
        }
    });
}

// Đếm ngược mốc thời gian lớn THPTQG 2027
const targetDate = new Date('2027-06-12T00:00:00');
const countdownEl = document.getElementById("countdown");
const timeCountEl = document.getElementById("time-count"); // Đã sửa đúng ID time-count

function updateCountdown() {
    const now = new Date();
    const timeDifference = targetDate - now;

    // 1. Khi đã đến ngày thi
    if (timeDifference <= 0) {
        clearInterval(interval);
        if (countdownEl) countdownEl.innerHTML = "Đã đến ngày trọng đại rồi! 🎉";
        if (timeCountEl) timeCountEl.innerHTML = "00 giờ 00 phút 00 giây";
        return;
    }

    // 2. Tính Năm - Tháng - Ngày chính xác theo lịch
    let years = targetDate.getFullYear() - now.getFullYear();
    let months = targetDate.getMonth() - now.getMonth();
    let days = targetDate.getDate() - now.getDate();

    // Điều chỉnh nếu giờ hiện tại đã qua mốc 00:00:00
    if (
        now.getHours() > targetDate.getHours() ||
        (now.getHours() === targetDate.getHours() && now.getMinutes() > targetDate.getMinutes()) ||
        (now.getHours() === targetDate.getHours() && now.getMinutes() === targetDate.getMinutes() && now.getSeconds() > targetDate.getSeconds())
    ) {
        days--;
    }

    // Mượn ngày của tháng trước nếu days < 0
    if (days < 0) {
        months--;
        const prevMonthDays = new Date(targetDate.getFullYear(), targetDate.getMonth(), 0).getDate();
        days += prevMonthDays;
    }

    // Mượn 12 tháng nếu months < 0
    if (months < 0) {
        years--;
        months += 12;
    }

    // 3. Tính Giờ - Phút - Giây còn lại trong ngày (định dạng 2 chữ số)
    const hours = String(Math.floor((timeDifference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))).padStart(2, '0');
    const minutes = String(Math.floor((timeDifference % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0');
    const seconds = String(Math.floor((timeDifference % (1000 * 60)) / 1000)).padStart(2, '0');

    // 4. Cập nhật giao diện
    let dateText = "";
    if (years > 0) dateText += `${years} năm `;
    if (months > 0 || years > 0) dateText += `${months} tháng `;
    dateText += `${days} ngày`;

    if (countdownEl) countdownEl.innerHTML = dateText;
    if (timeCountEl) timeCountEl.innerHTML = `${hours} giờ ${minutes} phút ${seconds} giây`;
}

// Chạy ngay lập tức khi tải trang
updateCountdown();
const interval = setInterval(updateCountdown, 1000);


// === 🛏️ CẬP NHẬT TIMESAY ===
function timesay() {
    let now = new Date();
    let hh = now.getHours();
    let mm = now.getMinutes();
    let displayHH = hh < 10 ? '0' + hh : hh;
    let displayMM = mm < 10 ? '0' + mm : mm;

    if(document.getElementById("say-now")) document.getElementById("say-now").innerHTML = "Giờ hệ thống: " + displayHH + ":" + displayMM;
    if(document.getElementById("now-set")) document.getElementById("now-set").innerHTML = displayHH + ":" + displayMM;

    let sayTimeEl = document.getElementById("say-time");
    let talkEl = document.getElementById("talk");

    if (!sayTimeEl || !talkEl) return;

    if (hh >= 23 || (hh >= 0 && hh <= 4)) { 
        sayTimeEl.innerHTML = "🚨 ĐÃ ĐẾN GIỜ ĐI NGỦ! 🛌";
        talkEl.innerHTML = "Hiện tại đang rất muộn, vui lòng tắt máy đi ngủ! Học/ chơi thêm có thể suy giảm năng suất.";
    } else if (hh >= 5 && hh <= 6) {
        sayTimeEl.innerHTML = "Chào ngày mới sớm 🌅";
        talkEl.innerHTML = "Dậy sớm thế bạn? Hãy ăn sáng đủ chất nhé. Có thể thêm nước ép cam sau khi ăn sáng!";
    } else if (hh >= 7 && hh <= 9) {
        sayTimeEl.innerHTML = "Chào buổi sáng tốt lành ☀️";
        talkEl.innerHTML = "Tranh thủ giải quyết các bài tập khó nhằn lúc não tỉnh táo nhất nhé!";
    } else if (hh >= 10 && hh <= 12) {
        sayTimeEl.innerHTML = "Chào buổi trưa 🌤️";
        talkEl.innerHTML = "Nạp năng lượng ăn trưa rồi nghỉ ngơi xíu lấy sức chiều đi học lúc 12:20 nha.";
    } else if (hh >= 13 && hh <= 15) {
        sayTimeEl.innerHTML = "Chào buổi chiều đầu ☀️";
        talkEl.innerHTML = "Giữ vững sự tập trung ở trường, đừng lén ngủ gật trong giờ Văn nha. 🤫";
    } else if (hh >= 16 && hh <= 17) {
        sayTimeEl.innerHTML = "Chào chiều muộn 🌆";
        talkEl.innerHTML = "Đứng dậy vươn vai, uống chút nước hoặc làm vài động tác thể thao đi.";
    } else if (hh >= 18 && hh <= 19) {
        sayTimeEl.innerHTML = "Chào buổi tối 🌌";
        talkEl.innerHTML = "Giờ cơm tối sum họp gia đình đây rồi. Ăn ngon miệng nhé!";
    } else if (hh >= 20 && hh <= 22) {
        sayTimeEl.innerHTML = "Thời gian vàng để học 🌙";
        talkEl.innerHTML = "Bật nhạc nhẹ tập trung và giải quyết hết đống To-do list thôi!";
    }
}
timesay();
setInterval(timesay, 1000);

function check() {
    if (timeLeft > 0 && timeLeft < 25 * 60) {
        alert("Ơ kìa? Bạn chưa học xong cơ mà, định lén lướt mạng xã hội đúng không?");
    }
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) check(); });

function moveHome() {
    const myButton = document.getElementById('move-home');
    if (!myButton) return;
    window.addEventListener('scroll', () => {
        if (window.scrollY > 500) { myButton.classList.add('show'); } 
        else { myButton.classList.remove('show'); }
    });
    myButton.addEventListener('click', () => { window.scrollTo({ top: 0, behavior: 'smooth' }); });
}
moveHome();

// =========================== //

