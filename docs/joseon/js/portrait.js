'use strict';
/* 조선 가문기 — 인물 초상(img/*.webp, tools/joseon_portraits.py가 ComfyUI로 만든다)
   인물은 무작위로 태어나므로 성별·나이·신분으로 초상을 고른다. 얼굴 번호(0~2)는 인물 id로 정해져
   나이가 들거나 벼슬을 해도 바뀌지 않는다. 저장 자료에는 아무것도 더하지 않는다. */
const PT_FACES = 3;
const ptFace = c => (parseInt(String(c.id).replace(/\D/g, ''), 10) || 0) % PT_FACES;
function portraitKey(S, c) {
  const a = ageOf(S, c), v = ptFace(c), st = a < 35 ? 'y' : a < 55 ? 'm' : 'o';
  if (a < 6) return c.sex === 'f' ? 'f_baby' : 'm_baby';
  if (c.sex === 'f') {
    if (a < 16) return 'f_child' + v;
    if (c.gi && !c.cheop && a >= 19 && a < 55) return 'f_gi' + v;
    return c.sp || c.cheop || a >= 35 ? `f_wife_${st}${v}` : 'f_maid' + v;
  }
  if (a < 16) return 'm_child' + v;
  // 벼슬아치 차림: 벼슬이 있거나, 품계만 있는 명문가 인물(np). 유배 중이거나 갑오개혁(1894) 뒤에는 선비 차림
  const o = c.off && OFF[c.off], exiled = c.ex && S.t < c.ex;
  if (!exiled && yearF(S) < 1895 && (o || (c.np && c.rank))) return o && o.type === 'mu' && a < 55 ? 'm_mu' + v : `m_gwan_${st}${v}`;
  return `m_seon_${st}${v}`;
}
const portraitSrc = (S, c) => `img/${portraitKey(S, c)}.webp`;
// 큰 초상(인물 탭·사건 창)
function portraitImg(S, c, cls) {
  return c ? `<img class="pt ${cls || ''}" src="${portraitSrc(S, c)}" width="416" height="608" decoding="sync" alt="${esc(fullName(S, c))} 초상">` : '';
}
// 작은 얼굴(표). 이름이 바로 옆에 있으므로 화면 낭독기에는 숨긴다
function portraitFace(S, c) {
  if (!c) return '';
  const k = portraitKey(S, c);
  return `<span class="pt-face${k === 'm_baby' ? ' low' : /^m_(seon|gwan|mu)/.test(k) ? ' hat' : ''}" style="background-image:url(img/${k}.webp)" aria-hidden="true"></span>`;
}
// 사건의 주인공(없으면 null)
function eventChar(S, q) {
  const c = S.chars[q.k === 'succ' ? q.nw : q.e === 'giKid' ? q.g : q.c];
  return c && isAlive(c) ? c : null;
}
