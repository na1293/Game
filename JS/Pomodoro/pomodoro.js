let pomodoroTime = Number(localStorage.getItem('pomodoroTime')) || 25;
let breakTime = Number(localStorage.getItem('breakTime')) || 5;

let timeLeft = pomodoroTime * 60;
let ringTotal = timeLeft;          // Tổng giây dùng để vẽ vòng tiến trình
let countdownInterval;

/* =====================================================================
    GIAO DIỆN MATERIAL YOU (gộp từ pomodoro-ui-hydrovitra.js)
   ===================================================================== */
// Tra phần tử tại thời điểm dùng (an toàn khi HTML được chèn/hiện sau)
const getTool = () => document.getElementById('pomodoro-timer-tool');
const getRing = () => getTool()?.querySelector('.pm-progress');
const getDial = () => getTool()?.querySelector('.pm-dial');
const setCls = (cls, on) => getTool()?.classList.toggle(cls, on);

function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/* ---------- Vòng tiến trình dạng sóng (M3 Expressive) ----------
   - Phần còn lại (có màu): đường sin uốn quanh vòng, sóng chạy dọc theo vòng
   - Phần đã qua: phẳng trở lại (đoạn .pm-track nối liền, cùng bề dày)
   - Bấm phát: vòng tụt RUN_DROP (5%) + sóng nổi lên để báo đang chạy      */
const RUN_DROP = 0.05;   // tụt 5% khi chạy
const WAVE_AMP = 1.6;    // biên độ sóng (đơn vị viewBox 100)
const WAVE_K   = 24;     // số đỉnh sóng quanh cả vòng
const WAVE_SPD = 3;      // rad/giây, tốc độ sóng chạy
const RING_R   = 46;

let ringShown = 1, ringAmp = 0, ringRaf = 0, ringLastT = 0;
let dragFrac = null;     // phân số vòng khi đang kéo (null = không kéo)

const smooth = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);

// Đổi <circle> cũ sang <path> nếu HTML chưa cập nhật
function asPath(cls) {
    let el = getTool()?.querySelector('.' + cls);
    if (el && el.tagName.toLowerCase() !== 'path') {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('class', cls);
        el.replaceWith(p);
        el = p;
    }
    return el;
}

// Cả vòng là MỘT dải liền mạch:
//   [sóng sin: phần còn lại] -> thoải dần thành phẳng -> [đoạn phẳng: phần đã qua] -> thoải dần vào đầu sóng
function drawRing(f, amp, t) {
    const prog = asPath('pm-progress');
    const track = asPath('pm-track');
    if (!prog || !track) return;

    const TAU = 2 * Math.PI, R = RING_R;
    const end = Math.min(1, f) * TAU;
    const pt = (th, r) => `${(50 + r * Math.cos(th)).toFixed(2)} ${(50 + r * Math.sin(th)).toFixed(2)}`;

    // Phần sóng: biên độ về 0 ở CẢ HAI đầu nên khớp đúng bán kính R với đoạn phẳng
    if (end < 0.002) {
        prog.setAttribute('d', '');
    } else {
        const taper = Math.min(0.7, end / 2);                // dải chuyển sóng -> phẳng
        const n = Math.max(2, Math.ceil((end / TAU) * 240));
        const phase = (t / 1000) * WAVE_SPD;
        let d = '';
        for (let i = 0; i <= n; i++) {
            const th = (end * i) / n;
            const env = smooth(th / taper) * smooth((end - th) / taper);
            d += `${i ? 'L' : 'M'}${pt(th, R + amp * env * Math.sin(WAVE_K * th - phase))}`;
        }
        prog.setAttribute('d', d);
    }

    // Phần phẳng: nối tiếp từ đúng điểm kết thúc của sóng tới điểm bắt đầu của sóng
    const rest = TAU - end;
    if (rest < 0.002) {
        track.setAttribute('d', '');
    } else if (rest > TAU - 0.002) {
        track.setAttribute('d', `M${50 + R} 50A${R} ${R} 0 1 1 ${50 - R} 50A${R} ${R} 0 1 1 ${50 + R} 50`);
    } else {
        track.setAttribute('d', `M${pt(end, R)}A${R} ${R} 0 ${rest > Math.PI ? 1 : 0} 1 ${pt(TAU, R)}`);
    }
}

function currentFrac() {
    if (dragFrac !== null) return dragFrac;
    if (isRunning) return ringTotal ? Math.max(0, (endTime - Date.now()) / 1000 / ringTotal) : 0;
    return ringTotal ? timeLeft / ringTotal : 1;
}

function ringFrame(t) {
    const target = Math.min(1, currentFrac()) * (isRunning ? 1 - RUN_DROP : 1);
    const k = 1 - Math.exp(-Math.min(0.05, (t - ringLastT) / 1000) * 10); // easing
    ringLastT = t;

    ringShown = dragFrac !== null ? target : ringShown + (target - ringShown) * k;
    ringAmp += ((isRunning ? WAVE_AMP : 0) - ringAmp) * k;
    drawRing(ringShown, ringAmp, t);

    // Còn chạy / còn đang chuyển động thì tiếp tục, ngược lại nghỉ cho đỡ tốn pin
    ringRaf = (isRunning || Math.abs(target - ringShown) > 0.0005 || ringAmp > 0.01)
        ? requestAnimationFrame(ringFrame) : 0;
}

function kickRing() {
    if (ringRaf) return;
    ringLastT = performance.now();
    ringRaf = requestAnimationFrame(ringFrame);
}

function renderTimer() {
    if (timerDisplay) timerDisplay.textContent = formatTime(timeLeft);
    getDial()?.setAttribute('aria-valuenow', Math.max(1, Math.round(timeLeft / 60)));
    kickRing();
}

function setTime(seconds, dragFraction = null) {
    timeLeft = seconds;
    ringTotal = seconds;
    dragFrac = dragFraction;
    renderTimer();
}

// --- Xoay vòng để chỉnh phút (1 vòng = 60 phút), chỉ khi đang dừng ---
let isDragging = false, dragDial = null;

function scrubTime(e) {
    const r = dragDial.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    let angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
    if (angle < 0) angle += 360;
    const mins = Math.round((angle / 360) * 60) || 60;
    setTime(mins * 60, mins / 60);
}

document.addEventListener('pointerdown', (e) => {
    // Ripple cho nút
    const btn = e.target.closest?.('#pomodoro-timer-tool button');
    if (btn) {
        const rect = btn.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const ripple = document.createElement('span');
        ripple.className = 'md-ripple';
        ripple.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - rect.left - size / 2}px;top:${e.clientY - rect.top - size / 2}px`;
        btn.appendChild(ripple);
        ripple.addEventListener('animationend', () => ripple.remove());
        return;
    }
    // Bắt đầu kéo
    const dial = e.target.closest?.('.pm-dial');
    if (!dial || isRunning) return;
    isDragging = true;
    dragDial = dial;
    setCls('squish-lift', true);
    dial.setPointerCapture(e.pointerId);
    scrubTime(e);
});

document.addEventListener('pointermove', (e) => { if (isDragging) scrubTime(e); });

const stopDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    setCls('squish-lift', false);
    if (dragDial.hasPointerCapture(e.pointerId)) dragDial.releasePointerCapture(e.pointerId);
    dragDial = null;
    dragFrac = null;
    renderTimer();
};
document.addEventListener('pointerup', stopDrag);
document.addEventListener('pointercancel', stopDrag);

// Bàn phím: ← ↓ -1 phút, → ↑ +1 phút
document.addEventListener('keydown', (e) => {
    if (isRunning || !e.target.closest?.('.pm-dial')) return;
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setTime(Math.min(60, Math.max(1, Math.round(timeLeft / 60) + step)) * 60);
});

/* =====================================================================
    CÀ CHUA
   ===================================================================== */
function addTomato() {
    if (typeof stopAllAudio === "function") stopAllAudio();
    if (typeof tomato_now === "function") {
        tomato_now();
    } else {
        const count = (parseInt(localStorage.getItem('tomato_count')) || 0) + 1;
        localStorage.setItem('tomato_count', count);
        const el = document.getElementById("tomato-count");
        if (el) el.innerHTML = `${count}/10`;
    }
}

/* =====================================================================
   ⏳ HẸN GIỜ TỰ DO (AOD)
   ===================================================================== */
function nghi_ngoi() {
    if (window.alarmAudio) {
        window.alarmAudio.volume = 0.01;
        window.alarmAudio.play().then(() => {
            setTimeout(() => {
                if (window.alarmAudio) {
                    window.alarmAudio.pause();
                    window.alarmAudio.currentTime = 0;
                    window.alarmAudio.volume = 1;
                }
            }, 50);
        }).catch(e => console.log("Unlock audio lỗi ở chế độ tối giản:", e));
    }

    showTextPrompt(
        "Hẹn giờ",
        "Hẹn tối thiểu 25p để có cà chua",
        function (val) {
            let settime = val;
            if (!settime) return;

            let minutesStudied = parseFloat(settime);
            if (isNaN(minutesStudied) || minutesStudied <= 0) {
                showPopup("Hẹn giờ Thất bại", "Vui lòng nhập số hợp lệ (Chỉ số)");
                return;
            }

            if (minutesStudied >= 240) {
                showPopup("Từ chối", "Bạn treo máy quá lâu, không có cà chua");
            } else if (minutesStudied >= 25) {
                showPopup("Đang học", "Chế độ học trồng cà chua! Hãy tập trung cao độ để nhận 1 cà chua khi hết giờ.");
            } else {
                showPopup("Từ chối", "Thời gian dưới 25 phút sẽ không được tính cà chua.");
            }

            let timeInMs = minutesStudied * 60 * 1000;
            let endTimeLocal = Date.now() + timeInMs;

            if (minutesStudied > 0 && minutesStudied <= 600) {
                showPopup("Bắt đầu học", `Đã thiết lập! Gặp lại bạn sau ${settime} phút.`);

                if (typeof playSelectedMusic === "function") playSelectedMusic();

                document.getElementById("AOD").style.color = "#fff";
                document.getElementById("AOD").style.display = "flex";
                document.getElementById("container").style.display = "none";
                requestWakeLock();

                if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
                    navigator.serviceWorker.controller.postMessage({
                        type: 'START_POMODORO',
                        endTime: endTimeLocal
                    });
                }

                if (countdownInterval) clearInterval(countdownInterval);

                countdownInterval = setInterval(() => {
                    let remainingTime = endTimeLocal - Date.now();
                    if (remainingTime <= 0) {
                        clearInterval(countdownInterval);
                        document.getElementById("time-count-set").innerHTML = "00:00:00";

                        playAlarmSound();

                        if (minutesStudied >= 25 && minutesStudied < 240) {
                            console.log(" Hoàn thành phiên học tối giản! Cộng 1 quả cà chua.");
                            addTomato();
                        }

                        setTimeout(() => {
                            document.getElementById("AOD").style.display = "none";
                            document.getElementById("container").style.display = "block";
                            releaseWakeLock();
                        }, 5000);
                    } else {
                        let h = Math.floor(remainingTime / 3600000);
                        let m = Math.floor((remainingTime % 3600000) / 60000);
                        let s = Math.floor((remainingTime % 60000) / 1000);
                        document.getElementById("time-count-set").innerHTML = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
                    }
                }, 1000);
            } else {
                showPopup("Từ chối", "Thời gian không hợp lý");
            }
        }
    );
}

/* =====================================================================
    BÁO THỨC +  WAKE LOCK
   ===================================================================== */
function playAlarmSound() {
    if (window.alarmAudio) {
        window.alarmAudio.volume = 1.0;
        window.alarmAudio.play().catch(e => console.log("Không thể nổ chuông báo ngầm:", e));
    }
    if ('vibrate' in navigator) navigator.vibrate(5000);

    setTimeout(() => {
        if (window.alarmAudio) {
            window.alarmAudio.pause();
            window.alarmAudio.currentTime = 0;
        }
    }, 5000);
}

let wakeLock = null;
async function requestWakeLock() {
    try {
        if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    } catch (err) { console.log(err.message); }
}
function releaseWakeLock() {
    if (wakeLock !== null) { wakeLock.release().then(() => { wakeLock = null; }); }
}

/* =====================================================================
   ⏱ POMODORO CHÍNH
   ===================================================================== */
function startBreakMode() {
    setting_link.style.display = "block";

    if (isRunning) {
        clearInterval(timer);
        isRunning = false;
    }
    isBreakMode = true;
    setCls('is-break', true);
    setCls('is-running', false);
    setTime(breakTime * 60);

    if (startBtn) startBtn.textContent = "Bắt đầu nghỉ";
    document.title = "Thời gian nghỉ ngơi";
}

// Kết thúc phiên (dùng chung cho bộ đếm và khi quay lại tab)
function finishSession() {
    clearInterval(timer);
    isRunning = false;
    timeLeft = 0;
    renderTimer();
    setCls('is-running', false);
    releaseWakeLock();
    playAlarmSound();

    if (!isBreakMode) {
        addTomato();
        startBreakMode();
        showPopup("Đã hết 25 phút học. Giờ thì chuyển sang nghỉ 5 phút nhé!");
    } else {
        showPopup("Hết 5 phút nghỉ rồi! Sẵn sàng cho phiên học tiếp theo nhé.");
        resetTimer();
    }
}

function startTimer() {
    setting_link.style.display = "none";

    if (isRunning) {
        // ⏸ Dừng
        clearInterval(timer);
        isRunning = false;
        setCls('is-running', false);
        startBtn.textContent = isBreakMode ? "Bắt đầu nghỉ" : "Bắt đầu học";

        if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({ type: 'STOP_POMODORO' });
        }
        releaseWakeLock();
        return;
    }

    // ▶ Chạy
    if (window.alarmAudio) {
        window.alarmAudio.play().then(() => {
            window.alarmAudio.pause();
            window.alarmAudio.currentTime = 0;
        }).catch(e => console.log("Unlock audio lỗi:", e));
    }

    requestWakeLock();
    if (btnSleep) btnSleep.style.display = "none";

    ringTotal = Math.max(ringTotal, timeLeft);
    endTime = Date.now() + timeLeft * 1000;

    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'START_POMODORO', endTime });
    }

    timer = setInterval(() => {
        timeLeft = Math.ceil((endTime - Date.now()) / 1000);
        if (timeLeft <= 0) {
            finishSession();
        } else {
            renderTimer();
            document.title = `${isBreakMode ? "Nghỉ" : "Học"} - ${formatTime(timeLeft)}`;
        }
    }, 1000);

    isRunning = true;
    setCls('is-running', true);
    kickRing();
    startBtn.textContent = "Dừng lại";
}

function resetTimer() {
    pomodoroTime = Number(localStorage.getItem('pomodoroTime')) || 25;
    breakTime = Number(localStorage.getItem('breakTime')) || 5;

    if (isRunning) {
        clearInterval(timer);
        isRunning = false;
    }
    isBreakMode = false;
    setCls('is-break', false);
    setCls('is-running', false);
    setTime(pomodoroTime * 60);

    document.title = `Ứng dụng tập trung`;
    if (startBtn) startBtn.textContent = "Bắt đầu học";
}

if (startBtn) startBtn.onclick = startTimer;
if (resetBtn) resetBtn.onclick = resetTimer;
if (breakBtn) breakBtn.onclick = startBreakMode;

// Quay lại tab: đồng bộ lại thời gian thật
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !isRunning) return;
    requestWakeLock();
    timeLeft = Math.ceil((endTime - Date.now()) / 1000);
    if (timeLeft <= 0) finishSession();
    else renderTimer();
});

renderTimer();
document.addEventListener('DOMContentLoaded', () => renderTimer());
