# 스타캣 StarCat v0.6.3 — 글리프 SVG 전수 교체 · 접근성·라벨 · 톤 통일 · 힌트권 효용 (2026-12-22)

기준 베이스: `v0.6.2` (`92cdb5c`). 특수 기호 `□` 깨짐을 근본 제거하고, 접근성·라벨과 다음 고양이 이름 가림 톤을 통일하며, 힌트권 0장 시 무료 자동 배치를 제거하고 선택형 획득 동선을 연결했다. `#scPaw` 발자국 · BGM 4테마 · 24판 유일해·12별자리 · 아린 3줄 서사 · 하트 9/60분·면제 구간 · 파밍 상한·기존 광고 캡 · `starcat.save.v1` 하위 호환 · `clearToasts()` · 목업 광고 `CONFIG.debug` 게이트는 모두 보존한다.

## 1. [P1] 특수 기호 전수 SVG 교체 (`js/icons.js` · `css/style.css` · `index.html` · `privacy.html` · `js/ads.js` · `js/app.js`)
- `js/icons.js`에 `currentColor` 기반 글리프 아이콘 13종 추가(`gStar`·`gStarOutline`·`gSpark`·`gSparkOutline`·`gClose`·`gBack`·`gNext`·`gCycle`·`gUndo`·`gCaret`·`gCheck`·`gPlay`·`gDot`, `viewBox="0 0 24 24"`).
- `.sc-icon.glyph { width: 1em; height: 1em; vertical-align: -0.12em }`로 인라인 텍스트 크기와 연동하고, `.dim` 별은 `opacity`로 구분.
- `.sym` 클래스 및 `--font-sym` 제거, `app.js` `sym(ch)`를 글리프 문자 단위 SVG 변환으로 교체.
- `index.html` 정적 기호(`✦✕←★↻↶`), 상점 펼침 캐럿(`▾`), `ads.js` 광고 오브(`★`/`✦`), `privacy.html`(`←`/`✦`) 및 `textContent`/코치/토스트/상점/규칙/`aria-label`/`title` 속 특수 기호를 전수 SVG 또는 `별` 문구로 교체(`index.html` 스크립트 로드 순서 `icons.js < ads.js` 조정 + `ads.js` 인라인 폴백 포함).
- **예외**: `buildDailyShareText`의 `★`/`☆`는 외부 공유용 평문이므로 유지.

## 2. [P2] 접근성·라벨 보강 (`index.html` · `js/app.js` · `js/constellations.js`)
- 상점 교환 버튼 `aria-label`(`"{품목명}, 별가루 {비용}개로 교환"`) 및 스토어 버튼 `aria-label`(`"{상품명} {가격}"`).
- 상점·하트 회복·힌트권 모달 보유 칩(`shop-wallet`)에 짧은 보이는 라벨(`돋보기 N`/`방울 N`/`나침반 N`)과 전 칩 `aria-label` 추가.
- 목표 별 라벨 통일: `game-tier-label` `"아기별 · 5×5 · 목표 별 1개"`(별 SVG + 동일 `aria-label`), 일일 상태 `"6×6 · 목표 별 1개"` / 완료 시 체크 SVG+`"완료"`, `TIERS` meta `"4×4~5×5 · 목표 별 1개"` 등.
- `#game-timer`에 `role="timer"` 및 `updateTimer`에서 `"경과 시간 M분 S초"` 동적 `aria-label` 갱신(표기 `00:00` 유지).
- 진행 라벨: `#home-progress`, `#map-progress`, `#collection-count`, 탭 배지, 주간 도장 셀(`"월요일 완료/미완료"`), 스테이지 셀(`"스테이지 N, 별점 X점"` / `"미완료"` / `"잠김"`), HUD 별가루 칩, 아이템 슬롯, 모드 버튼(`"발자국 표시"` / `"별 배치"` / `"발자국과 별 전환"`), 힌트 버튼 `aria-label` 전면 정비.

## 3. [P3] 톤·중복 정리 (`js/app.js` · `js/constellations.js` · `css/style.css`)
- 홈 `home-line`·`home-progress-label`, 별지도 `cs-caption`, 도감 `collection-next-hint`에서 다음 고양이 이름 노출을 `maskCatName`으로 통일하고, 도감 안내의 칭호(`title`) 및 미해금 실루엣 SVG `aria-label` 노출을 제거.
- `onHintClick` 1단계 중복 토스트 제거: 상단 코치 바 한 곳에만 이유 + `"(한 번 더 누르면 배치)"` 표시.

## 4. 힌트권 효용 개선 + 획득 동선 (`js/app.js` · `js/ads.js` · `css/style.css`)
- 1단계 이유 보기는 무료 유지, 잘못 놓은 별 교정(`wrong-star`) 무료 유지.
- 2단계 배치: **스테이지 1~3판(일일 제외)**은 튜토리얼 무료 배치(칩 `"튜토리얼 무료"`, 별점 하락 규칙 동일), **4판+·일일**은 힌트권 1장 차감 배치.
- 4판+·일일에서 힌트권 0장일 때 배치하지 않고 `openHintTicketModal()` 오픈(`pendingHint` 보존해 획득 후 재탭 시 같은 힌트 배치).
  - 보상형 광고: `Ads.showRewarded('hint')` · 일일 3회 캡(`BALANCE.adCaps.hintDaily = 3`, `save.adCaps.hint` 하위 호환 마이그레이션). 성공 시 +1·모달 닫고 토스트 안내, 실패/취소 시 모달 유지+사유 표시.
  - 별가루 교환: `BALANCE.dustShop.hintTicketCost`(20개) 직접 교환, 부족 시 비활성+안내.
  - 닫기: `pendingHint` 보존, 배치 없음.
- 힌트 칩 문구 및 규칙 모달 힌트 설명을 새 규칙에 맞게 갱신.

## 버전 일괄 · 검증
- `APP_VERSION` `0.6.3` (`js/app.js` · `js/remote-data.js`), `telemetry` `VERSION` `0.6.3`, `sw.js` `starcat-v0.6.3`, 전 자산 `?v=0.6.3`, `data/manifest.json` `appVersion 0.6.3` (`version 2026.12.22.1`), `privacy.html` `v0.6.3` (`[확인 필요]` 4칸 보존), `README.md`·`STORE_LISTING_KO.md`·`STORE_RELEASE.md` 갱신.
- 검증: `python3 tests/run_v063_checks.py` (정적 + Node 런타임 + 엔진 24판 유일해).
