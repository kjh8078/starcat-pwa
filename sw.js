/* 스타캣 StarCat — Service Worker (v0.3.2 오프라인 PWA 캐시)
 * 전략: 설치 시 앱 셸 전체를 HTTP 캐시를 건너뛰고(cache: 'reload') 새로 받아 precache → 요청은 캐시 우선(stale-while-revalidate).
 * v0.3.2: 캐시 무효화(?v=0.3.2) 전면 적용 — ASSETS 목록을 페이지·CSS·JS가 실제로 요청하는 URL(?v=0.3.2 포함)과 1:1 일치시킴.
 *         install에서 cache:'reload' fetch + self.skipWaiting() 즉시 호출해
 *         옛 starcat-v0.3.1 SW의 waiting UX 때문에 새로고침을 해도 바뀌지 않던 문제를 해소한다.
 *         activate에서 이전 starcat-* 캐시 전부 삭제 + self.clients.claim().
 * v0.2.0: SKIP_WAITING 메시지 핸들러 유지(이전 버전 페이지와의 호환).
 * GitHub Pages 하위 경로(/repo/)에서도 동작하도록 모든 경로는 상대 경로를 쓴다. */
var VERSION = 'starcat-v0.3.2';
var ASSETS = [
  './',
  './index.html',
  './privacy.html?v=0.3.2',
  './manifest.json?v=0.3.2',
  './css/style.css?v=0.3.2',
  './fonts/starcat-hand.woff2?v=0.3.2',
  './assets/arin_sheet.webp?v=0.3.2',
  './assets/arin/arin_idle.png?v=0.3.2',
  './assets/arin/arin_wave.png?v=0.3.2',
  './assets/arin/arin_jump.png?v=0.3.2',
  './assets/arin/arin_happy.png?v=0.3.2',
  './assets/arin/arin_holdstar.png?v=0.3.2',
  './assets/arin/arin_pout.png?v=0.3.2',
  './assets/arin/arin_sleep.png?v=0.3.2',
  './assets/arin/arin_tutorial_badge.png?v=0.3.2',
  './js/engine.js?v=0.3.2',
  './js/puzzles.js?v=0.3.2',
  './js/constellations.js?v=0.3.2',
  './js/ads.js?v=0.3.2',
  './js/telemetry.js?v=0.3.2',
  './js/remote-data.js?v=0.3.2',
  './js/app.js?v=0.3.2',
  './data/manifest.json',
  './data/puzzles.json',
  './data/constellations.json',
  './icons/icon.svg?v=0.3.2',
  './icons/icon-192.png?v=0.3.2',
  './icons/icon-512.png?v=0.3.2',
  './icons/icon-maskable-512.png?v=0.3.2',
  './icons/apple-touch-icon-180.png?v=0.3.2',
  './icons/icon-48.png?v=0.3.2'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) {
      // cache: 'reload' → 브라우저 HTTP 캐시(GitHub Pages max-age=600)를 건너뛰고 서버에서 새로 받는다
      return Promise.all(ASSETS.map(function (a) {
        return fetch(new Request(a, { cache: 'reload' })).then(function (res) {
          if (!res || !res.ok) throw new Error('StarCat precache failed: ' + a + ' (' + (res && res.status) + ')');
          return cache.put(a, res);
        });
      }));
    }).then(function () { return self.skipWaiting(); })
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
      return Promise.all(keys.filter(function (k) { return k.indexOf('starcat-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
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
