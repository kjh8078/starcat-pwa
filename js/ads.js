/* StarCat 광고 자리 (목업) — 실제 AdMob SDK는 아직 연결되어 있지 않습니다.
 *
 * 배포(2주차) 시 교체 지점:
 *   1) Capacitor 도입:  npm i @capacitor/core @capacitor/android @capacitor-community/admob
 *   2) showRewarded(placement)  → AdMob.showRewardVideoAd({ adId: AD_IDS.rewarded })
 *   3) showInterstitial(place)  → AdMob.showInterstitial({ adId: AD_IDS.interstitial })
 *   4) 최초 실행 시 UMP 동의:  AdMob.requestConsentInfo() → AdMob.showConsentForm()
 *   5) 광고 정책: 첫 세션 전면 0회, 스테이지 11부터, 3스테이지당 최대 1회, 플레이 중 배너 금지
 * 이 파일의 공개 함수 시그니처(Promise)를 그대로 유지하면 app.js는 수정 없이 교체된다.
 */
(function (root, doc) {
  'use strict';

  var AD_IDS = { rewarded: 'ca-app-pub-3940256099942544/5224354917', interstitial: 'ca-app-pub-3940256099942544/1033173712' }; // Google 공식 테스트 광고 ID (미연동)
  var CONFIG = {
    testMode: true,
    rewardedSeconds: 3,
    interstitialSeconds: 2,
    interstitialFromStageNo: 11, // Lv11 이후부터
    interstitialEvery: 3        // 3스테이지당 1회 상한
  };

  var session = { rewardedShown: 0, interstitialShown: 0, clearsSinceInterstitial: 99 };

  function el(tag, cls, html) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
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

  /** 보상형 광고 목업: 3초 카운트다운 후 "보상 받기" 활성화 → {completed:true} */
  function showRewarded(placement) {
    return new Promise(function (resolve) {
      var label = placement === 'hint' ? '힌트 1개' : placement === 'dust2x' ? '별가루 2배' : '보상';
      var overlay = openOverlay(
        '<div class="ad-tag">광고 · 테스트 모드</div>' +
        '<div class="ad-screen"><div class="ad-orb">★</div><div class="ad-copy">보상형 광고 자리<small>실제 AdMob SDK 미연동</small></div></div>' +
        '<h3 class="ad-title">' + label + ' 받으려면 광고를 봐요</h3>' +
        '<p class="ad-sub" id="ad-count">광고 시청 중… ' + CONFIG.rewardedSeconds + '초</p>' +
        '<div class="ad-actions">' +
        '<button type="button" class="btn ghost" id="ad-cancel" disabled>그만두기</button>' +
        '<button type="button" class="btn primary" id="ad-claim" disabled>보상 받기</button>' +
        '</div>' +
        '<p class="ad-note">교체 지점: js/ads.js → AdMob.showRewardVideoAd() · ' + AD_IDS.rewarded + '</p>'
      );
      var left = CONFIG.rewardedSeconds, done = false;
      var countEl = overlay.card.querySelector('#ad-count');
      var claimBtn = overlay.card.querySelector('#ad-claim');
      var cancelBtn = overlay.card.querySelector('#ad-cancel');
      cancelBtn.disabled = false;
      function finish(completed) {
        if (done) return; done = true;
        clearInterval(timer);
        overlay.close();
        if (completed) session.rewardedShown++;
        resolve({ completed: completed, placement: placement, testMode: true });
      }
      var timer = setInterval(function () {
        left--;
        if (left > 0) { countEl.textContent = '광고 시청 중… ' + left + '초'; return; }
        clearInterval(timer);
        countEl.textContent = '광고를 끝까지 봤어요! 보상을 받아요.';
        claimBtn.disabled = false;
        claimBtn.classList.add('pulse');
        // 카운트다운이 끝나면 자동 지급 (테스트 편의)
        setTimeout(function () { finish(true); }, 350);
      }, 1000);
      claimBtn.addEventListener('click', function () { finish(true); });
      cancelBtn.addEventListener('click', function () { finish(false); });
    });
  }

  /** 전면광고 목업 (스테이지 11+, 3스테이지당 1회) */
  function showInterstitial(placement) {
    session.clearsSinceInterstitial = 0;
    return new Promise(function (resolve) {
      var overlay = openOverlay(
        '<div class="ad-tag">전면광고 · 테스트 모드</div>' +
        '<div class="ad-screen big"><div class="ad-orb">🌙</div><div class="ad-copy">전면광고 자리<small>실제 AdMob SDK 미연동</small></div></div>' +
        '<p class="ad-sub" id="ad-count2">' + CONFIG.interstitialSeconds + '초 뒤 닫혀요</p>' +
        '<div class="ad-actions"><button type="button" class="btn primary" id="ad-close" disabled>닫기</button></div>' +
        '<p class="ad-note">교체 지점: js/ads.js → AdMob.showInterstitial() · ' + AD_IDS.interstitial + '</p>'
      );
      var left = CONFIG.interstitialSeconds;
      var btn = overlay.card.querySelector('#ad-close');
      var cnt = overlay.card.querySelector('#ad-count2');
      var timer = setInterval(function () {
        left--;
        if (left > 0) { cnt.textContent = left + '초 뒤 닫혀요'; return; }
        clearInterval(timer); btn.disabled = false; cnt.textContent = '닫을 수 있어요';
      }, 1000);
      btn.addEventListener('click', function () { overlay.close(); session.interstitialShown++; resolve({ shown: true }); });
    });
  }

  /** 전면광고 노출 여부: 스테이지 11 이상 & 3스테이지마다 & 첫 세션 아님 */
  function shouldShowInterstitial(stageNo) {
    if (stageNo < CONFIG.interstitialFromStageNo) return false;
    if (session.clearsSinceInterstitial + 1 < CONFIG.interstitialEvery) return false;
    return true;
  }
  function noteClear() { session.clearsSinceInterstitial++; }

  root.StarCatAds = {
    AD_IDS: AD_IDS, CONFIG: CONFIG, session: session,
    showRewarded: showRewarded,
    showInterstitial: showInterstitial,
    shouldShowInterstitial: shouldShowInterstitial,
    noteClear: noteClear
  };
})(typeof self !== 'undefined' ? self : this, document);
