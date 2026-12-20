/* StarCat 친구 초대(Referral) 어댑터 (v0.6.0)
 *
 * 서버 검증 엔드포인트 1줄 연결 구조:
 *   - CONFIG.verifyEndpoint 가 빈 문자열('')이면 오프라인/미출시 모드로 동작하며,
 *     클라이언트에서 임의로 하트나 별가루를 지급하지 않는다.
 *   - 초대 코드는 개인정보를 포함하지 않는 무작위 코드(STAR-XXXXXX).
 */
(function (root) {
  'use strict';

  // ════════════════════════════════════════════════════════════════
  // [REFERRAL ENDPOINT SWAP POINT — 서버 검증 엔드포인트 1줄 연결]
  // 예: 'https://api.example.com/starcat/referral/verify'
  // ════════════════════════════════════════════════════════════════
  var CONFIG = {
    verifyEndpoint: ''
  };

  var ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 0/O/1/I 제외
  var CODE_RE = /^STAR-[A-Z0-9]{6}$/;

  function randomByte() {
    try {
      if (root.crypto && root.crypto.getRandomValues) {
        var arr = new Uint8Array(1);
        root.crypto.getRandomValues(arr);
        return arr[0];
      }
    } catch (e) {}
    return Math.floor(Math.random() * 256);
  }

  function generateCode() {
    var out = 'STAR-';
    for (var i = 0; i < 6; i++) {
      out += ALPHABET.charAt(randomByte() % ALPHABET.length);
    }
    return out;
  }

  function normalizeCode(raw) {
    return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
  }

  function isValidCode(raw) {
    return CODE_RE.test(normalizeCode(raw));
  }

  function isConfigured() {
    return !!(CONFIG.verifyEndpoint && String(CONFIG.verifyEndpoint).trim());
  }

  function buildInviteUrl(code, baseHref) {
    var norm = normalizeCode(code);
    var href = baseHref || (root.location && root.location.href) || '';
    if (!href) return '?ref=' + encodeURIComponent(norm);
    var clean = href.split('#')[0].split('?')[0];
    return clean + '?ref=' + encodeURIComponent(norm);
  }

  function readRefFromSearch(search) {
    var s = typeof search === 'string' ? search : ((root.location && root.location.search) || '');
    if (!s) return '';
    var m = s.match(/(?:^\?|&)ref=([^&]+)/i);
    if (!m) return '';
    try {
      var val = normalizeCode(decodeURIComponent(m[1]));
      return isValidCode(val) ? val : '';
    } catch (e) {
      return '';
    }
  }

  function submitCode(myCode, rawFriendCode) {
    var friend = normalizeCode(rawFriendCode);
    var mine = normalizeCode(myCode);
    if (!friend) {
      return Promise.resolve({ ok: false, status: 'empty', rewardGranted: false, message: '친구의 초대 코드를 입력해 주세요. (예: STAR-AB23CD)' });
    }
    if (!isValidCode(friend)) {
      return Promise.resolve({ ok: false, status: 'invalid', rewardGranted: false, message: '초대 코드 형식이 올바르지 않아요. STAR- 뒤 6자리를 확인해 주세요.' });
    }
    if (mine && friend === mine) {
      return Promise.resolve({ ok: false, status: 'self', rewardGranted: false, message: '내 초대 코드는 입력할 수 없어요. 친구에게 받은 코드를 입력해 주세요.' });
    }
    if (!isConfigured()) {
      // 서버 미연결 시 클라이언트 임의 보상(하트/별가루) 지급 절대 금지
      return Promise.resolve({
        ok: false,
        status: 'pending_launch',
        rewardGranted: false,
        code: friend,
        message: '스토어 출시 후 자동 활성화돼요. 입력하신 코드(' + friend + ')는 저장해 두었어요.'
      });
    }
    if (typeof fetch !== 'function') {
      return Promise.resolve({ ok: false, status: 'offline', rewardGranted: false, message: '네트워크 연결 후 다시 시도해 주세요.' });
    }
    return fetch(CONFIG.verifyEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ myCode: mine, friendCode: friend })
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      return {
        ok: !!(data && data.ok),
        status: (data && data.status) || 'verified',
        rewardGranted: !!(data && data.ok && data.rewardGranted),
        code: friend,
        message: (data && data.message) || '초대 코드 확인이 완료되었어요.'
      };
    }).catch(function () {
      return { ok: false, status: 'network_error', rewardGranted: false, message: '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.' };
    });
  }

  root.StarCatReferral = {
    CONFIG: CONFIG,
    generateCode: generateCode,
    normalizeCode: normalizeCode,
    isValidCode: isValidCode,
    isConfigured: isConfigured,
    buildInviteUrl: buildInviteUrl,
    readRefFromSearch: readRefFromSearch,
    submitCode: submitCode
  };
})(typeof self !== 'undefined' ? self : this);
