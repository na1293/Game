document.getElementById('dock').addEventListener('pointerup', (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const tab = el?.closest('[data-target]');
    if (!tab) return;

    const key = tab.dataset.target; // Giá trị đã là 'timetable'

    if (key === "timetable") {
        setTimeout(() => {
            window.openTimeTablePopup?.();
        }, 100);
    } else if (key === "clock") {
        showTool('pomodoro-timer-tool', true);
    } else if (key === "search") {
        showTool('search-engine-tool', true);
    } else {
        window.scrollTo(0, 0);
    }
});
