'use strict';
/* 기원 — 시작: 저장이 있으면 제목 화면에서 이어하기를 권하고, 없으면 바로 제목 화면 */
(() => {
  O.title();
  // 화면 크기가 바뀌면 캔버스는 다음 그리기에서 맞춰진다. 모바일 주소창 높이 보정
  const vh = () => document.documentElement.style.setProperty('--vh', innerHeight * 0.01 + 'px');
  vh(); addEventListener('resize', vh);
})();
