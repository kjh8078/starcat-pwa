/* ═══════════════════════════════════════════════════════════════
   스타캣 StarCat v0.6.3 — 글리프 SVG 전수 교체 · 접근성·라벨 · 톤 통일 · 힌트권 효용
   - 특수 기호 전수 SVG 교체 (js/icons.js 13종 글리프, .sym/--font-sym 제거, UI 기호 0건)
   - 접근성·라벨 전면 정비 (상점·보유칩·목표별·타이머·진행률·아이템·모드·힌트)
   - 다음 고양이 이름 가림 통일(maskCatName) · 힌트 1단계 중복 토스트 제거
   - 힌트권 효용: 이유 무료 · 1~3판 튜토리얼 무료 · 4판+·일일 배치 시 힌트권 1장(0장 시 획득 모달: 보상형 광고 3회/일 · 별가루 20개) · 오답 교정 무료 · pendingHint 보존
   - 기존 보존 항목 및 starcat.save.v1 하위 호환 전부 유지
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var Engine = window.StarCatEngine;
  var PUZZLES = window.STARCAT_PUZZLES;
  var Cats = window.StarCatCats;
  var Ads = window.StarCatAds;
  var Billing = window.StarCatBilling;
  var Referral = window.StarCatReferral;
  var Telemetry = window.StarCatTelemetry;
  var Remote = window.StarCatRemote;
  var Icons = window.StarCatIcons;
  var AudioEng = window.StarCatAudio;
  function ico(name, cls) { return Icons ? Icons.svg(name, cls) : ''; }
  var GLYPH_MAP = {
    '\u2605': 'gStar',
    '\u2606': 'gStarOutline',
    '\u2726': 'gSpark',
    '\u2727': 'gSparkOutline',
    '\u2715': 'gClose',
    '\u2190': 'gBack',
    '\u2192': 'gNext',
    '\u21BB': 'gCycle',
    '\u21B6': 'gUndo',
    '\u25BE': 'gCaret',
    '\u2713': 'gCheck',
    '\u25B6': 'gPlay',
    '\u25CF': 'gDot'
  };
  function sym(ch, cls) {
    var s = String(ch || ''), out = '';
    for (var i = 0; i < s.length; i++) {
      var g = GLYPH_MAP[s.charAt(i)];
      out += g ? ico(g, cls) : s.charAt(i);
    }
    return out;
  }
  var josa = window.StarCatJosa || (function () {
    var PAIRS = { '은/는': ['은', '는'], '이/가': ['이', '가'], '을/를': ['을', '를'], '와/과': ['과', '와'], '과/와': ['과', '와'] };
    return function (word, pair) {
      var s = String(word || '').replace(/[\s」』"'”’)\]]+$/g, '');
      var hasBatchim = false;
      if (s.length > 0) {
        var code = s.charCodeAt(s.length - 1);
        if (code >= 0xAC00 && code <= 0xD7A3) hasBatchim = ((code - 0xAC00) % 28) !== 0;
      }
      var forms = PAIRS[pair];
      if (!forms) {
        var parts = String(pair || '').split('/');
        forms = [parts[0] || '', parts[1] || parts[0] || ''];
      }
      return hasBatchim ? forms[0] : forms[1];
    };
  })();
  function maskCatName(name) {
    var s = String(name || '');
    if (s.length <= 1) return '?';
    return s.charAt(0) + '?'.repeat(s.length - 1);
  }
  var APP_VERSION = '0.6.3';
  var STORE_PREVIEW = false; // 실연동 전 스토어 상품 UI 숨김 (Google Play 심사 리젝트 방지 · 내부 검수 시 true)

  /* ═══════════ v0.6.3 밸런스 상수 ═══════════
   * 하트: 최대 9 · 오답/충돌 -1 · 1~5판 및 일일 퍼즐 면제 · 60분마다 +1 · 자정 초기화 폐지
   * 별가루 보상: 첫 클리어 +12 (첫 3별 보너스 +5 = 최대 +17) · 재클리어 +3 (첫 3별 달성 시만 +5)
   *            일일 첫 클리어 +15 · 일일 재도전 +2 · 반복 보상(재클리어+일일재도전) 일일 캡 30
   * 광고 일일 상한: 별가루 2배(첫 클리어·일일 첫 클리어만) 3회/일 · 하트 +2 5회/일 · 힌트권 +1 3회/일
   * 별가루 교환소 5종: 힌트권 20 · 하트 가득 회복 30 · 별의 나침반 30 · 달빛 돋보기 40 · 아린의 방울 40
   * 보물상자 3의 배수 순환: 3→compass, 6→magnifier, 9→shield ... */
  var BALANCE = {
    hearts: { max: 9, exemptThroughStage: 5, recoverMinutes: 60, adReward: 2, midnightReset: false },
    dustReward: { clear: 12, reClear: 3, threeStarBonus: 5, dailyFirst: 15, dailyRetry: 2, repeatDailyCap: 30 },
    adCaps: { dust2xDaily: 3, heartDaily: 5, hintDaily: 3 },
    dustShop: { hintTicketCost: 20, heartRefillCost: 30, magnifierCost: 40, shieldCost: 40, compassCost: 30 },
    items: { maxStack: 99, chestCycle: ['compass', 'magnifier', 'shield'], noMissCycle: ['magnifier', 'shield', 'compass'], noMissNeed: 3, compassMinCells: 3 },
    coach: { minMs: 3500, idleHintMs: 60000, maxAutoHints: 2, cooldownsMs: [30000, 90000] },
    autoXDefault: true
  };
  var ITEM_META = {
    magnifier: { id: 'magnifier', name: '달빛 돋보기', icon: 'magnifier', costKey: 'magnifierCost', shortTip: '어느 스테이지에서나 사용 — 빈 정답 칸 1곳에 별을 밝혀 줘요!' },
    shield: { id: 'shield', name: '아린의 방울', icon: 'bell', costKey: 'shieldCost', shortTip: '6판부터 사용 — 다음 실수 1회의 하트 차감과 노미스 기록을 지켜 줘요!' },
    compass: { id: 'compass', name: '별의 나침반', icon: 'compass', costKey: 'compassCost', shortTip: '어느 스테이지에서나 사용 — 미완성 색 구역 1곳에 별이 없는 칸 발자국(×)을 찍어 줘요!' }
  };
  var CHEST_CYCLE = BALANCE.items.chestCycle;
  var DAILY_CACHE_KEY = 'starcat.daily.v1';
  var VALID_THEMES = ['dawn', 'lullaby', 'galaxy', 'nap'];
  function track(name, props) { if (Telemetry) Telemetry.track(name, props); }

  var UNKNOWN = 0, STAR = 1, EMPTY = 2;
  var SAVE_KEY = 'starcat.save.v1';
  var TIERS = [
    { id: 1, icon: 'moon', name: '아기별', meta: '4×4~5×5 · 목표 별 1개' },
    { id: 2, icon: 'halfMoon', name: '초승달', meta: '6×6 · 목표 별 1개' },
    { id: 3, icon: 'fullMoon', name: '보름달', meta: '8×8 · 목표 별 2개' },
    { id: 4, icon: 'galaxy', name: '은하수', meta: '10×10 · 목표 별 2개' }
  ];
  var REGION_COLORS = ['#8ec5ff', '#ff9ec4', '#b9a7ff', '#7fe3c4', '#ffe07a', '#ff9a6e', '#ff8ae0', '#a6e06a', '#c0d4ff', '#7fd9e8'];
  var WEEKDAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'];
  var HAS_MULTI_STAR = PUZZLES.some(function (p) { return p.stars > 1; });

  function tutorialSteps() {
    var total = PUZZLES[0] ? PUZZLES[0].solution.length : 4;
    var first = HAS_MULTI_STAR
      ? '한 줄에 별 하나! (큰 판은 정해진 수만큼) 반짝이는 칸을 눌러 보세요.'
      : '한 줄에 별 하나! 반짝이는 칸을 눌러 첫 번째 별을 놓아 보세요.';
    var steps = [
      first,
      '잘했어요! 별이 놓인 줄과 옆 칸엔 발자국이 자동으로 찍혀요.',
      '규칙은 간단해요 — 가로·세로·색 구역마다 별 하나! 대각선도 안 붙어요.'
    ];
    while (steps.length < total - 1) steps.push('좋아요! 별끼리 닿지 않게 하나만 더 놓아 보세요.');
    steps.push('마지막 별! 이 칸을 누르면 스테이지 1 성공이에요!');
    return steps.slice(0, total);
  }

  function $(id) { return document.getElementById(id); }

  // ───────────────────────────── 저장 · 하위 호환 · 마이그레이션 ─────────────────────────────
  function isPlainObj(v) { return !!(v && typeof v === 'object' && !Array.isArray(v)); }
  function clampInt(v, min, max, fb) {
    var n = typeof v === 'number' && isFinite(v) ? Math.floor(v) : fb;
    if (min != null && n < min) n = min;
    if (max != null && n > max) n = max;
    return n;
  }
  function dateStr(d) {
    var m = ('0' + (d.getMonth() + 1)).slice(-2), day = ('0' + d.getDate()).slice(-2);
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function mondayStr(d) {
    var copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var wd = (copy.getDay() + 6) % 7; // 월=0 .. 일=6
    copy.setDate(copy.getDate() - wd);
    return dateStr(copy);
  }
  function daysBetween(aStr, bStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(aStr || '') || !/^\d{4}-\d{2}-\d{2}$/.test(bStr || '')) return 0;
    var a = new Date(aStr + 'T00:00:00'), b = new Date(bStr + 'T00:00:00');
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  function defaultSave() {
    return {
      v: 1,
      cleared: {},
      twinkle: {},
      dailyCleared: {},
      starDust: 0,
      hintTickets: 0,
      dustFarmDay: { date: '', earned: 0 },
      adCaps: { date: '', dust2x: 0, heart: 0, hint: 0 },
      hearts: { count: BALANCE.hearts.max, updatedAt: 0 },
      streak: { count: 0, last: '', weekStart: '', weekDays: [], freezes: 1, freezeAskedDate: '' },
      settings: { sound: true, bgm: true, sfx: true, autoX: BALANCE.autoXDefault, bgmTheme: 'dawn', lastBgm: true, lastSfx: true },
      stats: { plays: 0, hints: 0, noMissStreak: 0, noMissBonuses: 0 },
      inventory: { magnifier: 0, shield: 0, compass: 0 },
      itemTipsSeen: { magnifier: false, shield: false, compass: false },
      purchases: { noAds: false, starterPack: false },
      referral: { code: '', enteredCode: '' },
      tutorialDone: false,
      petTapped: false
    };
  }

  function normalizeSave(s) {
    var d = defaultSave();
    var hadInput = isPlainObj(s);
    s = hadInput ? s : {};
    var cleared = {}, k, rec;
    if (isPlainObj(s.cleared)) {
      for (k in s.cleared) {
        if (!Object.prototype.hasOwnProperty.call(s.cleared, k)) continue;
        rec = s.cleared[k];
        if (isPlainObj(rec)) {
          var clRating = clampInt(rec.rating, 1, 3, 1);
          cleared[k] = {
            rating: clRating,
            timeSec: clampInt(rec.timeSec, 0, 86400, 0),
            hints: clampInt(rec.hints, 0, 999, 0),
            at: typeof rec.at === 'string' ? rec.at.slice(0, 20) : '',
            threeStarClaimed: rec.threeStarClaimed === true || clRating >= 3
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
    // 기존 유저(v0.4.x) 마이그레이션 판정: inventory가 없고 기존 진행 신호가 있으면 {1,1,1} 선물 병합
    var hasLegacyProgress = hadInput && (
      s.v === 1 || Object.keys(cleared).length > 0 || Object.keys(twinkle).length > 0 ||
      (typeof s.starDust === 'number' && s.starDust > 0) || !!s.tutorialDone
    );
    var inv;
    if (isPlainObj(s.inventory)) {
      inv = {
        magnifier: clampInt(s.inventory.magnifier, 0, BALANCE.items.maxStack, 0),
        shield: clampInt(s.inventory.shield, 0, BALANCE.items.maxStack, 0),
        compass: clampInt(s.inventory.compass, 0, BALANCE.items.maxStack, 0)
      };
    } else if (hasLegacyProgress) {
      inv = { magnifier: 1, shield: 1, compass: 1 };
    } else {
      inv = { magnifier: 0, shield: 0, compass: 0 };
    }

    var streakIn = isPlainObj(s.streak) ? s.streak : d.streak;
    var weekDays = [];
    if (Array.isArray(streakIn.weekDays)) {
      streakIn.weekDays.forEach(function (ds) {
        if (typeof ds === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ds) && weekDays.indexOf(ds) === -1 && weekDays.length < 7) {
          weekDays.push(ds);
        }
      });
    }
    var statsIn = isPlainObj(s.stats) ? s.stats : d.stats;
    var heartsIn = isPlainObj(s.hearts) ? s.hearts : d.hearts; // resetDate 무시·제거, 보유 하트 보존
    var settingsIn = isPlainObj(s.settings) ? s.settings : {};
    var bgmS = typeof settingsIn.bgm === 'boolean' ? settingsIn.bgm : (typeof settingsIn.sound === 'boolean' ? settingsIn.sound : true);
    var sfxS = typeof settingsIn.sfx === 'boolean' ? settingsIn.sfx : (typeof settingsIn.sound === 'boolean' ? settingsIn.sound : true);
    var themeS = (typeof settingsIn.bgmTheme === 'string' && VALID_THEMES.indexOf(settingsIn.bgmTheme) !== -1) ? settingsIn.bgmTheme : 'dawn';
    var nmStreak = typeof statsIn.noMissStreak === 'number' && isFinite(statsIn.noMissStreak) ? Math.floor(statsIn.noMissStreak) : 0;
    if (nmStreak < 0 || nmStreak >= BALANCE.items.noMissNeed) nmStreak = 0;
    var tipsIn = isPlainObj(s.itemTipsSeen) ? s.itemTipsSeen : {};
    var purchasesIn = isPlainObj(s.purchases) ? s.purchases : {};
    var refIn = isPlainObj(s.referral) ? s.referral : {};
    var refCode = typeof refIn.code === 'string' ? refIn.code.trim().toUpperCase().slice(0, 16) : '';
    var refEntered = typeof refIn.enteredCode === 'string' ? refIn.enteredCode.trim().toUpperCase().slice(0, 16) : '';
    var farmIn = isPlainObj(s.dustFarmDay) ? s.dustFarmDay : {};
    var farmDate = (typeof farmIn.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(farmIn.date)) ? farmIn.date : '';
    var adCapsIn = isPlainObj(s.adCaps) ? s.adCaps : {};
    var adCapsDate = (typeof adCapsIn.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(adCapsIn.date)) ? adCapsIn.date : '';

    return {
      v: 1,
      cleared: cleared,
      twinkle: twinkle,
      dailyCleared: dailyCleared,
      starDust: clampInt(s.starDust, 0, 9999999, 0),
      hintTickets: clampInt(s.hintTickets, 0, 9999, 0),
      dustFarmDay: {
        date: farmDate,
        earned: clampInt(farmIn.earned, 0, BALANCE.dustReward.repeatDailyCap, 0)
      },
      adCaps: {
        date: adCapsDate,
        dust2x: clampInt(adCapsIn.dust2x, 0, BALANCE.adCaps.dust2xDaily, 0),
        heart: clampInt(adCapsIn.heart, 0, BALANCE.adCaps.heartDaily, 0),
        hint: clampInt(adCapsIn.hint, 0, BALANCE.adCaps.hintDaily, 0)
      },
      hearts: {
        count: clampInt(heartsIn.count, 0, BALANCE.hearts.max, BALANCE.hearts.max),
        updatedAt: clampInt(heartsIn.updatedAt, 0, 4102444800000, 0)
      },
      streak: {
        count: clampInt(streakIn.count, 0, 99999, 0),
        last: typeof streakIn.last === 'string' ? streakIn.last.slice(0, 20) : '',
        weekStart: typeof streakIn.weekStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(streakIn.weekStart) ? streakIn.weekStart : '',
        weekDays: weekDays,
        freezes: clampInt(streakIn.freezes, 0, 9, 1),
        freezeAskedDate: typeof streakIn.freezeAskedDate === 'string' ? streakIn.freezeAskedDate.slice(0, 10) : ''
      },
      settings: {
        sound: bgmS || sfxS,
        bgm: bgmS,
        sfx: sfxS,
        autoX: typeof settingsIn.autoX === 'boolean' ? settingsIn.autoX : BALANCE.autoXDefault,
        bgmTheme: themeS,
        lastBgm: typeof settingsIn.lastBgm === 'boolean' ? settingsIn.lastBgm : true,
        lastSfx: typeof settingsIn.lastSfx === 'boolean' ? settingsIn.lastSfx : true
      },
      stats: {
        plays: clampInt(statsIn.plays, 0, 9999999, 0),
        hints: clampInt(statsIn.hints, 0, 9999999, 0),
        noMissStreak: nmStreak,
        noMissBonuses: clampInt(statsIn.noMissBonuses, 0, 999999, 0)
      },
      inventory: inv,
      itemTipsSeen: {
        magnifier: !!tipsIn.magnifier,
        shield: !!tipsIn.shield,
        compass: !!tipsIn.compass
      },
      purchases: {
        noAds: purchasesIn.noAds === true,
        starterPack: purchasesIn.starterPack === true
      },
      referral: {
        code: refCode,
        enteredCode: refEntered
      },
      tutorialDone: !!s.tutorialDone,
      petTapped: !!s.petTapped
    };
  }

  var save;
  try { save = normalizeSave(JSON.parse(localStorage.getItem(SAVE_KEY) || 'null')); }
  catch (e) { save = defaultSave(); }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

  function syncDustFarmDay(todayStr) {
    var today = todayStr || dateStr(new Date());
    if (!save.dustFarmDay || save.dustFarmDay.date !== today) {
      save.dustFarmDay = { date: today, earned: 0 };
    }
    return save.dustFarmDay;
  }
  function syncAdCaps(todayStr) {
    var today = todayStr || dateStr(new Date());
    if (!save.adCaps || save.adCaps.date !== today) {
      save.adCaps = { date: today, dust2x: 0, heart: 0, hint: 0 };
    } else if (typeof save.adCaps.hint !== 'number' || !isFinite(save.adCaps.hint)) {
      save.adCaps.hint = 0;
    }
    return save.adCaps;
  }

  // ── 진행 데이터 base64 내보내기 / 불러오기 (SC1: 유지) ──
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
      if (parsed.app !== 'starcat' || !isPlainObj(parsed.save)) return { ok: false, error: '스타캣 백업 코드가 아닙니다.' };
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

  // ───────────────────────────── 주간 유연 스트릭 + 동결권 ─────────────────────────────
  function syncWeeklyStreak(nowDate) {
    var now = nowDate || new Date();
    var mon = mondayStr(now);
    var st = save.streak;
    if (st.weekStart !== mon) {
      st.weekStart = mon;
      st.weekDays = [];
      if (st.last && daysBetween(mon, st.last) >= 0 && daysBetween(mon, st.last) < 7) {
        st.weekDays.push(st.last);
      }
      persist();
    }
  }
  function touchStreak(nowDate) {
    var now = nowDate || new Date();
    var today = dateStr(now);
    syncWeeklyStreak(now);
    var st = save.streak;
    if (st.weekDays.indexOf(today) === -1 && st.weekDays.length < 7) st.weekDays.push(today);
    var y = new Date(now.getTime() - 86400000), yest = dateStr(y);
    if (st.last === today) { /* 오늘 이미 기록 */ }
    else if (st.last === yest) st.count = (st.count || 0) + 1;
    else st.count = 1;
    st.last = today;
  }
  function checkStreakFreezePrompt() {
    var now = new Date(), today = dateStr(now);
    var st = save.streak;
    if (!st.last || st.count < 2 || st.freezes < 1) return;
    var gap = daysBetween(st.last, today);
    if (gap < 2 || st.freezeAskedDate === today) return;
    st.freezeAskedDate = today;
    persist();
    var yest = dateStr(new Date(now.getTime() - 86400000));
    openModal(
      '<h2>' + ico('freeze') + ' 스트릭 동결권 사용</h2>' +
      '<p>잠시 쉬다 오셨군요! 동결권 1개를 쓰면 지금까지 모은 <b>' + st.count + '일 연속 기록</b>을 그대로 이어갈 수 있어요.</p>' +
      '<p>사용하지 않아도 별가루·고양이·아이템은 하나도 사라지지 않아요.</p>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn ghost" id="freeze-skip">괜찮아요</button>' +
      '<button type="button" class="btn primary" id="freeze-use">동결권 쓰기 (' + st.freezes + '개)</button>' +
      '</div>', true);
    $('freeze-skip').addEventListener('click', closeModal);
    $('freeze-use').addEventListener('click', function () {
      save.streak.freezes = Math.max(0, save.streak.freezes - 1);
      save.streak.last = yest;
      persist();
      closeModal();
      renderHome();
      sfx('star');
      note('동결권으로 ' + save.streak.count + '일 연속 기록을 지켰어요!');
    });
  }

  // ── 도감 부여된 진전 (아린 1/12부터) ──
  function isCatUnlocked(i) { return i === 0 || (save.twinkle[i] || 0) >= 1; }
  function unlockedCats() {
    var n = 0;
    for (var i = 0; i < Cats.list.length; i++) if (isCatUnlocked(i)) n++;
    return n;
  }
  function nextCatInfo() {
    for (var i = 0; i < Cats.list.length; i++) {
      if (!isCatUnlocked(i)) {
        var rem = 0;
        for (var s = 0; s <= i && s < PUZZLES.length; s++) {
          if (!save.cleared[PUZZLES[s].id]) rem++;
        }
        return { cat: Cats.list[i], idx: i, remain: Math.max(1, rem) };
      }
    }
    return null;
  }

  // ───────────────────────────── v0.5.0 하트 시스템 (60분/개 · 자정 초기화 폐지) ─────────────────────────────
  function heartsExempt(puzzle) {
    return !!(puzzle && (puzzle.isDaily || (typeof puzzle.no === 'number' && puzzle.no <= BALANCE.hearts.exemptThroughStage)));
  }
  function syncHearts(nowMs) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var h = save.hearts, changed = false;
    if (!h.updatedAt || now < h.updatedAt) {
      // 최초 초기화 또는 기기 시계 역행 가드 (하트가 절대 줄지 않게)
      h.updatedAt = now;
      changed = true;
    }
    if (h.count < BALANCE.hearts.max) {
      var interval = BALANCE.hearts.recoverMinutes * 60000;
      var gained = Math.floor((now - h.updatedAt) / interval);
      if (gained > 0) {
        h.count = Math.min(BALANCE.hearts.max, h.count + gained);
        h.updatedAt = h.count >= BALANCE.hearts.max ? now : h.updatedAt + gained * interval;
        changed = true;
      }
    } else if (h.updatedAt !== now) {
      h.updatedAt = now;
    }
    if (changed) persist();
    return h.count;
  }
  function nextHeartInMin(nowMs) {
    if (save.hearts.count >= BALANCE.hearts.max) return 0;
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var interval = BALANCE.hearts.recoverMinutes * 60000;
    var remain = save.hearts.updatedAt + interval - now;
    return Math.max(1, Math.ceil(remain / 60000));
  }
  function heartsHtml() {
    return ico(save.hearts.count > 0 ? 'heart' : 'heartOff', 'hearts-ico') +
      '<span class="hearts-num">' + save.hearts.count + '/' + BALANCE.hearts.max + '</span>';
  }
  function renderHearts() {
    syncHearts();
    var noteTxt = save.hearts.count >= BALANCE.hearts.max
      ? '하트 가득 · ' + BALANCE.hearts.recoverMinutes + '분마다 1개 회복 · 1~' + BALANCE.hearts.exemptThroughStage + '판·일일 퍼즐 면제'
      : save.hearts.count > 0
        ? '다음 하트까지 약 ' + nextHeartInMin() + '분 (' + BALANCE.hearts.recoverMinutes + '분마다 +1)'
        : '하트 0 · 회복하거나 1~' + BALANCE.hearts.exemptThroughStage + '판·일일 퍼즐을 즐겨 보세요';
    var hLabel = '하트 ' + save.hearts.count + '/' + BALANCE.hearts.max + '개, 하트 회복 · 별가루 교환 열기';
    var hHome = $('hearts-home');
    if (hHome) { hHome.innerHTML = heartsHtml(); hHome.classList.toggle('empty', save.hearts.count <= 0); hHome.setAttribute('aria-label', hLabel); }
    var hGame = $('hearts-game'), ntGame = $('hearts-game-note');
    if (hGame) { hGame.innerHTML = heartsHtml(); hGame.classList.toggle('empty', save.hearts.count <= 0); hGame.setAttribute('aria-label', hLabel); }
    if (ntGame) ntGame.textContent = noteTxt;
  }
  function renderDustHud() {
    var dustEl = $('hud-dust-val');
    if (dustEl) dustEl.textContent = save.starDust;
    var dustChip = $('hud-dust');
    if (dustChip) dustChip.setAttribute('aria-label', '별가루 ' + save.starDust + '개, 별가루 교환 열기');
  }

  function triggerShieldBreakFx() {
    var fx = $('shield-fx');
    if (!fx) return;
    fx.innerHTML = '<div class="sfx-ring">' + ico('bell') + '</div>';
    fx.classList.remove('hidden', 'active');
    void fx.offsetWidth;
    fx.classList.add('active');
    setTimeout(function () { fx.classList.add('hidden'); fx.classList.remove('active'); fx.innerHTML = ''; }, 650);
  }

  function penalizeHeart(cell, reason) {
    if (!game || heartsExempt(game.puzzle)) return false;
    if (!game.penalized) game.penalized = {};
    if (game.penalized[cell]) return false;
    // 아린의 방울 발동: 하트 차감 0 + 노미스 보호!
    if (game.shieldArmed) {
      game.shieldArmed = false;
      game.penalized[cell] = true;
      triggerShieldBreakFx();
      sfx('bellBreak');
      haptic(25);
      renderItemBar();
      flashToast('아린의 방울이 막아 줬어요! 하트·노미스 그대로');
      track('item_shield_block', { stage: game.puzzle.no || 0, reason: reason });
      return false;
    }
    game.penalized[cell] = true;
    game.heartLosses = (game.heartLosses || 0) + 1;
    syncHearts();
    if (save.hearts.count > 0) {
      save.hearts.count--;
      if (save.hearts.count === BALANCE.hearts.max - 1) save.hearts.updatedAt = Date.now();
      persist();
    }
    renderHearts();
    track('heart_lost', { stage: game.puzzle.no || 0, daily: !!game.isDaily, reason: reason, left: save.hearts.count });
    haptic(35);
    if (save.hearts.count <= 0) {
      flashToast('하트 -1 · 하트가 다 떨어졌어요!');
      setTimeout(function () { openHeartRecoveryModal('하트가 다 떨어졌어요. 회복하거나 1~5판·일일 퍼즐로 연습할 수 있어요. (× 표시·실행취소는 지금도 가능해요)', 'pout'); }, 650);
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
  function heartsGate(puzzle) {
    syncHearts();
    if (heartsExempt(puzzle) || save.hearts.count > 0) return true;
    openHeartRecoveryModal('하트가 없어서 이 판은 아직 시작할 수 없어요. 별가루로 회복하거나, 하트 면제인 1~' + BALANCE.hearts.exemptThroughStage + '판·오늘의 퍼즐을 먼저 즐겨 보세요.');
    return false;
  }

  // ───────────────────────────── 별가루 교환소 (5종) ─────────────────────────────
  var SHOP_ITEMS = [
    {
      id: 'hint-ticket', icon: 'bulb', name: '힌트권 1장',
      desc: function () { return '이유 설명 뒤 다음 수 놓기(오답 교정 무료) · 보유 ' + save.hintTickets + '장'; },
      cost: function () { return BALANCE.dustShop.hintTicketCost; },
      canBuy: function () { return { ok: true }; },
      buy: function () { save.hintTickets++; return '힌트권 1장을 받았어요!'; }
    },
    {
      id: 'heart-refill', icon: 'heart', name: '하트 가득 회복',
      desc: function () { return BALANCE.hearts.max + '개까지 즉시 회복 · ' + BALANCE.hearts.recoverMinutes + '분마다 1개 자동 · 지금 ' + save.hearts.count + '/' + BALANCE.hearts.max; },
      cost: function () { return BALANCE.dustShop.heartRefillCost; },
      canBuy: function () { return save.hearts.count >= BALANCE.hearts.max ? { ok: false, error: '하트가 이미 가득해요.' } : { ok: true }; },
      buy: function () { grantHearts(BALANCE.hearts.max, 'dust'); return '하트가 가득 찼어요!'; }
    },
    {
      id: 'magnifier', icon: 'magnifier', name: '달빛 돋보기',
      desc: function () { return '어느 판이든 사용 · 빈 정답 칸 1곳에 별(별점 유지) · 보유 ' + save.inventory.magnifier + '개'; },
      cost: function () { return BALANCE.dustShop.magnifierCost; },
      canBuy: function () { return save.inventory.magnifier >= BALANCE.items.maxStack ? { ok: false, error: '보유 상한(99개)에 도달했어요.' } : { ok: true }; },
      buy: function () { save.inventory.magnifier = Math.min(BALANCE.items.maxStack, save.inventory.magnifier + 1); return '달빛 돋보기 1개를 받았어요!'; }
    },
    {
      id: 'shield', icon: 'bell', name: '아린의 방울',
      desc: function () { return '6판부터 사용(1~' + BALANCE.hearts.exemptThroughStage + '판 면제) · 실수 1회 하트 차감·노미스 보호 · 보유 ' + save.inventory.shield + '개'; },
      cost: function () { return BALANCE.dustShop.shieldCost; },
      canBuy: function () { return save.inventory.shield >= BALANCE.items.maxStack ? { ok: false, error: '보유 상한(99개)에 도달했어요.' } : { ok: true }; },
      buy: function () { save.inventory.shield = Math.min(BALANCE.items.maxStack, save.inventory.shield + 1); return '아린의 방울 1개를 받았어요!'; }
    },
    {
      id: 'compass', icon: 'compass', name: '별의 나침반',
      desc: function () { return '어느 판이든 사용 · 미완성 구역 1곳 발자국(×) 3칸+ · 보유 ' + save.inventory.compass + '개'; },
      cost: function () { return BALANCE.dustShop.compassCost; },
      canBuy: function () { return save.inventory.compass >= BALANCE.items.maxStack ? { ok: false, error: '보유 상한(99개)에 도달했어요.' } : { ok: true }; },
      buy: function () { save.inventory.compass = Math.min(BALANCE.items.maxStack, save.inventory.compass + 1); return '별의 나침반 1개를 받았어요!'; }
    }
  ];

  function isNoAdsOwned() {
    // 실 Google Play Billing 결제 완료 콜백에서만 true가 된다.
    // 이번 RC 빌드(StubBillingAdapter)에서는 어떤 UI 경로로도 true가 되지 않는다.
    return !!(save && save.purchases && save.purchases.noAds === true);
  }

  function applyVerifiedPurchase(productId) {
    // [실연동 전용] Billing.isLive() === true 인 실결제 어댑터의 검증 완료 콜백에서만 호출된다.
    // 웹/테스트 빌드(StubBillingAdapter)에서는 절대 도달하지 않는다.
    if (!Billing || !Billing.isLive()) return false;
    if (productId === 'no_ads') {
      save.purchases.noAds = true;
    } else if (productId === 'starter_pack') {
      if (save.purchases.starterPack) return false;
      save.purchases.starterPack = true;
      save.starDust += 300;
      grantItem('magnifier', 2);
      grantItem('shield', 2);
      grantItem('compass', 2);
    } else if (productId === 'dust_pouch') {
      save.starDust += 150;
    } else {
      return false;
    }
    persist(); renderHearts(); renderDustHud(); renderItemBar();
    if ($('screen-home').classList.contains('active')) renderHome();
    return true;
  }

  function openShopModal(msg, msgKind, highlightId) {
    syncHearts();
    var storeProducts = (Billing && Billing.PRODUCTS) ? Billing.PRODUCTS : [];
    var html = '<h2>' + ico('sparkle') + ' 별가루 교환</h2>' +
      '<div class="shop-wallet">' +
      '<span aria-label="별가루 ' + save.starDust + '개">' + ico('sparkle') + ' 별가루 ' + save.starDust + '</span>' +
      '<span aria-label="하트 ' + save.hearts.count + '/' + BALANCE.hearts.max + '개">' + ico('heart') + ' 하트 ' + save.hearts.count + '/' + BALANCE.hearts.max + '</span>' +
      '<span aria-label="힌트권 ' + save.hintTickets + '장">' + ico('bulb') + ' 힌트권 ' + save.hintTickets + '</span>' +
      '<span aria-label="달빛 돋보기 보유 ' + save.inventory.magnifier + '개">' + ico('magnifier') + ' 돋보기 ' + save.inventory.magnifier + '</span>' +
      '<span aria-label="아린의 방울 보유 ' + save.inventory.shield + '개">' + ico('bell') + ' 방울 ' + save.inventory.shield + '</span>' +
      '<span aria-label="별의 나침반 보유 ' + save.inventory.compass + '개">' + ico('compass') + ' 나침반 ' + save.inventory.compass + '</span>' +
      '</div>' +
      '<p class="shop-guide">' + ico('sparkle') + ' 별가루는 <b>힌트권·하트 회복·아이템 3종</b>으로 교환해요. ' + ico('heart') + ' 하트는 <b>' + BALANCE.hearts.recoverMinutes + '분마다 1개</b> 자동 회복 (최대 ' + BALANCE.hearts.max + '개 · 1~' + BALANCE.hearts.exemptThroughStage + '판·일일 퍼즐 면제)</p>' +
      '<p class="shop-msg ' + (msgKind || 'ok') + (msg ? '' : ' hidden') + '" id="shop-msg" role="status" aria-live="polite"></p>' +
      '<div class="shop-list">';
    SHOP_ITEMS.forEach(function (item) {
      var hi = (highlightId && highlightId === item.id) ? ' highlight' : '';
      var cost = item.cost();
      html += '<div class="shop-item' + hi + '"><span class="si-icon">' + ico(item.icon) + '</span>' +
        '<div class="si-body"><div class="si-name">' + item.name + '</div><div class="si-desc">' + item.desc() + '</div></div>' +
        '<button type="button" class="btn primary si-buy" data-shop="' + item.id + '" aria-label="' + item.name + ', 별가루 ' + cost + '개로 교환">' + ico('sparkle') + ' ' + cost + '</button></div>';
    });
    html += '</div>';

    if (storeProducts.length && STORE_PREVIEW) {
      html += '<div class="store-sec">' +
        '<div class="store-head"><h3>' + ico('store') + ' 스토어 상품</h3><span class="store-badge">Google Play 출시 예정</span></div>' +
        '<p class="store-sub">실제 판매 가격과 결제는 Google Play 스토어 출시 후 연동되어 표시돼요.</p>' +
        '<div class="shop-list">';
      storeProducts.forEach(function (sp) {
        var owned = (sp.id === 'no_ads' && save.purchases.noAds) || (sp.id === 'starter_pack' && save.purchases.starterPack);
        var btnLabel = owned ? '적용 중' : sp.priceText;
        html += '<div class="shop-item store-item"><span class="si-icon">' + ico(sp.icon || 'store') + '</span>' +
          '<div class="si-body"><div class="si-name">' + sp.name + '</div><div class="si-desc">' + sp.desc + '</div></div>' +
          '<button type="button" class="btn ghost si-buy store-buy" data-store="' + sp.id + '" aria-label="' + sp.name + ' ' + btnLabel + '"' + (owned ? ' disabled' : '') + '>' + ico('store') + ' ' + btnLabel + '</button></div>';
      });
      html += '</div>' +
        '<div class="store-foot">' +
        '<button type="button" class="btn ghost store-foot-btn" id="btn-store-restore">' + ico('save') + ' 구매 복원</button>' +
        '<button type="button" class="btn ghost store-foot-btn" id="btn-shop-referral">' + ico('invite') + ' 친구 초대</button>' +
        '</div></div>';
    } else {
      // v0.6.1: 실연동 전 스토어 상품 3종·구매 복원 버튼은 기본 숨김 (Google Play 심사 리젝트 방지 + 390px 스크롤 축소)
      html += '<div class="store-compact">' +
        '<button type="button" class="store-toggle" id="btn-store-info" aria-expanded="false">' +
        '<span class="store-toggle-ico">' + ico('store') + '</span>' +
        '<span class="store-toggle-text"><b>스토어 준비 중</b><small>Google Play 출시 후 열려요</small></span>' +
        '<span class="store-caret" aria-hidden="true">' + ico('gCaret') + '</span></button>' +
        '<div class="store-info hidden" id="store-info">' +
        '<p class="store-sub">Google Play 출시 후 인앱 상품 구매와 구매 복원이 연결돼요. 지금은 별가루 교환과 친구 초대만 이용할 수 있어요.</p></div>' +
        '<div class="store-foot">' +
        '<button type="button" class="btn ghost store-foot-btn" id="btn-shop-referral">' + ico('invite') + ' 친구 초대</button>' +
        '</div></div>';
    }

    html += '<div class="modal-actions"><button type="button" class="btn ghost" id="shop-close">닫기</button></div>';
    openModal(html, true);
    var msgEl = $('shop-msg');
    if (msg && msgEl) {
      msgEl.textContent = msg;
      if (msgEl.scrollIntoView) { try { msgEl.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    }
    if (highlightId) {
      var hlEl = $('modal-root').querySelector('.shop-item.highlight');
      if (hlEl && hlEl.scrollIntoView) { try { hlEl.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    }
    function showShopStatus(text, kind) {
      if (!msgEl) return;
      msgEl.textContent = text;
      msgEl.className = 'shop-msg ' + (kind || 'ok');
      if (msgEl.scrollIntoView) { try { msgEl.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    }
    $('shop-close').addEventListener('click', closeModal);
    var storeInfoBtn = $('btn-store-info');
    if (storeInfoBtn) {
      storeInfoBtn.addEventListener('click', function () {
        var box = $('store-info');
        if (!box) return;
        var nowHidden = box.classList.toggle('hidden');
        storeInfoBtn.classList.toggle('open', !nowHidden);
        storeInfoBtn.setAttribute('aria-expanded', nowHidden ? 'false' : 'true');
        sfx('tap');
      });
    }
    Array.prototype.forEach.call($('modal-root').querySelectorAll('[data-shop]'), function (btn) {
      btn.addEventListener('click', function () { buyShopItem(btn.getAttribute('data-shop')); });
    });
    Array.prototype.forEach.call($('modal-root').querySelectorAll('[data-store]'), function (btn) {
      btn.addEventListener('click', function () {
        if (!Billing) return;
        var pid = btn.getAttribute('data-store');
        btn.disabled = true;
        sfx('tap');
        track('store_product_tap', { productId: pid });
        Billing.purchase(pid).then(function (res) {
          btn.disabled = false;
          if (res && res.ok === true && res.verified === true && Billing.isLive()) {
            // 실연동 경로 (이번 RC 빌드에서는 도달 불가)
            applyVerifiedPurchase(pid);
            sfx('star');
            openShopModal('구매가 완료되었어요!', 'ok');
            return;
          }
          showShopStatus((res && res.message) || '출시 준비 중이에요. Google Play 출시 후 구매할 수 있어요.', 'info');
        }).catch(function () {
          btn.disabled = false;
          showShopStatus('스토어에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.', 'err');
        });
      });
    });
    var restoreBtn = $('btn-store-restore');
    if (restoreBtn) {
      restoreBtn.addEventListener('click', function () {
        if (!Billing) return;
        restoreBtn.disabled = true;
        sfx('tap');
        Billing.restore().then(function (res) {
          restoreBtn.disabled = false;
          showShopStatus((res && res.message) || '구매 복원은 Google Play 출시 후 활성화돼요.', 'info');
        }).catch(function () {
          restoreBtn.disabled = false;
          showShopStatus('구매 복원에 실패했어요.', 'err');
        });
      });
    }
    var refBtn = $('btn-shop-referral');
    if (refBtn) refBtn.addEventListener('click', function () { sfx('tap'); openReferralModal(); });
  }
  function buyShopItem(id) {
    var item = null;
    SHOP_ITEMS.forEach(function (it) { if (it.id === id) item = it; });
    if (!item) return;
    var gate = item.canBuy();
    if (!gate.ok) { openShopModal(gate.error, 'err', id); return; }
    if (save.starDust < item.cost()) {
      openShopModal('별가루가 부족해요. (보유 ' + save.starDust + ' / 필요 ' + item.cost() + ') 스테이지를 클리어해 모아 보세요.', 'err', id);
      return;
    }
    save.starDust -= item.cost();
    var doneMsg = item.buy();
    persist(); renderHearts(); renderDustHud(); renderItemBar();
    if (game && !game.solved) refreshGame();
    if ($('screen-home').classList.contains('active')) renderHome();
    track('dust_spent', { item: item.id, cost: item.cost(), left: save.starDust });
    sfx('star');
    openShopModal(doneMsg, 'ok', id);
  }

  function openHeartRecoveryModal(reason, pose) {
    syncHearts();
    var caps = syncAdCaps();
    var heartArin = pose === 'pout' ? './assets/arin/arin_pout.png?v=' + APP_VERSION : './assets/arin/arin_sleep.png?v=' + APP_VERSION;
    var isFull = save.hearts.count >= BALANCE.hearts.max;
    var heartCapLeft = Math.max(0, BALANCE.adCaps.heartDaily - caps.heart);
    var heartCapReached = heartCapLeft <= 0;
    var noAds = isNoAdsOwned();
    var adRewardAmt = BALANCE.hearts.adReward;
    var adDisabled = isFull || heartCapReached;
    var adBtnLabel = isFull
      ? (noAds ? '광고 제거 적용 중 · 하트 가득' : '광고 보고 하트 +' + adRewardAmt + ' (이미 가득)')
      : heartCapReached
        ? '오늘 광고 하트 회복을 다 받았어요 (' + caps.heart + '/' + BALANCE.adCaps.heartDaily + '회)'
        : (noAds
          ? '광고 제거 적용 중 · 하트 +' + adRewardAmt + ' 받기 (오늘 ' + heartCapLeft + '회 남음)'
          : '광고 보고 하트 +' + adRewardAmt + ' (오늘 ' + heartCapLeft + '회 남음)');
    var html = '<div class="modal-head"><img class="modal-arin" src="' + heartArin + '" alt="" aria-hidden="true"><h2>' + ico('heartOff') + ' 하트 회복</h2></div>' +
      '<div class="shop-wallet"><span aria-label="하트 ' + save.hearts.count + '/' + BALANCE.hearts.max + '개">' + ico('heart') + ' 하트 ' + save.hearts.count + '/' + BALANCE.hearts.max + '</span><span aria-label="별가루 ' + save.starDust + '개">' + ico('sparkle') + ' 별가루 ' + save.starDust + '</span></div>' +
      '<p style="margin-top:8px" id="heart-reason"></p>' +
      '<p>하트는 <b>' + BALANCE.hearts.recoverMinutes + '분마다 1개씩</b> 자동으로 회복돼요.' +
      (!isFull ? ' 다음 하트까지 약 <b>' + nextHeartInMin() + '분</b> 남았어요.' : ' 이미 하트가 가득해요.') + '</p>' +
      '<div class="modal-actions modal-actions-col">' +
      '<button type="button" class="btn ad-reward-btn" id="heart-ad"' + (adDisabled ? ' disabled' : '') + '>' + ico(noAds ? 'heart' : 'play') + ' <span id="heart-ad-label">' + adBtnLabel + '</span></button>' +
      '<button type="button" class="btn primary" id="heart-dust">' + ico('sparkle') + ' 별가루 ' + BALANCE.dustShop.heartRefillCost + '개로 가득 회복</button>' +
      '<button type="button" class="btn ghost" id="heart-practice">' + ico('moon') + ' 하트 면제 1~' + BALANCE.hearts.exemptThroughStage + '판 연습하기</button>' +
      '<button type="button" class="btn ghost" id="heart-daily">' + ico('calendar') + ' 오늘의 퍼즐 풀기 (하트 면제)</button>' +
      '<button type="button" class="btn ghost" id="heart-close">닫기</button></div>';
    openModal(html, true);
    $('heart-reason').textContent = reason || '';
    var heartAdBusy = false;
    var heartAdBtn = $('heart-ad');
    if (heartAdBtn) {
      heartAdBtn.addEventListener('click', function () {
        if (heartAdBusy || heartAdBtn.disabled) return;
        syncHearts();
        if (save.hearts.count >= BALANCE.hearts.max) {
          openHeartRecoveryModal('하트가 이미 가득해요.', pose);
          return;
        }
        var curCaps = syncAdCaps();
        if (curCaps.heart >= BALANCE.adCaps.heartDaily) {
          openHeartRecoveryModal('오늘 광고 하트 회복(' + BALANCE.adCaps.heartDaily + '회)을 다 받았어요.', pose);
          return;
        }
        // 광고 제거 구매 완료 상태: 광고 없이 즉시 보상 지급 (이번 RC 빌드에서는 도달 불가 경로)
        if (isNoAdsOwned()) {
          curCaps.heart++;
          var addedNoAd = grantHearts(adRewardAmt, 'no_ads_reward');
          if ($('screen-home').classList.contains('active')) renderHome();
          sfx('star');
          openHeartRecoveryModal('광고 제거 혜택으로 하트 +' + addedNoAd + '을 받았어요!', 'sleep');
          return;
        }
        if (!Ads) return;
        heartAdBusy = true;
        heartAdBtn.disabled = true;
        var lbl = $('heart-ad-label');
        if (lbl) lbl.textContent = '광고 불러오는 중…';
        Ads.showRewarded('heart').then(function (res) {
          heartAdBusy = false;
          if (res && res.completed) {
            var latestCaps = syncAdCaps();
            if (latestCaps.heart >= BALANCE.adCaps.heartDaily) {
              openHeartRecoveryModal('오늘 광고 하트 회복(' + BALANCE.adCaps.heartDaily + '회)을 다 받았어요.', pose);
              return;
            }
            latestCaps.heart++;
            var added = grantHearts(adRewardAmt, 'ad');
            if ($('screen-home').classList.contains('active')) renderHome();
            sfx('star');
            track('ad_reward_heart', { added: added, left: save.hearts.count, dailyCount: latestCaps.heart });
            openHeartRecoveryModal('하트 +' + added + '이 회복되었어요! (현재 ' + save.hearts.count + '/' + BALANCE.hearts.max + ')', 'sleep');
            note('광고 보상으로 하트 +' + added + '을 받았어요!');
          } else {
            heartAdBtn.disabled = false;
            if (lbl) lbl.textContent = adBtnLabel;
            note('광고를 끝까지 보지 않아 하트가 지급되지 않았어요.');
          }
        }).catch(function () {
          heartAdBusy = false;
          heartAdBtn.disabled = false;
          if (lbl) lbl.textContent = adBtnLabel;
          note('광고를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
        });
      });
    }
    $('heart-dust').addEventListener('click', function () { buyShopItem('heart-refill'); });
    $('heart-practice').addEventListener('click', function () { closeModal(); ui.view = 'map'; showScreen('home'); });
    $('heart-daily').addEventListener('click', function () { closeModal(); openDailyPuzzle(); });
    $('heart-close').addEventListener('click', closeModal);
  }

  function nextStageIdx() {
    for (var i = 0; i < PUZZLES.length; i++) if (!save.cleared[PUZZLES[i].id]) return i;
    return -1;
  }
  function isUnlocked(i) { return i === 0 || !!save.cleared[PUZZLES[i - 1].id]; }
  function clearedCount() { var n = 0; for (var k in save.cleared) if (save.cleared.hasOwnProperty(k)) n++; return n; }

  // ───────────────────────────── 오디오 연동 (js/bgm.js) ─────────────────────────────
  function sfx(kind) { if (AudioEng) AudioEng.sfx(kind); }
  function haptic(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function syncAudio() {
    save.settings.sound = !!(save.settings.bgm || save.settings.sfx);
    if (AudioEng) {
      if (save.settings.bgm) AudioEng.start(save.settings.bgmTheme);
      else AudioEng.stop();
    }
    var btn = $('btn-sound');
    if (btn) {
      btn.innerHTML = ico(save.settings.sound ? 'sound' : 'soundOff');
      btn.classList.toggle('off', !save.settings.sound);
      btn.setAttribute('aria-label', save.settings.sound ? '소리 끄기' : '소리 켜기');
    }
  }
  function quickToggleSound() {
    if (save.settings.bgm || save.settings.sfx) {
      // 끄기 직전 BGM/SFX 조합 기억
      save.settings.lastBgm = save.settings.bgm;
      save.settings.lastSfx = save.settings.sfx;
      save.settings.bgm = false;
      save.settings.sfx = false;
      syncAudio();
      persist();
      note('소리를 껐어요');
    } else {
      var lb = save.settings.lastBgm, ls = save.settings.lastSfx;
      if (!lb && !ls) { lb = true; ls = true; }
      save.settings.bgm = lb;
      save.settings.sfx = ls;
      syncAudio();
      persist();
      if (save.settings.sfx) sfx('tap');
      note('소리를 켰어요');
    }
  }

  function openSettingsModal() {
    var aState = AudioEng ? AudioEng.getState() : { themeName: '새벽별 오르골' };
    var bgmOn = !!save.settings.bgm;
    var sfxOn = !!save.settings.sfx;
    function row(id, label, on) {
      return '<div class="sound-row"><span>' + label + '</span>' +
        '<button type="button" class="autox-toggle' + (on ? '' : ' off') + '" id="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (on ? 'ON' : 'OFF') + '</button></div>';
    }
    var html = '<h2>' + ico('settings') + ' 설정</h2>' +
      '<div class="settings-sec"><h3>' + ico('music') + ' 소리</h3>' +
      row('snd-bgm', '배경음악 (BGM)', bgmOn) +
      row('snd-sfx', '효과음 (SFX)', sfxOn) +
      '<div class="bgm-now-row">' +
      '<span class="bgm-now-text" id="bgm-now">' + (bgmOn ? '지금 흐르는 음악: ' + aState.themeName : 'BGM이 꺼져 있어요') + '</span>' +
      '<button type="button" class="btn ghost bgm-next-btn" id="btn-bgm-next"' + (bgmOn ? '' : ' disabled') + '>다음 곡 ' + ico('gPlay') + '</button>' +
      '</div></div>' +
      '<div class="settings-sec"><h3>데이터</h3><div class="settings-btn-row">' +
      '<button type="button" class="btn ghost block" id="btn-backup">' + ico('save') + ' 데이터 백업 · 복원</button>' +
      '<button type="button" class="btn ghost block" id="btn-referral-settings">' + ico('invite') + ' 친구 초대</button>' +
      '</div></div>' +
      '<div class="settings-sec"><h3>안내</h3><div class="settings-btn-row">' +
      '<button type="button" class="btn ghost block" id="btn-rules-settings">' + ico('star') + ' 규칙 보기</button>' +
      '<a href="./privacy.html?v=' + APP_VERSION + '" class="settings-link">개인정보처리방침</a>' +
      '</div></div>' +
      '<p class="settings-ver">스타캣 v' + APP_VERSION + '</p>' +
      '<div class="modal-actions"><button type="button" class="btn primary" id="settings-close">닫기</button></div>';
    openModal(html, true);
    $('snd-bgm').addEventListener('click', function () {
      save.settings.bgm = !save.settings.bgm;
      if (save.settings.bgm || save.settings.sfx) { save.settings.lastBgm = save.settings.bgm; save.settings.lastSfx = save.settings.sfx; }
      syncAudio(); persist(); openSettingsModal();
    });
    $('snd-sfx').addEventListener('click', function () {
      save.settings.sfx = !save.settings.sfx;
      if (save.settings.bgm || save.settings.sfx) { save.settings.lastBgm = save.settings.bgm; save.settings.lastSfx = save.settings.sfx; }
      syncAudio(); persist(); if (save.settings.sfx) sfx('tap'); openSettingsModal();
    });
    var nextBtn = $('btn-bgm-next');
    if (nextBtn) nextBtn.addEventListener('click', function () {
      if (!save.settings.bgm || !AudioEng) return;
      var newId = AudioEng.nextTheme(true);
      save.settings.bgmTheme = newId;
      persist();
      sfx('tap');
      track('bgm_next', { theme: newId });
      openSettingsModal();
    });
    $('btn-backup').addEventListener('click', function () { sfx('tap'); openBackupModal(); });
    var refSettingsBtn = $('btn-referral-settings');
    if (refSettingsBtn) refSettingsBtn.addEventListener('click', function () { sfx('tap'); openReferralModal(); });
    $('btn-rules-settings').addEventListener('click', function () { sfx('tap'); openRulesModal(); });
    $('settings-close').addEventListener('click', closeModal);
  }

  // ───────────────────────────── 친구 초대 모달 (js/referral.js) ─────────────────────────────
  var pendingRefCode = '';
  function ensureMyReferralCode() {
    if (!save.referral) save.referral = { code: '', enteredCode: '' };
    if (!save.referral.code || (Referral && !Referral.isValidCode(save.referral.code))) {
      save.referral.code = Referral ? Referral.generateCode() : ('STAR-' + Math.random().toString(36).slice(2, 8).toUpperCase());
      persist();
    }
    return save.referral.code;
  }

  function openReferralModal() {
    var myCode = ensureMyReferralCode();
    var configured = !!(Referral && Referral.isConfigured());
    var inviteUrl = Referral ? Referral.buildInviteUrl(myCode) : ('?ref=' + encodeURIComponent(myCode));
    var prefill = pendingRefCode || (save.referral && save.referral.enteredCode) || '';
    var html = '<h2>' + ico('invite') + ' 친구 초대</h2>' +
      (!configured
        ? '<p class="ref-notice" role="note">' + ico('sparkle') + ' 친구 초대 보상은 <b>스토어 출시 후 자동 활성화</b>돼요. 지금은 내 초대 코드를 공유하거나 친구 코드를 미리 기록해 둘 수 있어요.</p>'
        : '<p>친구에게 내 초대 코드를 공유하고, 친구가 준 코드를 입력해 보세요.</p>') +
      '<p class="ref-reward-line">' + ico('gift') + ' 출시 후 친구와 코드를 주고받으면 <b>나와 친구 모두 하트·별가루</b>를 받을 예정이에요. (지금은 지급되지 않아요)</p>' +
      '<div class="ref-sec"><h3>내 초대 코드</h3>' +
      '<div class="ref-code-box"><span class="ref-code-val" id="ref-my-code">' + myCode + '</span>' +
      '<button type="button" class="btn ghost ref-copy-btn" id="btn-ref-copy">' + ico('save') + ' 코드 복사</button></div>' +
      '<button type="button" class="btn primary block ref-share-btn" id="btn-ref-share">' + ico('share') + ' 초대 링크 공유하기</button>' +
      '<p class="ref-hint">초대 링크에는 개인정보가 포함되지 않아요.</p></div>' +
      '<div class="ref-sec"><h3>친구 코드 입력</h3>' +
      '<label class="ref-label" for="ref-input">친구에게 받은 코드 (예: STAR-AB23CD)</label>' +
      '<div class="ref-input-row">' +
      '<input type="text" id="ref-input" class="ref-input" maxlength="16" autocomplete="off" autocapitalize="characters" placeholder="STAR-XXXXXX" aria-label="친구 초대 코드">' +
      '<button type="button" class="btn primary ref-submit-btn" id="ref-submit">확인</button>' +
      '</div>' +
      '<p class="backup-msg" id="ref-msg" role="status" aria-live="polite"></p></div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" id="ref-close">닫기</button></div>';
    openModal(html, true);

    var inputEl = $('ref-input');
    var msgEl = $('ref-msg');
    if (inputEl) inputEl.value = prefill;
    if (pendingRefCode && msgEl) {
      msgEl.className = 'backup-msg ok';
      msgEl.textContent = '초대 링크에서 친구 코드(' + pendingRefCode + ')를 자동으로 채워 두었어요.';
    }

    $('btn-ref-copy').addEventListener('click', function () {
      sfx('tap');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(myCode).then(function () { note('내 초대 코드를 복사했어요!'); }).catch(function () { fallbackCopy(myCode, '내 초대 코드를 복사했어요!'); });
      } else {
        fallbackCopy(myCode, '내 초대 코드를 복사했어요!');
      }
    });
    $('btn-ref-share').addEventListener('click', function () {
      sfx('tap');
      var shareText = '스타캣 별자리 퍼즐 같이 풀어요! 초대 코드: ' + myCode + '\n' + inviteUrl;
      track('referral_share', { configured: configured });
      if (navigator.share) {
        navigator.share({ title: '스타캣 친구 초대', text: shareText, url: inviteUrl }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(inviteUrl).then(function () { note('초대 링크를 복사했어요!'); }).catch(function () { fallbackCopy(inviteUrl, '초대 링크를 복사했어요!'); });
      } else {
        fallbackCopy(inviteUrl, '초대 링크를 복사했어요!');
      }
    });
    var submitBtn = $('ref-submit');
    submitBtn.addEventListener('click', function () {
      if (!Referral || submitBtn.disabled) return;
      submitBtn.disabled = true;
      sfx('tap');
      var rawVal = inputEl ? inputEl.value : '';
      Referral.submitCode(myCode, rawVal).then(function (res) {
        submitBtn.disabled = false;
        if (!msgEl) return;
        if (res && res.status === 'pending_launch') {
          save.referral.enteredCode = res.code || '';
          pendingRefCode = '';
          persist();
          msgEl.className = 'backup-msg ok';
          msgEl.textContent = res.message;
          track('referral_code_saved', { status: 'pending_launch' });
        } else if (res && res.ok) {
          save.referral.enteredCode = res.code || '';
          pendingRefCode = '';
          persist();
          msgEl.className = 'backup-msg ok';
          msgEl.textContent = res.message;
          track('referral_code_verified', { status: res.status });
        } else {
          msgEl.className = 'backup-msg err';
          msgEl.textContent = (res && res.message) || '초대 코드를 확인하지 못했어요.';
        }
      }).catch(function () {
        submitBtn.disabled = false;
        if (msgEl) { msgEl.className = 'backup-msg err'; msgEl.textContent = '초대 코드를 확인하지 못했어요.'; }
      });
    });
    $('ref-close').addEventListener('click', closeModal);
  }

  // ───────────────────────────── 홈 히어로 아린 스프라이트 (보존) ─────────────────────────────
  var PET = {
    cols: 6, rows: 3,
    states: {
      idle: { row: 0, frames: 6, ms: 230, loop: true },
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
  function petBurst() {
    if (!petFx) return;
    for (var i = 0; i < 7; i++) {
      var s = document.createElement('span');
      s.className = 'pet-spark';
      var ang = (-162 + i * 23) * Math.PI / 180, dist = 28 + (i % 3) * 10;
      s.style.setProperty('--tx', Math.round(Math.cos(ang) * dist) + 'px');
      s.style.setProperty('--ty', Math.round(Math.sin(ang) * dist) + 'px');
      s.style.setProperty('--sz', (5 + (i % 3) * 2) + 'px');
      s.style.setProperty('--rot', (i % 2 ? 75 : -65) + 'deg');
      s.style.setProperty('--c', (i % 2 ? '#ffe27a' : '#ffb7d5'));
      petFx.appendChild(s);
      setTimeout((function (el) { return function () { if (el.parentNode) el.parentNode.removeChild(el); }; })(s), 820);
    }
  }
  function petTap() {
    petTaps++;
    if (!save.petTapped) { save.petTapped = true; persist(); var h = $('home-pet-hint'); if (h) h.classList.add('hidden'); }
    sfx('arin'); haptic(8);
    petBurst();
    petPlay('waving');
  }

  // ───────────────────────────── 상태 ─────────────────────────────
  var ui = { view: 'home', newCatDot: false, justCleared: false };
  var game = null;
  var timerId = null;
  var idleTimerId = null;

  // ───────────────────────────── 홈 & 3탭 뷰 렌더링 ─────────────────────────────
  function renderHeroArc() {
    var arc = $('hero-constellation-arc');
    if (!arc) return;
    var u = unlockedCats(), total = Cats.list.length;
    var pts = [], out = [];
    for (var i = 0; i < total; i++) {
      var ang = (-155 + (i / (total - 1)) * 130) * Math.PI / 180;
      var x = 110 + Math.cos(ang) * 90, y = 114 + Math.sin(ang) * 86;
      pts.push([x, y]);
    }
    var lineD = '';
    for (var j = 0; j < u - 1; j++) lineD += 'M' + pts[j][0].toFixed(1) + ' ' + pts[j][1].toFixed(1) + 'L' + pts[j + 1][0].toFixed(1) + ' ' + pts[j + 1][1].toFixed(1);
    if (lineD) out.push('<path d="' + lineD + '" fill="none" stroke="#ffe27a" stroke-width="1.3" stroke-linecap="round"/>');
    for (var k = 0; k < total; k++) {
      var on = k < u;
      out.push('<circle cx="' + pts[k][0].toFixed(1) + '" cy="' + pts[k][1].toFixed(1) + '" r="' + (on ? '2.4' : '1.4') + '" fill="' + (on ? '#ffe27a' : '#dcd6f8') + '" opacity="' + (on ? '0.95' : '0.32') + '"/>');
    }
    arc.innerHTML = out.join('');
  }

  function renderHome() {
    syncWeeklyStreak();
    renderHearts();
    renderDustHud();
    var sndBtn = $('btn-sound');
    if (sndBtn) {
      sndBtn.innerHTML = ico(save.settings.sound ? 'sound' : 'soundOff');
      sndBtn.classList.toggle('off', !save.settings.sound);
    }

    var cl = clearedCount(), total = PUZZLES.length, catsU = unlockedCats();
    // 탭 배지: 별지도는 1 이상일 때만 표시, 도감은 아린 포함 1/12부터
    var mapBadge = $('tab-badge-map');
    if (mapBadge) {
      mapBadge.textContent = cl + '/' + total;
      mapBadge.setAttribute('aria-label', '완료 ' + cl + '판 / ' + total + '판');
      mapBadge.classList.toggle('hidden', cl < 1);
    }
    var colBadge = $('tab-badge-collection');
    if (colBadge) {
      colBadge.textContent = catsU + '/' + Cats.list.length;
      colBadge.setAttribute('aria-label', '해금한 고양이 ' + catsU + '/' + Cats.list.length);
    }
    var colDot = $('tab-dot-collection');
    if (colDot) colDot.classList.toggle('hidden', !ui.newCatDot);

    // 스트릭 조건부 노출 (2일 이상일 때만 작은 필)
    var sPill = $('home-streak-pill');
    if (sPill) {
      var sc = save.streak.count || 0;
      if (sc >= 2) {
        sPill.innerHTML = ico('flame') + ' ' + sc + '일 연속 · 이번 주 ' + save.streak.weekDays.length + '/5일';
        sPill.classList.remove('hidden');
      } else {
        sPill.classList.add('hidden');
      }
    }

    // 아린 첫 방문 1회 마이크로카피
    var petHint = $('home-pet-hint');
    if (petHint) petHint.classList.toggle('hidden', !!save.petTapped);

    // 1줄 대사 (#home-line) + 얇은 진행 바 (다음 고양이 이름 가림 통일)
    var next = nextStageIdx();
    var freshUser = !save.cleared[PUZZLES[0].id] && cl === 0;
    var nc = nextCatInfo();
    var maskedNext = nc ? maskCatName(nc.cat.name) : '';
    var lineEl = $('home-line');
    if (lineEl) {
      if (freshUser) lineEl.textContent = '오늘 밤 별을 모아 볼까요?';
      else if (next < 0) lineEl.textContent = '별자리를 모두 모았어요!';
      else if (nc) lineEl.textContent = '다음 고양이 「' + maskedNext + '」가 기다려요';
      else lineEl.textContent = '별자리를 모두 모았어요!';
    }
    var hpEl = $('home-progress'), fillEl = $('home-progress-fill'), lblEl = $('home-progress-label');
    if (fillEl) fillEl.style.width = Math.round((cl / total) * 100) + '%';
    if (lblEl) {
      lblEl.textContent = nc
        ? (total + '판 중 ' + cl + '판 · 다음 고양이 「' + maskedNext + '」까지 ' + nc.remain + '판')
        : (total + '판 중 ' + cl + '판 완성');
    }
    if (hpEl) {
      hpEl.setAttribute('aria-label', nc
        ? ('완료 ' + cl + '판 / ' + total + '판, 다음 고양이 「' + maskedNext + '」까지 ' + nc.remain + '판')
        : ('완료 ' + cl + '판 / ' + total + '판, 모든 별자리 완성'));
    }
    renderHeroArc();

    // 황금 CTA + 하트 0일 때 회복/연습 동선
    var ctaBtn = $('btn-continue'), ctaLbl = $('continue-label'), zeroGuide = $('home-zero-hearts-guide');
    var nextP = next >= 0 ? PUZZLES[next] : null;
    var zeroBlocked = !!(nextP && !heartsExempt(nextP) && save.hearts.count <= 0);
    if (ctaBtn && ctaLbl) {
      ctaBtn.classList.toggle('cta-recover', zeroBlocked);
      ctaBtn.classList.toggle('cta-sweep', !!ui.justCleared);
      ui.justCleared = false;
      if (zeroBlocked) ctaLbl.textContent = '하트 회복하기';
      else if (freshUser) ctaLbl.textContent = '시작하기';
      else if (next >= 0) ctaLbl.textContent = '스테이지 ' + PUZZLES[next].no + ' 도전';
      else ctaLbl.textContent = '모든 별자리 완성!';
    }
    if (zeroGuide) zeroGuide.classList.toggle('hidden', !zeroBlocked);

    // 오늘의 퍼즐 버튼 (미완료 골드 점 / 완료 체크 SVG)
    var dailyBtn = $('btn-daily'), dailyStatus = $('daily-status');
    if (dailyBtn && dailyStatus) {
      var today = dateStr(new Date());
      var shortDay = today.slice(5).replace('-', '/');
      var dailyDone = !!(save.dailyCleared && save.dailyCleared[today]);
      dailyBtn.classList.toggle('done', dailyDone);
      dailyStatus.innerHTML = dailyDone
        ? (shortDay + ' · ' + ico('gCheck') + ' 완료')
        : (shortDay + ' · 6×6 · 목표 ' + ico('gStar') + ' 1개');
      dailyStatus.setAttribute('aria-label', dailyDone
        ? (shortDay + ' · 완료')
        : (shortDay + ' · 6×6 · 목표 별 1개'));
      dailyBtn.setAttribute('aria-label', dailyDone
        ? ('오늘의 퍼즐, ' + shortDay + ' 완료')
        : ('오늘의 퍼즐 도전, ' + shortDay + ' 6×6 목표 별 1개'));
    }

    renderMapView();
    renderCollection();
  }

  function ratingHtml(r) {
    var h = '';
    for (var i = 0; i < 3; i++) h += i < r ? ico('gStar') : ico('gStar', 'dim');
    return h;
  }

  function renderMapView() {
    var cl = clearedCount(), total = PUZZLES.length;
    var mp = $('map-progress');
    if (mp) {
      mp.textContent = cl + '/' + total;
      mp.setAttribute('aria-label', '완료 ' + cl + '판 / ' + total + '판');
    }
    var ms = $('map-streak');
    if (ms) ms.innerHTML = ico('flame') + ' ' + (save.streak.count || 0) + '일';

    // 주간 도장 7칸 + 동결권
    var wkEl = $('map-weekly-streak');
    if (wkEl) {
      var now = new Date(), today = dateStr(now);
      var monDate = new Date(save.streak.weekStart + 'T00:00:00');
      var doneCount = save.streak.weekDays.length;
      var goalText = doneCount >= 5 ? '이번 주 <b>5일 목표 달성!</b>' : ('이번 주 도장 <b>' + doneCount + '/5일</b>');
      var cells = '';
      for (var d = 0; d < 7; d++) {
        var dt = new Date(monDate.getTime() + d * 86400000);
        var ds = dateStr(dt);
        var done = save.streak.weekDays.indexOf(ds) !== -1;
        cells += '<div class="wk-day' + (done ? ' done' : '') + (ds === today ? ' today' : '') + '" aria-label="' + WEEKDAY_LABELS[d] + '요일 ' + (done ? '완료' : '미완료') + '">' +
          '<span>' + WEEKDAY_LABELS[d] + '</span>' +
          '<span class="wk-mark" aria-hidden="true">' + (done ? ico('gStar') : '·') + '</span></div>';
      }
      wkEl.innerHTML = '<div class="wk-top"><span class="wk-title">' + ico('flame') + ' ' + goalText + '</span>' +
        '<span class="wk-freeze">' + ico('freeze') + ' 동결권 ' + save.streak.freezes + '개</span></div>' +
        '<div class="wk-days">' + cells + '</div>';
    }

    // 12별자리 하늘 진행 선
    var csEl = $('map-constellation-bar');
    if (csEl) {
      var u = unlockedCats(), n = Cats.list.length;
      var pts = [], svg = '<svg viewBox="0 0 320 40" aria-hidden="true">';
      for (var i = 0; i < n; i++) {
        var x = 16 + (i / (n - 1)) * 288;
        var y = 20 + Math.sin(i * 1.15) * 9;
        pts.push([x, y]);
      }
      for (var j = 0; j < n - 1; j++) {
        var lit = (j + 1) < u;
        svg += '<line x1="' + pts[j][0].toFixed(1) + '" y1="' + pts[j][1].toFixed(1) + '" x2="' + pts[j + 1][0].toFixed(1) + '" y2="' + pts[j + 1][1].toFixed(1) + '" stroke="' + (lit ? '#ffe27a' : 'rgba(220,210,255,0.28)') + '" stroke-width="' + (lit ? '2' : '1.2') + '" stroke-dasharray="' + (lit ? 'none' : '3 3') + '"/>';
      }
      for (var k = 0; k < n; k++) {
        var on = k < u;
        svg += '<circle cx="' + pts[k][0].toFixed(1) + '" cy="' + pts[k][1].toFixed(1) + '" r="' + (on ? '4.2' : '2.8') + '" fill="' + (on ? Cats.list[k].color : '#9e96c8') + '" stroke="' + (on ? '#fff8e2' : 'none') + '" stroke-width="1"/>';
      }
      svg += '</svg>';
      var nc = nextCatInfo();
      csEl.innerHTML = svg + '<div class="cs-caption"><span>고양이 별자리 <b>' + u + '/' + n + '</b></span><span>' +
        (nc ? '다음 고양이 「' + maskCatName(nc.cat.name) + '」까지 ' + nc.remain + '판' : '12별자리 모두 깨어남!') + '</span></div>';
    }

    renderStages();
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
          var stLabel = rec ? ('스테이지 ' + p.no + ', 별점 ' + (rec.rating || 1) + '점') : ('스테이지 ' + p.no + ', 미완료');
          html += '<button type="button" class="' + cls + '" data-stage="' + i + '" aria-label="' + stLabel + '">' + dot +
            '<span class="no">' + p.no + '</span><span class="rate">' + (rec ? ratingHtml(rec.rating || 1) : '&nbsp;') + '</span></button>';
        } else {
          html += '<button type="button" class="' + cls + '" data-stage="' + i + '" aria-label="스테이지 ' + p.no + ', 잠김">' + dot +
            '<span class="stage-lock">' + ico('lock') + '</span><span class="no">' + p.no + '</span></button>';
        }
      });
      html += '</div></div>';
    });
    $('tab-stages').innerHTML = html;
  }

  function renderCollection() {
    var catsU = unlockedCats();
    var ccEl = $('collection-count');
    if (ccEl) {
      ccEl.textContent = catsU + '/' + Cats.list.length;
      ccEl.setAttribute('aria-label', '해금한 고양이 ' + catsU + '/' + Cats.list.length);
    }
    var nc = nextCatInfo();
    var subEl = $('collection-next-hint');
    if (subEl) {
      subEl.textContent = nc
        ? (catsU <= 1
          ? ('아린과 함께 시작했어요! 다음 고양이 「' + maskCatName(nc.cat.name) + '」까지 ' + nc.remain + '판 남았어요.')
          : ('다음 고양이 「' + maskCatName(nc.cat.name) + '」까지 ' + nc.remain + '판 남았어요.'))
        : '12고양이 별자리를 모두 깨웠어요!';
    }
    // ARIN_LORE.md 공식 3줄 서사 원문 그대로 보존
    var html = '<div class="collection-guide">' +
      '<img class="cg-arin" src="./assets/arin/arin_idle.png?v=' + APP_VERSION + '" alt="" aria-hidden="true">' +
      '<div class="cg-body"><b>「별을 감아 주는 아침 고양이」</b><span class="cg-sub">ARIN · The Morning Star Kitten</span>' +
      '<span>밤하늘에 사는 고양이 별자리 12종, 그 첫 번째가 아침별 고양이 아린입니다.</span>' +
      '<span>매일 새벽, 마지막까지 남은 작은 별 하나가 아린의 초승달 꼬리(달고리)에 걸려 땅으로 내려옵니다.</span>' +
      '<span>아린의 규칙은 단 하나 — “별과 별 사이엔 발바닥 하나만큼의 사이를 둔다.” 그렇게 떨어진 별을 제자리에 돌려놓을 때마다, 12고양이 별자리가 하나씩 깨어납니다.</span></div></div>' +
      '<div class="collection-grid">';
    Cats.list.forEach(function (cat, i) {
      var tw = save.twinkle[i] || 0, unlocked = isCatUnlocked(i);
      var twHtml = unlocked
        ? sym(tw >= 1 ? '\u2726'.repeat(Math.min(tw, 2)) + '\u2727'.repeat(Math.max(0, 2 - tw)) : '\u2726\u2727')
        : sym('\u2606\u2606');
      var subtitle = unlocked
        ? (i === 0 && tw === 0 ? cat.title + ' · 함께하는 친구' : cat.title)
        : ('스테이지 ' + (i + 1) + ' 클리어 시 해금');
      html += '<div class="cat-card ' + (unlocked ? 'unlocked' : 'locked') + '" data-cat="' + i + '" style="--cat-color:' + cat.color + '">' +
        (unlocked ? '' : '<span class="cc-lock">' + ico('lock') + '</span>') +
        '<div class="cc-art">' + Cats.svg(cat, { dim: !unlocked, uid: 'card' + i }) + '</div>' +
        '<div class="cc-name">' + (unlocked ? cat.name : '???') + '</div>' +
        '<div class="cc-title">' + subtitle + '</div>' +
        '<div class="cc-tw">' + twHtml + '</div></div>';
    });
    html += '</div>';
    $('tab-collection').innerHTML = html;
  }

  function switchView(name) {
    clearToasts();
    if (name !== 'home' && name !== 'map' && name !== 'collection') name = 'home';
    ui.view = name;
    var sh = $('screen-home');
    if (sh) sh.classList.toggle('is-home-view', name === 'home');
    var vh = $('view-home'), vm = $('view-map'), vc = $('view-collection');
    if (vh) vh.classList.toggle('hidden', name !== 'home');
    if (vm) vm.classList.toggle('hidden', name !== 'map');
    if (vc) vc.classList.toggle('hidden', name !== 'collection');
    ['home', 'map', 'collection'].forEach(function (v) {
      var b = $('tab-btn-' + v);
      if (!b) return;
      var active = (v === name);
      b.classList.toggle('active', active);
      if (active) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    if (name === 'collection') {
      ui.newCatDot = false;
      var d = $('tab-dot-collection'); if (d) d.classList.add('hidden');
    }
    if (name === 'home' && AudioEng) AudioEng.onHomeEnter();
    if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
  }

  // ───────────────────────────── 화면 전환 ─────────────────────────────
  function isGameActive() { return !!(game && !game.solved && $('screen-game').classList.contains('active')); }

  function refundUnusedShieldIfLeaving() {
    if (game && game.shieldArmed && !game.solved) {
      save.inventory.shield = Math.min(BALANCE.items.maxStack, save.inventory.shield + 1);
      game.shieldArmed = false;
      persist();
      return true;
    }
    return false;
  }

  function showScreen(name) {
    var shieldRefunded = (name === 'home') && refundUnusedShieldIfLeaving();
    $('screen-home').classList.toggle('active', name === 'home');
    $('screen-game').classList.toggle('active', name === 'game');
    var tb = $('tabbar');
    if (tb) tb.classList.toggle('hidden', name !== 'home');
    if (name === 'home') {
      stopTimer();
      stopIdleCheck();
      setZoom(false);
      if (Remote && Remote.applyPending) Remote.applyPending();
      renderHome();
      switchView(ui.view);
      if (shieldRefunded) note('미사용 아린의 방울을 돌려받았어요!');
    }
  }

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
      } else { vp.scrollLeft = 0; vp.scrollTop = 0; }
    }
  }

  // ───────────────────────────── 구역 선택 & 2단계 힌트 이유 분석 ─────────────────────────────
  // 3판 가이드와 별의 나침반이 공유하는 구역 선택 로직
  function pickGuideRegion(puzzle, ev, minUnknownNonSol) {
    var n = puzzle.size, s = puzzle.stars;
    var solSet = {};
    for (var k = 0; k < puzzle.solution.length; k++) solSet[puzzle.solution[k]] = true;
    var counts = {}, nonSolUnk = {};
    for (var c = 0; c < n * n; c++) {
      var g = puzzle.regions[c];
      counts[g] = (counts[g] || 0) + 1;
      if (!solSet[c] && (!game || game.marks[c] === UNKNOWN)) {
        nonSolUnk[g] = (nonSolUnk[g] || 0) + 1;
      }
    }
    var bestG = -1, bestSize = 9999;
    var minReq = typeof minUnknownNonSol === 'number' ? minUnknownNonSol : 0;
    for (var gStr in counts) {
      if (!Object.prototype.hasOwnProperty.call(counts, gStr)) continue;
      var gid = parseInt(gStr, 10);
      if (ev.regionCounts[gid] >= s) continue;
      if ((nonSolUnk[gid] || 0) < minReq) continue;
      if (counts[gid] < bestSize || (counts[gid] === bestSize && gid < bestG)) {
        bestSize = counts[gid];
        bestG = gid;
      }
    }
    return bestG;
  }

  function pickCoachAnswerCell(puzzle, marks, regionFilter) {
    var h = Engine.findHint(puzzle, marks);
    if (h && h.action === 'place-star' && marks[h.cell] === UNKNOWN) {
      if (regionFilter == null || puzzle.regions[h.cell] === regionFilter) return h.cell;
    }
    for (var i = 0; i < puzzle.solution.length; i++) {
      var c = puzzle.solution[i];
      if (marks[c] === UNKNOWN && (regionFilter == null || puzzle.regions[c] === regionFilter)) return c;
    }
    return -1;
  }

  // 모든 힌트에 구체적 이유 + 실제 하이라이트 대상(행/열/구역/칸)을 산출 (이유 없는 문구 0건)
  function analyzeHintReason(puzzle, marks, h, questionStyle) {
    if (!h) return null;
    var n = puzzle.size, c = h.cell, r = Math.floor(c / n), col = c % n, reg = puzzle.regions[c];
    if (h.kind === 'wrong-star') {
      return {
        focus: { type: 'cell', id: c },
        text: questionStyle ? '빛나는 별이 규칙과 어긋나지 않나요?' : '규칙에 맞지 않는 별을 찾았어요.'
      };
    }
    // 행·열·구역 중 남은 빈칸(UNKNOWN)이 가장 적은 단위 찾기
    var rowUnk = 0, colUnk = 0, regUnk = 0;
    for (var i = 0; i < n * n; i++) {
      if (marks[i] !== UNKNOWN) continue;
      if (Math.floor(i / n) === r) rowUnk++;
      if (i % n === col) colUnk++;
      if (puzzle.regions[i] === reg) regUnk++;
    }
    var unitType = 'region', unitId = reg, unitUnk = regUnk;
    if (rowUnk > 0 && rowUnk < unitUnk) { unitType = 'row'; unitId = r; unitUnk = rowUnk; }
    if (colUnk > 0 && colUnk < unitUnk) { unitType = 'col'; unitId = col; unitUnk = colUnk; }

    var unitName = unitType === 'region' ? '빛나는 색 구역' : (unitType === 'row' ? (r + 1) + '번째 가로줄' : (col + 1) + '번째 세로줄');
    if (questionStyle) {
      return {
        focus: { type: unitType, id: unitId },
        text: unitName + '에 남은 칸이 ' + unitUnk + '개예요. 별 자리가 보이나요?'
      };
    }
    if (h.action === 'place-star') {
      return {
        focus: { type: unitType, id: unitId },
        text: unitName + '은 남은 칸이 ' + unitUnk + '개뿐이라 별 자리가 정해져요!'
      };
    }
    return {
      focus: { type: unitType, id: unitId },
      text: unitName + '의 별 조건 때문에 발자국 칸이 정해져요!'
    };
  }

  function boardSig() {
    if (!game) return '';
    return Array.prototype.join.call(game.marks, '');
  }

  // ── 코치 바 제어 (최소 3.5초 유지, 레이아웃 시프트 없음) ──
  var coachHideTimer = null;
  function showCoach(text, minMs) {
    var bar = $('coach-bar'), txt = $('coach-text');
    if (!bar || !txt) return;
    if (coachHideTimer) { clearTimeout(coachHideTimer); coachHideTimer = null; }
    if (!text) { bar.classList.add('hidden'); return; }
    txt.textContent = text;
    bar.classList.remove('hidden');
    var dur = Math.max(BALANCE.coach.minMs, minMs || BALANCE.coach.minMs);
    coachHideTimer = setTimeout(function () {
      if (bar) bar.classList.add('hidden');
      coachHideTimer = null;
    }, dur);
  }
  function hideCoachNow() {
    if (coachHideTimer) { clearTimeout(coachHideTimer); coachHideTimer = null; }
    var bar = $('coach-bar');
    if (bar) bar.classList.add('hidden');
  }

  // ── 4판+ 막힘(60초 무조작, 직전 정답 침묵 제외) / 같은 유형 실수 2회 ──
  function startIdleCheck() {
    stopIdleCheck();
    idleTimerId = setInterval(function () { checkIdleHint(Date.now()); }, 4000);
  }
  function stopIdleCheck() { if (idleTimerId) { clearInterval(idleTimerId); idleTimerId = null; } }

  function canFireAutoHint(now) {
    if (!game || game.solved || game.tutPending || (game.tut && game.tut.active)) return false;
    if (game.coach && game.coach.stage <= 3) return false;
    if (!$('modal-root').classList.contains('hidden')) return false;
    if (game.autoHintCount >= BALANCE.coach.maxAutoHints) return false;
    if (game.lastAutoHintAt > 0) {
      var cd = BALANCE.coach.cooldownsMs[Math.min(game.autoHintCount - 1, BALANCE.coach.cooldownsMs.length - 1)] || 90000;
      if (now - game.lastAutoHintAt < cd) return false;
    }
    return true;
  }

  function fireAutoHint(now, trigger) {
    var h = Engine.findHint(game.puzzle, game.marks);
    if (!h) return false;
    var reason = analyzeHintReason(game.puzzle, game.marks, h, true);
    if (!reason) return false;
    game.autoHintCount++;
    game.lastAutoHintAt = now;
    game.lastActionAt = now;
    game.hintFocus = reason.focus;
    showCoach(reason.text, 4200);
    refreshGame();
    track('auto_hint', { stage: game.puzzle.no || 0, trigger: trigger, count: game.autoHintCount });
    return true;
  }

  function checkIdleHint(nowMs) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    if (!canFireAutoHint(now)) return false;
    if (game.lastMoveCorrectStar) return false; // 직전 정답 배치 후 생각 중 침묵은 제외
    if (now - game.lastActionAt >= BALANCE.coach.idleHintMs) {
      return fireAutoHint(now, 'idle');
    }
    return false;
  }

  function classifyMissType(puzzle, marks, cell, ev) {
    var n = puzzle.size, r = Math.floor(cell / n), c = cell % n, reg = puzzle.regions[cell];
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      var nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && marks[nr * n + nc] === STAR) return 'adjacent';
    }
    if (ev.regionCounts[reg] > puzzle.stars) return 'region';
    if (ev.rowCounts[r] > puzzle.stars || ev.colCounts[c] > puzzle.stars) return 'row-col';
    return 'wrong-star';
  }

  // ───────────────────────────── 일일 퍼즐 & 스테이지 진입 ─────────────────────────────
  function getDailyPuzzle(day) {
    try {
      var cached = JSON.parse(localStorage.getItem(DAILY_CACHE_KEY) || 'null');
      if (cached && cached.date === day && cached.size && cached.stars && Array.isArray(cached.regions) && cached.regions.length === cached.size * cached.size && Array.isArray(cached.solution)) {
        if (Engine.countSolutions(cached, { limit: 2 }) === 1) return cached;
      }
    } catch (e) {}
    if (!Engine.generateDailyPuzzle) return null;
    var p = Engine.generateDailyPuzzle(day, { size: 6, stars: 1 });
    if (!p) return null;
    try { localStorage.setItem(DAILY_CACHE_KEY, JSON.stringify(p)); } catch (e) {}
    return p;
  }

  function makeNewGameState(idx, p, isDaily, wantTut) {
    clearToasts();
    var now = Date.now();
    return {
      idx: idx, isDaily: !!isDaily, puzzle: p,
      marks: new Uint8Array(p.size * p.size), autoCells: {}, undo: [],
      mode: 'star', hintUsed: 0, startedAt: now, elapsed: 0, solved: false,
      animCell: -1, hintCell: -1, xAnimCells: [], coachPopCells: [],
      tut: null, tutPending: !!wantTut, zoomed: false,
      penalized: {}, heartLosses: 0, mistakes: 0,
      shieldArmed: false,
      coach: null, coachRegionDone: -1, undoPulse: false,
      hintFocus: null, pendingHint: null,
      lastActionAt: now, lastMoveCorrectStar: false,
      lastMissType: '', sameMissCount: 0,
      autoHintCount: 0, lastAutoHintAt: 0
    };
  }

  function openDailyPuzzle(opts) {
    var today = dateStr(new Date());
    var p = getDailyPuzzle(today);
    if (!p) { note('오늘의 퍼즐을 준비하지 못했어요. 잠시 후 다시 시도해 주세요.'); return; }
    if (!heartsGate(p)) return;
    clearToasts();
    game = makeNewGameState(-1, p, true, false);
    showScreen('game');
    setZoom(false);
    hideCoachNow();
    var zb = $('btn-zoom'); if (zb) zb.classList.toggle('hidden', p.size < 8);
    $('game-stage-label').textContent = '오늘의 퍼즐';
    var dailyTierEl = $('game-tier-label');
    if (dailyTierEl) {
      var shortD = today.slice(5).replace('-', '/');
      dailyTierEl.innerHTML = shortD + ' · ' + p.size + '×' + p.size + ' · 목표 ' + ico('gStar') + ' ' + p.stars + '개';
      dailyTierEl.setAttribute('aria-label', shortD + ' · ' + p.size + '×' + p.size + ' · 목표 별 ' + p.stars + '개');
    }
    setMode('star');
    if (AudioEng) AudioEng.onDailyEnter();
    refreshGame();
    save.stats.plays++; persist();
    track('daily_start', { date: today, size: p.size, stars: p.stars, seed: p.seed });
    startTimer();
    startIdleCheck();
    if (!(opts && opts.noHistory)) { try { history.pushState({ screen: 'game' }, ''); } catch (e) {} }
  }

  function openStage(idx, opts) {
    if (Remote && Remote.applyPending && !isGameActive()) Remote.applyPending();
    var p = PUZZLES[idx];
    if (!p) { note('스테이지 정보를 찾을 수 없어요.'); return; }
    if (!isUnlocked(idx)) { note('이전 스테이지를 먼저 클리어해야 열려요!'); return; }
    if (!heartsGate(p)) return;
    clearToasts();
    var wantTut = (opts && typeof opts.tutorial === 'boolean') ? opts.tutorial : (idx === 0 && !save.tutorialDone);
    game = makeNewGameState(idx, p, false, wantTut);

    // 2·3판 단계별 가이드 (미클리어면 튜토리얼 건너뛰기 여부와 무관하게 동작)
    var uncleared = !save.cleared[p.id];
    if (uncleared && p.no === 2) {
      game.coach = { stage: 2, phase: 'wait', ringsShown: 0, maxRings: 2, ringCell: -1, regionId: -1 };
    } else if (uncleared && p.no === 3) {
      var ev0 = Engine.evaluateBoard(p, game.marks);
      var reg = pickGuideRegion(p, ev0, 0);
      if (reg >= 0) {
        var rCell = pickCoachAnswerCell(p, game.marks, reg);
        game.coach = { stage: 3, phase: 'active', ringsShown: 1, maxRings: 1, ringCell: rCell, regionId: reg };
      }
    }

    showScreen('game');
    setZoom(false);
    hideCoachNow();
    var zb = $('btn-zoom'); if (zb) zb.classList.toggle('hidden', p.size < 8);
    $('game-stage-label').textContent = '스테이지 ' + p.no;
    var stageTierEl = $('game-tier-label');
    if (stageTierEl) {
      var tName = tierOf(p.tier).name;
      stageTierEl.innerHTML = tName + ' · ' + p.size + '×' + p.size + ' · 목표 ' + ico('gStar') + ' ' + p.stars + '개';
      stageTierEl.setAttribute('aria-label', tName + ' · ' + p.size + '×' + p.size + ' · 목표 별 ' + p.stars + '개');
    }
    setMode('star');
    if (AudioEng) AudioEng.onStageEnter(p.tier);
    refreshGame();

    if (game.coach && game.coach.stage === 3) {
      showCoach('색 구역마다 별 하나!', 4000);
    } else if (p.no >= 4 && save.streak.last && daysBetween(save.streak.last, dateStr(new Date())) >= 7) {
      showCoach('오랜만이에요! 줄·구역마다 별, 대각선 금지!', 4200);
    }

    save.stats.plays++; persist();
    track('stage_start', { stage: p.no, size: p.size, stars: p.stars });
    if (wantTut) openTutorialExample();
    else { startTimer(); startIdleCheck(); }
    if (!(opts && opts.noHistory)) { try { history.pushState({ screen: 'game' }, ''); } catch (e) {} }
  }

  function tierOf(id) { for (var i = 0; i < TIERS.length; i++) if (TIERS[i].id === id) return TIERS[i]; return TIERS[0]; }

  function modeTip(mode) {
    return mode === 'x' ? '탭하면 발자국(×) · 한 번 더 탭하면 지워져요.'
      : mode === 'star' ? '탭하면 별 배치 · 한 번 더 탭하면 지워져요.'
      : '발자국(×)/별 전환 모드: 탭할 때마다 발자국, 별, 지우기 순서예요.';
  }
  function updateTip() {
    if (!game) return;
    var tutOn = !!(game.tut && game.tut.active && !game.solved);
    $('tap-tip').textContent = game.tutPending ? '완성 예시를 먼저 확인해 보세요!'
      : tutOn ? '반짝이는 칸을 따라 누르면 돼요! 지금은 아래 버튼을 누를 필요 없어요.' : modeTip(game.mode);
  }
  function setMode(mode) {
    if (game) game.mode = mode;
    ['x', 'star', 'cycle'].forEach(function (m) { $('mode-' + m).classList.toggle('active', m === mode); });
    updateTip();
  }

  function startTimer() { stopTimer(); updateTimer(); timerId = setInterval(updateTimer, 1000); }
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
  function updateTimer() {
    if (!game) return;
    var sec = game.solved ? game.elapsed : Math.floor((Date.now() - game.startedAt) / 1000);
    var m = Math.floor(sec / 60), s = sec % 60;
    var timerEl = $('game-timer');
    if (timerEl) {
      timerEl.textContent = ('0' + m).slice(-2) + ':' + ('0' + s).slice(-2);
      timerEl.setAttribute('aria-label', '경과 시간 ' + m + '분 ' + s + '초');
    }
  }
  function fmt2(v) { return (Math.round(v * 10) / 10).toString(); }

  // ── 구역 외곽선 SVG 경로 헬퍼 ──
  function regionBorderPath(p, gid, ox, oy, cs) {
    var n = p.size, bp = '';
    for (var c = 0; c < n * n; c++) {
      if (p.regions[c] !== gid) continue;
      var r = Math.floor(c / n), cc = c % n;
      var x0 = ox + cc * cs, y0 = oy + r * cs;
      if (r === 0 || p.regions[c - n] !== gid) bp += 'M' + x0 + ' ' + y0 + 'h' + cs;
      if (r === n - 1 || p.regions[c + n] !== gid) bp += 'M' + x0 + ' ' + (y0 + cs) + 'h' + cs;
      if (cc === 0 || p.regions[c - 1] !== gid) bp += 'M' + x0 + ' ' + y0 + 'v' + cs;
      if (cc === n - 1 || p.regions[c + 1] !== gid) bp += 'M' + (x0 + cs) + ' ' + y0 + 'v' + cs;
    }
    return bp;
  }

  // ───────────────────────────── 보드 SVG 렌더 (#scPaw 보존) ─────────────────────────────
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
      // v0.4.1 보존: 작은 냥이 발자국 — 자동(.46) / 수동(.82)
      '<symbol id="scPaw" viewBox="-36 -36 72 72"><g transform="translate(0 2) rotate(-8)">' +
        '<path d="M0 -5.5 C6.05 -11.55 16.5 -11 21.45 -3.3 C28.05 6.05 22.55 20.35 9.9 23.65 C4.95 24.97 -4.95 24.97 -9.9 23.65 C-22.55 20.35 -28.05 6.05 -21.45 -3.3 C-16.5 -11 -6.05 -11.55 0 -5.5 Z"/>' +
        '<ellipse cx="-25.85" cy="-14.85" rx="7.5" ry="10.1" transform="rotate(-28 -25.85 -14.85)"/>' +
        '<ellipse cx="-9.46" cy="-28.6" rx="7.7" ry="10.3" transform="rotate(-9 -9.46 -28.6)"/>' +
        '<ellipse cx="9.46" cy="-28.6" rx="7.7" ry="10.3" transform="rotate(9 9.46 -28.6)"/>' +
        '<ellipse cx="25.85" cy="-14.85" rx="7.5" ry="10.1" transform="rotate(28 25.85 -14.85)"/>' +
      '</g></symbol>' +
      '<filter id="scGlow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '</defs>');
    out.push('<rect class="c-board-bg" x="' + fmt2(ox) + '" y="' + fmt2(oy) + '" width="' + (n * cs) + '" height="' + (n * cs) + '" rx="1.4"/>');
    var c, r, cc, gid, i;
    for (c = 0; c < n * n; c++) {
      r = Math.floor(c / n); cc = c % n; gid = p.regions[c];
      var done = ev.regionCounts[gid] === s;
      out.push('<rect class="cell-fill' + (done ? ' region-done' : '') + '" x="' + (ox + cc * cs) + '" y="' + (oy + r * cs) + '" width="' + cs + '" height="' + cs + '" fill="' + REGION_COLORS[gid % REGION_COLORS.length] + '" fill-opacity="0.38"/>');
    }
    var gp = '';
    for (i = 1; i < n; i++) gp += 'M' + (ox + i * cs) + ' ' + oy + 'V' + (oy + n * cs) + 'M' + ox + ' ' + (oy + i * cs) + 'H' + (ox + n * cs);
    out.push('<path class="c-grid" d="' + gp + '"/>');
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

    // 3판 가이드 구역 테두리 하이라이트 (색+테두리 이중 단서)
    if (g.coach && g.coach.regionId >= 0 && !g.solved) {
      out.push('<path class="c-coach-region" d="' + regionBorderPath(p, g.coach.regionId, ox, oy, cs) + '"/>');
    }
    if (g.coachRegionDone >= 0) {
      out.push('<path class="c-coach-region-done" d="' + regionBorderPath(p, g.coachRegionDone, ox, oy, cs) + '"/>');
    }

    // 2단계 힌트 / 자동 힌트 이유 하이라이트 (행·열·구역·칸)
    if (g.hintFocus && !g.solved) {
      var hf = g.hintFocus;
      if (hf.type === 'row') {
        out.push('<rect class="c-focus-unit" x="' + fmt2(ox + 0.2) + '" y="' + fmt2(oy + hf.id * cs + 0.2) + '" width="' + fmt2(n * cs - 0.4) + '" height="' + fmt2(cs - 0.4) + '" rx="1.2"/>');
      } else if (hf.type === 'col') {
        out.push('<rect class="c-focus-unit" x="' + fmt2(ox + hf.id * cs + 0.2) + '" y="' + fmt2(oy + 0.2) + '" width="' + fmt2(cs - 0.4) + '" height="' + fmt2(n * cs - 0.4) + '" rx="1.2"/>');
      } else if (hf.type === 'region') {
        out.push('<path class="c-focus-unit" d="' + regionBorderPath(p, hf.id, ox, oy, cs) + '"/>');
      } else if (hf.type === 'cell') {
        out.push('<rect class="c-focus-unit" x="' + fmt2(ox + (hf.id % n) * cs + 0.3) + '" y="' + fmt2(oy + Math.floor(hf.id / n) * cs + 0.3) + '" width="' + fmt2(cs - 0.6) + '" height="' + fmt2(cs - 0.6) + '" rx="1.2"/>');
      }
    }

    // 1판 튜토리얼 딤
    if (tutCell >= 0) {
      var tRow = Math.floor(tutCell / n), tCol = tutCell % n, tX = ox + tCol * cs, tY = oy + tRow * cs;
      var dimAttr = ' class="c-tut-dim" fill="rgba(12,9,36,.52)"';
      if (tY > oy) out.push('<rect' + dimAttr + ' x="' + fmt2(ox) + '" y="' + fmt2(oy) + '" width="' + fmt2(n * cs) + '" height="' + fmt2(tY - oy) + '"/>');
      if (tY + cs < oy + n * cs) out.push('<rect' + dimAttr + ' x="' + fmt2(ox) + '" y="' + fmt2(tY + cs) + '" width="' + fmt2(n * cs) + '" height="' + fmt2(oy + n * cs - (tY + cs)) + '"/>');
      if (tX > ox) out.push('<rect' + dimAttr + ' x="' + fmt2(ox) + '" y="' + fmt2(tY) + '" width="' + fmt2(tX - ox) + '" height="' + fmt2(cs) + '"/>');
      if (tX + cs < ox + n * cs) out.push('<rect' + dimAttr + ' x="' + fmt2(tX + cs) + '" y="' + fmt2(tY) + '" width="' + fmt2(ox + n * cs - (tX + cs)) + '" height="' + fmt2(cs) + '"/>');
    }

    // 행·열 헤더 점
    var dr = 0.95, gapD = 1.55;
    for (cc = 0; cc < n; cc++) {
      var k = ev.colCounts[cc], over = k > s;
      for (i = 0; i < s; i++) {
        var dx = ox + (cc + 0.5) * cs + (i - (s - 1) / 2) * gapD * 2;
        out.push('<circle class="' + (over ? 'c-dot-over' : (i < k ? 'c-dot-on' : 'c-dot-off')) + '" cx="' + fmt2(dx) + '" cy="' + fmt2(oy - HEAD * 0.5) + '" r="' + dr + '"/>');
      }
    }
    for (r = 0; r < n; r++) {
      var kr = ev.rowCounts[r], overR = kr > s;
      for (i = 0; i < s; i++) {
        var dy = oy + (r + 0.5) * cs + (i - (s - 1) / 2) * gapD * 2;
        out.push('<circle class="' + (overR ? 'c-dot-over' : (i < kr ? 'c-dot-on' : 'c-dot-off')) + '" cx="' + fmt2(ox - HEAD * 0.5) + '" cy="' + fmt2(dy) + '" r="' + dr + '"/>');
      }
    }

    // 힌트·돋보기 배치 링
    if (g.hintCell >= 0) {
      var hc = g.hintCell;
      out.push('<rect class="c-hint-ring" x="' + (ox + (hc % n) * cs + 0.35) + '" y="' + (oy + Math.floor(hc / n) * cs + 0.35) + '" width="' + (cs - 0.7) + '" height="' + (cs - 0.7) + '" rx="1.2"/>');
    }
    // 2·3판 가이드 링 (페이딩)
    if (g.coach && g.coach.ringCell >= 0 && !g.solved && g.marks[g.coach.ringCell] === UNKNOWN) {
      var rc = g.coach.ringCell;
      out.push('<rect class="c-coach-ring" x="' + fmt2(ox + (rc % n) * cs + 0.35) + '" y="' + fmt2(oy + Math.floor(rc / n) * cs + 0.35) + '" width="' + fmt2(cs - 0.7) + '" height="' + fmt2(cs - 0.7) + '" rx="1.3"/>');
    }

    // ★ · 작은 냥이 발자국
    for (c = 0; c < n * n; c++) {
      var m = g.marks[c];
      if (m === UNKNOWN) continue;
      var cx = ox + (c % n + 0.5) * cs, cy = oy + (Math.floor(c / n) + 0.5) * cs;
      var pop = (g.animCell === c) ? ' pop' : '';
      if (m === STAR) {
        var sz = cs * 0.86;
        out.push('<use href="#scStar" class="c-star' + pop + '" x="' + fmt2(cx - sz / 2) + '" y="' + fmt2(cy - sz / 2) + '" width="' + fmt2(sz) + '" height="' + fmt2(sz) + '" filter="url(#scGlow)"/>');
      } else if (m === EMPTY) {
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
        } else if (g.coachPopCells && g.coachPopCells.length) {
          var cpi = g.coachPopCells.indexOf(c);
          if (cpi >= 0) { pCls += ' c-coach-pop'; pStyle = ' style="animation-delay:' + (cpi * 28) + 'ms"'; }
        }
        out.push('<use href="#scPaw" class="' + pCls + '"' + pStyle + ' x="' + fmt2(cx - psz / 2) + '" y="' + fmt2(cy - psz / 2) + '" width="' + fmt2(psz) + '" height="' + fmt2(psz) + '"/>');
      }
    }

    // 충돌 표시
    for (i = 0; i < ev.conflict.length; i++) {
      c = ev.conflict[i];
      out.push('<rect class="c-conflict" x="' + (ox + (c % n) * cs + 0.3) + '" y="' + (oy + Math.floor(c / n) * cs + 0.3) + '" width="' + (cs - 0.6) + '" height="' + (cs - 0.6) + '" rx="1.2"/>');
    }

    // 1판 튜토리얼 황금 링 + 발바닥
    if (tutCell >= 0) {
      var gx = ox + (tutCell % n) * cs, gy = oy + Math.floor(tutCell / n) * cs, gcx = gx + cs / 2, gcy = gy + cs / 2;
      out.push('<g class="c-tut-layer">');
      out.push('<rect class="c-tut-glow" x="' + fmt2(gx + 0.18) + '" y="' + fmt2(gy + 0.18) + '" width="' + fmt2(cs - 0.36) + '" height="' + fmt2(cs - 0.36) + '" rx="1.3"/>');
      out.push('<rect class="c-tut-ripple" x="' + fmt2(gx + 0.5) + '" y="' + fmt2(gy + 0.5) + '" width="' + fmt2(cs - 1) + '" height="' + fmt2(cs - 1) + '" rx="1.1"/>');
      out.push('<rect class="c-tut-ring" data-tut-cell="' + tutCell + '" x="' + fmt2(gx + 0.25) + '" y="' + fmt2(gy + 0.25) + '" width="' + fmt2(cs - 0.5) + '" height="' + fmt2(cs - 0.5) + '" rx="1.35"/>');
      out.push('<path class="c-tut-spark" filter="url(#scGlow)" transform="translate(' + fmt2(gx + 1.55) + ' ' + fmt2(gy + 1.55) + ') scale(.85)" d="M0 -1 L0.28 -0.28 1 0 0.28 0.28 0 1 -0.28 0.28 -1 0 -0.28 -0.28 Z"/>');
      out.push('<path class="c-tut-spark" filter="url(#scGlow)" style="animation-delay:.5s" transform="translate(' + fmt2(gx + cs - 1.45) + ' ' + fmt2(gy + 1.75) + ') scale(.62)" d="M0 -1 L0.28 -0.28 1 0 0.28 0.28 0 1 -0.28 0.28 -1 0 -0.28 -0.28 Z"/>');
      out.push('<g transform="translate(' + fmt2(gcx) + ' ' + fmt2(gcy + 0.35) + ')"><g class="c-tut-hand">' +
        '<path d="M0 -0.5 C0.55 -1.05 1.5 -1.0 1.95 -0.3 C2.55 0.55 2.05 1.85 0.9 2.15 C0.45 2.27 -0.45 2.27 -0.9 2.15 C-2.05 1.85 -2.55 0.55 -1.95 -0.3 C-1.5 -1.0 -0.55 -1.05 0 -0.5 Z"/>' +
        '<ellipse cx="-2.35" cy="-1.35" rx="0.68" ry="0.92" transform="rotate(-28 -2.35 -1.35)"/>' +
        '<ellipse cx="-0.86" cy="-2.6" rx="0.7" ry="0.94" transform="rotate(-9 -0.86 -2.6)"/>' +
        '<ellipse cx="0.86" cy="-2.6" rx="0.7" ry="0.94" transform="rotate(9 0.86 -2.6)"/>' +
        '<ellipse cx="2.35" cy="-1.35" rx="0.68" ry="0.92" transform="rotate(28 2.35 -1.35)"/>' +
        '<ellipse class="c-tut-shine" cx="-1.1" cy="0.25" rx="0.45" ry="0.28" transform="rotate(-28 -1.1 0.25)"/>' +
        '</g></g></g>');
    }
    for (c = 0; c < n * n; c++) {
      out.push('<rect class="c-hit" data-cell="' + c + '" x="' + (ox + (c % n) * cs) + '" y="' + (oy + Math.floor(c / n) * cs) + '" width="' + cs + '" height="' + cs + '"/>');
    }
    out.push('</svg>');
    return out.join('');
  }

  function renderItemBar() {
    var bar = $('item-bar');
    if (!bar) return;
    var tutLocked = !!(game && ((game.tut && game.tut.active) || game.tutPending || game.solved));
    bar.classList.toggle('tut-locked', tutLocked);
    var exempt = !!(game && heartsExempt(game.puzzle));
    ['magnifier', 'shield', 'compass'].forEach(function (id) {
      var slot = $('item-' + id), cntEl = $('cnt-' + id);
      var cnt = save.inventory[id] || 0;
      if (cntEl) cntEl.textContent = cnt > 0 ? '×' + cnt : '0';
      if (id === 'shield') {
        var badgeEl = $('shield-badge');
        if (badgeEl) {
          badgeEl.textContent = exempt ? ((game && game.isDaily) ? '면제' : (BALANCE.hearts.exemptThroughStage + 1) + '판부터') : '';
        }
      }
      if (slot) {
        var meta = ITEM_META[id];
        var shieldExempt = id === 'shield' && exempt;
        var shieldOn = id === 'shield' && !!(game && game.shieldArmed);
        slot.classList.toggle('empty', cnt <= 0);
        slot.classList.toggle('armed', shieldOn);
        slot.classList.toggle('exempt', shieldExempt);
        if (id === 'shield') {
          if (shieldExempt) {
            slot.setAttribute('aria-disabled', 'true');
            slot.title = (game && game.isDaily)
              ? '오늘의 퍼즐은 하트 면제라 사용할 수 없어요'
              : (BALANCE.hearts.exemptThroughStage + 1) + '판부터 사용할 수 있어요 (1~' + BALANCE.hearts.exemptThroughStage + '판은 하트 면제)';
            slot.setAttribute('aria-label', meta.name + ', 보유 ' + cnt + '개, ' + ((game && game.isDaily) ? '일일 퍼즐 하트 면제' : (BALANCE.hearts.exemptThroughStage + 1) + '판부터 사용 가능'));
          } else {
            slot.removeAttribute('aria-disabled');
            slot.title = '다음 실수 1회의 하트 차감과 노미스를 지켜 줘요';
            slot.setAttribute('aria-label', meta.name + (shieldOn ? ', 켜짐' : '') + ', 보유 ' + cnt + '개');
          }
        } else if (meta) {
          slot.setAttribute('aria-label', meta.name + ', 보유 ' + cnt + '개');
        }
        slot.disabled = tutLocked;
      }
    });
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
    // 2단계 힌트 버튼 라벨·칩·aria-label (v0.6.3 힌트권 효용 연동)
    var isStep2 = !!(game.pendingHint && game.pendingHint.sig === boardSig());
    var freeStage = isHintFreeStage(p);
    var tickets = save.hintTickets || 0;
    var hBtn = $('btn-hint'), hLbl = $('hint-label'), chip = $('hint-chip');
    if (hBtn) hBtn.classList.toggle('step2', isStep2);
    if (hLbl) hLbl.textContent = isStep2 ? '힌트 배치' : '힌트';
    var chipText, hintAria;
    if (freeStage) {
      chipText = '튜토리얼 무료';
      hintAria = isStep2 ? '힌트 배치, 튜토리얼 무료' : '힌트 이유 보기, 튜토리얼 무료';
    } else if (isStep2) {
      if (tickets > 0) {
        chipText = '힌트권 ' + tickets + '장 사용';
        hintAria = '힌트 배치, 힌트권 1장 사용, 보유 ' + tickets + '장';
      } else {
        chipText = '힌트권 0장';
        hintAria = '힌트 배치, 힌트권 0장, 획득 방법 열기';
      }
    } else {
      chipText = '이유 · 힌트권 ' + tickets + '장';
      hintAria = '힌트 이유 보기, 보유 힌트권 ' + tickets + '장';
    }
    if (chip) chip.textContent = chipText;
    if (hBtn) hBtn.setAttribute('aria-label', hintAria);

    var undoBtn = $('btn-undo');
    if (undoBtn) {
      undoBtn.disabled = tutOn || tutPending || game.undo.length === 0 || game.solved;
      undoBtn.classList.toggle('undo-pulse', !!game.undoPulse && !undoBtn.disabled);
    }
    if (hBtn) hBtn.disabled = tutOn || tutPending || game.solved;
    ['x', 'star', 'cycle'].forEach(function (m) { $('mode-' + m).disabled = tutOn || tutPending; });
    $('dock').classList.toggle('tut-locked', tutOn || tutPending);
    $('tutorial-bar').classList.toggle('hidden', !tutOn);
    if (tutOn) {
      var bubble = $('tutorial-bubble'), steps = tutorialSteps();
      var txt = steps[Math.min(game.tut.step, steps.length - 1)];
      if (bubble.textContent !== txt) {
        bubble.textContent = txt;
        bubble.classList.remove('bump'); void bubble.offsetWidth; bubble.classList.add('bump');
      }
    }
    renderItemBar();
    updateTip();
    return ev;
  }

  // ───────────────────────────── 아이템 3종 사용 ─────────────────────────────
  function onItemClick(id) {
    if (!game || game.solved || game.tutPending || (game.tut && game.tut.active)) return;
    var meta = ITEM_META[id];
    if (!meta) return;
    if (id === 'shield' && heartsExempt(game.puzzle)) {
      sfx('tap');
      flashToast('아린의 방울은 ' + (BALANCE.hearts.exemptThroughStage + 1) + '판부터 사용할 수 있어요! (1~' + BALANCE.hearts.exemptThroughStage + '판·일일 퍼즐은 하트 면제)');
      return;
    }
    if (id === 'shield' && game.shieldArmed) {
      sfx('tap');
      flashToast('아린의 방울이 이미 켜져 있어요!');
      return;
    }
    var cnt = save.inventory[id] || 0;
    if (cnt <= 0) {
      sfx('tap');
      var cost = BALANCE.dustShop[meta.costKey];
      openShopModal(meta.name + josa(meta.name, '이/가') + ' 없어요! 별가루 ' + cost + '개로 바꿀 수 있어요.', 'err', id);
      return;
    }
    // 첫 사용 1회 확인 모달 (오터치 방지)
    if (!save.itemTipsSeen[id]) {
      sfx('tap');
      openModal(
        '<h2>' + ico(meta.icon) + ' ' + meta.name + ' 사용하기</h2>' +
        '<p>' + meta.shortTip + '</p>' +
        '<p style="font-size:12px">아이템을 써도 별점에 영향이 없어요. (다음부터는 바로 사용돼요)</p>' +
        '<div class="modal-actions">' +
        '<button type="button" class="btn ghost" id="item-confirm-cancel">취소</button>' +
        '<button type="button" class="btn primary" id="item-confirm-go">사용하기</button>' +
        '</div>', true);
      $('item-confirm-cancel').addEventListener('click', closeModal);
      $('item-confirm-go').addEventListener('click', function () {
        save.itemTipsSeen[id] = true;
        persist();
        closeModal();
        useItem(id);
      });
      return;
    }
    useItem(id);
  }

  function pickMagnifierCell(puzzle, marks) {
    // 1) 2단계 힌트가 place-star면 그 칸 우선
    if (game && game.pendingHint && game.pendingHint.sig === boardSig() &&
        game.pendingHint.h && game.pendingHint.h.action === 'place-star' && marks[game.pendingHint.h.cell] === UNKNOWN) {
      return game.pendingHint.h.cell;
    }
    // 2) findHint의 place-star 칸 우선
    var h = Engine.findHint(puzzle, marks);
    if (h && h.action === 'place-star' && marks[h.cell] === UNKNOWN) return h.cell;
    // 3) 없으면 가장 제약이 많은 정답 빈 칸 (행·열·구역의 남은 UNKNOWN 합이 최소)
    var n = puzzle.size, rowU = new Array(n).fill(0), colU = new Array(n).fill(0), regU = {};
    for (var i = 0; i < n * n; i++) {
      if (marks[i] !== UNKNOWN) continue;
      rowU[Math.floor(i / n)]++; colU[i % n]++;
      var g = puzzle.regions[i]; regU[g] = (regU[g] || 0) + 1;
    }
    var best = -1, bestConstraint = 99999;
    for (var k = 0; k < puzzle.solution.length; k++) {
      var c = puzzle.solution[k];
      if (marks[c] !== UNKNOWN) continue;
      var score = rowU[Math.floor(c / n)] + colU[c % n] + (regU[puzzle.regions[c]] || 0);
      if (score < bestConstraint) { bestConstraint = score; best = c; }
    }
    return best;
  }

  function useItem(id) {
    if (!game || game.solved || (save.inventory[id] || 0) <= 0) return false;
    var p = game.puzzle;
    game.lastActionAt = Date.now();
    game.coachPopCells = [];

    if (id === 'magnifier') {
      var target = pickMagnifierCell(p, game.marks);
      if (target < 0) { flashToast('지금 밝힐 별이 없어요'); return false; }
      save.inventory.magnifier--;
      var entry = { c: target, prev: UNKNOWN, auto: [], prevAuto: false };
      game.undo.push(entry);
      game.marks[target] = STAR;
      if (game.autoCells) delete game.autoCells[target];
      entry.auto = applyAutoX(target);
      game.animCell = target;
      game.hintCell = target;
      game.hintFocus = null;
      game.pendingHint = null;
      game.undoPulse = false;
      game.lastMoveCorrectStar = true;
      persist();
      sfx('hint'); haptic(12);
      flashToast('달빛 돋보기로 별을 밝혔어요!');
      track('item_used', { item: 'magnifier', stage: p.no || 0 });
      refreshGame();
      if (Engine.evaluateBoard(p, game.marks).win) onWin();
      return true;
    }

    if (id === 'shield') {
      if (heartsExempt(p) || game.shieldArmed) return false;
      save.inventory.shield--;
      game.shieldArmed = true;
      persist();
      sfx('bell'); haptic(10);
      flashToast('아린의 방울이 다음 실수와 노미스를 지켜 줘요!');
      track('item_used', { item: 'shield', stage: p.no || 0 });
      renderItemBar();
      return true;
    }

    if (id === 'compass') {
      var ev = Engine.evaluateBoard(p, game.marks);
      // 리뷰 확정: 찍을 칸 3개 이상인 미완성 구역 중 최소, 없으면 소비 없이 토스트
      var gid = pickGuideRegion(p, ev, BALANCE.items.compassMinCells);
      if (gid < 0) {
        flashToast('발자국을 3칸 이상 찍을 구역이 없어요');
        return false;
      }
      var solSet = {};
      for (var k = 0; k < p.solution.length; k++) solSet[p.solution[k]] = true;
      var added = [];
      for (var c = 0; c < p.size * p.size; c++) {
        if (p.regions[c] === gid && !solSet[c] && game.marks[c] === UNKNOWN) {
          game.marks[c] = EMPTY;
          game.autoCells[c] = 1;
          added.push(c);
        }
      }
      if (added.length < BALANCE.items.compassMinCells) {
        flashToast('발자국을 3칸 이상 찍을 구역이 없어요');
        return false;
      }
      save.inventory.compass--;
      game.undo.push({ kind: 'compass', region: gid, auto: added, prevAuto: false });
      game.coachPopCells = added;
      game.hintFocus = { type: 'region', id: gid };
      game.pendingHint = null;
      game.lastMoveCorrectStar = false;
      persist();
      sfx('hint'); haptic(12);
      flashToast('반짝이는 구역에 발자국 ' + added.length + '칸을 찍었어요!');
      track('item_used', { item: 'compass', stage: p.no || 0, cells: added.length });
      refreshGame();
      return true;
    }
    return false;
  }

  // ───────────────────────────── 셀 탭 · 튜토리얼 · 2/3판 코치 · 실행취소 · 2단계 힌트 ─────────────────────────────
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

  function onTutorialTap(c) {
    var p = game.puzzle, step = game.tut.step;
    var target = p.solution[Math.min(step, p.solution.length - 1)];
    if (c !== target) { sfx('tap'); haptic(8); flashToast('반짝이는 칸을 눌러 보세요!'); return; }
    game.marks[c] = STAR;
    var n = p.size, r0 = Math.floor(c / n), c0 = c % n, reg = p.regions[c], added = [];
    for (var i = 0; i < n * n; i++) {
      if (i === c || game.marks[i] !== UNKNOWN) continue;
      var r = Math.floor(i / n), cc = i % n;
      if (r === r0 || cc === c0 || p.regions[i] === reg || (Math.abs(r - r0) <= 1 && Math.abs(cc - c0) <= 1)) {
        game.marks[i] = EMPTY;
        if (game.autoCells) game.autoCells[i] = 1;
        added.push(i);
      }
    }
    game.animCell = c; game.hintCell = -1; game.xAnimCells = added;
    game.tut.step = step + 1;
    sfx('star'); haptic(12);
    refreshGame();
    if (Engine.evaluateBoard(p, game.marks).win) onWin();
  }

  function skipTutorial() {
    if (!game || !game.tut || !game.tut.active) return;
    game.tut = null; game.xAnimCells = [];
    save.tutorialDone = true; persist();
    track('tutorial_skip', { where: 'bar' });
    sfx('tap'); setMode('star'); refreshGame();
    flashToast('튜토리얼을 건너뛰었어요. 별 배치 모드로 자유롭게 풀어 보세요!');
  }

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
    out.push('<rect x="' + pad + '" y="' + pad + '" width="' + (n * cs) + '" height="' + (n * cs) + '" rx="2.6" fill="rgba(24,19,64,.82)"/>');
    var c, r, cc, gid;
    for (c = 0; c < n * n; c++) {
      gid = p.regions[c]; r = Math.floor(c / n); cc = c % n;
      out.push('<rect class="ex-region" x="' + (pad + cc * cs) + '" y="' + (pad + r * cs) + '" width="' + cs + '" height="' + cs + '" fill="' + REGION_COLORS[gid % REGION_COLORS.length] + '" fill-opacity=".58"/>');
    }
    var gp = '';
    for (var i = 1; i < n; i++) gp += 'M' + (pad + i * cs) + ' ' + pad + 'V' + (pad + n * cs) + 'M' + pad + ' ' + (pad + i * cs) + 'H' + (pad + n * cs);
    out.push('<path d="' + gp + '" fill="none" stroke="rgba(255,255,255,.14)" stroke-width=".5"/>');
    var bp = '';
    for (c = 0; c < n * n; c++) {
      r = Math.floor(c / n); cc = c % n; gid = p.regions[c];
      var x0 = pad + cc * cs, y0 = pad + r * cs;
      if (r === 0 || p.regions[c - n] !== gid) bp += 'M' + x0 + ' ' + y0 + 'h' + cs;
      if (r === n - 1 || p.regions[c + n] !== gid) bp += 'M' + x0 + ' ' + (y0 + cs) + 'h' + cs;
      if (cc === 0 || p.regions[c - 1] !== gid) bp += 'M' + x0 + ' ' + y0 + 'v' + cs;
      if (cc === n - 1 || p.regions[c + 1] !== gid) bp += 'M' + (x0 + cs) + ' ' + y0 + 'v' + cs;
    }
    out.push('<path class="ex-border" d="' + bp + '" fill="none" stroke="#fff9ec" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>');
    out.push('<rect x="' + pad + '" y="' + pad + '" width="' + (n * cs) + '" height="' + (n * cs) + '" rx="2.6" fill="none" stroke="rgba(255,255,255,.68)" stroke-width="1"/>');
    for (c = 0; c < n * n; c++) {
      var cx = pad + (c % n + .5) * cs, cy = pad + (Math.floor(c / n) + .5) * cs;
      if (isStar[c]) {
        var sz = cs * 0.92;
        out.push('<use class="ex-star" href="#exStar" x="' + fmt2(cx - sz / 2) + '" y="' + fmt2(cy - sz / 2) + '" width="' + fmt2(sz) + '" height="' + fmt2(sz) + '" fill="#fff0a0" stroke="rgba(90,50,0,.78)" stroke-width="6" paint-order="stroke" filter="url(#exGlow)"/>');
      } else {
        var exPaw = cs * 0.38;
        out.push('<use href="#exPaw" x="' + fmt2(cx - exPaw / 2) + '" y="' + fmt2(cy - exPaw / 2) + '" width="' + fmt2(exPaw) + '" height="' + fmt2(exPaw) + '" fill="#d7bdf2" opacity=".55"/>');
      }
    }
    out.push('</svg>');
    return out.join('');
  }

  function openTutorialExample() {
    var p = PUZZLES[0];
    var lead = HAS_MULTI_STAR
      ? '한 줄에 별 하나! (큰 판은 정해진 수만큼)<br>별끼리 옆·대각선은 안 붙어요.'
      : '한 줄에 별 하나! 색 구역마다 별 하나!<br>별끼리 옆·대각선은 안 붙어요.';
    var html = '<div class="example-card">' +
      '<div class="modal-head example-head"><img class="modal-arin" src="./assets/arin/arin_wave.png?v=' + APP_VERSION + '" alt="" aria-hidden="true"><h2>이렇게 놓으면 성공!</h2></div>' +
      '<div class="example-board" id="example-board">' + tutorialExampleSvg(p) + '</div>' +
      '<p class="example-lead">' + lead + '</p>' +
      '<button type="button" class="btn primary block example-go" id="btn-example-go">따라 해 보기 ' + ico('gNext') + '</button>' +
      '<button type="button" class="example-skip" id="btn-example-skip">건너뛰기</button>' +
      '</div>';
    openModal(html, false);
    $('btn-example-go').addEventListener('click', beginTutorialFromExample);
    $('btn-example-skip').addEventListener('click', skipTutorialFromExample);
  }
  function beginTutorialFromExample() {
    if (!game) return;
    closeModal();
    game.tutPending = false; game.tut = { active: true, step: 0 }; game.xAnimCells = [];
    sfx('tap'); setMode('star'); startTimer(); refreshGame();
  }
  function skipTutorialFromExample() {
    if (!game) return;
    closeModal();
    game.tutPending = false; game.tut = null;
    save.tutorialDone = true; persist();
    track('tutorial_skip', { where: 'example' });
    sfx('tap'); setMode('star'); startTimer(); startIdleCheck(); refreshGame();
    flashToast('튜토리얼을 건너뛰었어요. 별 배치 모드로 자유롭게 풀어 보세요!');
  }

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
        if (game.autoCells) game.autoCells[i] = 1;
        added.push(i);
      }
    }
    return added;
  }

  function applyChange(c, next) {
    if (next === STAR && !heartsExempt(game.puzzle)) {
      syncHearts();
      if (save.hearts.count <= 0) {
        openHeartRecoveryModal('하트가 다 떨어져서 별을 더 놓을 수 없어요. 회복하면 바로 이어서 풀 수 있어요.');
        return;
      }
    }
    var entry = { c: c, prev: game.marks[c], auto: [], prevAuto: !!(game.autoCells && game.autoCells[c]) };
    game.undo.push(entry);
    game.marks[c] = next;
    if (game.autoCells) delete game.autoCells[c];
    game.animCell = c;
    game.hintCell = -1;
    game.hintFocus = null;
    game.pendingHint = null;
    game.coachPopCells = [];
    game.coachRegionDone = -1;
    game.lastActionAt = Date.now();
    if (next === STAR) entry.auto = applyAutoX(c);

    var p = game.puzzle, ev = Engine.evaluateBoard(p, game.marks);
    var isStar = next === STAR;
    var isWrong = isStar && p.solution.indexOf(c) === -1;
    var inConflict = isStar && ev.conflict.indexOf(c) !== -1;

    if (isStar && !isWrong && !inConflict) {
      game.lastMoveCorrectStar = true;
      game.sameMissCount = 0;
      game.lastMissType = '';
      game.undoPulse = false;
      // 2판 단계별 가이드 (점진 페이딩: 앞 2칸만 링)
      if (game.coach && game.coach.stage === 2 && !ev.win) {
        var n = p.size, r0 = Math.floor(c / n), c0 = c % n;
        var adjPaws = entry.auto.filter(function (i) {
          return Math.abs(Math.floor(i / n) - r0) <= 1 && Math.abs((i % n) - c0) <= 1;
        });
        if (game.coach.phase === 'wait') {
          game.coach.phase = 'guiding';
          game.coachPopCells = adjPaws.length ? adjPaws : entry.auto;
          showCoach('별 옆·대각선 금지!', 4000);
        }
        if (game.coach.ringsShown < game.coach.maxRings) {
          var nextRing = pickCoachAnswerCell(p, game.marks, null);
          game.coach.ringCell = nextRing;
          if (nextRing >= 0) game.coach.ringsShown++;
        } else {
          game.coach.ringCell = -1; // 페이딩 완료: 이후 스스로 배치
        }
      }
      // 3판 단계별 가이드: 강조 구역 채우면 해제
      if (game.coach && game.coach.stage === 3 && p.regions[c] === game.coach.regionId && ev.regionCounts[game.coach.regionId] >= p.stars) {
        game.coachRegionDone = game.coach.regionId;
        game.coach = null;
        hideCoachNow();
      }
    } else {
      game.lastMoveCorrectStar = false;
    }

    sfx(next === STAR ? 'star' : next === EMPTY ? 'x' : 'erase');
    if (next === STAR) haptic(12);
    else if (next === EMPTY) haptic(5);

    if (isStar && !ev.win && (isWrong || inConflict)) {
      game.mistakes++;
      sfx('wrong');
      if (ev.conflict.length) haptic(25);
      penalizeHeart(c, isWrong ? 'wrong-star' : 'conflict');
      // 2·3판 오답 코치 + 실행취소 펄스 강조
      if (game.coach && game.coach.stage === 2) {
        game.undoPulse = true;
        showCoach('발바닥 사이를 비워 봐!', 3800);
      } else if (game.coach && game.coach.stage === 3) {
        game.undoPulse = true;
        showCoach('빛나는 칸을 봐!', 3800);
      } else {
        // 4판+ 같은 유형 실수 2회 시 질문형 1줄 힌트
        var mType = classifyMissType(p, game.marks, c, ev);
        if (mType === game.lastMissType) game.sameMissCount++;
        else { game.lastMissType = mType; game.sameMissCount = 1; }
        if (game.sameMissCount >= 2 && canFireAutoHint(Date.now())) {
          game.sameMissCount = 0;
          fireAutoHint(Date.now(), 'same-miss');
        }
      }
    }

    refreshGame();
    if (ev.win) onWin();
  }

  function onUndo() {
    if (!game || game.solved) return;
    var last = game.undo.pop();
    if (!last) return;
    game.lastActionAt = Date.now();
    game.lastMoveCorrectStar = false;
    game.undoPulse = false;
    game.hintFocus = null;
    game.pendingHint = null;
    game.coachPopCells = [];
    // 별의 나침반 전용 undo 분기 (환급 없음)
    if (last.kind === 'compass') {
      if (last.auto) {
        last.auto.forEach(function (i) {
          if (game.marks[i] === EMPTY) {
            game.marks[i] = UNKNOWN;
            if (game.autoCells) delete game.autoCells[i];
          }
        });
      }
      game.animCell = -1; game.hintCell = -1;
      sfx('erase');
      refreshGame();
      return;
    }
    game.marks[last.c] = last.prev;
    if (game.autoCells) {
      if (last.prev === EMPTY && last.prevAuto) game.autoCells[last.c] = 1; else delete game.autoCells[last.c];
    }
    if (last.auto) last.auto.forEach(function (i) { if (game.marks[i] === EMPTY) { game.marks[i] = UNKNOWN; if (game.autoCells) delete game.autoCells[i]; } });
    if (last.restoreAuto) {
      last.restoreAuto.forEach(function (i) { if (game.marks[i] === UNKNOWN) { game.marks[i] = EMPTY; if (game.autoCells) game.autoCells[i] = 1; } });
      game.undo.forEach(function (e) { if (e.c === last.c && e.correctedByHint) delete e.correctedByHint; });
    }
    game.animCell = last.c; game.hintCell = -1;
    sfx('erase');
    refreshGame();
  }

  function isHintFreeStage(puzzle) {
    return !!(puzzle && !puzzle.isDaily && typeof puzzle.no === 'number' && puzzle.no <= 3);
  }

  function openHintTicketModal() {
    var caps = syncAdCaps();
    var hintCapLeft = Math.max(0, BALANCE.adCaps.hintDaily - caps.hint);
    var hintCapReached = hintCapLeft <= 0;
    var noAds = isNoAdsOwned();
    var cost = BALANCE.dustShop.hintTicketCost;
    var canAfford = save.starDust >= cost;
    var adBtnLabel = hintCapReached
      ? ('오늘 광고 힌트권을 다 받았어요 (' + caps.hint + '/' + BALANCE.adCaps.hintDaily + '회)')
      : (noAds
        ? ('광고 제거 적용 중 · 힌트권 1장 받기 (오늘 ' + hintCapLeft + '회 남음)')
        : ('광고 보고 힌트권 1장 받기 (오늘 ' + hintCapLeft + '회 남음)'));
    var dustBtnLabel = canAfford
      ? ('별가루 ' + cost + '개로 교환하기 (보유 ' + save.starDust + '개)')
      : ('별가루 ' + cost + '개로 교환하기 (보유 ' + save.starDust + '개 · 부족)');
    var html = '<h2>' + ico('bulb') + ' 힌트권이 없어요</h2>' +
      '<div class="shop-wallet">' +
      '<span aria-label="힌트권 ' + save.hintTickets + '장">' + ico('bulb') + ' 힌트권 ' + save.hintTickets + '</span>' +
      '<span aria-label="별가루 ' + save.starDust + '개">' + ico('sparkle') + ' 별가루 ' + save.starDust + '</span>' +
      '</div>' +
      '<p style="margin-top:8px">보유 힌트권 ' + save.hintTickets + '장 · 이유 설명은 무료로 봤어요. 다음 수를 놓으려면 힌트권 1장이 필요해요.</p>' +
      '<p class="hint-rating-note">힌트 배치는 사용 횟수에 따라 별점에 반영돼요.</p>' +
      '<p class="shop-msg err hidden" id="hint-modal-msg" role="status" aria-live="polite"></p>' +
      '<div class="modal-actions modal-actions-col">' +
      '<button type="button" class="btn ad-reward-btn" id="hint-ad"' + (hintCapReached ? ' disabled' : '') + '>' + ico(noAds ? 'bulb' : 'play') + ' <span id="hint-ad-label">' + adBtnLabel + '</span></button>' +
      '<button type="button" class="btn primary" id="hint-dust" aria-label="힌트권 1장, 별가루 ' + cost + '개로 교환"' + (canAfford ? '' : ' disabled') + '>' + ico('sparkle') + ' <span id="hint-dust-label">' + dustBtnLabel + '</span></button>' +
      '<button type="button" class="btn ghost" id="hint-close">닫기</button>' +
      '</div>';
    openModal(html, true);

    var msgEl = $('hint-modal-msg');
    function showHintModalMsg(text) {
      if (!msgEl) return;
      msgEl.textContent = text;
      msgEl.classList.remove('hidden');
    }

    var hintAdBusy = false;
    var adBtn = $('hint-ad');
    if (adBtn) {
      adBtn.addEventListener('click', function () {
        if (hintAdBusy || adBtn.disabled) return;
        var curCaps = syncAdCaps();
        if (curCaps.hint >= BALANCE.adCaps.hintDaily) {
          adBtn.disabled = true;
          var capLbl = $('hint-ad-label');
          if (capLbl) capLbl.textContent = '오늘 광고 힌트권을 다 받았어요 (' + curCaps.hint + '/' + BALANCE.adCaps.hintDaily + '회)';
          showHintModalMsg('오늘 광고 힌트권(' + BALANCE.adCaps.hintDaily + '회)을 다 받았어요.');
          return;
        }
        if (isNoAdsOwned()) {
          curCaps.hint++;
          save.hintTickets++;
          persist();
          track('hint_ticket_ad', { source: 'no_ads', left: save.hintTickets, dailyCount: curCaps.hint });
          closeModal();
          refreshGame();
          sfx('star');
          flashToast('힌트권을 받았어요! 힌트 버튼을 한 번 더 누르면 배치해요.');
          return;
        }
        if (!Ads) return;
        hintAdBusy = true;
        adBtn.disabled = true;
        var lbl = $('hint-ad-label');
        if (lbl) lbl.textContent = '광고 불러오는 중…';
        Ads.showRewarded('hint').then(function (res) {
          hintAdBusy = false;
          if (res && res.completed) {
            var latestCaps = syncAdCaps();
            if (latestCaps.hint >= BALANCE.adCaps.hintDaily) {
              adBtn.disabled = true;
              if (lbl) lbl.textContent = '오늘 광고 힌트권을 다 받았어요 (' + latestCaps.hint + '/' + BALANCE.adCaps.hintDaily + '회)';
              showHintModalMsg('오늘 광고 힌트권(' + BALANCE.adCaps.hintDaily + '회)을 다 받았어요.');
              return;
            }
            latestCaps.hint++;
            save.hintTickets++;
            persist();
            track('hint_ticket_ad', { source: 'ad', left: save.hintTickets, dailyCount: latestCaps.hint });
            closeModal();
            refreshGame();
            sfx('star');
            flashToast('힌트권을 받았어요! 힌트 버튼을 한 번 더 누르면 배치해요.');
          } else {
            adBtn.disabled = false;
            if (lbl) lbl.textContent = adBtnLabel;
            showHintModalMsg('광고를 끝까지 보지 않아 힌트권이 지급되지 않았어요.');
          }
        }).catch(function () {
          hintAdBusy = false;
          adBtn.disabled = false;
          if (lbl) lbl.textContent = adBtnLabel;
          showHintModalMsg('광고를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
        });
      });
    }

    var dustBtn = $('hint-dust');
    if (dustBtn) {
      dustBtn.addEventListener('click', function () {
        if (dustBtn.disabled) return;
        if (save.starDust < cost) {
          dustBtn.disabled = true;
          showHintModalMsg('별가루가 부족해요. (보유 ' + save.starDust + '개 / 필요 ' + cost + '개)');
          return;
        }
        save.starDust -= cost;
        save.hintTickets++;
        persist();
        renderDustHud();
        track('hint_ticket_dust', { cost: cost, left: save.hintTickets, dustLeft: save.starDust });
        closeModal();
        refreshGame();
        sfx('star');
        flashToast('힌트권을 받았어요! 힌트 버튼을 한 번 더 누르면 배치해요.');
      });
    }

    var closeBtn = $('hint-close');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
  }

  // ── 2단계 힌트 (이유 먼저 → 다음 탭에 배치 · v0.6.3 힌트권 효용) ──
  function onHintClick() {
    if (!game || game.solved) return;
    sfx('tap');
    game.lastActionAt = Date.now();
    var peek = Engine.findHint(game.puzzle, game.marks);
    if (!peek) { flashToast('더 알려줄 힌트가 없어요. 거의 다 왔어요!'); return; }
    // 잘못 놓은 별 교정은 즉시 무료 (v0.4.0 보존)
    if (peek.kind === 'wrong-star') {
      applyHint(peek, analyzeHintReason(game.puzzle, game.marks, peek, false));
      flashToast('잘못 놓은 별 교정은 무료예요! 발자국으로 바꿨어요.');
      return;
    }
    var sig = boardSig();
    // 1단계: 이유 먼저 (무료 · 상단 코치 바 한 곳만 표시, 중복 토스트 제거)
    if (!game.pendingHint || game.pendingHint.sig !== sig) {
      var reason = analyzeHintReason(game.puzzle, game.marks, peek, false);
      game.pendingHint = { h: peek, reason: reason, sig: sig };
      game.hintFocus = reason.focus;
      showCoach(reason.text + ' (한 번 더 누르면 배치)', 4500);
      refreshGame();
      return;
    }
    // 2단계: 실제 배치
    // 튜토리얼 예외(1~3판, 일일 제외): 힌트권 없이 무료 배치 (힌트 사용 횟수·별점 하락 동일 적용)
    if (isHintFreeStage(game.puzzle)) {
      var freeSaved = game.pendingHint;
      game.pendingHint = null;
      applyHint(freeSaved.h, freeSaved.reason);
      return;
    }
    if (save.hintTickets > 0) {
      var saved = game.pendingHint;
      game.pendingHint = null;
      save.hintTickets--; persist();
      track('hint_ticket_used', { left: save.hintTickets, stage: game.puzzle.no || 0, daily: !!game.isDaily });
      applyHint(saved.h, saved.reason);
      return;
    }
    // 4판+·일일 힌트권 0장: 배치하지 않고 pendingHint 보존한 채 획득 모달 오픈
    openHintTicketModal();
  }

  function applyHint(preHint, preReason) {
    if (!game || game.solved) return;
    var h = preHint || Engine.findHint(game.puzzle, game.marks);
    if (!h) { flashToast('더 알려줄 힌트가 없어요. 거의 다 왔어요!'); return; }
    var reason = preReason || analyzeHintReason(game.puzzle, game.marks, h, false);
    game.hintUsed++; save.stats.hints++;
    track('hint_used', { stage: game.puzzle.no || 0, kind: h.kind || 'hint' });
    var hEntry = { c: h.cell, prev: game.marks[h.cell], auto: [], restoreAuto: [], prevAuto: !!(game.autoCells && game.autoCells[h.cell]) };
    game.undo.push(hEntry);
    game.marks[h.cell] = (h.action === 'place-star') ? STAR : EMPTY;
    if (game.autoCells) delete game.autoCells[h.cell];
    if (h.action === 'place-star') hEntry.auto = applyAutoX(h.cell);
    if (h.kind === 'wrong-star') {
      var mine = {}, keep = {}, cand = {};
      game.undo.forEach(function (e) {
        if (!e.auto || e.c === undefined) return; // compass 항목 보호
        var isMine = (e.c === h.cell && e !== hEntry);
        if (isMine) e.correctedByHint = true;
        e.auto.forEach(function (i) {
          if (isMine) mine[i] = true;
          else if (game.marks[e.c] === STAR) keep[i] = true;
        });
      });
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
        if (!e.auto || !e.auto.length || e.c === undefined) return;
        if (game.marks[e.c] === STAR || e.correctedByHint) e.auto.forEach(function (i) { if (!keep[i]) cand[i] = true; });
      });
      Object.keys(mine).forEach(function (k) { if (!keep[k]) cand[k] = true; });
      Object.keys(cand).forEach(function (k) {
        var i = +k;
        if (!keep[i] && i !== h.cell && game.marks[i] === EMPTY) { game.marks[i] = UNKNOWN; if (game.autoCells) delete game.autoCells[i]; hEntry.restoreAuto.push(i); }
      });
    }
    game.animCell = h.cell; game.hintCell = h.cell;
    game.hintFocus = null; game.pendingHint = null;
    persist();
    sfx('hint');
    var msg = reason ? reason.text : h.text;
    flashToast(msg);
    refreshGame();
    if (Engine.evaluateBoard(game.puzzle, game.marks).win) onWin();
  }

  // ───────────────────────────── 승리 · 보상 아이템 · 일일 공유 ─────────────────────────────
  function grantItem(id, amount) {
    save.inventory[id] = Math.min(BALANCE.items.maxStack, (save.inventory[id] || 0) + (amount || 1));
  }

  function buildDailyShareText(p, rating, mistakes, elapsedSec, cat) {
    var shortDay = (p.date || dateStr(new Date())).slice(5).replace('-', '/');
    var stars = '★'.repeat(rating) + '☆'.repeat(Math.max(0, 3 - rating));
    var mm = Math.floor(elapsedSec / 60), ss = ('0' + (elapsedSec % 60)).slice(-2);
    return '스타캣 ' + shortDay + ' ' + stars + ' · 실수 ' + mistakes + ' · ' + mm + ':' + ss +
      (cat ? '\n오늘의 수호 고양이 「' + cat.name + '」' : '');
  }

  function onWin() {
    if (!game || game.solved) return;
    clearToasts();
    game.solved = true;
    game.shieldArmed = false;
    game.coach = null;
    game.hintFocus = null;
    game.pendingHint = null;
    game.elapsed = Math.floor((Date.now() - game.startedAt) / 1000);
    stopTimer(); stopIdleCheck(); updateTimer(); hideCoachNow();
    var p = game.puzzle;
    var rating = game.hintUsed === 0 ? 3 : (game.hintUsed === 1 ? 2 : 1);
    ui.justCleared = true;
    var today = dateStr(new Date());

    if (game.isDaily) {
      var prevDaily = save.dailyCleared[p.date];
      var firstToday = !prevDaily;
      save.dailyCleared[p.date] = {
        rating: prevDaily ? Math.max(prevDaily.rating || 0, rating) : rating,
        timeSec: prevDaily ? Math.min(prevDaily.timeSec || 9999, game.elapsed) : game.elapsed,
        hints: prevDaily ? Math.min(prevDaily.hints || 99, game.hintUsed) : game.hintUsed,
        seed: p.seed || 0
      };
      var dustGain = 0;
      var farmCapReached = false;
      if (firstToday) {
        dustGain = BALANCE.dustReward.dailyFirst;
      } else {
        var farmD = syncDustFarmDay(today);
        var remainD = Math.max(0, BALANCE.dustReward.repeatDailyCap - farmD.earned);
        dustGain = Math.min(BALANCE.dustReward.dailyRetry, remainD);
        farmD.earned += dustGain;
        farmCapReached = (dustGain < BALANCE.dustReward.dailyRetry || farmD.earned >= BALANCE.dustReward.repeatDailyCap);
      }
      save.starDust += dustGain;
      touchStreak();
      persist();
      track('daily_clear', { date: p.date, rating: rating, hints: game.hintUsed, timeSec: game.elapsed, dustGain: dustGain, firstToday: firstToday, farmCapReached: farmCapReached });
      sfx('win'); haptic(30);
      refreshGame();
      openWinModal({
        newCat: -1, upgradeCat: -1, rating: rating, isDaily: true,
        dustGain: dustGain, threeStarBonus: 0, dailyCat: (p.seed || 0) % Cats.list.length,
        itemRewards: [], eligibleFor2x: firstToday, farmCapReached: farmCapReached
      });
      if (farmCapReached) note('오늘 반복 보상은 다 받았어요');
      return;
    }

    var prev = save.cleared[p.id];
    var isFirstClear = !prev;
    var hadThreeStar = !!(prev && (prev.threeStarClaimed === true || (prev.rating || 0) >= 3));
    var firstThreeStar = (rating === 3 && !hadThreeStar);
    save.cleared[p.id] = {
      rating: prev ? Math.max(prev.rating || 0, rating) : rating,
      timeSec: prev ? Math.min(prev.timeSec || 9999, game.elapsed) : game.elapsed,
      hints: prev ? Math.min(prev.hints || 99, game.hintUsed) : game.hintUsed,
      at: today,
      threeStarClaimed: hadThreeStar || rating === 3
    };
    var threeStarBonus = firstThreeStar ? BALANCE.dustReward.threeStarBonus : 0;
    var dustGain = 0;
    var farmCapReached = false;
    if (isFirstClear) {
      dustGain = BALANCE.dustReward.clear + threeStarBonus;
    } else {
      var farmS = syncDustFarmDay(today);
      var remainS = Math.max(0, BALANCE.dustReward.repeatDailyCap - farmS.earned);
      var repeatGain = Math.min(BALANCE.dustReward.reClear, remainS);
      farmS.earned += repeatGain;
      farmCapReached = (repeatGain < BALANCE.dustReward.reClear || farmS.earned >= BALANCE.dustReward.repeatDailyCap);
      dustGain = repeatGain + threeStarBonus;
    }
    save.starDust += dustGain;
    touchStreak();
    var wasTut = !!(game.tut && game.tut.active);
    if (wasTut) { save.tutorialDone = true; game.tut = null; game.xAnimCells = []; }

    var itemRewards = [];
    if (isFirstClear) {
      // (a) 보물상자(3·6·9·…) & (d) 튜토리얼 선물(1·2·3판, 3판은 보물상자와 동일 1개)
      if (p.no === 1) {
        grantItem('magnifier', 1);
        itemRewards.push({ label: '튜토리얼 선물', id: 'magnifier', tip: '게임 아래 아이템 칸에서 써 보세요!' });
      } else if (p.no === 2) {
        grantItem('shield', 1);
        itemRewards.push({ label: '튜토리얼 선물', id: 'shield', tip: '6판부터 쓸 수 있어요! 실수 1회와 노미스를 지켜 줘요.' });
      } else if (p.no === 3) {
        grantItem('compass', 1);
        itemRewards.push({ label: '튜토리얼 선물 · 보물상자', id: 'compass', tip: '별이 없는 칸에 발자국을 찍어 줘요!' });
      } else if (p.no % 3 === 0) {
        var chestId = CHEST_CYCLE[(p.no / 3 - 1) % CHEST_CYCLE.length];
        grantItem(chestId, 1);
        itemRewards.push({ label: '보물상자', id: chestId, tip: ITEM_META[chestId].shortTip });
      }
      // (b) 3연속 노미스 보너스 (하트 차감 0회, 방울 보호 포함)
      if ((game.heartLosses || 0) === 0) {
        save.stats.noMissStreak = (save.stats.noMissStreak || 0) + 1;
        if (save.stats.noMissStreak >= BALANCE.items.noMissNeed) {
          var bonusId = BALANCE.items.noMissCycle[(save.stats.noMissBonuses || 0) % BALANCE.items.noMissCycle.length];
          grantItem(bonusId, 1);
          save.stats.noMissStreak = 0;
          save.stats.noMissBonuses = (save.stats.noMissBonuses || 0) + 1;
          itemRewards.push({ label: '3연속 노미스 보너스', id: bonusId, tip: '실수 없이 3판을 연달아 깨서 받은 선물이에요!' });
        }
      } else {
        save.stats.noMissStreak = 0;
      }
    }

    var reward = {
      newCat: -1, upgradeCat: -1, arinFirst: false, rating: rating,
      dustGain: dustGain, threeStarBonus: threeStarBonus, itemRewards: itemRewards,
      eligibleFor2x: isFirstClear, farmCapReached: farmCapReached
    };
    if (p.no <= 12) {
      var ci = p.no - 1;
      if (!(save.twinkle[ci] >= 1)) {
        save.twinkle[ci] = 1;
        if (ci === 0) {
          // 아린(1/12)은 시작부터 해금되어 있으므로 1판 첫 클리어는 '새 별자리 해금' 대신 첫 별자리 축하 문구를 쓴다.
          reward.arinFirst = true;
        } else {
          reward.newCat = ci;
          ui.newCatDot = true;
        }
      }
    } else {
      var cj = (p.no - 13) % 12;
      if ((save.twinkle[cj] || 1) < 2) { save.twinkle[cj] = 2; reward.upgradeCat = cj; }
    }
    persist();
    track('stage_clear', { stage: p.no, rating: rating, hints: game.hintUsed, timeSec: game.elapsed, firstClear: isFirstClear, dustGain: dustGain, farmCapReached: farmCapReached, items: itemRewards.map(function (r) { return r.id; }) });
    if (wasTut) track('tutorial_complete', { stage: p.no });
    sfx('win'); haptic(30);
    Ads.noteClear();
    refreshGame();
    openWinModal(reward);
    if (farmCapReached) note('오늘 반복 보상은 다 받았어요');
  }

  // ── 승리 모달 별자리 선 순차 이어짐 연출 ──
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
      glow.setAttribute('class', 'c-edge-glow'); glow.setAttribute('d', d); glow.setAttribute('fill', 'none');
      glow.setAttribute('stroke', cat.color); glow.setAttribute('stroke-width', '3.6');
      glow.setAttribute('stroke-linecap', 'round'); glow.setAttribute('pathLength', '1');
      glow.style.animationDelay = delay; grp.appendChild(glow);
      var edge = document.createElementNS(NS, 'path');
      edge.setAttribute('class', 'c-line c-edge'); edge.setAttribute('d', d); edge.setAttribute('fill', 'none');
      edge.setAttribute('stroke', cat.color); edge.setAttribute('stroke-opacity', '0.92');
      edge.setAttribute('stroke-width', '1.75'); edge.setAttribute('stroke-linecap', 'round');
      edge.setAttribute('pathLength', '1'); edge.style.animationDelay = delay; grp.appendChild(edge);
    }
    oldLine.parentNode.replaceChild(grp, oldLine);
  }

  // ───────────────────────────── 모달 ─────────────────────────────
  var modalDismissable = false;
  function openModal(html, dismissable) {
    clearToasts();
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
    var p = game.puzzle, cats = Cats.list, animCat = null;
    var winArin = reward.isDaily ? './assets/arin/arin_jump.png?v=' + APP_VERSION : './assets/arin/arin_happy.png?v=' + APP_VERSION;
    var html = '<div class="modal-head win-head"><img class="modal-arin" src="' + winArin + '" alt="" aria-hidden="true">' +
      (reward.isDaily ? '<h2>' + ico('calendar') + ' 오늘의 퍼즐 완성!</h2>' : '<h2>' + ico('sparkle') + ' 별자리 완성!</h2>') + '</div>';
    if (reward.isDaily) {
      var dCat = cats[reward.dailyCat % cats.length];
      animCat = dCat;
      html += '<div class="win-cat"><div class="wc-art">' + Cats.svg(dCat, { uid: 'win', animate: true }) + '</div>' +
        '<div class="wc-name" style="color:' + dCat.color + '">오늘의 수호 고양이 「' + dCat.name + '」</div>' +
        '<div class="wc-title">' + p.date + ' 일일 퍼즐을 클리어했어요!</div></div>';
    } else if (reward.arinFirst) {
      // v0.6.1: 시작부터 1/12로 해금된 아린의 중복 '새 별자리' 문구 제거 → 첫 클리어 축하
      var cat0 = cats[0];
      animCat = cat0;
      html += '<div class="win-cat"><div class="wc-art">' + Cats.svg(cat0, { uid: 'win', animate: true }) + '</div>' +
        '<div class="wc-name" style="color:' + cat0.color + '">「' + cat0.name + '」</div>' +
        '<div class="wc-title">' + cat0.title + ' · 아린과 첫 별자리를 완성했어요!</div></div>' +
        '<p style="text-align:center">' + cat0.desc + '</p>';
    } else if (reward.newCat >= 0) {
      var cat = cats[reward.newCat];
      animCat = cat;
      html += '<div class="win-cat"><div class="wc-art">' + Cats.svg(cat, { uid: 'win', animate: true }) + '</div>' +
        '<div class="wc-name" style="color:' + cat.color + '">「' + cat.name + '」</div>' +
        '<div class="wc-title">' + cat.title + ' · 도감에 새 별자리가 깨어났어요!</div></div>' +
        '<p style="text-align:center">' + cat.desc + '</p>';
    } else if (reward.upgradeCat >= 0) {
      var cat2 = cats[reward.upgradeCat];
      animCat = cat2;
      html += '<div class="win-cat"><div class="wc-art">' + Cats.svg(cat2, { uid: 'win', animate: true }) + '</div>' +
        '<div class="wc-name" style="color:' + cat2.color + '">「' + cat2.name + '」 반짝반짝 ' + sym('\u2726\u2726') + '</div>' +
        '<div class="wc-title">' + cat2.title + ' · 반짝임이 한 단계 올라갔어요!</div></div>';
    } else {
      var cat3 = cats[(Math.max(1, p.no) - 1) % cats.length];
      animCat = cat3;
      var replaySub = (reward.farmCapReached && reward.dustGain === 0)
        ? '이미 만난 별자리예요. 오늘 반복 보상은 다 받았어요.'
        : '이미 만난 별자리예요. 별가루를 받았어요.';
      html += '<div class="win-cat"><div class="wc-art">' + Cats.svg(cat3, { uid: 'win', animate: true }) + '</div>' +
        '<div class="wc-name">「스테이지 ' + p.no + '」 클리어!</div><div class="wc-title">' + replaySub + '</div></div>';
    }
    html += '<div class="win-rate" aria-label="별점 ' + reward.rating + '점">' + ratingHtml(reward.rating) + '</div>';
    var mm = Math.floor(game.elapsed / 60), ss = game.elapsed % 60;
    var timeStr = (mm > 0 ? mm + '분 ' : '') + ss + '초';
    var dustAmt = (typeof reward.dustGain === 'number') ? reward.dustGain : BALANCE.dustReward.clear;
    var bonusTxt = (reward.threeStarBonus > 0) ? ' (' + sym('\u2605\u2605\u2605') + ' 보너스 +' + reward.threeStarBonus + ')' : '';
    var capNote = (reward.farmCapReached && dustAmt === 0) ? ' (오늘 반복 상한)' : '';
    html += '<div class="win-rewards"><span id="win-dust-val">' + ico('sparkle') + ' 별가루 +' + dustAmt + bonusTxt + capNote + '</span><span>시간 ' + timeStr + '</span><span>' + ico('flame') + ' 이번 주 ' + save.streak.weekDays.length + '/5일</span></div>';

    // 보상 아이템 획득 줄 (튜토리얼 선물 · 보물상자 · 3연속 노미스 보너스)
    if (reward.itemRewards && reward.itemRewards.length) {
      html += '<div class="win-item-box">';
      reward.itemRewards.forEach(function (ir) {
        var meta = ITEM_META[ir.id];
        html += '<div class="win-item-row">' + ico(meta.icon) + ' <span>' + ir.label + ' · ' + meta.name + ' ×1</span></div>';
        if (ir.tip) html += '<div class="win-item-tip">' + ir.tip + '</div>';
      });
      html += '</div>';
    }
    html += '<p class="win-item-note">아이템을 써도 별점에 영향 없어요.</p>';

    // v0.6.2 축B: 다음 별자리 예고 1줄 (실루엣 + 이름 일부 가림 · 전부 해금/일일이면 생략)
    if (!reward.isDaily) {
      var nc = nextCatInfo();
      if (nc) {
        html += '<div class="win-next-preview" id="win-next-preview">' +
          '<span class="wnp-sil" aria-hidden="true">' + Cats.svg(nc.cat, { dim: true, size: 30, uid: 'next' + nc.idx }) + '</span>' +
          '<span class="wnp-text">다음 별자리 예고 · <b>「' + maskCatName(nc.cat.name) + '」</b> (' + nc.cat.title + ') — ' + nc.remain + '판 남았어요</span>' +
          '</div>';
      }
    }

    // 일일 퍼즐 선택적 텍스트 공유 버튼 (보상과 무관, 정답 위치 비노출)
    if (reward.isDaily) {
      html += '<div class="share-btn-row"><button type="button" class="btn ghost share-btn" id="btn-daily-share">' + ico('share') + ' 결과 공유하기</button></div>';
    }

    var nextIdx = game.idx + 1;
    var hasNext = !reward.isDaily && nextIdx >= 0 && nextIdx < PUZZLES.length;
    html += '<div class="modal-actions">' +
      '<button type="button" class="btn ghost" id="win-home">홈으로</button>' +
      (hasNext ? '<button type="button" class="btn primary" id="win-next">다음 스테이지 ' + ico('gNext') + '</button>' : '') +
      '</div>';

    // v0.6.2: 광고 2배는 첫 클리어·일일 첫 클리어만 + 일일 3회 캡 (재클리어/일일 재도전 시 미노출)
    var canShowAd2x = !!(reward.eligibleFor2x && dustAmt > 0);
    var adCaps = syncAdCaps();
    var ad2xLeft = Math.max(0, BALANCE.adCaps.dust2xDaily - adCaps.dust2x);
    var ad2xCapped = ad2xLeft <= 0;
    var noAds = isNoAdsOwned();
    var ad2xLabel = ad2xCapped
      ? '오늘 별가루 2배 보상을 다 받았어요 (' + adCaps.dust2x + '/' + BALANCE.adCaps.dust2xDaily + '회)'
      : (noAds
        ? '광고 제거 적용 중 · 별가루 2배 받기 (+' + dustAmt + ') · 오늘 ' + ad2xLeft + '회 남음'
        : '광고 보고 별가루 2배 (+' + dustAmt + ') · 오늘 ' + ad2xLeft + '회 남음');
    if (canShowAd2x) {
      html += '<div class="win-ad-row">' +
        '<button type="button" class="btn ghost ad-reward-btn block" id="win-ad-2x"' + (ad2xCapped ? ' disabled' : '') + '>' + ico(noAds ? 'sparkle' : 'play') + ' <span id="win-ad-2x-label">' + ad2xLabel + '</span></button>' +
        '</div>';
    }
    openModal(html, false);
    if (animCat) enhanceConstellationDraw($('modal-root'), animCat);

    var winAdBtn = $('win-ad-2x');
    if (winAdBtn) {
      var winAdBusy = false, winAdClaimed = false;
      function applyDust2x(source) {
        var latestCaps = syncAdCaps();
        if (latestCaps.dust2x >= BALANCE.adCaps.dust2xDaily) {
          winAdBtn.disabled = true;
          var capLbl = $('win-ad-2x-label');
          if (capLbl) capLbl.textContent = '오늘 별가루 2배 보상을 다 받았어요 (' + latestCaps.dust2x + '/' + BALANCE.adCaps.dust2xDaily + '회)';
          return;
        }
        winAdClaimed = true;
        latestCaps.dust2x++;
        save.starDust += dustAmt;
        persist();
        renderDustHud();
        var dustSpan = $('win-dust-val');
        if (dustSpan) dustSpan.innerHTML = ico('sparkle') + ' 별가루 +' + (dustAmt * 2) + ' (2배 완료)';
        winAdBtn.disabled = true;
        var lbl = $('win-ad-2x-label');
        if (lbl) lbl.textContent = '별가루 2배 수령 완료 (+' + dustAmt + ')';
        sfx('star');
        track('ad_reward_dust2x', { extra: dustAmt, total: dustAmt * 2, daily: !!reward.isDaily, source: source, dailyCount: latestCaps.dust2x });
        note('별가루 +' + dustAmt + '을 추가로 받았어요!');
      }
      winAdBtn.addEventListener('click', function () {
        if (winAdBusy || winAdClaimed || winAdBtn.disabled) return;
        var curCaps = syncAdCaps();
        if (curCaps.dust2x >= BALANCE.adCaps.dust2xDaily) {
          winAdBtn.disabled = true;
          var capLbl = $('win-ad-2x-label');
          if (capLbl) capLbl.textContent = '오늘 별가루 2배 보상을 다 받았어요 (' + curCaps.dust2x + '/' + BALANCE.adCaps.dust2xDaily + '회)';
          return;
        }
        // 광고 제거 구매 완료 상태: 광고 없이 즉시 2배 지급 (이번 RC 빌드에서는 도달 불가 경로)
        if (isNoAdsOwned()) {
          applyDust2x('no_ads');
          return;
        }
        if (!Ads) return;
        winAdBusy = true;
        winAdBtn.disabled = true;
        var lbl = $('win-ad-2x-label');
        if (lbl) lbl.textContent = '광고 불러오는 중…';
        Ads.showRewarded('dust2x').then(function (res) {
          winAdBusy = false;
          if (res && res.completed) {
            applyDust2x('ad');
          } else {
            winAdBtn.disabled = false;
            if (lbl) lbl.textContent = ad2xLabel;
            note('광고를 끝까지 보지 않아 추가 별가루가 지급되지 않았어요.');
          }
        }).catch(function () {
          winAdBusy = false;
          winAdBtn.disabled = false;
          if (lbl) lbl.textContent = ad2xLabel;
          note('광고를 불러오지 못했어요. 다시 시도해 주세요.');
        });
      });
    }

    var shareBtn = $('btn-daily-share');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        var shareText = buildDailyShareText(p, reward.rating, game.mistakes || 0, game.elapsed, animCat);
        track('daily_share', { date: p.date });
        if (navigator.share) {
          navigator.share({ title: '스타캣 오늘의 퍼즐', text: shareText }).catch(function () {});
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareText).then(function () { note('공유 문구를 복사했어요!'); }).catch(function () { fallbackCopy(shareText); });
        } else {
          fallbackCopy(shareText);
        }
      });
    }
    $('win-home').addEventListener('click', function () { closeModal(); showScreen('home'); });
    var nb = $('win-next');
    if (nb) nb.addEventListener('click', function () { closeModal(); openStage(nextIdx); });
  }

  function fallbackCopy(text, okMsg) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy');
      document.body.removeChild(ta);
      note(okMsg || '공유 문구를 복사했어요!');
    } catch (e) { note('복사하지 못했어요.'); }
  }

  function ruleSvg(kind) {
    if (kind === 'cols') {
      return '<svg viewBox="0 0 54 54"><rect x="4" y="4" width="46" height="46" rx="8" fill="rgba(142,197,255,.22)" stroke="rgba(255,255,255,.65)" stroke-width="1.5"/>' +
        '<path d="M4 23h46M4 31h46M23 4v46M31 4v46" stroke="rgba(255,255,255,.32)" stroke-width="1"/>' +
        '<path d="M27 9 l3.2 6.6 7.3 .9 -5.4 5 1.5 7.2 -6.6 -3.7 -6.6 3.7 1.5 -7.2 -5.4 -5 7.3 -.9 Z" fill="#ffe27a"/>' +
        '<path d="M10 36 l3 6 6 .7 -4.5 4.2 1.2 6 -5.7 -3.2 -5.7 3.2 1.2 -6 -4.5 -4.2 6 -.7 Z" fill="#ffb7d5" transform="translate(3 2) scale(.72)"/>' +
        '<path d="M44 36 l3 6 6 .7 -4.5 4.2 1.2 6 -5.7 -3.2 -5.7 3.2 1.2 -6 -4.5 -4.2 6 -.7 Z" fill="#ffb7d5" transform="translate(-14 2) scale(.72)"/></svg>';
    }
    if (kind === 'dots') {
      return '<svg viewBox="0 0 54 54"><rect x="12" y="12" width="38" height="38" rx="8" fill="rgba(255,226,122,.18)" stroke="rgba(255,255,255,.65)" stroke-width="1.5"/>' +
        '<path d="M12 31h38M31 12v38" stroke="rgba(255,255,255,.32)" stroke-width="1"/>' +
        '<path d="M21 18 l2.4 4.9 5.4 .7 -4 3.7 1.1 5.3 -4.9 -2.7 -4.8 2.7 1 -5.3 -3.9 -3.7 5.4 -.7 Z" fill="#ffe27a"/>' +
        '<circle cx="21" cy="7" r="3" fill="#ffd45c"/><circle cx="41" cy="7" r="3" fill="rgba(255,255,255,.32)"/>' +
        '<circle cx="6" cy="21" r="3" fill="#ffd45c"/><circle cx="6" cy="41" r="3" fill="#ff7b97"/></svg>';
    }
    if (kind === 'touch') {
      return '<svg viewBox="0 0 54 54"><rect x="4" y="4" width="46" height="46" rx="8" fill="rgba(185,167,255,.22)" stroke="rgba(255,255,255,.65)" stroke-width="1.5"/>' +
        '<path d="M27 16 l4 8.3 9.2 1.1 -6.8 6.3 1.8 9 -8.2 -4.6 -8.2 4.6 1.8 -9 -6.8 -6.3 9.2 -1.1 Z" fill="#ffe27a"/>' +
        '<g stroke="#ff7b97" stroke-width="2.6" stroke-linecap="round">' +
        '<path d="M11 11 l6 6 M17 11 l-6 6"/><path d="M37 11 l6 6 M43 11 l-6 6"/>' +
        '<path d="M11 37 l6 6 M17 37 l-6 6"/><path d="M37 37 l6 6 M43 37 l-6 6"/></g></svg>';
    }
    return '<svg viewBox="0 0 54 54"><rect x="4" y="4" width="46" height="46" rx="8" fill="rgba(127,227,196,.2)" stroke="rgba(255,255,255,.65)" stroke-width="1.5"/>' +
      '<path d="M13 28 l8 8 18 -20" fill="none" stroke="#a8f4de" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="41" cy="13" r="4" fill="#ffe27a"/><circle cx="12" cy="14" r="2.5" fill="#ffb7d5"/></svg>';
  }

  function openRulesModal() {
    var s = game ? game.puzzle.stars : 1;
    var html = '<div class="modal-head rules-head"><img class="modal-arin sm" src="./assets/arin/arin_tutorial_badge.png?v=' + APP_VERSION + '" alt="" aria-hidden="true"><h2>스타캣 규칙</h2></div>' +
      '<ul class="rules-list">' +
      '<li><span class="ri">' + ruleSvg('cols') + '</span><span>모든 <b>행 · 열 · 색 구역</b>에 별을 정확히 <b>' + s + '개</b>씩 놓아요. (8×8·10×10 큰 판은 2개)</span></li>' +
      '<li><span class="ri">' + ruleSvg('touch') + '</span><span>별끼리 <b>상하좌우 · 대각</b>으로 붙어 있으면 안 돼요. (주변 8칸은 모두 빈칸)</span></li>' +
      '<li><span class="ri">' + ruleSvg('dots') + '</span><span>판 <b>줄 끝에 있는 작은 점 ' + ico('gDot') + '</b>은 그 행·열에 놓인 별 수예요. <b>빨간 점</b>은 별이 너무 많다는 뜻이에요.</span></li>' +
      '<li><span class="ri">' + ruleSvg('ok') + '</span><span>모든 행·열·구역이 딱 맞고 별이 붙지 않으면 <b>클리어!</b> 각 퍼즐의 정답은 <b>단 하나</b>예요.</span></li>' +
      '</ul>' +
      '<p style="margin-top:10px">별을 놓으면 <b>자동 발자국(×)</b>이 찍혀요(토글로 끌 수 있어요). 힌트 1단계 <b>이유 보기</b>는 무료, 2단계 <b>배치</b>는 힌트권 1장이 필요해요. <b>1~3판 튜토리얼 구간</b>과 <b>잘못 놓은 별 교정</b>은 무료예요.</p>' +
      '<p>' + ico('heart') + ' 하트는 최대 ' + BALANCE.hearts.max + '개 — 오답·충돌 확정 시 1개 줄지만 <b>1~' + BALANCE.hearts.exemptThroughStage + '판과 일일 퍼즐은 면제</b>예요. <b>' + BALANCE.hearts.recoverMinutes + '분마다 1개씩</b> 자동으로 회복돼요.</p>' +
      '<div class="modal-actions">' +
      (game && game.idx === 0 ? '<button type="button" class="btn ghost" id="rules-tutorial">' + ico('sparkle') + ' 따라 하기</button>' : '') +
      '<button type="button" class="btn ghost" id="rules-backup">' + ico('save') + ' 백업 · 복원</button>' +
      '<button type="button" class="btn primary" id="rules-close">알겠어요!</button></div>' +
      '<p class="rules-version">스타캣 v' + APP_VERSION + '</p>';
    openModal(html, true);
    $('rules-close').addEventListener('click', closeModal);
    $('rules-backup').addEventListener('click', function () { closeModal(); openBackupModal(); });
    var rt = $('rules-tutorial');
    if (rt) rt.addEventListener('click', function () { closeModal(); openStage(0, { tutorial: true, noHistory: true }); });
  }

  function openBackupModal() {
    var html = '<h2>' + ico('save') + ' 진행 데이터 백업 · 복원</h2>' +
      '<p>서버 저장 없이 코드로 기기 간 진행 기록을 옮길 수 있어요.</p>' +
      '<div class="backup-sec"><h3>내보내기 (현재 기록 코드)</h3>' +
      '<textarea id="backup-export-code" class="backup-textarea" readonly aria-label="내보내기 백업 코드"></textarea>' +
      '<div class="backup-row"><button type="button" class="btn ghost" id="btn-backup-copy">코드 복사</button></div>' +
      '<p class="backup-msg" id="backup-export-msg" role="status" aria-live="polite"></p></div>' +
      '<div class="backup-sec"><h3>불러오기 (백업 코드 붙여넣기)</h3>' +
      '<textarea id="backup-import-code" class="backup-textarea" placeholder="SC1:... 코드를 붙여넣어 주세요" aria-label="불러올 백업 코드"></textarea>' +
      '<div class="backup-row"><button type="button" class="btn primary" id="btn-backup-check">코드 검증하기</button></div>' +
      '<p class="backup-msg" id="backup-import-msg" role="status" aria-live="polite"></p>' +
      '<div id="backup-confirm-box" class="backup-confirm hidden">' +
      '<p id="backup-confirm-summary"></p>' +
      '<div class="backup-row"><button type="button" class="btn ghost" id="btn-backup-cancel">취소</button>' +
      '<button type="button" class="btn primary" id="btn-backup-apply">확인 · 덮어쓰기</button></div></div></div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" id="btn-backup-close">닫기</button></div>';
    openModal(html, true);

    var exportEl = $('backup-export-code'), exportMsg = $('backup-export-msg');
    var importEl = $('backup-import-code'), importMsg = $('backup-import-msg');
    var confirmBox = $('backup-confirm-box'), confirmSummary = $('backup-confirm-summary');
    var pendingSave = null;

    exportEl.value = encodeSaveCode(save);
    $('btn-backup-copy').addEventListener('click', function () {
      var code = exportEl.value;
      function ok() { exportMsg.className = 'backup-msg ok'; exportMsg.textContent = '백업 코드를 복사했어요! 안전한 곳에 메모해 두세요.'; sfx('tap'); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(ok).catch(function () {
          exportEl.select();
          try { document.execCommand('copy'); ok(); } catch (e) { exportMsg.className = 'backup-msg err'; exportMsg.textContent = '자동 복사에 실패했어요. 위 상자에서 직접 복사해 주세요.'; }
        });
      } else {
        exportEl.select();
        try { document.execCommand('copy'); ok(); } catch (e) { exportMsg.className = 'backup-msg err'; exportMsg.textContent = '위 상자에서 코드를 직접 복사해 주세요.'; }
      }
    });
    $('btn-backup-check').addEventListener('click', function () {
      var res = decodeAndValidateSaveCode(importEl.value);
      if (!res.ok) {
        pendingSave = null; confirmBox.classList.add('hidden');
        importMsg.className = 'backup-msg err'; importMsg.textContent = res.error;
        sfx('erase'); return;
      }
      pendingSave = res.save;
      var cl = Object.keys(pendingSave.cleared).length;
      var catsN = 1;
      for (var i = 1; i < Cats.list.length; i++) if ((pendingSave.twinkle[i] || 0) >= 1) catsN++;
      var inv = pendingSave.inventory;
      importMsg.className = 'backup-msg ok'; importMsg.textContent = '유효한 백업 코드예요! 아래 내용을 확인 후 적용하세요.';
      confirmSummary.textContent = '클리어 ' + cl + '판 · 고양이 ' + catsN + '/' + Cats.list.length + ' · 별가루 ' + pendingSave.starDust +
        ' · 하트 ' + pendingSave.hearts.count + '/' + BALANCE.hearts.max +
        ' · 아이템(' + inv.magnifier + '/' + inv.shield + '/' + inv.compass + ') — 현재 기록을 이 백업으로 덮어쓸까요?';
      confirmBox.classList.remove('hidden'); sfx('tap');
    });
    $('btn-backup-cancel').addEventListener('click', function () { pendingSave = null; confirmBox.classList.add('hidden'); importMsg.textContent = ''; });
    $('btn-backup-apply').addEventListener('click', function () {
      if (!pendingSave) return;
      save = normalizeSave(pendingSave); persist(); closeModal(); showScreen('home'); sfx('star');
      note('진행 데이터를 불러왔어요!');
    });
    $('btn-backup-close').addEventListener('click', closeModal);
  }

  // ── 토스트 (z-index 80, 탭바 위 · 생명주기 clearToasts 관리) ──
  var toastTimer = null;
  var noteTimers = [];
  var noteNodes = [];
  function clearToasts() {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    var t = $('toast');
    if (t) {
      t.classList.remove('show');
      t.textContent = '';
    }
    for (var i = 0; i < noteTimers.length; i++) {
      clearTimeout(noteTimers[i]);
    }
    noteTimers.length = 0;
    for (var j = 0; j < noteNodes.length; j++) {
      var n = noteNodes[j];
      if (n && n.parentNode) n.parentNode.removeChild(n);
    }
    noteNodes.length = 0;
    if (document.querySelectorAll) {
      Array.prototype.forEach.call(document.querySelectorAll('.global-toast'), function (el) {
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });
    }
  }
  function flashToast(text) {
    var t = $('toast');
    if (!t) return;
    t.textContent = text;
    t.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove('show');
      t.textContent = '';
      toastTimer = null;
    }, 2500);
  }
  function note(text) {
    var el = document.createElement('div');
    el.className = 'toast show global-toast';
    el.textContent = text;
    document.body.appendChild(el);
    noteNodes.push(el);
    sfx('tap');
    var tid = setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
      var idx = noteNodes.indexOf(el);
      if (idx !== -1) noteNodes.splice(idx, 1);
      var tidx = noteTimers.indexOf(tid);
      if (tidx !== -1) noteTimers.splice(tidx, 1);
    }, 1900);
    noteTimers.push(tid);
  }

  // ───────────────────────────── 이벤트 연결 ─────────────────────────────
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-stage], [data-cell], [data-view], [data-cat], [data-mode], [data-item]') : null;
    if (!t) {
      if (e.target === $('modal-root') && modalDismissable) closeModal();
      return;
    }
    if (t.hasAttribute('data-stage')) { openStage(parseInt(t.getAttribute('data-stage'), 10)); return; }
    if (t.hasAttribute('data-cell')) { onCellTap(parseInt(t.getAttribute('data-cell'), 10)); return; }
    if (t.hasAttribute('data-view')) { switchView(t.getAttribute('data-view')); sfx('tap'); return; }
    if (t.hasAttribute('data-mode')) { setMode(t.getAttribute('data-mode')); sfx('tap'); return; }
    if (t.hasAttribute('data-item')) { onItemClick(t.getAttribute('data-item')); return; }
    if (t.hasAttribute('data-cat')) {
      var ci = parseInt(t.getAttribute('data-cat'), 10);
      if (isCatUnlocked(ci)) {
        var cat = Cats.list[ci], tw = Math.max(1, save.twinkle[ci] || 0);
        openModal('<div class="win-cat"><div class="wc-art">' + Cats.svg(cat, { uid: 'detail' }) + '</div>' +
          '<div class="wc-name" style="color:' + cat.color + '">「' + cat.name + '」</div>' +
          '<div class="wc-title">' + cat.title + ' · 반짝임 ' + sym('\u2726'.repeat(Math.min(tw, 2)) + '\u2727'.repeat(Math.max(0, 2 - tw))) + '</div></div>' +
          '<p style="text-align:center">' + cat.desc + '</p>' +
          '<div class="modal-actions"><button type="button" class="btn primary" id="cat-close">닫기</button></div>', true);
        $('cat-close').addEventListener('click', closeModal);
      }
      return;
    }
  });

  $('btn-continue').addEventListener('click', function () {
    var n = nextStageIdx();
    if (n < 0) { sfx('tap'); switchView('map'); return; }
    var nextP = PUZZLES[n];
    syncHearts();
    if (!heartsExempt(nextP) && save.hearts.count <= 0) {
      sfx('tap'); openShopModal('하트를 회복하면 스테이지 ' + nextP.no + '에 바로 도전할 수 있어요!', 'ok', 'heart-refill');
      return;
    }
    openStage(n);
  });
  var zhgP = $('zhg-practice'); if (zhgP) zhgP.addEventListener('click', function () { sfx('tap'); switchView('map'); });
  var zhgD = $('zhg-daily'); if (zhgD) zhgD.addEventListener('click', function () { sfx('tap'); openDailyPuzzle(); });
  var zhgC = $('zhg-collection'); if (zhgC) zhgC.addEventListener('click', function () { sfx('tap'); switchView('collection'); });
  var sPillBtn = $('home-streak-pill'); if (sPillBtn) sPillBtn.addEventListener('click', function () { sfx('tap'); switchView('map'); });

  var dailyBtnEl = $('btn-daily'); if (dailyBtnEl) dailyBtnEl.addEventListener('click', function () { sfx('tap'); openDailyPuzzle(); });
  var zoomBtnEl = $('btn-zoom');
  if (zoomBtnEl) zoomBtnEl.addEventListener('click', function () { if (!game) return; sfx('tap'); haptic(6); setZoom(!game.zoomed); });
  var settingsBtn = $('btn-settings'); if (settingsBtn) settingsBtn.addEventListener('click', function () { sfx('tap'); openSettingsModal(); });
  $('btn-sound').addEventListener('click', quickToggleSound);
  var rulesHomeBtn = $('btn-rules-home'); if (rulesHomeBtn) rulesHomeBtn.addEventListener('click', function () { sfx('tap'); openRulesModal(); });
  document.addEventListener('pointerdown', function () { if (save.settings.bgm && AudioEng) AudioEng.start(save.settings.bgmTheme); }, { once: true });
  $('btn-back').addEventListener('click', function () { closeModal(); showScreen('home'); });
  $('btn-rules').addEventListener('click', function () { openRulesModal(); });
  $('btn-undo').addEventListener('click', onUndo);
  ['hearts-home', 'hearts-game', 'hud-dust'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('click', function () { sfx('tap'); openShopModal(); });
  });
  var autoxBtnEl = $('btn-autox');
  if (autoxBtnEl) autoxBtnEl.addEventListener('click', function () {
    save.settings.autoX = !save.settings.autoX; persist(); sfx('tap'); haptic(6);
    refreshGame();
    flashToast(save.settings.autoX ? '자동 발자국(×) 켜짐 — 별을 놓으면 발자국이 자동으로 찍혀요.' : '자동 발자국(×) 꺼짐 — 직접 표시해 주세요.');
  });
  $('btn-hint').addEventListener('click', onHintClick);
  $('btn-tut-skip').addEventListener('click', skipTutorial);
  $('hero-pet').addEventListener('click', petTap);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalDismissable && $('modal-root') && !$('modal-root').classList.contains('hidden')) {
      closeModal();
    }
  });

  window.addEventListener('popstate', function () {
    if (game && $('screen-game').classList.contains('active')) { closeModal(); showScreen('home'); }
  });

  // ── 서비스 워커 등록 + 새 버전 waiting 업데이트 배너 ──
  var swWaiting = null, swRefreshing = false;
  function showSwUpdateBanner(worker) { swWaiting = worker || swWaiting; var b = $('sw-update-banner'); if (b) b.classList.remove('hidden'); }
  function hideSwUpdateBanner() { var b = $('sw-update-banner'); if (b) b.classList.add('hidden'); }
  var swApplyBtn = $('btn-sw-apply');
  if (swApplyBtn) swApplyBtn.addEventListener('click', function () {
    if (!swWaiting) { hideSwUpdateBanner(); return; }
    swApplyBtn.disabled = true; swApplyBtn.textContent = '적용 중…';
    try { swWaiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { window.location.reload(); }
  });
  var swDismissBtn = $('btn-sw-dismiss');
  if (swDismissBtn) swDismissBtn.addEventListener('click', function () { sfx('tap'); hideSwUpdateBanner(); });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
    var swHadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!swHadController) { swHadController = true; return; }
      if (swRefreshing) return;
      swRefreshing = true; window.location.reload();
    });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(function (reg) {
        if (reg.waiting) showSwUpdateBanner(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) showSwUpdateBanner(nw);
          });
        });
      }).catch(function () {});
    });
  }

  function onRemoteData() { if (!isGameActive()) renderHome(); }

  // ───────────────────────────── 초기화 ─────────────────────────────
  if (AudioEng) {
    AudioEng.init({
      isBgmOn: function () { return !!save.settings.bgm; },
      isSfxOn: function () { return !!save.settings.sfx; },
      isHomeView: function () { return $('screen-home').classList.contains('active') && ui.view === 'home'; },
      initialTheme: save.settings.bgmTheme,
      onThemeChange: function (tid) { save.settings.bgmTheme = tid; persist(); }
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-ico]'), function (el) { el.innerHTML = ico(el.getAttribute('data-ico')); });
  ensureMyReferralCode();
  if (Referral) {
    var incomingRef = Referral.readRefFromSearch();
    if (incomingRef && incomingRef !== save.referral.code) pendingRefCode = incomingRef;
  }
  syncWeeklyStreak();
  syncHearts();
  setInterval(function () {
    var before = save.hearts.count;
    syncHearts();
    renderHearts();
    if (save.hearts.count > before && game && !game.solved) flashToast('하트가 1개 회복됐어요! (남은 하트 ' + save.hearts.count + '개)');
  }, 30000);

  petPlay('idle');
  // 아린 생동감: 평소 8초마다 한 번씩 조용히 손인사 (prefers-reduced-motion 존중)
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion) {
    setInterval(function () {
      if (petState === 'idle' && $('screen-home').classList.contains('active') && ui.view === 'home' && !document.hidden) {
        petPlay('waving');
      }
    }, 8500);
  }

  renderHome();
  switchView('home');
  setTimeout(checkStreakFreezePrompt, 450);

  window.__starcat = {
    openStage: function (i, o) { openStage(i, o); },
    openDaily: function () { openDailyPuzzle(); },
    openBackup: function () { openBackupModal(); },
    openSettings: function () { openSettingsModal(); },
    switchView: switchView,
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
    openReferral: function () { openReferralModal(); },
    applyVerifiedPurchase: applyVerifiedPurchase,
    billing: Billing,
    referral: Referral,
    syncHearts: syncHearts,
    useItem: useItem,
    pickGuideRegion: pickGuideRegion,
    analyzeHintReason: analyzeHintReason,
    triggerIdleCheck: checkIdleHint,
    buildDailyShareText: buildDailyShareText,
    audio: function () { return AudioEng ? AudioEng.getState() : { bgm: save.settings.bgm, sfx: save.settings.sfx, theme: save.settings.bgmTheme }; },
    icons: Icons ? Icons.names : [],
    normalizeSave: normalizeSave,
    clearToasts: clearToasts,
    flashToast: flashToast,
    note: note,
    josa: josa,
    maskCatName: maskCatName,
    sym: sym,
    openHintTicketModal: openHintTicketModal,
    isHintFreeStage: isHintFreeStage,
    updateTimer: updateTimer,
    syncDustFarmDay: syncDustFarmDay,
    syncAdCaps: syncAdCaps,
    storePreview: STORE_PREVIEW,
    version: APP_VERSION
  };
  window.addEventListener('starcat:data', onRemoteData);
  if (Telemetry) Telemetry.checkReturnDay();
  if (Remote) Remote.init({ isBusy: isGameActive });
})();
