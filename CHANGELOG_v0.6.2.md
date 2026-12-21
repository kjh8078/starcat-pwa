# 스타캣 StarCat v0.6.2 — 벤치마킹 기반 경제·UX 재설계 (2026-12-21)

기준 베이스: `v0.6.1` (`cd13955`). 설계 확정본(`BENCHMARK_v0.6.2.md`)에 따라 경제 파밍 상한, 필수 UX·문구·대비 수정 5건, 축B 수집 동기 예고 1줄을 반영했다. `#scPaw` 발자국 · BGM 4테마 · 24판 유일해·12별자리 · 아린 3줄 서사 · `onHintClick` · 하트 9/60분·자정 초기화 없음 · `starcat.save.v1` 하위 호환은 그대로 보존한다.

## 1. 목업 광고 개발 문구 격리 (`js/ads.js`)
- `CONFIG.debug` 신설(기본 `false`, `?debug=1` 쿼리 또는 `localStorage['starcat.debug'] === '1'`일 때만 `true`).
- 기본 사용자 화면에서 `광고 · 테스트 모드` → **`광고`**로 표기하고, `실제 AdMob SDK 미연동`·`어댑터 교체 지점`·`ca-app-pub-…` 문구는 `CONFIG.debug === true`일 때만 렌더한다.

## 2. 토스트 생명주기 정리 (`js/app.js`)
- `clearToasts()` 신설: `#toast`의 `toastTimer`·`show` 클래스·텍스트 초기화 + `note()` 전역 토스트의 타이머 배열(`noteTimers`) 및 DOM 노드 전부 제거.
- 호출 지점: `openStage`, `openDailyPuzzle`, `makeNewGameState`(리셋/재도전), `openModal`, `switchView`, `onWin`.
- 이전 스테이지 힌트·안내 토스트가 다음 스테이지나 모달·뷰 전환 후에도 잔류하는 경로를 차단했다.

## 3. 한국어 조사 유틸 & 기호 글리프 폴백 (`js/billing.js` · `js/app.js` · `css/style.css` · `index.html` · `privacy.html`)
- 한글 유니코드 종성 기반 `josa(word, '은/는'|'이/가'|'을/를'|'와/과')` 유틸 신설(비한글=받침 없음 처리, `'와/과'` 받침 어순 정확 처리).
- `js/billing.js`(`「상품명」은(는)` 제거) 및 `js/app.js`(`아이템이(가)` 제거 및 홈 다음 고양이 안내 조사 적용) 반영 — 런타임 코드 `(은)는`류 잔존 0건.
- `StarCat Hand` 웹폰트에 없는 기호(`★☆↻✦✧↶✕▾▶←→●`)가 `□`로 깨지지 않도록 `--font-sym` 기호 전용 폰트 스택(`"Segoe UI Symbol", "Noto Sans Symbols 2", ...`) 및 `.sym` 클래스를 분리 적용.

## 4. 별가루 파밍 상한 & 광고 일일 캡 (`js/app.js`)
- `BALANCE.dustReward`: 첫 클리어 **12**(+3★ **5**) 유지 / 재클리어 **3**, 3★ 보너스(+5)는 해당 스테이지 **처음 3★ 달성 시 1회**만 지급 / 일일 첫 클리어 **15** / 일일 재도전 **2** / 반복 보상(재클리어+일일 재도전) **일일 캡 30**(`repeatDailyCap: 30`).
- 반복 보상 일일 캡 도달 시 클리어·기록 저장은 정상 처리하되 초과분은 지급하지 않고 `"오늘 반복 보상은 다 받았어요"` 토스트로 안내.
- `BALANCE.adCaps`:
  - **광고 별가루 2배**: 첫 클리어·일일 첫 클리어에만 노출 + **일일 3회 캡**(`dust2xDaily: 3`). 재클리어·일일 재도전 시 미노출, 캡 도달 시 비활성+사유 표시.
  - **광고 하트 +2**: **일일 5회 캡**(`heartDaily: 5`), 캡 도달 시 비활성+사유 표시.
- 저장 스키마: `save`에 `dustFarmDay{date, earned}` · `adCaps{date, dust2x, heart}` · `cleared[id].threeStarClaimed` 추가 및 `normalizeSave` 하위 호환 마이그레이션(기존 `rating >= 3`은 `threeStarClaimed: true` 자동 보정).

## 5. 상점 버튼 대비 개선 (`css/style.css`)
- `.shop-item .si-buy` 노란 배경 위 텍스트·아이콘을 진한 남색(`#1e1740`)으로 지정하고 `.sc-icon` `currentColor` 상속 및 내부 `path`/`circle` `fill: currentColor` 적용.

## 6. 클리어 모달 다음 별자리 예고 1줄 (`js/app.js` · `css/style.css`)
- 축B 수집 동기 강화: 클리어 모달에 다음 미해금 별자리의 **실루엣 SVG + 이름 일부 가림**(`냥?`, `구??` 등) + 별칭·남은 판수를 1줄로 표시.
- 12별자리 전부 해금 완료 또는 일일 퍼즐(해당 없음)에서는 생략.

## 버전 일괄 · 검증
- `APP_VERSION` `0.6.2` (`js/app.js` · `js/remote-data.js`), `telemetry` `VERSION` `0.6.2`, `sw.js` `starcat-v0.6.2`, 전 자산 `?v=0.6.2`, `data/manifest.json` `appVersion 0.6.2` (`version 2026.12.21.2`), `privacy.html` `v0.6.2`.
- 검증: `python3 tests/run_v062_checks.py` (정적 + Node 런타임 경제/캡/josa/debug/토스트/예고 + 엔진 24판 유일해).

## 자두 검수 보정 (배포 전)
- 390px 클리어 모달의 다음 별자리 예고 줄이 말줄임(`…`)으로 별칭 중간이 잘리던 문제 → `.win-next-preview .wnp-text`를 줄바꿈 허용(`white-space: normal; word-break: keep-all`)으로 바꿔 전체 문구(예: `소나무별 잠자는 고양이`)가 2줄 안에 다 보이게 수정.
