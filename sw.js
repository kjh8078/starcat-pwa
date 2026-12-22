/* 스타캣 StarCat — Service Worker (v0.6.3 오프라인 PWA 캐시)
 * 전략: 설치 시 앱 셸 전체를 HTTP 캐시를 건너뛰고(cache: 'reload') 새로 받아 precache → 요청은 캐시 우선(stale-while-revalidate).
 * install에서 cache:'reload' fetch + self.skipWaiting() 즉시 호출,
 * activate에서 이전 starcat-* 캐시 전부 삭제 + self.clients.claim().
 * /data/ 원격 데이터는 network-first, 오프라인 시 캐시 폴백. */
var VERSION = 'starcat-v0.6.3';
var ASSETS = [
  './',
  './index.html',
  './privacy.html?v=0.6.3',
  './manifest.json?v=0.6.3',
  './css/style.css?v=0.6.3',
  './fonts/starcat-hand.woff2?v=0.6.3',
  './assets/arin_sheet.webp?v=0.6.3',
  './assets/arin/arin_idle.png?v=0.6.3',
  './assets/arin/arin_wave.png?v=0.6.3',
  './assets/arin/arin_jump.png?v=0.6.3',
  './assets/arin/arin_happy.png?v=0.6.3',
  './assets/arin/arin_holdstar.png?v=0.6.3',
  './assets/arin/arin_pout.png?v=0.6.3',
  './assets/arin/arin_sleep.png?v=0.6.3',
  './assets/arin/arin_tutorial_badge.png?v=0.6.3',
  './js/engine.js?v=0.6.3',
  './js/puzzles.js?v=0.6.3',
  './js/constellations.js?v=0.6.3',
  './js/ads.js?v=0.6.3',
  './js/billing.js?v=0.6.3',
  './js/referral.js?v=0.6.3',
  './js/telemetry.js?v=0.6.3',
  './js/remote-data.js?v=0.6.3',
  './js/icons.js?v=0.6.3',
  './js/bgm.js?v=0.6.3',
  './js/app.js?v=0.6.3',
  './data/manifest.json',
  './data/puzzles.json',
  './data/constellations.json',
  './icons/icon-192.png?v=0.6.3',
  './icons/icon-512.png?v=0.6.3',
  './icons/icon-maskable-512.png?v=0.6.3',
  './icons/apple-touch-icon-180.png?v=0.6.3',
  './icons/icon-48.png?v=0.6.3'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) {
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
          event.waitUntil(
            fetch(req).then(function (res) {
              if (res && res.ok) return cache.put(req, res.clone());
            }).catch(function () {})
          );
          return hit;
        }
        return fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
          return res;
        }).catch(function () {
          return cache.match('./index.html').then(function (fb) { return fb || Response.error(); });
        });
      });
    })
  );
});
