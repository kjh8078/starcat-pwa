/* StarCat 초경량 지표·에러 훅 (v0.4.1 · 약 60줄)
 * 외부 유료/추적 SDK 없음 — localStorage 로컬 링버퍼 + 선택형 익명 카운터 엔드포인트.
 * CONFIG.endpoint 가 빈 값(기본 '')이면 어떤 전송도 하지 않는다. 전송해도 버전·이벤트 이름만 담는다(개인정보 0). */
(function (root) {
  'use strict';
  var VERSION = '0.4.1';
  var CONFIG = { endpoint: '' }; // 예: 'https://<host>/starcat/metrics' — 비워 두면 로컬 전용
  var K_METRICS = 'starcat.metrics.v1', K_ERRORS = 'starcat.errors.v1', MAX_EVENTS = 120, MAX_ERRORS = 30;
  function read(k, fb) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return (v && typeof v === 'object') ? v : fb; } catch (e) { return fb; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  var buf = read(K_METRICS, { counts: {}, ring: [], lastDay: '' });
  if (!buf.counts || !Array.isArray(buf.ring)) buf = { counts: {}, ring: [], lastDay: '' };
  function dayStr(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  function track(name, props) {
    var ev = { t: new Date().toISOString(), n: String(name), p: props || null };
    buf.counts[ev.n] = (buf.counts[ev.n] || 0) + 1;
    buf.ring.push(ev);
    if (buf.ring.length > MAX_EVENTS) buf.ring = buf.ring.slice(-MAX_EVENTS);
    write(K_METRICS, buf);
    if (CONFIG.endpoint) {
      try {
        var body = JSON.stringify({ v: VERSION, event: ev.n, props: ev.p });
        if (root.navigator && root.navigator.sendBeacon) root.navigator.sendBeacon(CONFIG.endpoint, body);
        else if (typeof fetch === 'function') fetch(CONFIG.endpoint, { method: 'POST', body: body, keepalive: true }).catch(function () { });
      } catch (e) { }
    }
  }
  function getErrors() { var a = read(K_ERRORS, []); return Array.isArray(a) ? a : []; }
  function captureError(kind, msg, src, line, col) {
    var arr = getErrors();
    arr.push({ t: new Date().toISOString(), kind: kind, msg: String(msg || '').slice(0, 300), src: String(src || '').slice(0, 200), line: line || 0, col: col || 0 });
    if (arr.length > MAX_ERRORS) arr = arr.slice(-MAX_ERRORS);
    write(K_ERRORS, arr);
    try { console.warn('[StarCat] error ' + arr.length + '/' + MAX_ERRORS + ' · ' + kind + ': ' + String(msg || '').slice(0, 120)); } catch (e) { }
  }
  root.addEventListener('error', function (e) { if (e && e.message) captureError('error', e.message, e.filename, e.lineno, e.colno); });
  root.addEventListener('unhandledrejection', function (e) { var r = e && e.reason; captureError('unhandledrejection', (r && (r.stack || r.message)) || r || 'unknown rejection', '', 0, 0); });

  // 같은 날이 아니면 return_day 이벤트(재방문 일수) 기록
  function checkReturnDay() {
    var today = dayStr(new Date()), prev = buf.lastDay;
    buf.lastDay = today; write(K_METRICS, buf);
    if (prev && prev !== today) {
      var gap = Math.max(1, Math.round((new Date(today) - new Date(prev)) / 86400000));
      track('return_day', { gapDays: gap });
      return gap;
    }
    return 0;
  }
  function metrics() {
    return { version: VERSION, counts: JSON.parse(JSON.stringify(buf.counts)), events: buf.ring.slice(-20), errors: getErrors(), endpoint: CONFIG.endpoint ? 'configured' : 'off', lastDay: buf.lastDay };
  }
  root.StarCatTelemetry = { version: VERSION, CONFIG: CONFIG, track: track, captureError: captureError, checkReturnDay: checkReturnDay, metrics: metrics };
})(typeof self !== 'undefined' ? self : this);
