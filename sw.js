// sw.js — service worker：应用外壳 cache-first（Task 11）
// 只缓存静态资源（导航 / 模块 / 样式 / 图标）；localStorage 类数据不经过 SW。
const CACHE = 'cpa-desk-shell-v1';
const CORE = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './app.js',
  './store.js',
  './ledger.js',
  './stats.js',
  './badges.js',
  './timer.js',
  './ui/today.js',
  './ui/plan.js',
  './ui/review.js',
  './ui/timer-panel.js',
  './ui/subjects.js',
  './ui/mistakes.js',
  './ui/notes.js',
  './ui/stats-page.js',
  './ui/settings.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './icons/splash-1125x2436.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    // 逐 URL 缓存（I2）：单个资源缺失不应阻断整包外壳；用 allSettled 让部分成功也装上
    caches.open(CACHE).then((c) =>
      Promise.allSettled(CORE.map((u) => c.add(u).catch((err) => console.warn('SW cache skip', u, err && err.message))))
    ).then(() => self.skipWaiting());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // 导航请求：cache-first，回退到网络
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match('./index.html')
        .then((hit) => hit || fetch(req))
    );
    return;
  }

  // 其余同源静态资源：stale-while-revalidate
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req)
          .then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
            return res;
          })
          .catch(() => hit);
        return hit || net;
      })
    );
  }
});
