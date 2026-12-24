/* 송나라 성별 자료. 세 표로 나눈다.
   PROVINCES  성마다 한 줄. 모양은 자료집의 정규화 스키마 그대로다 (형식은 song.d.ts)
   GAZ        유적의 좌표와 치수. PROVINCES의 landmarks와 id로 잇는다
   CITIES     송나라 때의 도시. 좌표는 옛 성터나 옛 중심에 가까운 자리
   sure: c 좌표, f 치수와 꼴. 0이면 어림한 것이라 검사기가 알려 준다. from: 'added'는 자료집에 없어 덧붙인 것 */
const L = (id, name, type, role, more) => ({ id, name, type, role, ...more });
export const PROVINCES = [
  { province: 'Henan', name_ko: '허난성', era_tag: 'northern_song', tier: ['capital', 'prefecture'], palette_id: 'bianliang_red_post_grey_tile', roof_style: 'song_official', landmarks: [
    L('kaifeng_iron_pagoda', '개봉 철탑', 'octagonal_pagoda', 'plain_landmark', { stories: 13 }), L('song_imperial_tombs', '북송 황릉', 'tomb', 'ritual'), L('fan_pagoda', '번탑', 'hexagonal_pagoda', 'plain_landmark') ] },
  { province: 'Hebei', name_ko: '허베이성', era_tag: 'northern_song', tier: ['prefecture', 'pass'], palette_id: 'north_fort_grey', roof_style: 'gentle_heavy_eaves', landmarks: [
    L('liaodi_pagoda', '딩저우 랴오디탑', 'octagonal_pagoda', 'watch_tower'), L('lingxiao_pagoda', '정딩 링샤오탑', 'octagonal_pagoda', 'city_landmark'), L('moni_hall', '융싱사 마니전', 'hall', 'temple') ] },
  { province: 'Shanxi', name_ko: '산시성', era_tag: 'northern_song', tier: ['prefecture', 'county'], palette_id: 'shanxi_dark_wood_grey_wall', roof_style: 'gentle_heavy_eaves', landmarks: [
    L('shengmu_hall', '진사 성모전', 'hall', 'shrine'), L('xian_hall', '진사 헌전', 'hall', 'shrine', { era_tag: 'jin' }), L('yingxian_pagoda', '응현 목탑', 'octagonal_pagoda', 'city_landmark', { era_tag: 'liao', stories: 5, from: 'added' }) ] },
  { province: 'Shandong', name_ko: '산둥성', era_tag: 'northern_song', tier: ['prefecture', 'county'], palette_id: 'shandong_shrine_axis', roof_style: 'song_official', landmarks: [
    L('pizhi_pagoda', '영암사 피지탑', 'octagonal_pagoda', 'temple', { stories: 9 }), L('tiankuang_hall', '태산 대묘 천황전', 'hall', 'shrine'), L('xinglong_pagoda', '연주 흥륭탑', 'octagonal_pagoda', 'city_landmark', { stories: 13, from: 'added' }) ] },
  { province: 'Zhejiang', name_ko: '저장성', era_tag: 'southern_song', tier: ['capital', 'port'], palette_id: 'jiangnan_white_wall_black_tile', roof_style: 'slender_upturned_eaves', landmarks: [
    L('liuhe_pagoda', '육화탑', 'octagonal_pagoda', 'river_landmark', { stories: 7 }), L('bazi_bridge', '팔자교', 'stone_bridge', 'canal_crossing'), L('guyue_bridge', '고월교', 'stone_bridge', 'canal_crossing') ] },
  { province: 'Jiangsu', name_ko: '장쑤성', era_tag: 'southern_song', tier: ['prefecture', 'county'], palette_id: 'jiangnan_white_wall_black_tile', roof_style: 'slender_upturned_eaves', landmarks: [
    L('sanqing_hall', '현묘관 삼청전', 'hall', 'temple'), L('beisi_pagoda', '북사탑', 'octagonal_pagoda', 'city_landmark', { stories: 9 }), L('yunyan_pagoda', '운암사탑(호구탑)', 'octagonal_pagoda', 'hill_landmark', { stories: 7, era_tag: 'northern_song' }), L('ruiguang_pagoda', '서광탑', 'octagonal_pagoda', 'city_landmark', { stories: 7, era_tag: 'northern_song', from: 'added' }) ] },
  { province: 'Fujian', name_ko: '푸젠성', era_tag: ['northern_song', 'southern_song'], tier: ['port'], palette_id: 'minnan_granite_red_tile', roof_style: 'slender_upturned_eaves', landmarks: [
    L('luoyang_bridge', '낙양교', 'stone_bridge', 'sea_crossing', { era_tag: 'northern_song' }), L('anping_bridge', '안평교', 'stone_bridge', 'sea_crossing', { era_tag: 'southern_song' }), L('kaiyuan_east_pagoda', '개원사 동탑', 'octagonal_pagoda', 'city_landmark', { era_tag: 'southern_song' }), L('kaiyuan_west_pagoda', '개원사 서탑', 'octagonal_pagoda', 'city_landmark', { era_tag: 'southern_song' }) ] },
  { province: 'Hubei', name_ko: '후베이성', era_tag: 'southern_song', tier: ['prefecture', 'port'], palette_id: 'yangtze_timber', roof_style: 'song_official', landmarks: [
    L('wuying_pagoda', '무영탑', 'octagonal_pagoda', 'temple'), L('yellow_crane_tower', '황학루 옛터', 'timber_tower', 'river_landmark') ] },
  /* 아래는 자료집에 없는 성. 어디를 가도 빈 곳이 없게 바탕값만 넣었다 */
  ...[
    ['Beijing', '베이징', 'liao', ['capital'], 'liao_north', 'tang_deep_eaves', [L('tianning_pagoda', '천녕사탑', 'octagonal_pagoda', 'city_landmark', { stories: 13 })]],
    ['Tianjin', '톈진', 'liao', ['county'], 'liao_north', 'tang_deep_eaves', [L('dule_guanyin', '독락사 관음각', 'timber_tower', 'temple')]],
    ['Liaoning', '랴오닝성', 'liao', ['prefecture', 'county'], 'liao_north', 'tang_deep_eaves', [L('fengguo_hall', '봉국사 대웅전', 'hall', 'temple')]],
    ['Jilin', '지린성', 'liao', ['county'], 'liao_north', 'tang_deep_eaves', []],
    ['Heilongjiang', '헤이룽장성', 'jin', ['county'], 'liao_north', 'tang_deep_eaves', []],
    ['InnerMongolia', '내몽골', 'liao', ['prefecture', 'pass'], 'liao_north', 'tang_deep_eaves', [L('wanbu_pagoda', '만부화엄경탑', 'octagonal_pagoda', 'plain_landmark', { stories: 7 })]],
    ['Shanghai', '상하이', 'southern_song', ['county', 'port'], 'jiangnan_white_wall_black_tile', 'slender_upturned_eaves', [L('songjiang_square_pagoda', '송강 방탑', 'square_pagoda', 'city_landmark', { stories: 9, era_tag: 'northern_song' })]],
    ['Anhui', '안후이성', 'southern_song', ['prefecture', 'county'], 'jiangnan_white_wall_black_tile', 'song_official', []],
    ['Jiangxi', '장시성', 'southern_song', ['prefecture', 'county'], 'jiangnan_white_wall_black_tile', 'slender_upturned_eaves', []],
    ['Hunan', '후난성', 'southern_song', ['prefecture', 'county'], 'yangtze_timber', 'slender_upturned_eaves', []],
    ['Chongqing', '충칭', 'southern_song', ['prefecture', 'pass'], 'shu_timber', 'slender_upturned_eaves', []],
    ['Sichuan', '쓰촨성', 'southern_song', ['prefecture', 'county'], 'shu_timber', 'slender_upturned_eaves', []],
    ['Guizhou', '구이저우성', 'southern_song', ['county'], 'shu_timber', 'slender_upturned_eaves', []],
    ['Guangdong', '광둥성', 'northern_song', ['port', 'prefecture'], 'lingnan_grey_brick', 'slender_upturned_eaves', [L('liurong_pagoda', '육용사 화탑', 'octagonal_pagoda', 'city_landmark', { stories: 9 })]],
    ['Guangxi', '광시', 'southern_song', ['prefecture', 'county'], 'lingnan_grey_brick', 'slender_upturned_eaves', []],
    ['Hainan', '하이난성', 'southern_song', ['county'], 'lingnan_grey_brick', 'slender_upturned_eaves', []],
    ['Yunnan', '윈난성', 'dali', ['capital', 'county'], 'dali_white_wall', 'tang_deep_eaves', [L('qianxun_pagoda', '숭성사 천심탑', 'square_pagoda', 'temple', { stories: 16 }), L('chongsheng_north', '숭성사 북탑', 'octagonal_pagoda', 'temple', { stories: 10 }), L('chongsheng_south', '숭성사 남탑', 'octagonal_pagoda', 'temple', { stories: 10 })]],
    ['Shaanxi', '산시성(섬서)', 'northern_song', ['prefecture', 'pass'], 'loess_earth_wall', 'gentle_heavy_eaves', []],
    ['Gansu', '간쑤성', 'western_xia', ['prefecture', 'pass'], 'loess_earth_wall', 'gentle_heavy_eaves', []],
    ['Ningxia', '닝샤', 'western_xia', ['capital', 'pass'], 'loess_earth_wall', 'gentle_heavy_eaves', [L('chengtian_pagoda', '승천사탑', 'octagonal_pagoda', 'city_landmark', { stories: 11 })]],
    ['Qinghai', '칭하이성', 'beyond', ['county'], 'loess_earth_wall', 'gentle_heavy_eaves', []],
    ['Xinjiang', '신장', 'beyond', ['county'], 'oasis_mud_brick', 'gentle_heavy_eaves', []],
    ['Tibet', '티베트', 'beyond', ['county'], 'plateau_white_stone', 'gentle_heavy_eaves', []],
  ].map(([province, name_ko, era_tag, tier, palette_id, roof_style, landmarks]) => ({ province, name_ko, era_tag, tier, palette_id, roof_style, landmarks, from: 'added' })),
];
/* 자리는 OpenStreetMap(Nominatim), 치수와 연대는 웹에서 찾아 견준 값. ends 는 다리 양 끝 [위도, 경도], base_m 은 밑동의 지름, size_m 은 [너비, 깊이], face 는 앞이 보는 쪽 */
export const GAZ = {
  kaifeng_iron_pagoda: { hanja: '開封鐵塔', lat: 34.81663, lon: 114.36487, height_m: 55.88, base_m: 10.9, year: 1049, material: 'glazed_brick', sure: { c: 1, f: 1 }, text: '유약을 바른 갈색 벽돌로 쌓아서 쇠처럼 보여. 나무 공포까지 벽돌로 흉내 냈어.' },
  fan_pagoda: { hanja: '繁塔', lat: 34.7716, lon: 114.35654, stories: 9, height_m: 80, base_m: 28, material: 'brick', state: 'altered', sure: { c: 0, f: 0 }, text: '송나라 때는 여섯모 9층에 80미터가 넘었다고 전해. 지금은 아래 세 층만 남았어.' },
  song_imperial_tombs: { hanja: '永昭陵', lat: 34.74447, lon: 112.98006, sure: { c: 1, f: 0 }, text: '궁이에 모인 북송 황제들의 무덤 가운데 영소릉이야. 봉분 앞에 돌사람과 돌짐승이 줄지어 섰어.' },
  liaodi_pagoda: { hanja: '料敵塔', lat: 38.51034, lon: 114.99663, stories: 11, height_m: 83.7, base_m: 25, year: 1055, material: 'brick', sure: { c: 1, f: 0 }, text: '절의 탑이면서 북쪽 요나라의 움직임을 살피던 망루였어.' },
  lingxiao_pagoda: { hanja: '凌霄塔', lat: 38.14241, lon: 114.56951, stories: 9, height_m: 40.98, base_m: 12, year: 1045, material: 'brick_wood', sure: { c: 1, f: 0 }, text: '아래는 벽돌, 위는 나무로 지은 탑이야.' },
  moni_hall: { hanja: '摩尼殿', lat: 38.1444, lon: 114.57676, size_m: [33.29, 27.12], bays: [7, 7], double_eave: true, roof: 'hip_gable', cross: true, year: 1052, sure: { c: 0, f: 1 }, text: '네 면에 처마 낮은 채를 덧달아 십자 모양이 된 전각이야.' },
  shengmu_hall: { hanja: '聖母殿', lat: 37.70815, lon: 112.43513, size_m: [26.8, 21.2], bays: [7, 6], double_eave: true, roof: 'hip_gable', face: 'e', pool: true, dragon: true, year: 1032, sure: { c: 0, f: 0 }, text: '앞기둥에 나무 용이 감겨 있고, 앞 못에는 열십자 다리 어조비량이 놓였어.' },
  xian_hall: { hanja: '獻殿', near: { id: 'shengmu_hall', e: 52, s: 0 }, size_m: [11, 7.5], bays: [3, 2], roof: 'hip_gable', face: 'e', open: true, year: 1168, sure: { c: 0, f: 0 }, text: '금나라 때 다시 지은, 벽 없이 트인 전각이야.' },
  yingxian_pagoda: { hanja: '應縣木塔', lat: 39.56526, lon: 113.18199, height_m: 67.31, base_m: 30.27, year: 1056, material: 'wood', sure: { c: 1, f: 1 }, text: '나무로만 지은 높이 67미터의 탑이야. 이 땅은 그때 요나라였어.' },
  pizhi_pagoda: { hanja: '辟支塔', lat: 36.36333, lon: 116.97769, height_m: 54, base_m: 14, year: 1063, material: 'brick', sure: { c: 1, f: 0 }, text: '영암사 골짜기에 선 여덟모 9층 벽돌탑이야.' },
  tiankuang_hall: { hanja: '天貺殿', lat: 36.19471, lon: 117.12508, size_m: [48.7, 19.8], bays: [9, 5], double_eave: true, roof: 'hip', year: 1009, state: 'rebuilt', sure: { c: 0, f: 0 }, text: '태산에 제사 지내던 대묘의 큰 전각이야. 1009년에 짓고 여러 번 고쳤어.' },
  xinglong_pagoda: { hanja: '興隆塔', lat: 35.56096, lon: 116.82887, height_m: 54, base_m: 15, material: 'brick', sure: { c: 1, f: 0 }, text: '아래 일곱 층은 굵고 위 여섯 층은 가늘어, 탑 위에 탑이 선 듯해.' },
  liuhe_pagoda: { hanja: '六和塔', lat: 30.1983, lon: 120.12661, height_m: 59.89, base_m: 26, year: 1165, material: 'brick_wood', state: 'altered', sure: { c: 1, f: 0 }, text: '첸탕강을 굽어보는 탑이야. 열세 층 겉모습은 1900년에 고친 것이라, 여기서는 송나라의 일곱 층으로 세웠어.' },
  bazi_bridge: { hanja: '八字橋', lat: 30.00241, lon: 120.58753, ends: [[30.002407, 120.587459], [30.002427, 120.587617]], length_m: 27, width_m: 3.2, rise_m: 5, open_m: 4.5, year: 1256, form: 'hump', sure: { c: 1, f: 1 }, text: '물길 셋과 길 셋이 만나는 자리에 놓은 돌다리야. 내려가는 길이 여덟 팔 자로 벌어져.' },
  guyue_bridge: { hanja: '古月橋', lat: 29.16232, lon: 120.07234, ends: [[29.162422, 120.072456], [29.162219, 120.072236]], length_m: 31.2, width_m: 4.9, rise_m: 4.6, open_m: 14.5, year: 1213, form: 'hump', sure: { c: 1, f: 0 }, text: '길쭉한 돌을 꺾어 맞춘 남송의 아치 다리야.' },
  sanqing_hall: { hanja: '三清殿', lat: 31.31431, lon: 120.62203, size_m: [43, 25], bays: [9, 6], double_eave: true, roof: 'hip_gable', year: 1179, sure: { c: 0, f: 0 }, text: '쑤저우에 하나 남은 남송의 큰 나무 전각이야.' },
  beisi_pagoda: { hanja: '北寺塔', lat: 31.32454, lon: 120.6154, height_m: 76, base_m: 18, year: 1153, material: 'brick_wood', sure: { c: 1, f: 0 }, text: '옛 쑤저우 성 어디서나 보이던 9층 탑이야.' },
  yunyan_pagoda: { hanja: '雲巖寺塔', lat: 31.33799, lon: 120.57635, height_m: 47.7, base_m: 13.8, lean_m: 2.34, year: 961, material: 'brick', sure: { c: 1, f: 0 }, text: '꼭대기가 2미터 넘게 기운 탑이야.' },
  ruiguang_pagoda: { hanja: '瑞光塔', lat: 31.29132, lon: 120.61443, height_m: 43, base_m: 12, year: 1016, material: 'brick_wood', sure: { c: 1, f: 0 }, text: '쑤저우 남서쪽 물길 문 곁에 선 탑이야.' },
  luoyang_bridge: { hanja: '洛陽橋', lat: 24.95537, lon: 118.67681, ends: [[24.9536387, 118.6755166], [24.9571061, 118.678102]], length_m: 834, width_m: 7, spans: 47, year: 1059, form: 'beam', sure: { c: 1, f: 0 }, text: '바다로 드는 강어귀에 큰 화강암 들보를 걸친 다리야.' },
  anping_bridge: { hanja: '安平橋', lat: 24.7102, lon: 118.44427, ends: [[24.7127344, 118.455097], [24.7076646, 118.433445]], length_m: 2255, width_m: 4.4, spans: 331, year: 1151, form: 'beam', sure: { c: 1, f: 1 }, text: '길이가 다섯 리쯤이라 오리교라고도 불러.' },
  kaiyuan_east_pagoda: { hanja: '鎭國塔', lat: 24.91645, lon: 118.58192, stories: 5, height_m: 48.24, base_m: 18.5, year: 1250, material: 'stone', sure: { c: 1, f: 0 }, text: '나무탑의 모양을 돌로 옮겨 깎은 탑이야.' },
  kaiyuan_west_pagoda: { hanja: '仁壽塔', lat: 24.91674, lon: 118.57985, stories: 5, height_m: 45, base_m: 18, material: 'stone', sure: { c: 1, f: 0 }, text: '동탑과 마주 선 짝이야.' },
  wuying_pagoda: { hanja: '無影塔', lat: 30.5358, lon: 114.32962, stories: 7, height_m: 11.25, base_m: 4.2, year: 1270, material: 'stone', sure: { c: 1, f: 0 }, text: '남송이 끝나 갈 무렵 여러 층 나무탑을 흉내 내어 돌로 쌓은 작은 탑이야.' },
  yellow_crane_tower: { hanja: '黃鶴樓', lat: 30.54708, lon: 114.29704, stories: 3, height_m: 26, size_m: [24, 20], state: 'lost', sure: { c: 0, f: 0 }, text: '송나라의 황학루는 사라졌어. 지금 누각이 선 자리에, 송나라 누각의 짜임을 어림해서 세웠어.' },
  tianning_pagoda: { hanja: '天寧寺塔', lat: 39.89374, lon: 116.33978, height_m: 57.8, base_m: 17, year: 1120, material: 'brick', eaves: 'dense', sure: { c: 1, f: 0 }, text: '요나라의 남쪽 서울에 선, 처마를 촘촘히 겹친 탑이야.' },
  dule_guanyin: { hanja: '觀音閣', lat: 40.04422, lon: 117.39675, stories: 2, height_m: 22, size_m: [20.2, 14.3], year: 984, sure: { c: 0, f: 0 }, text: '큰 관음상을 품은 요나라의 누각이야.' },
  fengguo_hall: { hanja: '奉國寺', lat: 41.54229, lon: 121.24265, size_m: [48.2, 25.13], bays: [9, 5], roof: 'hip', year: 1020, sure: { c: 0, f: 1 }, text: '아홉 칸짜리 요나라의 큰 법당이야.' },
  wanbu_pagoda: { hanja: '萬部華嚴經塔', lat: 40.83693, lon: 111.87991, height_m: 55.5, base_m: 18, material: 'brick', sure: { c: 1, f: 0 }, text: '초원의 들에 홀로 선 요나라의 흰 탑이야.' },
  songjiang_square_pagoda: { hanja: '興聖敎寺塔', lat: 31.00655, lon: 121.24166, height_m: 42.5, base_m: 8.6, year: 1093, material: 'brick_wood', sure: { c: 1, f: 0 }, text: '네모난 9층 탑이라 방탑이라고 불러.' },
  liurong_pagoda: { hanja: '六榕寺花塔', lat: 23.13047, lon: 113.25454, height_m: 57.6, base_m: 12, year: 1097, material: 'brick_wood', sure: { c: 0, f: 1 }, text: '꽃처럼 화려해서 꽃탑이라고 불러.' },
  qianxun_pagoda: { hanja: '千尋塔', lat: 25.70864, lon: 100.14656, height_m: 69.13, base_m: 14, material: 'white_brick', eaves: 'dense', sure: { c: 0, f: 1 }, text: '대리국보다 앞선 남조 때 세운 네모난 탑이야.' },
  chongsheng_north: { hanja: '崇聖寺北塔', near: { id: 'qianxun_pagoda', e: -70, s: -48 }, height_m: 42.19, base_m: 9, material: 'white_brick', eaves: 'dense', sure: { c: 0, f: 0 }, text: '큰 탑 곁의 작은 여덟모 탑이야.' },
  chongsheng_south: { hanja: '崇聖寺南塔', near: { id: 'qianxun_pagoda', e: -70, s: 48 }, height_m: 42.19, base_m: 9, material: 'white_brick', eaves: 'dense', sure: { c: 0, f: 0 }, text: '큰 탑 곁의 작은 여덟모 탑이야.' },
  chengtian_pagoda: { hanja: '承天寺塔', lat: 38.46306, lon: 106.26527, height_m: 64.5, base_m: 15, material: 'brick', state: 'rebuilt', sure: { c: 1, f: 0 }, text: '서하가 1050년에 세운 절의 탑이야. 지금 탑은 1820년에 고쳐 쌓았어.' },
};
/* id, 송나라 때의 이름, 한자, 성, 위도, 경도, 등급, 그 도시만의 시대(없으면 성의 시대) */
export const CITIES = [
  ['kaifeng', '동경 개봉부', '東京', 'Henan', 34.7908, 114.3466, 'capital'], ['luoyang', '서경 하남부', '西京', 'Henan', 34.6831, 112.4623, 'prefecture'], ['shangqiu', '남경 응천부', '南京', 'Henan', 34.3843, 115.6134, 'prefecture'],
  ['zhending', '진정부', '眞定府', 'Hebei', 38.1424, 114.5695, 'prefecture'], ['dingzhou', '정주', '定州', 'Hebei', 38.5103, 114.9966, 'pass'],
  ['taiyuan', '태원부', '太原府', 'Shanxi', 37.87, 112.56, 'prefecture'], ['datong', '서경 대동부', '大同府', 'Shanxi', 40.0897, 113.2951, 'prefecture', 'liao'], ['yingzhou', '응주', '應州', 'Shanxi', 39.5605, 113.182, 'county', 'liao'],
  ['yanzhou', '연주', '兗州', 'Shandong', 35.561, 116.8289, 'prefecture'], ['fengfu', '봉부현', '奉符縣', 'Shandong', 36.1908, 117.1251, 'county'], ['qizhou', '제주', '齊州', 'Shandong', 36.6745, 117.0158, 'prefecture'],
  ['linan', '행재 임안부', '臨安府', 'Zhejiang', 30.2395, 120.167, 'capital'], ['shaoxing', '소흥부', '紹興府', 'Zhejiang', 30.0024, 120.5835, 'prefecture'], ['mingzhou', '명주', '明州', 'Zhejiang', 29.8757, 121.5446, 'port'],
  ['pingjiang', '평강부', '平江府', 'Jiangsu', 31.3143, 120.622, 'prefecture'], ['yangzhou', '양주', '揚州', 'Jiangsu', 32.3964, 119.4282, 'prefecture'], ['jiankang', '건강부', '建康府', 'Jiangsu', 32.0347, 118.7674, 'prefecture'],
  ['quanzhou', '천주', '泉州', 'Fujian', 24.9109, 118.5862, 'port'], ['fuzhou', '복주', '福州', 'Fujian', 26.0805, 119.2956, 'port'],
  ['ezhou', '악주', '鄂州', 'Hubei', 30.5465, 114.3001, 'port'], ['xiangyang', '양양부', '襄陽府', 'Hubei', 32.0203, 112.1452, 'pass'], ['jiangling', '강릉부', '江陵府', 'Hubei', 30.3503, 112.2005, 'prefecture'],
  ['xijin', '남경 석진부', '析津府', 'Beijing', 39.8937, 116.3398, 'capital'], ['jizhou', '계주', '薊州', 'Tianjin', 40.0442, 117.3968, 'county'], ['yizhou_l', '의주', '宜州', 'Liaoning', 41.5423, 121.2427, 'county'], ['huanglong', '황룡부', '黃龍府', 'Jilin', 44.4264, 125.1686, 'county'], ['shangjing', '상경 임황부', '上京', 'InnerMongolia', 43.9639, 119.3907, 'prefecture'], ['fengzhou', '풍주', '豐州', 'InnerMongolia', 40.8369, 111.8799, 'county'],
  ['huating', '화정현', '華亭縣', 'Shanghai', 31.0066, 121.238, 'county'], ['luzhou', '여주', '廬州', 'Anhui', 31.8579, 117.2853, 'prefecture'], ['shouchun', '수춘부', '壽春府', 'Anhui', 32.5839, 116.7793, 'prefecture'],
  ['hongzhou', '홍주', '洪州', 'Jiangxi', 28.6844, 115.88, 'prefecture'], ['qianzhou', '건주', '虔州', 'Jiangxi', 25.8587, 114.9439, 'prefecture'], ['yuezhou', '악주(웨양)', '岳州', 'Hunan', 29.3847, 113.095, 'prefecture'], ['tanzhou', '담주', '潭州', 'Hunan', 28.19, 112.975, 'prefecture'],
  ['chongqing', '중경부', '重慶府', 'Chongqing', 29.5651, 106.5753, 'pass'], ['chengdu', '성도부', '成都府', 'Sichuan', 30.6599, 104.0639, 'prefecture'], ['meizhou', '미주', '眉州', 'Sichuan', 30.0434, 103.8289, 'county'],
  ['guangzhou', '광주', '廣州', 'Guangdong', 23.1277, 113.2612, 'port'], ['chaozhou', '조주', '潮州', 'Guangdong', 23.6665, 116.646, 'prefecture'], ['guilin', '정강부', '靜江府', 'Guangxi', 25.2814, 110.2949, 'prefecture'], ['danzhou', '창화군', '昌化軍', 'Hainan', 19.7423, 109.3537, 'county'],
  ['dali', '대리국 도성', '大理', 'Yunnan', 25.6946, 100.1626, 'capital'], ['jingzhao', '경조부', '京兆府', 'Shaanxi', 34.261, 108.9423, 'prefecture'], ['shazhou', '사주', '沙州', 'Gansu', 40.134, 94.655, 'county'], ['ganzhou', '감주', '甘州', 'Gansu', 38.9301, 100.4547, 'prefecture'], ['xingqing', '흥경부', '興慶府', 'Ningxia', 38.4631, 106.2753, 'capital'], ['gaochang', '고창', '高昌', 'Xinjiang', 42.8551, 89.5285, 'prefecture'],
];
