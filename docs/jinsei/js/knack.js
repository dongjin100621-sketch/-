/* 소질: 예체능과 손재주의 재능. 태어날 때 정해지지만 보이지 않는다.
   해 보면 친구가 먼저 눈치채고, 더 해 보면 선생님이 이름을 붙여 준다. 그때부터 상태창에 등급이 보인다.
   숫자는 전부 [가정]. 배열은 C, B, A, S 순서이고 등급이 나올 확률은 rules.js의 gifts.grade를 함께 쓴다. */
'use strict';
const KNACK = (() => {
  const RULE = {
    count: { 0: 30, 1: 45, 2: 25 },           // 몇 가지를 타고나는지
    grow: [0.2, 0.35, 0.6, 0.95],             // 부 활동 실력과 취미가 더 빨리 느는 몫
    match: [2, 4, 7, 11],                     // 대회와 공모전 점수
    fest: [4, 7, 11, 16],                     // 체육제와 문화제
    hire: [4, 8, 13, 20], work: [2, 4, 7, 10],// 뽑힐 때, 일하는 솜씨
    unsure: 0.6,                              // 아직 모르는 동안에는 이만큼만 쓴다
    need: [16, 13, 10, 7], hint: 0.4,         // 해 본 달이 이만큼 쌓이면 선생님이 알아본다. 그 hint만큼에서 친구가 먼저
    clue: 0.007, clueAge: [7, 15],            // 수업 시간에 스치듯 드러날 확률(한 달)
    late: 12                                  // 취미만으로 음악과 그림의 길이 열리는 취미의 깊이
  };
  /* club, hobby, job, fest = 이 소질이 쓰이는 곳. clue = 수업 시간, hint = 친구의 말, tell = 선생님의 말 */
  const LIST = {
    arm:   { name: '강한 어깨', field: '야구', club: ['baseball'], hobby: ['baseball'], job: ['pro'], desc: '던진 공이 남들보다 한 뼘 더 간다',
      clue: ['담장 너머로 사라진 공', '체육 시간에 던진 공이 담장을 넘어갔다. 선생님이 공보다 이쪽을 오래 보았다.'], hint: ['빨갛게 부은 손바닥', '공을 받던 {f|이} 글러브를 벗고 손을 흔들었다. "야, 살살 던져." 살살 던진 것이었다.'], tell: ['포수 미트에서 나는 소리', '{t|이} 공을 하나 더 던져 보라고 했다. 또 하나 더. 열 개째에 말했다. "그 어깨는 배워서 되는 게 아니야."'] },
    foot:  { name: '공이 붙는 발', field: '축구', club: ['soccer'], job: ['pro'], desc: '공이 발에서 떨어지지 않는다',
      clue: ['돌멩이를 차며 걷는 하굣길', '학교에서 집까지 돌멩이 하나를 차고 왔다. 한 번도 놓치지 않았다는 것을 현관에서 알았다.'], hint: ['발밑에 멈춘 공', '{f|이} 공을 뺏으려다 세 번 넘어졌다. "너 발에 풀 발랐어?"'], tell: ['혼자 남아 차는 공', '{t|이} 비디오를 멈추고 발을 가리켰다. "공을 안 보고 있지. 이건 가르친 적이 없는데."'] },
    wind:  { name: '바람 같은 다리', field: '육상', club: ['track'], job: ['athlete'], fest: ['anchor'], desc: '첫 세 걸음에서 이미 앞서 있다',
      clue: ['술래가 없는 술래잡기', '술래잡기에서 끝까지 안 잡혔다. 나중에는 아무도 쫓아오지 않았다.'], hint: ['저만치 뒤에서 멈춘 친구', '역까지 뛰자고 했는데 {f|은} 보이지 않았다. 한참 뒤에 와서 말했다. "뛰자고 했지, 날자고 안 했어."'], tell: ['두 번 확인한 초시계', '{t|이} 초시계를 두 번 확인하고 한 번 더 뛰라고 했다. 숫자는 같았다. "이 다리, 아껴 써라."'] },
    blade: { name: '틈을 읽는 눈', field: '검도', club: ['kendo'], job: ['athlete'], desc: '상대가 움직이기 직전이 보인다',
      clue: ['날아온 지우개를 잡은 손', '뒤에서 날아온 지우개를 돌아보지 않고 잡았다. 던진 아이가 더 놀랐다.'], hint: ['가위바위보 열한 번', '{f|과} 가위바위보를 해서 열한 번을 이겼다. "내 손 말고 어깨 봤지?" 들켰다.'], tell: ['멈춘 칼끝', '{t|이} 칼을 내리고 웃었다. "내가 치려는 걸 먼저 봤지. 삼십 년 걸려서 배우는 거야, 그건."'] },
    pitch: { name: '절대음감', field: '음악', club: ['brass'], hobby: ['piano'], job: ['musician'], circle: ['band'], fest: ['band'], desc: '모든 소리에 이름이 있다',
      clue: ['반 음 낮은 종소리', '수업 종이 어제보다 낮다고 말했다. 아무도 믿지 않았다. 다음 주에 종을 고치는 사람이 왔다.'], hint: ['냉장고 소리의 음이름', '{f|이} 냉장고 소리가 시끄럽다고 해서 "라 플랫이야"라고 했다. {f|은} 한참 이쪽을 보았다. "그걸 어떻게 알아?"'], tell: ['등 뒤에서 눌린 건반', '{t|이} 뒤돌아 있으라고 하고 건반을 눌렀다. 여섯 개를 한꺼번에 눌러도 전부 말했다. {t|은} 뚜껑을 천천히 닫고 말했다. "너는 소리가 보이는구나."'] },
    voice: { name: '멀리 가는 목소리', field: '노래와 무대', club: ['drama'], job: ['actor'], circle: ['band'], fest: ['cheer', 'band', 'play'], desc: '작게 말해도 맨 뒤까지 닿는다',
      clue: ['합창 연습 중인 강당', '합창 시간에 선생님이 "한 명만 조금 작게"라고 했다. 모두 돌아보았다.'], hint: ['돌아본 길 건너의 사람들', '{f|을} 불렀는데 길 건너 사람들까지 돌아보았다. "너는 비밀 얘기 못 하겠다."'], tell: ['강당 맨 뒤의 의자', '{t|이} 강당 맨 뒤에 앉아서 평소처럼 말해 보라고 했다. 끝까지 듣고 손을 들었다. "마이크 치워라."'] },
    mask:  { name: '남이 되는 얼굴', field: '연기', club: ['drama'], job: ['actor'], fest: ['play'], desc: '다른 사람의 걸음으로 걸을 수 있다',
      clue: ['교탁 앞에서 걷는 흉내', '교장 선생님 걸음을 흉내 냈다. 반 전체가 일어나 인사했다. 뒤에 진짜가 있었다.'], hint: ['웃다가 멈춘 얼굴', '{f|의} 말투를 흉내 냈더니 {f|이} 웃다가 멈췄다. "나 진짜 그래?" 조금 무서워하는 얼굴이었다.'], tell: ['빈 무대 위의 의자 하나', '{t|이} 의자에 앉아 누군가를 기다려 보라고 했다. 삼 분이 지났다. {t|은} 시계를 보고 말했다. "정말로 누가 올 것 같았어."'] },
    color: { name: '색을 보는 눈', field: '그림', club: ['art'], hobby: ['draw'], job: ['illust', 'designer'], fest: ['show'], desc: '남들이 하나로 보는 색이 여럿으로 보인다',
      clue: ['파란색 크레용 네 개', '하늘을 그리는데 파란색을 네 개 썼다. 짝이 "하늘은 하나잖아"라고 했다.'], hint: ['창밖의 회색 지붕들', '{f|이} 회색 옷을 골라 달라고 했다. 이쪽은 초록이고 저쪽은 보라라고 했더니 {f|은} 둘 다 회색이라고 했다.'], tell: ['이젤 앞에 오래 서 있는 사람', '{t|이} 그림 앞에 오래 서 있었다. "이 그림자, 왜 주황으로 칠했어?" 그렇게 보였다고 했다. {t|은} 고개를 끄덕였다. "보이는 거구나."'] },
    story: { name: '이야기가 오는 귀', field: '글', club: ['drama'], hobby: ['story'], job: ['creator'], desc: '지나가는 말이 이야기의 첫 줄이 된다',
      clue: ['빨간 글씨가 길어진 작문', '작문 공책이 돌아왔다. 선생님의 빨간 글씨가 이쪽 글보다 길었다. 마지막 줄은 "그래서 어떻게 됐어?"였다.'], hint: ['내릴 역을 지나친 두 사람', '전철에서 지어낸 이야기를 하다가 {f|이} 내릴 역을 지나쳤다. "다음은?" 다음은 아직 없었다.'], tell: ['접힌 자국이 많은 원고', '{t|이} 원고를 돌려주었다. 접힌 자국이 많았다. "세 번 읽었어. 고칠 데를 찾으려고 읽었는데 못 찾았어."'] },
    gear:  { name: '기계의 마음', field: '만들기', club: ['science'], hobby: ['train'], job: ['dev', 'researcher'], desc: '고장 난 곳이 먼저 눈에 들어온다',
      clue: ['다시 움직이는 교실 시계', '멈춘 교실 시계를 떼어서 다시 걸었더니 움직였다. 무엇을 했는지는 설명하지 못했다.'], hint: ['나사가 두 개 남은 책상', '{f}의 고장 난 라디오를 고쳤다. 나사가 두 개 남았다. {f|은} 소리가 전보다 좋다고 했다.'], tell: ['덮개를 연 기계', '{t|이} 하루 종일 못 찾던 고장을 들여다보고 "여기요"라고 했다. {t|은} 맞는지 보기도 전에 한숨을 쉬었다. "너, 이거 계속해라."'] },
    taste: { name: '타고난 혀', field: '요리', hobby: ['cook'], job: ['craft'], fest: ['cafe'], desc: '한 입에 무엇이 모자란지 안다',
      clue: ['반쯤 남은 급식 국그릇', '급식 국이 어제와 다르다고 했다. 조리사 아주머니가 나와서 간장을 바꿨다고 말했다.'], hint: ['간을 보는 숟가락 하나', '{f}의 냄비에 식초를 세 방울 넣었다. {f|은} 한 입 먹고 말없이 접시를 다시 내밀었다.'], tell: ['깨끗하게 비운 접시', '{t|이} 접시를 비우고 물을 한 잔 마셨다. "누구한테 배웠어?" 아무한테도 배우지 않았다. "그럴 줄 알았어."'] },
    eye:   { name: '작은 것을 보는 눈', field: '관찰', hobby: ['insect'], job: ['researcher'], desc: '모두가 지나친 것 앞에서 멈춘다',
      clue: ['나무껍질과 같은 색의 나방', '소풍에서 나무를 가리켰다. 다들 나무만 보았다. 나방이 날아오르고 나서야 소리를 질렀다.'], hint: ['풀밭에 엎드린 사람', '{f|이} 잃어버린 반지를 풀밭에서 이 분 만에 찾았다. "나는 삼십 분을 찾았는데." 반짝이는 게 아니라 풀이 누운 쪽을 보면 된다.'], tell: ['돋보기와 표본 상자', '{t|이} 표본 두 개를 내밀었다. 같은 이름이 붙어 있었다. 다리 마디가 다르다고 했더니 {t|은} 도감을 펴고 한참 말이 없었다. "네 말이 맞다."'] },
    play:  { name: '판을 읽는 손', field: '게임', hobby: ['game'], job: ['dev'], desc: '처음 보는 규칙도 세 판이면 안다',
      clue: ['한 장만 남은 카드', '비 오는 날 교실에서 카드놀이를 했다. 규칙을 처음 들은 판부터 이겼다.'], hint: ['내려놓은 조종기', '{f|이} 조종기를 내려놓았다. "네가 하는 거 보는 게 더 재밌어."'], tell: ['화면에 남은 기록', '{t|이} 기록을 보고 몇 년 했느냐고 물었다. 석 달이라고 했다. {t|은} 웃지 않았다.'] }
  };
  function make(h) {
    const { R, chance, weighted, josa, living, byC, partnerOf, crushes, age } = h, G = R.gifts.grade;
    const roll = S => { // 없던 때의 저장 파일이면 지금 정한다
      const W = Object.entries(RULE.count).map(([id, w]) => ({ id, w })), L = Object.keys(LIST).map(id => ({ id, w: 1 })); S.kn = {};
      for (let k = +weighted(S, W).id; k > 0; k--) { const id = weighted(S, L).id; L.splice(L.findIndex(x => x.id === id), 1); S.kn[id] = { g: +weighted(S, G.map(([, w], i) => ({ id: i, w }))).id, x: 0, s: 0 }; }
      return S.kn;
    };
    const of = S => S.kn || roll(S);
    const best = (S, key, id, arr) => { let v = 0; for (const k in of(S)) if ((LIST[k][key] || []).includes(id)) v = Math.max(v, arr[S.kn[k].g] * (S.kn[k].s === 2 ? 1 : RULE.unsure)); return v; };
    const friend = S => { const L = byC(living(S, 'friend')); return (S.school && L.find(f => f.tag === '같은 부') || L[0] || partnerOf(S) || crushes(S)[0] || {}).name; };
    const teacher = (S, by) => S.school && !/univ|senmon/.test(S.school.t) ? (by === 'club' && /baseball|soccer|track|kendo/.test(S.club) ? '감독' : by === 'club' ? '고문 선생님' : S.sc && S.sc.teacher ? S.sc.teacher + ' 선생님' : '담임 선생님') : by === 'job' ? '일을 가르쳐 준 선배' : S.school ? '교수' : '공민관의 강좌 선생님';
    const say = (S, t, by) => t.replace(/\{([ft])(?:\|([^}]+))?\}/g, (_, k, j) => { const w = k === 'f' ? friend(S) : teacher(S, by); return !j ? w : j === '의' ? w + '의' : josa(w, j); });
    function notice(S, id, by, B) { // 친구가 먼저, 선생님이 나중에
      const k = S.kn[id], need = RULE.need[k.g], K = LIST[id];
      if (k.s < 1 && k.x >= need * RULE.hint) { k.s = 1; if (friend(S)) { S.mind += 1; B.push([K.hint[0], say(S, K.hint[1], by), 1]); return true; } }
      if (k.s === 1 && k.x >= need) { k.s = 2; k.at = S.age; S.mind += 5; B.push([K.tell[0], say(S, K.tell[1], by) + ` 그날 처음으로 자기에게 ${josa(K.name, '이')} 있다는 것을 알았다.`, 1]); return true; }
      return false;
    }
    function step(S, n, B, active) {
      const a = age(S), kn = of(S); if (S.dead || a < 5) return; let said = false;
      for (const id in kn) { const K = LIST[id], k = kn[id]; if (k.s === 2) continue; let x = 0, by = '';
        const go = (v, w) => { if (v > x) { x = v; by = w; } }, has = (key, v) => v && (K[key] || []).includes(v);
        if (active && has('club', S.club)) go(1 + 0.4 * Math.sqrt(n.club || 0), 'club'); if (n.hobby && has('hobby', S.hobbyId)) go(0.8 * Math.sqrt(n.hobby), 'hobby'); if (S.job && has('job', S.job.id)) go(0.8, 'job'); if (S.school && S.school.t === 'univ' && S.sc && has('circle', S.sc.circle)) go(0.7, 'circle');
        k.x += x; if (!said && x) said = notice(S, id, by, B);
        if (!said && !k.s && !k.c && a >= RULE.clueAge[0] && a < RULE.clueAge[1] && chance(S, RULE.clue)) { k.c = 1; said = true; B.push([K.clue[0], K.clue[1], 1]); }
      }
    }
    const tried = (S, o) => { for (const id in of(S)) if ((LIST[id].fest || []).includes(o)) S.kn[id].x += 3; }; // 축제에서 한 번 해 본 것도 경험이다
    const seen = S => Object.entries(S.kn || {}).map(([id, k]) => { const K = LIST[id]; return k.s === 2 ? { name: K.name, field: K.field, desc: K.desc, grade: G[k.g][0], at: k.at } : k.s || k.c ? { quote: k.s ? K.hint[0] : K.clue[0] } : null; }).filter(Boolean);
    const known = (S, id) => S.kn && S.kn[id] && S.kn[id].s === 2;
    return { RULE, step, tried, seen, known, grow: (S, key, id) => 1 + best(S, key, id, RULE.grow), match: (S, c) => best(S, 'club', c, RULE.match), fest: (S, o) => best(S, 'fest', o, RULE.fest), hire: (S, j) => best(S, 'job', j, RULE.hire), work: (S, j) => best(S, 'job', j, RULE.work),
      late: (S, id, hobby) => known(S, id) && S.hobbyId === hobby && S.hobbyPt >= RULE.late };
  }
  return { make, LIST };
})();
if (typeof module !== 'undefined') module.exports = KNACK;
