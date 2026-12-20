/* 스타캣 StarCat — Web Audio 4테마 등파워 크로스페이드 BGM + SFX 합성 엔진 (v0.5.0 · 파일 0KB)
 * - 4테마: dawn(새벽별 오르골) · lullaby(초승달 자장가) · galaxy(은하수 차임) · nap(고양이 낮잠 패드)
 * - 32스텝 시퀀스 + 마디별 옥타브/쉼표 생성 변주로 반복 피로 해소
 * - 2버스 겹치는 등파워(equal-power) 2.5초 크로스페이드 · 테마별 게인 정규화 · 승리/아이템 순간 덕킹
 * - 수동 선택(다음 곡)은 그 세션 동안 티어 자동 전환보다 우선
 * - audioCtx.currentTime 절대시각 기준 135초(2분 15초) 주기 · 숨김 탭 스케줄러 정지 + 복귀 리싱크 */
(function (root) {
  'use strict';

  var BGM_THEME_MS = 135000;
  var CROSSFADE_SEC = 2.5;
  var PLAYLIST = ['dawn', 'lullaby', 'galaxy', 'nap'];
  var TIER_THEME = { 1: 'dawn', 2: 'lullaby', 3: 'galaxy', 4: 'nap' };

  // 4테마 테이블 (각 32스텝, 0은 쉼표, 테마별 게인 보정)
  var THEMES = {
    dawn: {
      id: 'dawn',
      name: '새벽별 오르골',
      stepSec: 0.46,
      gain: 1.0,
      tone: 'musicbox',
      noteVol: 0.025,
      padVol: 0.015,
      padWave: 'sine',
      restProb: 0.08,
      notes: [
        523.3, 659.3, 784.0, 1046.5, 784.0, 659.3, 587.3, 784.0,
        523.3, 659.3, 880.0, 1046.5, 880.0, 784.0, 659.3, 0,
        587.3, 784.0, 880.0, 1174.7, 1046.5, 880.0, 784.0, 659.3,
        659.3, 784.0, 1046.5, 880.0, 784.0, 659.3, 523.3, 0
      ],
      pads: [
        [261.6, 329.6, 392.0],
        [220.0, 261.6, 329.6],
        [174.6, 261.6, 349.2],
        [196.0, 293.7, 392.0]
      ]
    },
    lullaby: {
      id: 'lullaby',
      name: '초승달 자장가',
      stepSec: 0.58,
      gain: 0.96,
      tone: 'lullaby',
      noteVol: 0.024,
      padVol: 0.017,
      padWave: 'sine',
      restProb: 0.1,
      notes: [
        349.2, 440.0, 523.3, 698.5, 587.3, 523.3, 440.0, 0,
        392.0, 466.2, 587.3, 698.5, 523.3, 440.0, 392.0, 0,
        349.2, 523.3, 659.3, 698.5, 659.3, 523.3, 440.0, 392.0,
        440.0, 523.3, 587.3, 523.3, 440.0, 349.2, 0, 0
      ],
      pads: [
        [174.6, 261.6, 349.2],
        [233.1, 293.7, 349.2],
        [196.0, 261.6, 329.6],
        [174.6, 220.0, 261.6]
      ]
    },
    galaxy: {
      id: 'galaxy',
      name: '은하수 차임',
      stepSec: 0.40,
      gain: 0.88,
      tone: 'chime',
      noteVol: 0.022,
      padVol: 0.014,
      padWave: 'triangle',
      restProb: 0.14,
      notes: [
        440.0, 523.3, 659.3, 880.0, 784.0, 659.3, 587.3, 0,
        523.3, 659.3, 784.0, 987.8, 880.0, 784.0, 659.3, 523.3,
        440.0, 587.3, 659.3, 1046.5, 987.8, 880.0, 659.3, 0,
        587.3, 659.3, 880.0, 784.0, 659.3, 523.3, 440.0, 0
      ],
      pads: [
        [220.0, 261.6, 329.6],
        [196.0, 246.9, 293.7],
        [174.6, 220.0, 261.6],
        [164.8, 246.9, 329.6]
      ]
    },
    nap: {
      id: 'nap',
      name: '고양이 낮잠 패드',
      stepSec: 0.70,
      gain: 1.08,
      tone: 'pad',
      noteVol: 0.018,
      padVol: 0.021,
      padWave: 'sine',
      restProb: 0.18,
      notes: [
        392.0, 0, 523.3, 0, 440.0, 0, 392.0, 0,
        329.6, 0, 440.0, 523.3, 0, 392.0, 0, 0,
        293.7, 0, 392.0, 0, 523.3, 440.0, 0, 329.6,
        349.2, 0, 440.0, 0, 392.0, 0, 261.6, 0
      ],
      pads: [
        [130.8, 196.0, 261.6, 329.6],
        [146.8, 220.0, 261.6, 329.6],
        [174.6, 220.0, 261.6, 349.2],
        [196.0, 246.9, 293.7, 392.0]
      ]
    }
  };

  var audioCtx = null;
  var masterGain = null;
  var bgmBusGain = null;
  var activeBus = null;
  var fadingBuses = [];
  var currentThemeId = 'dawn';
  var manualOverride = false;
  var themeEndsAt = 0;
  var hiddenPaused = false;
  var opts = {
    isBgmOn: function () { return true; },
    isSfxOn: function () { return true; },
    isHomeView: function () { return true; },
    onThemeChange: function () {}
  };

  function validThemeId(id) {
    return (id && THEMES[id]) ? id : 'dawn';
  }

  function ensureAudio() {
    try {
      if (!audioCtx) {
        var Ctx = root.AudioContext || root.webkitAudioContext;
        if (!Ctx) return false;
        audioCtx = new Ctx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.9;
        masterGain.connect(audioCtx.destination);
        bgmBusGain = audioCtx.createGain();
        bgmBusGain.gain.value = 1.0;
        bgmBusGain.connect(masterGain);
        audioCtx.onstatechange = function () {
          if (audioCtx && audioCtx.state === 'suspended' && !hiddenPaused && opts.isBgmOn()) {
            try { audioCtx.resume(); } catch (e) {}
          }
        };
      }
      if (audioCtx.state === 'suspended') {
        try { audioCtx.resume(); } catch (e) {}
      }
      return true;
    } catch (e) { return false; }
  }

  function tone(freq, dur, type, vol, delay, dest) {
    if (!ensureAudio()) return;
    try {
      var t0 = audioCtx.currentTime + (delay || 0);
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.05), t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(dest || masterGain);
      o.start(t0);
      o.stop(t0 + dur + 0.06);
    } catch (e) {}
  }

  function chime(freq, vol, delay, dest, style) {
    var d = dest || masterGain;
    if (style === 'lullaby') {
      tone(freq, 0.72, 'triangle', vol, delay, d);
      tone(freq * 2, 0.38, 'sine', vol * 0.25, delay, d);
    } else if (style === 'chime') {
      tone(freq, 0.65, 'sine', vol, delay, d);
      tone(freq * 2, 0.42, 'sine', vol * 0.42, delay, d);
      tone(freq * 4, 0.18, 'sine', vol * 0.18, delay, d);
    } else if (style === 'pad') {
      tone(freq, 1.35, 'sine', vol, delay, d);
      tone(freq * 1.5, 0.9, 'sine', vol * 0.18, delay, d);
    } else {
      tone(freq, 0.55, 'sine', vol, delay, d);
      tone(freq * 3, 0.22, 'sine', vol * 0.28, delay, d);
      tone(freq * 2, 0.34, 'triangle', vol * 0.4, delay, d);
    }
  }

  // 순간 덕킹: 승리/방울/아이템 SFX 시 BGM 볼륨을 잠시 낮추어 SFX가 또렷하게 들리도록
  function duck(level, holdSec) {
    if (!audioCtx || !bgmBusGain || !activeBus) return;
    try {
      var t = audioCtx.currentTime;
      var lv = typeof level === 'number' ? level : 0.4;
      var hold = typeof holdSec === 'number' ? holdSec : 0.5;
      bgmBusGain.gain.cancelScheduledValues(t);
      bgmBusGain.gain.setValueAtTime(bgmBusGain.gain.value, t);
      bgmBusGain.gain.linearRampToValueAtTime(lv, t + 0.08);
      bgmBusGain.gain.setValueAtTime(lv, t + 0.08 + hold);
      bgmBusGain.gain.linearRampToValueAtTime(1.0, t + 0.08 + hold + 0.7);
    } catch (e) {}
  }

  function sfx(kind) {
    if (!opts.isSfxOn()) return;
    if (kind === 'star') { chime(1318.5, 0.075, 0); chime(1760, 0.05, 0.05); }
    else if (kind === 'x') tone(392, 0.09, 'triangle', 0.045, 0);
    else if (kind === 'erase') tone(329.6, 0.08, 'sine', 0.04, 0);
    else if (kind === 'hint') { duck(0.5, 0.45); chime(987.8, 0.06, 0); chime(1318.5, 0.055, 0.09); }
    else if (kind === 'wrong') { tone(311.1, 0.16, 'triangle', 0.055, 0); tone(233.1, 0.22, 'triangle', 0.05, 0.1); }
    else if (kind === 'win') {
      duck(0.32, 0.9);
      [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { chime(f, 0.07, i * 0.11); });
      tone(523.3, 0.7, 'triangle', 0.04, 0.1);
    }
    else if (kind === 'arin') { chime(1568, 0.06, 0); chime(2093, 0.05, 0.08); chime(2637, 0.035, 0.16); }
    else if (kind === 'tap') tone(784, 0.045, 'sine', 0.028, 0);
    else if (kind === 'bell') {
      // 아린의 방울 장전: 맑은 고음 방울 배음
      duck(0.55, 0.4);
      tone(1568, 0.55, 'sine', 0.07, 0);
      tone(3136, 0.35, 'sine', 0.032, 0);
      tone(4200, 0.22, 'sine', 0.02, 0.01);
      tone(2093, 0.45, 'sine', 0.055, 0.09);
    }
    else if (kind === 'bellBreak') {
      // 방울 깨짐 + 보호 발동: 맑은 파열 후 부드러운 하강 반짝임
      duck(0.4, 0.65);
      tone(2349, 0.16, 'triangle', 0.065, 0);
      tone(1864, 0.2, 'sine', 0.055, 0.06);
      tone(1397, 0.26, 'sine', 0.05, 0.13);
      tone(1046.5, 0.35, 'triangle', 0.045, 0.21);
      tone(2793, 0.14, 'sine', 0.025, 0.03);
    }
  }

  // 등파워 크로스페이드 곡선 생성 (sin/cos 32포인트)
  function equalPowerCurve(isFadeIn, scale) {
    var steps = 32;
    var arr = new Float32Array(steps);
    var sc = typeof scale === 'number' ? scale : 1;
    for (var i = 0; i < steps; i++) {
      var x = i / (steps - 1);
      arr[i] = (isFadeIn ? Math.sin(x * Math.PI * 0.5) : Math.cos(x * Math.PI * 0.5)) * sc;
    }
    return arr;
  }

  function applyRamp(gainParam, fromVal, toVal, startTime, dur, isFadeIn, scale) {
    try {
      gainParam.cancelScheduledValues(startTime);
      gainParam.setValueAtTime(fromVal, startTime);
      if (typeof gainParam.setValueCurveAtTime === 'function' && dur > 0.05) {
        gainParam.setValueCurveAtTime(equalPowerCurve(isFadeIn, scale), startTime, dur);
      } else {
        gainParam.linearRampToValueAtTime(toVal, startTime + dur);
      }
    } catch (e) {
      try { gainParam.linearRampToValueAtTime(toVal, startTime + dur); } catch (e2) {}
    }
  }

  function scheduleBus(bus) {
    if (!audioCtx || bus.stopped || hiddenPaused) return;
    var th = bus.theme;
    var now = audioCtx.currentTime;
    // 자동 전환 시계 체크 (홈에서만 자동 순환, 수동 선택·게임 중엔 티어 유지)
    if (bus === activeBus && themeEndsAt > 0 && now >= themeEndsAt) {
      if (opts.isHomeView() && !manualOverride) {
        var nextIdx = (PLAYLIST.indexOf(currentThemeId) + 1) % PLAYLIST.length;
        switchTheme(PLAYLIST[nextIdx], { fadeSec: CROSSFADE_SEC, manual: false });
        return;
      }
    }
    while (bus.nextAt < now + 0.35) {
      var delay = Math.max(0, bus.nextAt - now);
      var idx = bus.step % th.notes.length;
      var bar = Math.floor(bus.step / 8);
      var cycle = Math.floor(bus.step / th.notes.length);
      var freq = th.notes[idx];

      // 32스텝 위 생성 변주: 사이클/마디에 따라 옥타브 리프트 또는 부드러운 쉼표
      if (freq > 0) {
        var hash = ((bus.step * 37 + cycle * 17) % 100) / 100;
        var playNote = (idx % 4 === 0) || (hash >= th.restProb);
        if (playNote) {
          var mult = 1;
          if (cycle % 3 === 1 && idx % 8 === 3) mult = 2; // 은은한 옥타브 반짝임
          else if (cycle % 4 === 2 && idx % 8 === 6) mult = 0.5; // 따뜻한 저음 응답
          chime(freq * mult, th.noteVol, delay, bus.gain, th.tone);
        }
      }
      // 패드: 8스텝마다 4코드 순환
      if (bus.step % 8 === 0) {
        var chord = th.pads[bar % th.pads.length];
        var padDur = th.stepSec * 7.6;
        for (var i = 0; i < chord.length; i++) {
          tone(chord[i], padDur, th.padWave, th.padVol, delay, bus.gain);
        }
      }
      bus.step++;
      bus.nextAt += th.stepSec;
    }
  }

  function createBus(themeId, fadeInSec) {
    var th = THEMES[validThemeId(themeId)];
    var g = audioCtx.createGain();
    var t0 = audioCtx.currentTime;
    var target = th.gain;
    if (fadeInSec > 0) {
      applyRamp(g.gain, 0.0001, target, t0, fadeInSec, true, target);
    } else {
      g.gain.setValueAtTime(target, t0);
    }
    g.connect(bgmBusGain);
    var bus = {
      id: th.id,
      theme: th,
      gain: g,
      step: 0,
      nextAt: t0 + 0.06,
      timer: null,
      stopped: false
    };
    scheduleBus(bus);
    bus.timer = setInterval(function () { scheduleBus(bus); }, 160);
    return bus;
  }

  function teardownBus(bus) {
    if (!bus) return;
    bus.stopped = true;
    if (bus.timer) { clearInterval(bus.timer); bus.timer = null; }
    try { bus.gain.disconnect(); } catch (e) {}
  }

  function fadeOutBus(bus, fadeSec) {
    if (!bus || bus.stopped) return;
    fadingBuses.push(bus);
    var t0 = audioCtx ? audioCtx.currentTime : 0;
    var startGain = bus.theme ? bus.theme.gain : 1.0;
    try {
      applyRamp(bus.gain.gain, startGain, 0.0001, t0, fadeSec, false, startGain);
    } catch (e) {}
    setTimeout(function () {
      teardownBus(bus);
      var i = fadingBuses.indexOf(bus);
      if (i >= 0) fadingBuses.splice(i, 1);
    }, Math.round((fadeSec + 0.18) * 1000));
  }

  function start(themeId) {
    if (themeId) currentThemeId = validThemeId(themeId);
    if (!opts.isBgmOn()) return;
    if (activeBus && !activeBus.stopped) return;
    if (!ensureAudio()) return;
    activeBus = createBus(currentThemeId, 1.2);
    themeEndsAt = audioCtx.currentTime + BGM_THEME_MS / 1000;
  }

  function stop() {
    if (activeBus) { teardownBus(activeBus); activeBus = null; }
    while (fadingBuses.length) teardownBus(fadingBuses.pop());
    themeEndsAt = 0;
  }

  function switchTheme(themeId, swOpts) {
    swOpts = swOpts || {};
    var nextId = validThemeId(themeId);
    var fadeSec = typeof swOpts.fadeSec === 'number' ? swOpts.fadeSec : CROSSFADE_SEC;
    if (swOpts.manual) manualOverride = true;
    currentThemeId = nextId;
    if (opts.onThemeChange) opts.onThemeChange(nextId);
    if (!opts.isBgmOn()) return nextId;
    if (!ensureAudio()) return nextId;
    if (activeBus && activeBus.id === nextId && !activeBus.stopped) {
      themeEndsAt = audioCtx.currentTime + BGM_THEME_MS / 1000;
      return nextId;
    }
    var prev = activeBus;
    activeBus = createBus(nextId, prev ? fadeSec : 1.0);
    themeEndsAt = audioCtx.currentTime + BGM_THEME_MS / 1000;
    if (prev) fadeOutBus(prev, fadeSec);
    return nextId;
  }

  function nextTheme(isManual) {
    var idx = PLAYLIST.indexOf(currentThemeId);
    var nextId = PLAYLIST[(idx + 1) % PLAYLIST.length];
    return switchTheme(nextId, { fadeSec: CROSSFADE_SEC, manual: !!isManual });
  }

  function onStageEnter(tier) {
    if (manualOverride) return currentThemeId;
    var target = TIER_THEME[tier] || 'dawn';
    if (target !== currentThemeId) {
      return switchTheme(target, { fadeSec: 1.8, manual: false });
    }
    return currentThemeId;
  }

  function onDailyEnter() {
    if (manualOverride) return currentThemeId;
    if (currentThemeId !== 'dawn') {
      return switchTheme('dawn', { fadeSec: 1.8, manual: false });
    }
    return currentThemeId;
  }

  function onHomeEnter() {
    if (manualOverride || !audioCtx || !activeBus) return;
    if (themeEndsAt > 0 && audioCtx.currentTime >= themeEndsAt) {
      nextTheme(false);
    }
  }

  // 숨김 탭 스케줄러 정지 + 복귀 리싱크 (배터리 절약·음표 폭주 방지)
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        hiddenPaused = true;
        if (activeBus && activeBus.timer) { clearInterval(activeBus.timer); activeBus.timer = null; }
      } else {
        hiddenPaused = false;
        if (activeBus && !activeBus.stopped && audioCtx && opts.isBgmOn()) {
          if (audioCtx.state === 'suspended') { try { audioCtx.resume(); } catch (e) {} }
          activeBus.nextAt = Math.max(activeBus.nextAt, audioCtx.currentTime + 0.06);
          scheduleBus(activeBus);
          if (!activeBus.timer) activeBus.timer = setInterval(function () { scheduleBus(activeBus); }, 160);
        }
      }
    });
  }

  function init(config) {
    if (config) {
      if (config.isBgmOn) opts.isBgmOn = config.isBgmOn;
      if (config.isSfxOn) opts.isSfxOn = config.isSfxOn;
      if (config.isHomeView) opts.isHomeView = config.isHomeView;
      if (config.onThemeChange) opts.onThemeChange = config.onThemeChange;
      if (config.initialTheme) currentThemeId = validThemeId(config.initialTheme);
    }
  }

  function getState() {
    var th = THEMES[currentThemeId] || THEMES.dawn;
    return {
      bgm: !!opts.isBgmOn(),
      sfx: !!opts.isSfxOn(),
      bgmPlaying: !!(activeBus && !activeBus.stopped && !hiddenPaused),
      ctx: audioCtx ? audioCtx.state : 'none',
      theme: th.id,
      themeName: th.name,
      manualOverride: manualOverride,
      themes: PLAYLIST.slice(),
      tierTheme: TIER_THEME,
      themeMs: BGM_THEME_MS,
      crossfadeSec: CROSSFADE_SEC
    };
  }

  root.StarCatAudio = {
    BGM_THEME_MS: BGM_THEME_MS,
    CROSSFADE_SEC: CROSSFADE_SEC,
    PLAYLIST: PLAYLIST,
    TIER_THEME: TIER_THEME,
    THEMES: THEMES,
    init: init,
    ensureAudio: ensureAudio,
    tone: tone,
    chime: chime,
    sfx: sfx,
    duck: duck,
    start: start,
    stop: stop,
    switchTheme: switchTheme,
    nextTheme: nextTheme,
    onStageEnter: onStageEnter,
    onDailyEnter: onDailyEnter,
    onHomeEnter: onHomeEnter,
    validThemeId: validThemeId,
    getState: getState
  };
})(typeof self !== 'undefined' ? self : this);
