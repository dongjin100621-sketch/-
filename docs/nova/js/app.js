'use strict';
/* 노바 — 시작 */
(() => {
  const vh = () => document.documentElement.style.setProperty('--vh', innerHeight * 0.01 + 'px');
  vh(); addEventListener('resize', vh);
  APP.title();
})();
