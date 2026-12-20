/* 스타캣 StarCat — Service Worker (v0.3.1 오프라인 PWA 캐시)
 * 전략: 설치 시 앱 셸 전체를 캐시(precache) → 요청은 캐시 우선(stale-while-revalidate).
 * v0.2.0: 업데이트 시 waiting 상태 유지 → 앱 업데이트 배너에서 SKIP_WAITING 수신 시 즉시 활성화.
 * v0.3.1: 최종 아린(ARIN) 에셋 교체 — assets/arin/*.png 8종 · icons/icon-48.png 캐시 목록 추가.
 * GitHub Pages 하위 경로(/repo/)에서도 동작하도록 모든 경로는 상대 경로를 쓴다. */
var VERSION = 'starcat-v0.3.1';
var ASSETS = [
  './',
  './index.html',
  './privacy.html',
  './css/style.css',
  './fonts/starcat-hand.woff2',
  './assets/arin_sheet.webp',
  './assets/arin/arin_idle.png',
  './assets/arin/arin_wave.png',
  './assets/arin/arin_jump.png',
  './assets/arin/arin_happy.png',
  './assets/arin/arin_holdstar.png',
  './assets/arin/arin_pout.png',
  './assets/arin/arin_sleep.png',
  './assets/arin/arin_tutorial_badge.png',
  './js/engine.js',
  './js/puzzles.js',
  './js/constellations.js',
  './js/ads.js',
  './js/telemetry.js',
  './js/remote-data.js',
  './js/app.js',
  './data/manifest.json',
  './data/puzzles.json',
  './data/constellations.json',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png',
  './icons/icon-48.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) { return cache.addAll(ASSETS); })
  );
});

self.addEventListener('message', function (event) {
  var data = event && event.data;
  if (data === 'SKIP_WAITING' || (data && data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  // v0.1.6: 원격 데이터(data/*)는 항상 네트워크 우선 → 최신 manifest/data 를 받고, 오프라인일 때만 캐시로 폴백
  if (url.pathname.indexOf('/data/') !== -1) {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () {
        return caches.open(VERSION).then(function (c) { return c.match(req, { ignoreSearch: true }); }).then(function (hit) { return hit || Response.error(); });
      })
    );
    return;
  }

  event.respondWith(
    caches.open(VERSION).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) {
          // 캐시 우선 + 백그라운드 갱신
          event.waitUntil(
            fetch(req).then(function (res) {
              if (res && res.ok) return cache.put(req, res.clone());
            }).catch(function () { /* 오프라인: 캐시 유지 */ })
          );
          return hit;
        }
        return fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
          return res;
        }).catch(function () {
          // 내비게이션 오프라인 폴백
          return cache.match('./index.html').then(function (fb) { return fb || Response.error(); });
        });
      });
    })
  );
});
