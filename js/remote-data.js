/* StarCat 원격 데이터 로더 (v0.1.6 · 약 60줄)
 * 로컬 번들(js/puzzles.js · js/constellations.js)이 항상 기본값이라 오프라인·실패 시 100% 그대로 동작한다.
 * 온라인일 때만 data/manifest.json 을 cache:'no-store' 로 가볍게 확인해 새 버전이면 data/*.json 을 받아
 * localStorage 캐시에 저장하고 app.js 에 'starcat:data' 이벤트로 알린다(스토어 재심사 없이 데이터 갱신). */
(function (root) {
  'use strict';
  var APP_VERSION = '0.1.6';
  var K_MANIFEST = 'starcat.remote.manifest.v1', K_PUZZLES = 'starcat.remote.puzzles.v1', K_CATS = 'starcat.remote.constellations.v1';
  var status = { source: 'local', version: null, checkedAt: 0, error: null };

  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function cmpVer(a, b) { // '0.2.0' vs '0.1.6' → 1
    var x = String(a || '0').split('.'), y = String(b || '0').split('.'), n = Math.max(x.length, y.length);
    for (var i = 0; i < n; i++) { var d = (parseInt(x[i] || 0, 10) || 0) - (parseInt(y[i] || 0, 10) || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  }
  function validPuzzles(a) {
    if (!Array.isArray(a) || !a.length) return false;
    for (var i = 0; i < a.length; i++) { var p = a[i]; if (!p || !p.id || !p.size || !p.stars || !Array.isArray(p.regions) || p.regions.length !== p.size * p.size || !Array.isArray(p.solution)) return false; }
    return true;
  }
  function validCats(a) {
    if (!Array.isArray(a) || !a.length) return false;
    for (var i = 0; i < a.length; i++) { var c = a[i]; if (!c || !c.id || !c.name || !Array.isArray(c.pts) || !Array.isArray(c.edges)) return false; }
    return true;
  }
  function apply(puzzles, cats, version) {
    if (validPuzzles(puzzles) && root.STARCAT_PUZZLES) { root.STARCAT_PUZZLES.length = 0; Array.prototype.push.apply(root.STARCAT_PUZZLES, puzzles); }
    if (validCats(cats) && root.StarCatCats && root.StarCatCats.list) { root.StarCatCats.list.length = 0; Array.prototype.push.apply(root.StarCatCats.list, cats); }
    status.source = 'remote'; status.version = version;
    try { root.dispatchEvent(new CustomEvent('starcat:data', { detail: { version: version } })); } catch (e) { }
  }
  function loadCache() {
    var m = lsGet(K_MANIFEST), pz = lsGet(K_PUZZLES), ct = lsGet(K_CATS);
    if (!m || !m.version || !validPuzzles(pz) || !validCats(ct)) return null;
    if (m.minAppVersion && cmpVer(APP_VERSION, m.minAppVersion) < 0) return null;
    return { manifest: m, puzzles: pz, cats: ct };
  }
  function check() {
    if (typeof fetch !== 'function' || (root.navigator && root.navigator.onLine === false)) return Promise.resolve(status);
    return fetch('./data/manifest.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('manifest ' + r.status)); }).then(function (m) {
      if (!m || !m.version) throw new Error('no manifest');
      if (m.minAppVersion && cmpVer(APP_VERSION, m.minAppVersion) < 0) return status;
      var cached = lsGet(K_MANIFEST);
      if (cached && cached.version === m.version && loadCache()) { status.checkedAt = Date.now(); return status; }
      return Promise.all([
        fetch('./data/puzzles.json', { cache: 'no-store' }).then(function (r) { return r.json(); }),
        fetch('./data/constellations.json', { cache: 'no-store' }).then(function (r) { return r.json(); })
      ]).then(function (arr) {
        if (!validPuzzles(arr[0]) || !validCats(arr[1])) throw new Error('invalid remote data');
        lsSet(K_MANIFEST, m); lsSet(K_PUZZLES, arr[0]); lsSet(K_CATS, arr[1]);
        apply(arr[0], arr[1], m.version);
        status.checkedAt = Date.now(); status.error = null;
        return status;
      });
    }).catch(function (e) { status.error = String((e && e.message) || e); status.checkedAt = Date.now(); return status; });
  }
  function init() {
    var c = loadCache();
    if (c) apply(c.puzzles, c.cats, c.manifest.version);
    return check();
  }
  root.StarCatRemote = { init: init, check: check, status: function () { return JSON.parse(JSON.stringify(status)); }, apply: apply };
})(typeof self !== 'undefined' ? self : this);
