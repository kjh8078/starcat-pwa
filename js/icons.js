/* 스타캣 StarCat — 인라인 SVG 아이콘 세트 (v0.4.0)
 * 기본 이모지 대신 밤하늘 보라 배경 위 골드(#FFD86B)/크림(#FFF6E3) 톤으로 통일.
 * 사용: StarCatIcons.svg('heart') → <svg class="sc-icon">…</svg> 문자열
 * 정적 HTML에서는 <span data-ico="heart"></span> 슬롯을 app.js가 채운다. */
(function () {
  'use strict';
  var G = '#FFD86B', C = '#FFF6E3', P = '#8FE3C0', R = '#FF8FA8';
  var PATHS = {
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="' + G + '" stroke-width="1.8"/><path d="M3.5 9.5h17" stroke="' + G + '" stroke-width="1.8"/><path d="M8 3v4M16 3v4" stroke="' + C + '" stroke-width="2" stroke-linecap="round"/><circle cx="8.2" cy="13.4" r="1.25" fill="' + G + '"/><circle cx="12" cy="13.4" r="1.25" fill="' + C + '"/><circle cx="15.8" cy="13.4" r="1.25" fill="' + G + '"/><circle cx="8.2" cy="17" r="1.25" fill="' + C + '"/><circle cx="12" cy="17" r="1.25" fill="' + G + '"/>',
    flame: '<path d="M12 2.8c.6 3.4-1 4.9-2.3 6.3C8.3 10.6 7 12 7 14.2A5 5 0 0 0 17 14.2c0-1.5-.7-2.8-1.5-4-.3 1-.9 1.7-1.8 2.1.4-3.1-.3-6.6-1.7-9.5Z" fill="' + G + '"/><path d="M12 21.2a3 3 0 0 1-3-3c0-1.8 1.5-2.7 3-4.4 1.5 1.7 3 2.6 3 4.4a3 3 0 0 1-3 3Z" fill="#FF9A5C"/>',
    paw: '<ellipse cx="12" cy="15.6" rx="4.6" ry="3.8" fill="' + G + '"/><ellipse cx="5.4" cy="10.6" rx="1.9" ry="2.5" transform="rotate(-18 5.4 10.6)" fill="' + C + '"/><ellipse cx="9.2" cy="7.6" rx="2" ry="2.7" transform="rotate(-6 9.2 7.6)" fill="' + G + '"/><ellipse cx="14.8" cy="7.6" rx="2" ry="2.7" transform="rotate(6 14.8 7.6)" fill="' + G + '"/><ellipse cx="18.6" cy="10.6" rx="1.9" ry="2.5" transform="rotate(18 18.6 10.6)" fill="' + C + '"/>',
    map: '<path d="M8.5 4 3 6v14l5.5-2 7 2L21 18V4l-5.5 2-7-2Z" fill="none" stroke="' + G + '" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 4v14M15.5 6v14" stroke="' + G + '" stroke-width="1.5"/><path d="M12 9.2l.9 1.9 2.1.3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1L9 11.4l2.1-.3Z" fill="' + C + '"/>',
    cat: '<path d="M5.5 4.5 4 10.2A8.4 8.4 0 1 0 20 10.2L18.5 4.5 13.8 7a8.6 8.6 0 0 0-7.6 0Z" fill="none" stroke="' + G + '" stroke-width="1.8" stroke-linejoin="round"/><circle cx="9" cy="13.4" r="1.15" fill="' + C + '"/><circle cx="15" cy="13.4" r="1.15" fill="' + C + '"/><path d="M11 16.4h2l-1 1.3Z" fill="' + R + '"/><path d="M3.5 15.5h3.4M17.1 15.5h3.4" stroke="' + C + '" stroke-width="1.4" stroke-linecap="round"/>',
    moon: '<path d="M19.5 15.5A8.6 8.6 0 1 1 8.5 4.5a7 7 0 0 0 11 11Z" fill="' + G + '"/><path d="M18.6 3.6l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7Z" fill="' + C + '"/>',
    halfMoon: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="' + G + '" stroke-width="1.8"/><path d="M12 3.6a8.4 8.4 0 0 1 0 16.8Z" fill="' + G + '"/><circle cx="8.6" cy="9.4" r="1.1" fill="' + C + '" opacity=".75"/><circle cx="7.6" cy="14.6" r=".85" fill="' + C + '" opacity=".6"/>',
    fullMoon: '<circle cx="12" cy="12" r="8.6" fill="' + G + '"/><circle cx="9" cy="9.4" r="1.7" fill="#E9B94E"/><circle cx="15.2" cy="13.8" r="2.2" fill="#E9B94E"/><circle cx="10.6" cy="16.4" r="1.15" fill="#E9B94E"/><circle cx="16.4" cy="7.8" r="1" fill="#E9B94E"/>',
    galaxy: '<path d="M12 12c2.8-.4 4.6-2 4.4-4-.2-1.7-2-2.6-3.8-2C9.9 6.9 8.8 9.4 10 11.4c1.5 2.5 5.4 3 8.4 1.4" fill="none" stroke="' + G + '" stroke-width="1.8" stroke-linecap="round"/><path d="M12 12c-2.8.4-4.6 2-4.4 4 .2 1.7 2 2.6 3.8 2 2.7-.9 3.8-3.4 2.6-5.4" fill="none" stroke="' + P + '" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="1.7" fill="' + C + '"/><circle cx="5" cy="5.4" r="1" fill="' + C + '"/><circle cx="19.4" cy="18.6" r="1" fill="' + G + '"/><circle cx="20" cy="5" r=".8" fill="' + P + '"/>',
    sound: '<path d="M4 9.5v5h3.4L12.5 19V5L7.4 9.5Z" fill="' + G + '"/><path d="M15.4 9.2a4.2 4.2 0 0 1 0 5.6M17.8 6.8a7.6 7.6 0 0 1 0 10.4" fill="none" stroke="' + C + '" stroke-width="1.8" stroke-linecap="round"/>',
    soundOff: '<path d="M4 9.5v5h3.4L12.5 19V5L7.4 9.5Z" fill="' + C + '" opacity=".72"/><path d="m15.6 9.6 5 5m0-5-5 5" stroke="' + R + '" stroke-width="2" stroke-linecap="round"/>',
    star: '<path d="M12 2.9l2.7 5.7 6.2.8-4.5 4.3 1.1 6.2L12 17l-5.5 2.9 1.1-6.2L3.1 9.4l6.2-.8Z" fill="' + G + '"/>',
    sparkle: '<path d="M11 3l1.5 5.6L18 10l-5.5 1.4L11 17l-1.5-5.6L4 10l5.5-1.4Z" fill="' + G + '"/><path d="M18.4 14.6l.8 2.7 2.7.8-2.7.8-.8 2.7-.8-2.7-2.7-.8 2.7-.8Z" fill="' + C + '"/><circle cx="5.4" cy="18.6" r="1.15" fill="' + P + '"/>',
    heart: '<path d="M12 20.4S3.8 15.3 3.8 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.2 2.9c0 5.7-8.2 10.8-8.2 10.8Z" fill="' + R + '"/><path d="M7.2 8.2a2.5 2.5 0 0 1 1.9-.6" fill="none" stroke="#FFF" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>',
    heartOff: '<path d="M12 20.4S3.8 15.3 3.8 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.2 2.9c0 5.7-8.2 10.8-8.2 10.8Z" fill="none" stroke="' + C + '" stroke-width="1.8" opacity=".62"/><path d="M12 6.7l-1.6 4 2.4 2-1.8 4.2" fill="none" stroke="' + C + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".62"/>',
    bulb: '<path d="M12 3a6.2 6.2 0 0 1 3.4 11.3c-.6.5-1 1.1-1.1 2h-4.6c-.1-.9-.5-1.5-1.1-2A6.2 6.2 0 0 1 12 3Z" fill="' + G + '"/><path d="M9.7 19.4h4.6M10.4 21.8h3.2" stroke="' + C + '" stroke-width="1.9" stroke-linecap="round"/><path d="M12 7.2l.9 2 2.2.3-1.6 1.5.4 2.2-1.9-1.1-1.9 1.1.4-2.2-1.6-1.5 2.2-.3Z" fill="#FFF6E3"/>',
    zoom: '<circle cx="10.6" cy="10.6" r="6.4" fill="none" stroke="' + G + '" stroke-width="2"/><path d="m15.4 15.4 5.2 5.2" stroke="' + C + '" stroke-width="2.4" stroke-linecap="round"/><path d="M10.6 7.6v6M7.6 10.6h6" stroke="' + G + '" stroke-width="1.8" stroke-linecap="round"/>',
    save: '<path d="M5 3.5h11L20.5 8v12.5h-15.5Z" fill="none" stroke="' + G + '" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 3.5v5h8v-5M8 20.5v-6.5h8v6.5" fill="none" stroke="' + C + '" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="17.2" r="1.1" fill="' + G + '"/>',
    lock: '<rect x="5" y="10.4" width="14" height="10" rx="2.4" fill="' + G + '"/><path d="M8.2 10.4V7.8a3.8 3.8 0 0 1 7.6 0v2.6" fill="none" stroke="' + C + '" stroke-width="2"/><circle cx="12" cy="14.8" r="1.6" fill="#2B2440"/><path d="M12 15.8v2" stroke="#2B2440" stroke-width="1.8" stroke-linecap="round"/>'
  };
  function svg(name, cls) {
    var body = PATHS[name] || PATHS.star;
    return '<svg class="sc-icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  window.StarCatIcons = { svg: svg, names: Object.keys(PATHS) };
})();
