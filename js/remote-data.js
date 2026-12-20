/* StarCat 원격 데이터 로더 (v0.3.2 · 충돌 방지·단조 버전·게임 중 적용 지연)
 * 로컬 번들(js/puzzles.js · js/constellations.js)이 항상 기본값이라 오프라인·실패 시 100% 그대로 동작한다.
 * v0.2.0 보강:
 *  - 버전 단조 증가(cmpVer > 0)만 허용 — 이전/동일 버전 덮어쓰기 차단
 *  - online 복귀 이벤트 시 자동 재확인
 *  - 게임 진행 중(deferPredicate() === true)엔 즉시 덮어쓰지 않고 대기열에 보관 → 다음 스테이지 진입/홈 복귀 시 반영 */
(function (root) {
  'use strict';
  var APP_VERSION = '0.3.2';
  var K_MANIFEST = 'starcat.remote.manifest.v1', K_PUZZLES = 'starcat.remote.puzzles.v1', K_CATS = 'starcat.remote.constellations.v1';
  var status = { source: 'local', version: null, pendingVersion: null, ignoredVersion: null, checkedAt: 0, error: null };
  var pending = null;
  var deferPredicate = null;
  var onlineBound = false;

  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function cmpVer(a, b) { // '2026.12.21.1' vs '2026.12.20.1' → 1
    var x = String(a || '0').split('.'), y = String(b || '0').split('.'), n = Math.max(x.length, y.length);
    for (var i = 0; i < n; i++) { var d = (parseInt(x[i] || 0, 10) || 0) - (parseInt(y[i] || 0, 10) || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  }
  function validPuzzles(a) {
    if (!Array.isArray(a) || !a.length) return false;
    for (var i = 0; i < a.length; i++) {
      var p = a[i];
      if (!p || !p.id || !p.size || !p.stars || !Array.isArray(p.regions) || p.regions.length !== p.size * p.size || !Array.isArray(p.solution)) return false;
    }
    return true;
  }
  function validCats(a) {
    if (!Array.isArray(a) || !a.length) return false;
    for (var i = 0; i < a.length; i++) {
      var c = a[i];
      if (!c || !c.id || !c.name || !Array.isArray(c.pts) || !Array.isArray(c.edges)) return false;
    }
    return true;
  }
  function currentHighestVersion() {
    var v = status.version;
    if (pending && pending.version && (!v || cmpVer(pending.version, v) > 0)) v = pending.version;
    var cached = lsGet(K_MANIFEST);
    if (cached && cached.version && (!v || cmpVer(cached.version, v) > 0)) v = cached.version;
    return v;
  }
  function shouldDefer() {
    try { return !!(typeof deferPredicate === 'function' && deferPredicate()); } catch (e) { return false; }
  }
  function apply(puzzles, cats, version) {
    if (!validPuzzles(puzzles) || !validCats(cats)) return false;
    // 단조 증가 가드: 이미 적용된 버전보다 낮은 버전은 거부
    if (status.version && version && cmpVer(version, status.version) < 0) {
      status.ignoredVersion = version;
      return false;
    }
    if (root.STARCAT_PUZZLES) {
      root.STARCAT_PUZZLES.length = 0;
      Array.prototype.push.apply(root.STARCAT_PUZZLES, puzzles);
    }
    if (root.StarCatCats && root.StarCatCats.list) {
      root.StarCatCats.list.length = 0;
      Array.prototype.push.apply(root.StarCatCats.list, cats);
    }
    status.source = 'remote';
    status.version = version;
    status.pendingVersion = null;
    pending = null;
    try { root.dispatchEvent(new CustomEvent('starcat:data', { detail: { version: version } })); } catch (e) { }
    return true;
  }
  function stageOrApply(puzzles, cats, version) {
    if (shouldDefer()) {
      pending = { puzzles: puzzles, cats: cats, version: version };
      status.pendingVersion = version;
      try { root.dispatchEvent(new CustomEvent('starcat:data-pending', { detail: { version: version } })); } catch (e) { }
      return false;
    }
    return apply(puzzles, cats, version);
  }
  function applyPending() {
    if (!pending) return false;
    if (shouldDefer()) return false;
    var item = pending;
    pending = null;
    status.pendingVersion = null;
    return apply(item.puzzles, item.cats, item.version);
  }
  function setDeferPredicate(fn) {
    deferPredicate = (typeof fn === 'function') ? fn : null;
  }
  function loadCache() {
    var m = lsGet(K_MANIFEST), pz = lsGet(K_PUZZLES), ct = lsGet(K_CATS);
    if (!m || !m.version || !validPuzzles(pz) || !validCats(ct)) return null;
    if (m.minAppVersion && cmpVer(APP_VERSION, m.minAppVersion) < 0) return null;
    return { manifest: m, puzzles: pz, cats: ct };
  }
  function check() {
    if (typeof fetch !== 'function' || (root.navigator && root.navigator.onLine === false)) return Promise.resolve(status);
    return fetch('./data/manifest.json', { cache: 'no-store' }).then(function (r) {
      return r.ok ? r.json() : Promise.reject(new Error('manifest ' + r.status));
    }).then(function (m) {
      if (!m || !m.version) throw new Error('no manifest');
      if (m.minAppVersion && cmpVer(APP_VERSION, m.minAppVersion) < 0) return status;
      var curVer = currentHighestVersion();
      var cachedOk = !!loadCache();
      // 단조 증가 검사: 더 낮은 버전은 무시, 동일 버전이고 캐시 유효하면 재다운로드 생략
      if (curVer) {
        var cmp = cmpVer(m.version, curVer);
        if (cmp < 0) {
          status.ignoredVersion = m.version;
          status.checkedAt = Date.now();
          return status;
        }
        if (cmp === 0 && cachedOk) {
          status.checkedAt = Date.now();
          return status;
        }
      }
      return Promise.all([
        fetch('./data/puzzles.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('puzzles ' + r.status)); }),
        fetch('./data/constellations.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('constellations ' + r.status)); })
      ]).then(function (arr) {
        if (!validPuzzles(arr[0]) || !validCats(arr[1])) throw new Error('invalid remote data');
        lsSet(K_MANIFEST, m); lsSet(K_PUZZLES, arr[0]); lsSet(K_CATS, arr[1]);
        stageOrApply(arr[0], arr[1], m.version);
        status.checkedAt = Date.now(); status.error = null;
        return status;
      });
    }).catch(function (e) {
      status.error = String((e && e.message) || e);
      status.checkedAt = Date.now();
      return status;
    });
  }
  function init(opts) {
    if (opts && typeof opts.isBusy === 'function') setDeferPredicate(opts.isBusy);
    var c = loadCache();
    if (c) stageOrApply(c.puzzles, c.cats, c.manifest.version);
    if (!onlineBound && root.addEventListener) {
      onlineBound = true;
      root.addEventListener('online', function () { check(); });
    }
    return check();
  }
  root.StarCatRemote = {
    APP_VERSION: APP_VERSION,
    cmpVer: cmpVer,
    init: init,
    check: check,
    setDeferPredicate: setDeferPredicate,
    applyPending: applyPending,
    hasPending: function () { return !!pending; },
    status: function () { return JSON.parse(JSON.stringify(status)); },
    apply: apply
  };
})(typeof self !== 'undefined' ? self : this);
