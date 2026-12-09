'use strict';
/* 조선 가문기 — 흑백 문양(아이콘)
   모두 직접 그린 단색 선 그림이다(24×24, 선 색 = 글자 색). 그림 문자(이모지)는 쓰지 않는다. */
const ICON_PATHS = {
  // 패널(왼쪽 막대)
  me: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-4 3.8-6.2 7.5-6.2s6.7 2.2 7.5 6.2z"/>',
  stock: '<path d="M3 20h18"/><path d="M6 16v-5M6 9V6M5 9h2v2H5zM12 17v-3M12 12V8M11 12h2v2h-2zM18 13V5M17 8h2v4h-2z"/>',
  group: '<path d="M4 20V9l8-5 8 5v11"/><path d="M3 20h18M9 20v-5h6v5M8 11h2M14 11h2"/>',
  region: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  biz: '<path d="M3 20V11l5 3V11l5 3V6h3l1 4h3v10z"/><path d="M3 20h18M7 17h1M11 17h1M15 17h1"/>',
  market: '<path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-3 6h6zM19 7l-3 6h6z"/><circle cx="12" cy="4" r=".9"/>',
  finance: '<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 10v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4M5 14v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4"/>',
  gov: '<path d="M3 9.5L12 4l9 5.5zM4 20h16M5 18h14"/><path d="M6.5 10v7M10 10v7M14 10v7M17.5 10v7"/>',
  trade: '<path d="M3 15h18l-2.5 4.5h-13z"/><path d="M12 4v11M12 5l6 7h-6M12 7l-4 5h4"/>',
  world: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c-3 3-3 14 0 17M12 3.5c3 3 3 14 0 17"/>',
  pop: '<circle cx="8" cy="8.5" r="2.6"/><circle cx="16" cy="8.5" r="2.6"/><path d="M2.5 19c.5-3.3 2.7-5 5.5-5s5 1.7 5.5 5M11.5 16c.9-1.3 2.5-2 4.5-2 2.8 0 5 1.7 5.5 5"/>',
  deal: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 10h7M9 13h7M9 16h3"/><circle cx="16" cy="17.5" r="1.6"/>',
  tech: '<path d="M9.5 3h5M10.5 3v6L5 19a1.3 1.3 0 0 0 1.2 2h11.6a1.3 1.3 0 0 0 1.2-2l-5.5-10V3"/><path d="M7.5 15h9"/>',
  rank: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5"/>',
  log: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3M9 7h6M9 10h6"/>',
  // 지도 보기
  mine: '<path d="M3 20V12l4 2.5V12l4 2.5V12l4 2.5V5h3v15z"/><path d="M3 20h18M15.5 5V3h2v2"/>',
  owner: '<path d="M5 21V3M5 4h12l-2.5 4L17 12H5"/>',
  invest: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  unemp: '<circle cx="10" cy="8" r="3.2"/><path d="M3.5 20c.7-3.7 3.3-5.8 6.5-5.8 1.4 0 2.6.4 3.6 1.1M15 18h6"/>',
  wage: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 8.6c-.6-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.9-2.8 2.2 0 3 5.6 1.6 5.6 4.6 0 1.3-1.2 2.3-2.8 2.3-1.3 0-2.4-.6-2.9-1.6M12 5.5v13"/>',
  infra: '<path d="M8 3L5 21M16 3l3 18M6.6 7h10.8M6 11.5h12M5.3 16h13.4"/>',
  cx: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  land: '<path d="M3 11l9-7 9 7"/><path d="M5.5 9.5V20h13V9.5M10 20v-5.5h4V20"/>',
  res: '<path d="M14.5 4.5l5 5M4 20l9.5-9.5"/><path d="M11 4.5c3-1.5 6-1 8.5 1.5M19.5 13c1.5-3 1-6-1.5-8.5"/><path d="M3 21l3-1.5L4.5 18z"/>',
  outline: '<path d="M4 5h16M4 10h16M4 15h10M4 20h10"/><path d="M17 15l3 2.5-3 2.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  // 위 막대 지표
  cash: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><path d="M12 9.5v5"/>',
  net: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  debt: '<path d="M9 14.5l-2 2a3 3 0 0 1-4.2-4.2l3-3a3 3 0 0 1 4.2 0M15 9.5l2-2a3 3 0 0 1 4.2 4.2l-3 3a3 3 0 0 1-4.2 0M9 15l6-6"/>',
  infl: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  prosper: '<circle cx="12" cy="12" r="3.8"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  purse: '<path d="M4 8h16v12H4z"/><path d="M4 8l3-4h10l3 4M15 13h5v3h-5z"/>',
  worth: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><path d="M5 19h14"/>',
  company: '<path d="M4 21V8h7v13M11 21V3h9v18M3 21h18M7 11h1M7 14h1M7 17h1M14 7h3M14 10h3M14 13h3M14 16h3"/>',

  // 조선 가문기: 패널
  person: '<circle cx="12" cy="7.5" r="3.2"/><path d="M8.5 4.5h7M12 4.5V3"/><path d="M5 21l1.5-6.5c.6-2 3-3.3 5.5-3.3s4.9 1.3 5.5 3.3L19 21z"/><path d="M12 11.2V21"/>',
  fam: '<circle cx="12" cy="5" r="2.2"/><circle cx="6" cy="17" r="2.2"/><circle cx="18" cy="17" r="2.2"/><path d="M12 7.2V11M6 14.8V11h12v3.8"/>',
  estate: '<path d="M3 20h18M3 16c3-1.5 6-1.5 9 0s6 1.5 9 0M3 12c3-1.5 6-1.5 9 0s6 1.5 9 0"/><path d="M7 8V4M7 5.5l-2-1.5M7 5.5l2-1.5M17 8V4M17 5.5l-2-1.5M17 5.5l2-1.5"/>',
  munjung: '<path d="M2.5 10L12 4l9.5 6"/><path d="M5 9v11M19 9v11M3 20h18M9.5 20v-6h5v6"/><path d="M4 10.5c2.5-.5 13.5-.5 16 0"/>',
  court: '<path d="M2 9l10-5 10 5"/><path d="M3.5 9c3 1 14 1 17 0M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 18h18M2 21h20"/>',
  exam: '<path d="M6 3h10l3 3v15H6z"/><path d="M9 8h7M9 11h7M9 14h4"/><path d="M14 17.5l1.6 1.6 3-3.4"/>',
  social: '<path d="M4 21l6.5-6.5"/><path d="M10.5 14.5C12 9 16 5 20.5 3.5 19 8 15 12 10.5 14.5z"/><path d="M13 11l-2-2M3 21h7"/>',
  clans: '<path d="M4 21V6l4-3 4 3v15M12 21V9l4-3 4 3v12M2 21h20"/><path d="M7 10h2M7 14h2M15 12h2M15 16h2"/>',
  // 지도 보기
  do8: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/><path d="M7.5 7.5h0M16.5 16.5h0"/>',
  fac: '<path d="M5 21V3"/><path d="M5 4c3-1.5 5 1.5 8 0s4-1 6 0v8c-2-1-3-1.5-6 0s-5-1.5-8 0"/>',
  war: '<path d="M4 20L18 6M15 4l5 5M6 15l3 3"/><path d="M20 20L6 6M9 4L4 9M18 15l-3 3"/>',
  daedong: '<path d="M5 9h14l-1.5 11h-11z"/><path d="M8 9c0-3 1.8-5 4-5s4 2 4 5"/><path d="M9 14h6"/>',
  price: '<path d="M3 12l9-9 9 9-9 9z"/><circle cx="12" cy="12" r="2.5"/>',
  // 위 막대
  rice: '<path d="M5 20h14l-1-9H6z"/><path d="M6 11c1-4 3.5-6 6-6s5 2 6 6"/><path d="M9 15h6"/>',
  pres: '<path d="M12 3l2.4 5 5.6.8-4 4 1 5.6-5-2.7-5 2.7 1-5.6-4-4 5.6-.8z"/>',
  mood: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2M9 9.5h0M15 9.5h0"/>',
  king: '<path d="M3 18l2-10 4.5 4L12 5l2.5 7L19 8l2 10z"/><path d="M3 21h18"/>',
  // 지도 표식
  m_home: '<path d="M2 11L12 4l10 7"/><path d="M3.5 10.5c3-1 14-1 17 0M6 11v9h12v-9M10 20v-5h4v5"/>',
  m_field: '<path d="M3 6h18v14H3z"/><path d="M3 13h18M12 6v14"/>',
  m_shrine: '<path d="M2 10l10-6 10 6"/><path d="M5 10v10h14V10M3 20h18M10 20v-5h4v5M9 13h6"/>',
  m_academy: '<path d="M3 5h8c.6 0 1 .4 1 1v14c0-.6-.4-1-1-1H3zM21 5h-8c-.6 0-1 .4-1 1v14c0-.6.4-1 1-1h8z"/>',
  m_office: '<path d="M4 4h16v6H4z"/><path d="M8 10v10M16 10v10M5 20h14M9.5 7h5"/>',
  m_shop: '<path d="M3 9l2-5h14l2 5"/><path d="M3 9c0 1.5 1.3 2.5 3 2.5s3-1 3-2.5c0 1.5 1.3 2.5 3 2.5s3-1 3-2.5c0 1.5 1.3 2.5 3 2.5s3-1 3-2.5M5 11.5V20h14v-8.5M10 20v-5h4v5"/>',
  m_war: '<path d="M4 20L18 6M15 4l5 5M6 15l3 3"/><path d="M20 20L6 6M9 4L4 9M18 15l-3 3"/>',
  m_palace: '<path d="M2 9l10-5 10 5"/><path d="M4 9c4 1.5 12 1.5 16 0M5 10v9M19 10v9M9 10v9M15 10v9M3 19h18M3 21h18"/>',
  m_clan: '<path d="M6 3v18M6 4h12l-3 4 3 4H6"/>',
  m_exile: '<path d="M12 3v18M5 7h14M7 7l-2.5 6h5zM17 7l-2.5 6h5z"/>',
  // 기타
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  home: '<path d="M4 4h6M4 4v6M20 4h-6M20 4v6M4 20h6M4 20v-6M20 20h-6M20 20v-6"/>',
  expand: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>'
};
// ico('cash') → 인라인 SVG 문자열. cls로 크기·색을 덧붙인다.
function ico(k, cls) {
  const p = ICON_PATHS[k];
  if (!p) return '';
  return `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${p}</svg>`;
}
