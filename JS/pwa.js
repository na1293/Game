// Dùng chung cho mọi trang: <script src="JS/pwa.js"></script> đặt trong <head>
(() => {
  // Tính đường dẫn gốc từ vị trí file này, nên trang trong thư mục con vẫn chạy đúng
  const root = new URL('../', document.currentScript.src);

  const addTag = (tag, selector, attrs) => {
    if (document.head.querySelector(selector)) return; // đã có thì không thêm lại
    const el = document.createElement(tag);
    Object.assign(el, attrs);
    document.head.appendChild(el);
  };

  addTag('link', 'link[rel="manifest"]', { rel: 'manifest', href: new URL('manifest.json', root).href });
  addTag('link', 'link[rel="apple-touch-icon"]', { rel: 'apple-touch-icon', href: new URL('img/icon-192x192.png', root).href });
  addTag('meta', 'meta[name="mobile-web-app-capable"]', { name: 'mobile-web-app-capable', content: 'yes' });
  addTag('meta', 'meta[name="apple-mobile-web-app-capable"]', { name: 'apple-mobile-web-app-capable', content: 'yes' });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(new URL('sw.js', root))
        .catch(err => console.error('SW register error:', err));
    });
  }
})();
