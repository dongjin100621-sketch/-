/* 변경의 불씨 — 화면 확장(5판): 동물·죄수 — 짐승 살펴보기 창, 동물 관리 탭, 처형·몸값 버튼, 경고 */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI, esc = G.esc, barH = UI.barH;
const first = n => String(n || '').split(' ')[0];
const SEX = { f: '♀', m: '♂' };
const HOWN = { milk: '젖 짜기', shear: '털 깎기', lay: '알 낳기', shed: '저절로 떨어짐' };

function trainRows(p, K) {
  if (!K.trn) return '<p class="small dim">이 짐승은 훈련할 수 없습니다.</p>';
  return `<table class="small trn">${G.TRAIN.map(t => {
    if (!G.canTrain(K, t.k)) return `<tr class="dim"><td>${t.name}</td><td colspan="2">배울 수 없음</td></tr>`;
    const n = (p.tr && p.tr[t.k]) || 0, on = !!(p.trW && p.trW[t.k]);
    return `<tr title="${esc(t.desc)}"><td><label class="chk"><input type="checkbox" data-a="trw" data-v="${p.id}:${t.k}" ${on ? 'checked' : ''}>${t.name}</label></td><td style="width:90px">${barH(n / t.steps, n >= t.steps ? 'good' : '')}</td><td>${n}/${t.steps}</td></tr>`;
  }).join('')}</table>`;
}
function masterSel(p) {
  return `<select data-a="pmaster" data-v="${p.id}"><option value="">주인 없음</option>${G.colonists().map(c => `<option value="${c.id}" ${p.master === c.id ? 'selected' : ''}>${esc(first(c.name))}${p.bond === c.id ? ' ❤' : ''}</option>`).join('')}</select>`;
}
function petPanel(p) {
  const S = G.S, K = G.KINDS[p.kind];
  let h = `<p class="small">${p.pname ? '이름: <b>' + esc(p.pname) + '</b> · ' : ''}${SEX[p.asex] || ''} ${p.grow != null ? `새끼 (자람 ${Math.round(p.grow * 100)}%)` : '어른'}${p.bond ? ` · <span class="good">❤ ${esc(first((G.pawn(p.bond) || {}).name))}과(와) 유대</span>` : ''}</p>`;
  h += `<div class="need"><span>배부름</span>${barH(p.food || 0, p.food < 0.2 ? 'bad' : '')}<b>${Math.round((p.food || 0) * 100)}%</b></div>`;
  if (K.prod) {
    const can = p.grow == null && (K.prod.how !== 'milk' || p.asex === 'f');
    h += can ? `<div class="need"><span>${esc(G.ITEM[K.prod.t].name)}</span>${barH(p.full || 0, 'good')}<b>${Math.round((p.full || 0) * 100)}%</b></div><p class="small dim">${HOWN[K.prod.how] || ''}${K.prod.how === 'milk' || K.prod.how === 'shear' ? ' — 사육 담당이 거둡니다' : ''}</p>`
      : `<p class="small dim">${esc(G.ITEM[K.prod.t].name)}: ${p.grow != null ? '다 자라면' : '암컷만'} 나옵니다.</p>`;
  }
  if (p.preg) h += `<p class="small good">임신 중 — ${Math.max(0, (p.preg.due - S.tick) / G.DAY).toFixed(1)}일 뒤 출산</p>`;
  h += `<h4>훈련</h4>${trainRows(p, K)}`;
  h += `<div class="row">주인 ${masterSel(p)}<label class="chk"><input type="checkbox" data-a="pfollow" data-v="${p.id}" ${p.follow !== false ? 'checked' : ''}>소집 시 따라감</label></div>`;
  h += `<div class="row"><label class="chk"><input type="checkbox" data-a="pbreed" data-v="${p.id}" ${!p.noBreed ? 'checked' : ''}>번식</label>
    <select data-a="parea" data-v="${p.id}"><option value="0" ${!p.area ? 'selected' : ''}>어디든</option><option value="-1" ${p.area === -1 ? 'selected' : ''}>집 구역</option>${S.areas.map(a => `<option value="${a.id}" ${p.area === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
    <button class="btn sm ${S.huntSet[p.id] ? 'danger' : ''}" data-a="slaughter" data-v="${p.id}">${S.huntSet[p.id] ? '도살 취소' : '🔪 도살'}</button></div>`;
  h += `<p class="small dim">${K.guard ? '타고난 경비 짐승입니다. ' : ''}${K.eats === 'meat' ? '고기·달걀·사체를 먹습니다.' : '풀을 뜯고, 겨울에는 건초·곡물·채소를 먹습니다.'}</p>`;
  return h;
}
const _extra = UI.extraPawn;
UI.extraPawn = function (p) {
  const S = G.S, K = G.KINDS[p.kind];
  if (p.fac === 'pet') return petPanel(p);
  let h = _extra(p);
  if (p.fac === 'wild' && K.req && !S.research.done[K.req]) h += `<p class="small warn">환수입니다. 길들이려면 「${esc(G.RESEARCH[K.req].name)}」 연구가 필요합니다.</p>`;
  if (p.fac === 'wild' && K.animal) h += `<p class="small dim">${SEX[p.asex] || ''}${K.trn ? ' · 훈련 ' + ['', '복종', '복종·경비·구조', '모든 기술'][K.trn] : ''}</p>`;
  if (p.fac === 'prisoner') {
    const F = p.fid && G.fac(p.fid);
    h += `<div class="row"><button class="btn sm ${p.pmode === 'execute' ? 'danger' : ''}" data-a="pmode" data-v="${p.id}:execute">⚔ 처형</button>${F && K.humanoid ? `<button class="btn sm" data-a="ransom-ask" data-v="${p.id}">💰 몸값 요구 (약 ${G.ransomOf(p)})</button>` : ''}</div>`;
    if (p.pmode === 'execute') h += '<p class="small bad">교도 담당이 처형합니다. 모두의 기분이 나빠지고, 소속 세력의 호의가 크게 떨어집니다.</p>';
    if (F && p.ransomAt && p.ransomAt > S.tick) h += `<p class="small dim">다음 몸값 제안까지 약 ${((p.ransomAt - S.tick) / G.DAY).toFixed(1)}일</p>`;
    h += '<p class="small dim">기분이 나쁘고 저항이 남은 죄수는 탈옥을 꾀합니다.</p>';
  }
  return h;
};

/* 일 창: 동물 관리 */
UI.WTABS.push({
  k: 'pets', name: '동물',
  fn() {
    const S = G.S, pets = S.pawns.filter(p => p.fac === 'pet' && !p.dead);
    if (!pets.length) return '<h2>동물</h2><p class="dim">길들인 짐승이 없습니다. 들짐승을 선택해 「길들이기 지정」을 하세요.</p>';
    const cnt = {}; for (const p of pets) cnt[p.kind] = (cnt[p.kind] || 0) + 1;
    let h = `<h2>동물 (${pets.length})</h2><p class="small dim">${Object.entries(cnt).map(([k, n]) => esc(G.KINDS[k].name) + ' ' + n).join(' · ')} — 칸을 누르면 훈련을 켜고 끕니다. 숫자는 훈련 단계입니다.</p>
      <div class="wtab"><table><tr><th></th><th>배</th>${G.TRAIN.map(t => `<th title="${esc(t.desc)}">${t.name}</th>`).join('')}<th>주인</th><th>번식</th><th>구역</th></tr>`;
    pets.sort((a, b) => a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.id - b.id);
    for (const p of pets) {
      const K = G.KINDS[p.kind];
      h += `<tr><th class="pn" title="${esc(K.name)}"><a data-a="selpawn" data-v="${p.id}">${esc(p.pname || K.name)}</a> <small class="dim">${SEX[p.asex] || ''}${p.grow != null ? '새끼' : ''}${p.preg ? '🤰' : ''}${p.bond ? '❤' : ''}</small></th><td class="${p.food < 0.2 ? 'bad' : 'dim'}">${Math.round((p.food || 0) * 100)}</td>`;
      for (const t of G.TRAIN) {
        if (!G.canTrain(K, t.k)) { h += '<td class="dim">–</td>'; continue; }
        const n = (p.tr && p.tr[t.k]) || 0, on = p.trW && p.trW[t.k];
        h += `<td><label class="chk"><input type="checkbox" data-a="trw" data-v="${p.id}:${t.k}" ${on ? 'checked' : ''}><span class="${n >= t.steps ? 'good' : ''}">${n}/${t.steps}</span></label></td>`;
      }
      h += `<td>${masterSel(p)}</td><td><input type="checkbox" data-a="pbreed" data-v="${p.id}" ${!p.noBreed ? 'checked' : ''}></td><td><select data-a="parea" data-v="${p.id}"><option value="0" ${!p.area ? 'selected' : ''}>어디든</option><option value="-1" ${p.area === -1 ? 'selected' : ''}>집</option>${S.areas.map(a => `<option value="${a.id}" ${p.area === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></td></tr>`;
    }
    return h + '</table></div><p class="small dim">짐승도 허용 구역에 묶어 둘 수 있습니다(우리·목초지). 겨울에는 풀이 없으니 건초(꼴풀 재배)나 곡물을 비축하세요.</p>';
  },
});

Object.assign(UI.ACT, {
  trw: (v, e, el) => { const [id, k] = v.split(':'); const p = G.pawn(+id); if (!p) return; p.trW = p.trW || {}; p.trW[k] = !!el.checked; if (el.checked && k !== 'obed' && G.canTrain(G.KINDS[p.kind], 'obed')) p.trW.obed = true; UI.refresh(true); },
  pmaster: (v, e, el) => { const p = G.pawn(+v); if (p) p.master = +el.value || null; },
  pfollow: (v, e, el) => { const p = G.pawn(+v); if (p) p.follow = !!el.checked; },
  pbreed: (v, e, el) => { const p = G.pawn(+v); if (p) p.noBreed = !el.checked; },
  parea: (v, e, el) => { const p = G.pawn(+v); if (p) p.area = +el.value; },
  'ransom-ask': v => { const p = G.pawn(+v); if (!p) return; p.ransomAt = G.S.tick + G.DAY * 0.5; G.msg(`${p.name}의 몸값을 요구하는 전령을 보냈습니다. 반나절쯤 뒤에 답이 옵니다.`, 'info'); UI.refresh(true); },
  selpawn: v => { const p = G.pawn(+v); if (!p) return; UI.closeModal(); UI.sel = [{ pawn: p.id }]; G.R.center(G.ptile(p)); UI.refresh(true); },
});
const _tame1 = UI.ACT.tame1;
UI.ACT.tame1 = function (v) {
  const S = G.S, p = G.pawn(+v), K = p && G.KINDS[p.kind];
  if (K && K.req && !S.research.done[K.req] && !S.tameSet[p.id]) { G.msg(`「${G.RESEARCH[K.req].name}」 연구가 있어야 ${K.name}을(를) 길들일 수 있습니다.`, 'bad'); return; }
  _tame1(v);
};

/* 경고 */
UI.ALERTS.push(function (out, S) {
  const hungry = S.pawns.filter(p => p.fac === 'pet' && !p.dead && p.food < 0.12);
  if (hungry.length) out.push({ cls: 'warn', t: `굶주린 짐승 ${hungry.length}`, tip: hungry.map(p => G.petLabel(p)).join(', ') + ' — 먹이(풀·건초·곡물·고기)가 모자랍니다', pid: hungry[0].id });
  const runs = S.pawns.filter(p => p.escapee && !p.dead && !p.down);
  if (runs.length) out.push({ cls: 'danger', t: `탈옥수 ${runs.length}`, tip: runs.map(p => p.name).join(', '), pid: runs[0].id });
});
})();
G.UI.HELP_X.push(`<h4>동물·죄수</h4><p>길들인 짐승은 일 창의 「동물」 탭에서 훈련(복종·경비·구조·운반), 주인, 번식, 허용 구역을 정합니다. 겨울엔 풀이 없으니 건초나 곡물을 비축하세요. 그리핀·일각수 같은 환수는 「환수 조련」 연구가 있어야 길들일 수 있습니다.<br>죄수는 영입·석방 외에 처형하거나 몸값을 받을 수 있습니다. 기분이 나쁜 죄수는 탈옥을 꾀합니다.</p>`);
