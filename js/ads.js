/* StarCat 광고 어댑터 레이어 (v0.6.3 · 선택형 보상형 광고 정식 연결 · 기본값: 목업 어댑터)
 *
 * AdsAdapter 인터페이스 규격:
 *   {
 *     name: string,
 *     init: function (config) → Promise<{ ready: boolean }>,
 *     showRewarded: function (placement, adId) → Promise<{ completed: boolean, placement: string, testMode?: boolean }>,
 *     showInterstitial: function (placement, adId) → Promise<{ shown: boolean, placement?: string, testMode?: boolean }>
 *   }
 *
 * 실 AdMob SDK(예: @capacitor-community/admob 또는 TWA 브리지) 도입 시:
 *   1) 아래 [ADMOB UNIT ID SWAP POINT]의 AD_IDS.rewarded / interstitial 1줄씩 실 단위 ID로 교체
 *   2) AdsAdapter 인터페이스를 구현한 AdMobAdapter 객체를 작성 (UMP 동의 포함)
 *   3) 아래 [ADAPTER SWAP POINT] 1곳만 MockAdsAdapter → AdMobAdapter 로 교체 (또는 StarCatAds.setAdapter(AdMobAdapter) 호출)
 *   4) 광고 정책: 좌절 시점 강제 전면 광고 0건, 선택형 보상형 광고(하트 +2 · 클리어 별가루 2배)만 사용
 */
(function (root, doc) {
  'use strict';

  // ════════════════════════════════════════════════════════════════
  // [ADMOB UNIT ID SWAP POINT — 실 AdMob 단위 ID 1줄 교체 지점]
  // 현재 값: Google 공식 테스트 광고 ID (출시 전 아래 2줄만 실제 ID로 교체)
  // ════════════════════════════════════════════════════════════════
  var AD_IDS = {
    rewarded: 'ca-app-pub-3940256099942544/5224354917',     // ← 보상형 실 ID로 1줄 교체
    interstitial: 'ca-app-pub-3940256099942544/1033173712'  // ← 전면형 실 ID로 1줄 교체 (미사용 유지)
  };

  function detectDebug() {
    try {
      if (root.location && typeof root.location.search === 'string' && /(?:^\?|&)debug=1(?:&|$)/.test(root.location.search)) return true;
    } catch (e) {}
    try {
      if (root.localStorage && root.localStorage.getItem('starcat.debug') === '1') return true;
    } catch (e) {}
    return false;
  }

  var CONFIG = {
    debug: detectDebug(),
    testMode: true,
    rewardedSeconds: 3,
    interstitialSeconds: 2,
    interstitialFromStageNo: 11, // Lv11 이후부터
    interstitialEvery: 3         // 3스테이지당 1회 상한
  };

  var session = { rewardedShown: 0, interstitialShown: 0, clearsSinceInterstitial: 99 };

  function el(tag, cls) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }

  function openOverlay(cardHtml) {
    var ov = el('div', 'ad-overlay');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    var card = el('div', 'ad-card');
    card.innerHTML = cardHtml;
    ov.appendChild(card);
    doc.body.appendChild(ov);
    return { ov: ov, card: card, close: function () { if (ov.parentNode) ov.parentNode.removeChild(ov); } };
  }

  function orbIcon(name) {
    if (root.StarCatIcons && typeof root.StarCatIcons.svg === 'function') {
      return root.StarCatIcons.svg(name, 'glyph');
    }
    var path = name === 'gSpark'
      ? '<path d="M12 2.2 14.5 9.5 21.8 12 14.5 14.5 12 21.8 9.5 14.5 2.2 12 9.5 9.5Z" fill="currentColor"/>'
      : '<path d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.3 6.1 20.5l1.2-6.6-4.8-4.6 6.6-.9Z" fill="currentColor"/>';
    return '<svg class="sc-icon glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + path + '</svg>';
  }

  // ── 기본 어댑터: 테스트 목업 (오프라인 동작, 외부 SDK 없음) ──
  var MockAdsAdapter = {
    name: 'mock',
    init: function () {
      return Promise.resolve({ ready: true, adapter: 'mock', testMode: true });
    },
    showRewarded: function (placement, adId) {
      return new Promise(function (resolve) {
        var isDbg = !!CONFIG.debug;
        var label = placement === 'hint' ? '힌트권 1장' : placement === 'dust2x' ? '별가루 2배' : placement === 'heart' ? '하트 +2' : '보상';
        var tagText = isDbg ? '광고 · 테스트 모드' : '광고';
        var screenCopy = isDbg
          ? '보상형 광고 자리<small>실제 AdMob SDK 미연동</small>'
          : '보상형 광고<small>잠시 후 보상을 받을 수 있어요</small>';
        var debugNote = isDbg
          ? '<p class="ad-note">어댑터 교체 지점: js/ads.js (activeAdapter) · ' + adId + '</p>'
          : '';
        var overlay = openOverlay(
          '<div class="ad-tag">' + tagText + '</div>' +
          '<div class="ad-screen"><div class="ad-orb">' + orbIcon('gStar') + '</div><div class="ad-copy">' + screenCopy + '</div></div>' +
          '<h3 class="ad-title">' + label + ' 받으려면 광고를 봐요</h3>' +
          '<p class="ad-sub" id="ad-count">광고 시청 중… ' + CONFIG.rewardedSeconds + '초</p>' +
          '<div class="ad-actions">' +
          '<button type="button" class="btn ghost" id="ad-cancel" disabled>그만두기</button>' +
          '<button type="button" class="btn primary" id="ad-claim" disabled>보상 받기</button>' +
          '</div>' +
          debugNote
        );
        var left = CONFIG.rewardedSeconds, done = false;
        var countEl = overlay.card.querySelector('#ad-count');
        var claimBtn = overlay.card.querySelector('#ad-claim');
        var cancelBtn = overlay.card.querySelector('#ad-cancel');
        cancelBtn.disabled = false;
        function finish(completed) {
          if (done) return;
          done = true;
          clearInterval(timer);
          overlay.close();
          resolve({ completed: completed, placement: placement, testMode: true });
        }
        var timer = setInterval(function () {
          left--;
          if (left > 0) { countEl.textContent = '광고 시청 중… ' + left + '초'; return; }
          clearInterval(timer);
          countEl.textContent = '광고를 끝까지 봤어요! 보상을 받아요.';
          claimBtn.disabled = false;
          claimBtn.classList.add('pulse');
          setTimeout(function () { finish(true); }, 350);
        }, 1000);
        claimBtn.addEventListener('click', function () { finish(true); });
        cancelBtn.addEventListener('click', function () { finish(false); });
      });
    },
    showInterstitial: function (placement, adId) {
      return new Promise(function (resolve) {
        var isDbg = !!CONFIG.debug;
        var tagText = isDbg ? '전면광고 · 테스트 모드' : '광고';
        var screenCopy = isDbg
          ? '전면광고 자리<small>실제 AdMob SDK 미연동</small>'
          : '광고<small>잠시 후 닫을 수 있어요</small>';
        var debugNote = isDbg
          ? '<p class="ad-note">어댑터 교체 지점: js/ads.js (activeAdapter) · ' + adId + '</p>'
          : '';
        var overlay = openOverlay(
          '<div class="ad-tag">' + tagText + '</div>' +
          '<div class="ad-screen big"><div class="ad-orb">' + orbIcon('gSpark') + '</div><div class="ad-copy">' + screenCopy + '</div></div>' +
          '<p class="ad-sub" id="ad-count2">' + CONFIG.interstitialSeconds + '초 뒤 닫혀요</p>' +
          '<div class="ad-actions"><button type="button" class="btn primary" id="ad-close" disabled>닫기</button></div>' +
          debugNote
        );
        var left = CONFIG.interstitialSeconds;
        var btn = overlay.card.querySelector('#ad-close');
        var cnt = overlay.card.querySelector('#ad-count2');
        var timer = setInterval(function () {
          left--;
          if (left > 0) { cnt.textContent = left + '초 뒤 닫혀요'; return; }
          clearInterval(timer);
          btn.disabled = false;
          cnt.textContent = '닫을 수 있어요';
        }, 1000);
        btn.addEventListener('click', function () {
          overlay.close();
          resolve({ shown: true, placement: placement, testMode: true });
        });
      });
    }
  };

  // ════════════════════════════════════════════════════════════════
  // [ADAPTER SWAP POINT — 실 AdMob SDK 교체 지점 1곳]
  // 아래 한 줄을 AdMobAdapter 로 바꾸면 전체 앱의 광고 호출이 전환된다.
  // ════════════════════════════════════════════════════════════════
  var activeAdapter = MockAdsAdapter;
  var initialized = false;

  function isValidAdapter(adapter) {
    return !!(adapter &&
      typeof adapter.init === 'function' &&
      typeof adapter.showRewarded === 'function' &&
      typeof adapter.showInterstitial === 'function');
  }

  function setAdapter(adapter) {
    if (!isValidAdapter(adapter)) throw new Error('Invalid AdsAdapter: init/showRewarded/showInterstitial required');
    activeAdapter = adapter;
    initialized = false;
    CONFIG.testMode = (adapter.name === 'mock');
    return activeAdapter;
  }

  function getAdapter() {
    return activeAdapter;
  }

  function init() {
    if (initialized) return Promise.resolve({ ready: true, adapter: activeAdapter.name || 'custom' });
    initialized = true;
    return Promise.resolve(activeAdapter.init({ adIds: AD_IDS, config: CONFIG }));
  }

  /** 보상형 광고 (기존 시그니처 유지) */
  function showRewarded(placement) {
    return init().then(function () {
      return activeAdapter.showRewarded(placement, AD_IDS.rewarded);
    }).then(function (res) {
      var out = res || { completed: false, placement: placement };
      if (out.completed) session.rewardedShown++;
      return out;
    });
  }

  /** 전면광고 (기존 시그니처 유지 · 스테이지 11+, 3스테이지당 1회) */
  function showInterstitial(placement) {
    session.clearsSinceInterstitial = 0;
    return init().then(function () {
      return activeAdapter.showInterstitial(placement, AD_IDS.interstitial);
    }).then(function (res) {
      var out = res || { shown: false };
      if (out.shown) session.interstitialShown++;
      return out;
    });
  }

  /** 전면광고 노출 여부: 스테이지 11 이상 & 3스테이지마다 */
  function shouldShowInterstitial(stageNo) {
    if (stageNo < CONFIG.interstitialFromStageNo) return false;
    if (session.clearsSinceInterstitial + 1 < CONFIG.interstitialEvery) return false;
    return true;
  }

  function noteClear() { session.clearsSinceInterstitial++; }

  root.StarCatAds = {
    AD_IDS: AD_IDS,
    CONFIG: CONFIG,
    session: session,
    MockAdsAdapter: MockAdsAdapter,
    detectDebug: detectDebug,
    init: init,
    setAdapter: setAdapter,
    getAdapter: getAdapter,
    showRewarded: showRewarded,
    showInterstitial: showInterstitial,
    shouldShowInterstitial: shouldShowInterstitial,
    noteClear: noteClear
  };
})(typeof self !== 'undefined' ? self : this, document);
