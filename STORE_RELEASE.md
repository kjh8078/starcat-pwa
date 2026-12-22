# 스타캣 StarCat — Google Play TWA 출시 절차 & 체크리스트 (v0.6.3)

이 문서는 스타캣 PWA를 Google Play(TWA · Trusted Web Activity)로 출시하기 전 수행해야 할 빌드·연동·교체 체크리스트입니다.

## 1. Bubblewrap TWA 빌드 절차

1. **사전 준비**
   - Node.js 18+ 및 JDK 17, Android SDK 설치
   - `@bubblewrap/cli` 설치: `npm install -g @bubblewrap/cli`
   - PWA가 HTTPS 도메인(예: `https://<domain>/manifest.json`)에 배포되어 있어야 함
2. **TWA 프로젝트 초기화**
   ```bash
   mkdir starcat-twa && cd starcat-twa
   bubblewrap init --manifest=https://<domain>/manifest.json
   ```
   - `packageId`: 출시용 Android 패키지명 입력 (예: `kr.<org>.starcat`)
   - `signingKey`: 신규 키스토어 생성 또는 기존 업로드 키 지정
   - Play Billing 사용 시 `enableSiteSettingsShortcut` 및 Digital Goods API 옵션 활성화
3. **AAB 빌드**
   ```bash
   bubblewrap build
   ```
   - 산출물 `app-release-bundle.aab`를 Google Play Console 내부 테스트 → 비공개 테스트 → 프로덕션 순으로 업로드
4. **Google Play App Signing SHA-256 지문 확보**
   - Play Console → 설정 → 앱 무결성 → **앱 서명 키 인증서 SHA-256 지문** 복사
   - 로컬 테스트용 업로드 키 지문도 필요하면 배열에 함께 추가

## 2. Digital Asset Links (`.well-known/assetlinks.json`) 배포

- 템플릿 위치: `.well-known/assetlinks.json`
- 교체 항목:
  - `target.package_name`: `com.example.starcat.REPLACE_ME` → 실제 Android 패키지명
  - `target.sha256_cert_fingerprints`: 자리표시자 → Play App Signing SHA-256 지문(대문자 콜론 구분)
- 배포 경로: 웹 호스트 루트의 `https://<domain>/.well-known/assetlinks.json` (`Content-Type: application/json`, HTTP 200, 리다이렉트 없음)
- 검증: Google Statement List Tester 또는 `curl -i https://<domain>/.well-known/assetlinks.json`

## 3. 실연동 1줄 교체 체크리스트 (파일 · 줄 위치)

| 영역 | 파일 | 줄 위치 | 교체 내용 |
|---|---|---|---|
| AdMob 단위 ID | `js/ads.js` | L24–L27 | `AD_IDS.rewarded` (L25) · `AD_IDS.interstitial` (L26) 테스트 ID → 실제 AdMob 단위 ID |
| AdMob 어댑터 | `js/ads.js` | L132 | `var activeAdapter = MockAdsAdapter;` → 실 AdMob SDK 어댑터(`AdMobAdapter`)로 교체 (또는 `StarCatAds.setAdapter(...)` 호출) |
| Google Play Billing | `js/billing.js` | L102 | `var activeAdapter = StubBillingAdapter;` → `window.getDigitalGoodsService('https://play.google.com/billing')` 기반 `PlayBillingAdapter`(`live: true`)로 교체 |
| 상품 SKU 등록 | `js/billing.js` | L22–L47 | Play Console 인앱 상품 ID(`starcat_no_ads`, `starcat_starter_pack`, `starcat_dust_pouch`) 등록 후 `listProducts()`에서 실가격 매핑 |
| 친구 초대 서버 | `js/referral.js` | L16 | `CONFIG.verifyEndpoint = ''` → 서버 검증 API URL 1줄 입력 |
| 개인정보처리방침 | `privacy.html` | L57–L60 | `[확인 필요]` 4곳(사업자명·대표자/CPO·문의 이메일·주소) 실제 정보로 기입 및 AdMob/결제 고지 개정 |

> 주의: 전면 광고(`showInterstitial`)는 `js/app.js`에서 의도적으로 호출하지 않습니다(좌절 시점 강제 전면 0건 정책). 보상형 광고(`heart`, `hint`, `dust2x`)만 선택형으로 연결되어 있습니다.

## 4. 버전 올리는 법 (예: `0.6.2` → `0.6.3`)

1. `js/app.js`: `APP_VERSION = '0.6.3'`
2. `js/remote-data.js`: `APP_VERSION = '0.6.3'`
3. `js/telemetry.js`: `VERSION = '0.6.3'`
4. `data/manifest.json`: `appVersion`, `version`, `updatedAt` 갱신
5. `sw.js`: `VERSION = 'starcat-v0.6.3'` 및 `ASSETS` 쿼리 `?v=0.6.3` 일괄 갱신
6. `index.html`, `css/style.css`, `manifest.json`, `privacy.html`: 모든 `?v=0.6.2` → `?v=0.6.3` 일괄 치환
7. `CHANGELOG_v0.6.3.md` 작성 및 `README.md` 버전 갱신
8. `python3 tests/run_v063_checks.py` (또는 신규 버전 체크) 실행해 precache ≤ 1MB, 24판 유일해, 구버전 캐시버스터 0건 확인
