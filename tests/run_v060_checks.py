#!/usr/bin/env python3
"""스타캣 v0.6.0 RC 종합 정적·런타임·엔진 검증 스크립트."""
import json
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
ads = (root / 'js/ads.js').read_text(encoding='utf-8')
billing = (root / 'js/billing.js').read_text(encoding='utf-8')
referral = (root / 'js/referral.js').read_text(encoding='utf-8')
bgm = (root / 'js/bgm.js').read_text(encoding='utf-8')
sw = (root / 'sw.js').read_text(encoding='utf-8')
man = (root / 'manifest.json').read_text(encoding='utf-8')
data_man_raw = (root / 'data/manifest.json').read_text(encoding='utf-8')
css = (root / 'css/style.css').read_text(encoding='utf-8')
priv = (root / 'privacy.html').read_text(encoding='utf-8')
icons = (root / 'js/icons.js').read_text(encoding='utf-8')
remote = (root / 'js/remote-data.js').read_text(encoding='utf-8')
telemetry = (root / 'js/telemetry.js').read_text(encoding='utf-8')
readme = (root / 'README.md').read_text(encoding='utf-8')
changelog_path = root / 'CHANGELOG_v0.6.0.md'
assetlinks_path = root / '.well-known/assetlinks.json'
store_release_path = root / 'STORE_RELEASE.md'
store_listing_path = root / 'STORE_LISTING_KO.md'

# ── 1) 버전 일괄 · 캐시버스터 · SW · 스크립트 로드 순서 · 문서 ──
all_runtime = idx + app + ads + billing + referral + bgm + sw + man + css + priv + remote + telemetry
check('APP_VERSION 0.6.0 (app.js, remote-data.js, telemetry.js)',
      "APP_VERSION = '0.6.0'" in app and "APP_VERSION = '0.6.0'" in remote and "var VERSION = '0.6.0';" in telemetry)
check('cache buster ?v=0.6.0 only (no stale 0.5.x / 0.4.x / 0.3.x)',
      '?v=0.6.0' in idx and '?v=0.5.' not in all_runtime and '?v=0.4.' not in all_runtime and '?v=0.3.' not in all_runtime)
check('sw VERSION starcat-v0.6.0', "var VERSION = 'starcat-v0.6.0';" in sw)
check('sw precache includes billing.js, referral.js, bgm.js + skipWaiting + claim + old cache cleanup + /data/ network-first',
      "'./js/billing.js?v=0.6.0'" in sw and "'./js/referral.js?v=0.6.0'" in sw and "'./js/bgm.js?v=0.6.0'" in sw
      and 'self.skipWaiting()' in sw and 'self.clients.claim()' in sw
      and "indexOf('starcat-') === 0 && k !== VERSION" in sw and "indexOf('/data/') !== -1" in sw)

pos_billing = idx.find('./js/billing.js?v=0.6.0')
pos_referral = idx.find('./js/referral.js?v=0.6.0')
pos_app = idx.find('./js/app.js?v=0.6.0')
check('index.html loads billing.js & referral.js before app.js',
      pos_billing > 0 and pos_referral > 0 and pos_app > pos_billing and pos_app > pos_referral)

data_man = json.loads(data_man_raw)
check('data/manifest.json appVersion 0.6.0 & updated version/updatedAt',
      data_man.get('appVersion') == '0.6.0' and data_man.get('version', '') > '2026.12.20.2' and bool(data_man.get('updatedAt')),
      f"version={data_man.get('version')} appVersion={data_man.get('appVersion')}")
check('privacy.html v0.6.0 & 4 [확인 필요] preserved',
      'v0.6.0' in priv and 'v0.5.' not in priv and priv.count('[확인 필요]') == 4)
check('CHANGELOG_v0.6.0.md exists & README v0.6.0', changelog_path.exists() and 'v0.6.0' in readme)

# ── 2) 기존 v0.5.0 핵심 보존 항목 ──
check('board paw symbol #scPaw preserved & no legacy c-x',
      '<symbol id="scPaw"' in app and 'href="#scPaw"' in app and 'c-x' not in app and '.c-x' not in css)
check('css paw auto (.46) & manual (.82) preserved',
      re.search(r'\.c-paw-auto\s*\{[^}]*opacity:\s*\.46', css) is not None
      and re.search(r'\.c-paw-manual\s*\{[^}]*opacity:\s*\.82', css) is not None)
check('3D Arin sprite sheet & states preserved',
      'arin_sheet.webp?v=0.6.0' in idx and 'arin_sheet.webp?v=0.6.0' in css
      and 'id="hero-pet"' in idx and 'id="hero-pet-sprite"' in idx and 'id="hero-pet-fx"' in idx)
check('ARIN_LORE 3-line official text preserved verbatim',
      '「별을 감아 주는 아침 고양이」' in app
      and '매일 새벽, 마지막까지 남은 작은 별 하나가 아린의 초승달 꼬리(달고리)에 걸려 땅으로 내려옵니다.' in app
      and '별과 별 사이엔 발바닥 하나만큼의 사이를 둔다.' in app)
check('home 1-screen + fixed 3-tab (#tabbar) + settings modal preserved',
      '<nav id="tabbar"' in idx and 'data-view="home"' in idx and 'data-view="map"' in idx and 'data-view="collection"' in idx
      and '100dvh' in css and '100svh' in css and 'function openSettingsModal()' in app)
check('hearts max 9 · 60min · midnightReset false · no midnight copy',
      'max: 9' in app and 'recoverMinutes: 60' in app and 'midnightReset: false' in app
      and '자정에 가득' not in app + idx and '자정 리셋' not in app + idx)
check('prefers-reduced-motion & :focus-visible respected',
      '@media (prefers-reduced-motion: reduce)' in css and ':focus-visible' in css)

icon_names = re.findall(r'^    (\w+):', icons, re.M)
req_icons = {'calendar', 'flame', 'paw', 'map', 'cat', 'moon', 'halfMoon', 'fullMoon', 'galaxy',
             'sound', 'soundOff', 'star', 'sparkle', 'heart', 'heartOff', 'bulb', 'zoom', 'save', 'lock',
             'home', 'settings', 'magnifier', 'bell', 'compass', 'music', 'share', 'freeze',
             'play', 'store', 'gift', 'invite'}
check('icons 27 preserved + 4 new (play/store/gift/invite) = 31',
      req_icons.issubset(set(icon_names)) and len(icon_names) == 31, f'{len(icon_names)} icons')
check('no UI emoji in runtime HTML/JS',
      not re.search(r'[\U0001F300-\U0001FAFF⭐]', idx + app + ads + billing + referral + bgm + icons))

# ── 3) v0.6.0 핵심 5항목 정적 검증 ──
# 3-1 별가루 경제 밸런스
check('[1] BALANCE.dustReward (12 / +5 / 15 / 5) & shop prices (20/30/40/40/60) preserved',
      'dustReward: { clear: 12, threeStarBonus: 5, dailyFirst: 15, dailyRetry: 5 }' in app
      and 'hintTicketCost: 20' in app and 'heartRefillCost: 30' in app
      and 'magnifierCost: 40' in app and 'shieldCost: 40' in app and 'compassCost: 60' in app
      and '★★★ 보너스 +' in app)

# 3-2 선택형 보상형 광고 정식 연결
check('[2] heart-ad & win-ad-2x buttons wired, 0 forced interstitials in app.js',
      'id="heart-ad"' in app and 'id="win-ad-2x"' in app
      and "Ads.showRewarded('heart')" in app and "Ads.showRewarded('dust2x')" in app
      and 'Ads.noteClear()' in app and 'showInterstitial(' not in app)
check('[2] js/ads.js AD_IDS 1-line swap comments + MockAdsAdapter + activeAdapter swap point',
      'ADMOB UNIT ID SWAP POINT' in ads and 'ADAPTER SWAP POINT' in ads
      and 'ca-app-pub-3940256099942544/5224354917' in ads and 'var activeAdapter = MockAdsAdapter;' in ads)

# 3-3 인앱 결제 UI + 어댑터
check('[3] js/billing.js 3 products, no fake prices, StubBillingAdapter swap point',
      'BILLING ADAPTER SWAP POINT' in billing and 'var activeAdapter = StubBillingAdapter;' in billing
      and "'no_ads'" in billing and "'starter_pack'" in billing and "'dust_pouch'" in billing
      and '출시 준비 중' in billing and not re.search(r'[₩$]|\d{1,3},\d{3}원', billing))
check('[3] openShopModal store section + purchases migration + unreachable noAds path documented',
      '스토어 상품' in app and 'purchases: { noAds: false, starterPack: false }' in app
      and 'function isNoAdsOwned()' in app and 'function applyVerifiedPurchase(' in app)

# 3-4 친구 초대 UI + 어댑터
check('[4] js/referral.js verifyEndpoint 1-line swap + STAR-XXXXXX + no client reward',
      'REFERRAL ENDPOINT SWAP POINT' in referral and "verifyEndpoint: ''" in referral
      and 'STAR-' in referral and '스토어 출시 후 자동 활성화' in referral)
check('[4] referral entry points (settings & shop), ?ref= prefill, modal notice',
      'id="btn-referral-settings"' in app and 'id="btn-shop-referral"' in app
      and 'function openReferralModal()' in app and 'Referral.readRefFromSearch()' in app
      and '스토어 출시 후 자동 활성화' in app)

# 3-5 스토어 출시 준비 문서 패키지 3종
assetlinks_ok = False
if assetlinks_path.exists():
    try:
        al = json.loads(assetlinks_path.read_text(encoding='utf-8'))
        assetlinks_ok = (isinstance(al, list) and len(al) >= 1
                         and 'delegate_permission/common.handle_all_urls' in al[0].get('relation', [])
                         and al[0].get('target', {}).get('namespace') == 'android_app'
                         and 'REPLACE' in al[0].get('target', {}).get('package_name', '')
                         and len(al[0].get('target', {}).get('sha256_cert_fingerprints', [])) >= 1)
    except Exception:
        assetlinks_ok = False
check('[5] .well-known/assetlinks.json valid TWA template with placeholders', assetlinks_ok)

sr_txt = store_release_path.read_text(encoding='utf-8') if store_release_path.exists() else ''
check('[5] STORE_RELEASE.md covers Bubblewrap, AdMob/Billing/Referral swap lines, assetlinks, version bump',
      all(tok in sr_txt for tok in ['bubblewrap', 'js/ads.js', 'js/billing.js', 'js/referral.js', 'assetlinks.json', 'privacy.html']))

sl_txt = store_listing_path.read_text(encoding='utf-8') if store_listing_path.exists() else ''
short_m = re.search(r'## 짧은 설명[^\n]*\n+([^\n]+)', sl_txt)
short_desc = short_m.group(1).strip() if short_m else ''
check('[5] STORE_LISTING_KO.md short description <= 80 chars & honest post-launch notice',
      0 < len(short_desc) <= 80 and '출시 후' in sl_txt and '강제 전면 광고' in sl_txt and '키워드' in sl_txt,
      f'short={len(short_desc)}자')

# ── 4) 오디오 파일 0 · 외부 요청 0 · precache 번들 ≤ 1MB ──
audio_files = [p for p in root.rglob('*') if p.suffix.lower() in {'.mp3', '.ogg', '.wav', '.m4a', '.flac', '.aac'}]
check('audio files count === 0', len(audio_files) == 0, f'{len(audio_files)} files')
ext_links = re.findall(r'(?:src|href|url)\s*[=(]\s*["\']?https?://', idx + css, re.I)
check('external CDN/resource requests === 0 in index.html & css', len(ext_links) == 0, f'{ext_links}')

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
check('precache <= 1MB (1,000,000 B)', tot <= 1_000_000, f'{tot / 1024:.1f} KB')

# ── 5) node --check 전 JS 파일 ──
node = 'node'
for f in sorted((root / 'js').glob('*.js')) + [root / 'sw.js']:
    r = subprocess.run([node, '--check', str(f)], capture_output=True, text=True)
    check(f'node --check {f.name}', r.returncode == 0, r.stderr.strip())

# ── 6) Node 종합 런타임 검증 (v0.6.0 5항목 + 하위호환 + 하트/광고/결제/초대/경제) ──
runtime_js = r'''
const assert = require('assert');
const root = process.argv[1];

(async () => {
  global.window = global;
  global.self = global;
  require(root + '/js/puzzles.js');
  const E = require(root + '/js/engine.js');
  global.window.StarCatEngine = E;
  const P = global.window.STARCAT_PUZZLES;
  assert.strictEqual(P.length, 24, '24 puzzles');
  for (const p of P) assert.strictEqual(E.countSolutions(p, { limit: 2 }), 1, 'unique ' + p.id);
  const dp = E.generateDailyPuzzle('2026-12-20', { size: 6, stars: 1 });
  assert(dp && E.countSolutions(dp, { limit: 2 }) === 1, 'daily unique');

  // Minimal interactive DOM mock to exercise real click handlers on modals
  const store = {};
  global.localStorage = {
    getItem: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
    setItem: (k, v) => { store[k] = String(v); }
  };
  const elCache = {};
  function makeEl(id) {
    const listeners = {};
    const classes = new Set();
    if (id === 'modal-root') classes.add('hidden');
    const obj = {
      id: id || '',
      style: {},
      disabled: false,
      value: '',
      textContent: '',
      _innerHTML: '',
      get innerHTML() { return this._innerHTML; },
      set innerHTML(v) {
        this._innerHTML = String(v || '');
        if (this.id === 'modal-root') {
          // Reset dynamic modal child elements freshly when modal opens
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
      querySelector() { return null; },
      querySelectorAll() { return []; },
      appendChild() {}, removeChild() {},
      offsetWidth: 0, scrollLeft: 0, scrollTop: 0, scrollWidth: 0, clientWidth: 0, scrollHeight: 0, clientHeight: 0
    };
    return obj;
  }
  global.document = {
    hidden: false,
    getElementById: id => (elCache[id] || (elCache[id] = makeEl(id))),
    querySelectorAll: () => [],
    createElement: () => makeEl(''),
    createElementNS: () => makeEl(''),
    addEventListener() {},
    body: makeEl('body')
  };
  global.window.addEventListener = () => {};
  global.window.dispatchEvent = () => {};
  global.window.matchMedia = () => ({ matches: false });
  global.location = { protocol: 'file:', href: 'https://starcat.example.com/', search: '?ref=STAR-AB23CD' };
  global.navigator = { onLine: false };
  global.setInterval = () => 1;
  global.clearInterval = () => {};
  global.setTimeout = () => 1;
  global.clearTimeout = () => {};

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
  assert.strictEqual(SC.version, '0.6.0');
  assert.strictEqual(SC.icons.length, 31, '31 SVG icons');
  assert.strictEqual(global.window.StarCatTelemetry.version, '0.6.0');
  assert.strictEqual(global.window.StarCatRemote.APP_VERSION, '0.6.0');

  // 1) Save backward compatibility & new fields migration (purchases + referral)
  const legacy = SC.normalizeSave({
    v: 1,
    cleared: { s01: { rating: 3, timeSec: 40, hints: 0 } },
    starDust: 50,
    hearts: { count: 4, updatedAt: 1700000000000, resetDate: '2026-12-19' }
  });
  assert.deepStrictEqual(legacy.inventory, { magnifier: 1, shield: 1, compass: 1 });
  assert.deepStrictEqual(legacy.purchases, { noAds: false, starterPack: false });
  assert.deepStrictEqual(legacy.referral, { code: '', enteredCode: '' });
  assert.strictEqual(legacy.hearts.count, 4);
  assert.strictEqual(legacy.hearts.resetDate, undefined);

  // Backup roundtrip preserves purchases & referral
  const withRef = SC.normalizeSave({ starDust: 88, referral: { code: 'STAR-XY78ZW', enteredCode: 'STAR-AB23CD' } });
  const dec = SC.decodeAndValidateSaveCode(SC.encodeSaveCode(withRef));
  assert.strictEqual(dec.ok, true);
  assert.strictEqual(dec.save.referral.code, 'STAR-XY78ZW');
  assert.strictEqual(dec.save.referral.enteredCode, 'STAR-AB23CD');
  assert.strictEqual(dec.save.purchases.noAds, false);

  // 2) [Item 3] Billing stub MUST NEVER grant rewards or return ok:true
  const B = global.window.StarCatBilling;
  assert.strictEqual(B.isLive(), false);
  const prods = await B.listProducts();
  assert.strictEqual(prods.length, 3);
  const st = SC.state();
  const dustBefore = st.save.starDust;
  const invBefore = JSON.stringify(st.save.inventory);
  for (const pid of ['no_ads', 'starter_pack', 'dust_pouch']) {
    const res = await B.purchase(pid);
    assert.strictEqual(res.ok, false, pid + ' must not succeed on stub');
    assert.strictEqual(res.verified, false, pid + ' must not be verified on stub');
  }
  assert.strictEqual(SC.applyVerifiedPurchase('no_ads'), false, 'applyVerifiedPurchase blocked when not live');
  assert.strictEqual(SC.applyVerifiedPurchase('starter_pack'), false);
  assert.strictEqual(SC.applyVerifiedPurchase('dust_pouch'), false);
  assert.strictEqual(st.save.purchases.noAds, false);
  assert.strictEqual(st.save.purchases.starterPack, false);
  assert.strictEqual(st.save.starDust, dustBefore);
  assert.strictEqual(JSON.stringify(st.save.inventory), invBefore);

  // 3) [Item 4] Referral adapter + ?ref= prefill + zero client reward grant
  const R = global.window.StarCatReferral;
  assert.strictEqual(R.isConfigured(), false);
  assert.match(st.save.referral.code, /^STAR-[A-Z0-9]{6}$/, 'generated device code');
  assert.strictEqual(R.readRefFromSearch('?ref=star-ab23cd'), 'STAR-AB23CD');
  assert.strictEqual(R.readRefFromSearch('?ref=bad'), '');
  assert.strictEqual(R.buildInviteUrl('STAR-XY78ZW', 'https://starcat.example.com/index.html#foo'),
    'https://starcat.example.com/index.html?ref=STAR-XY78ZW');

  const rSelf = await R.submitCode(st.save.referral.code, st.save.referral.code);
  assert.strictEqual(rSelf.status, 'self');
  const rBad = await R.submitCode(st.save.referral.code, 'INVALID');
  assert.strictEqual(rBad.status, 'invalid');
  const rPend = await R.submitCode(st.save.referral.code, 'STAR-AB23CD');
  assert.strictEqual(rPend.ok, false);
  assert.strictEqual(rPend.status, 'pending_launch');
  assert.strictEqual(rPend.rewardGranted, false);

  // Open referral modal and verify ?ref= prefill & launch notice & no reward granted
  const hBeforeRef = st.save.hearts.count;
  const dBeforeRef = st.save.starDust;
  SC.openReferral();
  assert(document.getElementById('modal-root').innerHTML.includes('스토어 출시 후 자동 활성화'));
  assert.strictEqual(document.getElementById('ref-input').value, 'STAR-AB23CD', '?ref= prefilled');
  document.getElementById('ref-submit').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.hearts.count, hBeforeRef, 'no client hearts granted');
  assert.strictEqual(st.save.starDust, dBeforeRef, 'no client dust granted');
  assert.strictEqual(st.save.referral.enteredCode, 'STAR-AB23CD');

  // 4) [Item 2] Rewarded Ad — Heart Recovery Modal (+2, cap 9, cancel=0, full=disabled)
  let nextAdComplete = true;
  let adCalls = [];
  global.window.StarCatAds.setAdapter({
    name: 'test',
    init: () => Promise.resolve({ ready: true }),
    showRewarded: (placement) => {
      adCalls.push(placement);
      return Promise.resolve({ completed: nextAdComplete, placement });
    },
    showInterstitial: () => { throw new Error('FORCED INTERSTITIAL FORBIDDEN'); }
  });

  // Full hearts -> #heart-ad disabled
  st.save.hearts.count = 9;
  SC.openHeartRecovery('테스트');
  assert.strictEqual(document.getElementById('heart-ad').disabled, true, 'full hearts disables #heart-ad');

  // 5 hearts -> completed -> 7 hearts
  st.save.hearts.count = 5;
  SC.openHeartRecovery('테스트');
  assert.strictEqual(document.getElementById('heart-ad').disabled, false);
  nextAdComplete = true;
  document.getElementById('heart-ad').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.hearts.count, 7, 'heart ad +2');

  // Cancelled -> stays 7
  nextAdComplete = false;
  document.getElementById('heart-ad').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.hearts.count, 7, 'cancelled heart ad grants 0');

  // 8 hearts -> completed -> capped at 9
  st.save.hearts.count = 8;
  SC.openHeartRecovery('테스트');
  nextAdComplete = true;
  document.getElementById('heart-ad').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.hearts.count, 9, 'heart ad capped at 9');

  // 5) [Item 1 + Item 2] Dust Economy (+12/+17 normal, +15/+5 daily) + Win Modal 2x Ad
  function solveCurrentGame() {
    const g = SC.state().game;
    const p = g.puzzle;
    for (let i = 0; i < p.solution.length; i++) {
      // Simulate direct placement via board click handler? Use marks for N-1 and click last? No, invoke via click on last cell!
      if (i < p.solution.length - 1) g.marks[p.solution[i]] = 1;
    }
    // Use magnifier or hint? Better: place all via marks except last, then call useItem? No, hintUsed would be 0 with magnifier!
    st.save.inventory.magnifier = 5;
    st.save.itemTipsSeen.magnifier = true;
    SC.useItem('magnifier');
  }

  // Normal stage 3-star (0 hints) -> +17 (12 + 5)
  st.save.tutorialDone = true;
  st.save.starDust = 0;
  st.save.cleared = {};
  SC.openStage(0, { noHistory: true, tutorial: false });
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 17, 'normal 3-star = +17');
  assert(document.getElementById('modal-root').innerHTML.includes('별가루 +17 (★★★ 보너스 +5)'), '3-star bonus text');

  // Win modal 2x ad: cancel first -> no gain, retry -> +17 (total 34), click again -> no extra
  nextAdComplete = false;
  document.getElementById('win-ad-2x').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.starDust, 17, 'cancelled 2x grants 0');
  assert.strictEqual(document.getElementById('win-ad-2x').disabled, false, 'cancelled 2x can retry');

  nextAdComplete = true;
  document.getElementById('win-ad-2x').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.starDust, 34, 'completed 2x doubles gain (+17 -> 34)');
  assert.strictEqual(document.getElementById('win-ad-2x').disabled, true, '2x disabled after claim');
  document.getElementById('win-ad-2x').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.starDust, 34, '2x cannot be claimed twice');

  // Normal stage 2-star (1 hint) -> +12 (no 3-star bonus)
  st.save.starDust = 0;
  SC.openStage(1, { noHistory: true });
  SC.state().game.hintUsed = 1;
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 12, 'normal 2-star = +12');
  assert(!document.getElementById('modal-root').innerHTML.includes('★★★ 보너스'), 'no 3-star bonus on 2-star');

  // Daily puzzle: 1st clear +15, retry +5, and 2x ad works on daily too
  st.save.starDust = 0;
  st.save.dailyCleared = {};
  SC.openDaily();
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 15, 'daily first = +15');
  nextAdComplete = true;
  document.getElementById('win-ad-2x').click();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(st.save.starDust, 30, 'daily 2x ad (+15 -> 30)');

  st.save.starDust = 0;
  SC.openDaily();
  solveCurrentGame();
  assert.strictEqual(st.save.starDust, 5, 'daily retry = +5');

  // 6) Hearts 60min recovery & no midnight reset preserved
  const t0 = new Date('2026-12-20T23:55:00Z').getTime();
  st.save.hearts.count = 3;
  st.save.hearts.updatedAt = t0;
  assert.strictEqual(SC.syncHearts(t0 + 10 * 60000), 3, 'no midnight reset');
  assert.strictEqual(SC.syncHearts(t0 + 60 * 60000), 4, '60min +1');
  assert.strictEqual(SC.syncHearts(t0 - 500000), 4, 'clock rollback guard');
  assert.strictEqual(SC.syncHearts(t0 + 15 * 3600000), 9, 'offline cap 9');

  console.log('RUNTIME_V060_OK puzzles=24 daily=1 icons=31 adCalls=' + adCalls.length + ' dust=12/17/15/5 billing=stub referral=ok');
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
check('Node v0.6.0 runtime checks (dust economy + rewarded ads + billing stub + referral + migration + hearts)', r.returncode == 0)

# ── 7) 엔진 24판 유일해 + 196 불변량 검증 ──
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
  const bad = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) { if (p.solution.indexOf(i) === -1) { bad[i] = 1; break; } }
  const wh = E.findHint(p, bad);
  assert(wh && wh.kind === 'wrong-star' && wh.action === 'mark-x'); checks++;
}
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
check('Engine 24-stage unique solutions & invariants (196 assertions)', r2.returncode == 0)

print(f'\nSUMMARY: PASS={passes} FAIL={len(fails)} PRECACHE={tot / 1024:.1f}KB')
if fails:
    print('FAILED:', fails)
sys.exit(1 if fails else 0)
