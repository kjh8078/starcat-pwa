#!/usr/bin/env python3
"""스타캣 v0.6.2 벤치마킹 기반 경제·UX 재설계 — 정적 + 런타임 + 엔진 종합 검증.

usage: python3 tests/run_v062_checks.py
"""
import json
import pathlib
import re
import shutil
import subprocess
import sys

root = pathlib.Path(__file__).resolve().parent.parent
fails = []
passes = 0


def check(name, cond, detail=''):
    global passes
    if cond:
        passes += 1
        print('PASS', name, (f'({detail})' if detail else ''))
    else:
        fails.append(name)
        print('FAIL', name, (f'({detail})' if detail else ''))


def strip_comments(s):
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    return re.sub(r'^\s*//.*$', '', s, flags=re.M)


idx = (root / 'index.html').read_text(encoding='utf-8')
app = (root / 'js/app.js').read_text(encoding='utf-8')
css = (root / 'css/style.css').read_text(encoding='utf-8')
sw = (root / 'sw.js').read_text(encoding='utf-8')
man = (root / 'manifest.json').read_text(encoding='utf-8')
priv = (root / 'privacy.html').read_text(encoding='utf-8')
telemetry = (root / 'js/telemetry.js').read_text(encoding='utf-8')
remote = (root / 'js/remote-data.js').read_text(encoding='utf-8')
bgm = (root / 'js/bgm.js').read_text(encoding='utf-8')
billing = (root / 'js/billing.js').read_text(encoding='utf-8')
referral = (root / 'js/referral.js').read_text(encoding='utf-8')
ads = (root / 'js/ads.js').read_text(encoding='utf-8')
icons = (root / 'js/icons.js').read_text(encoding='utf-8')
readme = (root / 'README.md').read_text(encoding='utf-8')
changelog = root / 'CHANGELOG_v0.6.2.md'
data_man = json.loads((root / 'data/manifest.json').read_text(encoding='utf-8'))

# ── 1) 버전 0.6.2 일괄 · 캐시버스터 · SW ──
check('버전: APP_VERSION 0.6.2 (app.js·remote-data.js) · telemetry VERSION 0.6.2',
      "var APP_VERSION = '0.6.2';" in app
      and "var APP_VERSION = '0.6.2';" in remote
      and "var VERSION = '0.6.2';" in telemetry)
check('버전: sw VERSION starcat-v0.6.2', "var VERSION = 'starcat-v0.6.2';" in sw)
vfiles = {'index.html': idx, 'privacy.html': priv, 'manifest.json': man, 'sw.js': sw, 'css/style.css': css}
badv = [(f, v) for f, t in vfiles.items() for v in re.findall(r'\?v=([0-9.]+)', t) if v != '0.6.2']
check('버전: 모든 ?v= 캐시버스터 0.6.2 (잔재 0)', badv == [], badv[:5])
check('버전: data/manifest.json appVersion 0.6.2 · 단조 증가 version · counts 24/12',
      data_man.get('appVersion') == '0.6.2'
      and data_man.get('version', '') > '2026.12.21.1'
      and data_man.get('counts') == {'puzzles': 24, 'constellations': 12},
      f"version={data_man.get('version')}")
check('버전: privacy.html v0.6.2 · 0.6.1 잔재 0 · [확인 필요] 4칸 유지',
      'v0.6.2' in priv and '0.6.1' not in priv and priv.count('[확인 필요]') == 4)
check('버전: README v0.6.2 · CHANGELOG_v0.6.2.md 존재',
      'v0.6.2' in readme and changelog.exists())
check('버전: index.html 스크립트 로드 순서 (billing·referral·ads·bgm < app)',
      0 < idx.find('./js/billing.js?v=0.6.2') < idx.find('./js/app.js?v=0.6.2')
      and 0 < idx.find('./js/referral.js?v=0.6.2') < idx.find('./js/app.js?v=0.6.2')
      and 0 < idx.find('./js/ads.js?v=0.6.2') < idx.find('./js/app.js?v=0.6.2')
      and 0 < idx.find('./js/bgm.js?v=0.6.2') < idx.find('./js/app.js?v=0.6.2'))

# ── 2) 필수1: 목업 광고 개발 문구 격리 ──
check('필수1: js/ads.js CONFIG.debug 기본 false (detectDebug로 ?debug=1·starcat.debug만 허용)',
      'function detectDebug()' in ads
      and 'debug: detectDebug()' in ads
      and 'starcat.debug' in ads
      and 'debug=1' in ads
      and "isDbg ? '광고 · 테스트 모드' : '광고'" in ads)

# ── 3) 필수2: 토스트 생명주기 clearToasts() ──
def body_of(src, sig):
    pos = src.find(sig)
    if pos < 0:
        return ''
    return src[pos:pos + 800]

check('필수2: clearToasts() 정의 + noteTimers 배열 추적 + toast/global-toast 제거',
      'function clearToasts()' in app
      and 'var noteTimers = [];' in app
      and "t.classList.remove('show')" in app
      and "t.textContent = ''" in app
      and '.global-toast' in app)
check('필수2: clearToasts() 호출 지점 (openStage·openDailyPuzzle·makeNewGameState·openModal·switchView·onWin)',
      all('clearToasts()' in body_of(app, fn) for fn in (
          'function openStage(',
          'function openDailyPuzzle(',
          'function makeNewGameState(',
          'function openModal(',
          'function switchView(',
          'function onWin()'
      )))

# ── 4) 필수3: 조사 유틸 josa() & 기호 폰트 스택 .sym ──
runtime_code_no_comments = strip_comments(app) + '\n' + strip_comments(billing) + '\n' + strip_comments(ads) + '\n' + strip_comments(referral) + '\n' + idx + '\n' + priv
bad_particles = re.findall(r'\((?:은|는|이|가|을|를|와|과)\)|(?:은\(는\)|이\(가\)|을\(를\)|와\(과\))', runtime_code_no_comments)
check('필수3: 런타임 코드 내 (은)는/이(가) 등 잔존 0건', bad_particles == [], bad_particles[:5])
check('필수3: josa 유틸 정의 및 billing.js·app.js 적용',
      'function josa(word, pair)' in billing
      and "josa(prod.name, '은/는')" in billing
      and "josa(meta.name, '이/가')" in app)
check('필수3: CSS --font-sym 기호 폰트 스택 + .sym 클래스 분리 및 HTML/JS 적용',
      '--font-sym:' in css
      and '"Segoe UI Symbol"' in css
      and '"Noto Sans Symbols 2"' in css
      and '.sym {' in css
      and 'class="sym"' in idx
      and 'function sym(ch)' in app
      and 'class="sym"' in ads)

# ── 5) 필수4: 파밍 상한 (§2 수치 + save 스키마) ──
check('필수4: BALANCE.dustReward §2 수치 (clear:12, reClear:3, threeStarBonus:5, dailyFirst:15, dailyRetry:2, repeatDailyCap:30)',
      'dustReward: { clear: 12, reClear: 3, threeStarBonus: 5, dailyFirst: 15, dailyRetry: 2, repeatDailyCap: 30 }' in app)
check('필수4: BALANCE.adCaps 일일 캡 (dust2xDaily:3, heartDaily:5)',
      'adCaps: { dust2xDaily: 3, heartDaily: 5 }' in app)
check('필수4: save 스키마 dustFarmDay·adCaps·threeStarClaimed + 캡 도달 토스트 문구',
      'dustFarmDay:' in app
      and 'adCaps:' in app
      and 'threeStarClaimed' in app
      and '오늘 반복 보상은 다 받았어요' in app)

# ── 6) 필수5: 상점 버튼 대비 ──
check('필수5: .shop-item .si-buy #1e1740 + .sc-icon currentColor 상속 및 내부 path/circle fill',
      re.search(r'\.shop-item\s+\.si-buy\s*\{[^}]*color:\s*#1e1740', css) is not None
      and re.search(r'\.sc-icon\s*\{[^}]*color:\s*currentColor', css) is not None
      and '.shop-item .si-buy:not(.store-buy) .sc-icon path' in css
      and 'fill: currentColor;' in css)

# ── 7) 축B: 클리어 모달 다음 별자리 예고 1줄 ──
check('축B: 클리어 모달 다음 별자리 예고 (실루엣 SVG + maskCatName 이름 가림 + 1줄 레이아웃)',
      'function maskCatName(' in app
      and 'id="win-next-preview"' in app
      and 'class="wnp-sil"' in app
      and "Cats.svg(nc.cat, { dim: true" in app
      and 'maskCatName(nc.cat.name)' in app
      and '.win-next-preview .wnp-sil' in css)

# ── 8) 보존 항목 (회귀 금지) ──
check('보존: #scPaw 심볼·exPaw · 발자국 CSS 자동 .46 / 수동 .82',
      '<symbol id="scPaw"' in app and '<symbol id="exPaw"' in app
      and '.c-paw-auto { fill: #d7bdf2; opacity: .46; }' in css
      and '.c-paw-manual { fill: #ffe2d2; opacity: .82; }' in css)
check('보존: BGM 4테마 (dawn·lullaby·galaxy·nap · 135000ms · crossfade 2.5s)',
      "['dawn', 'lullaby', 'galaxy', 'nap']" in bgm
      and 'BGM_THEME_MS = 135000' in bgm
      and 'CROSSFADE_SEC = 2.5' in bgm)
check('보존: 하트 max 9 · 60분 회복 · 자정 초기화 없음 · 1~5판 면제',
      'hearts: { max: 9, exemptThroughStage: 5, recoverMinutes: 60, adReward: 2, midnightReset: false }' in app
      and '자정에 가득' not in app + idx and '자정 리셋' not in app + idx)
check('보존: ARIN_LORE 3줄 서사 원문',
      '「별을 감아 주는 아침 고양이」' in app
      and '매일 새벽, 마지막까지 남은 작은 별 하나가 아린의 초승달 꼬리(달고리)에 걸려 땅으로 내려옵니다.' in app
      and '별과 별 사이엔 발바닥 하나만큼의 사이를 둔다.' in app)
check('보존: onHintClick 무변경 (2단계 이유 먼저 · 오답 교정 무료 · 강제 광고 0)',
      "if (peek.kind === 'wrong-star')" in body_of(app, 'function onHintClick()')
      and '잘못 놓은 별 교정은 무료예요!' in body_of(app, 'function onHintClick()')
      and 'Ads.showRewarded' not in body_of(app, 'function onHintClick()'))
check('보존: 가짜 결제/광고 성공 없음 · 강제 전면 광고 0건',
      'var activeAdapter = StubBillingAdapter;' in billing
      and 'ok: true' not in strip_comments(billing)
      and "verifyEndpoint: ''" in referral
      and 'Ads.showInterstitial' not in app and 'showInterstitial(' not in app)
check('보존: UI 이모지 0건',
      not re.search(r'[\U0001F300-\U0001FAFF⭐]', idx + app + ads + billing + referral + bgm + icons + priv))
check('보존: 오디오 파일 0개 · eval/document.write 0건',
      not any(list(root.rglob(ext_)) for ext_ in ('*.mp3', '*.wav', '*.ogg', '*.m4a', '*.flac', '*.aac'))
      and re.search(r'\beval\s*\(|new\s+Function|document\.write', strip_comments(app + ads + billing + referral + bgm + icons + remote + telemetry)) is None)

# ── 9) Precache 크기 (< 1MB) ──
assets_block = sw.split('var ASSETS = [', 1)[1].split('];', 1)[0]
prec = re.findall(r"'\./([^']*)'", assets_block)
missing = [a for a in prec if not (root / (a.split('?')[0] or 'index.html')).exists()]
tot = sum((root / (a.split('?')[0] or 'index.html')).stat().st_size for a in prec)
check('precache: 전 자산 존재 · 중복 0', missing == [] and len(prec) == len(set(prec)), f'{len(prec)} files')
check('precache: 1MB 미만', tot < 1_000_000, f'{tot:,} bytes ({tot / 1024:.1f} KB)')

# ── 10) Node 런타임 로직 검증 (경제·캡·josa·debug 문구·토스트 생명주기·예고) ──
node = shutil.which('node')
if not node:
    check('Node runtime available', False, 'node not found')
else:
    runtime_js = r'''
const assert = require('assert');
const root = process.argv[1];

(async () => {
  global.window = global;
  global.self = global;

  const store = {};
  global.localStorage = {
    getItem: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  };

  let nextTimerId = 1;
  const activeTimers = new Map();
  global.setTimeout = (fn, ms) => {
    const id = nextTimerId++;
    activeTimers.set(id, { fn, ms });
    return id;
  };
  global.clearTimeout = (id) => { activeTimers.delete(id); };
  global.setInterval = () => 1;
  global.clearInterval = () => {};

  const elCache = {};
  const bodyChildren = [];
  function makeEl(id, tag) {
    const listeners = {};
    const classes = new Set();
    const children = [];
    if (id === 'modal-root') classes.add('hidden');
    const obj = {
      id: id || '',
      tagName: (tag || 'div').toUpperCase(),
      style: {},
      disabled: false,
      value: '',
      textContent: '',
      parentNode: null,
      children,
      _className: '',
      get className() { return [...classes].join(' '); },
      set className(v) {
        classes.clear();
        String(v || '').split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
      },
      _innerHTML: '',
      get innerHTML() { return this._innerHTML; },
      set innerHTML(v) {
        this._innerHTML = String(v || '');
        if (this.id === 'modal-root') {
          for (const k of Object.keys(elCache)) {
            if (elCache[k]._modalChild) delete elCache[k];
          }
          const ids = [...this._innerHTML.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
          for (const cid of ids) {
            const c = makeEl(cid);
            c._modalChild = true;
            if (new RegExp(`id="${cid}"[^>]*\\bdisabled\\b`).test(this._innerHTML)) c.disabled = true;
            elCache[cid] = c;
          }
        }
      },
      classList: {
        add(...cs) { cs.forEach(c => classes.add(c)); },
        remove(...cs) { cs.forEach(c => classes.delete(c)); },
        toggle(c, f) { if (f === undefined) { classes.has(c) ? classes.delete(c) : classes.add(c); } else if (f) classes.add(c); else classes.delete(c); },
        contains(c) { return classes.has(c); }
      },
      setAttribute() {}, removeAttribute() {}, getAttribute() { return ''; },
      addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
      click() { (listeners.click || []).forEach(fn => fn({ target: obj })); },
      querySelector(sel) {
        if (sel && sel.startsWith('#')) {
          const tid = sel.slice(1);
          const m = new RegExp(`id="${tid}"`).test(this._innerHTML);
          if (m) return makeEl(tid);
        }
        return null;
      },
      querySelectorAll(sel) {
        if (sel === '.global-toast') {
          return bodyChildren.filter(c => c.classList.contains('global-toast'));
        }
        return [];
      },
      appendChild(child) {
        child.parentNode = obj;
        children.push(child);
        if (obj.id === 'body') bodyChildren.push(child);
        return child;
      },
      removeChild(child) {
        const i = children.indexOf(child);
        if (i !== -1) children.splice(i, 1);
        const bi = bodyChildren.indexOf(child);
        if (bi !== -1) bodyChildren.splice(bi, 1);
        child.parentNode = null;
        return child;
      },
      offsetWidth: 0, scrollLeft: 0, scrollTop: 0, scrollWidth: 0, clientWidth: 0, scrollHeight: 0, clientHeight: 0
    };
    return obj;
  }

  const bodyEl = makeEl('body', 'body');
  global.document = {
    hidden: false,
    getElementById: id => (elCache[id] || (elCache[id] = makeEl(id))),
    querySelectorAll: sel => bodyEl.querySelectorAll(sel),
    createElement: tag => makeEl('', tag),
    createElementNS: (ns, tag) => makeEl('', tag),
    addEventListener() {},
    body: bodyEl
  };
  global.window.addEventListener = () => {};
  global.window.dispatchEvent = () => {};
  global.window.matchMedia = () => ({ matches: false });
  global.location = { protocol: 'file:', href: 'https://starcat.example.com/', search: '' };
  global.navigator = { onLine: false };

  global.window.StarCatEngine = require(root + '/js/engine.js');
  require(root + '/js/puzzles.js');
  require(root + '/js/constellations.js');
  require(root + '/js/icons.js');
  require(root + '/js/bgm.js');
  require(root + '/js/ads.js');
  require(root + '/js/billing.js');
  require(root + '/js/referral.js');
  require(root + '/js/telemetry.js');
  require(root + '/js/remote-data.js');
  require(root + '/js/app.js');

  const SC = global.window.__starcat;
  const Ads = global.window.StarCatAds;
  const Billing = global.window.StarCatBilling;
  const st = SC.state();

  // [1] 버전 체크
  assert.strictEqual(SC.version, '0.6.2');
  assert.strictEqual(global.window.StarCatTelemetry.version, '0.6.2');
  assert.strictEqual(global.window.StarCatRemote.APP_VERSION, '0.6.2');

  // [2] 필수1: 목업 광고 debug 문구 검증
  assert.strictEqual(Ads.CONFIG.debug, false, 'CONFIG.debug default false');
  assert.strictEqual(Ads.detectDebug(), false, 'detectDebug default false');
  global.location.search = '?debug=1';
  assert.strictEqual(Ads.detectDebug(), true, 'detectDebug ?debug=1');
  global.location.search = '';
  global.localStorage.setItem('starcat.debug', '1');
  assert.strictEqual(Ads.detectDebug(), true, 'detectDebug localStorage');
  global.localStorage.removeItem('starcat.debug');
  assert.strictEqual(Ads.detectDebug(), false, 'detectDebug restored false');

  // Default (debug=false): no dev text in rendered overlay
  Ads.CONFIG.debug = false;
  Ads.MockAdsAdapter.showRewarded('dust2x', Ads.AD_IDS.rewarded);
  let adOverlay = bodyChildren[bodyChildren.length - 1];
  let adHtml = adOverlay.children[0].innerHTML;
  assert(adHtml.includes('<div class="ad-tag">광고</div>'), 'default tag is 광고');
  assert(!adHtml.includes('테스트 모드'), 'no 테스트 모드 when debug=false');
  assert(!adHtml.includes('AdMob'), 'no AdMob when debug=false');
  assert(!adHtml.includes('미연동'), 'no 미연동 when debug=false');
  assert(!adHtml.includes('어댑터'), 'no 어댑터 when debug=false');
  assert(!adHtml.includes('ca-app-pub'), 'no ca-app-pub when debug=false');
  bodyEl.removeChild(adOverlay);

  // Debug=true: dev text rendered
  Ads.CONFIG.debug = true;
  Ads.MockAdsAdapter.showRewarded('dust2x', Ads.AD_IDS.rewarded);
  adOverlay = bodyChildren[bodyChildren.length - 1];
  adHtml = adOverlay.children[0].innerHTML;
  assert(adHtml.includes('광고 · 테스트 모드'), 'debug tag shown');
  assert(adHtml.includes('실제 AdMob SDK 미연동'), 'debug AdMob note shown');
  assert(adHtml.includes('ca-app-pub-'), 'debug unit id shown');
  bodyEl.removeChild(adOverlay);
  Ads.CONFIG.debug = false;

  // [3] 필수3: josa 유틸 전수 테스트 + billing.js & app.js 적용
  const josa = SC.josa;
  assert.strictEqual(josa('아린', '은/는'), '은');
  assert.strictEqual(josa('루나', '은/는'), '는');
  assert.strictEqual(josa('아린의 방울', '이/가'), '이');
  assert.strictEqual(josa('달빛 돋보기', '이/가'), '가');
  assert.strictEqual(josa('별의 나침반', '이/가'), '이');
  assert.strictEqual(josa('별', '을/를'), '을');
  assert.strictEqual(josa('고양이', '을/를'), '를');
  assert.strictEqual(josa('아린', '와/과'), '과');
  assert.strictEqual(josa('루나', '와/과'), '와');
  assert.strictEqual(josa('StarCat', '은/는'), '는', 'non-Hangul treated as no batchim');
  assert.strictEqual(josa('123', '이/가'), '가', 'digits treated as no batchim');
  assert.strictEqual(josa('ABC', '와/과'), '와', 'English 와/과');
  assert.strictEqual(josa('', '을/를'), '를', 'empty string');

  const pNoAds = await Billing.purchase('no_ads');
  const pStarter = await Billing.purchase('starter_pack');
  const pPouch = await Billing.purchase('dust_pouch');
  assert(pNoAds.message.includes('「광고 제거」는 '), pNoAds.message);
  assert(pStarter.message.includes('「아린 스타터 팩」은 '), pStarter.message);
  assert(pPouch.message.includes('「별가루 주머니」는 '), pPouch.message);
  assert(!pNoAds.message.includes('은(는)') && !pStarter.message.includes('은(는)'));

  // [4] 필수2: 토스트 생명주기 clearToasts() 검증
  function assertToastsCleared(label) {
    const t = document.getElementById('toast');
    assert.strictEqual(t.classList.contains('show'), false, label + ': #toast show removed');
    assert.strictEqual(t.textContent, '', label + ': #toast text cleared');
    assert.strictEqual(document.querySelectorAll('.global-toast').length, 0, label + ': global-toast removed');
  }
  function seedToasts() {
    SC.flashToast('스테이지 3 힌트');
    SC.note('전역 토스트 1');
    SC.note('전역 토스트 2');
    assert.strictEqual(document.getElementById('toast').classList.contains('show'), true);
    assert.strictEqual(document.querySelectorAll('.global-toast').length, 2);
  }
  st.save.tutorialDone = true;
  seedToasts(); SC.openStage(0, { noHistory: true, tutorial: false }); assertToastsCleared('openStage');
  seedToasts(); SC.openDaily(); assertToastsCleared('openDaily');
  seedToasts(); SC.openShop(); assertToastsCleared('openModal/openShop');
  seedToasts(); SC.switchView('map'); assertToastsCleared('switchView');

  // [5] 필수4: save 하위 호환 마이그레이션
  const legacy = SC.normalizeSave({
    v: 1,
    cleared: {
      s01: { rating: 3, timeSec: 25, hints: 0 },
      s02: { rating: 2, timeSec: 40, hints: 1 }
    },
    starDust: 50,
    hearts: { count: 4, updatedAt: 1700000000000, resetDate: '2026-12-19' }
  });
  assert.strictEqual(legacy.cleared.s01.threeStarClaimed, true, 'legacy 3-star migrated to claimed=true');
  assert.strictEqual(legacy.cleared.s02.threeStarClaimed, false, 'legacy 2-star migrated to claimed=false');
  assert.deepStrictEqual(legacy.dustFarmDay, { date: '', earned: 0 }, 'legacy dustFarmDay default');
  assert.deepStrictEqual(legacy.adCaps, { date: '', dust2x: 0, heart: 0 }, 'legacy adCaps default');
  assert.deepStrictEqual(legacy.inventory, { magnifier: 1, shield: 1, compass: 1 }, 'legacy inventory migration');

  // [6] 필수4 + 축B: 경제 수치, 첫 3★ 보너스, 반복 일일 캡 30, 광고 2배 3회 캡, 광고 하트 5회 캡, 다음 별자리 예고
  let nextAdComplete = true;
  Ads.setAdapter({
    name: 'test',
    init: () => Promise.resolve({ ready: true }),
    showRewarded: (placement) => Promise.resolve({ completed: nextAdComplete, placement }),
    showInterstitial: () => { throw new Error('FORCED INTERSTITIAL FORBIDDEN'); }
  });

  function solveCurrentGame() {
    const g = SC.state().game;
    const p = g.puzzle;
    for (let i = 0; i < p.solution.length - 1; i++) g.marks[p.solution[i]] = 1;
    st.save.inventory.magnifier = 5;
    st.save.itemTipsSeen.magnifier = true;
    SC.useItem('magnifier');
  }

  // Reset save state cleanly
  st.save.cleared = {};
  st.save.twinkle = {};
  st.save.dailyCleared = {};
  st.save.starDust = 0;
  st.save.dustFarmDay = { date: '', earned: 0 };
  st.save.adCaps = { date: '', dust2x: 0, heart: 0 };

  // 6-1) Stage 1 first clear (3★) -> +17 (12+5), win-ad-2x shown, 축B next teaser shown (냥?)
  SC.openStage(0, { noHistory: true, tutorial: false });
  SC.flashToast('클리어 전 잔류 토스트');
  solveCurrentGame();
  assert.strictEqual(document.getElementById('toast').textContent, '', 'onWin cleared old flashToast');
  assert.strictEqual(st.save.starDust, 17, 'first clear 3★ = +17');
  assert.strictEqual(st.save.cleared.s01.threeStarClaimed, true);
  assert.strictEqual(st.save.dustFarmDay.earned, 0, 'first clear does not consume repeat cap');
  let modalHtml = document.getElementById('modal-root').innerHTML;
  assert(modalHtml.includes('id="win-ad-2x"'), 'first clear shows 2x ad button');
  assert(modalHtml.includes('id="win-next-preview"'), '축B next constellation teaser present');
  assert(modalHtml.includes('constellation-svg') && modalHtml.includes('「냥?」'), '축B silhouette + masked name 냥?');
  assert(!modalHtml.includes('「냥솔」'), '축B next cat full name masked');

  // Claim 2x ad #1 -> +17 (total 34), adCaps.dust2x = 1
  nextAdComplete = true;
  document.getElementById('win-ad-2x').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.starDust, 34, '2x ad #1 doubles +17 -> 34');
  assert.strictEqual(st.save.adCaps.dust2x, 1);

  // 6-2) Stage 1 re-clear (already 3★) -> +3 only (NO +5 bonus!), NO win-ad-2x button
  st.save.starDust = 0;
  SC.openStage(0, { noHistory: true, tutorial: false });
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 3, 're-clear already-3★ = +3 only');
  assert.strictEqual(st.save.dustFarmDay.earned, 3);
  assert(!document.getElementById('modal-root').innerHTML.includes('id="win-ad-2x"'), 're-clear hides 2x ad button');

  // 6-3) Stage 2 first clear with 2★ (1 hint) -> +12, threeStarClaimed=false; then re-clear with 3★ -> +3 + +5 = +8 (one-time!), then 3rd clear -> +3 only
  st.save.starDust = 0;
  SC.openStage(1, { noHistory: true });
  SC.state().game.hintUsed = 1;
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 12, 'first clear 2★ = +12');
  assert.strictEqual(st.save.cleared.s02.threeStarClaimed, false);
  // Claim 2x ad #2
  document.getElementById('win-ad-2x').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.starDust, 24, '2x ad #2');
  assert.strictEqual(st.save.adCaps.dust2x, 2);

  // Re-clear stage 2 with 3★ -> first time 3★! +3 repeat + 5 bonus = +8
  st.save.starDust = 0;
  SC.openStage(1, { noHistory: true });
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 8, 're-clear first-time 3★ = 3 + 5 = 8');
  assert.strictEqual(st.save.cleared.s02.threeStarClaimed, true);
  assert.strictEqual(st.save.dustFarmDay.earned, 6, 'repeat cap counts only repeat portion (+3 -> 6)');

  // Third clear of stage 2 with 3★ -> +3 only
  st.save.starDust = 0;
  SC.openStage(1, { noHistory: true });
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 3, 'subsequent 3★ re-clear = +3 only');
  assert.strictEqual(st.save.dustFarmDay.earned, 9);

  // 6-4) Daily first clear (+15, 2x shown, 축B omitted) + Daily retry (+2, 2x hidden)
  st.save.starDust = 0;
  SC.openDaily();
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 15, 'daily first = +15');
  assert(!document.getElementById('modal-root').innerHTML.includes('id="win-next-preview"'), '축B omitted on daily');
  assert(document.getElementById('modal-root').innerHTML.includes('id="win-ad-2x"'), 'daily first shows 2x ad');
  // Claim 2x ad #3 (reaches daily cap 3/3)
  document.getElementById('win-ad-2x').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.starDust, 30, '2x ad #3 on daily first');
  assert.strictEqual(st.save.adCaps.dust2x, 3, 'adCaps.dust2x reached 3');

  // 4th eligible first clear (stage 3) -> win-ad-2x disabled with cap reason
  st.save.starDust = 0;
  SC.openStage(2, { noHistory: true });
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 17, 'stage 3 first clear = +17');
  assert.strictEqual(document.getElementById('win-ad-2x').disabled, true, '2x ad disabled after 3/day cap');
  document.getElementById('win-ad-2x').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.starDust, 17, 'capped 2x ad grants 0');

  // Daily retry -> +2, no 2x ad
  st.save.starDust = 0;
  SC.openDaily();
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 2, 'daily retry = +2');
  assert.strictEqual(st.save.dustFarmDay.earned, 11, 'repeat cap combines stage re-clear(9) + daily retry(2) = 11');
  assert(!document.getElementById('modal-root').innerHTML.includes('id="win-ad-2x"'), 'daily retry hides 2x ad');

  // 6-5) Repeat daily cap 30: set earned to 28 -> re-clear (+3 capped to +2 -> 30) + toast; next re-clear -> +0 + toast + record updated
  st.save.dustFarmDay.earned = 28;
  st.save.starDust = 0;
  SC.openStage(0, { noHistory: true, tutorial: false });
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 2, 'partial cap grant 28+2=30');
  assert.strictEqual(st.save.dustFarmDay.earned, 30);
  let toasts = document.querySelectorAll('.global-toast');
  assert(toasts.some(t => t.textContent === '오늘 반복 보상은 다 받았어요'), 'cap reached toast shown');

  // Already at 30 -> next re-clear gives +0, updates record normally, shows toast
  st.save.cleared.s01.timeSec = 999;
  st.save.starDust = 100;
  SC.openStage(0, { noHistory: true, tutorial: false });
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 100, 'capped re-clear grants +0');
  assert(st.save.cleared.s01.timeSec < 999, 'clear record still updated normally at cap');
  toasts = document.querySelectorAll('.global-toast');
  assert(toasts.some(t => t.textContent === '오늘 반복 보상은 다 받았어요'), 'cap toast shown on +0 re-clear');

  // Brand-new stage 4 first clear is NOT blocked by repeat cap 30!
  st.save.starDust = 0;
  SC.openStage(3, { noHistory: true });
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 17, 'first clear still grants full +17 even when repeat cap is 30/30');

  // 6-6) 축B omitted when all 12 constellations unlocked
  for (let ci = 0; ci < 12; ci++) st.save.twinkle[ci] = 1;
  SC.openStage(0, { noHistory: true, tutorial: false });
  solveCurrentGame();
  assert(!document.getElementById('modal-root').innerHTML.includes('id="win-next-preview"'), '축B omitted when all 12 cats unlocked');

  // 6-7) Heart ad daily cap 5/day
  st.save.adCaps.heart = 0;
  for (let i = 1; i <= 5; i++) {
    st.save.hearts.count = 1;
    SC.openHeartRecovery('테스트');
    assert.strictEqual(document.getElementById('heart-ad').disabled, false, 'heart ad enabled #' + i);
    nextAdComplete = true;
    document.getElementById('heart-ad').click();
    await new Promise(r => setImmediate(r));
    assert.strictEqual(st.save.hearts.count, 3, 'heart ad +2 #' + i);
    assert.strictEqual(st.save.adCaps.heart, i, 'heart ad cap count=' + i);
  }
  st.save.hearts.count = 1;
  SC.openHeartRecovery('테스트');
  assert.strictEqual(document.getElementById('heart-ad').disabled, true, 'heart ad disabled at 5/5 cap');
  document.getElementById('heart-ad').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.hearts.count, 1, 'capped heart ad grants 0');

  // 6-8) Date rollover resets dustFarmDay & adCaps
  const nextFarm = SC.syncDustFarmDay('2099-01-01');
  const nextAd = SC.syncAdCaps('2099-01-01');
  assert.strictEqual(nextFarm.earned, 0, 'dustFarmDay resets on new day');
  assert.strictEqual(nextAd.dust2x, 0, 'adCaps.dust2x resets on new day');
  assert.strictEqual(nextAd.heart, 0, 'adCaps.heart resets on new day');

  console.log('RUNTIME_V062_OK economy=12/3/5/15/2/cap30 adCaps=3/5 josa=ok debug=off toasts=ok teaser=ok');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
'''
    r = subprocess.run([node, '-e', runtime_js, str(root)], capture_output=True, text=True)
    if r.stdout.strip():
        print(r.stdout.strip())
    if r.stderr.strip():
        print(r.stderr.strip())
    check('Node v0.6.2 런타임 검증 (경제·캡·josa·debug·clearToasts·축B 예고·마이그레이션)', r.returncode == 0)

    # ── 11) 엔진 24판 유일해 + 196 불변량 검증 ──
    engine_suite_js = r'''
const assert = require('assert');
const root = process.argv[1];
global.window = global;
require(root + '/js/puzzles.js');
const E = require(root + '/js/engine.js');
const P = global.window.STARCAT_PUZZLES;
let checks = 0;
assert.strictEqual(P.length, 24);
for (const p of P) {
  const n = p.size, s = p.stars;
  assert.strictEqual(p.regions.length, n * n); checks++;
  assert.strictEqual(p.solution.length, n * s); checks++;
  assert.strictEqual(E.validateSolution(p, p.solution).ok, true); checks++;
  assert.strictEqual(E.validateRegions(p).ok, true); checks++;
  assert.strictEqual(E.countSolutions(p, { limit: 2 }), 1); checks++;
  const marks = new Uint8Array(n * n);
  for (const c of p.solution) marks[c] = 1;
  const ev = E.evaluateBoard(p, marks);
  assert.strictEqual(ev.win, true); checks++;
  assert.strictEqual(ev.conflict.length, 0); checks++;
  const bad = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) { if (p.solution.indexOf(i) === -1) { bad[i] = 1; break; } }
  const wh = E.findHint(p, bad);
  assert(wh && wh.kind === 'wrong-star' && wh.action === 'mark-x'); checks++;
}
const s1 = E.dateToSeed('2026-12-21');
const s2 = E.dateToSeed('2026-12-21');
const s3 = E.dateToSeed('2026-12-22');
assert.strictEqual(s1, s2); checks++;
assert.notStrictEqual(s1, s3); checks++;
const d1 = E.generateDailyPuzzle('2026-12-21', { size: 6, stars: 1 });
const d2 = E.generateDailyPuzzle('2026-12-21', { size: 6, stars: 1 });
assert.deepStrictEqual(d1.regions, d2.regions); checks++;
assert.deepStrictEqual(d1.solution, d2.solution); checks++;
console.log('ENGINE_INVARIANTS_OK', checks);
'''
    r2 = subprocess.run([node, '-e', engine_suite_js, str(root)], capture_output=True, text=True)
    if r2.stdout.strip():
        print(r2.stdout.strip())
    if r2.stderr.strip():
        print(r2.stderr.strip())
    check('엔진 24판 유일해 및 불변량 검증 (196 assertions)', r2.returncode == 0)

print(f'\nSUMMARY: PASS={passes} FAIL={len(fails)} PRECACHE={tot:,}B ({tot / 1024:.1f}KB)')
if fails:
    print('FAILED:', fails)
sys.exit(1 if fails else 0)
