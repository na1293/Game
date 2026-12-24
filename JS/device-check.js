/**
 * device-check.js
 * DeviceCheck.isWeak === true  -> máy yếu, dùng bản Lite
 * DeviceCheck.isWeak === false -> dùng bản đầy đủ
 * Viết bằng ES5 để máy cũ vẫn chạy được.
 */
(function (window) {
  'use strict';

  // File bị nhúng 2 lần thì bỏ qua, tránh lỗi khai báo lại
  if (Object.prototype.hasOwnProperty.call(window, 'DeviceCheck')) return;

  var nav = window.navigator;
  var ua = nav.userAgent || '';

  var isIPhone = /iPhone|iPod/.test(ua);
  // iPadOS 13+ tự nhận là Macintosh nên phải kiểm tra thêm cảm ứng
  var isIPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  var isIOS = isIPhone || isIPad;
  var isAndroid = /Android/.test(ua);

  // Lấy số lớn hơn giữa "OS 16_7" và "Version/26.0",
  // vì Safari mới giữ cố định số sau chữ "OS"
  function getIOSVersion() {
    var os = ua.match(/OS (\d+)_/);
    var safari = ua.match(/Version\/(\d+)/);
    return Math.max(os ? +os[1] : 0, safari ? +safari[1] : 0);
  }

  function checkIOS() {
    var v = getIOSVersion();
    if (!v) return false;          // không đọc được: coi là máy mới
    if (v < 16) return true;       // iPhone 6, và các máy không cập nhật
    if (v >= 17 || !isIPhone) return false;

    // iOS 16: phân biệt iPhone 8 / 8 Plus / X bằng kích thước màn hình
    var w = Math.min(window.screen.width, window.screen.height);
    var h = Math.max(window.screen.width, window.screen.height);
    var size = w + 'x' + h;

    return size === '320x568' ||   // chế độ phóng to màn hình
           size === '375x667' ||   // 8 (và 8 Plus khi phóng to)
           size === '414x736' ||   // 8 Plus
           size === '375x812';     // X
  }

  // Android và máy tính: dựa vào RAM và số nhân CPU
  function checkByHardware() {
    var ram = nav.deviceMemory;            // không phải trình duyệt nào cũng có
    var cores = nav.hardwareConcurrency;
    if (ram && ram <= 2) return true;
    if (cores && cores <= (isAndroid ? 4 : 2)) return true;
    return false;
  }

  var isOld = isIOS ? checkIOS() : checkByHardware();

  // Ép chế độ để test: ?lite=1 hoặc ?lite=0
  var forced = window.location.search.match(/[?&]lite=([01])(&|$)/);
  if (forced) isOld = forced[1] === '1';

  var api = {
    isWeak: isOld,       // true = máy yếu
    isModern: !isOld,    // true = máy đủ mạnh
    platform: isIOS ? 'ios' : (isAndroid ? 'android' : 'other')
  };

  // Khóa cả object lẫn biến toàn cục: không sửa, không ghi đè, không xóa được
  Object.defineProperty(window, 'DeviceCheck', {
    value: Object.freeze(api),
    writable: false,
    configurable: false,
    enumerable: true
  });
})(window);
