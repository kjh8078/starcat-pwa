# 스타캣 StarCat v0.6.0 RC — Google Play 출시 직전 완성본 (2026-12-20)

기준 베이스: `v0.5.0` (`c11fa9d`). 기존 24판 유일해·12별자리·홈 1스크린 3탭·하트 9개(60분/개·자정 리셋 폐지)·발자국(`#scPaw` `.46`/`.82`)·3D 아린·`ARIN_LORE`·1~3판 가이드+2단계 힌트·아이템 3종+주간 도장+공유 카드·BGM 4테마·`starcat.save.v1` 하위 호환·오프라인 PWA를 전부 보존하면서 출시 RC 5항목 및 Design Gate(Floor/Reflex)를 적용.

## 1. 별가루 경제 밸런스 상향
- `BALANCE.dustReward` 추가: `{ clear: 12, threeStarBonus: 5, dailyFirst: 15, dailyRetry: 5 }`.
- 일반 스테이지 클리어: 기본 **+12**, ★★★(rating 3) 달성 시 **보너스 +5** 추가(최대 **+17**). 클리어 모달 보상 줄에 실제 획득량 및 `(★★★ 보너스 +5)` 명시.
- 오늘의 퍼즐: 첫 클리어 **+15**, 같은 날 재도전 **+5**.
- 별가루 교환소 5종 가격(20/30/40/40/60) 유지.

## 2. 선택형 보상형 광고 어댑터 정식 연결 (`js/ads.js` · `js/app.js`)
- **하트 회복 모달(`#heart-ad`)**: `광고 보고 하트 +2` 버튼 복원. 완료 시 `BALANCE.hearts.adReward`(2) 지급(상한 9)·HUD/모달 갱신, 취소 시 미지급, 하트 가득 시 비활성+사유 표기, 진행 중 중복 클릭 방지.
- **클리어 모달(`#win-ad-2x`)**: 일반 스테이지 및 오늘의 퍼즐 모두 `광고 보고 별가루 2배` 선택 버튼 추가. 완료 시 이번 클리어 `dustGain`만큼 추가 지급(합계 2배)·1회 한정 비활성, 취소 시 재시도 가능.
- **강제 전면 광고 0건 유지**: `Ads.noteClear()`만 유지하고 `showInterstitial()` 미호출 정책 고수.
- `js/ads.js`: `AD_IDS` 1줄 교체 지점 주석 강화(공식 테스트 ID + 3초 목업 폴백 유지). `save.purchases.noAds === true`일 때 광고 없이 보상 수령 경로 준비(현 빌드 도달 불가 명시).

## 3. 인앱 결제 UI + 어댑터 (`js/billing.js` 신규)
- 상점 모달(`openShopModal`) 내 **`스토어 상품`** 섹션 추가: `광고 제거`(비소모성), `아린 스타터 팩`(별가루 300 + 아이템 3종 각 ×2), `별가루 주머니`(별가루 150) — 임의 가격 표기 금지(`출시 준비 중` 표시).
- `window.StarCatBilling`: `init`, `listProducts`, `purchase`, `restore`, `isLive`, `setAdapter`/`getAdapter` 단일 교체 지점(`[BILLING ADAPTER SWAP POINT]`) 제공. 스텁 환경에서는 어떤 경우에도 가짜 결제 성공(`ok: true`)을 반환하지 않음.
- `starcat.save.v1`에 `purchases: { noAds: false, starterPack: false }` 마이그레이션 추가.

## 4. 친구 초대 UI + 어댑터 (`js/referral.js` 신규)
- 설정 모달 및 상점 모달 하단에 `친구 초대` 진입점 추가 → `openReferralModal()`.
- 개인정보 없는 무작위 코드(`STAR-XXXXXX`) 최초 생성·저장(`referral: { code, enteredCode }` 마이그레이션), 코드 복사·초대 링크 공유(`?ref=CODE`), `?ref=` 파라미터 자동 채움(자동 지급 금지).
- `CONFIG.verifyEndpoint = ''` 1줄 연결 구조. 미설정 시 모달에 **"스토어 출시 후 자동 활성화"** 명시 및 클라이언트 임의 보상 지급 차단.

## 5. 스토어 출시 준비 문서 패키지 & 버전 일괄
- `.well-known/assetlinks.json` (TWA 템플릿), `STORE_RELEASE.md` (Bubblewrap 절차·파일/줄 교체 체크리스트), `STORE_LISTING_KO.md` (한국어 스토어 설명문·짧은 설명 45자).
- 버전 일괄 `0.6.0`: `APP_VERSION`, `?v=0.6.0`, `sw.js` `starcat-v0.6.0`(신규 `billing.js`·`referral.js` precache 추가), `js/telemetry.js` `0.6.0`, `data/manifest.json` `appVersion: "0.6.0"`, `privacy.html` `v0.6.0`.
- Design Gate 시범 적용: 전역 `:focus-visible` 포커스 링, `prefers-reduced-motion` 존중, 임의 가격/수치 0건, 터치 타깃 ≥ 40px, 390px 가로 스크롤·겹침 방지, UI 이모지 0건(신규 SVG 4종 `play`·`store`·`gift`·`invite` 추가, 총 31종).
