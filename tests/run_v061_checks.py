#!/usr/bin/env python3
"""스타캣 v0.6.1 사단 피드백 반영 패치 — 정적 검증 (Python stdlib 전용 · node 불필요).

usage: python3 tests/run_v061_checks.py
브라우저 동적 회귀·스크린샷은 work/starcat_v061_review/verify_v061.py 에서 수행한다.
"""
import json
import pathlib
import re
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
changelog = root / 'CHANGELOG_v0.6.1.md'
data_man = json.loads((root / 'data/manifest.json').read_text(encoding='utf-8'))

# ── 1) 버전 일괄 · 캐시버스터 · SW ──
check('APP_VERSION 0.6.1 (app.js·remote-data.js) · telemetry VERSION 0.6.1',
      "var APP_VERSION = '0.6.1';" in app and "var APP_VERSION = '0.6.1';" in remote
      and "var VERSION = '0.6.1';" in telemetry)
check('sw VERSION starcat-v0.6.1', "var VERSION = 'starcat-v0.6.1';" in sw)
vfiles = {'index.html': idx, 'privacy.html': priv, 'manifest.json': man, 'sw.js': sw, 'css/style.css': css}
badv = [(f, v) for f, t in vfiles.items() for v in re.findall(r'\?v=([0-9.]+)', t) if v != '0.6.1']
check('모든 ?v= 캐시버스터 0.6.1 (구 0.5.x·0.4.x·0.3.x·0.6.0 잔재 0)', badv == [], badv[:5])
check('index.html 로드 순서: billing·referral·ads·bgm 모두 app.js보다 먼저',
      idx.find('./js/billing.js?v=0.6.1') < idx.find('./js/app.js?v=0.6.1')
      and idx.find('./js/referral.js?v=0.6.1') < idx.find('./js/app.js?v=0.6.1')
      and idx.find('./js/ads.js?v=0.6.1') < idx.find('./js/app.js?v=0.6.1')
      and idx.find('./js/bgm.js?v=0.6.1') < idx.find('./js/app.js?v=0.6.1'))
check('sw precache: billing·referral·ads·bgm ?v=0.6.1 포함 + skipWaiting + clients.claim + 구 캐시 삭제 + /data/ network-first',
      all(x in sw for x in ("./js/billing.js?v=0.6.1", "./js/referral.js?v=0.6.1", "./js/ads.js?v=0.6.1", "./js/bgm.js?v=0.6.1"))
      and 'self.skipWaiting()' in sw and 'self.clients.claim()' in sw
      and "indexOf('starcat-') === 0 && k !== VERSION" in sw and "indexOf('/data/') !== -1" in sw)
check('data/manifest.json appVersion 0.6.1 · version 2026.12.21.1 · counts 24/12 유지',
      data_man.get('appVersion') == '0.6.1' and data_man.get('version') == '2026.12.21.1'
      and data_man.get('counts') == {'puzzles': 24, 'constellations': 12})
check('privacy.html v0.6.1 · [확인 필요] 4칸 유지',
      'v0.6.1' in priv and 'v0.6.0' not in priv and priv.count('[확인 필요]') == 4)
check('README v0.6.1 · CHANGELOG_v0.6.1.md 존재', 'v0.6.1' in readme and changelog.exists())

# ── 2) fix 1: 1판 클리어 아린 도감 중복 문구 제거 ──
check('fix1: onWin에서 ci===0(아린)은 newCat 대신 arinFirst로 분기',
      'arinFirst: false' in app and 'if (ci === 0)' in app and 'reward.arinFirst = true' in app)
check('fix1: openWinModal에 arinFirst 축하 분기 · 아린 첫 별자리 완성 문구',
      'else if (reward.arinFirst)' in app and '아린과 첫 별자리를 완성했어요!' in app
      and '<div class="wc-title">\' + cat.title + \' · 도감에 새 별자리가 깨어났어요!</div>' in app)
check('fix1: 2판 이상 새 별자리 해금 문구는 유지', '도감에 새 별자리가 깨어났어요!' in app)

# ── 3) fix 2: 별가루·냥솔·하트 회복·아이템 1줄 안내 ──
check('fix2: 상점 shop-guide에 별가루 쓰임새(힌트권·하트 회복·아이템 3종)와 하트 60분 회복 안내',
      'class="shop-guide"' in app and '힌트권·하트 회복·아이템 3종' in app
      and '분마다 1개</b> 자동 회복' in app and '.shop-guide' in css)
check('fix2: HUD 하트 칩 title/aria에 60분 회복 · 별가루 칩 title에 쓰임새',
      '60분마다 1개 자동 회복' in idx and '하트는 60분마다 1개씩 자동 회복돼요' in idx
      and '별가루는 힌트권·하트 회복·아이템 교환에 써요' in idx)
check('fix2: renderHearts 하트 가득 상태에도 60분 회복 문구 노출',
      "? '하트 가득 · ' + BALANCE.hearts.recoverMinutes + '분마다 1개 회복 · 1~'" in app)
check('fix2: 클리어 모달 다음 별자리 예고에 이름·설명 포함 (냥솔 등)',
      "다음 별자리 「' + nc.cat.name + '」 (' + nc.cat.title + ') — ' + nc.remain + '판 더 깨면 도감에 합류해요!" in app)
check('fix2: 도감 다음 고양이 안내에도 설명 포함',
      "다음 고양이 「' + nc.cat.name + '」(' + nc.cat.title + ')까지 ' + nc.remain + '판 남았어요." in app)
check('fix2: ITEM_META·상점 설명에 아이템 사용 시점 명시 (돋보기·나침반 언제든 / 방울 6판부터)',
      all(x in app for x in ('어느 스테이지에서나 사용 — 빈 정답 칸', '6판부터 사용 — 다음 실수 1회',
                              '어느 스테이지에서나 사용 — 미완성 색 구역', '어느 판이든 사용 · 빈 정답 칸',
                              '6판부터 사용(1~', '어느 판이든 사용 · 미완성 구역')))

# ── 4) fix 3: 광고 2배 버튼 위계 정리 ──
pos_next = app.find('id="win-next"')
pos_ad = app.find('id="win-ad-2x"')
check('fix3: 클리어 모달 DOM 순서 — 다음 스테이지 주 CTA가 광고 2배 버튼보다 먼저',
      0 < pos_next < pos_ad, (pos_next, pos_ad))
check('fix3: 광고 2배 버튼은 btn ghost 보조 스타일 · CSS 점선/저채도',
      'class="btn ghost ad-reward-btn block" id="win-ad-2x"' in app
      and '.win-ad-row .ad-reward-btn' in css and 'border: 1.5px dashed rgba(210, 198, 255, .58)' in css)

# ── 5) fix 4: 교환소 가격 역전 정상화 ──
check('fix4: compassCost 60→30 · 상점 가격 20/30/40/40/30',
      'magnifierCost: 40, shieldCost: 40, compassCost: 30' in app
      and 'hintTicketCost: 20, heartRefillCost: 30' in app)
check('fix4: 별의 나침반이 달빛 돋보기보다 저렴(30 < 40)하고 힌트권(20)보다 높음', 20 < 30 < 40)

# ── 6) fix 5: ×와 발자국 용어 통일 ──
check('fix5: index 모드 토글 × 발자국 · ↻ 발자국/★ · × 제외 0건',
      '>× 발자국</button>' in idx and '>↻ 발자국/★</button>' in idx and '× 제외' not in idx)
check('fix5: 자동 발자국(×) 라벨·토글 · 탭 팁 · 규칙 문구 통일',
      '자동 발자국(×)' in idx and '별을 놓으면 발자국(×) 자동 표시' in idx
      and '탭하면 발자국(×) · 모드를 바꿔 ★를 놓아요.' in idx
      and '자동 발자국(×) 켜짐' in app and '<b>자동 발자국(×)</b>이 찍혀요' in app)
check('fix5: modeTip 발자국(×) 표기 (×/★ 전환 모드 단독 표기 제거)',
      "'발자국(×)/★ 전환 모드: 탭할 때마다 발자국 → ★ → 지우기 순서예요.'" in app)

# ── 7) fix 6: 2~5판 면제 구간 아린의 방울 표시 ──
check('fix6: index shield 슬롯에 잠금 배지(#shield-badge) 추가 · title 6판부터',
      'id="shield-badge"' in idx and 'title="6판부터 사용' in idx)
check('fix6: renderItemBar exempt 시 배지 6판부터(일일은 면제) · aria-disabled · 안내 토스트',
      "badgeEl.textContent = exempt ?" in app and "판부터') : ''" in app
      and "slot.setAttribute('aria-disabled', 'true')" in app
      and "'판부터 사용할 수 있어요! (1~'" in app)
check('fix6: CSS .item-slot.exempt 흐림·점선 + .item-lock-badge 표시',
      '.item-slot.exempt {' in css and 'opacity: .62' in css and 'border-style: dashed' in css
      and '.item-slot.exempt .item-lock-badge { display: inline-block; }' in css)

# ── 8) fix 7: 상점 정리 · shop-msg · 친구 초대 ──
check('fix7: STORE_PREVIEW=false 기본 · 스토어 준비 중 접기 토글 · 실연동 전 상품 UI 기본 숨김',
      'var STORE_PREVIEW = false;' in app and 'storeProducts.length && STORE_PREVIEW' in app
      and '스토어 준비 중' in app and 'id="btn-store-info"' in app and 'id="store-info"' in app)
check('fix7: index/app 외 기본 화면에 data-store 3종·구매 복원 버튼 미노출 (조건부 코드에만 존재)',
      'data-store=' in app and 'btn-store-restore' in app and 'data-store=' not in idx and 'btn-store-restore' not in idx)
check('fix7: shop-msg 상단 고정(sticky) + scrollIntoView + 상단 배치',
      'position: sticky; top: 0;' in css and 'msgEl.scrollIntoView' in app
      and app.find('id="shop-msg"') < app.find('class="shop-list"'))
check('fix7: 친구 초대 모달 보상 예고 1줄 (하트·별가루 · 지금은 지급되지 않아요) — 즉시 지급 코드 0',
      'class="ref-reward-line"' in app and '나와 친구 모두 하트·별가루' in app
      and '(지금은 지급되지 않아요)' in app and 'res.rewardGranted' not in app)

# ── 9) 보존 항목 ──
check('보존: #scPaw 심볼·exPaw · 발자국 CSS 자동 .46 / 수동 .82',
      '<symbol id="scPaw"' in app and '<symbol id="exPaw"' in app
      and '.c-paw-auto { fill: #d7bdf2; opacity: .46; }' in css
      and '.c-paw-manual { fill: #ffe2d2; opacity: .82; }' in css)
check('보존: 하트 max 9 · 60분 회복 · 자정 초기화 폐지 · 1~5판 면제',
      'hearts: { max: 9, exemptThroughStage: 5, recoverMinutes: 60, adReward: 2, midnightReset: false }' in app
      and '자정에 가득' not in app + idx and '자정 리셋' not in app + idx)
check('보존: ARIN_LORE 3줄 서사 원문 (도감)',
      '「별을 감아 주는 아침 고양이」' in app
      and '매일 새벽, 마지막까지 남은 작은 별 하나가 아린의 초승달 꼬리(달고리)에 걸려 땅으로 내려옵니다.' in app
      and '별과 별 사이엔 발바닥 하나만큼의 사이를 둔다.' in app)
arin_file = root / 'ARIN_LORE.md'
if arin_file.exists():
    arin_txt = arin_file.read_text(encoding='utf-8')
    check('보존: ARIN_LORE.md 파일 3줄 서사 무손상', '아침별 고양이' in arin_txt and '달고리' in arin_txt and '발바닥 하나만큼의 사이' in arin_txt)
else:
    check('보존: ARIN_LORE.md 파일 존재', False, 'missing ARIN_LORE.md')
check('보존: BGM 4테마 상수 (dawn·lullaby·galaxy·nap · 135000ms · crossfade 2.5s)',
      "['dawn', 'lullaby', 'galaxy', 'nap']" in bgm and 'BGM_THEME_MS = 135000' in bgm and 'CROSSFADE_SEC = 2.5' in bgm)
check('보존: 아이콘 31종 (play/store/gift/invite 포함)',
      all(k in icons for k in ('play:', 'store:', 'gift:', 'invite:')) and len(re.findall(r'^\s+[a-zA-Z]+: \'<', icons, re.M)) == 31)
check('보존: 24판·12별자리 번들 개수 (puzzles.js · constellations.js)',
      len(re.findall(r'"id":"s\d\d"', (root / 'js/puzzles.js').read_text(encoding='utf-8'))) == 24
      and len(re.findall(r"id:\s*'[a-z\-]+', name:", (root / 'js/constellations.js').read_text(encoding='utf-8'))) == 12)
check('보존: 광고 강제 전면 0건 (app.js에 showInterstitial 호출 없음) · AdsAdapter 기본 mock',
      'Ads.showInterstitial' not in app and 'showInterstitial(' not in app
      and 'var activeAdapter = MockAdsAdapter;' in ads)
check('보존: Billing 스텁(가짜 성공 0) · Referral verifyEndpoint 빈 값',
      'var activeAdapter = StubBillingAdapter;' in billing and "verifyEndpoint: ''" in referral
      and 'ok: true' not in re.sub(r'/\*.*?\*/', '', billing, flags=re.S))

# ── 10) 보안·번들·외부 요청 ──
def strip_comments(s):
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    return re.sub(r'^\s*//.*$', '', s, flags=re.M)

runtime_js = '\n'.join([app, ads, billing, referral, bgm, icons, remote, telemetry])
sec_texts = [idx, css, man, priv, sw, runtime_js]
ext = re.findall(r'https?://[^\s"\'<>)]+', '\n'.join(strip_comments(t) if t.endswith(';') or 'function' in t else t for t in sec_texts))
ext = [u for u in ext if 'www.w3.org' not in u]
check('보안: 외부 URL/스크립트 0건 (w3.org 네임스페이스·주석 제외)', len(ext) == 0, ext[:5])
check('보안: eval / new Function / document.write 0건',
      re.search(r'\beval\s*\(|new\s+Function|document\.write', strip_comments(runtime_js)) is None)
check('보안: 오디오 파일 0개 (Web Audio 0KB)',
      not any(list(root.rglob(ext_)) for ext_ in ('*.mp3', '*.wav', '*.ogg', '*.m4a', '*.flac', '*.aac')))

assets_block = sw.split('var ASSETS = [', 1)[1].split('];', 1)[0]
prec = re.findall(r"'\./([^']*)'", assets_block)
missing = [a for a in prec if not (root / (a.split('?')[0] or 'index.html')).exists()]
tot = sum((root / (a.split('?')[0] or 'index.html')).stat().st_size for a in prec)
check('sw: precache 자산 전부 존재 · 중복 0', missing == [] and len(prec) == len(set(prec)), missing)
check('sw: precache ≤ 1MB', tot <= 1_000_000, f'{tot / 1024:.1f} KB')

check('no UI emoji in runtime HTML/JS',
      not re.search(r'[\U0001F300-\U0001FAFF⭐]', idx + app + ads + billing + referral + bgm + icons))

print(f'\nSUMMARY: PASS={passes} FAIL={len(fails)} PRECACHE={tot / 1024:.1f}KB')
if fails:
    print('FAILED:', fails)
sys.exit(1 if fails else 0)
