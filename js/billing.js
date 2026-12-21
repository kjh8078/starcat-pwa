/* StarCat 인앱 결제(Google Play Billing / Digital Goods API) 어댑터 (v0.6.2)
 *
 * BillingAdapter 인터페이스 규격:
 *   {
 *     name: string,
 *     live: boolean, // true인 실결제 어댑터만 결제 완료 처리 허용
 *     init: function (products) → Promise<{ ready: boolean, available: boolean, adapter: string }>,
 *     listProducts: function () → Promise<Array<Product>>,
 *     purchase: function (productId) → Promise<{ ok: boolean, verified?: boolean, status: string, productId: string, message: string }>,
 *     restore: function () → Promise<{ ok: boolean, status: string, restored: Array<string>, message: string }>
 *   }
 *
 * 실 Google Play Billing (TWA Digital Goods API) 연동 시:
 *   1) window.getDigitalGoodsService('https://play.google.com/billing') 기반 PlayBillingAdapter 작성
 *   2) 아래 [BILLING ADAPTER SWAP POINT] 1곳만 StubBillingAdapter → PlayBillingAdapter 로 교체
 *      (또는 StarCatBilling.setAdapter(PlayBillingAdapter) 호출)
 *   3) 웹/테스트 환경(StubBillingAdapter)에서는 절대 가짜 결제 성공(ok: true)을 반환하지 않는다.
 */
(function (root) {
  'use strict';

  var JOSA_PAIRS = {
    '은/는': ['은', '는'],
    '이/가': ['이', '가'],
    '을/를': ['을', '를'],
    '와/과': ['과', '와'],
    '과/와': ['과', '와']
  };

  function josa(word, pair) {
    var s = String(word || '').replace(/[\s」』"'”’)\]]+$/g, '');
    var hasBatchim = false;
    if (s.length > 0) {
      var code = s.charCodeAt(s.length - 1);
      if (code >= 0xAC00 && code <= 0xD7A3) {
        hasBatchim = ((code - 0xAC00) % 28) !== 0;
      }
    }
    var forms = JOSA_PAIRS[pair];
    if (!forms) {
      var parts = String(pair || '').split('/');
      forms = [parts[0] || '', parts[1] || parts[0] || ''];
    }
    return hasBatchim ? forms[0] : forms[1];
  }

  var PRODUCTS = [
    {
      id: 'no_ads',
      sku: 'starcat_no_ads',
      type: 'non_consumable',
      icon: 'star',
      name: '광고 제거',
      desc: '보상형 광고 시청 없이 하트·별가루 보상을 바로 받을 수 있어요. (비소모성 · 1회 구매)',
      priceText: '출시 준비 중'
    },
    {
      id: 'starter_pack',
      sku: 'starcat_starter_pack',
      type: 'one_time',
      icon: 'gift',
      name: '아린 스타터 팩',
      desc: '별가루 300 + 달빛 돋보기·아린의 방울·별의 나침반 각 ×2 (계정당 1회)',
      priceText: '출시 준비 중'
    },
    {
      id: 'dust_pouch',
      sku: 'starcat_dust_pouch',
      type: 'consumable',
      icon: 'sparkle',
      name: '별가루 주머니',
      desc: '별가루 150을 즉시 채워 드려요.',
      priceText: '출시 준비 중'
    }
  ];

  function cloneProducts(list) {
    return (list || PRODUCTS).map(function (p) {
      return {
        id: p.id, sku: p.sku, type: p.type, icon: p.icon,
        name: p.name, desc: p.desc, priceText: p.priceText
      };
    });
  }

  function findProduct(productId) {
    for (var i = 0; i < PRODUCTS.length; i++) {
      if (PRODUCTS[i].id === productId) return PRODUCTS[i];
    }
    return null;
  }

  // ── 기본 어댑터: 웹/테스트 스텁 (가짜 결제 성공 절대 금지) ──
  var StubBillingAdapter = {
    name: 'stub',
    live: false,
    init: function () {
      return Promise.resolve({ ready: false, available: false, adapter: 'stub' });
    },
    listProducts: function () {
      return Promise.resolve(cloneProducts(PRODUCTS));
    },
    purchase: function (productId) {
      var prod = findProduct(productId);
      return Promise.resolve({
        ok: false,
        verified: false,
        status: 'unavailable',
        productId: productId,
        message: (prod ? '「' + prod.name + '」' + josa(prod.name, '은/는') + ' ' : '스토어 상품은 ') + '출시 준비 중이에요. Google Play 출시 후 구매할 수 있어요.'
      });
    },
    restore: function () {
      return Promise.resolve({
        ok: false,
        status: 'unavailable',
        restored: [],
        message: '구매 복원은 Google Play 출시 후 스토어 계정과 연동되어 활성화돼요.'
      });
    }
  };

  // ════════════════════════════════════════════════════════════════
  // [BILLING ADAPTER SWAP POINT — 실 Google Play Billing 교체 지점 1곳]
  // 아래 한 줄을 PlayBillingAdapter(Digital Goods API)로 바꾸면 전체 결제가 전환된다.
  // ════════════════════════════════════════════════════════════════
  var activeAdapter = StubBillingAdapter;
  var initialized = false;

  function isValidAdapter(adapter) {
    return !!(adapter &&
      typeof adapter.init === 'function' &&
      typeof adapter.listProducts === 'function' &&
      typeof adapter.purchase === 'function' &&
      typeof adapter.restore === 'function');
  }

  function setAdapter(adapter) {
    if (!isValidAdapter(adapter)) throw new Error('Invalid BillingAdapter: init/listProducts/purchase/restore required');
    activeAdapter = adapter;
    initialized = false;
    return activeAdapter;
  }

  function getAdapter() { return activeAdapter; }
  function isLive() { return !!(activeAdapter && activeAdapter.live === true && activeAdapter !== StubBillingAdapter); }

  function init() {
    if (initialized) return Promise.resolve({ ready: isLive(), available: isLive(), adapter: activeAdapter.name || 'custom' });
    initialized = true;
    return Promise.resolve(activeAdapter.init(cloneProducts(PRODUCTS)));
  }

  function listProducts() {
    return init().then(function () { return activeAdapter.listProducts(); });
  }

  function purchase(productId) {
    if (!findProduct(productId)) {
      return Promise.resolve({ ok: false, verified: false, status: 'unknown_product', productId: productId, message: '알 수 없는 상품이에요.' });
    }
    return init().then(function () { return activeAdapter.purchase(productId); }).then(function (res) {
      // 스텁 어댑터에서는 어떤 경우에도 ok:true / verified:true 를 허용하지 않음
      if (!isLive()) {
        return {
          ok: false,
          verified: false,
          status: (res && res.status) || 'unavailable',
          productId: productId,
          message: (res && res.message) || '출시 준비 중이에요. Google Play 출시 후 구매할 수 있어요.'
        };
      }
      return res || { ok: false, verified: false, status: 'failed', productId: productId, message: '결제를 완료하지 못했어요.' };
    });
  }

  function restore() {
    return init().then(function () { return activeAdapter.restore(); }).then(function (res) {
      if (!isLive()) {
        return {
          ok: false,
          status: (res && res.status) || 'unavailable',
          restored: [],
          message: (res && res.message) || '구매 복원은 Google Play 출시 후 활성화돼요.'
        };
      }
      return res || { ok: false, status: 'failed', restored: [], message: '구매 복원에 실패했어요.' };
    });
  }

  root.StarCatJosa = josa;
  root.StarCatBilling = {
    PRODUCTS: PRODUCTS,
    StubBillingAdapter: StubBillingAdapter,
    josa: josa,
    init: init,
    setAdapter: setAdapter,
    getAdapter: getAdapter,
    isLive: isLive,
    listProducts: listProducts,
    purchase: purchase,
    restore: restore
  };
})(typeof self !== 'undefined' ? self : this);
