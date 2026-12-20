/* ═══════════════════════════════════════════════════════════════
   스타캣 StarCat — 앱 로직 (홈 · 별지도 · 도감 · 퍼즐 보드 · 힌트 · 저장)
   의존: engine.js(StarCatEngine) · puzzles.js(window.STARCAT_PUZZLES)
        constellations.js(StarCatCats) · ads.js(StarCatAds)
        telemetry.js(StarCatTelemetry) · remote-data.js(StarCatRemote)
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var Engine = window.StarCatEngine;
  var PUZZLES = window.STARCAT_PUZZLES;
  var Cats = window.StarCatCats;
  var Ads = window.StarCatAds;
  var Telemetry = window.StarCatTelemetry;
  var Remote = window.StarCatRemote;
  var Icons = window.StarCatIcons;
  function ico(name, cls) { return Icons ? Icons.svg(name, cls) : ''; }
  var APP_VERSION = '0.4.1'; // v0.4.1: 보드 × → 작은 냥이 발자국(자동/수동 구분) · 핵심 규칙 배지 별 대비

  /* ═══════════ v0.3.0 밸런스 상수 (수치 조정은 이 블록만 수정) ═══════════
   * 하트: 최대 9(고양이 목숨 9개) · 오답/충돌 확정 1회당 -1 · 1~5판 면제 · 30분마다 +1 자동회복
   *       · 보상형 광고(목업) +2 · 자정(날짜 변경) 시 가득 리셋
   * 별가루 소비처: 힌트권 20 · 하트 가득 회복 30 (SHOP_ITEMS 배열에 항목 추가만으로 확장)
   * 자동 ×: 기본 ON (별 배치 시 같은 행·열·구역이 다 차면 + 주변 8칸 자동 ×) */
  var BALANCE = {
    hearts: { max: 9, exemptThroughStage: 5, recoverMinutes: 30, adReward: 2, midnightReset: true }, // v0.4.0: 고양이 목숨 9개
    dustShop: { hintTicketCost: 20, heartRefillCost: 30 },
    autoXDefault: true
  };
  var DAILY_CACHE_KEY = 'starcat.daily.v1';
  function track(name, props) { if (Telemetry) Telemetry.track(name, props); }

  var UNKNOWN = 0, STAR = 1, EMPTY = 2;
  var SAVE_KEY = 'starcat.save.v1';
  var TIERS = [
    { id: 1, icon: 'moon', name: '아기별', meta: '4×4~5×5 · 1★' },
    { id: 2, icon: 'halfMoon', name: '초승달', meta: '6×6 · 1★' },
    { id: 3, icon: 'fullMoon', name: '보름달', meta: '8×8 · 2★' },
    { id: 4, icon: 'galaxy', name: '은하수', meta: '10×10 · 2★' }
  ];
  var REGION_COLORS = ['#8ec5ff', '#ff9ec4', '#b9a7ff', '#7fe3c4', '#ffe07a', '#ff9a6e', '#ff8ae0', '#a6e06a', '#c0d4ff', '#7fd9e8'];
  // 스테이지 1 따라-누르기 튜토리얼 말풍선 (v0.3.0: 4×4 1판 정답 개수에 맞춰 동적 생성)
  function tutorialSteps() {
    var total = PUZZLES[0] ? PUZZLES[0].solution.length : 4;
    var steps = [
      '반짝이는 칸을 눌러 첫 번째 별을 놓아 보세요!',
      '잘했어요! 별이 놓인 줄과 옆 칸엔 ×가 자동으로 쳐져요.',
      '규칙은 딱 하나 — 가로·세로·색깔 구역마다 별 1개씩! 대각선도 닿으면 안 돼요.'
    ];
    while (steps.length < total - 1) steps.push('좋아요! 별끼리 닿지 않게 하나만 더 놓아 보세요.');
    steps.push('마지막 별! 이 칸을 누르면 스테이지 1 성공이에요!');
    return steps.slice(0, total);
  }

  function $(id) { return document.getElementById(id); }

  // ───────────────────────────── 저장 ─────────────────────────────
  function isPlainObj(v) { return !!(v && typeof v === 'object' && !Array.isArray(v)); }
  function clampInt(v, min, max, fb) {
    var n = typeof v === 'number' && isFinite(v) ? Math.floor(v) : fb;
    if (min != null && n < min) n = min;
    if (max != null && n > max) n = max;
    return n;
  }
  function defaultSave() {
    return { v: 1, cleared: {}, twinkle: {}, dailyCleared: {}, starDust: 0, hintTickets: 0, hearts: { count: BALANCE.hearts.max, updatedAt: 0, resetDate: '' }, streak: { count: 0, last: '' }, settings: { sound: true, bgm: true, sfx: true, autoX: BALANCE.autoXDefault }, stats: { plays: 0, hints: 0 }, tutorialDone: false };
  }
  function normalizeSave(s) {
    var d = defaultSave();
    s = isPlainObj(s) ? s : {};
    var cleared = {}, k, rec;
    if (isPlainObj(s.cleared)) {
      for (k in s.cleared) {
        if (!Object.prototype.hasOwnProperty.call(s.cleared, k)) continue;
        rec = s.cleared[k];
        if (isPlainObj(rec)) {
          cleared[k] = {
            rating: clampInt(rec.rating, 1, 3, 1),
            timeSec: clampInt(rec.timeSec, 0, 86400, 0),
            hints: clampInt(rec.hints, 0, 999, 0),
            at: typeof rec.at === 'string' ? rec.at.slice(0, 20) : ''
          };
        }
      }
    }
    var twinkle = {};
    if (isPlainObj(s.twinkle)) {
      for (k in s.twinkle) {
        if (!Object.prototype.hasOwnProperty.call(s.twinkle, k)) continue;
        var tw = clampInt(s.twinkle[k], 0, 2, 0);
        if (tw > 0) twinkle[k] = tw;
      }
    }
    var dailyCleared = {};
    if (isPlainObj(s.dailyCleared)) {
      for (k in s.dailyCleared) {
        if (!Object.prototype.hasOwnProperty.call(s.dailyCleared, k)) continue;
        rec = s.dailyCleared[k];
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isPlainObj(rec)) {
          dailyCleared[k] = {
            rating: clampInt(rec.rating, 1, 3, 1),
            timeSec: clampInt(rec.timeSec, 0, 86400, 0),
            hints: clampInt(rec.hints, 0, 999, 0),
            seed: clampInt(rec.seed, 0, 4294967295, 0)
          };
        }
      }
    }
    var streakIn = isPlainObj(s.streak) ? s.streak : d.streak;
    var statsIn = isPlainObj(s.stats) ? s.stats : d.stats;
    var heartsIn = isPlainObj(s.hearts) ? s.hearts : d.hearts; // v0.2.0 이하 save: 하트 가득으로 시작
    var settingsIn = isPlainObj(s.settings) ? s.settings : {};
    var bgmS = typeof settingsIn.bgm === 'boolean' ? settingsIn.bgm : (typeof settingsIn.sound === 'boolean' ? settingsIn.sound : true);
    var sfxS = typeof settingsIn.sfx === 'boolean' ? settingsIn.sfx : (typeof settingsIn.sound === 'boolean' ? settingsIn.sound : true);
    return {
      v: 1,
      cleared: cleared,
      twinkle: twinkle,
      dailyCleared: dailyCleared,
      starDust: clampInt(s.starDust, 0, 9999999, 0),
      hintTickets: clampInt(s.hintTickets, 0, 9999, 0),
      hearts: {
        count: clampInt(heartsIn.count, 0, BALANCE.hearts.max, BALANCE.hearts.max),
        updatedAt: clampInt(heartsIn.updatedAt, 0, 4102444800000, 0),
        resetDate: typeof heartsIn.resetDate === 'string' ? heartsIn.resetDate.slice(0, 10) : ''
      },
      streak: { count: clampInt(streakIn.count, 0, 99999, 0), last: typeof streakIn.last === 'string' ? streakIn.last.slice(0, 20) : '' },
      settings: { sound: bgmS || sfxS, bgm: bgmS, sfx: sfxS, autoX: typeof settingsIn.autoX === 'boolean' ? settingsIn.autoX : BALANCE.autoXDefault },
      stats: { plays: clampInt(statsIn.plays, 0, 9999999, 0), hints: clampInt(statsIn.hints, 0, 9999999, 0) },
      tutorialDone: !!s.tutorialDone
    };
  }
  var save;
  try { save = normalizeSave(JSON.parse(localStorage.getItem(SAVE_KEY) || 'null')); }
  catch (e) { save = defaultSave(); }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 저장소 차단 환경 무시 */ } }

  // ── 진행 데이터 base64 내보내기 / 불러오기 (JSON 파싱 전용, innerHTML 금지) ──
  function toBase64Utf8(str) {
    if (typeof TextEncoder === 'function') {
      var bytes = new TextEncoder().encode(str), bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    }
    return btoa(unescape(encodeURIComponent(str)));
  }
  function fromBase64Utf8(b64) {
    var bin = atob(b64);
    if (typeof TextDecoder === 'function') {
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    return decodeURIComponent(escape(bin));
  }
  function encodeSaveCode(s) {
    var payload = { app: 'starcat', v: 1, exportedAt: new Date().toISOString(), save: normalizeSave(s) };
    return 'SC1:' + toBase64Utf8(JSON.stringify(payload));
  }
  function decodeAndValidateSaveCode(rawCode) {
    if (typeof rawCode !== 'string') return { ok: false, error: '코드를 입력해 주세요.' };
    var cleaned = rawCode.replace(/\s+/g, '');
    if (!cleaned) return { ok: false, error: '백업 코드를 붙여넣어 주세요.' };
    if (cleaned.length > 100000) return { ok: false, error: '코드 길이가 너무 깁니다.' };
    if (cleaned.indexOf('SC1:') === 0) cleaned = cleaned.slice(4);
    if (!/^[A-Za-z0-9+/=_-]+$/.test(cleaned)) {
      return { ok: false, error: '올바른 base64 형식이 아닙니다. 코드가 잘리지 않았는지 확인해 주세요.' };
    }
    var jsonStr;
    try { jsonStr = fromBase64Utf8(cleaned.replace(/-/g, '+').replace(/_/g, '/')); }
    catch (e) { return { ok: false, error: '백업 코드를 해석할 수 없어요. 공백이나 빠진 글자를 확인해 주세요.' }; }
    var parsed;
    try { parsed = JSON.parse(jsonStr); }
    catch (e) { return { ok: false, error: '손상된 백업 데이터(JSON 오류)예요.' }; }
    if (!isPlainObj(parsed)) return { ok: false, error: '지원하지 않는 백업 형식이에요.' };
    var body = parsed;
    if (parsed.app !== undefined || parsed.save !== undefined) {
      if (parsed.app !== 'starcat' || !isPlainObj(parsed.save)) {
        return { ok: false, error: '스타캣 백업 코드가 아닙니다.' };
      }
      body = parsed.save;
    }
    var hasKnown = (body.v === 1) || isPlainObj(body.cleared) || isPlainObj(body.twinkle) || typeof body.starDust === 'number';
    if (!hasKnown) return { ok: false, error: '진행 데이터가 들어 있지 않은 코드예요.' };
    if (body.cleared !== undefined && !isPlainObj(body.cleared)) return { ok: false, error: '클리어 기록 형식이 올바르지 않아요.' };
    if (body.twinkle !== undefined && !isPlainObj(body.twinkle)) return { ok: false, error: '도감 기록 형식이 올바르지 않아요.' };
    if (body.starDust !== undefined && (typeof body.starDust !== 'number' || !isFinite(body.starDust) || body.starDust < 0)) {
      return { ok: false, error: '별가루 값이 올바르지 않아요.' };
    }
    return { ok: true, save: normalizeSave(body) };
  }

  function dateStr(d) {
    var m = ('0' + (d.getMonth() + 1)).slice(-2), day = ('0' + d.getDate()).slice(-2);
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function touchStreak() {
    var now = new Date(), today = dateStr(now);
    var y = new Date(now.getTime() - 86400000), yest = dateStr(y);
    if (save.streak.last === today) { /* 오늘 이미 */ }
    else if (save.streak.last === yest) save.streak.count = (save.streak.count || 0) + 1;
    else save.streak.count = 1;
    save.streak.last = today;
  }
  function unlockedCats() { var n = 0; for (var i = 0; i < Cats.list.length; i++) if ((save.twinkle[i] || 0) >= 1) n++; return n; }

  // ───────────────────────────── v0.3.0 하트 시스템 ─────────────────────────────
  // 최대 BALANCE.hearts.max · 오답/충돌 확정 시 -1 (1~5판 면제) · 시간 자동회복 · 광고 목업 · 자정 리셋
  function heartsExempt(puzzle) {
    return !!(puzzle && !puzzle.isDaily && typeof puzzle.no === 'number' && puzzle.no <= BALANCE.hearts.exemptThroughStage);
  }
  function syncHearts(nowMs) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var today = dateStr(new Date(now));
    var h = save.hearts, changed = false;
    if (BALANCE.hearts.midnightReset && h.resetDate && h.resetDate !== today) {
      h.count = BALANCE.hearts.max; h.updatedAt = now; changed = true; // 자정 리셋
    }
    if (h.resetDate !== today) { h.resetDate = today; changed = true; }
    if (!h.updatedAt) { h.updatedAt = now; changed = true; }
    if (h.count < BALANCE.hearts.max) {
      var interval = BALANCE.hearts.recoverMinutes * 60000;
      var gained = Math.floor((now - h.updatedAt) / interval);
      if (gained > 0) {
        h.count = Math.min(BALANCE.hearts.max, h.count + gained);
        h.updatedAt = h.count >= BALANCE.hearts.max ? now : h.updatedAt + gained * interval;
        changed = true;
      }
    } else if (h.updatedAt !== now) { h.updatedAt = now; }
    if (changed) persist();
    return h.count;
  }
  function nextHeartInMin() {
    if (save.hearts.count >= BALANCE.hearts.max) return 0;
    var interval = BALANCE.hearts.recoverMinutes * 60000;
    var remain = save.hearts.updatedAt + interval - Date.now();
    return Math.max(1, Math.ceil(remain / 60000));
  }
  function heartsHtml() {
    // v0.4.0 컴팩트 HUD: 하트 9개 나열 대신 아이콘 1개 + 숫자 (390px 한 줄 유지)
    return ico(save.hearts.count > 0 ? 'heart' : 'heartOff', 'hearts-ico') +
      '<span class="hearts-num">' + save.hearts.count + '/' + BALANCE.hearts.max + '</span>';
  }
  function renderHearts() {
    syncHearts();
    var note = save.hearts.count >= BALANCE.hearts.max
      ? '하트 가득 · 1~' + BALANCE.hearts.exemptThroughStage + '판은 하트 면제'
      : save.hearts.count > 0
        ? '다음 하트까지 약 ' + nextHeartInMin() + '분 · 자정에 가득 차요'
        : '하트가 없어요! 광고·별가루로 회복하거나 1~' + BALANCE.hearts.exemptThroughStage + '판을 연습해 보세요';
    ['home', 'game'].forEach(function (where) {
      var hud = $('hearts-' + where), nt = $('hearts-' + where + '-note');
      if (hud) { hud.innerHTML = heartsHtml(); hud.classList.toggle('empty', save.hearts.count <= 0); }
      if (nt) nt.textContent = note;
    });
  }
  // 오답/충돌 확정 1건당 -1. 같은 칸 재배치는 game.penalized 로 중복 차감 방지, 실행취소해도 환급 없음(악용 방지).
  function penalizeHeart(cell, reason) {
    if (!game || heartsExempt(game.puzzle)) return false;
    if (!game.penalized) game.penalized = {};
    if (game.penalized[cell]) return false;
    game.penalized[cell] = true;
    syncHearts();
    if (save.hearts.count > 0) {
      save.hearts.count--;
      if (save.hearts.count === BALANCE.hearts.max - 1) save.hearts.updatedAt = Date.now(); // 회복 타이머 시작
      persist();
    }
    renderHearts();
    track('heart_lost', { stage: game.puzzle.no || 0, daily: !!game.isDaily, reason: reason, left: save.hearts.count });
    haptic(35);
    if (save.hearts.count <= 0) {
      flashToast('하트 -1 · 하트가 다 떨어졌어요!');
      setTimeout(function () { openHeartRecoveryModal('하트가 다 떨어졌어요. 회복하면 바로 이어서 별을 놓을 수 있어요. (× 표시·실행취소는 지금도 가능해요)', 'pout'); }, 650);
    } else {
      flashToast('하트 -1 · 남은 하트 ' + save.hearts.count + '개');
    }
    return true;
  }
  function grantHearts(n, source) {
    syncHearts();
    var before = save.hearts.count;
    save.hearts.count = Math.min(BALANCE.hearts.max, save.hearts.count + n);
    if (save.hearts.count >= BALANCE.hearts.max) save.hearts.updatedAt = Date.now();
    persist(); renderHearts();
    track('heart_granted', { source: source, amount: save.hearts.count - before, left: save.hearts.count });
    return save.hearts.count - before;
  }
  function heartsGate(puzzle) { // 하트 0이면 면제 판 외 진입 차단 + 회복 동선 안내
    syncHearts();
    if (heartsExempt(puzzle) || save.hearts.count > 0) return true;
    openHeartRecoveryModal('하트가 없어서 이 판은 아직 시작할 수 없어요. 광고·별가루로 회복하거나, 하트 면제인 1~' + BALANCE.hearts.exemptThroughStage + '판을 먼저 연습해 보세요.');
    return false;
  }

  // ───────────────────────────── v0.3.0 별가루 교환 (소비처) ─────────────────────────────
  // 확장 구조: 새 소비처는 SHOP_ITEMS 에 항목 1개 추가 (가격은 BALANCE.dustShop 에 상수 추가)
  var SHOP_ITEMS = [
    {
      id: 'hint-ticket', icon: 'bulb', name: '힌트권 1장',
      desc: function () { return '광고 없이 힌트 1회 사용 · 보유 ' + save.hintTickets + '장 (잘못 놓은 별 교정은 원래 무료!)'; },
      cost: function () { return BALANCE.dustShop.hintTicketCost; },
      canBuy: function () { return { ok: true }; },
      buy: function () { save.hintTickets++; return '힌트권 1장을 받았어요!'; }
    },
    {
      id: 'heart-refill', icon: 'heart', name: '하트 가득 회복',
      desc: function () { return '하트를 ' + BALANCE.hearts.max + '개까지 즉시 회복 · 지금 ' + save.hearts.count + '/' + BALANCE.hearts.max; },
      cost: function () { return BALANCE.dustShop.heartRefillCost; },
      canBuy: function () {
        return save.hearts.count >= BALANCE.hearts.max
          ? { ok: false, error: '하트가 이미 가득해요.' } : { ok: true };
      },
      buy: function () { grantHearts(BALANCE.hearts.max, 'dust'); return '하트가 가득 찼어요!'; }
    }
  ];
  function openShopModal(msg, msgKind) {
    syncHearts();
    var html = '<h2>' + ico('sparkle') + ' 별가루 교환</h2>' +
      '<div class="shop-wallet"><span>' + ico('sparkle') + ' 별가루 ' + save.starDust + '</span><span>' + ico('heart') + ' 하트 ' + save.hearts.count + '/' + BALANCE.hearts.max + '</span><span>' + ico('bulb') + ' 힌트권 ' + save.hintTickets + '장</span></div>' +
      '<p style="margin-top:8px">별가루는 스테이지·일일 퍼즐 클리어로 모아요. 아래에서 힌트권과 하트 회복으로 바꿀 수 있어요.</p>' +
      '<div class="shop-list">';
    SHOP_ITEMS.forEach(function (item) {
      html += '<div class="shop-item"><span class="si-icon">' + ico(item.icon) + '</span>' +
        '<div class="si-body"><div class="si-name">' + item.name + '</div><div class="si-desc">' + item.desc() + '</div></div>' +
        '<button type="button" class="btn primary si-buy" data-shop="' + item.id + '">' + ico('sparkle') + ' ' + item.cost() + '</button></div>';
    });
    html += '</div>' +
      '<div class="ad-slot"><span class="as-tag">보상형 광고</span><span class="as-body">광고 목업을 보면 하트 +' + BALANCE.hearts.adReward + ' (테스트 모드)</span>' +
      '<button type="button" class="btn primary" id="btn-heart-ad">하트 +' + BALANCE.hearts.adReward + '</button></div>' +
      (msg ? '<p class="shop-msg ' + (msgKind || 'ok') + '" role="status"></p>' : '') +
      '<div class="modal-actions"><button type="button" class="btn ghost" id="shop-close">닫기</button></div>';
    openModal(html, true);
    if (msg) { var m = $('modal-root').querySelector('.shop-msg'); if (m) m.textContent = msg; }
    $('shop-close').addEventListener('click', closeModal);
    $('btn-heart-ad').addEventListener('click', function () { watchHeartAd(function () { openShopModal('광고 보상으로 하트를 받았어요!', 'ok'); }); });
    Array.prototype.forEach.call($('modal-root').querySelectorAll('[data-shop]'), function (btn) {
      btn.addEventListener('click', function () { buyShopItem(btn.getAttribute('data-shop')); });
    });
  }
  function buyShopItem(id) {
    var item = null;
    SHOP_ITEMS.forEach(function (it) { if (it.id === id) item = it; });
    if (!item) return;
    var gate = item.canBuy();
    if (!gate.ok) { openShopModal(gate.error, 'err'); return; }
    if (save.starDust < item.cost()) {
      openShopModal('별가루가 부족해요. (보유 ' + save.starDust + ' / 필요 ' + item.cost() + ') 스테이지를 클리어해 모아 보세요.', 'err');
      return;
    }
    save.starDust -= item.cost();
    var doneMsg = item.buy();
    persist(); renderHearts();
    if ($('screen-home').classList.contains('active')) renderHome();
    track('dust_spent', { item: item.id, cost: item.cost(), left: save.starDust });
    sfx('star');
    openShopModal(doneMsg, 'ok');
  }
  function watchHeartAd(after) {
    if (save.hearts.count >= BALANCE.hearts.max) { openShopModal('하트가 이미 가득해요.', 'err'); return; }
    Ads.showRewarded('heart').then(function (res) {
      if (!res.completed) { openShopModal('하트를 받으려면 광고를 끝까지 봐야 해요.', 'err'); return; }
      grantHearts(BALANCE.hearts.adReward, 'ad');
      sfx('star');
      if (after) after();
    });
  }
  function openHeartRecoveryModal(reason, pose) {
    syncHearts();
    // v0.3.1: 아린 최종 에셋 — 오답·하트 -1 직후엔 뾰로통(pout), 하트 부족으로 대기할 땐 꿀잠(sleep)
    var heartArin = pose === 'pout' ? './assets/arin/arin_pout.png?v=0.4.1' : './assets/arin/arin_sleep.png?v=0.4.1';
    var html = '<div class="modal-head"><img class="modal-arin" src="' + heartArin + '" alt="" aria-hidden="true"><h2>' + ico('heartOff') + ' 하트 회복</h2></div>' +
      '<div class="shop-wallet"><span>' + ico('heart') + ' 하트 ' + save.hearts.count + '/' + BALANCE.hearts.max + '</span><span>' + ico('sparkle') + ' 별가루 ' + save.starDust + '</span></div>' +
      '<p style="margin-top:8px" id="heart-reason"></p>' +
      '<p>하트는 ' + BALANCE.hearts.recoverMinutes + '분마다 1개씩 자동으로 차고, 자정에 가득 리셋돼요.' +
      (save.hearts.count < BALANCE.hearts.max ? ' 다음 하트까지 약 ' + nextHeartInMin() + '분 남았어요.' : '') + '</p>' +
      '<div class="modal-actions" style="flex-direction:column">' +
      '<button type="button" class="btn primary" id="heart-ad">광고 보고 하트 +' + BALANCE.hearts.adReward + ' (목업)</button>' +
      '<button type="button" class="btn ghost" id="heart-dust">' + ico('sparkle') + ' 별가루 ' + BALANCE.dustShop.heartRefillCost + '개로 가득 회복</button>' +
      '<button type="button" class="btn ghost" id="heart-practice">' + ico('moon') + ' 하트 면제 1~' + BALANCE.hearts.exemptThroughStage + '판 연습하기</button>' +
      '<button type="button" class="btn ghost" id="heart-close">닫기</button></div>';
    openModal(html, true);
    $('heart-reason').textContent = reason || '';
    $('heart-ad').addEventListener('click', function () { watchHeartAd(function () { closeModal(); note('하트를 받았어요! 남은 하트 ' + save.hearts.count + '개'); }); });
    $('heart-dust').addEventListener('click', function () { buyShopItem('heart-refill'); });
    $('heart-practice').addEventListener('click', function () { closeModal(); showScreen('home'); });
    $('heart-close').addEventListener('click', closeModal);
  }

  function nextStageIdx() {
    for (var i = 0; i < PUZZLES.length; i++) if (!save.cleared[PUZZLES[i].id]) return i;
    return -1;
  }
  function isUnlocked(i) { return i === 0 || !!save.cleared[PUZZLES[i - 1].id]; }
  function clearedCount() { var n = 0; for (var k in save.cleared) if (save.cleared.hasOwnProperty(k)) n++; return n; }

  // ───────────────────────────── 소리 (v0.4.0: Web Audio 합성 BGM + SFX, 파일 0KB) ─────────────────────────────
  // SFX: 오르골/차임벨 톤 합성 · BGM: 패드 + 오르골 아르페지오 루프(스케줄러 방식, 이음새 없음)
  // 토글: settings.bgm / settings.sfx 개별 저장 (구 settings.sound는 초기값 승계). 첫 탭에서 resume.
  var audioCtx = null, bgmTimer = null, bgmStep = 0, bgmNextAt = 0, masterGain = null;
  function ensureAudio() {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = audioCtx.createGain(); masterGain.gain.value = 0.9;
        masterGain.connect(audioCtx.destination);
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return true;
    } catch (e) { return false; }
  }
  function tone(freq, dur, type, vol, delay, dest) {
    if (!ensureAudio()) return;
    try {
      var t0 = audioCtx.currentTime + (delay || 0);
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(dest || masterGain);
      o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }
  function chime(freq, vol, delay) { // 오르골: 기본음 + 배음
    tone(freq, 0.55, 'sine', vol, delay);
    tone(freq * 3, 0.22, 'sine', vol * 0.28, delay);
    tone(freq * 2, 0.34, 'triangle', vol * 0.4, delay);
  }
  function sfx(kind) {
    if (!save.settings.sfx) return;
    if (kind === 'star') { chime(1318.5, 0.075, 0); chime(1760, 0.05, 0.05); }
    else if (kind === 'x') tone(392, 0.09, 'triangle', 0.045, 0);
    else if (kind === 'erase') tone(329.6, 0.08, 'sine', 0.04, 0);
    else if (kind === 'hint') { chime(987.8, 0.06, 0); chime(1318.5, 0.055, 0.09); }
    else if (kind === 'wrong') { tone(311.1, 0.16, 'triangle', 0.055, 0); tone(233.1, 0.22, 'triangle', 0.05, 0.1); }
    else if (kind === 'win') { [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { chime(f, 0.07, i * 0.11); }); tone(523.3, 0.7, 'triangle', 0.04, 0.1); }
    else if (kind === 'arin') { chime(1568, 0.06, 0); chime(2093, 0.05, 0.08); chime(2637, 0.035, 0.16); }
    else if (kind === 'tap') tone(784, 0.045, 'sine', 0.028, 0);
  }
  // BGM: C장조 펜타토닉 오르골 아르페지오 + 저음 패드, 8스텝 루프를 lookahead 스케줄링
  var BGM_NOTES = [523.3, 659.3, 784, 1046.5, 784, 659.3, 587.3, 783.99];
  var BGM_PAD = [261.6, 329.6, 392];
  function bgmSchedule() {
    if (!audioCtx) return;
    while (bgmNextAt < audioCtx.currentTime + 0.35) {
      var delay = Math.max(0, bgmNextAt - audioCtx.currentTime);
      chime(BGM_NOTES[bgmStep % BGM_NOTES.length], 0.026, delay);
      if (bgmStep % 8 === 0) BGM_PAD.forEach(function (f) { tone(f, 3.4, 'sine', 0.016, delay); });
      if (bgmStep % 8 === 4) tone(196, 1.8, 'sine', 0.014, delay);
      bgmStep++; bgmNextAt += 0.46;
    }
  }
  function bgmStart() {
    if (!save.settings.bgm || bgmTimer) return;
    if (!ensureAudio()) return;
    bgmStep = 0; bgmNextAt = audioCtx.currentTime + 0.06;
    bgmSchedule();
    bgmTimer = setInterval(bgmSchedule, 160);
  }
  function bgmStop() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; } }
  function syncAudio() {
    save.settings.sound = !!(save.settings.bgm || save.settings.sfx);
    if (save.settings.bgm) bgmStart(); else bgmStop();
    var btn = $('btn-sound');
    if (btn) {
      btn.innerHTML = ico(save.settings.sound ? 'sound' : 'soundOff');
      btn.classList.toggle('off', !save.settings.sound);
    }
  }
  function openSoundModal() {
    function row(id, label, on) {
      return '<div class="sound-row"><span>' + label + '</span>' +
        '<button type="button" class="autox-toggle' + (on ? '' : ' off') + '" id="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (on ? 'ON' : 'OFF') + '</button></div>';
    }
    openModal('<h2>' + ico('sound') + ' 소리 설정</h2>' +
      row('snd-bgm', '배경음악 (BGM)', save.settings.bgm) +
      row('snd-sfx', '효과음 (SFX)', save.settings.sfx) +
      '<p style="margin-top:10px">배경음악은 첫 탭 이후 낮은 볼륨으로 잔잔하게 흘러요.</p>' +
      '<div class="modal-actions"><button type="button" class="btn primary" id="snd-close">닫기</button></div>', true);
    $('snd-bgm').addEventListener('click', function () { save.settings.bgm = !save.settings.bgm; syncAudio(); persist(); openSoundModal(); });
    $('snd-sfx').addEventListener('click', function () { save.settings.sfx = !save.settings.sfx; syncAudio(); persist(); if (save.settings.sfx) sfx('tap'); openSoundModal(); });
    $('snd-close').addEventListener('click', closeModal);
  }
  function haptic(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }

  // ───────────────────────────── 홈 히어로 아린 스프라이트 ─────────────────────────────
  // assets/arin_sheet.webp = 1152×624, 192×208 셀 6열×3행 (work/pets/arin 원본에서 idle·waving·jumping 3행만 크롭)
  //   row 0 idle(6f·루프, 별눈 깜빡임) · row 1 waving(4f, 손인사) · row 2 jumping(5f, 폴짝 점프)
  //   탭하면 waving 1회 → jumping 1회 → idle 자동 복귀
  var PET = {
    cols: 6, rows: 3,
    states: {
      idle: { row: 0, frames: 6, ms: 230, loop: true },                      // ≈4.3fps
      waving: { row: 1, frames: 4, ms: 120, loop: false, next: 'jumping' },
      jumping: { row: 2, frames: 5, ms: 110, loop: false, next: 'idle' }
    }
  };
  var petSprite = $('hero-pet-sprite'), petBtn = $('hero-pet'), petFx = $('hero-pet-fx');
  var petState = 'idle', petFrame = 0, petTimer = null, petTaps = 0;

  function petShow(row, col) {
    if (!petSprite) return;
    petSprite.style.backgroundPosition = (col * 100 / (PET.cols - 1)) + '% ' + (row * 100 / (PET.rows - 1)) + '%';
  }
  function petPlay(name) {
    var st = PET.states[name] || PET.states.idle;
    petState = name; petFrame = 0;
    if (petBtn) petBtn.setAttribute('data-pet-state', name);
    if (petTimer) clearInterval(petTimer);
    petShow(st.row, 0);
    petTimer = setInterval(function () {
      petFrame++;
      if (petFrame >= st.frames) {
        if (st.loop) petFrame = 0;
        else { petPlay(st.next || 'idle'); return; }
      }
      petShow(st.row, petFrame);
    }, st.ms);
  }
  function petBurst() {  // 탭 순간 작은 별가루 파티클
    if (!petFx) return;
    for (var i = 0; i < 7; i++) {
      var s = document.createElement('span');
      s.className = 'pet-spark';
      var ang = (-162 + i * 23) * Math.PI / 180, dist = 26 + (i % 3) * 9;
      s.style.setProperty('--tx', Math.round(Math.cos(ang) * dist) + 'px');
      s.style.setProperty('--ty', Math.round(Math.sin(ang) * dist) + 'px');
      s.style.setProperty('--sz', (4 + (i % 3) * 2) + 'px');
      s.style.setProperty('--rot', (i % 2 ? 75 : -65) + 'deg');
      s.style.setProperty('--c', (i % 2 ? '#ffe27a' : '#ffb7d5'));
      petFx.appendChild(s);
      setTimeout((function (el) { return function () { if (el.parentNode) el.parentNode.removeChild(el); }; })(s), 820);
    }
  }
  function petTap() {
    petTaps++;
    sfx('arin'); haptic(8);
    petBurst();
    petPlay('waving');   // → jumping 1회 → idle 자동 복귀
  }

  // ───────────────────────────── 상태 ─────────────────────────────
  var ui = { tab: 'stages' };
  var game = null;
  var timerId = null;

  // ───────────────────────────── 홈 ─────────────────────────────
  function renderHome() {
    renderHearts();
    $('stat-streak').textContent = save.streak.count || 0;
    $('stat-cats').textContent = unlockedCats();
    $('stat-dust').textContent = save.starDust;
    $('btn-sound').innerHTML = ico(save.settings.sound ? 'sound' : 'soundOff');
    $('btn-sound').classList.toggle('off', !save.settings.sound);
    $('tab-stages-count').textContent = clearedCount() + '/' + PUZZLES.length;
    $('collection-count').textContent = unlockedCats() + '/' + Cats.list.length;

    var next = nextStageIdx();
    // v0.4.0 첫 실행 버튼: 스테이지 1 미클리어 신규 유저는 "시작하기"
    var freshUser = !save.cleared[PUZZLES[0].id] && clearedCount() === 0;
    $('btn-continue').firstChild.textContent = freshUser ? '시작하기 ' : '이어서 하기 ';
    $('continue-label').style.display = freshUser ? 'none' : '';
    if (next >= 0) {
      $('continue-label').textContent = '스테이지 ' + PUZZLES[next].no;
      if (next < Cats.list.length) $('hero-desc').textContent = '다음 목표: 「' + Cats.list[next].name + '」 ' + Cats.list[next].title;
      else $('hero-desc').textContent = '별자리를 모두 모았어요! 반짝임을 채워 도감을 완성해 보세요.';
    } else {
      $('continue-label').textContent = '모든 별자리 완성!';
      $('hero-desc').textContent = '24개 스테이지를 모두 클리어했어요. 대단해요!';
    }
    var dailyBtn = $('btn-daily'), dailyStatus = $('daily-status');
    if (dailyBtn && dailyStatus) {
      var today = dateStr(new Date());
      var shortDay = today.slice(5).replace('-', '/');
      var dailyDone = !!(save.dailyCleared && save.dailyCleared[today]);
      dailyBtn.classList.toggle('done', dailyDone);
      dailyStatus.textContent = dailyDone ? (shortDay + ' · ✓ 완료') : (shortDay + ' · 6×6 · 1★');
    }
    renderStages();
    renderCollection();
    switchTab(ui.tab);
  }

  function ratingHtml(r) {
    var h = '';
    for (var i = 0; i < 3; i++) h += i < r ? '★' : '<span class="dim">★</span>';
    return h;
  }

  function renderStages() {
    var html = '', next = nextStageIdx();
    TIERS.forEach(function (tier) {
      var list = PUZZLES.filter(function (p) { return p.tier === tier.id; });
      html += '<div class="tier"><div class="tier-head"><span class="tier-name"><em>' + ico(tier.icon) + '</em>' + tier.name + '</span>' +
        '<span class="tier-meta">' + tier.meta + ' · ' + list.length + '판</span></div><div class="stage-grid">';
      list.forEach(function (p) {
        var i = PUZZLES.indexOf(p), rec = save.cleared[p.id], unlocked = isUnlocked(i);
        var cls = 'stage' + (rec ? ' cleared' : '') + (unlocked ? '' : ' locked') + (i === next ? ' current' : '');
        var dot = (p.no <= 12) ? '<span class="cat-dot" style="background:' + Cats.list[p.no - 1].color + '"></span>' : '';
        if (unlocked) {
          html += '<button class="' + cls + '" data-stage="' + i + '" aria-label="스테이지 ' + p.no + '">' + dot +
            '<span class="no">' + p.no + '</span><span class="rate">' + (rec ? ratingHtml(rec.rating || 1) : '&nbsp;') + '</span></button>';
        } else {
          html += '<button class="' + cls + '" data-stage="' + i + '" aria-label="스테이지 ' + p.no + ' 잠김">' + dot + '<span class="stage-lock">' + ico('lock') + '</span></button>';
        }
      });
      html += '</div></div>';
    });
    $('tab-stages').innerHTML = html;
  }

  function renderCollection() {
    // v0.3.1: 도감 상단 아린 안내 스트립 (12별자리 카드 렌더는 그대로)
    var html = '<div class="collection-guide">' +
      '<img class="cg-arin" src="./assets/arin/arin_idle.png?v=0.4.1" alt="" aria-hidden="true">' +
      '<div class="cg-body"><b>「별을 감아 주는 아침 고양이」</b><span class="cg-sub">ARIN · The Morning Star Kitten</span>' +
      '<span>밤하늘에 사는 고양이 별자리 12종, 그 첫 번째가 아침별 고양이 아린입니다.</span>' +
      '<span>매일 새벽, 마지막까지 남은 작은 별 하나가 아린의 초승달 꼬리(달고리)에 걸려 땅으로 내려옵니다.</span>' +
      '<span>아린의 규칙은 단 하나 — “별과 별 사이엔 발바닥 하나만큼의 사이를 둔다.” 그렇게 떨어진 별을 제자리에 돌려놓을 때마다, 12고양이 별자리가 하나씩 깨어납니다.</span></div></div>' +
      '<div class="collection-grid">';
    Cats.list.forEach(function (cat, i) {
      var tw = save.twinkle[i] || 0, unlocked = tw >= 1;
      var twHtml = unlocked ? '✦'.repeat(Math.min(tw, 2)) + '✧'.repeat(Math.max(0, 2 - tw)) : '☆☆';
      html += '<div class="cat-card ' + (unlocked ? 'unlocked' : 'locked') + '" data-cat="' + i + '" style="--cat-color:' + cat.color + '">' +
        (unlocked ? '' : '<span class="cc-lock">' + ico('lock') + '</span>') +
        '<div class="cc-art">' + Cats.svg(cat, { dim: !unlocked, uid: 'card' + i }) + '</div>' +
        '<div class="cc-name">' + (unlocked ? cat.name : '???') + '</div>' +
        '<div class="cc-title">' + (unlocked ? cat.title : '스테이지 ' + (i + 1) + ' 클리어 시 해금') + '</div>' +
        '<div class="cc-tw">' + twHtml + '</div></div>';
    });
    html += '</div>';
    $('tab-collection').innerHTML = html;
  }

  function switchTab(tab) {
    ui.tab = tab;
    $('tab-btn-stages').classList.toggle('active', tab === 'stages');
    $('tab-btn-collection').classList.toggle('active', tab === 'collection');
    $('tab-stages').classList.toggle('hidden', tab !== 'stages');
    $('tab-collection').classList.toggle('hidden', tab !== 'collection');
  }

  // ───────────────────────────── 화면 전환 ─────────────────────────────
  function isGameActive() {
    return !!(game && !game.solved && $('screen-game').classList.contains('active'));
  }

  function showScreen(name) {
    $('screen-home').classList.toggle('active', name === 'home');
    $('screen-game').classList.toggle('active', name === 'game');
    if (name === 'home') {
      stopTimer();
      setZoom(false);
      // 게임 중 보류된 원격 데이터가 있으면 홈 복귀 시 안전하게 반영
      if (Remote && Remote.applyPending) Remote.applyPending();
      renderHome();
    }
  }

  // ── 10×10(및 8×8) 터치 오탭 방지: 확대 토글 + 스크롤 ──
  function setZoom(on) {
    var vp = $('board-viewport'), bd = $('board'), btn = $('btn-zoom');
    var active = !!on;
    if (game) game.zoomed = active;
    if (vp) vp.classList.toggle('zoomed', active);
    if (bd) bd.classList.toggle('zoomed', active);
    if (btn) {
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.innerHTML = ico('zoom') + (active ? ' 원래 크기' : ' 확대');
    }
    if (vp) {
      if (active) {
        setTimeout(function () {
          vp.scrollLeft = Math.max(0, Math.floor((vp.scrollWidth - vp.clientWidth) / 2));
          vp.scrollTop = Math.max(0, Math.floor((vp.scrollHeight - vp.clientHeight) / 2));
        }, 20);
      } else {
        vp.scrollLeft = 0;
        vp.scrollTop = 0;
      }
    }
  }

  // ── 일일 퍼즐 생성·캐시 (날짜 시드 결정적 생성 · 유일해 검증 통과분만) ──
  function getDailyPuzzle(day) {
    try {
      var cached = JSON.parse(localStorage.getItem(DAILY_CACHE_KEY) || 'null');
      if (cached && cached.date === day && cached.size && cached.stars && Array.isArray(cached.regions) && cached.regions.length === cached.size * cached.size && Array.isArray(cached.solution)) {
        if (Engine.countSolutions(cached, { limit: 2 }) === 1) return cached;
      }
    } catch (e) { /* 캐시 손상 시 재생성 */ }
    if (!Engine.generateDailyPuzzle) return null;
    var p = Engine.generateDailyPuzzle(day, { size: 6, stars: 1 });
    if (!p) return null;
    try { localStorage.setItem(DAILY_CACHE_KEY, JSON.stringify(p)); } catch (e) { }
    return p;
  }

  function openDailyPuzzle(opts) {
    var today = dateStr(new Date());
    var p = getDailyPuzzle(today);
    if (!p) { note('오늘의 퍼즐을 준비하지 못했어요. 잠시 후 다시 시도해 주세요.'); return; }
    if (!heartsGate(p)) return;
    game = { idx: -1, isDaily: true, puzzle: p, marks: new Uint8Array(p.size * p.size), autoCells: {}, undo: [], mode: 'x', hintUsed: 0, startedAt: Date.now(), elapsed: 0, solved: false, animCell: -1, hintCell: -1, xAnimCells: [], tut: null, tutPending: false, zoomed: false, penalized: {} };
    showScreen('game');
    setZoom(false);
    var zb = $('btn-zoom');
    if (zb) zb.classList.toggle('hidden', p.size < 8);
    var guideD = $('stage-guide'); if (guideD) guideD.classList.add('hidden');
    $('game-stage-label').textContent = '오늘의 퍼즐';
    $('game-tier-label').textContent = today.slice(5).replace('-', '/') + ' · ' + p.size + '×' + p.size + ' · ' + p.stars + '★';
    setMode('star'); // v0.4.0 일반 진입 기본 ★ 배치
    refreshGame();
    save.stats.plays++; persist();
    track('daily_start', { date: today, size: p.size, stars: p.stars, seed: p.seed });
    startTimer();
    if (!(opts && opts.noHistory)) { try { history.pushState({ screen: 'game' }, ''); } catch (e) { } }
  }

  // ───────────────────────────── 게임 ─────────────────────────────
  function openStage(idx, opts) {
    // 게임 밖(다음 스테이지 진입 포함)에서 대기 중인 원격 데이터 안전 반영
    if (Remote && Remote.applyPending && !isGameActive()) Remote.applyPending();
    var p = PUZZLES[idx];
    if (!p) { note('스테이지 정보를 찾을 수 없어요.'); return; }
    if (!isUnlocked(idx)) { note('이전 스테이지를 먼저 클리어해야 열려요!'); return; }
    if (!heartsGate(p)) return;
    // 스테이지 1은 아직 안 봤으면 자동 튜토리얼 / opts.tutorial 로 강제 재생 가능
    var wantTut = (opts && typeof opts.tutorial === 'boolean') ? opts.tutorial : (idx === 0 && !save.tutorialDone);
    game = { idx: idx, isDaily: false, puzzle: p, marks: new Uint8Array(p.size * p.size), autoCells: {}, undo: [], mode: 'x', hintUsed: 0, startedAt: Date.now(), elapsed: 0, solved: false, animCell: -1, hintCell: -1, xAnimCells: [], tut: null, tutPending: !!wantTut, zoomed: false, penalized: {} };
    showScreen('game');
    setZoom(false);
    var zb = $('btn-zoom');
    if (zb) zb.classList.toggle('hidden', p.size < 8);
    var guide = $('stage-guide');
    if (guide) {
      var showGuide = (p.no === 2);
      guide.classList.toggle('hidden', !showGuide);
      if (showGuide) guide.textContent = '2판부터는 ★ 배치 모드로 시작해요 — 별을 놓으면 ×가 자동으로 쳐져요(아래 자동 × 토글로 끌 수 있어요). 하트는 5판까지 면제예요!';
    }
    $('game-stage-label').textContent = '스테이지 ' + p.no;
    $('game-tier-label').textContent = tierOf(p.tier).name + ' · ' + p.size + '×' + p.size + ' · ' + p.stars + '★';
    setMode('star'); // v0.4.0: 1판 튜토리얼도, 2판 이후 일반 진입도 ★ 배치 기본 (자동 ×는 저장 설정 존중)
    refreshGame();
    save.stats.plays++; persist();
    track('stage_start', { stage: p.no, size: p.size, stars: p.stars });
    // v0.1.5: 따라 하기 전에 "완성 예시 카드"를 먼저 띄우고, 「따라 해 보기 →」를 누르면 기존 5스텝 발바닥 튜토리얼 시작
    if (wantTut) openTutorialExample();
    else startTimer();
  }

  function tierOf(id) { for (var i = 0; i < TIERS.length; i++) if (TIERS[i].id === id) return TIERS[i]; return TIERS[0]; }

  function modeTip(mode) {
    return mode === 'x' ? '탭하면 ×표시 · 한 번 더 탭하면 지워져요.'
      : mode === 'star' ? '탭하면 ★배치 · 한 번 더 탭하면 지워져요.'
      : '×/★ 전환 모드: 탭할 때마다 × → ★ → 지우기 순서로 바뀌어요.';
  }
  function updateTip() {
    if (!game) return;
    var tutOn = !!(game.tut && game.tut.active && !game.solved);
    $('tap-tip').textContent = game.tutPending ? '완성 예시를 먼저 확인해 보세요!'
      : tutOn ? '반짝이는 칸을 따라 누르면 돼요! 지금은 아래 버튼을 누를 필요 없어요.' : modeTip(game.mode);
  }
  function setMode(mode) {
    if (game) game.mode = mode;
    ['x', 'star', 'cycle'].forEach(function (m) {
      $('mode-' + m).classList.toggle('active', m === mode);
    });
    updateTip();
  }

  function startTimer() {
    stopTimer();
    updateTimer();
    timerId = setInterval(updateTimer, 1000);
  }
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
  function updateTimer() {
    if (!game) return;
    var sec = game.solved ? game.elapsed : Math.floor((Date.now() - game.startedAt) / 1000);
    var m = Math.floor(sec / 60), s = sec % 60;
    $('game-timer').textContent = ('0' + m).slice(-2) + ':' + ('0' + s).slice(-2);
  }

  function fmt2(v) { return (Math.round(v * 10) / 10).toString(); }

  // ── 보드 SVG 렌더 ──
  function buildBoardSvg(p, g, ev) {
    var n = p.size, s = p.stars, cs = 10, HEAD = 4.6, pad = 0.8;
    var ox = pad + HEAD, oy = pad + HEAD;
    var total = ox + n * cs + pad;
    var out = [];
    var tutOn = !!(g.tut && g.tut.active && !g.solved);
    var tutCell = tutOn ? p.solution[Math.min(g.tut.step, p.solution.length - 1)] : -1;
    out.push('<svg viewBox="0 0 ' + fmt2(total) + ' ' + fmt2(total) + '" role="application" aria-label="스타캣 퍼즐 판">');
    out.push('<defs>' +
      '<symbol id="scStar" viewBox="-50 -50 100 100"><path d="M0,-47 L13.5,-15.5 45,-13 21,9 29,43 0,25 -29,43 -21,9 -45,-13 -13.5,-15.5 Z"/></symbol>' +
      // v0.4.1: 작은 냥이 발자국 — 자동/수동 제외 칸 표시 (색·투명도는 CSS c-paw-auto / c-paw-manual)
      '<symbol id="scPaw" viewBox="-36 -36 72 72"><g transform="translate(0 2) rotate(-8)">' +
        '<path d="M0 -5.5 C6.05 -11.55 16.5 -11 21.45 -3.3 C28.05 6.05 22.55 20.35 9.9 23.65 C4.95 24.97 -4.95 24.97 -9.9 23.65 C-22.55 20.35 -28.05 6.05 -21.45 -3.3 C-16.5 -11 -6.05 -11.55 0 -5.5 Z"/>' +
        '<ellipse cx="-25.85" cy="-14.85" rx="7.5" ry="10.1" transform="rotate(-28 -25.85 -14.85)"/>' +
        '<ellipse cx="-9.46" cy="-28.6" rx="7.7" ry="10.3" transform="rotate(-9 -9.46 -28.6)"/>' +
        '<ellipse cx="9.46" cy="-28.6" rx="7.7" ry="10.3" transform="rotate(9 9.46 -28.6)"/>' +
        '<ellipse cx="25.85" cy="-14.85" rx="7.5" ry="10.1" transform="rotate(28 25.85 -14.85)"/>' +
      '</g></symbol>' +
      '<filter id="scGlow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '</defs>');
    // 판 배경
    out.push('<rect class="c-board-bg" x="' + fmt2(ox) + '" y="' + fmt2(oy) + '" width="' + (n * cs) + '" height="' + (n * cs) + '" rx="1.4"/>');
    // 셀 채우기(구역 색)
    var c, r, cc;
    for (c = 0; c < n * n; c++) {
      r = Math.floor(c / n); cc = c % n;
      var gid = p.regions[c];
      var done = ev.regionCounts[gid] === s;
      out.push('<rect class="cell-fill' + (done ? ' region-done' : '') + '" x="' + (ox + cc * cs) + '" y="' + (oy + r * cs) + '" width="' + cs + '" height="' + cs + '" fill="' + REGION_COLORS[gid % REGION_COLORS.length] + '" fill-opacity="0.34"/>');
    }
    // 내부 격자
    var gp = '';
    for (var i = 1; i < n; i++) {
      gp += 'M' + (ox + i * cs) + ' ' + oy + 'V' + (oy + n * cs) + 'M' + ox + ' ' + (oy + i * cs) + 'H' + (ox + n * cs);
    }
    out.push('<path class="c-grid" d="' + gp + '"/>');
    // 구역 경계선
    var bp = '';
    for (c = 0; c < n * n; c++) {
      r = Math.floor(c / n); cc = c % n; gid = p.regions[c];
      var x0 = ox + cc * cs, y0 = oy + r * cs;
      if (r === 0 || p.regions[c - n] !== gid) bp += 'M' + x0 + ' ' + y0 + 'h' + cs;
      if (r === n - 1 || p.regions[c + n] !== gid) bp += 'M' + x0 + ' ' + (y0 + cs) + 'h' + cs;
      if (cc === 0 || p.regions[c - 1] !== gid) bp += 'M' + x0 + ' ' + y0 + 'v' + cs;
      if (cc === n - 1 || p.regions[c + 1] !== gid) bp += 'M' + (x0 + cs) + ' ' + y0 + 'v' + cs;
    }
    out.push('<path class="c-border" d="' + bp + '"/>');
    out.push('<rect class="c-frame" x="' + fmt2(ox) + '" y="' + fmt2(oy) + '" width="' + (n * cs) + '" height="' + (n * cs) + '" rx="1.4"/>');

    // 튜토리얼: 지금 짚은 칸을 제외한 다른 칸은 살짝 어둡게
    if (tutCell >= 0) {
      var tRow = Math.floor(tutCell / n), tCol = tutCell % n;
      var tX = ox + tCol * cs, tY = oy + tRow * cs;
      var dimAttr = ' class="c-tut-dim" fill="rgba(9,7,28,.5)"';
      if (tY > oy) out.push('<rect' + dimAttr + ' x="' + fmt2(ox) + '" y="' + fmt2(oy) + '" width="' + fmt2(n * cs) + '" height="' + fmt2(tY - oy) + '"/>');
      if (tY + cs < oy + n * cs) out.push('<rect' + dimAttr + ' x="' + fmt2(ox) + '" y="' + fmt2(tY + cs) + '" width="' + fmt2(n * cs) + '" height="' + fmt2(oy + n * cs - (tY + cs)) + '"/>');
      if (tX > ox) out.push('<rect' + dimAttr + ' x="' + fmt2(ox) + '" y="' + fmt2(tY) + '" width="' + fmt2(tX - ox) + '" height="' + fmt2(cs) + '"/>');
      if (tX + cs < ox + n * cs) out.push('<rect' + dimAttr + ' x="' + fmt2(tX + cs) + '" y="' + fmt2(tY) + '" width="' + fmt2(ox + n * cs - (tX + cs)) + '" height="' + fmt2(cs) + '"/>');
    }

    // 행·열 별 개수 표시(헤더)
    var dr = 0.95, gapD = 1.55;
    for (cc = 0; cc < n; cc++) {
      var k = ev.colCounts[cc], over = k > s;
      for (i = 0; i < s; i++) {
        var dx = ox + (cc + 0.5) * cs + (i - (s - 1) / 2) * gapD * 2;
        var cls = over ? 'c-dot-over' : (i < k ? 'c-dot-on' : 'c-dot-off');
        out.push('<circle class="' + cls + '" cx="' + fmt2(dx) + '" cy="' + fmt2(oy - HEAD * 0.5) + '" r="' + dr + '"/>');
      }
    }
    for (r = 0; r < n; r++) {
      var kr = ev.rowCounts[r], overR = kr > s;
      for (i = 0; i < s; i++) {
        var dy = oy + (r + 0.5) * cs + (i - (s - 1) / 2) * gapD * 2;
        var clsR = overR ? 'c-dot-over' : (i < kr ? 'c-dot-on' : 'c-dot-off');
        out.push('<circle class="' + clsR + '" cx="' + fmt2(ox - HEAD * 0.5) + '" cy="' + fmt2(dy) + '" r="' + dr + '"/>');
      }
    }

    // 힌트 강조 테두리
    if (g.hintCell >= 0) {
      var hc = g.hintCell;
      out.push('<rect class="c-hint-ring" x="' + (ox + (hc % n) * cs + 0.35) + '" y="' + (oy + Math.floor(hc / n) * cs + 0.35) + '" width="' + (cs - 0.7) + '" height="' + (cs - 0.7) + '" rx="1.2"/>');
    }

    // 표시(★ · ×)
    for (c = 0; c < n * n; c++) {
      var m = g.marks[c];
      if (m === UNKNOWN) continue;
      var cx = ox + (c % n + 0.5) * cs, cy = oy + (Math.floor(c / n) + 0.5) * cs;
      var pop = (g.animCell === c) ? ' pop' : '';
      if (m === STAR) {
        var sz = cs * 0.86;
        out.push('<use href="#scStar" class="c-star' + pop + '" x="' + fmt2(cx - sz / 2) + '" y="' + fmt2(cy - sz / 2) + '" width="' + fmt2(sz) + '" height="' + fmt2(sz) + '" filter="url(#scGlow)"/>');
      } else if (m === EMPTY) {
        // v0.4.1: × 대신 작은 냥이 발자국 — 자동(연한 라벤더/핑크) vs 수동(또렷한 크림/핑크)
        var psz = cs * 0.38;
        var isAutoPaw = !!(g.autoCells && g.autoCells[c]);
        var pCls = 'c-paw ' + (isAutoPaw ? 'c-paw-auto' : 'c-paw-manual') + pop;
        var pStyle = '';
        if (tutOn) {
          pCls += ' tut-x';
          if (g.xAnimCells && g.xAnimCells.length) {
            var pxi = g.xAnimCells.indexOf(c);
            if (pxi >= 0) { pCls += ' tut-x-pop'; pStyle = ' style="animation-delay:' + (pxi * 28) + 'ms"'; }
          }
        }
        out.push('<use href="#scPaw" class="' + pCls + '"' + pStyle + ' x="' + fmt2(cx - psz / 2) + '" y="' + fmt2(cy - psz / 2) + '" width="' + fmt2(psz) + '" height="' + fmt2(psz) + '"/>');
      }
    }
    // 충돌(규칙 위반) 표시
    for (i = 0; i < ev.conflict.length; i++) {
      c = ev.conflict[i];
      out.push('<rect class="c-conflict" x="' + (ox + (c % n) * cs + 0.3) + '" y="' + (oy + Math.floor(c / n) * cs + 0.3) + '" width="' + (cs - 0.6) + '" height="' + (cs - 0.6) + '" rx="1.2"/>');
    }
    // 튜토리얼: 짚은 칸의 황금 링·반작이·손가락 표시
    if (tutCell >= 0) {
      var gx = ox + (tutCell % n) * cs, gy = oy + Math.floor(tutCell / n) * cs;
      var gcx = gx + cs / 2, gcy = gy + cs / 2;
      out.push('<g class="c-tut-layer">');
      out.push('<rect class="c-tut-glow" x="' + fmt2(gx + 0.18) + '" y="' + fmt2(gy + 0.18) + '" width="' + fmt2(cs - 0.36) + '" height="' + fmt2(cs - 0.36) + '" rx="1.3"/>');
      out.push('<rect class="c-tut-ripple" x="' + fmt2(gx + 0.5) + '" y="' + fmt2(gy + 0.5) + '" width="' + fmt2(cs - 1) + '" height="' + fmt2(cs - 1) + '" rx="1.1"/>');
      out.push('<rect class="c-tut-ring" data-tut-cell="' + tutCell + '" x="' + fmt2(gx + 0.25) + '" y="' + fmt2(gy + 0.25) + '" width="' + fmt2(cs - 0.5) + '" height="' + fmt2(cs - 0.5) + '" rx="1.35"/>');
      // 반작이는 별가루 2개
      out.push('<path class="c-tut-spark" filter="url(#scGlow)" transform="translate(' + fmt2(gx + 1.55) + ' ' + fmt2(gy + 1.55) + ') scale(.85)" d="M0 -1 L0.28 -0.28 1 0 0.28 0.28 0 1 -0.28 0.28 -1 0 -0.28 -0.28 Z"/>');
      out.push('<path class="c-tut-spark" filter="url(#scGlow)" style="animation-delay:.5s" transform="translate(' + fmt2(gx + cs - 1.45) + ' ' + fmt2(gy + 1.75) + ') scale(.62)" d="M0 -1 L0.28 -0.28 1 0 0.28 0.28 0 1 -0.28 0.28 -1 0 -0.28 -0.28 Z"/>');
      // 고양이 발바닥 (큰 패드 1개 + 작은 발가락 패드 4개)
      out.push('<g transform="translate(' + fmt2(gcx) + ' ' + fmt2(gcy + 0.35) + ')"><g class="c-tut-hand">' +
        '<path d="M0 -0.5 C0.55 -1.05 1.5 -1.0 1.95 -0.3 C2.55 0.55 2.05 1.85 0.9 2.15 C0.45 2.27 -0.45 2.27 -0.9 2.15 C-2.05 1.85 -2.55 0.55 -1.95 -0.3 C-1.5 -1.0 -0.55 -1.05 0 -0.5 Z"/>' +
        '<ellipse cx="-2.35" cy="-1.35" rx="0.68" ry="0.92" transform="rotate(-28 -2.35 -1.35)"/>' +
        '<ellipse cx="-0.86" cy="-2.6" rx="0.7" ry="0.94" transform="rotate(-9 -0.86 -2.6)"/>' +
        '<ellipse cx="0.86" cy="-2.6" rx="0.7" ry="0.94" transform="rotate(9 0.86 -2.6)"/>' +
        '<ellipse cx="2.35" cy="-1.35" rx="0.68" ry="0.92" transform="rotate(28 2.35 -1.35)"/>' +
        '<ellipse class="c-tut-shine" cx="-1.1" cy="0.25" rx="0.45" ry="0.28" transform="rotate(-28 -1.1 0.25)"/>' +
        '</g></g>');
      out.push('</g>');
    }
    // 터치 영역 (맨 위)
    for (c = 0; c < n * n; c++) {
      out.push('<rect class="c-hit" data-cell="' + c + '" x="' + (ox + (c % n) * cs) + '" y="' + (oy + Math.floor(c / n) * cs) + '" width="' + cs + '" height="' + cs + '"/>');
    }
    out.push('</svg>');
    return out.join('');
  }

  function refreshGame() {
    if (!game) return;
    var p = game.puzzle, ev = Engine.evaluateBoard(p, game.marks);
    var tutOn = !!(game.tut && game.tut.active && !game.solved);
    var tutPending = !!game.tutPending;
    $('board').innerHTML = buildBoardSvg(p, game, ev);
    var placed = 0;
    for (var i = 0; i < game.marks.length; i++) if (game.marks[i] === STAR) placed++;
    $('progress-stars').textContent = placed + ' / ' + (p.size * p.stars);
    $('progress-hint').textContent = '힌트 ' + game.hintUsed + '회';
    renderHearts();
    var axBtn = $('btn-autox');
    if (axBtn) {
      axBtn.classList.toggle('off', !save.settings.autoX);
      axBtn.setAttribute('aria-pressed', save.settings.autoX ? 'true' : 'false');
      $('autox-state').textContent = save.settings.autoX ? 'ON' : 'OFF';
    }
    var chip = $('hint-chip');
    if (chip) chip.textContent = save.hintTickets > 0 ? '힌트권 ' + save.hintTickets : '광고';
    $('btn-undo').disabled = tutOn || tutPending || game.undo.length === 0 || game.solved;
    $('btn-hint').disabled = tutOn || tutPending || game.solved;
    ['x', 'star', 'cycle'].forEach(function (m) { $('mode-' + m).disabled = tutOn || tutPending; });
    $('dock').classList.toggle('tut-locked', tutOn || tutPending);
    $('tutorial-bar').classList.toggle('hidden', !tutOn);
    if (tutOn) {
      var bubble = $('tutorial-bubble');
      var steps = tutorialSteps(); var txt = steps[Math.min(game.tut.step, steps.length - 1)];
      if (bubble.textContent !== txt) {
        bubble.textContent = txt;
        bubble.classList.remove('bump');
        void bubble.offsetWidth;
        bubble.classList.add('bump');
      }
    }
    updateTip();
    return ev;
  }

  function onCellTap(c) {
    if (!game || game.solved || game.tutPending) return;
    if (game.tut && game.tut.active) { onTutorialTap(c); return; }
    var cur = game.marks[c], next;
    if (game.mode === 'x') next = (cur === EMPTY) ? UNKNOWN : EMPTY;
    else if (game.mode === 'star') next = (cur === STAR) ? UNKNOWN : STAR;
    else next = (cur === UNKNOWN) ? EMPTY : (cur === EMPTY ? STAR : UNKNOWN);
    if (next === cur) return;
    applyChange(c, next);
  }

  // ── 스테이지 1 튜토리얼: 반짝이는 칸 1탭 = ★ 배치 + 같은 행·열·구역·주변 8칸 자동 × ──
  function onTutorialTap(c) {
    var p = game.puzzle, step = game.tut.step;
    var target = p.solution[Math.min(step, p.solution.length - 1)];
    if (c !== target) {
      sfx('tap'); haptic(8);
      flashToast('반짝이는 칸을 눌러 보세요!');
      return;
    }
    game.marks[c] = STAR;
    var n = p.size, r0 = Math.floor(c / n), c0 = c % n, reg = p.regions[c], added = [];
    for (var i = 0; i < n * n; i++) {
      if (i === c || game.marks[i] !== UNKNOWN) continue;
      var r = Math.floor(i / n), cc = i % n;
      if (r === r0 || cc === c0 || p.regions[i] === reg || (Math.abs(r - r0) <= 1 && Math.abs(cc - c0) <= 1)) {
        game.marks[i] = EMPTY;
        if (game.autoCells) game.autoCells[i] = 1; // v0.4.1: 자동 제외 발자국(연한 라벤더) 구분
        added.push(i);
      }
    }
    game.animCell = c;
    game.hintCell = -1;
    game.xAnimCells = added;
    game.tut.step = step + 1;
    sfx('star'); haptic(12);
    refreshGame();
    var ev = Engine.evaluateBoard(p, game.marks);
    if (ev.win) onWin();
  }

  function skipTutorial() {
    if (!game || !game.tut || !game.tut.active) return;
    game.tut = null;
    game.xAnimCells = [];
    save.tutorialDone = true; persist();
    track('tutorial_skip', { where: 'bar' });
    sfx('tap');
    setMode('star');
    refreshGame();
    flashToast('튜토리얼을 건너뛰었어요. ★ 배치 모드로 자유롭게 풀어 보세요!');
  }

  // ── v0.1.5: 튜토리얼 시작 전 "완성 예시 카드" — 스테이지 1 정답 배치를 그대로 미니 보드로 ──
  function tutorialExampleSvg(p) {
    var n = p.size, cs = 16, pad = 5, total = n * cs + pad * 2, out = [];
    var isStar = {}; for (var k = 0; k < p.solution.length; k++) isStar[p.solution[k]] = true;
    out.push('<svg viewBox="0 0 ' + total + ' ' + total + '" role="img" aria-label="스테이지 1 완성 예시 판">');
    out.push('<defs>' +
      '<symbol id="exStar" viewBox="-50 -50 100 100"><path d="M0,-47 L13.5,-15.5 45,-13 21,9 29,43 0,25 -29,43 -21,9 -45,-13 -13.5,-15.5 Z"/></symbol>' +
      '<symbol id="exPaw" viewBox="-36 -36 72 72"><g transform="translate(0 2) rotate(-8)">' +
        '<path d="M0 -5.5 C6.05 -11.55 16.5 -11 21.45 -3.3 C28.05 6.05 22.55 20.35 9.9 23.65 C4.95 24.97 -4.95 24.97 -9.9 23.65 C-22.55 20.35 -28.05 6.05 -21.45 -3.3 C-16.5 -11 -6.05 -11.55 0 -5.5 Z"/>' +
        '<ellipse cx="-25.85" cy="-14.85" rx="7.5" ry="10.1" transform="rotate(-28 -25.85 -14.85)"/>' +
        '<ellipse cx="-9.46" cy="-28.6" rx="7.7" ry="10.3" transform="rotate(-9 -9.46 -28.6)"/>' +
        '<ellipse cx="9.46" cy="-28.6" rx="7.7" ry="10.3" transform="rotate(9 9.46 -28.6)"/>' +
        '<ellipse cx="25.85" cy="-14.85" rx="7.5" ry="10.1" transform="rotate(28 25.85 -14.85)"/>' +
      '</g></symbol>' +
      '<filter id="exGlow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="1.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '</defs>');
    out.push('<rect x="' + pad + '" y="' + pad + '" width="' + (n * cs) + '" height="' + (n * cs) + '" rx="2.6" fill="rgba(12,9,34,.72)"/>');
    var c, r, cc, gid;
    for (c = 0; c < n * n; c++) {
      gid = p.regions[c]; r = Math.floor(c / n); cc = c % n;
      out.push('<rect class="ex-region" x="' + (pad + cc * cs) + '" y="' + (pad + r * cs) + '" width="' + cs + '" height="' + cs + '" fill="' + REGION_COLORS[gid % REGION_COLORS.length] + '" fill-opacity=".56"/>');
    }
    var gp = '';
    for (var i = 1; i < n; i++) gp += 'M' + (pad + i * cs) + ' ' + pad + 'V' + (pad + n * cs) + 'M' + pad + ' ' + (pad + i * cs) + 'H' + (pad + n * cs);
    out.push('<path d="' + gp + '" fill="none" stroke="rgba(255,255,255,.09)" stroke-width=".45"/>');
    var bp = '';
    for (c = 0; c < n * n; c++) {
      r = Math.floor(c / n); cc = c % n; gid = p.regions[c];
      var x0 = pad + cc * cs, y0 = pad + r * cs;
      if (r === 0 || p.regions[c - n] !== gid) bp += 'M' + x0 + ' ' + y0 + 'h' + cs;
      if (r === n - 1 || p.regions[c + n] !== gid) bp += 'M' + x0 + ' ' + (y0 + cs) + 'h' + cs;
      if (cc === 0 || p.regions[c - 1] !== gid) bp += 'M' + x0 + ' ' + y0 + 'v' + cs;
      if (cc === n - 1 || p.regions[c + 1] !== gid) bp += 'M' + (x0 + cs) + ' ' + y0 + 'v' + cs;
    }
    out.push('<path class="ex-border" d="' + bp + '" fill="none" stroke="rgba(248,245,255,.95)" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>');
    out.push('<rect x="' + pad + '" y="' + pad + '" width="' + (n * cs) + '" height="' + (n * cs) + '" rx="2.6" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1"/>');
    for (c = 0; c < n * n; c++) {
      var cx = pad + (c % n + .5) * cs, cy = pad + (Math.floor(c / n) + .5) * cs;
      if (isStar[c]) {
        var sz = cs * 0.92;
        out.push('<use class="ex-star" href="#exStar" x="' + fmt2(cx - sz / 2) + '" y="' + fmt2(cy - sz / 2) + '" width="' + fmt2(sz) + '" height="' + fmt2(sz) + '" fill="#fff0a0" stroke="rgba(90,50,0,.7)" stroke-width="6" paint-order="stroke" filter="url(#exGlow)"/>');
      } else {
        // v0.4.1: 예시 판의 제외 칸도 작은 냥이 발자국으로 통일
        var exPaw = cs * 0.38;
        out.push('<use href="#exPaw" x="' + fmt2(cx - exPaw / 2) + '" y="' + fmt2(cy - exPaw / 2) + '" width="' + fmt2(exPaw) + '" height="' + fmt2(exPaw) + '" fill="#d7bdf2" opacity=".55"/>');
      }
    }
    out.push('</svg>');
    return out.join('');
  }

  function openTutorialExample() {
    var p = PUZZLES[0];
    var html = '<div class="example-card">' +
      '<div class="modal-head example-head"><img class="modal-arin" src="./assets/arin/arin_wave.png?v=0.4.1" alt="" aria-hidden="true"><h2>이렇게 놓으면 성공!</h2></div>' +
      '<div class="example-board" id="example-board">' + tutorialExampleSvg(p) + '</div>' +
      '<p class="example-lead">가로 · 세로 · 색깔 구역마다 별 1개!<br>별끼리 옆·대각선은 안 붙어요.</p>' +
      '<button type="button" class="btn primary block example-go" id="btn-example-go">따라 해 보기 →</button>' +
      '<button type="button" class="example-skip" id="btn-example-skip">건너뛰기</button>' +
      '</div>';
    openModal(html, false);
    $('btn-example-go').addEventListener('click', beginTutorialFromExample);
    $('btn-example-skip').addEventListener('click', skipTutorialFromExample);
  }

  function beginTutorialFromExample() {
    if (!game) return;
    closeModal();
    game.tutPending = false;
    game.tut = { active: true, step: 0 };
    game.xAnimCells = [];
    sfx('tap');
    setMode('star');
    startTimer();
    refreshGame();
  }

  function skipTutorialFromExample() {
    if (!game) return;
    closeModal();
    game.tutPending = false;
    game.tut = null;
    save.tutorialDone = true; persist();
    track('tutorial_skip', { where: 'example' });
    sfx('tap');
    setMode('star');
    startTimer();
    refreshGame();
    flashToast('튜토리얼을 건너뛰었어요. ★ 배치 모드로 자유롭게 풀어 보세요!');
  }

  // v0.3.0 자동 ×: 별 배치 시 주변 8칸 + (행·열·구역이 별 개수를 다 채웠으면) 그 줄 전체에 ×
  // 2★판(8×8·10×10)에서도 규칙대로 동작한다. 되돌리기용으로 추가된 칸 목록을 반환.
  function applyAutoX(starCell) {
    var added = [];
    if (!save.settings.autoX) return added;
    var p = game.puzzle, n = p.size, r0 = Math.floor(starCell / n), c0 = starCell % n, reg = p.regions[starCell];
    var ev = Engine.evaluateBoard(p, game.marks);
    var rowFull = ev.rowCounts[r0] >= p.stars, colFull = ev.colCounts[c0] >= p.stars, regFull = ev.regionCounts[reg] >= p.stars;
    for (var i = 0; i < n * n; i++) {
      if (i === starCell || game.marks[i] !== UNKNOWN) continue;
      var r = Math.floor(i / n), cc = i % n;
      if ((Math.abs(r - r0) <= 1 && Math.abs(cc - c0) <= 1) ||
          (rowFull && r === r0) || (colFull && cc === c0) || (regFull && p.regions[i] === reg)) {
        game.marks[i] = EMPTY;
        if (game.autoCells) game.autoCells[i] = 1; // v0.4.1: 자동 제외 발자국 구분
        added.push(i);
      }
    }
    return added;
  }

  function applyChange(c, next) {
    // 하트 0 + 면제 아닌 판: 별 배치만 차단 (× 표시·지우기·실행취소는 허용) + 회복 동선
    if (next === STAR && !heartsExempt(game.puzzle)) {
      syncHearts();
      if (save.hearts.count <= 0) {
        openHeartRecoveryModal('하트가 다 떨어져서 별을 더 놓을 수 없어요. 회복하면 바로 이어서 풀 수 있어요.');
        return;
      }
    }
    // v0.4.1: 직접 찍은 ×는 수동 발자국(또렷한 크림/핑크) — 이전 자동 여부를 실행취소용으로 기억
    var entry = { c: c, prev: game.marks[c], auto: [], prevAuto: !!(game.autoCells && game.autoCells[c]) };
    game.undo.push(entry);
    game.marks[c] = next;
    if (game.autoCells) delete game.autoCells[c];
    game.animCell = c;
    game.hintCell = -1;
    if (next === STAR) entry.auto = applyAutoX(c);
    sfx(next === STAR ? 'star' : next === EMPTY ? 'x' : 'erase');
    if (next === STAR) haptic(12);
    else if (next === EMPTY) haptic(5);
    refreshGame();
    var ev = Engine.evaluateBoard(game.puzzle, game.marks);
    if (ev.conflict.length) haptic(25);
    if (next === STAR && !ev.win) {
      // 오답(정답 아닌 별) 또는 충돌 확정 시 하트 -1 (1~5판 면제 · 같은 칸 중복 차감 없음)
      var isWrong = game.puzzle.solution.indexOf(c) === -1;
      var inConflict = ev.conflict.indexOf(c) !== -1;
      if (isWrong || inConflict) { sfx('wrong'); penalizeHeart(c, isWrong ? 'wrong-star' : 'conflict'); }
    }
    if (ev.win) onWin();
  }

  function onUndo() {
    if (!game || game.solved) return;
    var last = game.undo.pop();
    if (!last) return;
    game.marks[last.c] = last.prev;
    // v0.4.1: 실행취소 복원 시 자동/수동 발자국 성격도 되돌린다
    if (game.autoCells) {
      if (last.prev === EMPTY && last.prevAuto) game.autoCells[last.c] = 1; else delete game.autoCells[last.c];
    }
    if (last.auto) last.auto.forEach(function (i) { if (game.marks[i] === EMPTY) { game.marks[i] = UNKNOWN; if (game.autoCells) delete game.autoCells[i]; } });
    // v0.4.0 교정 힌트 실행취소: 오답 별과 함께 지웠던 자동 ×를 되살린다
    if (last.restoreAuto) {
      last.restoreAuto.forEach(function (i) { if (game.marks[i] === UNKNOWN) { game.marks[i] = EMPTY; if (game.autoCells) game.autoCells[i] = 1; } });
      game.undo.forEach(function (e) { if (e.c === last.c && e.correctedByHint) delete e.correctedByHint; });
    }
    game.animCell = last.c; game.hintCell = -1;
    sfx('erase');
    refreshGame();
  }

  function onHintClick() {
    if (!game || game.solved) return;
    sfx('tap');
    // v0.3.0: 잘못 놓은 별 교정(wrong-star)은 광고·힌트권 없이 즉시 무료
    var peek = Engine.findHint(game.puzzle, game.marks);
    if (peek && peek.kind === 'wrong-star') {
      applyHint();
      flashToast('잘못 놓은 별 교정은 무료예요! ×표시로 바꿨어요.');
      return;
    }
    if (save.hintTickets > 0) {
      save.hintTickets--; persist();
      track('hint_ticket_used', { left: save.hintTickets });
      applyHint();
      return;
    }
    Ads.showRewarded('hint').then(function (res) {
      if (!res.completed) { flashToast('힌트를 받으려면 광고를 끝까지 봐야 해요.'); return; }
      applyHint();
    });
  }

  function applyHint() {
    if (!game || game.solved) return;
    var h = Engine.findHint(game.puzzle, game.marks);
    if (!h) { flashToast('더 알려줄 힌트가 없어요. 거의 다 왔어요!'); return; }
    game.hintUsed++; save.stats.hints++;
    track('hint_used', { stage: game.puzzle.no, kind: h.kind || 'hint' });
    var hEntry = { c: h.cell, prev: game.marks[h.cell], auto: [], restoreAuto: [], prevAuto: !!(game.autoCells && game.autoCells[h.cell]) };
    game.undo.push(hEntry);
    game.marks[h.cell] = (h.action === 'place-star') ? STAR : EMPTY;
    if (game.autoCells) delete game.autoCells[h.cell];
    if (h.action === 'place-star') hEntry.auto = applyAutoX(h.cell);
    if (h.kind === 'wrong-star') {
      // v0.4.0 버그 수정: 오답 별이 만든 자동 ×까지 함께 정리한다.
      // 다른 별(아직 판에 있는 별)이 만든 자동 ×와 사용자가 직접 찍은 ×는 건드리지 않는다.
      var mine = {}, keep = {}, cand = {};
      game.undo.forEach(function (e) {
        if (!e.auto) return;
        var isMine = (e.c === h.cell && e !== hEntry);
        if (isMine) e.correctedByHint = true; // 교정된 오답 별의 자동 × 는 유효성을 잃는다
        e.auto.forEach(function (i) {
          if (isMine) mine[i] = true;
          else if (game.marks[e.c] === STAR) keep[i] = true;
        });
      });
      // v0.4.0 보강(자두 검수): 오답 별보다 먼저 놓여 그 별에 가려 기록되지 않은 다른 별의 자동 ×,
      // 그리고 앞서 교정된 오답 별이 남긴 자동 × 도 현재 판에 남은 별 기준으로 다시 계산해
      // 유효한 × 표시(배제 칸)면 보존하고 아니면 정리한다.
      var wp = game.puzzle, wn = wp.size, wps = wp.stars, wreg = wp.regions;
      var evKeep = Engine.evaluateBoard(wp, game.marks);
      for (var ks = 0; ks < wn * wn; ks++) {
        if (game.marks[ks] !== STAR) continue;
        var kr = Math.floor(ks / wn), kc = ks % wn, kg = wreg[ks];
        var kRow = evKeep.rowCounts[kr] >= wps, kCol = evKeep.colCounts[kc] >= wps, kReg = evKeep.regionCounts[kg] >= wps;
        for (var ki = 0; ki < wn * wn; ki++) {
          if (ki === ks || game.marks[ki] !== EMPTY) continue;
          var kir = Math.floor(ki / wn), kic = ki % wn;
          if ((Math.abs(kir - kr) <= 1 && Math.abs(kic - kc) <= 1) || (kRow && kir === kr) || (kCol && kic === kc) || (kReg && wreg[ki] === kg)) keep[ki] = true;
        }
      }
      game.undo.forEach(function (e) {
        if (!e.auto || !e.auto.length) return;
        if (game.marks[e.c] === STAR || e.correctedByHint) e.auto.forEach(function (i) { if (!keep[i]) cand[i] = true; });
      });
      Object.keys(mine).forEach(function (k) { if (!keep[k]) cand[k] = true; });
      Object.keys(cand).forEach(function (k) {
        var i = +k;
        if (!keep[i] && i !== h.cell && game.marks[i] === EMPTY) { game.marks[i] = UNKNOWN; if (game.autoCells) delete game.autoCells[i]; hEntry.restoreAuto.push(i); }
      });
    }
    game.animCell = h.cell; game.hintCell = h.cell;
    persist();
    sfx('hint');
    flashToast(h.text);
    refreshGame();
    var ev = Engine.evaluateBoard(game.puzzle, game.marks);
    if (ev.win) onWin();
  }

  // ───────────────────────────── 승리 ─────────────────────────────
  function onWin() {
    if (!game || game.solved) return;
    game.solved = true;
    game.elapsed = Math.floor((Date.now() - game.startedAt) / 1000);
    stopTimer(); updateTimer();
    var p = game.puzzle;
    var rating = game.hintUsed === 0 ? 3 : (game.hintUsed === 1 ? 2 : 1);

    if (game.isDaily) {
      var prevDaily = save.dailyCleared[p.date];
      var firstToday = !prevDaily;
      save.dailyCleared[p.date] = {
        rating: prevDaily ? Math.max(prevDaily.rating || 0, rating) : rating,
        timeSec: prevDaily ? Math.min(prevDaily.timeSec || 9999, game.elapsed) : game.elapsed,
        hints: prevDaily ? Math.min(prevDaily.hints || 99, game.hintUsed) : game.hintUsed,
        seed: p.seed || 0
      };
      var dustGain = firstToday ? 5 : 2;
      save.starDust += dustGain;
      touchStreak();
      persist();
      track('daily_clear', { date: p.date, rating: rating, hints: game.hintUsed, timeSec: game.elapsed });
      sfx('win'); haptic(30);
      refreshGame();
      openWinModal({ newCat: -1, upgradeCat: -1, rating: rating, isDaily: true, dustGain: dustGain, dailyCat: (p.seed || 0) % Cats.list.length });
      return;
    }

    var prev = save.cleared[p.id];
    save.cleared[p.id] = {
      rating: prev ? Math.max(prev.rating || 0, rating) : rating,
      timeSec: prev ? Math.min(prev.timeSec || 9999, game.elapsed) : game.elapsed,
      hints: prev ? Math.min(prev.hints || 99, game.hintUsed) : game.hintUsed,
      at: dateStr(new Date())
    };
    save.starDust += 5;
    touchStreak();
    var wasTut = !!(game.tut && game.tut.active);
    if (wasTut) { save.tutorialDone = true; game.tut = null; game.xAnimCells = []; }

    var reward = { newCat: -1, upgradeCat: -1, rating: rating };
    if (p.no <= 12) {
      var ci = p.no - 1;
      if (!(save.twinkle[ci] >= 1)) { save.twinkle[ci] = 1; reward.newCat = ci; }
    } else {
      var cj = (p.no - 13) % 12;
      if ((save.twinkle[cj] || 1) < 2) { save.twinkle[cj] = 2; reward.upgradeCat = cj; }
    }
    persist();
    track('stage_clear', { stage: p.no, rating: rating, hints: game.hintUsed, timeSec: game.elapsed });
    if (wasTut) track('tutorial_complete', { stage: p.no });
    sfx('win'); haptic(30);
    Ads.noteClear();
    refreshGame();
    openWinModal(reward);
  }

  // ── 승리 모달 별자리 선 순차 이어짐 연출 (constellations.js 무변경, DOM SVG 확장) ──
  function enhanceConstellationDraw(container, cat) {
    if (!container || !cat || !Array.isArray(cat.edges) || !Array.isArray(cat.pts)) return;
    var svg = container.querySelector('.constellation-svg.draw');
    if (!svg) return;
    var oldLine = svg.querySelector('.c-line');
    if (!oldLine) return;
    var NS = 'http://www.w3.org/2000/svg';
    var grp = document.createElementNS(NS, 'g');
    grp.setAttribute('class', 'c-edge-group');
    var stepDelay = Math.min(0.11, 1.15 / Math.max(1, cat.edges.length));
    for (var i = 0; i < cat.edges.length; i++) {
      var a = cat.pts[cat.edges[i][0]], b = cat.pts[cat.edges[i][1]];
      if (!a || !b) continue;
      var d = 'M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1];
      var delay = (0.12 + i * stepDelay).toFixed(2) + 's';
      var glow = document.createElementNS(NS, 'path');
      glow.setAttribute('class', 'c-edge-glow');
      glow.setAttribute('d', d);
      glow.setAttribute('fill', 'none');
      glow.setAttribute('stroke', cat.color);
      glow.setAttribute('stroke-width', '3.6');
      glow.setAttribute('stroke-linecap', 'round');
      glow.setAttribute('pathLength', '1');
      glow.style.animationDelay = delay;
      grp.appendChild(glow);

      var edge = document.createElementNS(NS, 'path');
      edge.setAttribute('class', 'c-line c-edge');
      edge.setAttribute('d', d);
      edge.setAttribute('fill', 'none');
      edge.setAttribute('stroke', cat.color);
      edge.setAttribute('stroke-opacity', '0.92');
      edge.setAttribute('stroke-width', '1.75');
      edge.setAttribute('stroke-linecap', 'round');
      edge.setAttribute('pathLength', '1');
      edge.style.animationDelay = delay;
      grp.appendChild(edge);
    }
    oldLine.parentNode.replaceChild(grp, oldLine);
  }

  // ───────────────────────────── 모달 ─────────────────────────────
  var modalDismissable = false;
  function openModal(html, dismissable) {
    var root = $('modal-root');
    root.innerHTML = '<div class="modal-card">' + html + '</div>';
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
    modalDismissable = !!dismissable;
  }
  function closeModal() {
    var root = $('modal-root');
    root.classList.add('hidden'); root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
  }

  function openWinModal(reward) {
    var p = game.puzzle, cats = Cats.list;
    var animCat = null;
    // v0.3.1: 아린 최종 에셋 — 일반 클리어는 활짝 웃는 happy, 일일 퍼즐 완성은 점프(jump)
    var winArin = reward.isDaily ? './assets/arin/arin_jump.png?v=0.4.1' : './assets/arin/arin_happy.png?v=0.4.1';
    var html = '<div class="modal-head win-head"><img class="modal-arin" src="' + winArin + '" alt="" aria-hidden="true">' +
      (reward.isDaily ? '<h2>' + ico('calendar') + ' 오늘의 퍼즐 완성!</h2>' : '<h2>' + ico('sparkle') + ' 별자리 완성!</h2>') + '</div>';
    if (reward.isDaily) {
      var dCat = cats[reward.dailyCat % cats.length];
      animCat = dCat;
      html += '<div class="win-cat"><div class="wc-art">' + Cats.svg(dCat, { uid: 'win', animate: true }) + '</div>' +
        '<div class="wc-name" style="color:' + dCat.color + '">오늘의 수호 고양이 「' + dCat.name + '」</div>' +
        '<div class="wc-title">' + p.date + ' 일일 퍼즐을 클리어했어요!</div></div>';
    } else if (reward.newCat >= 0) {
      var cat = cats[reward.newCat];
      animCat = cat;
      html += '<div class="win-cat"><div class="wc-art">' + Cats.svg(cat, { uid: 'win', animate: true }) + '</div>' +
        '<div class="wc-name" style="color:' + cat.color + '">「' + cat.name + '」</div>' +
        '<div class="wc-title">' + cat.title + ' · 도감에 새 고양이가 깨어났어요!</div></div>' +
        '<p style="text-align:center">' + cat.desc + '</p>';
    } else if (reward.upgradeCat >= 0) {
      var cat2 = cats[reward.upgradeCat];
      animCat = cat2;
      html += '<div class="win-cat"><div class="wc-art">' + Cats.svg(cat2, { uid: 'win', animate: true }) + '</div>' +
        '<div class="wc-name" style="color:' + cat2.color + '">「' + cat2.name + '」 반짝반짝 ✦✦</div>' +
        '<div class="wc-title">' + cat2.title + ' · 반짝임이 한 단계 올라갔어요!</div></div>';
    } else {
      var cat3 = cats[(Math.max(1, p.no) - 1) % cats.length];
      animCat = cat3;
      html += '<div class="win-cat"><div class="wc-art">' + Cats.svg(cat3, { uid: 'win', animate: true }) + '</div>' +
        '<div class="wc-name">「스테이지 ' + p.no + '」 클리어!</div><div class="wc-title">이미 만난 별자리예요. 별가루를 받았어요.</div></div>';
    }
    html += '<div class="win-rate" aria-label="별점 ' + reward.rating + '점">' + ratingHtml(reward.rating) + '</div>';
    var mm = Math.floor(game.elapsed / 60), ss = game.elapsed % 60;
    var timeStr = (mm > 0 ? mm + '분 ' : '') + ss + '초';
    var dustAmt = reward.dustGain || 5;
    if (!reward.isDaily && p.no === 1) {
      html += '<p class="stage-guide" style="text-align:left">다음 2판부터는 ★ 배치 모드로 시작해요 — 별을 놓으면 ×가 자동으로 쳐지고(토글로 끌 수 있어요), 하트는 5판까지 면제예요!</p>';
    }
    html += '<div class="win-rewards"><span>' + ico('sparkle') + ' 별가루 +' + dustAmt + '</span><span>시간 ' + timeStr + '</span><span>' + ico('flame') + ' 연속 ' + save.streak.count + '일</span></div>';

    // 전면광고 자리 (스테이지 11 이상) / 보상형 2배 자리
    if (!reward.isDaily && p.no >= Ads.CONFIG.interstitialFromStageNo) {
      html += '<div class="ad-slot"><span class="as-tag">전면광고 자리</span><span class="as-body">스테이지 ' + p.no + ' 클리어 · 테스트 모드(AdMob 미연동), 다음으로 넘어갈 때 1회 노출 예정</span></div>';
    }
    html += '<div class="ad-slot" id="dust-ad-slot"><span class="as-tag">보상형 광고</span><span class="as-body">광고를 보면 별가루를 한 번 더 받아요 (테스트 모드)</span>' +
      '<button type="button" class="btn primary" id="btn-dust2x">별가루 2배</button></div>';

    var nextIdx = game.idx + 1;
    var hasNext = !reward.isDaily && nextIdx >= 0 && nextIdx < PUZZLES.length;
    html += '<div class="modal-actions">' +
      '<button type="button" class="btn ghost" id="win-home">별지도로</button>' +
      (hasNext ? '<button type="button" class="btn primary" id="win-next">다음 스테이지 →</button>' : '') +
      '</div>';
    openModal(html, false);
    if (animCat) enhanceConstellationDraw($('modal-root'), animCat);

    var dustClaimed = false;
    var dbtn = $('btn-dust2x');
    if (dbtn) dbtn.addEventListener('click', function () {
      if (dustClaimed) return;
      dbtn.disabled = true;
      Ads.showRewarded('dust2x').then(function (res) {
        if (!res.completed) { dbtn.disabled = false; return; }
        dustClaimed = true;
        save.starDust += dustAmt; persist();
        $('dust-ad-slot').innerHTML = '<span class="as-tag">받았어요</span><span class="as-body">' + ico('sparkle') + ' 별가루 +' + dustAmt + ' 를 더 받았어요!</span>';
        sfx('star');
      });
    });
    $('win-home').addEventListener('click', function () { closeModal(); showScreen('home'); });
    var nb = $('win-next');
    if (nb) nb.addEventListener('click', function () { goNext(nextIdx); });
  }

  function goNext(nextIdx) {
    closeModal();
    var p = game ? game.puzzle : null;
    if (p && Ads.shouldShowInterstitial(p.no)) {
      Ads.showInterstitial('clear').then(function () { openStage(nextIdx); });
    } else {
      openStage(nextIdx);
    }
  }

  // 규칙 모달 (규칙 시각화 미니 그림 3종)
  function ruleSvg(kind) {
    if (kind === 'cols') {
      return '<svg viewBox="0 0 54 54"><rect x="4" y="4" width="46" height="46" rx="8" fill="rgba(142,197,255,.18)" stroke="rgba(255,255,255,.5)" stroke-width="1.5"/>' +
        '<path d="M4 23h46M4 31h46M23 4v46M31 4v46" stroke="rgba(255,255,255,.25)" stroke-width="1"/>' +
        '<path d="M27 9 l3.2 6.6 7.3 .9 -5.4 5 1.5 7.2 -6.6 -3.7 -6.6 3.7 1.5 -7.2 -5.4 -5 7.3 -.9 Z" fill="#ffe27a"/>' +
        '<path d="M10 36 l3 6 6 .7 -4.5 4.2 1.2 6 -5.7 -3.2 -5.7 3.2 1.2 -6 -4.5 -4.2 6 -.7 Z" fill="#ffb7d5" transform="translate(3 2) scale(.72)"/>' +
        '<path d="M44 36 l3 6 6 .7 -4.5 4.2 1.2 6 -5.7 -3.2 -5.7 3.2 1.2 -6 -4.5 -4.2 6 -.7 Z" fill="#ffb7d5" transform="translate(-14 2) scale(.72)"/></svg>';
    }
    if (kind === 'dots') {
      return '<svg viewBox="0 0 54 54"><rect x="12" y="12" width="38" height="38" rx="8" fill="rgba(255,226,122,.14)" stroke="rgba(255,255,255,.5)" stroke-width="1.5"/>' +
        '<path d="M12 31h38M31 12v38" stroke="rgba(255,255,255,.25)" stroke-width="1"/>' +
        '<path d="M21 18 l2.4 4.9 5.4 .7 -4 3.7 1.1 5.3 -4.9 -2.7 -4.8 2.7 1 -5.3 -3.9 -3.7 5.4 -.7 Z" fill="#ffe27a"/>' +
        '<circle cx="21" cy="7" r="3" fill="#ffd45c"/><circle cx="41" cy="7" r="3" fill="rgba(255,255,255,.25)"/>' +
        '<circle cx="6" cy="21" r="3" fill="#ffd45c"/><circle cx="6" cy="41" r="3" fill="#ff6b8a"/></svg>';
    }
    if (kind === 'touch') {
      return '<svg viewBox="0 0 54 54"><rect x="4" y="4" width="46" height="46" rx="8" fill="rgba(185,167,255,.16)" stroke="rgba(255,255,255,.5)" stroke-width="1.5"/>' +
        '<path d="M27 16 l4 8.3 9.2 1.1 -6.8 6.3 1.8 9 -8.2 -4.6 -8.2 4.6 1.8 -9 -6.8 -6.3 9.2 -1.1 Z" fill="#ffe27a"/>' +
        '<g stroke="#ff6b8a" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M11 11 l6 6 M17 11 l-6 6"/><path d="M37 11 l6 6 M43 11 l-6 6"/>' +
        '<path d="M11 37 l6 6 M17 37 l-6 6"/><path d="M37 37 l6 6 M43 37 l-6 6"/></g></svg>';
    }
    return '<svg viewBox="0 0 54 54"><rect x="4" y="4" width="46" height="46" rx="8" fill="rgba(127,227,196,.16)" stroke="rgba(255,255,255,.5)" stroke-width="1.5"/>' +
      '<path d="M13 28 l8 8 18 -20" fill="none" stroke="#a8f0dc" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="41" cy="13" r="4" fill="#ffe27a"/><circle cx="12" cy="14" r="2.5" fill="#ffb7d5"/></svg>';
  }

  function openRulesModal() {
    var s = game ? game.puzzle.stars : 1;
    var html = '<div class="modal-head rules-head"><img class="modal-arin sm" src="./assets/arin/arin_tutorial_badge.png?v=0.4.1" alt="" aria-hidden="true"><h2>스타캣 규칙</h2></div>' +
      '<ul class="rules-list">' +
      '<li><span class="ri">' + ruleSvg('cols') + '</span><span>모든 <b>행 · 열 · 구역</b>에 별을 정확히 <b>' + s + '개</b>씩 놓아요.</span></li>' +
      '<li><span class="ri">' + ruleSvg('touch') + '</span><span>별끼리 <b>상하좌우 · 대각</b>으로 붙어 있으면 안 돼요. (주변 8칸은 모두 빈칸)</span></li>' +
      '<li><span class="ri">' + ruleSvg('dots') + '</span><span>판 <b>줄 끝에 있는 작은 점 ●</b>은 그 행·열에 놓인 별 수예요. 점이 다 차면 그 줄 완성, <b>빨간 점</b>은 별이 너무 많다는 뜻이에요.</span></li>' +
      '<li><span class="ri">' + ruleSvg('ok') + '</span><span>모든 행·열·구역이 딱 맞고 별이 붙지 않으면 <b>클리어!</b> 각 퍼즐의 정답은 <b>단 하나</b>예요.</span></li>' +
      '</ul>' +
      '<p style="margin-top:10px">칸을 탭하면 ×표시(빈칸 확정) · 모드를 바꿔 ★를 놓아요. ×/★ 전환 모드는 × → ★ → 지우기 순서로 바뀌어요. 별을 놓으면 <b>자동 ×</b>가 쳐져요(토글로 끌 수 있어요).</p>' +
      '<p>' + ico('heart') + ' 하트는 최대 ' + BALANCE.hearts.max + '개(고양이 목숨 9개) — 오답·충돌 확정 시 1개 줄지만 <b>1~' + BALANCE.hearts.exemptThroughStage + '판은 면제</b>예요. ' + BALANCE.hearts.recoverMinutes + '분마다 1개 회복, 자정에 가득 차요. 잘못 놓은 별 교정 힌트는 <b>광고 없이 무료</b>예요.</p>' +
      '<div class="modal-actions">' +
      (game && game.idx === 0 ? '<button type="button" class="btn ghost" id="rules-tutorial">' + ico('sparkle') + ' 따라 하기 튜토리얼</button>' : '') +
      '<button type="button" class="btn ghost" id="rules-backup">' + ico('save') + ' 백업 · 복원</button>' +
      '<button type="button" class="btn primary" id="rules-close">알겠어요!</button></div>' +
      '<p class="rules-version">스타캣 v' + APP_VERSION + '</p>';
    openModal(html, true);
    $('rules-close').addEventListener('click', closeModal);
    $('rules-backup').addEventListener('click', function () { closeModal(); openBackupModal(); });
    var rt = $('rules-tutorial');
    if (rt) rt.addEventListener('click', function () { closeModal(); openStage(0, { tutorial: true, noHistory: true }); });
  }

  // ── 진행 데이터 백업/복원 모달 (사용자 입력은 절대 innerHTML에 넣지 않음) ──
  function openBackupModal() {
    var html = '<h2>' + ico('save') + ' 진행 데이터 백업 · 복원</h2>' +
      '<p>서버 저장 없이 코드로 기기 간 진행 기록을 옮길 수 있어요.</p>' +
      '<div class="backup-sec">' +
      '<h3>내보내기 (현재 기록 코드)</h3>' +
      '<textarea id="backup-export-code" class="backup-textarea" readonly aria-label="내보내기 백업 코드"></textarea>' +
      '<div class="backup-row"><button type="button" class="btn ghost" id="btn-backup-copy">코드 복사</button></div>' +
      '<p class="backup-msg" id="backup-export-msg" role="status" aria-live="polite"></p>' +
      '</div>' +
      '<div class="backup-sec">' +
      '<h3>불러오기 (백업 코드 붙여넣기)</h3>' +
      '<textarea id="backup-import-code" class="backup-textarea" placeholder="SC1:... 코드를 붙여넣어 주세요" aria-label="불러올 백업 코드"></textarea>' +
      '<div class="backup-row"><button type="button" class="btn primary" id="btn-backup-check">코드 검증하기</button></div>' +
      '<p class="backup-msg" id="backup-import-msg" role="status" aria-live="polite"></p>' +
      '<div id="backup-confirm-box" class="backup-confirm hidden">' +
      '<p id="backup-confirm-summary"></p>' +
      '<div class="backup-row">' +
      '<button type="button" class="btn ghost" id="btn-backup-cancel">취소</button>' +
      '<button type="button" class="btn primary" id="btn-backup-apply">확인 · 덮어쓰기</button>' +
      '</div></div></div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" id="btn-backup-close">닫기</button></div>';
    openModal(html, true);

    var exportEl = $('backup-export-code');
    var exportMsg = $('backup-export-msg');
    var importEl = $('backup-import-code');
    var importMsg = $('backup-import-msg');
    var confirmBox = $('backup-confirm-box');
    var confirmSummary = $('backup-confirm-summary');
    var pendingSave = null;

    exportEl.value = encodeSaveCode(save);

    $('btn-backup-copy').addEventListener('click', function () {
      var code = exportEl.value;
      function ok() { exportMsg.className = 'backup-msg ok'; exportMsg.textContent = '백업 코드를 복사했어요! 안전한 곳에 메모해 두세요.'; sfx('tap'); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(ok).catch(function () {
          exportEl.select();
          try { document.execCommand('copy'); ok(); } catch (e) { exportMsg.className = 'backup-msg err'; exportMsg.textContent = '자동 복사에 실패했어요. 위 상자에서 직접 선택해 복사해 주세요.'; }
        });
      } else {
        exportEl.select();
        try { document.execCommand('copy'); ok(); } catch (e) { exportMsg.className = 'backup-msg err'; exportMsg.textContent = '위 상자에서 코드를 직접 선택해 복사해 주세요.'; }
      }
    });

    $('btn-backup-check').addEventListener('click', function () {
      var res = decodeAndValidateSaveCode(importEl.value);
      if (!res.ok) {
        pendingSave = null;
        confirmBox.classList.add('hidden');
        importMsg.className = 'backup-msg err';
        importMsg.textContent = res.error;
        sfx('erase');
        return;
      }
      pendingSave = res.save;
      var cl = Object.keys(pendingSave.cleared).length;
      var catsN = 0;
      for (var i = 0; i < Cats.list.length; i++) if ((pendingSave.twinkle[i] || 0) >= 1) catsN++;
      importMsg.className = 'backup-msg ok';
      importMsg.textContent = '유효한 백업 코드예요! 아래 내용을 확인 후 적용하세요.';
      confirmSummary.textContent = '클리어 ' + cl + '판 · 고양이 ' + catsN + '/' + Cats.list.length + ' · 별가루 ' + pendingSave.starDust + ' · 하트 ' + pendingSave.hearts.count + '/' + BALANCE.hearts.max + ' · 힌트권 ' + pendingSave.hintTickets + '장 · 연속 ' + (pendingSave.streak.count || 0) + '일 — 현재 기록을 이 백업으로 덮어쓸까요?';
      confirmBox.classList.remove('hidden');
      sfx('tap');
    });

    $('btn-backup-cancel').addEventListener('click', function () {
      pendingSave = null;
      confirmBox.classList.add('hidden');
      importMsg.textContent = '';
    });

    $('btn-backup-apply').addEventListener('click', function () {
      if (!pendingSave) return;
      save = normalizeSave(pendingSave);
      persist();
      closeModal();
      showScreen('home');
      sfx('star');
      note('진행 데이터를 불러왔어요!');
    });

    $('btn-backup-close').addEventListener('click', closeModal);
  }

  // ── 토스트 ──
  var toastTimer = null;
  function flashToast(text) {
    var t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }
  function note(text) { // 홈 등에서 잠깐 뜨는 알림
    var el = document.createElement('div');
    el.className = 'toast show';
    el.style.cssText = 'position:fixed;left:50%;bottom:calc(28px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:70;max-width:86vw;';
    el.textContent = text;
    document.body.appendChild(el);
    sfx('tap');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1800);
  }

  // ───────────────────────────── 이벤트 연결 ─────────────────────────────
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-stage], [data-cell], [data-tab], [data-cat], [data-mode]') : null;
    if (!t) {
      if (e.target === $('modal-root') && modalDismissable) closeModal();
      return;
    }
    if (t.hasAttribute('data-stage')) { openStage(parseInt(t.getAttribute('data-stage'), 10)); return; }
    if (t.hasAttribute('data-cell')) { onCellTap(parseInt(t.getAttribute('data-cell'), 10)); return; }
    if (t.hasAttribute('data-tab')) { switchTab(t.getAttribute('data-tab')); sfx('tap'); return; }
    if (t.hasAttribute('data-mode')) { setMode(t.getAttribute('data-mode')); sfx('tap'); return; }
    if (t.hasAttribute('data-cat')) {
      var ci = parseInt(t.getAttribute('data-cat'), 10), tw = save.twinkle[ci] || 0;
      if (tw >= 1) {
        var cat = Cats.list[ci];
        openModal('<div class="win-cat"><div class="wc-art">' + Cats.svg(cat, { uid: 'detail' }) + '</div>' +
          '<div class="wc-name" style="color:' + cat.color + '">「' + cat.name + '」</div>' +
          '<div class="wc-title">' + cat.title + ' · 반짝임 ' + '✦'.repeat(Math.min(tw, 2)) + '✧'.repeat(Math.max(0, 2 - tw)) + '</div></div>' +
          '<p style="text-align:center">' + cat.desc + '</p>' +
          '<div class="modal-actions"><button type="button" class="btn primary" id="cat-close">닫기</button></div>', true);
        $('cat-close').addEventListener('click', closeModal);
      }
      return;
    }
  });

  $('btn-continue').addEventListener('click', function () {
    var n = nextStageIdx();
    openStage(n >= 0 ? n : 0);
  });
  var dailyBtnEl = $('btn-daily');
  if (dailyBtnEl) dailyBtnEl.addEventListener('click', function () { sfx('tap'); openDailyPuzzle(); });
  var backupBtnEl = $('btn-backup');
  if (backupBtnEl) backupBtnEl.addEventListener('click', function () { sfx('tap'); openBackupModal(); });
  var zoomBtnEl = $('btn-zoom');
  if (zoomBtnEl) zoomBtnEl.addEventListener('click', function () {
    if (!game) return;
    sfx('tap'); haptic(6);
    setZoom(!game.zoomed);
  });
  $('btn-sound').addEventListener('click', function () { sfx('tap'); openSoundModal(); });
  // v0.4.0 BGM: 브라우저 정책상 첫 상호작용에서 AudioContext resume 후 시작
  document.addEventListener('pointerdown', function () { if (save.settings.bgm) bgmStart(); }, { once: true });
  $('btn-back').addEventListener('click', function () { closeModal(); showScreen('home'); });
  $('btn-rules').addEventListener('click', function () { openRulesModal(); });
  $('btn-undo').addEventListener('click', onUndo);
  ['hearts-home', 'hearts-game'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('click', function () { sfx('tap'); openShopModal(); });
  });
  var shopBtnEl = $('btn-shop');
  if (shopBtnEl) shopBtnEl.addEventListener('click', function () { sfx('tap'); openShopModal(); });
  var autoxBtnEl = $('btn-autox');
  if (autoxBtnEl) autoxBtnEl.addEventListener('click', function () {
    save.settings.autoX = !save.settings.autoX; persist(); sfx('tap'); haptic(6);
    refreshGame();
    flashToast(save.settings.autoX ? '자동 × 켜짐 — 별을 놓으면 ×가 자동으로 쳐져요.' : '자동 × 꺼짐 — ×를 직접 표시해 주세요.');
  });
  $('btn-hint').addEventListener('click', onHintClick);
  $('btn-tut-skip').addEventListener('click', skipTutorial);
  $('hero-pet').addEventListener('click', petTap);

  // Android 뒤로 가기 버튼 대응 (게임 화면 → 홈)
  window.addEventListener('popstate', function () {
    if (game && $('screen-game').classList.contains('active')) {
      closeModal(); showScreen('home');
    }
  });
  var _openStage = openStage;
  openStage = function (idx, opts) { _openStage(idx, opts); if (!(opts && opts.noHistory)) { try { history.pushState({ screen: 'game' }, ''); } catch (e) { } } };

  // ── 서비스 워커 등록 + 새 버전 waiting 업데이트 배너 ──
  var swWaiting = null, swRefreshing = false;
  function showSwUpdateBanner(worker) {
    swWaiting = worker || swWaiting;
    var banner = $('sw-update-banner');
    if (banner) banner.classList.remove('hidden');
  }
  function hideSwUpdateBanner() {
    var banner = $('sw-update-banner');
    if (banner) banner.classList.add('hidden');
  }
  var swApplyBtn = $('btn-sw-apply');
  if (swApplyBtn) swApplyBtn.addEventListener('click', function () {
    if (!swWaiting) { hideSwUpdateBanner(); return; }
    swApplyBtn.disabled = true;
    swApplyBtn.textContent = '적용 중…';
    try { swWaiting.postMessage({ type: 'SKIP_WAITING' }); }
    catch (e) { window.location.reload(); }
  });
  var swDismissBtn = $('btn-sw-dismiss');
  if (swDismissBtn) swDismissBtn.addEventListener('click', function () { sfx('tap'); hideSwUpdateBanner(); });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
    // v0.3.2: sw.js가 install에서 skipWaiting + activate에서 clients.claim을 호출한다.
    // 첫 방문(컨트롤러 없음)에서는 claim에 따른 controllerchange가 와도 새로고침하지 않는다(이미 네트워크에서 새 파일을 받은 상태).
    // 기존 컨트롤러가 새 SW로 교체된 경우에만 자동 새로고침해 새 index.html/자산을 즉시 보여 준다.
    var swHadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!swHadController) { swHadController = true; return; }
      if (swRefreshing) return;
      swRefreshing = true;
      window.location.reload();
    });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(function (reg) {
        if (reg.waiting) showSwUpdateBanner(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              showSwUpdateBanner(nw);
            }
          });
        });
      }).catch(function () { /* 미지원/실패 시 온라인 모드로 동작 */ });
    });
  }

  // 원격 데이터(data/*.json)가 새 버전으로 갱신되면 홈 화면을 다시 그린다 (게임 중에는 Remote가 보류)
  function onRemoteData() {
    if (isGameActive()) return;
    renderHome();
  }

  // 시작
  Array.prototype.forEach.call(document.querySelectorAll('[data-ico]'), function (el) { el.innerHTML = ico(el.getAttribute('data-ico')); });
  syncHearts();
  setInterval(function () {
    var before = save.hearts.count;
    syncHearts();
    renderHearts();
    if (save.hearts.count > before && game && !game.solved) flashToast('하트가 1개 회복됐어요! (남은 하트 ' + save.hearts.count + '개)');
  }, 30000);
  petPlay('idle');
  renderHome();
  window.__starcat = {
    openStage: function (i) { openStage(i); },
    openDaily: function () { openDailyPuzzle(); },
    openBackup: function () { openBackupModal(); },
    setZoom: setZoom,
    encodeSaveCode: encodeSaveCode,
    decodeAndValidateSaveCode: decodeAndValidateSaveCode,
    showSwUpdateBanner: showSwUpdateBanner,
    state: function () { return { save: save, game: game, ui: ui }; },
    pet: function () { return { state: petState, frame: petFrame, taps: petTaps }; },
    metrics: function () { var m = Telemetry ? Telemetry.metrics() : {}; if (Remote) m.data = Remote.status(); m.appVersion = APP_VERSION; return m; },
    closeModal: closeModal,
    balance: BALANCE,
    shopItems: SHOP_ITEMS,
    openShop: function () { openShopModal(); },
    openHeartRecovery: function (r) { openHeartRecoveryModal(r); },
    syncHearts: syncHearts,
    audio: function () { return { bgm: save.settings.bgm, sfx: save.settings.sfx, bgmPlaying: !!bgmTimer, ctx: audioCtx ? audioCtx.state : 'none' }; },
    icons: Icons ? Icons.names : [],
    normalizeSave: normalizeSave,
    version: APP_VERSION
  };
  window.addEventListener('starcat:data', onRemoteData);
  if (Telemetry) Telemetry.checkReturnDay();
  if (Remote) Remote.init({ isBusy: isGameActive });
})();
