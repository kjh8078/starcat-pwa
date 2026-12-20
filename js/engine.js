/*
 * StarCat engine — Star Battle 퍼즐 생성기 · 솔버 · 검증기 · 힌트
 * UMD: 브라우저에서는 window.StarCatEngine, Node에서는 module.exports
 *
 * 퍼즐 규격 (Star Battle / Two Not Touch 계열)
 *  - n × n 격자, n개의 연결된 구역(region 0..n-1)
 *  - 모든 행·열·구역에 정확히 s 개의 별 (s = 1 또는 2)
 *  - 별끼리 상하좌우·대각(8방향) 인접 금지
 *  - 생성기는 countSolutions(puzzle, {limit:2}) === 1 로 유일해를 보장한다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.StarCatEngine = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var UNKNOWN = 0, STAR = 1, EMPTY = 2;

  // ---------------------------------------------------------------- RNG
  function makeRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // ---------------------------------------------------------------- prepare
  function prepare(puzzle) {
    var n = puzzle.size, s = puzzle.stars, regions = puzzle.regions;
    if (n < 2 || (s !== 1 && s !== 2)) throw new Error('bad puzzle size/stars');
    if (!regions || regions.length !== n * n) throw new Error('bad regions length');
    var units = [], r, c, k;
    for (r = 0; r < n; r++) { var rc = []; for (c = 0; c < n; c++) rc.push(r * n + c); units.push({ type: 'row', index: r, cells: rc }); }
    for (c = 0; c < n; c++) { var cc = []; for (r = 0; r < n; r++) cc.push(r * n + c); units.push({ type: 'col', index: c, cells: cc }); }
    var regCells = [];
    for (k = 0; k < n; k++) regCells.push([]);
    for (k = 0; k < n * n; k++) {
      var g = regions[k];
      if (g < 0 || g >= n || (g | 0) !== g) throw new Error('bad region id at ' + k + ': ' + g);
      regCells[g].push(k);
    }
    for (k = 0; k < n; k++) units.push({ type: 'region', index: k, cells: regCells[k] });
    var cellUnits = [];
    for (k = 0; k < n * n; k++) cellUnits.push([]);
    for (var ui = 0; ui < units.length; ui++) {
      var cells = units[ui].cells;
      for (k = 0; k < cells.length; k++) cellUnits[cells[k]].push(ui);
    }
    var nbrs = [];
    for (k = 0; k < n * n; k++) {
      var rr = Math.floor(k / n), cc2 = k % n, list = [];
      for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var nr = rr + dr, nc = cc2 + dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n) list.push(nr * n + nc);
      }
      nbrs.push(list);
    }
    return { n: n, s: s, regions: regions, units: units, cellUnits: cellUnits, nbrs: nbrs };
  }

  // ---------------------------------------------------------------- state / propagation
  function newState(ctx) {
    var total = ctx.n * ctx.n;
    var val = new Int8Array(total);
    var unitStars = new Int32Array(ctx.units.length);
    var unitUnknown = new Int32Array(ctx.units.length);
    for (var i = 0; i < ctx.units.length; i++) unitUnknown[i] = ctx.units[i].cells.length;
    return { val: val, unitStars: unitStars, unitUnknown: unitUnknown, queue: [] };
  }
  function cloneState(st) {
    return { val: st.val.slice(), unitStars: st.unitStars.slice(), unitUnknown: st.unitUnknown.slice(), queue: [] };
  }
  function assignEmpty(ctx, st, c) {
    var v = st.val[c];
    if (v === EMPTY) return true;
    if (v === STAR) return false;
    st.val[c] = EMPTY;
    var cu = ctx.cellUnits[c];
    for (var k = 0; k < cu.length; k++) { var ui = cu[k]; st.unitUnknown[ui]--; st.queue.push(ui); }
    return true;
  }
  function assignStar(ctx, st, c) {
    var v = st.val[c];
    if (v === STAR) return true;
    if (v === EMPTY) return false;
    st.val[c] = STAR;
    var cu = ctx.cellUnits[c], k;
    for (k = 0; k < cu.length; k++) {
      var ui = cu[k];
      st.unitStars[ui]++; st.unitUnknown[ui]--;
      if (st.unitStars[ui] > ctx.s) return false;
      st.queue.push(ui);
    }
    var nb = ctx.nbrs[c];
    for (k = 0; k < nb.length; k++) {
      if (st.val[nb[k]] === STAR) return false;
      if (!assignEmpty(ctx, st, nb[k])) return false;
    }
    return true;
  }
  function propagate(ctx, st) {
    var q = st.queue;
    while (q.length) {
      var ui = q.pop();
      var u = ctx.units[ui];
      var stars = st.unitStars[ui], unk = st.unitUnknown[ui];
      if (stars > ctx.s) return false;
      if (stars + unk < ctx.s) return false;
      if (unk === 0) continue;
      var k, c;
      if (stars === ctx.s) {
        for (k = 0; k < u.cells.length; k++) {
          c = u.cells[k];
          if (st.val[c] === UNKNOWN) { if (!assignEmpty(ctx, st, c)) return false; }
        }
      } else if (stars + unk === ctx.s) {
        for (k = 0; k < u.cells.length; k++) {
          c = u.cells[k];
          if (st.val[c] === UNKNOWN) { if (!assignStar(ctx, st, c)) return false; }
        }
      }
    }
    return true;
  }

  function pickCell(ctx, st) {
    var bestUi = -1, bestUnk = Infinity;
    for (var ui = 0; ui < ctx.units.length; ui++) {
      var unk = st.unitUnknown[ui];
      if (unk > 0 && unk < bestUnk) { bestUnk = unk; bestUi = ui; if (unk === 1) break; }
    }
    if (bestUi < 0) return -1;
    var cells = ctx.units[bestUi].cells;
    for (var k = 0; k < cells.length; k++) if (st.val[cells[k]] === UNKNOWN) return cells[k];
    return -1;
  }

  function initStateFromPreset(ctx, preset, queueAll) {
    var st = newState(ctx), i;
    if (queueAll) for (i = 0; i < ctx.units.length; i++) st.queue.push(i);
    if (preset) {
      for (i = 0; i < preset.length; i++) {
        if (preset[i] === STAR) { if (!assignStar(ctx, st, i)) return null; }
        else if (preset[i] === EMPTY) { if (!assignEmpty(ctx, st, i)) return null; }
      }
    }
    return st;
  }

  // ---------------------------------------------------------------- counting / solving
  function countBT(ctx, st, limit) {
    if (!propagate(ctx, st)) return 0;
    var cell = pickCell(ctx, st);
    if (cell < 0) return 1;
    var total = 0;
    for (var t = 0; t < 2; t++) {
      var c2 = cloneState(st);
      var ok = t === 0 ? assignStar(ctx, c2, cell) : assignEmpty(ctx, c2, cell);
      if (!ok) continue;
      total += countBT(ctx, c2, limit - total);
      if (total >= limit) break;
    }
    return total;
  }

  /** 유일해 검증 등: 해의 개수를 limit까지 센다. */
  function countSolutions(puzzle, opts) {
    opts = opts || {};
    var ctx = opts.ctx || prepare(puzzle);
    var limit = opts.limit || 2;
    var st = initStateFromPreset(ctx, opts.preset, true);
    if (!st) return 0;
    return countBT(ctx, st, limit);
  }

  function searchOne(ctx, st) {
    if (!propagate(ctx, st)) return null;
    var cell = pickCell(ctx, st);
    if (cell < 0) return st;
    for (var t = 0; t < 2; t++) {
      var c2 = cloneState(st);
      var ok = t === 0 ? assignStar(ctx, c2, cell) : assignEmpty(ctx, c2, cell);
      if (!ok) continue;
      var r = searchOne(ctx, c2);
      if (r) return r;
    }
    return null;
  }

  /** 첫 번째 해(별 인덱스 배열)를 반환, 해가 없으면 null. preset: 1=별, 2=빈칸 */
  function solve(puzzle, preset) {
    var ctx = prepare(puzzle);
    var st = initStateFromPreset(ctx, preset, true);
    if (!st) return null;
    var res = searchOne(ctx, st);
    if (!res) return null;
    var stars = [];
    for (var c = 0; c < ctx.n * ctx.n; c++) if (res.val[c] === STAR) stars.push(c);
    return stars;
  }

  /** 해가 규칙을 만족하는지 전면 재검증 */
  function validateSolution(puzzle, stars) {
    var n = puzzle.size, s = puzzle.stars, errors = [];
    var set = {}, i;
    for (i = 0; i < stars.length; i++) {
      var c = stars[i];
      if (!(c >= 0 && c < n * n)) { errors.push('range:' + c); continue; }
      if (set[c]) errors.push('dup:' + c);
      set[c] = true;
    }
    if (stars.length !== n * s) errors.push('count:' + stars.length + '!=' + (n * s));
    var rows = new Array(n).fill(0), cols = new Array(n).fill(0), regs = new Array(n).fill(0);
    for (var k = 0; k < n * n; k++) if (set[k]) {
      rows[Math.floor(k / n)]++; cols[k % n]++; regs[puzzle.regions[k]]++;
    }
    for (i = 0; i < n; i++) {
      if (rows[i] !== s) errors.push('row' + i + ':' + rows[i]);
      if (cols[i] !== s) errors.push('col' + i + ':' + cols[i]);
      if (regs[i] !== s) errors.push('region' + i + ':' + regs[i]);
    }
    for (var a = 0; a < stars.length; a++) for (var b = a + 1; b < stars.length; b++) {
      var ca = stars[a], cb = stars[b];
      var dr = Math.abs(Math.floor(ca / n) - Math.floor(cb / n));
      var dc = Math.abs((ca % n) - (cb % n));
      if (dr <= 1 && dc <= 1) errors.push('adjacent:' + ca + '-' + cb);
    }
    return { ok: errors.length === 0, errors: errors };
  }

  /** 구역 연결성(상하좌우) 검증 — 생성 품질 확인용 */
  function validateRegions(puzzle) {
    var n = puzzle.size, regions = puzzle.regions, errors = [];
    var sizes = new Array(n).fill(0), i;
    for (i = 0; i < n * n; i++) sizes[regions[i]]++;
    for (var g = 0; g < n; g++) {
      if (sizes[g] === 0) { errors.push('empty-region:' + g); continue; }
      var start = regions.indexOf(g);
      var seen = new Set([start]), stack = [start];
      while (stack.length) {
        var c = stack.pop(), r = Math.floor(c / n), cc = c % n;
        var nbs = [];
        if (r > 0) nbs.push(c - n); if (r < n - 1) nbs.push(c + n);
        if (cc > 0) nbs.push(c - 1); if (cc < n - 1) nbs.push(c + 1);
        for (var t = 0; t < nbs.length; t++) {
          var nb = nbs[t];
          if (regions[nb] === g && !seen.has(nb)) { seen.add(nb); stack.push(nb); }
        }
      }
      if (seen.size !== sizes[g]) errors.push('disconnected-region:' + g);
    }
    return { ok: errors.length === 0, errors: errors, sizes: sizes };
  }

  // ---------------------------------------------------------------- difficulty rating
  /**
   * T3 집중(counting) 기법: 구역 부분집합 G의 남은 별 수가 G가 걸쳐 있는 행(또는 열)이
   * 채워야 할 별 수와 같으면, 그 행(열)에서 G 바깥 구역의 미지 칸은 모두 빈칸이다.
   * 반환: 1 = 진행 있음(내부에서 propagate 완료) · 0 = 변화 없음 · -1 = 모순
   */
  function countingTech(ctx, st) {
    var n = ctx.n, s = ctx.s, total = n * n, i, c, g;
    var full = 1 << n;
    var regRow = new Int32Array(n), regCol = new Int32Array(n), regNeed = new Int32Array(n);
    for (g = 0; g < n; g++) regNeed[g] = s - st.unitStars[2 * n + g];
    for (c = 0; c < total; c++) if (st.val[c] === UNKNOWN) {
      g = ctx.regions[c];
      regRow[g] |= 1 << Math.floor(c / n);
      regCol[g] |= 1 << (c % n);
    }
    var rowNeed = new Int32Array(n), colNeed = new Int32Array(n);
    for (i = 0; i < n; i++) { rowNeed[i] = s - st.unitStars[i]; colNeed[i] = s - st.unitStars[n + i]; }
    var subRow = new Int32Array(full), subCol = new Int32Array(full), subNeed = new Int32Array(full);
    var progress = false;
    for (var mask = 1; mask < full; mask++) {
      var lsb = mask & -mask, idx = 31 - Math.clz32(lsb), rest = mask ^ lsb;
      subRow[mask] = subRow[rest] | regRow[idx];
      subCol[mask] = subCol[rest] | regCol[idx];
      subNeed[mask] = subNeed[rest] + regNeed[idx];
      var rm = subRow[mask], cm = subCol[mask], rn = 0, cn = 0, anyR = false, anyC = false;
      for (i = 0; i < n; i++) {
        if (rm & (1 << i)) { rn += rowNeed[i]; anyR = true; }
        if (cm & (1 << i)) { cn += colNeed[i]; anyC = true; }
      }
      if (anyR && rn === subNeed[mask] && rn > 0) {
        for (c = 0; c < total; c++) if (st.val[c] === UNKNOWN && (rm & (1 << Math.floor(c / n))) && !(mask & (1 << ctx.regions[c]))) {
          if (!assignEmpty(ctx, st, c)) return -1;
          progress = true;
        }
      }
      if (anyC && cn === subNeed[mask] && cn > 0) {
        for (c = 0; c < total; c++) if (st.val[c] === UNKNOWN && (cm & (1 << (c % n))) && !(mask & (1 << ctx.regions[c]))) {
          if (!assignEmpty(ctx, st, c)) return -1;
          progress = true;
        }
      }
    }
    if (progress) return propagate(ctx, st) ? 1 : -1;
    return 0;
  }

  /**
   * 논리 난이도 추정:
   *  - 전파(단일 후보·완성 유닛) + 집중(counting) 기법만으로 풀리면 guesses 0
   *  - "한 칸 가정 → 전파 → 모순" 되짚기로 확정되는 칸마다 guesses +1
   *  - 그런 되짚기로도 막히면 solvedByLogic:false
   */
  function rate(puzzle, ctx) {
    ctx = ctx || prepare(puzzle);
    var total = ctx.n * ctx.n;
    var st = newState(ctx), i;
    for (i = 0; i < ctx.units.length; i++) st.queue.push(i);
    if (!propagate(ctx, st)) return { valid: false, guesses: 0, solvedByLogic: false };
    var guesses = 0, guard = 0;
    while (guard++ < 1000) {
      // 집중(counting) 기법을 더 진행되지 않을 때까지 적용
      var ct;
      do { ct = countingTech(ctx, st); if (ct < 0) return { valid: false, guesses: guesses, solvedByLogic: false }; } while (ct > 0);
      if (pickCell(ctx, st) < 0) return { valid: true, guesses: guesses, solvedByLogic: true, remaining: 0 };
      var progressed = false;
      for (var c = 0; c < total && !progressed; c++) {
        if (st.val[c] !== UNKNOWN) continue;
        var starOk = false, emptyOk = false;
        var c2 = cloneState(st); if (assignStar(ctx, c2, c) && propagate(ctx, c2)) starOk = true;
        c2 = cloneState(st); if (assignEmpty(ctx, c2, c) && propagate(ctx, c2)) emptyOk = true;
        if (starOk && !emptyOk) { assignStar(ctx, st, c); propagate(ctx, st); guesses++; progressed = true; }
        else if (!starOk && emptyOk) { assignEmpty(ctx, st, c); propagate(ctx, st); guesses++; progressed = true; }
        else if (!starOk && !emptyOk) return { valid: false, guesses: guesses, solvedByLogic: false };
      }
      if (!progressed) {
        var unknown = 0;
        for (var k = 0; k < total; k++) if (st.val[k] === UNKNOWN) unknown++;
        return { valid: true, guesses: guesses, solvedByLogic: false, remaining: unknown };
      }
    }
    return { valid: false, guesses: guesses, solvedByLogic: false };
  }

  // ---------------------------------------------------------------- generator
  function randomSolutionPlacement(n, s, rng) {
    var cols = new Int32Array(n);
    var stars = [];
    var prev = [];
    function rec(row) {
      if (row === n) {
        for (var c0 = 0; c0 < n; c0++) if (cols[c0] !== s) return false;
        return true;
      }
      var cand = [];
      for (var c = 0; c < n; c++) {
        if (cols[c] >= s) continue;
        if (s - cols[c] - 1 > n - row - 1) continue; // 남은 행으로 채울 수 없는 열 제외
        var adj = false;
        for (var p = 0; p < prev.length; p++) if (Math.abs(prev[p] - c) <= 1) { adj = true; break; }
        if (adj) continue;
        cand.push(c);
      }
      shuffle(cand, rng);
      var i, j;
      if (s === 1) {
        for (i = 0; i < cand.length; i++) {
          var cc = cand[i];
          cols[cc]++; prev = [cc]; stars.push(row * n + cc);
          if (rec(row + 1)) return true;
          stars.pop(); prev = []; cols[cc]--;
        }
        return false;
      }
      for (i = 0; i < cand.length; i++) for (j = i + 1; j < cand.length; j++) {
        var a = cand[i], b = cand[j];
        if (Math.abs(a - b) <= 1) continue;
        cols[a]++; cols[b]++; prev = [a, b]; stars.push(row * n + a, row * n + b);
        if (rec(row + 1)) return true;
        stars.pop(); stars.pop(); prev = []; cols[b]--; cols[a]--;
      }
      return false;
    }
    return rec(0) ? stars : null;
  }

  /** 별 씨앗마다 하나씩 멀티소스 BFS → 별 1개씩 든 연결 미니 구역 */
  function voronoiMini(n, starCells, rng) {
    var total = n * n;
    var mini = new Int8Array(total).fill(-1);
    var seeds = starCells.slice();
    shuffle(seeds, rng);
    var q = [];
    for (var k = 0; k < seeds.length; k++) { mini[seeds[k]] = k; q.push(seeds[k]); }
    var head = 0;
    while (head < q.length) {
      var cell = q[head++], r = Math.floor(cell / n), c = cell % n, nbs = [];
      if (r > 0) nbs.push(cell - n);
      if (r < n - 1) nbs.push(cell + n);
      if (c > 0) nbs.push(cell - 1);
      if (c < n - 1) nbs.push(cell + 1);
      shuffle(nbs, rng);
      for (var t = 0; t < nbs.length; t++) if (mini[nbs[t]] === -1) { mini[nbs[t]] = mini[cell]; q.push(nbs[t]); }
    }
    return { mini: Array.from(mini), seeds: seeds };
  }

  /** 인접한 미니 구역끼리 짝지어 "별 2개 구역" N개로 병합 (랜덤 그리디 + 재시도) */
  function pairMinis(mini, n, seedCount, rng) {
    var adj = [], i;
    for (i = 0; i < seedCount; i++) adj.push(new Set());
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
      var a = mini[r * n + c];
      if (r + 1 < n) { var b1 = mini[(r + 1) * n + c]; if (a !== b1) { adj[a].add(b1); adj[b1].add(a); } }
      if (c + 1 < n) { var b2 = mini[r * n + c + 1]; if (a !== b2) { adj[a].add(b2); adj[b2].add(a); } }
    }
    for (var attempt = 0; attempt < 400; attempt++) {
      var order = [], k;
      for (k = 0; k < seedCount; k++) order.push(k);
      shuffle(order, rng);
      var mate = new Int8Array(seedCount).fill(-1), ok = true;
      for (k = 0; k < seedCount; k++) {
        var x = order[k];
        if (mate[x] !== -1) continue;
        var opts = [];
        adj[x].forEach(function (y) { if (mate[y] === -1) opts.push(y); });
        if (!opts.length) { ok = false; break; }
        var y = opts[Math.floor(rng() * opts.length)];
        mate[x] = y; mate[y] = x;
      }
      if (ok) return mate;
    }
    return null;
  }

  function regionSizesOk(regions, n, s, minFactor, maxFactor) {
    var sizes = new Array(n).fill(0), i;
    for (i = 0; i < n * n; i++) sizes[regions[i]]++;
    var minSize = Math.max(s + 1, Math.floor((n * n / n) * (minFactor || 0.5)));
    var maxSize = Math.ceil((n * n / n) * (maxFactor || 2.4));
    for (i = 0; i < n; i++) if (sizes[i] < minSize || sizes[i] > maxSize) return false;
    return true;
  }

  /** 구역 A에서 셀 하나를 뺀 나머지가 여전히 상하좌우로 연결돼 있는지 */
  function connectedWithout(regions, n, cell) {
    var g = regions[cell], r = Math.floor(cell / n), c = cell % n, cands = [];
    if (r > 0 && regions[cell - n] === g) cands.push(cell - n);
    if (r < n - 1 && regions[cell + n] === g) cands.push(cell + n);
    if (c > 0 && regions[cell - 1] === g) cands.push(cell - 1);
    if (c < n - 1 && regions[cell + 1] === g) cands.push(cell + 1);
    if (!cands.length) return false;
    var start = cands[0], seen = new Set([start]), stack = [start], count = 1;
    while (stack.length) {
      var x = stack.pop(), xr = Math.floor(x / n), xc = x % n;
      var nb = [];
      if (xr > 0) nb.push(x - n); if (xr < n - 1) nb.push(x + n);
      if (xc > 0) nb.push(x - 1); if (xc < n - 1) nb.push(x + 1);
      for (var k = 0; k < nb.length; k++) {
        var y = nb[k];
        if (y !== cell && regions[y] === g && !seen.has(y)) { seen.add(y); stack.push(y); count++; }
      }
    }
    // 원래 구역 크기에서 1을 뺀 것과 같아야 함
    var size = 0;
    for (var i = 0; i < n * n; i++) if (regions[i] === g) size++;
    return count === size - 1;
  }

  /** 해를 최대 limit개까지 열거 (유일해 확인·빈도 기반 조정용) */
  function enumerateSolutions(puzzle, limit) {
    var ctx = prepare(puzzle);
    var st = initStateFromPreset(ctx, null, true);
    var out = [];
    function dfs(s) {
      if (!propagate(ctx, s)) return;
      var cell = pickCell(ctx, s);
      if (cell < 0) {
        var stars = [];
        for (var c = 0; c < ctx.n * ctx.n; c++) if (s.val[c] === STAR) stars.push(c);
        out.push(stars);
        return;
      }
      for (var t = 0; t < 2 && out.length < limit; t++) {
        var c2 = cloneState(s);
        var ok = t === 0 ? assignStar(ctx, c2, cell) : assignEmpty(ctx, c2, cell);
        if (ok) dfs(c2);
      }
    }
    dfs(st);
    return out;
  }

  /**
   * 유일해 지역 조정(local search): 해를 열거해 빈도가 높은 "대체 해의 별" 셀을
   * 이웃 구역으로 옮겨가며 해 개수를 줄인다. 별 셀은 옮기지 않으므로 목표 해는 항상 유효하다.
   */
  function tuneToUnique(n, s, regionsIn, solStars, rng, opts) {
    opts = opts || {};
    var total = n * n, i;
    var regions = Int8Array.from(regionsIn);
    var isStar = new Uint8Array(total);
    for (i = 0; i < solStars.length; i++) isStar[solStars[i]] = 1;
    var sizes = new Array(n).fill(0);
    for (i = 0; i < total; i++) sizes[regions[i]]++;
    var avg = total / n;
    var minSize = Math.max(s + 1, Math.floor(avg * (opts.minFactor != null ? opts.minFactor : 0.5)));
    var maxSize = Math.ceil(avg * (opts.maxFactor != null ? opts.maxFactor : 2.4));
    var maxSteps = opts.maxSteps || 300;
    var probe = opts.probe || 120;
    var cur = countSolutions({ size: n, stars: s, regions: Array.from(regions) }, { limit: 2 });
    if (cur === 1) return regions;
    for (var step = 0; step < maxSteps && cur > 1; step++) {
      // 1) 해를 probe개까지 열거해 셀 빈도 계산
      var sols = enumerateSolutions({ size: n, stars: s, regions: Array.from(regions) }, probe);
      if (sols.length === 1) return regions; // (방어적)
      var freq = new Int32Array(total);
      for (var si = 0; si < sols.length; si++) for (var sj = 0; sj < sols[si].length; sj++) freq[sols[si][sj]]++;
      // 2) 이동 가능한 경계 셀 후보를 모아 빈도 상위에서 고른다
      var cands = [];
      for (var c = 0; c < total; c++) {
        if (isStar[c] || freq[c] === 0) continue;
        var A = regions[c];
        if (sizes[A] - 1 < minSize) continue;
        var r = Math.floor(c / n), cc = c % n, ns = [];
        if (r > 0 && regions[c - n] !== A) ns.push(c - n);
        if (r < n - 1 && regions[c + n] !== A) ns.push(c + n);
        if (cc > 0 && regions[c - 1] !== A) ns.push(c - 1);
        if (cc < n - 1 && regions[c + 1] !== A) ns.push(c + 1);
        ns = ns.filter(function (x) { return sizes[regions[x]] + 1 <= maxSize; });
        if (!ns.length) continue;
        cands.push({ c: c, f: freq[c], ns: ns });
      }
      if (!cands.length) break;
      shuffle(cands, rng);
      cands.sort(function (a, b) { return b.f - a.f; });
      var moved = false;
      var topK = Math.min(cands.length, 6);
      for (var ci = 0; ci < topK && !moved; ci++) {
        var cand = cands[ci];
        if (!connectedWithout(regions, n, cand.c)) continue;
        var B = regions[cand.ns[Math.floor(rng() * cand.ns.length)]];
        var A2 = regions[cand.c];
        regions[cand.c] = B; sizes[A2]--; sizes[B]++;
        var nc = countSolutions({ size: n, stars: s, regions: Array.from(regions) }, { limit: cur });
        if (nc < cur || (nc === cur && rng() < 0.25)) { cur = nc; moved = true; }
        else { regions[cand.c] = A2; sizes[A2]++; sizes[B]--; }
      }
      if (!moved) break;
    }
    return cur === 1 ? regions : null;
  }

  /**
   * generatePuzzle({size, stars, seed, maxTries, minGuesses, maxGuesses, minFactor, maxFactor})
   * → {size, stars, regions, solution, diff, attempts} | null
   */
  function generatePuzzle(opts) {
    var n = opts.size, s = opts.stars;
    var rng = makeRng(opts.seed || 1);
    var maxTries = opts.maxTries || 60;
    var attempt, k;
    for (attempt = 0; attempt < maxTries; attempt++) {
      var sol = randomSolutionPlacement(n, s, rng);
      if (!sol) continue;
      sol.sort(function (a, b) { return a - b; });
      for (k = 0; k < 6; k++) {
        var vor = voronoiMini(n, sol, rng);
        var mini = vor.mini, regions;
        if (s === 1) {
          regions = mini;
        } else {
          var mate = pairMinis(mini, n, vor.seeds.length, rng);
          if (!mate) continue;
          var idOf = new Int8Array(vor.seeds.length).fill(-1), g = 0, i;
          for (i = 0; i < vor.seeds.length; i++) if (idOf[i] === -1) { idOf[i] = g; idOf[mate[i]] = g; g++; }
          regions = mini.map(function (m) { return idOf[m]; });
        }
        // 유일해가 될 때까지 구역 경계를 조정
        var tuned = tuneToUnique(n, s, regions, sol, rng, {
          minFactor: opts.minFactor, maxFactor: opts.maxFactor,
          maxSteps: opts.maxSteps || 300, probe: opts.probe || 120
        });
        if (!tuned) continue;
        var regionsArr = Array.from(tuned);
        var puzzle = { size: n, stars: s, regions: regionsArr };
        if (!validateSolution(puzzle, sol).ok) continue;
        if (!validateRegions(puzzle).ok) continue;
        var cnt = countSolutions(puzzle, { limit: 2 });
        if (cnt !== 1) continue;
        var d = rate(puzzle);
        if (!d.valid) continue;
        if (opts.minGuesses != null && d.guesses < opts.minGuesses) continue;
        if (opts.maxGuesses != null && d.guesses > opts.maxGuesses) continue;
        if (opts.requireLogic && !d.solvedByLogic) continue;
        return { size: n, stars: s, regions: regionsArr, solution: sol, diff: d, attempts: attempt + 1 };
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- board evaluation (게임 판정)
  /**
   * marks: 0=빈칸, 1=★, 2=×  (길이 n*n)
   * → { win, conflict:[cell..], rowCounts, colCounts, regionCounts, rowOver, colOver, regionOver }
   */
  function evaluateBoard(puzzle, marks) {
    var n = puzzle.size, s = puzzle.stars, total = n * n;
    var rowCounts = new Array(n).fill(0), colCounts = new Array(n).fill(0), regCounts = new Array(n).fill(0);
    var c;
    for (c = 0; c < total; c++) if (marks[c] === STAR) {
      rowCounts[Math.floor(c / n)]++; colCounts[c % n]++; regCounts[puzzle.regions[c]]++;
    }
    var conflict = new Set();
    for (c = 0; c < total; c++) if (marks[c] === STAR) {
      var r = Math.floor(c / n), cc = c % n;
      if (rowCounts[r] > s || colCounts[cc] > s || regCounts[puzzle.regions[c]] > s) conflict.add(c);
      for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var nr = r + dr, nc = cc + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        if (marks[nr * n + nc] === STAR) conflict.add(c);
      }
    }
    var win = conflict.size === 0;
    if (win) for (var i = 0; i < n; i++) if (rowCounts[i] !== s || colCounts[i] !== s || regCounts[i] !== s) { win = false; break; }
    return {
      win: win, conflict: Array.from(conflict).sort(function (a, b) { return a - b; }),
      rowCounts: rowCounts, colCounts: colCounts, regionCounts: regCounts
    };
  }

  // ---------------------------------------------------------------- hint
  /**
   * 플레이어 현재 표시(marks)에서 논리적으로 확정되는 다음 한 수를 찾는다.
   * → { cell, action:'place-star'|'mark-x', kind, text } | null
   */
  function findHint(puzzle, marks) {
    var ctx = prepare(puzzle);
    var n = ctx.n, total = n * n, c;
    var sol = solve(puzzle);
    if (!sol) return null;
    var solSet = new Set(sol);

    // 1) 정답이 아닌 별 → ×로 교정
    for (c = 0; c < total; c++) if (marks[c] === STAR && !solSet.has(c)) {
      return { cell: c, action: 'mark-x', kind: 'wrong-star', text: '앗, 이 별은 함정이었어! ×표시로 바꿨어.' };
    }
    // 2) 정답 별을 ×로 지운 경우 → 별로 교정
    for (c = 0; c < total; c++) if (marks[c] === EMPTY && solSet.has(c)) {
      return { cell: c, action: 'place-star', kind: 'missed-star', text: '이 칸은 별이 들어가야 해! 별을 놓았어.' };
    }
    // 3) 플레이어 표시에서 전파
    var st = newState(ctx), i;
    for (i = 0; i < ctx.units.length; i++) st.queue.push(i);
    var ok = true;
    for (c = 0; c < total && ok; c++) {
      if (marks[c] === STAR) ok = assignStar(ctx, st, c);
      else if (marks[c] === EMPTY) ok = assignEmpty(ctx, st, c);
    }
    if (ok) ok = propagate(ctx, st);
    if (ok) {
      var ct = countingTech(ctx, st);
      if (ct < 0) ok = false;
    }
    if (ok) {
      // 3a) 전파·집중 기법이 바로 확정한 칸
      for (c = 0; c < total; c++) {
        if (marks[c] !== UNKNOWN) continue;
        if (st.val[c] === STAR) return { cell: c, action: 'place-star', kind: 'forced-star', text: '이 줄에 남은 자리가 여기뿐이야! 별을 놓았어.' };
        if (st.val[c] === EMPTY) return { cell: c, action: 'mark-x', kind: 'forced-x', text: '이 줄은 별이 다 찼어! 여기는 ×.' };
      }
      // 3b) 한 칸 가정 → 모순으로 확정되는 칸
      for (c = 0; c < total; c++) {
        if (st.val[c] !== UNKNOWN) continue;
        var c2 = cloneState(st), starOk = false, emptyOk = false;
        if (assignStar(ctx, c2, c) && propagate(ctx, c2)) starOk = true;
        c2 = cloneState(st);
        if (assignEmpty(ctx, c2, c) && propagate(ctx, c2)) emptyOk = true;
        if (starOk && !emptyOk) return { cell: c, action: 'place-star', kind: 'deduced-star', text: '여길 비우면 규칙이 깨져! 별은 여기야.' };
        if (!starOk && emptyOk) return { cell: c, action: 'mark-x', kind: 'deduced-x', text: '여기에 별을 놓으면 규칙이 깨져! ×표시할게.' };
      }
    }
    // 4) 논리 전파로 안 나오면 정답 별 하나 공개
    var best = -1, bestScore = -1;
    for (i = 0; i < sol.length; i++) {
      c = sol[i];
      if (marks[c] === STAR) continue;
      var r = Math.floor(c / n), cc = c % n;
      // 점수: 자기 줄·열·구역에 놓인 별이 적을수록 우선(빈 곳부터 열어 주기)
      var score = 0;
      if (st && st.unitStars) score = (3 * ctx.s) - (st.unitStars[r] + st.unitStars[n + cc] + st.unitStars[2 * n + puzzle.regions[c]]);
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (best >= 0) return { cell: best, action: 'place-star', kind: 'reveal', text: '정답 별 하나를 살짝 알려줄게!' };
    return null;
  }

  // ---------------------------------------------------------------- daily puzzle (날짜 시드 결정적 생성)
  /** YYYY-MM-DD 날짜 문자열을 결정적 32비트 양의 정수 시드로 변환 (FNV-1a) */
  function dateToSeed(dateStr, salt) {
    var key = 'starcat-daily:' + String(dateStr || '') + (salt ? ':' + salt : '');
    var h = 2166136261 >>> 0;
    for (var i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  /**
   * 날짜 문자열(YYYY-MM-DD)로 결정적 일일 퍼즐을 생성한다.
   * 기존 generatePuzzle 을 재사용하며, countSolutions(limit:2) === 1 유일해 검증 통과분만 반환.
   */
  function generateDailyPuzzle(dateStr, opts) {
    opts = opts || {};
    var day = String(dateStr || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
    var size = opts.size || 6;
    var stars = opts.stars || 1;
    var baseSeed = dateToSeed(day, opts.salt || '');
    var tries = [
      { seed: baseSeed, requireLogic: true, maxTries: 32, maxSteps: 180, probe: 80 },
      { seed: ((baseSeed + 1009) >>> 0) || 1, requireLogic: false, maxTries: 32, maxSteps: 220, probe: 90 }
    ];
    for (var t = 0; t < tries.length; t++) {
      var cfg = tries[t];
      var res = generatePuzzle({
        size: size,
        stars: stars,
        seed: cfg.seed,
        maxTries: cfg.maxTries,
        maxSteps: cfg.maxSteps,
        probe: cfg.probe,
        requireLogic: cfg.requireLogic
      });
      if (!res) continue;
      if (!validateSolution(res, res.solution).ok) continue;
      if (!validateRegions(res).ok) continue;
      if (countSolutions(res, { limit: 2 }) !== 1) continue;
      return {
        id: 'daily-' + day,
        no: 0,
        tier: size <= 5 ? 1 : (size === 6 ? 2 : (size === 8 ? 3 : 4)),
        size: res.size,
        stars: res.stars,
        regions: res.regions,
        solution: res.solution,
        diff: res.diff,
        seed: cfg.seed,
        date: day,
        isDaily: true
      };
    }
    return null;
  }

  return {
    UNKNOWN: UNKNOWN, STAR: STAR, EMPTY: EMPTY,
    makeRng: makeRng,
    dateToSeed: dateToSeed,
    generateDailyPuzzle: generateDailyPuzzle,
    prepare: prepare,
    countSolutions: countSolutions,
    solve: solve,
    validateSolution: validateSolution,
    validateRegions: validateRegions,
    rate: rate,
    generatePuzzle: generatePuzzle,
    evaluateBoard: evaluateBoard,
    findHint: findHint,
    enumerateSolutions: enumerateSolutions,
    _internals: {
      randomSolutionPlacement: randomSolutionPlacement,
      voronoiMini: voronoiMini,
      pairMinis: pairMinis,
      regionSizesOk: regionSizesOk
    }
  };
});
