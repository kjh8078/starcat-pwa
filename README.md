# 🐱 스타캣 StarCat — Star Battle 두뇌 퍼즐 PWA v0.6.3

> 별을 모아 고양이 별자리 12종을 완성하는 Star Battle(별 2개) 계열 논리 퍼즐.
> 순수 정적 파일(HTML/CSS/JS/SVG/WOFF2) · 빌드 없음 · 오프라인 PWA.
> ✨ **v0.6.3**: 글리프 SVG 전수 교체 · 접근성·라벨 보강 · 다음 고양이 이름 가림 통일 · 힌트권 효용 개선 — `js/icons.js` currentColor 글리프 아이콘 13종 추가(`.sym`/`--font-sym` 제거, UI 특수 기호 0건) · 상점/보유칩/목표별/타이머/진행률/아이템/모드/힌트 `aria-label` 전면 정비 · 홈/별지도/도감 다음 고양이 이름 가림 통일(`maskCatName`) · 힌트 1단계 중복 토스트 제거 · 힌트 2단계 힌트권 효용(이유 무료, 4판+·일일 배치 시 힌트권 1장 필요, 0장 시 획득 모달: 보상형 광고 3회/일·별가루 20개 교환, 1~3판 튜토리얼 무료, 오답 교정 무료, `pendingHint` 보존) · `?v=0.6.3` · `sw` `starcat-v0.6.3`. 상세 `CHANGELOG_v0.6.3.md`.
> ✨ **v0.6.2**: 벤치마킹 기반 경제·UX 재설계 — 반복 파밍 상한(첫 클리어 12/+3★5 · 재클리어 3 · 첫 3★만 +5 · 일일 15/2 · 반복 일일 캡 30 · 광고 2배 첫·일일첫 3회/일 · 광고 하트 5회/일) · 목업 광고 개발 문구 `CONFIG.debug` 분리(기본 숨김) · `clearToasts()` 토스트 생명주기 정리 · `josa()` 한국어 조사 유틸·`.sym` 기호 폰트 스택 · 상점 노란 버튼 대비 개선(`#1e1740`) · 클리어 모달 다음 별자리 예고 1줄(실루엣+이름 일부 가림) · `?v=0.6.2` · `sw` `starcat-v0.6.2`. 상세 `CHANGELOG_v0.6.2.md`.
> 🛠️ **v0.6.1**: 키링·쭤니·앵두 `v0.6.0` RC 피드백 반영 — 1판 클리어 아린 도감 중복 문구 제거 · 별가루·냥솔·하트 60분 회복·아이템 사용 시점 1줄 안내 · 클리어 모달 `다음 스테이지 →` 먼저·광고 2배 보조 버튼 · 별의 나침반 60→30 · `× 발자국` 용어 통일 · 1~5판 아린의 방울 흐림·`6판부터` 배지 · 스토어 준비 중 접기(기본 숨김) · `shop-msg` 상단 고정 · 친구 초대 보상 예고 · `?v=0.6.1` · `sw` `starcat-v0.6.1`. 상세 `CHANGELOG_v0.6.1.md`.
> 🚀 **v0.6.0 RC**: Google Play 출시 직전 완성본 — 별가루 경제 상향(일반 +12 / ★★★ +5 = +17 · 일일 +15/+5) · 선택형 보상형 광고 정식 연결(하트 +2 · 클리어 별가루 2배 · 강제 전면 0건) · 인앱 결제 UI+어댑터(`js/billing.js`, 출시 준비 중) · 친구 초대 UI+어댑터(`js/referral.js`, `?ref=` 자동 채움) · 스토어 출시 패키지(`.well-known/assetlinks.json` · `STORE_RELEASE.md` · `STORE_LISTING_KO.md`) · SVG 아이콘 31종 · `?v=0.6.0` · `sw` `starcat-v0.6.0`. 상세 `CHANGELOG_v0.6.0.md`.
> ✨ v0.1.2: 스테이지 1 **인터랙티브 따라-누르기 튜토리얼** 추가.
> ✨ v0.1.4: 홈 히어로 고양이 **아린이 살아 움직이는 스프라이트**로 — 평상시 idle 루프(별눈 깜빡임), **탭하면 손인사(waving) → 폴짝 점프(jumping) 1회 후 idle 복귀** + 작은 별가루 파티클.
> ✨ v0.1.5: 스테이지 1 튜토리얼 시작 직전 **완성 예시 카드** — 스테이지 1 정답 배치를 그대로 미니 보드(★5·연한 ×·색깔 구역 경계)로 보여 주고, 큰 **`따라 해 보기 →`** 로 기존 발바닥 5스텝 튜토리얼 시작(작은 `건너뛰기` 링크로 일반 플레이).
> ✨ v0.1.6: **원격 데이터 분리**(`data/*.json` + `js/remote-data.js`) 및 **초경량 지표·에러 훅**(`js/telemetry.js`).
> 🌟 **v0.5.0**: 홈 1스크린 미니멀 + 하단 고정 3탭(홈·별지도·도감) · 3단 명도/고시인성 2톤 SVG 아이콘 27종 · 하트 60분/개 회복 및 자정 초기화 폐지 · 1~3판 단계별 가이드(점진 페이딩) + 2단계 힌트(이유 먼저) · 보상 아이템 3종(달빛 돋보기·아린의 방울[노미스 보호]·별의 나침반) + 상점 5종 + 주간 도장/동결권 + 일일 공유 카드 · Web Audio BGM 4테마 등파워 크로스페이드+변주(`js/bgm.js`, 0KB) · `?v=0.5.0` · `sw` `starcat-v0.5.0`. 상세 `CHANGELOG_v0.5.0.md`.
> 🐾 **v0.4.1**: 보드 × 마크를 작은 냥이 발자국(SVG)으로 교체(자동 제외=연한 라벤더 반투명 / 수동 제외=또렷한 크림·핑크) · 홈 `핵심 규칙` 배지 별 대비 보강 · `?v=0.4.1` · `sw` `starcat-v0.4.1`. 상세 `CHANGELOG_v0.4.1.md`.
> ✨ **v0.4.0**: 하트 9개(고양이 목숨·컴팩트 HUD) · SVG 아이콘 19종(`js/icons.js`) · BGM/SFX 합성·개별 토글 · 2판부터 ★ 배치 기본 · `×/★ 전환` 용어 · 오답 별 교정 시 자동 × 복원 버그 수정 · 첫 실행 `시작하기` · 아이콘 여백 재생성 · 아린 서사 도감 수록. 상세 `CHANGELOG_v0.4.0.md`.
> ✨ **v0.3.2**: **캐시 무효화·헤더 로고 교체** — `index.html`·`css/style.css`·`js/app.js`·`manifest.json`의 모든 로컬 자산 요청에 `?v=0.3.2` 캐시 버스터 적용(스프라이트 `arin_sheet.webp`·아린 PNG 8종·아이콘·스크립트·스타일·폰트), 서비스워커 `sw.js` `starcat-v0.3.2`는 `cache: 'reload'`로 HTTP 캐시를 건너뛰어 precache하고 install에서 `skipWaiting()`·activate에서 옛 `starcat-*` 삭제+`clients.claim()`으로 새로고침만으로 즉시 교체, 홈 상단 헤더 로고 배지를 플랫 SVG에서 최종 아린 앱 아이콘(`icons/icon-48.png`, 2x `icon-192.png`)으로 교체.
> ✨ **v0.3.1**: 공모 채택 **아린(ARIN) 최종 에셋** 적용 — 홈 히어로 스프라이트(`assets/arin_sheet.webp`, 1152×624 6×3 유지·117 KB) 교체, **PWA 앱 아이콘 5종**(512·192·maskable 512·apple 180·48) 교체, **투명 PNG 8종**(`assets/arin/`)을 튜토리얼 아바타·예시 카드·규칙/승리/하트 회복 모달·도감 안내 스트립에 반영. 기존 24판·12별자리·예시 카드·발바닥 튜토리얼·v0.3.0 하트/규칙/별가루 교환 로직 보존, `sw.js` `starcat-v0.3.1`.
> ✨ **v0.3.0**: **하트 시스템**(최대 5 · 오답/충돌 -1 · 1~5판 면제 · 30분 자동회복 · 광고 목업 +2 · 자정 리셋, 수치 `BALANCE` 상수 분리), **초반 난이도 완화**(s01·s02 4×4 guesses1 · s03 g0 · s04·s05 g1 정답 중복 해소 · s06 g2 → s07 6×6 g4 완충), 홈 **핵심 규칙 명시**, 1→2판 안내+**자동 × 기본 ON**, wrong-star 교정 **무료**, **별가루 소비처 2종**(힌트권 20·하트 회복 30). 상세 `CHANGELOG_v0.3.0.md`.
> ✨ **v0.2.0**:
> - **디자인 고급화**: 보드·카드 미세 질감(그라데이션·그림자·내부 하이라이트), 홈 CSS 별빛 파티클(`prefers-reduced-motion` 존중), 클리어 승리 모달 **별자리 선 순차 `stroke-dashoffset` 이어짐 연출**, 도감 카드 색상 아우라, 소형폰·390px·884px 반응형 가독성(터치 타깃 ≥ 40px).
> - **운영 선제 차단 6종**: ① SW `waiting` 감지 업데이트 배너(`SKIP_WAITING` + `controllerchange`) ② 진행 데이터 Base64 내보내기/불러오기(`normalizeSave` 검증·확인 후 덮어쓰기) ③ 8×8·10×10 보드 확대 토글(스크롤) + 햅틱 + Undo ④ `js/ads.js` `AdsAdapter` 인터페이스 분리(단일 교체 지점 명시, 목업 유지) ⑤ `js/remote-data.js` 단조 증가 버전 가드·`online` 재확인·게임 중 적용 금지(홈 복귀/다음 스테이지 진입 시 반영) ⑥ `privacy.html` 초안 및 홈 하단 링크·SW 오프라인 캐시.
> - **콘텐츠 확장 준비**: `docs/CONTENT_SCHEMA.md`(25~36판·10×10·12×12·일일 퍼즐 시드 확장 설계 및 하위호환 규칙) + `StarCatEngine.dateToSeed / generateDailyPuzzle`(유일해 검증 통과분만) + 홈 **`📅 오늘의 퍼즐`** 진입 버튼. 상세 내역은 `CHANGELOG_v0.2.0.md` 참고.
>
> ⚠️ **프로토타입 데모 버전**입니다. 광고는 **AdMob 테스트 목업** 상태(SDK 미연동)라 실제 광고가 나오지 않으며, 결제·수집·계정 기능이 없습니다.
>
> 🔗 라이브 데모: **https://kjh8078.github.io/starcat-pwa/**(공개 GitHub Pages)
> 📱 폰 설치: Chrome에서 위 주소를 연 뒤 우측 상단 **⋮ → 「홈 화면에 추가」** → 스타캣 아이콘으로 전체 화면 실행(오프라인 동작).

## 바로 실행 (로컬)

```bash
cd work/starcat_pwa
python3 -m http.server 8080     # → http://localhost:8080
```
※ Service Worker(PWA 오프라인)는 `http://localhost` 또는 HTTPS에서만 동작합니다. `file://`로 열어도 게임은 동작합니다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 앱 셸 (홈 · 게임 화면 · 모달 루트 · SW 업데이트 배너 · 오늘의 퍼즐 · 백업/개인정보 하단 바). viewport-fit=cover, safe-area 반영 |
| `privacy.html` | **v0.2.0** 개인정보처리방침 초안(수집 없음 · localStorage 로컬 저장 · 광고 테스트 목업 · 사업자 정보 `[확인 필요]` 플레이스홀더 · 오프라인 캐시 포함) |
| `css/style.css` | 파스텔 밤하늘 테마, CSS 별빛 파티클(`prefers-reduced-motion` 존중), 보드/카드 미세 질감, 별자리 선 순차 애니메이션, 소형폰(≤360)/390/884(Fold 펼침) 대응 |
| `fonts/starcat-hand.woff2`, `fonts/OFL.txt` | 제목용 손글씨 웹폰트 — 나눔손글씨 펜(Nanum Pen, SIL OFL 1.1)을 앱에 쓰인 글자만으로 서브셋해 자체 호스팅(약 76KB, 오프라인 포함). 고딕은 기기 시스템/설치 폰트 사용 |
| `assets/arin_sheet.webp` | 홈 히어로용 **아린 스프라이트 시트** — 1152×624, 192×208 셀 6열×3행(WebP 약 117KB, v0.3.1 최종 아린 교체본). row 0 idle(6프레임·루프) / row 1 waving(4프레임) / row 2 jumping(5프레임). 배경 달·별빛 후광은 `index.html` `.hero-sky` SVG가 담당 |
| `assets/arin/*.png` | **v0.3.1 아린 투명 PNG 8종** — idle·wave·jump·happy·holdstar·pout·sleep·tutorial_badge (UI 표시 크기에 맞춰 리샘플·256색 팔레트 최적화, alphabox 투명 유지). 예시 카드(wave)·튜토리얼 말풍선(holdstar)·규칙 모달(badge)·승리 모달(happy/jump)·하트 회복 모달(pout/sleep)·도감 안내(idle)에 사용 |
| `js/engine.js` | **퍼즐 엔진** — Star Battle 생성기 · 제약 전파 솔버 · 유일해 카운터 · 집중(counting) 논리 기법 · 논리 힌트 · 판정 · **v0.2.0 날짜 시드 결정적 일일 퍼즐 생성기**(`dateToSeed` · `generateDailyPuzzle`) |
| `js/puzzles.js` | 사전 생성 **24스테이지** 로컬 폴백 번들(5×5·1★ / 6×6·1★ / 8×8·2★ / 10×10·2★ ×6). 전부 유일해·연결성·힌트 완주·**논리 풀이 가능** 검증. 런타임엔 `data/puzzles.json`이 우선 |
| `js/constellations.js` | 고양이 별자리 12종 로컬 폴백 번들 + 초경량 SVG 렌더러 (런타임엔 `data/constellations.json` 우선) |
| `data/manifest.json` · `data/puzzles.json` · `data/constellations.json` | 원격 데이터(`tools/export_data.py`가 로컬 번들에서 생성). manifest = `version` · `updatedAt` · `minAppVersion` |
| `js/remote-data.js` | **v0.2.0 원격 데이터 로더** — 버전 단조 증가(`cmpVer > 0`)만 적용, `online` 이벤트 재확인, 게임 중 적용 보류(홈 복귀/다음 스테이지 진입 시 반영), 실패·오프라인 시 로컬 번들 폴백 |
| `js/telemetry.js` | 초경량 지표·에러 훅(`v0.2.0`) — 외부 추적 SDK 없음. `localStorage` 로컬 링버퍼(최근 120이벤트·에러 30건) + 선택형 익명 카운터 엔드포인트(`CONFIG.endpoint` 빈 값이면 전송 0) |
| `js/ads.js` | **v0.6.0 광고 어댑터 레이어** — `AdsAdapter` 인터페이스 분리, `AD_IDS` 1줄 교체 지점 + 단일 어댑터 교체 지점(`activeAdapter`) 명시, 선택형 보상형 광고(`heart`·`dust2x`) 정식 연결, 강제 전면 0건 |
| `js/billing.js` | **v0.6.0 인앱 결제 어댑터** — Google Play Billing / Digital Goods API 교체형 어댑터(`StarCatBilling`), 3종 상품(`광고 제거`·`아린 스타터 팩`·`별가루 주머니`), 스텁 환경 가짜 결제 성공 차단 |
| `js/referral.js` | **v0.6.0 친구 초대 어댑터** — 무작위 초대 코드(`STAR-XXXXXX`)·초대 링크(`?ref=`)·`CONFIG.verifyEndpoint` 1줄 연결 구조(미설정 시 클라이언트 임의 지급 차단) |
| `.well-known/assetlinks.json` · `STORE_RELEASE.md` · `STORE_LISTING_KO.md` | **v0.6.0 스토어 출시 준비 패키지** — TWA Digital Asset Links 템플릿, Bubblewrap 빌드·실연동 체크리스트, 한국어 스토어 설명문 초안 |
| `js/bgm.js` | **v0.5.0 Web Audio 4테마 BGM + SFX 엔진**(0KB) — 새벽별 오르골·초승달 자장가·은하수 차임·고양이 낮잠 패드, 32스텝+생성 변주, 2.5초 겹치는 등파워 크로스페이드, 테마별 게인 보정, 순간 덕킹, 수동 선택 우선, 숨김 탭 정지+리싱크, `bell`/`bellBreak` SFX |
| `js/app.js` | 화면 전환·홈 1스크린 3탭·설정 모달·보드 SVG 렌더·단계별 가이드(1~3판)·2단계 힌트·보상 아이템 3종·주간 스트릭+동결권·일일 공유·Undo·승리·저장(`starcat.save.v1` 하위 호환)·Base64 백업/복원·확대 토글·SW 업데이트 배너 |
| `manifest.json`, `sw.js`, `icons/`, `assets/` | PWA (standalone, 48/192/512/maskable 512 PNG · apple-touch 180 · v0.3.1 최종 아린 아이콘 5종, 오프라인 precache 31개(?v=0.3.2 URL) · `privacy.html` 포함 · `sw.js` VERSION `starcat-v0.3.2` · install `skipWaiting()`+`cache:'reload'` · `SKIP_WAITING` 핸들러) |
| `docs/CONTENT_SCHEMA.md` · `CHANGELOG_v0.2.0.md` | **v0.2.0** 콘텐츠 확장 스키마 설계(25~36판·10×10·12×12·일일 퍼즐·하위호환 규칙) 및 변경 기록 |
| `tests/run_v020_checks.py` | **v0.2.0** 네트워크·브라우저 불필요 정적 검증 스크립트(`python3 tests/run_v020_checks.py`) |
| `tools/generate_puzzles.html`, `tools/run_forge.py` | 빌드타임 퍼즐 공장(Playwright로 JS 엔진을 실행해 `js/puzzles.js` 생성·삼중 검증) |
| `tools/export_data.py` | **v0.1.6** `js/puzzles.js`·`js/constellations.js` → `data/*.json` + `data/manifest.json` 생성 |
| `tools/_forge_stages.json` | 공장 중간 출력(24판 원본 JSON) |
| `tests/test_engine.html`, `tests/run_tests.py`, `tests/fonts.conf` | 엔진 테스트 페이지 + 통합 검증(엔진 195 · UI/PWA 152항목: 원격 데이터 로더·텔레메트리·에러 캡처·오프라인·스크린샷). `fonts.conf`는 샌드박스 렌더 전용(배포 제외) |
| `tests/last_report.json` | 최근 테스트 리포트 |
| `icons/build_icons.py` | SVG → PNG 아이콘 렌더 |
| `preview_home.png`, `preview_game.png` | 390×844(DIP, DPR2) 검수 스크린샷 |
| `preview_tutorial_step1.png`, `preview_tutorial_step2.png` | 스테이지 1 튜토리얼 1·2스텝 검수 스크린샷 |
| `preview_tut_example.png` | v0.1.5 완성 예시 카드(미니 보드·`따라 해 보기 →`·`건너뛰기`) 검수 스크린샷 |
| `preview_home_v2.png`, `preview_game_v2.png`, `preview_collection_v2.png` | 폰트 분리(손글씨 제목 + 고딕 UI) 적용 후 재촬영본 |
| `preview_home_v3_arin_pet.png`, `tests/qa_home_pet_wave.png` | v0.1.4 홈 아린 스프라이트(idle · 탭 후 waving) 검수 스크린샷 |
| `preview_collection.png`, `tests/qa_*.png` | 도감·모달·Fold 펼침 레이아웃 검수 스크린샷 |
| `PLAN_2WEEK.md` | Day 1~14 실행 계획 · 검증 게이트(G1~G5) |

## 게임 규칙 (Star Battle)

1. 모든 **행 · 열 · 구역**에 별을 정확히 **s 개**(5×5·6×6는 1개, 8×8·10×10은 2개) 놓는다.
2. 별끼리 **상하좌우·대각 8칸** 안에 붙어 있으면 안 된다.
3. 모든 행·열·구역이 딱 맞고 별이 붙지 않으면 클리어. 모든 퍼즐의 정답은 **단 하나**(유일해).

조작: 하단 모드 토글 `× 발자국` / `★ 배치` / `↻ 발자국/★` · `↶ 실행취소` · `힌트(보상형 광고 목업 3초)` · `? 규칙`.

## 스테이지 1 인터랙티브 튜토리얼 (v0.1.2 · v0.1.5 예시 카드)

- 처음 스테이지 1에 들어가면 **완성 예시 카드**가 먼저 뜹니다(v0.1.5): 스테이지 1 정답 배치 그대로의 5×5 미니 보드(밝은 `★` 5개 · 연한 `×` 20개 · 색깔 구역 경계선), 제목 `이렇게 놓으면 성공! ✨`, 핵심 2줄 `가로 · 세로 · 색깔 구역마다 별 1개! 별끼리 옆·대각선은 안 붙어요.`, 큰 그라데이션 **`따라 해 보기 →`**(누르면 팝업이 닫히고 발바닥 5스텝 튜토리얼 즉시 시작) + 작은 `건너뛰기` 링크(스테이지 1 일반 플레이).
- 카드를 보고 `따라 해 보기 →`를 누르면 **자동으로 튜토리얼 모드**가 켜집니다(완료·건너뛰기 후에는 `save.tutorialDone`으로 기억).
- 정답 별 5칸(`PUZZLES[0].solution`)을 순서대로 하나씩 **황금 링 + 고양이 발바닥**으로 짚어 주고, 다른 칸은 어둡게 처리합니다. 다른 칸을 누르면 반응하지 않고 `반짝이는 칸을 눌러 보세요! ✨` 토스트만 뜹니다.
- 튜토리얼 중에는 모드 토글 없이 **탭 1번 = ★ 배치**. ★를 놓는 순간 같은 **행·열·구역·주변 8칸**에 연한 `×`가 차례로 채워져 규칙을 눈으로 익힙니다.
- 보드 위 말풍선이 스텝별 1줄 안내를 띄우고, 5번째 별을 누르면 바로 승리 모달(아린 별자리 해금)로 이어집니다. 우측 상단 `건너뛰기`로 언제든 일반 플레이로 전환.
- 이미 클리어한 뒤에도 스테이지 1 `?` 규칙 모달의 `✨ 따라 하기 튜토리얼` 버튼으로 다시 볼 수 있습니다(재생 시에도 예시 카드를 먼저 보여 준 뒤 `따라 해 보기 →`로 시작). 스테이지 2~24는 변화 없습니다.

## 퍼즐 공장 다시 돌리기 / 테스트

```bash
# (샌드박스) Chromium 라이브러리 경로 지정
export LD_LIBRARY_PATH=/workspace/.chrome-libs/lib
python3 tools/run_forge.py      # 24스테이지 생성 → js/puzzles.js (유일해·규칙·연결성 삼중 검증)
python3 tools/export_data.py    # js/*.js → data/*.json + data/manifest.json (v0.1.6 원격 데이터)
python3 icons/build_icons.py    # 아이콘 PNG 재생성
python3 tests/run_v063_checks.py # v0.6.3 정적+런타임+엔진 24판 유일해 종합 검증
python3 tests/run_v062_checks.py # v0.6.2 정적+런타임 검증 (구버전 기준)
python3 tests/run_v061_checks.py # v0.6.1 정적 검증 (구버전 기준)
python3 tests/run_v060_checks.py # v0.6.0 RC 정적+런타임+엔진 24판 유일해 종합 검증 (구버전 기준)
python3 tests/run_v050_checks.py # v0.5.0 정적+런타임 검증 (구버전 기준)
python3 tests/run_tests.py      # 엔진 195 + UI/PWA 152 항목 + 스크린샷 캡처
```

### 생성 방식 요약
1. `randomSolutionPlacement`: 행마다 s개의 열을 골라(인접 금지·열 개수 s) 무작위 해 배치 하나를 만든다.
2. `voronoiMini`: 별 씨앗에서 멀티소스 BFS로 "별 1개씩 든 연결 미니 구역"을 만든다(2★는 `pairMinis`로 인접 미니 구역을 짝지어 **별 2개 구역 N개**로 병합).
3. `tuneToUnique`: 해를 `probe`개까지 열거해 **가장 많은 대체 해에 등장하는 경계 셀**을 이웃 구역으로 옮기며 해 개수를 줄인다(별 셀은 옮기지 않음 → 목표 해는 항상 유효). `countSolutions()===1`이 되면 통과.
4. `rate`: 전파(단일 후보·완성 유닛) + 집중(counting: 구역 부분집합과 행/열 밴드의 별 수 일치) 기법, 1단계 되짚기(가정→전파→모순) 횟수로 난이도 `guesses`를 기록.
5. `requireLogic: true` 옵션으로 4단계까지 풀리는 퍼즐만 채택(현재 24판 모두 통과: 티어1 `guesses` 1~3 → 티어4 31~44).

## 광고(AdMob) 교체 지점 — 2주차

- `js/ads.js`는 `AdsAdapter` 인터페이스(`init` / `showRewarded` / `showInterstitial`)로 분리되어 있으며 기본값은 `MockAdsAdapter`입니다.
- 실 AdMob SDK(`@capacitor-community/admob`) 도입 시 `AdsAdapter` 구현체를 작성하고 `js/ads.js`의 `[ADAPTER SWAP POINT]`(`activeAdapter`) **1곳만 교체**하면 `app.js` 수정 없이 전환됩니다.
- 파일 상단에 테스트 광고 ID(`ca-app-pub-3940256099942544/...`)와 UMP 동의 호출 위치 주석이 있음.
- 정책: 첫 세션 전면 0 · 스테이지 11부터 · 3스테이지당 1회 상한 · 플레이 중 배너 금지 (`Ads.CONFIG`, `shouldShowInterstitial()`).
- 현재는 **테스트 모드**(SDK 미연동) — 실제 광고가 나오지 않습니다.

## GitHub Pages 배포 (라이브)

- **저장소**: https://github.com/kjh8078/starcat-pwa (public) · **사이트**: https://kjh8078.github.io/starcat-pwa/
- Pages 설정: `main` 브랜치 `/` 루트. 배포 브랜치에는 런타임 파일만 올립니다 — `index.html`, `privacy.html`, `css/`, `js/`, `data/`, `icons/`(build_icons.py 제외), `fonts/`, `assets/`, `manifest.json`, `sw.js`, `README.md`.
- 개발·검증 파일(`tools/`, `tests/`, `PLAN_2WEEK.md`, `preview_*.png`)은 배포 브랜치에 올리지 않습니다.
- 모든 경로가 **상대 경로**(`./js/…`)라 `https://<user>.github.io/<repo>/` 하위 경로에서 그대로 동작하며, Service Worker(`sw.js`, `starcat-v0.3.2`)가 앱 셸·개인정보처리방침·손글씨 폰트·아린 스프라이트·원격 데이터까지 미리 캐시합니다.
- 수정 후 재배포: 런타임 파일을 바꿔 커밋·푸시 → `sw.js`의 `VERSION`을 올리고(자산 캐시 버스터 `?v=`도 함께 올림) 푸시하면, 폰이 새 `sw.js`를 확인하는 순간 `skipWaiting()`+`clients.claim()`으로 옛 캐시가 삭제되고 자동 새로고침됩니다(v0.3.2부터).
