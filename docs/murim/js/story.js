/* 이야기: 인물, 대사, 선택, 결말. say 는 말하기, ask 는 고르기 */
import { THREE, rand } from './util.js';
import { Actor } from './actor.js';
import { G, ME as WEAR, spawn, resetFoes, later, gain, clearFoes } from './game.js';
import { CAMP, FOE, WIJI, BAEK } from './data.js';
import { play, Snd } from './sound.js';

const say = (w, t) => G.ui.say(w, t), ask = (o) => G.ui.ask(o), F = () => G.S.flags, ME = '나';
const save = () => G.save();
const learn = (k, n) => { G.S.sk[k] = 1; play('learn'); G.ui.banner('무공을 익혔다', n); G.ui.hud(); G.ui.tip('art'); };
const CH = [0, ['청석촌', '산을 내려온 막내, 사형의 발자국을 묻다'], ['흑풍채', '길을 막는 자와, 길을 막아 달라 한 자'], ['빈 문파', '아무도 없는 집에 남은 것들'], ['운해대', '구름 위에서 백 일을 기다린 사람'], ['그날 밤', '한 사람만 알고 있던 이야기']];
export const chapter = (n) => { const f = F(); if ((f.ch || 0) >= n) return; f.ch = n; G.ui.chapter(n, ...CH[n]); };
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
  { id: 'halmi', name: '순덕 할멈', role: '청송문 부엌지기', x: 95.2, z: -134.2, yaw: -1.3, pose: 'back', when: (f) => f.gate && f.wijiDone, look: { scale: .92, robe: '#8c7a63', trim: '#d9cdb4', pants: '#5f5546', hair: '#d9d5cb', brow: '#d9d5cb', female: 1, weapon: null, skirt: .78, ribbon: '#8c7a63' }, async talk() {
    const f = F();
    if (!f.hal) { f.hal = 1; await say('순덕 할멈', '아이고, 막내 왔구나! 얼굴이 반쪽이네. 밥은 먹고 다녔니?'); await say(ME, '할머니, 여기 혼자 계셨습니까.'); await say('순덕 할멈', '집은 비우면 금방 늙어. 불이라도 때야지. …강이가 보름마다 쌀이랑 약값을 문 앞에 놓고 간단다. 불러도 대답을 안 해. 발소리는 분명 강이인데.');
      await say('순덕 할멈', '어르신 방은 그날 그대로 뒀다. 네 이름패도 거기 있을 게야. 들어가 봐라.'); await say('순덕 할멈', '아, 그리고 어르신은 속이 상하면 저 창고 지붕에 올라가셨어. 무얼 그리 적으시던지. 이제 올라갈 사람도 없구나.'); save(); return; }
    if (f.mem1 && !f.hal2) { f.hal2 = 1; G.S.pot = ++G.S.potMax; await say('순덕 할멈', '울었니? 괜찮다. 이 집에서는 울어도 돼.'); await say('순덕 할멈', '그날 밤 나는 부엌에 있었어. 강이가 나더러 문을 잠그고 나오지 말라더구나. 목소리가 떨리는데, 화난 목소리가 아니었어.'); await say('순덕 할멈', '가져가라, 주먹밥이다. 두 개야. (금창약을 하나 더 지닐 수 있다)'); save(); return; }
    await say('순덕 할멈', pick2(['강이 만나거든 전해라. 쌀은 됐으니 와서 먹고 가라고.', '너희 둘 키 재던 기둥, 저기 살림채에 그대로 있다.', '새벽 종은 강이가 쳤지. 네가 늦잠 잔다고 살살 쳤어.']));
  } },
  { id: 'wiji', name: '위지현', role: '무림맹 감찰사', x: 80.6, z: -146.8, yaw: .9, pose: 'back', when: (f) => f.gate && f.wijiDone && !f.gate2, look: WIJI, async talk() { const f = F(); if (f.diary || f.letter) { await say('위지현', '무언가 찾은 얼굴이군.'); await say(ME, '…먼저 물어볼 사람이 있습니다.'); await say('위지현', '알겠다. 해가 뜨기 전에 올라가지는 않겠다. 그 글, 잃어버리지 마라.'); } else await say('위지현', pick2(['글 한 줄이면 된다. 사람 말은 바뀌어도 글은 남으니까.', '이 집은 이상하다. 원수의 집이라면 이렇게 정성껏 쓸고 닦지 않는다.', '나도 막내였다. 우리 사형들은 다들 말이 너무 없었지.'])); } },
  { id: 'gwak2', name: '곽철', role: '', x: -20.6, z: -160.6, yaw: 1.2, pose: 'idle', when: (f) => f.gwak === 'spare' && f.gate2, look: FOE.gwak.look[0], async talk() { const f = F(); if (!f.gwakGift) { f.gwakGift = 1; G.S.pot = ++G.S.potMax; await say('곽철', '놀라지 마라. 싸우러 온 게 아니다. 졸개들은 산 아래 표국에 넣어 줬다.'); await say('곽철', '맹의 무사들이 아침에 이 계단으로 온다더군. 그때까지는 내가 여기 앉아 있겠다. 빚지고는 못 사는 성미라.'); await say('곽철', '이것도 받아라. (금창약을 하나 더 지닐 수 있다)'); save(); } else await say('곽철', '올라가 봐라. 그 양반, 어제부터 한 발짝도 안 움직이더라.'); } },
];
const pick2 = (a) => a[(Math.random() * a.length) | 0];

const HERB = [[-13, -4], [6, -22], [-27, -29]], CHEST = { roof: ['상자', -14, 55], bamboo: ['상자', -25, -40], tent: ['상자', -86.5, -73], diary: ['낡은 문갑', 87.5, -122.5] };
export function setup() {
  for (const n of NPC) { const a = new Actor(G.scene, n.look); a.pos.set(n.x, G.world.floor(n.x, n.z, G.world.h(n.x, n.z) + 1), n.z); a.yaw = n.yaw; a.hold(n.pose); G.npcs.push({ ...n, a, pos: a.pos, home: n.yaw }); if (!n.when) G.world.addCircle(n.x, n.z, .35, 1.6); }
  G.props = [];
  const M = (c, e) => new THREE.MeshToonMaterial({ color: c, emissive: e || '#000000' });
  HERB.forEach(([x, z], i) => { const g = new THREE.Group(); for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(new THREE.ConeGeometry(.05, .55, 4), M('#5fc7b4', '#1f7c74')); l.position.set(Math.cos(k) * .1, .24, Math.sin(k) * .1); l.rotation.set(Math.sin(k) * .5, 0, -Math.cos(k) * .5); g.add(l); } const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.world.glowTex, color: '#7fe8d8', transparent: true, depthWrite: false, opacity: .6 })); s.scale.setScalar(2); s.position.y = .4; g.add(s); g.position.set(x, G.world.h(x, z), z); G.scene.add(g); G.props.push({ id: 'herb' + i, g, kind: 'herb', label: '청심초 캐기', pos: g.position }); });
  for (const [id, [n, x, z]] of Object.entries(CHEST)) { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(.9, .5, .6), M('#7a4c2c')), l = new THREE.Mesh(new THREE.BoxGeometry(.94, .2, .64), M('#5f3a22')), k = new THREE.Mesh(new THREE.BoxGeometry(.14, .2, .05), M('#d8b45a', '#553a10')); b.position.y = .25; l.position.y = .58; k.position.set(0, .48, .33); g.add(b, l, k); g.position.set(x, G.world.floor(x, z, 999), z); g.traverse((o) => { o.castShadow = true; }); G.scene.add(g); G.props.push({ id, g, lid: l, kind: 'chest', label: '상자 열기', pos: g.position }); }
}
/* 이야기에 맞춰 나타나고 사라지는 사람들. 회상 중에는 모두 숨는다 */
function people() { const f = F(); for (const n of G.npcs) if (n.when) { n.off = !!G.mem || !n.when(f); n.a.visible(!n.off); } }
function endMem() { for (const n of G.npcs) if (n.temp) n.a.dispose(); G.npcs = G.npcs.filter((n) => !n.temp); if (G.mem) { G.mem = null; G.player.wear(WEAR); } G.cam2 = null; }
export function applyState() {
  const S = G.S; endMem(); if (S.altar === 'cloud') S.flags.gate2 = 1; G.world.gate2.visible = !S.flags.gate2; G.world.gate2Box.off = !!S.flags.gate2; if (S.flags.wijiDone) S.done.hall1 = S.done.hall2 = 1; for (const p of G.props) { if (p.kind === 'herb') p.g.visible = !S.chests[p.id]; else { const o = !!S.chests[p.id]; p.lid.rotation.x = o ? -1.1 : 0; p.lid.position.set(0, o ? .72 : .58, o ? -.3 : 0); } }
  G.world.gate.visible = !S.flags.gate; G.world.gateBox.off = !!S.flags.gate; near('nogae').a.visible(true); near('nogae').off = false; G.arena = null; G.world.override = null; Snd.mood = 'calm';
  resetFoes(); if (!S.flags.gwak) G.gwak = spawn('gwak', -78, -66, { yaw: Math.PI / 2, pass: 1 }); if (!S.flags.end) { const e = spawn('seo', 0, -213, { yaw: Math.PI, pass: 1, pose: 'back' }); e.a.setWeapon('sword'); G.seo = e; if (S.flags.seoDone) { e.dead = true; e.state = 'down'; e.a.hold('broken'); } }
  G.wiji = S.flags.gate && !S.flags.wijiDone ? spawn('wiji', 91.2, -143.6, { yaw: -.75, pass: 1, pose: 'back' }) : null; people();
}
/* 다가가서 할 수 있는 일 */
export function interactables() {
  const S = G.S, W = G.world, L = [], f = S.flags; if (G.mem) return L;
  for (const n of G.npcs) if (!n.off && !n.temp) L.push({ pos: n.pos, label: '말 걸기', name: n.name, r: 2.6, run: () => talkTo(n) });
  for (const a of W.altars) L.push({ pos: a, label: '향을 피우고 쉬기', name: a.name, r: 2.4, run: () => rest(a) });
  for (const p of G.props) if (!S.chests[p.id]) L.push({ pos: p.pos, label: p.label, name: '', r: 2.2, run: () => take(p) });
  if (!S.sk.whirl) L.push({ pos: { x: 62, y: W.h(62, 72), z: 71 }, label: '비석 읽기', name: '옛 비석', r: 2.6, run: stele });
  if (!S.flags.gate) L.push({ pos: { x: W.gatePos[0], y: W.h(...W.gatePos), z: W.gatePos[1] }, label: S.flags.gwak ? '산문 열기' : '살펴보기', name: '청송산문', r: 4, run: gate });
  const spot = (p, label, name, run, r = 2.4) => L.push({ pos: { x: p[0], y: W.h(...p), z: p[1] }, label, name, r, run });
  if (!f.gate2) spot(W.gate2Pos, f.tag ? '이름패 걸기' : '살펴보기', '하늘문', gate2, 4.6);
  if (f.gate) { if (f.wijiDone && !f.tag) spot(W.spots.door, '들어가기', '스승의 방', room, 2.6); for (const k in TRACE) if (!f.tr?.[k]) spot(W.spots[k], TRACE[k][0], '', () => trace(k), 2.6); }
  L.push({ pos: { x: W.grave[0], y: W.h(...W.grave), z: W.grave[1] }, label: '무덤 보기', name: '', r: 2.4, run: grave });
  return L;
}
async function scene(f, who) { G.enter('dialog'); if (who) G.focus(who); try { await f(); } finally { G.ui.closeTalk(); G.cam2 = null; if (G.mode === 'dialog') G.enter('play'); } }
function talkTo(n) { const y = Math.atan2(G.player.pos.x - n.pos.x, G.player.pos.z - n.pos.z); if (n.pose !== 'sit') n.look2 = y; G.player.a.yaw = y + Math.PI; return scene(() => n.talk(), n); }
function rest(a) { const S = G.S; S.altar = a.id; G.player.full(); G.player.mp = G.player.mpM; play('heal'); G.player.set('act', 1); for (let i = 0; i < 18; i++) G.fx.p(a.x + rand(-.2, .2), a.y + 1.5, a.z + rand(-.2, .2), rand(-.2, .2), rand(.5, 1.6), rand(-.2, .2), rand(1, 2), .16, '#e8e4da', .4, -.2, .7); applyState(); save(); G.ui.banner(a.name, '몸이 가벼워졌다. 여기까지 기록했다'); if (S.pts) G.ui.hint('수련할 수 있다. 메뉴를 열어 근골·검의·내공·신법을 올리자', 'pts'); }
function take(p) {
  const S = G.S; S.chests[p.id] = 1; if (p.kind === 'herb') { S.herbs++; p.g.visible = false; play('learn'); G.ui.toast(`청심초를 캤다 (${S.herbs}/3)`); gain(8); if (S.herbs === 3) G.ui.toast(S.flags.herb ? '소연에게 돌아가자' : '약초다. 약방에서 쓸지도 모른다'); }
  else { p.lid.rotation.x = -1.1; p.lid.position.set(0, .72, -.3); play('learn'); if (p.id === 'diary') { S.flags.diary = 1; save(); return scene(diary); } if (p.id === 'tent') { S.pts++; G.ui.toast('낡은 구결을 읽었다. 수련 점수 +1'); } else if (p.id === 'roof') { S.pts += 2; G.ui.toast('지붕 위의 비급 조각! 수련 점수 +2'); } else { S.potMax++; S.pot++; G.ui.toast('금창약을 하나 더 지닐 수 있다'); } } save();
}
function stele() { return scene(async () => { await say('옛 비석', '바람은 한 곳을 치지 않는다. 돌아서 모두를 스친다.'); await say(ME, '…검을 쥔 손이 저절로 원을 그린다.'); learn('whirl', '회풍검'); gain(30); save(); }); }
function gate() { return scene(async () => { if (!G.S.flags.gwak) { await say(ME, '굵은 자물쇠가 걸려 있다. 흑풍채 두목이 열쇠를 가졌다고 했다.'); return; } G.S.flags.gate = 1; G.world.openGate(); play('big'); G.shake = .4; await say(ME, '돌아왔다. 백 일 만에.'); chapter(3); save(); applyState(); }); }
function grave() { return scene(async () => { await say('무덤', '「스승 백운. 제자가 묻고, 제자가 지킨다.」'); await say(ME, G.S.flags.clue || G.S.flags.letter ? '풀 한 포기 없이 깨끗하다. 매일 누군가 손질한 무덤이다.' : '…원수가 만든 무덤이 왜 이렇게 깨끗하지.'); }); }

/* ── 청송문 옛터 ── */
const TRACE = {
  bell: ['종 치기', async () => { play('gong'); G.shake = .15; await say(ME, '새벽 종은 늘 사형이 쳤다. 셋을 쳐야 하는데, 내가 늦잠을 자는 날이면 하나만 살살 쳤다.'); }],
  post: ['기둥 보기', async () => { await say(ME, '키를 재던 칼금이다. 금마다 옆에 사형의 글씨가 있다. 「많이 컸다.」 「또 컸다.」'); await say(ME, '맨 위에는 내 키보다 한 뼘 높은 금이 미리 그어져 있다. 「여기까지는 보고 싶다.」 …이건 스승님 글씨다.'); }],
  wood: ['목검 보기', async () => { await say(ME, '목검 다섯 자루. 하나만 짧다. 손잡이에 천이 감겨 있다.'); await say(ME, '손에 물집이 터진 날, 아무 말 없이 감아 준 천이다. 누가 그랬는지는 물어보지도 못했다. 알고 있었으니까.'); }],
};
function trace(k) { return scene(async () => { const f = F(), S = G.S; await TRACE[k][1](); (f.tr = f.tr || {})[k] = 1; gain(12); if (Object.keys(f.tr).length === 3) { S.pts++; play('learn'); G.ui.banner('남은 흔적을 모두 보았다', '수련 점수 +1'); } save(); }); }
async function diary() { play('page'); await say('스승의 일기', '「초하루. 막내의 검이 곧다. 울보라 걱정했더니, 우는 놈이 검은 안 놓는다. 자랑할 데가 없어 객잔까지 내려갔다 왔다.」'); await say('스승의 일기', '「보름. 강이의 팔에 칼자국이 있다. 내가 벴다고 한다. 기억이 없다. 강이는 나뭇가지에 긁혔다고 했다. 그 아이는 거짓말을 못한다.」'); await say('스승의 일기', '「그믐. 강이에게 부탁을 했다. 대답 없이 밤새 검만 갈더구나. 이 글을 보는 이여, 그 아이에게는 죄가 없다. 내가 시킨 일이다. 청송문 장문 백운.」'); await say(ME, '…사형이, 부탁을 받았다고.'); G.ui.banner('스승의 일기를 얻었다', '사형에게 물어볼 것이 생겼다'); gain(40); save(); }
function gate2() { return scene(async () => { const f = F(); if (!f.tag) { await say(ME, '하늘문. 문파 사람의 이름패를 걸어야 열린다. 내 이름패는… 문파 어딘가에 두고 왔다.'); if (!f.wijiDone) await say(ME, '너럭바위에서 동쪽으로 가면 청송문이다. 백 일 만에 집에 들르게 됐군.'); return; }
  await say(ME, '패를 거는 자리에 하나가 이미 걸려 있다. 「서문강」. 그 옆자리가 비어 있다.'); await say(ME, '…내 자리를 남겨 두었다.'); f.gate2 = 1; G.world.openGate2(); play('big'); G.shake = .4; people(); chapter(4); save(); }); }
function room() { return scene(async () => { play('page'); await say(ME, '이불이 개어져 있다. 찻잔 셋이 엎어져 있다. 먼지가 없다.'); await say(ME, '서랍 속에 내 이름패가 있다. 비어 있던 자리에 글자가 새겨져 있다. 「솔」. …언제 새기신 걸까.'); await say(ME, '이름을 달라고 조르던 새벽이 떠오른다. 삼 년 전, 눈이 녹던 날이었다.'); }).then(lesson); }

/* ── 회상: 몸과 때와 사람을 바꿔 놓고 한 장면을 직접 겪는다 ── */
const cast = (id, name, look, x, z, yaw, pose) => { const a = new Actor(G.scene, look); a.pos.set(x, G.world.floor(x, z, 999), z); a.yaw = yaw; a.hold(pose); const n = { id, name, look, pose, a, pos: a.pos, home: yaw, temp: 1 }; G.npcs.push(n); return n; };
async function remember(mood, at, wear, set) { const P = G.player; await G.fade(1); clearFoes(); G.boss = null; G.arena = null; P.reset(); G.mem = { hp: P.hp, mp: P.mp, pot: G.S.pot }; people(); P.wear(wear); P.place(...at); P.hp = P.hpM; P.mp = P.mpM; G.world.mood = null; G.world.override = mood; G.C.yaw = at[2]; G.C.pitch = .16; G.C.t.copy(P.pos).y += 1.5; set(); await G.fade(0); }
async function wakeUp(at) { const P = G.player, m = G.mem; await G.fade(1); applyState(); P.reset(); P.place(...at); P.hp = m.hp; P.mp = m.mp; G.S.pot = m.pot; G.world.mood = null; G.C.yaw = at[2]; G.C.t.copy(P.pos).y += 1.5; }
/* 회상 속의 싸움. 쓰러져도 지난 일은 바뀌지 않으니, 숨을 고르고 이어진다 */
const bout = (type, x, z, o) => new Promise((done) => { const P = G.player, e = spawn(type, x, z, { yaw: 0, go: 1 }); e.state = 'chase'; e.cd = 1.5; G.boss = e; P.lock = e; G.arena = { x: 86, z: -138, r: 11 }; Snd.mood = o.mood; G.ui.banner(o.t1, o.t2, true); if (o.mood === 'boss') play('gong'); let over = false;
  G.onSpar = (win) => { if (over) return; if (!win) { P.hp = P.hpM; P.inv = 2; G.ui.sub(...o.fall); play('heal'); return; } over = true; e.inv = 99; e.pass = 1; e.state = 'rest'; e.atk = null; e.a.stop(); e.a.hold(o.end); G.slowmo(.8, .3); later(1.1, () => { G.boss = null; G.arena = null; Snd.mood = 'calm'; P.reset(); P.inv = 9; if (e.a.root.position.distanceTo(P.pos) > 4) { P.pos.set(e.pos.x + .4, G.world.floor(e.pos.x + .4, e.pos.z + 2.6, e.pos.y + 1), e.pos.z + 2.6); } P.a.yaw = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z); e.a.yaw = P.a.yaw + Math.PI; done(e); }); }; });
async function lesson() {
  const f = F(); let gang; await remember('morn', [86, -133.5, Math.PI], { ...WEAR, scale: .88, ribbon: '#c9a552' }, () => { gang = cast('gang', '서문강', { ...FOE.seo.look[0], robe: '#5b7584', trim: '#e8e2d2', stern: 0 }, 80.5, -139.5, 1.1, 'back'); cast('sb', '백운 진인', BAEK, 86, -140, 0, 'back'); });
  await scene(async () => { await say('백운 진인', '왔느냐. 눈이 녹으니 종소리가 멀리 가는구나. 자, 검을 들어라.'); await say(ME, '스승님, 저는 언제 이름을 받습니까? 사형은 열 살에 받았다던데.'); await say('서문강', '열한 살이다. 그리고 뒤꿈치부터 딛지 말라니까. 온 산이 네 발소리에 깬다.'); await say('백운 진인', '허허. 이름은 부를 사람이 있어야 이름이지. 우선 한 수 받아 보아라. 흘리기란 막는 것이 아니라, 상대의 검이 하려는 말을 끝까지 들어 주는 것이다.'); }, near('sb'));
  { const n = near('sb'); n.a.dispose(); G.npcs = G.npcs.filter((q) => q !== n); }
  const e = await bout('baekT', 86, -140, { mood: 'fight', t1: '삼 년 전 새벽', t2: '스승의 가르침', fall: ['백운 진인', '괜찮다. 다시. 넘어진 자리가 네 자리다.'], end: 'idle' });
  await scene(async () => { await say('백운 진인', '곧다. 참 곧아. 하지만 곧은 나무가 먼저 부러지는 법이니, 휘는 것은 네 사형에게 배워라.'); await say(ME, '사형은 맨날 뒤꿈치 이야기만 합니다.'); G.focus(gang); await say('서문강', '네가 어디 있는지 다 들리니까 하는 소리다. …뭐, 들려서 좋을 때도 있고.'); G.focus(e); await say('백운 진인', '하나만 약속해라. 내가 늙어 너희 이름을 잊거든, 너희가 서로 불러 주어라. 그러면 되는 게다.'); }, e);
  await wakeUp([96.2, -131, -Math.PI / 2]); f.tag = 1; f.mem1 = 1; gain(60); await G.fade(0);
  await scene(async () => { await say(ME, '…그 약속을, 한 번도 떠올리지 않았다.'); await say(ME, '사형은 스승을 죽인 자다. 그렇게만 불러 왔다. 이름으로 부르지 않은 지 백 일이다.'); }); G.ui.banner('이름패를 얻었다', '하늘문에 걸고 운해대로 오르자'); save();
}
async function thatNight() {
  await remember('night', [86, -131.5, Math.PI], { ...FOE.seo.look[0], robe: '#3a4552', weapon: 'sword' }, () => cast('sb', '백운 진인', { ...BAEK, ribbon: '#8d8a86' }, 86, -141.5, Math.PI, 'back')); chapter(5);
  await scene(async () => { const n = near('sb'); await say('서문강', '스승님. 밤이 찹니다. 검을 내려놓고 들어가시지요. …저, 강입니다.'); n.home = 0; await say('백운 진인', '강이? 강이는 산 아래 심부름을 보냈다. 너는 누구냐. 왜 내 제자의 옷을 입었느냐.'); await say('서문강', '막내가 저 방에서 자고 있습니다. 그쪽으로는 못 가십니다.'); await say('백운 진인', '비켜라!'); }, near('sb'));
  { const n = near('sb'); n.a.dispose(); G.npcs = G.npcs.filter((q) => q !== n); }
  const e = await bout('baek', 86, -141, { mood: 'boss', t1: '백 일 전 밤', t2: '백운 진인', fall: ['서문강', '아직이다. 내가 쓰러지면, 다음은 막내다.'], end: 'broken' });
  await scene(async () => { await say('백운 진인', '…강아. 강이구나.'); await say('서문강', '예, 스승님. 접니다.'); await say('백운 진인', '팔에서 피가 나는구나. 내가 그랬느냐.'); await say('서문강', '나뭇가지에 긁혔습니다.'); await say('백운 진인', '거짓말은 여전히 못하는구나. …지금은 맑다. 오래는 못 간다. 부탁한 것을, 지금 해 다오.');
    if (await ask(['…예, 스승님.', '못 합니다.']) === 1) await say('백운 진인', '그러면 다음에 내 앞에 서 있을 아이는 막내다. …강아. 네가 제일 힘든 걸 하는 게다. 미안하다.'); await say('백운 진인', '막내 이름은 솔이라고 지었다. 손이 떨려 새기지를 못했어. 네가 새겨 다오.'); await say('서문강', '…예.'); }, e);
}

/* ── 비무 ── */
function startSpar() {
  const n = near('nogae'); later(.05, () => { n.off = true; n.a.visible(false); G.player.hp = G.player.hpM; G.player.mp = G.player.mpM; G.player.pos.set(19, G.world.floor(19, 78, 9), 78); const e = spawn('nogae', 23, 79, { go: 1 }); e.state = 'chase'; e.cd = 1.2; G.boss = e; G.player.lock = e; G.arena = { x: 19, z: 77, r: 9 }; Snd.mood = 'fight'; G.ui.banner('비무', '노개'); let over = false;
    G.onSpar = (win) => { if (over) return; over = true; e.inv = 99; e.state = 'rest'; e.atk = null; e.a.stop(); e.a.hold('idle'); e.pass = 1; later(.9, async () => { G.boss = null; G.player.lock = null; G.arena = null; Snd.mood = 'calm'; G.player.reset(); G.player.hp = G.player.hpM; e.a.dispose(); G.enemies = G.enemies.filter((q) => q !== e); n.off = false; n.a.visible(true); await scene(async () => { if (win) { await say('노개', '허허, 졌다 졌어. 자세를 무너뜨리고 빈틈을 찌르는 것, 그게 전부다.'); await say('노개', '백운이 술에 취하면 보여 주던 수가 있지. 원래 네 사형 것이었는데, 네게는 때가 되면 알려 주라 하더구나.'); F().nogae = 2; learn('flash', '일섬'); gain(40); await say('노개', '하나만 묻자. 그자를 베고 나면, 다음 날 아침에는 무얼 할 테냐?'); } else await say('노개', '숨부터 골라라. 겁내지 말고, 빛이 보일 때 막으면 된다.'); }, n); save(); }); }; });
}
/* ── 두목들 ── */
export function triggers() {
  const p = G.player.pos, f = F(); if (G.mode !== 'play' || G.boss) return;
  if (!f.gwak && G.gwak && Math.hypot(p.x + 78, p.z + 66) < 9.5 && p.y > 8) return gwakIntro(); if (!f.end && G.seo && p.z < -201 && Math.abs(p.x) < 16 && p.y > 48) return f.seoDone ? seoEnd(G.seo) : seoIntro();
  if (f.hong && !f.wiji && !f.gwak && p.z < 47 && p.z > 24) return wijiMeet(); if (G.wiji && Math.hypot(p.x - 91.2, p.z + 143.6) < 7.5 && p.y > 24) return wijiIntro();
}
function arenaStart(e, a) { G.arena = a; e.pass = 0; e.go = 1; e.state = 'chase'; e.cd = 1.3; G.boss = e; G.player.lock = e; e.a.hold('guardIdle'); Snd.mood = 'boss'; G.ui.banner(e.T.title, e.T.name, true); play('gong'); }
async function wijiMeet() {
  const f = F(), P = G.player, n = cast('wj', '위지현', WIJI, P.pos.x + 1.4, P.pos.z - 4.2, 0, 'back'); n.a.yaw = n.home = Math.atan2(P.pos.x - n.pos.x, P.pos.z - n.pos.z); P.a.yaw = n.home + Math.PI;
  await scene(async () => { await say('위지현', '걸음을 멈춰라. 솔잎 무늬 검이라… 청송문이군.'); await say('위지현', '무림맹 감찰사 위지현이다. 스승을 해치고 달아난 서문강을 쫓고 있다. 그자를 아는가?');
    if (await ask(['저도 그자를 찾고 있습니다. 제 사형입니다.', '모르는 일입니다.']) === 0) { f.wiji = 'trust'; G.S.honor++; G.S.done.hall1 = 1; await say('위지현', '…솔직하군. 그럼 나도 하나 말해 주지. 네 스승의 상처는 하나였다. 곧고, 깊고, 망설인 자국이 있었다.'); await say(ME, '망설인 자국이라니요.'); await say('위지현', '칼끝이 한 번 멈췄다가 들어갔다. 미워서 벤 자는 그러지 않는다. 산 위의 부하들에게 네 길은 막지 말라 일러두지.'); }
    else { f.wiji = 'hide'; await say('위지현', '거짓말을 할 때 검집을 만지는 버릇이 있군.'); await say('위지현', '산에 오르면 내 부하들이 길을 막을 것이다. 그때는 말이 아니라 검으로 대답해라.'); } }, n);
  chapter(2); save(); n.home += 2.4; later(1.6, () => { if (!G.npcs.includes(n)) return; G.fx.ink(n.a.chest(new THREE.Vector3()), 18, '#1b191e', 3, .2); n.a.dispose(); G.npcs = G.npcs.filter((q) => q !== n); });
}
async function wijiIntro() {
  const e = G.wiji, f = F(); for (const q of G.enemies) if (q.group === 'hall2' || q.group === 'hall1') { q.pass = 1; q.state = 'rest'; q.atk = null; q.a.stop(); q.a.hold('idle'); }
  await scene(async () => { if (!f.wijiMet) { f.wijiMet = 1;
    if (f.wiji === 'trust') { await say('위지현', '왔군. 이 집은 이미 다 뒤졌다. 서문강은 산꼭대기에 있고, 달아날 생각이 없어 보인다.'); await say(ME, '그럼 비켜 주십시오. 제가 먼저 만나겠습니다.'); await say('위지현', '네가 그를 죽이면 나는 너를 잡아야 한다. 죽지 않을 실력인지, 죽이지 않을 마음인지 봐야겠다.'); }
    else { await say('위지현', f.wiji ? '모르는 일이라더니, 제 발로 집에 돌아왔군.' : '무림맹 감찰사 위지현이다. 여기는 살인이 있었던 집이다. 너는 누구냐.'); await say(ME, '여기는 내 집입니다. 내 이름패를 찾으러 왔을 뿐입니다.'); await say('위지현', '서문강과 한패인지, 그를 벨 사람인지. 어느 쪽이든 그냥 보낼 수는 없다.'); } await say('위지현', '검을 뽑아라. 검은 말보다 거짓말을 못하니까.'); } else await say('위지현', '포기하지 않는군. 좋다. 한 번 더.'); }, e);
  for (const q of G.enemies) if (q.group === 'hall2' || q.group === 'hall1') { q.dead = true; q.state = 'dead'; q.st = .01; q.puff = 1; q.a.visible(false); } arenaStart(e, { x: 86, z: -138, r: 12 });
}
async function wijiEnd(e) {
  const f = F(), S = G.S, P = G.player; P.reset(); G.arena = null; P.pos.set(e.pos.x + (86 - e.pos.x > 0 ? 2.3 : -2.3), e.pos.y, e.pos.z); P.a.yaw = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z); e.a.yaw = P.a.yaw + Math.PI;
  await scene(async () => { await say('위지현', '…졌다. 이상한 검이군. 살기가 없어.'); await say(ME, '사형을 베러 가는 길입니다.'); await say('위지현', '그럼 네 검이 너보다 먼저 아는 거겠지.'); await say('위지현', '석 달을 뒤졌지만 풀리지 않는 게 있다. 백운 진인의 검에도 피가 묻어 있었다. 서문강의 피다. 그런데 그자는, 스승이 먼저 검을 들었다는 말을 누구에게도 하지 않았다.');
    if (await ask(['증거가 있으면 어찌하실 겁니까.', '맹의 일에는 관심 없습니다.']) === 0) await say('위지현', '법은 글을 읽는다. 백운 진인이 직접 쓴 글 한 줄이라도 있으면, 나는 그대로 적어 올리겠다.'); else await say('위지현', '관심을 두는 게 좋을 거다. 글 한 줄이 사람 하나를 살리기도 하니까.'); await say('위지현', '해가 뜨면 나도 산에 오른다. 그때까지는 네 시간이다.'); }, e);
  f.wijiDone = 1; P.inv = 0; G.boss = null; gain(150); applyState(); P.full(); G.ui.banner('빈 문파', '살림채의 순덕 할멈과 이야기하고, 스승의 방을 살펴보자'); save();
}
async function gwakIntro() { const e = G.gwak, f = F(); await scene(async () => { if (!f.gwakMet) { f.gwakMet = 1; await say('곽철', '청송문 옷이로군. 석 달 동안 기다린 게 너냐?'); await say(ME, '산문 열쇠를 내놔라.'); await say('곽철', '받은 돈이 있어서 말이다. 「막내가 오거든 막아라. 다만 죽이지는 마라.」 이상한 주문이지. 비싸게 받았으니 묻지는 않았다.'); await say(ME, '…누가 그런 부탁을 했나.'); await say('곽철', '이기면 말해 주마!'); } else await say('곽철', '끈질긴 놈. 다시 와라!'); }, e); arenaStart(e, { x: -72, z: -66, r: 14 }); }
async function seoIntro() { const e = G.seo, f = F(), S = G.S; e.a.yaw = 0; await scene(async () => { if (!f.seoMet) {
  f.seoMet = 1; await say('서문강', '왔구나. 발소리만 듣고도 알았다. 뒤꿈치부터 딛는 버릇, 아직 못 고쳤네.'); await say(ME, '서문강. 스승님을 왜 죽였나.'); await say('서문강', '…내가 죽였다. 그것 말고 네가 알아야 할 것은 없다.');
  if (knows()) { const c = await ask(['스승님이 부탁하신 일이지요.', '(아무 말 없이 검을 뽑는다)']); if (c === 0) { f.told = 1; await say('서문강', '…!'); await say('서문강', '누구에게 들었느냐. 아니, 됐다. 알아도 달라지는 건 없다. 이 손이 한 일이다.'); await say('서문강', '말로는 믿을 수 없다. 검을 뽑아라. 네 검이 곧은지 보겠다.'); return; } }
  await say('서문강', '백 일을 기다렸다. 뽑아라, 막내야. 스승의 검이 어디까지 왔는지 보자.'); } else await say('서문강', '숨을 골랐으면, 다시.'); }, e); arenaStart(e, { x: 0, z: -207, r: 17 }); }
G.onPhase = (e) => { e.phase = 2; e.inv = 4; e.state = 'rest'; e.atk = null; e.post = 0; e.a.stop(); e.a.hold('back'); e.hp = Math.min(e.hp, e.hpM * .5); G.slowmo(.8, .25); play('gong'); if (e.type === 'seo') G.world.override = 'blood'; G.ui.sub(...(e.type === 'baek' ? ['백운 진인', '막내야… 거기 있느냐? 이리 나오너라. 스승이 검을 봐 주마.'] : ['서문강', F().told ? '좋다. 그럼 숨기지 않으마. 스승께 배운 전부다.' : '그 분노로는 부족하다. 나를 베려거든, 나만 보아라!'])); G.fx.ring(e.pos, 9, '#a3241c', 1, .3); G.shake = .5; later(2.6, () => { if (e.dead) return; e.state = 'chase'; e.cd = .3; e.inv = 0; e.a.hold('guardIdle'); }); };
G.onBoss = (e) => { G.player.lock = null; G.player.inv = 99; Snd.mood = 'calm'; later(1.7, () => ({ gwak: gwakEnd, wiji: wijiEnd, seo: seoEnd })[e.type](e)); };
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
const knows = () => { const f = F(); return !!(f.letter || f.diary || (f.torn && f.clue)); };
async function seoEnd(e) {
  const f = F(), S = G.S, P = G.player; P.reset(); G.arena = null; P.pos.x = e.pos.x; P.pos.z = e.pos.z + 2.4; P.pos.y = G.world.floor(P.pos.x, P.pos.z, P.pos.y + 1); P.a.yaw = Math.PI; e.a.yaw = 0; const know = knows(), proof = f.letter || f.diary; let end; f.seoDone = 1; save();
  await scene(async () => {
    await say('서문강', '하… 다 컸구나. 이제 뒤꿈치 소리도 안 나네.'); await say('서문강', '망설이지 마라. 네가 할 일을 해라, 막내야.');
    const o = ['벤다.', '검을 거둔다.']; if (know) o.push(f.letter ? '스승의 편지를 내민다.' : f.diary ? '스승의 일기를 내민다.' : '스승의 병을 알고 있다고 말한다.'); const c = await ask(o);
    if (c === 0) { end = 'revenge'; G.fx.arc(P.pos, P.a.yaw, 1.2, -1.5, 1, 3.6, '#121015', '#ffffff', .6); play('big'); play('gong'); G.fx.ink(e.a.chest(new THREE.Vector3()), 50, '#8f201b', 6, .15); e.a.hold('down'); await say('서문강', '…잘했다. 밥은… 꼭 챙겨 먹고….'); if (know) await say(ME, '알고 있었다. 알면서 베었다.'); else await say(ME, '왜 마지막에 웃었을까. 물어볼 사람이 없다.'); comes(e); G.focus(near('wj')); await say('위지현', '…늦었군.'); await say('위지현', proof ? '그 품에 든 것, 백운 진인의 글씨군. 읽고도 벤 건가. …아니, 묻지 않겠다.' : '방금 알아낸 게 있어서 뛰어왔다. 이제는 말해 줘도 소용이 없겠군.'); }
    else if (c === 1) { end = 'sheath'; await say(ME, '여기서 끝냅니다. 당신을 용서한 게 아닙니다. 내가 이 검을 더 들고 있을 수가 없습니다.'); await say('서문강', '…그래. 그걸로 됐다. 스승께서도 그 말을 듣고 싶으셨을 거다.'); await say(ME, know ? '진실을 묻지 않았다. 사형도 내가 안다는 걸 모르는 척했다.' : '아직 듣지 못한 말이 있는 것 같았다. 언젠가 물어보기로 했다.'); comes(e); G.focus(near('wj')); await say('위지현', '벨 줄 알았는데.'); await say(ME, '저도 그럴 줄 알았습니다.'); await say('위지현', '서문강은 내가 데려간다. 다만 서두르지는 않겠다. 이 사건에는 빈칸이 많으니까.'); }
    else end = 'truth';
  }, e);
  if (end === 'truth') {
    await scene(async () => { e.a.hold('idle'); await say(ME, f.letter ? '사형. 태우라고 남에게 맡기지 말고, 직접 태웠어야지요.' : f.diary ? '창고 지붕 위에 있었습니다. 스승님이 다 적어 두셨어요.' : '스승님이 앓고 계셨지요. 사형이 모시고 약방에 갔고요. …혼자 다 하셨습니까.'); await say('서문강', '…….'); await say(ME, '그날 밤 이야기를 해 주십시오. 이번에는 끝까지 듣겠습니다.'); await say('서문강', '……눈이 그친 밤이었다.'); }, e);
    await thatNight(); await wakeUp([0, -209.5, Math.PI]); e = G.seo; e.pos.set(0, G.world.floor(0, -212, 999), -212); e.a.yaw = 0; e.a.hold('idle'); G.world.override = 'dawn'; Snd.mood = 'calm'; await G.fade(0);
    await scene(async () => {
      await say('서문강', '너는 그냥, 나를 미워하면 됐다. 그러면 너라도 스승을 온전하게 기억할 테니까.'); await say(ME, '백 일 동안 사형을 미워하느라, 스승님을 제대로 울어 보지도 못했습니다.'); await say('서문강', '…미안하다. 미안하다, 막내야.');
      comes(e); G.focus(near('wj')); await say('위지현', f.wiji || f.wijiDone ? '해가 떴다. 약속한 시간이다.' : '무림맹 감찰사 위지현이다. 서문강, 너를 데리러 왔다.');
      if (proof) { await say(ME, f.letter ? '스승님이 쓰신 편지입니다. 읽어 주십시오.' : '스승님이 쓰신 일기입니다. 읽어 주십시오.'); await say('위지현', '…….'); await say('위지현', '이 사건은 이렇게 적겠다. 「백운 진인, 병으로 세상을 떠남. 두 제자가 끝까지 곁을 지킴.」 …틀린 말은 없지?'); G.focus(e); await say('서문강', '…없습니다.'); await say(ME, '내려가요. 객잔 주인이 국밥 말아 준답니다. 둘이 와도 좋다고.'); if (f.tag) { await say('서문강', '그래. …가자, 솔아.'); await say(ME, '한 번만 더 불러 주십시오.'); await say('서문강', '가자, 솔아. 뒤꿈치 들고.'); } }
      else { end = 'lamp'; await say(ME, '사형은 죄가 없습니다. 스승님이 부탁하신 일입니다.'); await say('위지현', '믿는다. 하지만 나는 믿음을 적어 올릴 수가 없다. 글이 없으면, 서문강은 맹에 가서 직접 말해야 한다.'); G.focus(e); await say('서문강', '가겠습니다. 이제는 말할 수 있을 것 같으니.'); await say(ME, '…산문에 등불을 켜 두겠습니다. 밤마다요.'); await say('서문강', f.tag ? '기름 아껴라, 솔아. 오래 걸릴지도 모르니.' : '기름 아껴라. 오래 걸릴지도 모르니.'); }
    }, e);
  }
  f.end = end; (S.ends = S.ends || {})[end] = 1; gain(FOExp.seo); G.ending(end);
}
const comes = (e) => { const x = e.pos.x + 3.4, z = e.pos.z + 3.2; const n = cast('wj', '위지현', WIJI, x, z, 0, 'back'); n.a.yaw = n.home = Math.atan2(e.pos.x - x, e.pos.z - z); };
export const ENDING = {
  revenge: ['복수', ['원수를 갚았다. 강호는 그 이름을 오래 불렀다.', '산을 내려오는 길, 발소리를 놀려 줄 사람이 이제 아무도 없었다.', '객잔 주인은 말없이 국밥을 한 그릇만 내왔다.']],
  sheath: ['거둔 검', ['검은 운해대에 꽂아 두고 내려왔다.', '용서도 복수도 아니었지만, 그날 밤에는 꿈을 꾸지 않았다.', '이듬해 봄, 산 위에서 보낸 솔잎차 한 봉지가 객잔에 도착했다.']],
  truth: ['귀산', ['스승의 무덤 앞에 술 석 잔을 올렸다. 한 잔은 사형이 울며 엎질렀다.', '청송문의 산문은 다시 밤에도 열려 있다.', '새벽 종은 다시 셋씩 울린다. 늦잠 자는 날에는 하나만, 살살.', '뒤꿈치부터 딛는 발소리가 둘, 나란히 산길을 오른다.']],
  lamp: ['기다리는 등불', ['서문강은 묶이지 않은 손으로 산을 내려갔다.', '맹의 재판은 길었다. 감찰사 한 사람이 끝까지 빈칸을 빈칸이라고 적었다.', '막내는 밤마다 산문에 등불을 켰다. 겨울이 가고, 솔잎이 새로 돋았다.', '어느 새벽, 뒤꿈치부터 딛는 발소리가 산길을 올라왔다. 이번에는 사형의 것이었다.']],
};
export function endLine() { const h = G.S.honor; if (F().gwak === 'spare' && h >= 3) return '흑풍채가 있던 자리에는 표국이 섰다. 표두는 청송문 짐이라면 삯을 받지 않는다.'; return h >= 3 ? '청석촌 아이들은 흰 옷의 검객 흉내를 내며 논다.' : h <= -1 ? '청석촌 사람들은 고마워하면서도, 눈은 마주치지 않았다.' : '청석촌에는 다시 등불이 켜졌다.'; }
export function quest() {
  const f = F(), S = G.S, W = G.world, L = []; const at = (x, z) => ({ x, y: W.h(x, z), z });
  if (G.mem) return [[G.S.flags.seoDone ? '막내에게 가지 못하게 막자' : '스승에게 한 수 배우자', null]];
  if (!f.hong) L.push(['청석객잔 주인에게 서문강의 행방을 묻자', at(-11.2, 62.2)]); else if (!f.gwak) L.push(['흑풍채 두목 곽철에게서 산문 열쇠를 얻자', at(-78, -66)]); else if (!f.gate) L.push(['갈림길의 청송산문을 열자', at(...W.gatePos)]); else if (!f.gate2) L.push(!f.wijiDone ? ['산길 동쪽의 청송문에 들러 이름패를 찾자', at(90, -141)] : !f.tag ? ['스승의 방에 들어가 보자', at(...W.spots.door)] : ['하늘문에 이름패를 걸자', at(...W.gate2Pos)]); else if (!f.end) L.push(['운해대에서 서문강을 만나자', at(0, -205)]); else L.push(['이야기가 끝났다', null]);
  if (f.herb === 1) L.push([S.herbs < 3 ? `소연: 대숲에서 청심초 캐기 (${S.herbs}/3)` : '소연에게 청심초를 가져다주자', null]); if (f.hong && f.nogae !== 2) L.push(['물가의 거지 영감과 이야기해 보자', null]); if (f.wijiDone && !f.gate2) { const n = Object.keys(f.tr || {}).length; if (n < 3) L.push([`청송문에 남은 흔적 보기 (${n}/3)`, null]); if (f.hal && !f.diary) L.push(['스승이 오르던 창고 지붕에는 무엇이 있을까', null]); } return L;
}
/* 여정: 지나온 이야기를 지금 아는 만큼만 적는다 */
export function journal() {
  const f = F(), L = [], C = (n, ...q) => { const l = q.filter(Boolean); if (l.length) L.push([`제${n}장 ${CH[n][0]}`, l]); };
  C(1, '스승이 돌아가신 지 백 일. 사라진 대사형 서문강을 찾아 산을 내려왔다.', f.hong && '객잔 주인 홍낭이 말했다. 서문강은 석 달 전 이 길을 지났고, 그날 밤 소리도 못 내고 울었다고.', f.clue && '약방 소연이 말했다. 스승은 주화입마를 앓았고, 서문강이 제 팔에서 피를 흘리며 모시고 왔다고.', f.nogae === 2 && '노개에게서 일섬을 배웠다. 「그자를 베고 나면, 다음 날 아침에는 무얼 할 테냐?」');
  C(2, f.wiji === 'trust' && '무림맹 감찰사 위지현에게 사실대로 말했다. 스승의 상처에는 망설인 자국이 있었다고 한다.', f.wiji === 'hide' && '무림맹 감찰사 위지현에게 모르는 일이라고 했다. 믿지 않는 눈치였다.', f.gwak && '흑풍채 두목 곽철에게 이겼다. 나를 막아 달라고 부탁한 사람은 서문강이었다.', f.letter && '곽철을 살려 보내고 스승의 편지를 받았다. 스승이 사형에게 손을 빌려 달라 부탁했다.', f.torn && '곽철을 베었다. 남은 편지는 피에 젖어 몇 마디만 읽을 수 있었다.');
  C(3, f.gate && '산문을 열고 백 일 만에 돌아왔다.', f.wijiDone && '빈 문파에서 위지현과 겨루어 이겼다. 백운 진인이 직접 쓴 글이 있으면 그대로 적어 올리겠다고 했다.', f.mem1 && '스승의 방에서 이름패를 찾았다. 「솔」이라고 새겨져 있었다. 삼 년 전 새벽의 약속이 떠올랐다.', f.diary && '창고 지붕에서 스승의 일기를 찾았다. 강이에게는 죄가 없다고 적혀 있었다.');
  C(4, f.gate2 && '하늘문에 이름패를 걸었다. 사형의 이름패 옆자리가 비어 있었다.', f.seoMet && '운해대에서 서문강을 만났다. 「내가 죽였다. 그것 말고 네가 알아야 할 것은 없다.」', f.seoDone && '서문강을 이겼다. 이제 내가 고를 차례다.');
  return L;
}
