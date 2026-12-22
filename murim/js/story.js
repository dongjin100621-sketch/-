/* 이야기: 인물, 대사, 선택, 결말. say 는 말하기, ask 는 고르기 */
import { THREE, rand } from './util.js';
import { Actor } from './actor.js';
import { G, spawn, resetFoes, later, gain, clearFoes } from './game.js';
import { CAMP } from './data.js';
import { play, Snd } from './sound.js';

const say = (w, t) => G.ui.say(w, t), ask = (o) => G.ui.ask(o), F = () => G.S.flags, ME = '나';
const save = () => G.save();
const learn = (k, n) => { G.S.sk[k] = 1; play('learn'); G.ui.banner('무공을 익혔다', n); G.ui.hud(); G.ui.tip('art'); };
const near = (id) => G.npcs.find((n) => n.id === id);

const NPC = [
  { id: 'hong', name: '홍낭', role: '청석객잔 주인', x: -11.2, z: 62.2, yaw: .5, pose: 'fold', look: { robe: '#a5473f', trim: '#e2c58c', pants: '#5a3a38', female: 1, weapon: null, pin: '#e2c58c', skirt: .8, ribbon: '#e2c58c' }, async talk() {
    const f = F();
    if (!f.hong) {
      await say('홍낭', '어서 와요. 먼 길 온 신발이네. 그 검… 청송문 사람인가?'); await say(ME, '사람을 찾고 있습니다. 서문강이라는 자가 이 길을 지났습니까.');
      await say('홍낭', '서문강이라면 댁네 대사형 아니오? 석 달 전에 지나갔지. 밥값은 넉넉히 내고, 밥은 한 술도 못 뜹디다.');
      const c = await ask(['그자는 스승을 죽였습니다.', '어디로 갔는지만 알려 주십시오.']);
      if (c === 0) await say('홍낭', '…그래요? 이상하네. 그날 밤 그 사람, 뒷마당에서 소리도 못 내고 울던데.'); else await say('홍낭', '급하기는. 스승 원수라도 갚으러 가는 얼굴이네.');
      await say('홍낭', '산꼭대기 운해대에 있어요. 그런데 산문은 흑풍채 놈들이 잠가 버렸어. 열쇠는 두목 곽철이 쥐고 있고.'); await say('홍낭', '대숲을 지나 갈림길에서 왼쪽이 산채예요. 가기 전에 약방 소연이랑 물가 거지 영감한테도 말 좀 걸어 보고.');
      f.hong = 1; gain(10); G.ui.banner('새 목표', '흑풍채 두목 곽철에게서 산문 열쇠를 얻자'); save(); return;
    }
    if (f.gwak && !f.hongAfter) { f.hongAfter = 1; await say('홍낭', f.gwak === 'spare' ? '곽철이 졸개들 데리고 떠나면서, 외상값을 놓고 갔지 뭐예요. 살려 보냈다면서요.' : '흑풍채가 무너졌다고 마을이 떠들썩해요. …그런데 손님, 손에 피가 아직 안 말랐네.'); G.S.pot = ++G.S.potMax; await say('홍낭', '이건 산에 가져가요. 우리 집 금창약이야. (금창약을 하나 더 지닐 수 있다)'); save(); return; }
    await say('홍낭', f.gwak ? '산 위는 추워요. 내려오면 국밥 한 그릇 말아 줄게. 둘이 와도 좋고.' : pick2(['대숲에서는 화살 조심하고. 붉은 빛이 번쩍하면 막을 생각 말고 몸을 빼요. 우리 집 손님들이 다 그러더라.', '향로에 향을 피우면 마음이 가라앉는다던데. 상처도 낫고.', '우리 집 지붕에 뭐가 있다고 애들이 그러던데, 올라갈 재주가 있어야지.']));
  } },
  { id: 'soyeon', name: '소연', role: '약방 의원', x: 8.6, z: 60.0, yaw: -.4, pose: 'idle', look: { robe: '#7f9d8a', trim: '#efe6cf', pants: '#52665a', female: 1, weapon: 'basket', skirt: .78, ribbon: '#efe6cf' }, async talk() {
    const f = F(), S = G.S;
    if (!f.herb) { await say('소연', '다친 데는 없으세요? 약을 드리고 싶은데, 청심초가 떨어졌어요.'); await say('소연', '대숲 길 옆에서 자라는 푸르스름하게 빛나는 풀이에요. 흑풍채 때문에 갈 수가 없어서….'); if (await ask(['세 포기면 되겠습니까.', '갈 길이 바쁩니다.']) === 0) { f.herb = 1; await say('소연', '정말요? 고맙습니다! 세 포기면 충분해요.'); G.ui.banner('부탁', '대숲에서 청심초 세 포기를 캐 오자'); save(); } else await say('소연', '그렇죠…. 조심히 가세요.'); return; }
    if (f.herb === 1 && S.herbs >= 3) {
      f.herb = 2; S.honor++; S.potMax += 2; S.pot = S.potMax; play('heal'); await say('소연', '세 포기 다 모으셨네요! 금창약을 넉넉히 지어 드릴게요. (금창약을 둘 더 지닐 수 있다)'); await say('소연', '그런데 그 검의 솔잎 무늬, 백운 어르신 문하시죠? 어르신도 청심초를 지어 가셨어요. 일 년 내내, 점점 많이.');
      await say(ME, '스승님이? 편찮으시다는 말씀은 없었습니다.'); await say('소연', '청심초는 주화입마를 누르는 약이에요. 마지막에 오셨을 때는… 저를 못 알아보셨어요. 눈이 붉었고요.'); await say('소연', '모시고 온 분이 서문강 님이었어요. 어르신 손을 묶고, 자기 팔에서 피가 흐르는데도 계속 사과하셨어요. 어르신한테요.');
      f.clue = 1; gain(40); G.ui.banner('실마리', '스승은 주화입마를 앓고 있었다'); save(); return;
    }
    await say('소연', f.herb === 1 ? `청심초는 대숲 길 옆에서 푸르스름하게 빛나요. 지금 ${S.herbs}포기네요.` : f.herb === 2 ? '사람을 해친 병인지, 사람이 해친 건지… 겉만 봐서는 모를 때가 많아요.' : '대숲에 가실 일이 있으면 꼭 말씀해 주세요.'); if (!f.herb) f.herb = 0;
  } },
  { id: 'nogae', name: '노개', role: '떠돌이 늙은 거지', x: 24.5, z: 79.5, yaw: -2.3, pose: 'sit', look: { robe: '#8a8068', trim: '#5c5341', pants: '#6a614d', hair: '#cfcac0', beard: '#dcd8ce', brow: '#dcd8ce', weapon: 'staff', skirt: .5 }, async talk() {
    const f = F();
    if (f.nogae === 2) { await say('노개', pick2(['일섬은 급할 때 쓰는 게 아니다. 급하지 않을 때 써야 급해지지 않는 법이지.', '저 섬의 비석은 읽었느냐? 물에 빠지기 전에 다음 발을 내디디면 된다. 허허, 내력이 다하기 전에 말이지.', '검이 무거우면 물어봐라. 검한테 말고 너한테.'])); return; }
    if (!f.nogae) { await say('노개', '허, 발소리가 크구나. 백운 그 늙은이 제자가 맞느냐?'); await say(ME, '스승님을 아십니까?'); await say('노개', '젊을 때 술값을 서로 떠넘기던 사이지. 네 어깨에 힘이 잔뜩 들었다. 그 검으로 뭘 벨 셈이냐.'); f.nogae = 1; }
    else await say('노개', '또 맞으러 왔느냐? 허허.');
    const c = await ask(['한 수 가르쳐 주십시오. (비무)', '다음에 뵙겠습니다.']); if (c === 1) { await say('노개', '그래. 늙은이는 어디 안 간다.'); return; }
    await say('노개', '내 지팡이가 희게 번쩍이면 맞춰 흘리고, 붉게 번쩍이면 피해라. 내 자세를 무너뜨려 파훼해 보아라.'); startSpar();
  } },
  { id: 'fisher', name: '어부', role: '', x: 38.2, z: 72.4, yaw: 1.4, pose: 'lean', look: { robe: '#7b7f78', trim: '#4a4d48', pants: '#5a5448', hat: '#a08a5c', weapon: 'rod', sleeve: 0, skirt: .4, beard: '#6a665f' }, async talk() { await say('어부', '섬에 옛날 고수가 새긴 비석이 있다는데, 배에 물이 새서 건널 수가 있나.'); await say('어부', '전에 청송문 사람 하나는 그냥 뛰어서 건너더라고. 멈추면 빠지니까 끝까지 달려야 한다던가.'); G.ui.tip('water'); } },
  { id: 'kid', name: '동네 꼬마', role: '', x: -2.6, z: 66.5, yaw: -.6, pose: 'back', look: { scale: .68, robe: '#c89a48', trim: '#7a4a2c', pants: '#5a4a3a', weapon: null, sleeve: 0, skirt: .3 }, async talk() { await say('동네 꼬마', pick2(['형아, 검객이야? 지붕 위로 날 수 있어? 객잔 지붕 꼭대기에 상자 있는 거 나만 아는데!', '곽철 아저씨 원래 표국 사람이었대. 엄마가 그랬어.', '나도 크면 물 위 뛰어다닐 거야!'])); } },
  { id: 'elder', name: '마을 노인', role: '', x: -20.8, z: 70.8, yaw: 2.2, pose: 'back', look: { robe: '#9a958a', trim: '#6a665c', pants: '#6f6a60', hair: '#d8d4cb', beard: '#e2dfd6', brow: '#d8d4cb', weapon: null, skirt: .7 }, async talk() { await say('마을 노인', F().gwak ? '산문이 다시 열리다니. 백운 진인 계실 때는 밤에도 열려 있었지.' : '백운 진인 계실 때는 산적이 얼씬도 못 했어. 돌아가시고 석 달 만에 이 꼴이라네.'); await say('마을 노인', '그 양반, 막내 제자 자랑을 그리 했는데. 울보인데 검은 곧다고.'); } },
];
const pick2 = (a) => a[(Math.random() * a.length) | 0];

const HERB = [[-13, -4], [6, -22], [-27, -29]], CHEST = { roof: ['상자', -14, 55], bamboo: ['상자', -25, -40], tent: ['상자', -86.5, -73] };
export function setup() {
  for (const n of NPC) { const a = new Actor(G.scene, n.look); a.pos.set(n.x, G.world.floor(n.x, n.z, G.world.h(n.x, n.z) + 1), n.z); a.yaw = n.yaw; a.hold(n.pose); G.npcs.push({ ...n, a, pos: a.pos, home: n.yaw }); G.world.addCircle(n.x, n.z, .35, 1.6); }
  G.props = [];
  const M = (c, e) => new THREE.MeshToonMaterial({ color: c, emissive: e || '#000000' });
  HERB.forEach(([x, z], i) => { const g = new THREE.Group(); for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(new THREE.ConeGeometry(.05, .55, 4), M('#5fc7b4', '#1f7c74')); l.position.set(Math.cos(k) * .1, .24, Math.sin(k) * .1); l.rotation.set(Math.sin(k) * .5, 0, -Math.cos(k) * .5); g.add(l); } const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.world.glowTex, color: '#7fe8d8', transparent: true, depthWrite: false, opacity: .6 })); s.scale.setScalar(2); s.position.y = .4; g.add(s); g.position.set(x, G.world.h(x, z), z); G.scene.add(g); G.props.push({ id: 'herb' + i, g, kind: 'herb', label: '청심초 캐기', pos: g.position }); });
  for (const [id, [n, x, z]] of Object.entries(CHEST)) { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(.9, .5, .6), M('#7a4c2c')), l = new THREE.Mesh(new THREE.BoxGeometry(.94, .2, .64), M('#5f3a22')), k = new THREE.Mesh(new THREE.BoxGeometry(.14, .2, .05), M('#d8b45a', '#553a10')); b.position.y = .25; l.position.y = .58; k.position.set(0, .48, .33); g.add(b, l, k); g.position.set(x, G.world.floor(x, z, 999), z); g.traverse((o) => { o.castShadow = true; }); G.scene.add(g); G.props.push({ id, g, lid: l, kind: 'chest', label: '상자 열기', pos: g.position }); }
}
export function applyState() {
  const S = G.S; for (const p of G.props) { if (p.kind === 'herb') p.g.visible = !S.chests[p.id]; else { const o = !!S.chests[p.id]; p.lid.rotation.x = o ? -1.1 : 0; p.lid.position.set(0, o ? .72 : .58, o ? -.3 : 0); } }
  G.world.gate.visible = !S.flags.gate; G.world.gateBox.off = !!S.flags.gate; near('nogae').a.visible(true); near('nogae').off = false; G.arena = null; G.world.override = null; Snd.mood = 'calm';
  resetFoes(); if (!S.flags.gwak) G.gwak = spawn('gwak', -78, -66, { yaw: Math.PI / 2, pass: 1 }); if (!S.flags.end) { const e = spawn('seo', 0, -213, { yaw: Math.PI, pass: 1, pose: 'back' }); e.a.setWeapon('sword'); G.seo = e; }
}
/* 다가가서 할 수 있는 일 */
export function interactables() {
  const S = G.S, W = G.world, L = [];
  for (const n of G.npcs) if (!n.off) L.push({ pos: n.pos, label: '말 걸기', name: n.name, r: 2.6, run: () => talkTo(n) });
  for (const a of W.altars) L.push({ pos: a, label: '향을 피우고 쉬기', name: a.name, r: 2.4, run: () => rest(a) });
  for (const p of G.props) if (!S.chests[p.id]) L.push({ pos: p.pos, label: p.label, name: '', r: 2.2, run: () => take(p) });
  if (!S.sk.whirl) L.push({ pos: { x: 62, y: W.h(62, 72), z: 71 }, label: '비석 읽기', name: '옛 비석', r: 2.6, run: stele });
  if (!S.flags.gate) L.push({ pos: { x: W.gatePos[0], y: W.h(...W.gatePos), z: W.gatePos[1] }, label: S.flags.gwak ? '산문 열기' : '살펴보기', name: '청송산문', r: 4, run: gate });
  L.push({ pos: { x: W.grave[0], y: W.h(...W.grave), z: W.grave[1] }, label: '무덤 보기', name: '', r: 2.4, run: grave });
  return L;
}
async function scene(f, who) { G.enter('dialog'); if (who) G.focus(who); try { await f(); } finally { G.ui.closeTalk(); G.cam2 = null; if (G.mode === 'dialog') G.enter('play'); } }
function talkTo(n) { const y = Math.atan2(G.player.pos.x - n.pos.x, G.player.pos.z - n.pos.z); if (n.pose !== 'sit') n.look2 = y; G.player.a.yaw = y + Math.PI; return scene(() => n.talk(), n); }
function rest(a) { const S = G.S; S.altar = a.id; G.player.full(); G.player.mp = G.player.mpM; play('heal'); G.player.set('act', 1); for (let i = 0; i < 18; i++) G.fx.p(a.x + rand(-.2, .2), a.y + 1.5, a.z + rand(-.2, .2), rand(-.2, .2), rand(.5, 1.6), rand(-.2, .2), rand(1, 2), .16, '#e8e4da', .4, -.2, .7); applyState(); save(); G.ui.banner(a.name, '몸이 가벼워졌다. 여기까지 기록했다'); if (S.pts) G.ui.hint('수련할 수 있다. 메뉴를 열어 근골·검의·내공·신법을 올리자', 'pts'); }
function take(p) {
  const S = G.S; S.chests[p.id] = 1; if (p.kind === 'herb') { S.herbs++; p.g.visible = false; play('learn'); G.ui.toast(`청심초를 캤다 (${S.herbs}/3)`); gain(8); if (S.herbs === 3) G.ui.toast(S.flags.herb ? '소연에게 돌아가자' : '약초다. 약방에서 쓸지도 모른다'); }
  else { p.lid.rotation.x = -1.1; p.lid.position.set(0, .72, -.3); play('learn'); if (p.id === 'tent') { S.pts++; G.ui.toast('낡은 구결을 읽었다. 수련 점수 +1'); } else if (p.id === 'roof') { S.pts += 2; G.ui.toast('지붕 위의 비급 조각! 수련 점수 +2'); } else { S.potMax++; S.pot++; G.ui.toast('금창약을 하나 더 지닐 수 있다'); } } save();
}
function stele() { return scene(async () => { await say('옛 비석', '바람은 한 곳을 치지 않는다. 돌아서 모두를 스친다.'); await say(ME, '…검을 쥔 손이 저절로 원을 그린다.'); learn('whirl', '회풍검'); gain(30); save(); }); }
function gate() { return scene(async () => { if (!G.S.flags.gwak) { await say(ME, '굵은 자물쇠가 걸려 있다. 흑풍채 두목이 열쇠를 가졌다고 했다.'); return; } G.S.flags.gate = 1; G.world.openGate(); play('big'); G.shake = .4; await say(ME, '돌아왔다. 백 일 만에.'); G.ui.banner('청송산', '운해대로 올라가 서문강을 만나자'); save(); }); }
function grave() { return scene(async () => { await say('무덤', '「스승 백운. 제자가 묻고, 제자가 지킨다.」'); await say(ME, G.S.flags.clue || G.S.flags.letter ? '풀 한 포기 없이 깨끗하다. 매일 누군가 손질한 무덤이다.' : '…원수가 만든 무덤이 왜 이렇게 깨끗하지.'); }); }

/* ── 비무 ── */
function startSpar() {
  const n = near('nogae'); later(.05, () => { n.off = true; n.a.visible(false); G.player.hp = G.player.hpM; G.player.mp = G.player.mpM; G.player.pos.set(19, G.world.floor(19, 78, 9), 78); const e = spawn('nogae', 23, 79, { go: 1 }); e.state = 'chase'; e.cd = 1.2; G.boss = e; G.player.lock = e; G.arena = { x: 19, z: 77, r: 9 }; Snd.mood = 'fight'; G.ui.banner('비무', '노개'); let over = false;
    G.onSpar = (win) => { if (over) return; over = true; e.inv = 99; e.state = 'rest'; e.atk = null; e.a.stop(); e.a.hold('idle'); e.pass = 1; later(.9, async () => { G.boss = null; G.player.lock = null; G.arena = null; Snd.mood = 'calm'; G.player.reset(); G.player.hp = G.player.hpM; e.a.dispose(); G.enemies = G.enemies.filter((q) => q !== e); n.off = false; n.a.visible(true); await scene(async () => { if (win) { await say('노개', '허허, 졌다 졌어. 자세를 무너뜨리고 빈틈을 찌르는 것, 그게 전부다.'); await say('노개', '백운이 술에 취하면 보여 주던 수가 있지. 원래 네 사형 것이었는데, 네게는 때가 되면 알려 주라 하더구나.'); F().nogae = 2; learn('flash', '일섬'); gain(40); await say('노개', '하나만 묻자. 그자를 베고 나면, 다음 날 아침에는 무얼 할 테냐?'); } else await say('노개', '숨부터 골라라. 겁내지 말고, 빛이 보일 때 막으면 된다.'); }, n); save(); }); }; });
}
/* ── 두목들 ── */
export function triggers() {
  const p = G.player.pos, f = F(); if (G.mode !== 'play' || G.boss) return;
  if (!f.gwak && G.gwak && Math.hypot(p.x + 78, p.z + 66) < 9.5 && p.y > 8) return gwakIntro(); if (!f.end && G.seo && p.z < -201 && Math.abs(p.x) < 16 && p.y > 48) return seoIntro();
}
function arenaStart(e, a) { G.arena = a; e.pass = 0; e.go = 1; e.state = 'chase'; e.cd = 1.3; G.boss = e; G.player.lock = e; e.a.hold('guardIdle'); Snd.mood = 'boss'; G.ui.banner(e.T.title, e.T.name, true); play('gong'); }
async function gwakIntro() { const e = G.gwak, f = F(); await scene(async () => { if (!f.gwakMet) { f.gwakMet = 1; await say('곽철', '청송문 옷이로군. 석 달 동안 기다린 게 너냐?'); await say(ME, '산문 열쇠를 내놔라.'); await say('곽철', '받은 돈이 있어서 말이다. 「막내가 오거든 막아라. 다만 죽이지는 마라.」 이상한 주문이지. 비싸게 받았으니 묻지는 않았다.'); await say(ME, '…누가 그런 부탁을 했나.'); await say('곽철', '이기면 말해 주마!'); } else await say('곽철', '끈질긴 놈. 다시 와라!'); }, e); arenaStart(e, { x: -72, z: -66, r: 14 }); }
async function seoIntro() { const e = G.seo, f = F(), S = G.S; e.a.yaw = 0; await scene(async () => { if (!f.seoMet) {
  f.seoMet = 1; await say('서문강', '왔구나. 발소리만 듣고도 알았다. 뒤꿈치부터 딛는 버릇, 아직 못 고쳤네.'); await say(ME, '서문강. 스승님을 왜 죽였나.'); await say('서문강', '…내가 죽였다. 그것 말고 네가 알아야 할 것은 없다.');
  if (f.letter || (f.torn && f.clue)) { const c = await ask(['스승님이 부탁하신 일이지요.', '(아무 말 없이 검을 뽑는다)']); if (c === 0) { f.told = 1; await say('서문강', '…!'); await say('서문강', '누구에게 들었느냐. 아니, 됐다. 알아도 달라지는 건 없다. 이 손이 한 일이다.'); await say('서문강', '말로는 믿을 수 없다. 검을 뽑아라. 네 검이 곧은지 보겠다.'); return; } }
  await say('서문강', '백 일을 기다렸다. 뽑아라, 막내야. 스승의 검이 어디까지 왔는지 보자.'); } else await say('서문강', '숨을 골랐으면, 다시.'); }, e); arenaStart(e, { x: 0, z: -207, r: 17 }); }
G.onPhase = (e) => { e.phase = 2; e.inv = 4; e.state = 'rest'; e.atk = null; e.post = 0; e.a.stop(); e.a.hold('back'); e.hp = Math.min(e.hp, e.hpM * .5); G.slowmo(.8, .25); play('gong'); G.world.override = 'blood'; G.ui.sub('서문강', F().told ? '좋다. 그럼 숨기지 않으마. 스승께 배운 전부다.' : '그 분노로는 부족하다. 나를 베려거든, 나만 보아라!'); G.fx.ring(e.pos, 9, '#a3241c', 1, .3); G.shake = .5; later(2.6, () => { if (e.dead) return; e.state = 'chase'; e.cd = .3; e.inv = 0; e.a.hold('guardIdle'); }); };
G.onBoss = (e) => { G.player.lock = null; G.player.inv = 99; Snd.mood = 'calm'; later(1.7, () => (e.type === 'gwak' ? gwakEnd(e) : seoEnd(e))); };
G.onGroup = (id) => { G.ui.tip('art'); if (CAMP.includes(id)) G.S.done[id] = 0; };
async function gwakEnd(e) {
  const f = F(), S = G.S, P = G.player; P.reset(); P.pos.x = e.pos.x + 2.3; P.pos.z = e.pos.z; G.arena = null; P.a.yaw = -Math.PI / 2; e.a.yaw = Math.PI / 2;
  await scene(async () => {
    await say('곽철', '크윽… 졌다. 열쇠는 허리춤에 있다. 가져가라.'); await say('곽철', '말해 주지. 너를 막아 달라 한 건 서문강 본인이다. 네가 산에 못 오르게, 시간을 끌어 달라더군.'); await say(ME, '겁이 난 모양이군.'); await say('곽철', '겁? 글쎄. 나는 표사였다. 겁먹은 눈은 많이 봤지. 그건 겁먹은 눈이 아니었다.');
    const c = await ask(['목숨은 두고 간다. 이 마을을 떠나라.', '마을 사람들의 피값이다. (벤다)']);
    if (c === 0) { f.gwak = 'spare'; S.honor += 2; await say('곽철', '…살려 준다고? 하. 청송문은 다들 이상하군.'); await say('곽철', '그럼 이것도 가져가라. 서문강이 태우라던 편지다. 돈 될까 싶어 남겨 뒀는데, 나는 읽고 나서 잠을 못 잤다.'); await letter(); f.letter = 1; e.fade = 1; }
    else { f.gwak = 'kill'; S.honor -= 2; G.fx.arc(P.pos, P.a.yaw, 1.1, -1.5, 1, 3.2, '#121015', '#ffffff', .5); play('big'); G.fx.ink(e.a.chest(new THREE.Vector3()), 40, '#8f201b', 6, .14); e.a.hold('down'); await say(ME, '…품에서 피에 젖은 편지가 떨어졌다. 스승님의 글씨다.'); await say('젖은 편지', '「강아, …네 손을 빌린다. …막내에게는 말하지… 미워할 사람이…」'); await say(ME, '나머지는 번져서 읽을 수가 없다. 물어볼 사람도 이제 없다.'); f.torn = 1; }
    G.ui.banner('산문 열쇠를 얻었다', '갈림길로 돌아가 산문을 열자');
  }, e);
  P.inv = 0; for (const id of CAMP) S.done[id] = 1; G.boss = null; G.enemies = G.enemies.filter((q) => { if (q === e || CAMP.includes(q.group)) { G.fx.ink(q.a.chest(new THREE.Vector3()), 20, '#1b191e', 3, .2); q.a.dispose(); return false; } return true; }); G.gwak = null; gain(FOExp.gwak); P.full(); save();
}
const FOExp = { gwak: 130, seo: 300 };
async function letter() { await say('스승의 편지', '「강아. 이 글을 쓰는 지금은 정신이 맑다. 어제는 네 이름을 잊었고, 그제는 막내에게 검을 들었다더구나.」'); await say('스승의 편지', '「내가 나를 잃고 그 아이를 해치기 전에, 네 손을 빌리고 싶다. 못난 스승이 제자에게 할 부탁이 아닌 줄 안다.」'); await say('스승의 편지', '「막내에게는 말하지 마라. 그 아이는 미워할 사람이라도 있어야 산을 내려가 살아갈 것이다. 네게 참으로 미안하다.」'); await say(ME, '…….'); }
async function seoEnd(e) {
  const f = F(), S = G.S, P = G.player; P.reset(); G.arena = null; P.pos.x = e.pos.x; P.pos.z = e.pos.z + 2.4; P.pos.y = G.world.floor(P.pos.x, P.pos.z, P.pos.y + 1); P.a.yaw = Math.PI; e.a.yaw = 0; const know = f.letter || (f.torn && f.clue); let end;
  await scene(async () => {
    await say('서문강', '하… 다 컸구나. 이제 뒤꿈치 소리도 안 나네.'); await say('서문강', '망설이지 마라. 네가 할 일을 해라, 막내야.');
    const o = ['벤다.', '검을 거둔다.']; if (know) o.push(f.letter ? '스승의 편지를 내민다.' : '스승의 병을 알고 있다고 말한다.'); const c = await ask(o);
    if (c === 0) { end = 'revenge'; G.fx.arc(P.pos, P.a.yaw, 1.2, -1.5, 1, 3.6, '#121015', '#ffffff', .6); play('big'); play('gong'); G.fx.ink(e.a.chest(new THREE.Vector3()), 50, '#8f201b', 6, .15); e.a.hold('down'); await say('서문강', '…잘했다. 밥은… 꼭 챙겨 먹고….'); if (know) await say(ME, '알고 있었다. 알면서 베었다.'); else await say(ME, '왜 마지막에 웃었을까. 물어볼 사람이 없다.'); }
    else if (c === 1) { end = 'sheath'; await say(ME, '여기서 끝냅니다. 당신을 용서한 게 아닙니다. 내가 이 검을 더 들고 있을 수가 없습니다.'); await say('서문강', '…그래. 그걸로 됐다. 스승께서도 그 말을 듣고 싶으셨을 거다.'); await say(ME, know ? '진실을 묻지 않았다. 사형도 내가 안다는 걸 모르는 척했다.' : '아직 듣지 못한 말이 있는 것 같았다. 언젠가 물어보기로 했다.'); }
    else { end = 'truth'; G.world.override = 'dawn'; await say(ME, f.letter ? '사형. 편지는 태우라고 하지 말고, 직접 태웠어야지요.' : '스승님이 앓고 계셨지요. 사형이 업고 약방에 갔고요. …혼자 다 하셨습니까.'); await say('서문강', '…….'); await say('서문강', '너는 그냥, 나를 미워하면 됐다. 그러면 너라도 스승을 온전하게 기억할 테니까.'); await say(ME, '백 일 동안 사형을 미워하느라, 스승님을 제대로 울어 보지도 못했습니다.'); await say('서문강', '…미안하다. 미안하다, 막내야.'); await say(ME, '내려가요. 객잔 주인이 국밥 말아 준답니다. 둘이 와도 좋다고.'); }
  }, e);
  f.end = end; (S.ends = S.ends || {})[end] = 1; gain(FOExp.seo); G.ending(end);
}
export const ENDING = {
  revenge: ['복수', ['원수를 갚았다. 강호는 그 이름을 오래 불렀다.', '산을 내려오는 길, 발소리를 놀려 줄 사람이 이제 아무도 없었다.', '객잔 주인은 말없이 국밥을 한 그릇만 내왔다.']],
  sheath: ['거둔 검', ['검은 운해대에 꽂아 두고 내려왔다.', '용서도 복수도 아니었지만, 그날 밤에는 꿈을 꾸지 않았다.', '이듬해 봄, 산 위에서 보낸 솔잎차 한 봉지가 객잔에 도착했다.']],
  truth: ['귀산', ['스승의 무덤 앞에 술 석 잔을 올렸다. 한 잔은 사형이 울며 엎질렀다.', '청송문의 산문은 다시 밤에도 열려 있다.', '뒤꿈치부터 딛는 발소리가 둘, 나란히 산길을 오른다.']],
};
export function endLine() { const h = G.S.honor; return h >= 3 ? '청석촌 아이들은 흰 옷의 검객 흉내를 내며 논다.' : h <= -1 ? '청석촌 사람들은 고마워하면서도, 눈은 마주치지 않았다.' : '청석촌에는 다시 등불이 켜졌다.'; }
export function quest() {
  const f = F(), S = G.S, W = G.world, L = []; const at = (x, z) => ({ x, y: W.h(x, z), z });
  if (!f.hong) L.push(['청석객잔 주인에게 서문강의 행방을 묻자', at(-11.2, 62.2)]); else if (!f.gwak) L.push(['흑풍채 두목 곽철에게서 산문 열쇠를 얻자', at(-78, -66)]); else if (!f.gate) L.push(['갈림길의 청송산문을 열자', at(...W.gatePos)]); else if (!f.end) L.push(['운해대에서 서문강을 만나자', at(0, -205)]); else L.push(['이야기가 끝났다', null]);
  if (f.herb === 1) L.push([S.herbs < 3 ? `소연: 대숲에서 청심초 캐기 (${S.herbs}/3)` : '소연에게 청심초를 가져다주자', null]); if (f.hong && f.nogae !== 2) L.push(['물가의 거지 영감과 이야기해 보자', null]); return L;
}
