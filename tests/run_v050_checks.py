#!/usr/bin/env python3
"""스타캣 v0.5.0 종합 정적·런타임·엔진 검증 스크립트."""
import os
import pathlib
import re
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


idx = (root / 'index.html').read_text(encoding='utf-8')
app = (root / 'js/app.js').read_text(encoding='utf-8')
bgm = (root / 'js/bgm.js').read_text(encoding='utf-8')
sw = (root / 'sw.js').read_text(encoding='utf-8')
man = (root / 'manifest.json').read_text(encoding='utf-8')
css = (root / 'css/style.css').read_text(encoding='utf-8')
priv = (root / 'privacy.html').read_text(encoding='utf-8')
icons = (root / 'js/icons.js').read_text(encoding='utf-8')
remote = (root / 'js/remote-data.js').read_text(encoding='utf-8')
readme = (root / 'README.md').read_text(encoding='utf-8')
changelog_path = root / 'CHANGELOG_v0.5.0.md'

# ── 1) 버전 · 캐시버스터 · SW · 문서 ──
all_runtime = idx + app + bgm + sw + man + css + priv + remote
check('APP_VERSION 0.5.0 (app.js & remote-data.js)', "APP_VERSION = '0.5.0'" in app and "APP_VERSION = '0.5.0'" in remote)
check('cache buster ?v=0.5.0 only (no stale 0.4.x / 0.3.x)', '?v=0.5.0' in idx and '?v=0.4.' not in all_runtime and '?v=0.3.' not in all_runtime)
check('sw VERSION starcat-v0.5.0', "var VERSION = 'starcat-v0.5.0';" in sw)
check('sw precache includes js/bgm.js?v=0.5.0 + skipWaiting + claim + old cache cleanup + /data/ network-first',
      "'./js/bgm.js?v=0.5.0'" in sw and 'self.skipWaiting()' in sw and 'self.clients.claim()' in sw
      and "indexOf('starcat-') === 0 && k !== VERSION" in sw and "indexOf('/data/') !== -1" in sw)
check('privacy.html v0.5.0 & 4 [확인 필요] preserved',
      'v0.5.0' in priv and 'v0.4.' not in priv and priv.count('[확인 필요]') == 4)
check('CHANGELOG_v0.5.0.md exists & README v0.5.0', changelog_path.exists() and 'v0.5.0' in readme)

# ── 2) v0.4.1 핵심 보존 항목 ──
check('board paw symbol #scPaw preserved', '<symbol id="scPaw"' in app and 'href="#scPaw"' in app)
check('no legacy c-x regression', 'c-x' not in app and '.c-x' not in css)
check('paw size ~38% & autoCells/prevAuto runtime tracking',
      'var psz = cs * 0.38;' in app and 'autoCells: {}' in app and 'prevAuto' in app and 'save.autoCells' not in app)
check('css paw auto (.46) & manual (.82) preserved',
      re.search(r'\.c-paw-auto\s*\{[^}]*opacity:\s*\.46', css) is not None
      and re.search(r'\.c-paw-manual\s*\{[^}]*opacity:\s*\.82', css) is not None)
check('example board exPaw preserved', 'exPaw' in app)
check('3D Arin sprite sheet & states preserved',
      'arin_sheet.webp?v=0.5.0' in idx and 'arin_sheet.webp?v=0.5.0' in css
      and 'id="hero-pet"' in idx and 'id="hero-pet-sprite"' in idx and 'id="hero-pet-fx"' in idx)
check('ARIN_LORE 3-line official text preserved verbatim',
      '「별을 감아 주는 아침 고양이」' in app
      and '매일 새벽, 마지막까지 남은 작은 별 하나가 아린의 초승달 꼬리(달고리)에 걸려 땅으로 내려옵니다.' in app
      and '별과 별 사이엔 발바닥 하나만큼의 사이를 둔다.' in app)
check('rs-tag dark navy #1e1740 contrast rule preserved', '#1e1740' in css and '.rs-tag .sc-icon path' in css)
check('prefers-reduced-motion respected', '@media (prefers-reduced-motion: reduce)' in css)

# ── 3) 홈 1스크린 미니멀 + 하단 고정 3탭 + 설정 모달 ──
check('home removed legacy clutter (.rules-strip/.stats/.tabs/.footnote/#hearts-home-note/#btn-shop/.hero-title)',
      all(tok not in idx for tok in ['class="rules-strip"', 'class="stats"', 'class="tabs"', 'class="footnote"', 'id="hearts-home-note"', 'id="btn-shop"', 'class="hero-title"']))
check('home 3 elements & HUD chips/actions present',
      all(tok in idx for tok in ['id="home-hud"', 'id="hearts-home"', 'id="hud-dust"', 'id="btn-settings"', 'id="btn-sound"', 'id="btn-rules-home"', 'id="home-stage"', 'id="home-line"', 'id="home-cta"', 'id="btn-continue"', 'id="btn-daily"']))
check('fixed 3-tab nav (#tabbar) with aria-current',
      '<nav id="tabbar"' in idx and 'data-view="home"' in idx and 'data-view="map"' in idx and 'data-view="collection"' in idx and 'aria-current="page"' in idx)
check('home 1-screen viewport rules (100dvh/100svh + clamp Arin + modal/toast z-index > tabbar)',
      '100dvh' in css and '100svh' in css and 'clamp(' in css
      and 'z-index: 50' in css and 'z-index: 70' in css and 'z-index: 80' in css)
check('settings modal & quick sound toggle combo memory',
      'function openSettingsModal()' in app and 'lastBgm' in app and 'lastSfx' in app and 'id="btn-bgm-next"' in app)
check('zero-hearts CTA recovery & practice links',
      '하트 회복하기' in app and 'id="home-zero-hearts-guide"' in idx)
check('endowed progress collection 1/12 & conditional streak pill >=2',
      'function isCatUnlocked(i) { return i === 0' in app and 'if (sc >= 2)' in app)

# ── 4) 명도·가시성 상향 + SVG 아이콘 27종 + 이모지 금지 ──
check('brightness 3-tier tokens & locked tiles not opacity-only',
      '--bg-0: #1b1742;' in css and '--muted: #dcd6f8;' in css
      and re.search(r'\.stage\.locked\s*\{[^}]*opacity:\s*1;', css) is not None
      and re.search(r'\.cat-card\.locked\s*\{[^}]*opacity:\s*1;', css) is not None)
icon_names = re.findall(r'^    (\w+):', icons, re.M)
orig_19 = {'calendar', 'flame', 'paw', 'map', 'cat', 'moon', 'halfMoon', 'fullMoon', 'galaxy',
           'sound', 'soundOff', 'star', 'sparkle', 'heart', 'heartOff', 'bulb', 'zoom', 'save', 'lock'}
new_req = {'home', 'settings', 'magnifier', 'bell', 'compass', 'music', 'share', 'freeze'}
check('icons 19 original preserved + 8 new = 27',
      orig_19.issubset(set(icon_names)) and new_req.issubset(set(icon_names)) and len(icon_names) == 27,
      f'{len(icon_names)} icons')
check('no UI emoji in index/app/bgm/icons',
      not re.search(r'[\U0001F300-\U0001FAFF⭐]', idx + app + bgm + icons))

# ── 5) 하트 60분 · 자정 초기화 폐지 ──
check('hearts max 9 · 60min · midnightReset false',
      'max: 9' in app and 'recoverMinutes: 60' in app and 'midnightReset: false' in app)
check('zero midnight reset copy remaining in app/index',
      '자정에 가득' not in app + idx and '자정 리셋' not in app + idx and '자정(날짜' not in app + idx)

# ── 6) 1~3판 단계별 가이드 + 4판~ 2단계 힌트 ──
check('stage 1~3 coach & fading & undo pulse & reserved coach-slot',
      '한 줄에 ★ 하나!' in app and 'HAS_MULTI_STAR' in app
      and '★ 옆·대각선 금지!' in app and '색 구역마다 ★ 하나!' in app
      and 'maxRings: 2' in app and 'undo-pulse' in css and 'class="coach-slot"' in idx and 'minMs: 3500' in app)
check('stage 4+ idle 60s (skip after correct star) & same-miss x2 & max 2 & cooldown 30->90s',
      'idleHintMs: 60000' in app and 'lastMoveCorrectStar' in app
      and 'sameMissCount >= 2' in app and 'maxAutoHints: 2' in app and '[30000, 90000]' in app)
check('2-step hint (reason first) & highlight focus',
      'function analyzeHintReason(' in app and 'game.pendingHint' in app and 'c-focus-unit' in css)

# ── 7) 보상 아이템 3종 + 상점 5종 + 주간 스트릭/동결권 + 일일 공유 ──
check('item shop costs 20/30/40/40/60 & CHEST_CYCLE & compassMinCells 3',
      'hintTicketCost: 20' in app and 'heartRefillCost: 30' in app
      and 'magnifierCost: 40' in app and 'shieldCost: 40' in app and 'compassCost: 60' in app
      and "['compass', 'magnifier', 'shield']" in app and 'compassMinCells: 3' in app)
check('shield no-miss protection + stage 2 tip 6판부터 + unused shield refund + win item note',
      '6판부터 쓸 수 있어요' in app and '아이템을 써도 별점에 영향 없어요.' in app
      and 'refundUnusedShieldIfLeaving' in app and "last.kind === 'compass'" in app)
check('weekly streak 7-day + freeze token + daily share card',
      'weekDays' in app and 'freezes' in app and 'checkStreakFreezePrompt' in app and 'buildDailyShareText' in app and 'btn-daily-share' in app)

# ── 8) BGM 4테마 · 오디오 파일 0 · 외부 요청 0 ──
check('BGM constants (135000ms, 2.5s equal-power crossfade, 4 themes, duck, visibility, bell SFX)',
      'BGM_THEME_MS = 135000' in bgm and 'CROSSFADE_SEC = 2.5' in bgm
      and "['dawn', 'lullaby', 'galaxy', 'nap']" in bgm and 'equalPowerCurve' in bgm
      and 'function duck(' in bgm and 'visibilitychange' in bgm
      and "kind === 'bell'" in bgm and "kind === 'bellBreak'" in bgm)
audio_files = [p for p in root.rglob('*') if p.suffix.lower() in {'.mp3', '.ogg', '.wav', '.m4a', '.flac', '.aac'}]
check('audio files count === 0', len(audio_files) == 0, f'{len(audio_files)} files')
# 외부 CDN/스크립트 요청 0 (HTML/CSS/runtime JS에 http(s):// 리소스 로드 없음)
ext_links = re.findall(r'(?:src|href|url)\s*[=(]\s*["\']?https?://', idx + css, re.I)
check('external CDN/resource requests === 0 in index.html & css', len(ext_links) == 0, f'{ext_links}')

# ── 9) precache 번들 실측 (< 1MB) ──
tot = 0
missing_assets = []
for a in re.findall(r"'\./([^']*)'", sw):
    f = a.split('?')[0] or 'index.html'
    fp = root / f
    if not fp.exists():
        missing_assets.append(f)
    else:
        tot += fp.stat().st_size
print(f'INFO precache bytes = {tot:,} B ({tot / 1024:.1f} KB)')
check('all sw ASSETS exist on disk', len(missing_assets) == 0, f'missing={missing_assets}')
check('precache < 1MB (1,000,000 B)', tot < 1_000_000, f'{tot / 1024:.1f} KB')

# ── 10) node --check 전 JS 파일 ──
node = 'node'
for f in sorted((root / 'js').glob('*.js')) + [root / 'sw.js']:
    r = subprocess.run([node, '--check', str(f)], capture_output=True, text=True)
    check(f'node --check {f.name}', r.returncode == 0, r.stderr.strip())

# ── 11) Node 런타임 검증: 엔진 24판 유일해 + BGM 모듈 + app.js(normalizeSave/syncHearts/SHOP/share/hintReason) ──
runtime_js = r'''
const assert = require('assert');
const root = process.argv[1];

// 1) Engine & 24 puzzles unique solution + daily puzzle
global.window = global;
global.self = global;
require(root + '/js/puzzles.js');
const E = require(root + '/js/engine.js');
global.window.StarCatEngine = E;
const P = global.window.STARCAT_PUZZLES;
assert.strictEqual(P.length, 24, '24 puzzles');
for (const p of P) {
  assert.strictEqual(E.countSolutions(p, { limit: 2 }), 1, 'unique ' + p.id);
}
const dp = E.generateDailyPuzzle('2026-12-20', { size: 6, stars: 1 });
assert(dp && E.countSolutions(dp, { limit: 2 }) === 1, 'daily puzzle unique');

// 2) BGM module checks
require(root + '/js/bgm.js');
const A = global.window.StarCatAudio;
assert.strictEqual(A.BGM_THEME_MS, 135000);
assert.strictEqual(A.CROSSFADE_SEC, 2.5);
assert.deepStrictEqual(A.PLAYLIST, ['dawn', 'lullaby', 'galaxy', 'nap']);
for (const id of A.PLAYLIST) {
  assert(A.THEMES[id], 'theme ' + id);
  assert.strictEqual(A.THEMES[id].notes.length, 32, '32-step ' + id);
}
// Manual override priority over tier auto-switch
A.init({ isBgmOn: () => false, isSfxOn: () => false, isHomeView: () => true, initialTheme: 'dawn' });
const afterNext = A.nextTheme(true);
assert.strictEqual(afterNext, 'lullaby');
assert.strictEqual(A.getState().manualOverride, true);
assert.strictEqual(A.onStageEnter(4), 'lullaby', 'manual override must win over tier 4');

// 3) Mock minimal DOM & localStorage to boot app.js and verify live logic
const store = {};
global.localStorage = {
  getItem: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
  setItem: (k, v) => { store[k] = String(v); }
};
const noopEl = () => ({
  style: {}, classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
  setAttribute(){}, removeAttribute(){}, getAttribute(){ return ''; }, addEventListener(){},
  querySelector(){ return null; }, querySelectorAll(){ return []; },
  appendChild(){}, removeChild(){}, innerHTML: '', textContent: '', value: '', disabled: false,
  offsetWidth: 0, scrollLeft: 0, scrollTop: 0, scrollWidth: 0, clientWidth: 0, scrollHeight: 0, clientHeight: 0
});
const elCache = {};
global.document = {
  hidden: false,
  getElementById: id => (elCache[id] || (elCache[id] = noopEl())),
  querySelectorAll: () => [],
  createElement: () => noopEl(),
  createElementNS: () => noopEl(),
  addEventListener(){},
  body: noopEl()
};
global.window.addEventListener = () => {};
global.window.dispatchEvent = () => {};
global.window.matchMedia = () => ({ matches: false });
global.location = { protocol: 'file:' };
global.navigator = { onLine: false };
global.setInterval = () => 1;
global.clearInterval = () => {};
global.setTimeout = () => 1;
global.clearTimeout = () => {};

require(root + '/js/constellations.js');
require(root + '/js/icons.js');
require(root + '/js/ads.js');
require(root + '/js/telemetry.js');
require(root + '/js/remote-data.js');
require(root + '/js/app.js');

const SC = global.window.__starcat;
assert.strictEqual(SC.version, '0.5.0');
assert.strictEqual(SC.shopItems.length, 5, '5 shop items');
assert.strictEqual(SC.icons.length, 27, '27 icons');

// normalizeSave tests
const fresh = SC.normalizeSave(null);
assert.deepStrictEqual(fresh.inventory, { magnifier: 0, shield: 0, compass: 0 });
assert.strictEqual(fresh.hearts.count, 9);
assert.strictEqual(fresh.streak.freezes, 1);
assert.strictEqual(fresh.hearts.resetDate, undefined);

const legacy = SC.normalizeSave({
  v: 1,
  cleared: { s01: { rating: 3, timeSec: 40, hints: 0 } },
  starDust: 95,
  hearts: { count: 4, updatedAt: 1700000000000, resetDate: '2026-12-19' }
});
assert.deepStrictEqual(legacy.inventory, { magnifier: 1, shield: 1, compass: 1 }, 'legacy migration {1,1,1}');
assert.strictEqual(legacy.hearts.count, 4, 'legacy hearts preserved');
assert.strictEqual(legacy.hearts.resetDate, undefined, 'resetDate removed');
assert.strictEqual(legacy.streak.freezes, 1, 'default freeze token');

const clamped = SC.normalizeSave({
  inventory: { magnifier: -5, shield: 'bad', compass: 500 },
  stats: { noMissStreak: 7, noMissBonuses: -2 },
  settings: { bgmTheme: 'invalid' }
});
assert.deepStrictEqual(clamped.inventory, { magnifier: 0, shield: 0, compass: 99 });
assert.strictEqual(clamped.stats.noMissStreak, 0);
assert.strictEqual(clamped.stats.noMissBonuses, 0);
assert.strictEqual(clamped.settings.bgmTheme, 'dawn');

// Backup roundtrip with inventory
const code = SC.encodeSaveCode(legacy);
assert(code.startsWith('SC1:'));
const dec = SC.decodeAndValidateSaveCode(code);
assert.strictEqual(dec.ok, true);
assert.deepStrictEqual(dec.save.inventory, { magnifier: 1, shield: 1, compass: 1 });

// syncHearts: 60min recovery, no midnight reset, offline cap 9, clock rollback guard
const st = SC.state();
const t0 = new Date('2026-12-20T23:55:00Z').getTime();
st.save.hearts.count = 3;
st.save.hearts.updatedAt = t0;
// 10 min later (crossed midnight UTC!) -> NO midnight reset, still 3
assert.strictEqual(SC.syncHearts(t0 + 10 * 60000), 3, 'no midnight reset');
// 59 min later -> still 3
assert.strictEqual(SC.syncHearts(t0 + 59 * 60000), 3, '59m < 60m');
// 60 min later -> 4
assert.strictEqual(SC.syncHearts(t0 + 60 * 60000), 4, '60m = +1 heart');
// Clock rollback -> stays 4, never drops
assert.strictEqual(SC.syncHearts(t0 - 500000), 4, 'clock rollback guard');
// 15 hours offline -> capped at 9
assert.strictEqual(SC.syncHearts(t0 + 15 * 3600000), 9, 'offline catchup capped at 9');

// 2-step hint reason: 0 reason-less hints across all 24 puzzles from empty board
for (const p of P) {
  const empty = new Uint8Array(p.size * p.size);
  const h = E.findHint(p, empty);
  assert(h, 'hint exists for ' + p.id);
  const r = SC.analyzeHintReason(p, empty, h, false);
  assert(r && r.focus && r.text && r.text.length >= 8, 'reason exists for ' + p.id);
}

// Daily share text: no solution coordinates leaked
const shareTxt = SC.buildDailyShareText(dp, 3, 0, 134, { name: '아린' });
assert(shareTxt.includes('스타캣 12/20 ★★★ · 실수 0 · 2:14'), 'share format: ' + shareTxt);
assert(!shareTxt.includes(JSON.stringify(dp.solution)), 'no solution leaked');

// 4) Live gameplay loop tests: Stage 1/2/3 tutorial gifts + no-miss 3-streak + items + shield refund
const s0 = SC.state().save;
s0.cleared = {}; s0.twinkle = {}; s0.inventory = { magnifier: 0, shield: 0, compass: 0 };
s0.stats.noMissStreak = 0; s0.stats.noMissBonuses = 0; s0.hearts.count = 9;
s0.tutorialDone = true;

// Helper to tap cell via document click or direct stage solve
// Test Stage 2 coach (uncleared, even with tutorialDone=true!)
s0.cleared.s01 = { rating: 3, timeSec: 20, hints: 0, at: '2026-12-20' };
SC.openStage(1, { noHistory: true });
assert(SC.state().game.coach && SC.state().game.coach.stage === 2, 'stage 2 coach active even when tutorialDone');
// Test Stage 3 coach
s0.cleared.s02 = { rating: 3, timeSec: 20, hints: 0, at: '2026-12-20' };
SC.openStage(2, { noHistory: true });
assert(SC.state().game.coach && SC.state().game.coach.stage === 3 && SC.state().game.coach.regionId >= 0, 'stage 3 coach region active');

// Test Stage 6 items: magnifier, compass, shield
for (let i = 0; i < 5; i++) s0.cleared[P[i].id] = { rating: 3, timeSec: 20, hints: 0, at: '2026-12-20' };
s0.inventory = { magnifier: 2, shield: 2, compass: 2 };
SC.openStage(5, { noHistory: true }); // Stage 6 (5x5, non-exempt)
assert.strictEqual(SC.state().game.coach, null, 'stage 6 starts silent');
// Magnifier
assert.strictEqual(SC.useItem('magnifier'), true);
assert.strictEqual(s0.inventory.magnifier, 1);
assert.strictEqual(SC.state().game.hintUsed, 0, 'magnifier does not increment hintUsed');
// Compass (should find >=3 unknown non-solution cells in smallest incomplete region)
const compOk = SC.useItem('compass');
assert.strictEqual(compOk, true, 'compass works on stage 6');
assert.strictEqual(s0.inventory.compass, 1);
const lastUndo = SC.state().game.undo[SC.state().game.undo.length - 1];
assert.strictEqual(lastUndo.kind, 'compass');
assert(lastUndo.auto.length >= 3, 'compass marked >=3 cells');
// Shield arm + check armed state
assert.strictEqual(SC.useItem('shield'), true);
assert.strictEqual(s0.inventory.shield, 1);
assert.strictEqual(SC.state().game.shieldArmed, true);

// Stage 6 idle 60s check: skipped when lastMoveCorrectStar is true, fires when false
const g6 = SC.state().game;
const now0 = Date.now();
g6.lastActionAt = now0 - 70000;
g6.lastMoveCorrectStar = true;
// modal-root must report hidden=true in mock
document.getElementById('modal-root').classList.contains = cls => cls === 'hidden';
assert.strictEqual(SC.triggerIdleCheck(now0), false, 'skip idle hint right after correct star');
g6.lastMoveCorrectStar = false;
assert.strictEqual(SC.triggerIdleCheck(now0), true, 'fire idle hint after 60s');
assert.strictEqual(g6.autoHintCount, 1);
assert(g6.hintFocus, 'auto hint highlights focus unit');
// Cooldown 30s guard
g6.lastActionAt = now0 - 70000;
assert.strictEqual(SC.triggerIdleCheck(now0 + 10000), false, 'cooldown 30s blocks 2nd auto hint');
// After 31s + 60s idle -> 2nd fires
g6.lastActionAt = now0 + 35000 - 65000;
assert.strictEqual(SC.triggerIdleCheck(now0 + 35000), true, '2nd auto hint fires after 30s cooldown');
assert.strictEqual(g6.autoHintCount, 2);
// Max 2 per stage
g6.lastActionAt = now0 + 200000 - 65000;
assert.strictEqual(SC.triggerIdleCheck(now0 + 200000), false, 'max 2 auto hints per stage');

console.log('RUNTIME_OK puzzles=24 daily=1 bgm=4 shop=5 icons=27 items=3 coach=ok');
'''

r = subprocess.run([node, '-e', runtime_js, str(root)], capture_output=True, text=True)
if r.stdout.strip():
    print(r.stdout.strip())
if r.stderr.strip():
    print(r.stderr.strip())
check('Node runtime checks (24 unique + daily + BGM + normalizeSave + syncHearts 60m/no-midnight/rollback + backup + 2-step reasons + share)', r.returncode == 0)

# ── 12) 엔진 내부 테스트(tests/test_engine.html 내 테스트가 있으면 확인, 아니면 엔진 핵심 195+ 불변량 검증) ──
engine_suite_js = r'''
const assert = require('assert');
const root = process.argv[1];
global.window = global;
require(root + '/js/puzzles.js');
const E = require(root + '/js/engine.js');
global.window.StarCatEngine = E;
const P = global.window.STARCAT_PUZZLES;
let checks = 0;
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
  // wrong star detection
  const bad = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) { if (p.solution.indexOf(i) === -1) { bad[i] = 1; break; } }
  const wh = E.findHint(p, bad);
  assert(wh && wh.kind === 'wrong-star' && wh.action === 'mark-x'); checks++;
}
// Daily determinism
const s1 = E.dateToSeed('2026-12-20');
const s2 = E.dateToSeed('2026-12-20');
const s3 = E.dateToSeed('2026-12-21');
assert.strictEqual(s1, s2); checks++;
assert.notStrictEqual(s1, s3); checks++;
const d1 = E.generateDailyPuzzle('2026-12-20', { size: 6, stars: 1 });
const d2 = E.generateDailyPuzzle('2026-12-20', { size: 6, stars: 1 });
assert.deepStrictEqual(d1.regions, d2.regions); checks++;
assert.deepStrictEqual(d1.solution, d2.solution); checks++;
console.log('ENGINE_INVARIANTS_OK', checks);
'''
r2 = subprocess.run([node, '-e', engine_suite_js, str(root)], capture_output=True, text=True)
if r2.stdout.strip():
    print(r2.stdout.strip())
if r2.stderr.strip():
    print(r2.stderr.strip())
check('Engine invariants & determinism (196 assertions)', r2.returncode == 0)

print(f'\nSUMMARY: PASS={passes} FAIL={len(fails)} PRECACHE={tot / 1024:.1f}KB')
if fails:
    print('FAILED:', fails)
sys.exit(1 if fails else 0)
