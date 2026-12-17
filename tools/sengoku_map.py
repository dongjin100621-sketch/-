"""전국 가문기(sengoku/js/mapdata.js) 지도 자료를 만든다 — 일본 혼슈·시코쿠·규슈와 딸린 섬(게임용 근사).
자료: 국토수치정보 N03 행정구역(2021, smartnews-smri/japan-topography 단순화판 s0010, 원자료 국토교통성)
      총무성 「전국지방공공단체코드」(시정촌 이름 가나 읽기)
오늘날 시정촌을 옛 령제국(令制國)에 넣고(현마다 기본 나라 + 갈리는 곳 목록, 정령시의 구는 시로 합침),
같은 나라 안에서 이웃 시정촌을 묶어 '지역'(약 400곳)을 만든다. 권역 = 령제국(무쓰·데와는 오늘날 현 경계로 나눔),
도 = 오기칠도(五畿七道). 홋카이도(에조)·오키나와(류큐)·이즈 제도·아마미는 뺀다.
    pip install shapely openpyxl
    curl -LO https://raw.githubusercontent.com/smartnews-smri/japan-topography/main/data/municipality/geojson/s0010/N03-21_210101.json
    curl -LO https://www.soumu.go.jp/main_content/000925835.xlsx
    python3 tools/sengoku_map.py N03-21_210101.json 000925835.xlsx
"""
import json, math, os, sys, unicodedata
import shapely
from shapely.geometry import shape, Polygon, MultiPolygon
from shapely.ops import unary_union, polylabel
from shapely.strtree import STRtree
import numpy as np

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'sengoku', 'js', 'mapdata.js')
K = 100.0
LAT0, LON0, LATN = 36.0, 128.3, 41.8
def proj(lon, lat): return ((lon - LON0) * K * math.cos(math.radians(LAT0)), (LATN - lat) * K)
def transform(g): return shapely.transform(g, lambda c: np.array([proj(x, y) for x, y in c]))

# 령제국: id → (한글, 한자, 도)
KUNI = {
  'yamashiro': ('야마시로', '山城', 'ki'), 'yamato': ('야마토', '大和', 'ki'), 'kawachi': ('가와치', '河内', 'ki'), 'izumi': ('이즈미', '和泉', 'ki'), 'settsu': ('셋쓰', '摂津', 'ki'),
  'iga': ('이가', '伊賀', 'tk'), 'ise': ('이세', '伊勢', 'tk'), 'shima': ('시마', '志摩', 'tk'), 'owari': ('오와리', '尾張', 'tk'), 'mikawa': ('미카와', '三河', 'tk'),
  'totomi': ('도토미', '遠江', 'tk'), 'suruga': ('스루가', '駿河', 'tk'), 'izu': ('이즈', '伊豆', 'tk'), 'kai': ('가이', '甲斐', 'tk'), 'sagami': ('사가미', '相模', 'tk'),
  'musashi': ('무사시', '武蔵', 'tk'), 'awa_b': ('아와(安房)', '安房', 'tk'), 'kazusa': ('가즈사', '上総', 'tk'), 'shimosa': ('시모사', '下総', 'tk'), 'hitachi': ('히타치', '常陸', 'tk'),
  'omi': ('오미', '近江', 'ts'), 'mino': ('미노', '美濃', 'ts'), 'hida': ('히다', '飛騨', 'ts'), 'shinano': ('시나노', '信濃', 'ts'), 'kozuke': ('고즈케', '上野', 'ts'),
  'shimotsuke': ('시모쓰케', '下野', 'ts'), 'mutsu_n': ('무쓰 북부', '陸奥', 'ts'), 'mutsu_c': ('무쓰 중부', '陸奥', 'ts'), 'mutsu_s': ('무쓰 남부', '陸奥', 'ts'), 'mutsu_a': ('무쓰 아이즈·센도', '陸奥', 'ts'),
  'dewa_n': ('데와 북부', '出羽', 'ts'), 'dewa_s': ('데와 남부', '出羽', 'ts'),
  'wakasa': ('와카사', '若狭', 'hk'), 'echizen': ('에치젠', '越前', 'hk'), 'kaga': ('가가', '加賀', 'hk'), 'noto': ('노토', '能登', 'hk'), 'etchu': ('엣추', '越中', 'hk'),
  'echigo': ('에치고', '越後', 'hk'), 'sado': ('사도', '佐渡', 'hk'),
  'tanba': ('단바', '丹波', 'si'), 'tango': ('단고', '丹後', 'si'), 'tajima': ('다지마', '但馬', 'si'), 'inaba': ('이나바', '因幡', 'si'), 'hoki': ('호키', '伯耆', 'si'),
  'izumo': ('이즈모', '出雲', 'si'), 'iwami': ('이와미', '石見', 'si'), 'oki': ('오키', '隠岐', 'si'),
  'harima': ('하리마', '播磨', 'sy'), 'mimasaka': ('미마사카', '美作', 'sy'), 'bizen': ('비젠', '備前', 'sy'), 'bitchu': ('빗추', '備中', 'sy'), 'bingo': ('빈고', '備後', 'sy'),
  'aki': ('아키', '安芸', 'sy'), 'suo': ('스오', '周防', 'sy'), 'nagato': ('나가토', '長門', 'sy'),
  'kii': ('기이', '紀伊', 'nk'), 'awaji': ('아와지', '淡路', 'nk'), 'awa': ('아와(阿波)', '阿波', 'nk'), 'sanuki': ('사누키', '讃岐', 'nk'), 'iyo': ('이요', '伊予', 'nk'), 'tosa': ('도사', '土佐', 'nk'),
  'chikuzen': ('지쿠젠', '筑前', 'sk'), 'chikugo': ('지쿠고', '筑後', 'sk'), 'buzen': ('부젠', '豊前', 'sk'), 'bungo': ('분고', '豊後', 'sk'), 'hizen': ('히젠', '肥前', 'sk'),
  'higo': ('히고', '肥後', 'sk'), 'hyuga': ('휴가', '日向', 'sk'), 'osumi': ('오스미', '大隅', 'sk'), 'satsuma': ('사쓰마', '薩摩', 'sk'), 'iki': ('이키', '壱岐', 'sk'), 'tsushima': ('쓰시마', '対馬', 'sk'),
}
DO = {'ki': '기나이(畿内)', 'tk': '도카이도(東海道)', 'ts': '도산도(東山道)', 'hk': '호쿠리쿠도(北陸道)', 'si': '산인도(山陰道)', 'sy': '산요도(山陽道)', 'nk': '난카이도(南海道)', 'sk': '사이카이도(西海道)'}

# 현 → 기본 나라, 갈리는 곳(시정촌 이름 또는 '군 이름:')
PREF = {
  '青森県': 'mutsu_n', '岩手県': 'mutsu_c', '宮城県': 'mutsu_s', '福島県': 'mutsu_a', '秋田県': 'dewa_n', '山形県': 'dewa_s',
  '茨城県': 'hitachi', '栃木県': 'shimotsuke', '群馬県': 'kozuke', '埼玉県': 'musashi', '千葉県': 'shimosa', '東京都': 'musashi', '神奈川県': 'sagami',
  '新潟県': 'echigo', '富山県': 'etchu', '石川県': 'kaga', '福井県': 'echizen', '山梨県': 'kai', '長野県': 'shinano', '岐阜県': 'mino', '静岡県': 'totomi', '愛知県': 'owari',
  '三重県': 'ise', '滋賀県': 'omi', '京都府': 'yamashiro', '大阪府': 'settsu', '兵庫県': 'harima', '奈良県': 'yamato', '和歌山県': 'kii',
  '鳥取県': 'hoki', '島根県': 'izumo', '岡山県': 'bitchu', '広島県': 'aki', '山口県': 'suo',
  '徳島県': 'awa', '香川県': 'sanuki', '愛媛県': 'iyo', '高知県': 'tosa',
  '福岡県': 'chikuzen', '佐賀県': 'hizen', '長崎県': 'hizen', '熊本県': 'higo', '大分県': 'bungo', '宮崎県': 'hyuga', '鹿児島県': 'satsuma',
}
SPLIT = {
  '茨城県': {'shimosa': '古河市 結城市 常総市 坂東市 守谷市 取手市 結城郡: 猿島郡: 北相馬郡:'},
  '千葉県': {'awa_b': '館山市 鴨川市 南房総市 安房郡:', 'kazusa': '木更津市 茂原市 東金市 勝浦市 市原市 君津市 富津市 袖ケ浦市 いすみ市 大網白里市 山武市 山武郡: 長生郡: 夷隅郡:'},
  '神奈川県': {'musashi': '横浜市 川崎市'},
  '新潟県': {'sado': '佐渡市'},
  '石川県': {'noto': '七尾市 輪島市 珠洲市 羽咋市 羽咋郡: 鹿島郡: 鳳珠郡:'},
  '福井県': {'wakasa': '小浜市 三方郡: 大飯郡: 三方上中郡:'},
  '岐阜県': {'hida': '高山市 飛騨市 下呂市 大野郡:'},
  '静岡県': {'izu': '熱海市 伊東市 下田市 伊豆市 伊豆の国市 三島市 賀茂郡: 田方郡:', 'suruga': '静岡市 沼津市 富士宮市 富士市 焼津市 藤枝市 御殿場市 裾野市 島田市 駿東郡:'},
  '愛知県': {'mikawa': '豊橋市 岡崎市 豊川市 碧南市 刈谷市 豊田市 安城市 西尾市 蒲郡市 新城市 知立市 高浜市 田原市 みよし市 額田郡: 北設楽郡:'},
  '三重県': {'iga': '伊賀市 名張市', 'shima': '鳥羽市 志摩市', 'kii': '尾鷲市 熊野市 北牟婁郡: 南牟婁郡:'},
  '京都府': {'tanba': '福知山市 綾部市 亀岡市 南丹市 船井郡:', 'tango': '舞鶴市 京丹後市 宮津市 与謝郡:'},
  '大阪府': {'kawachi': '守口市 枚方市 八尾市 富田林市 寝屋川市 河内長野市 松原市 大東市 柏原市 羽曳野市 門真市 藤井寺市 東大阪市 四條畷市 交野市 大阪狭山市 南河内郡:',
             'izumi': '堺市 岸和田市 泉大津市 貝塚市 泉佐野市 和泉市 高石市 泉南市 阪南市 泉北郡: 泉南郡:'},
  '兵庫県': {'settsu': '神戸市 尼崎市 西宮市 芦屋市 伊丹市 宝塚市 川西市 三田市 川辺郡:', 'tajima': '豊岡市 養父市 朝来市 美方郡:', 'tanba': '丹波篠山市 丹波市', 'awaji': '洲本市 南あわじ市 淡路市'},
  '鳥取県': {'inaba': '鳥取市 岩美郡: 八頭郡:'},
  '島根県': {'iwami': '益田市 浜田市 大田市 江津市 邑智郡: 鹿足郡:', 'oki': '隠岐郡:'},
  '岡山県': {'bizen': '岡山市 玉野市 備前市 瀬戸内市 赤磐市 和気郡:', 'mimasaka': '津山市 真庭市 美作市 真庭郡: 苫田郡: 勝田郡: 英田郡: 久米郡:'},
  '広島県': {'bingo': '三原市 尾道市 福山市 府中市 三次市 庄原市 世羅郡: 神石郡:'},
  '山口県': {'nagato': '下関市 萩市 阿武郡: 長門市 美祢市 宇部市 山陽小野田市'},
  '福岡県': {'chikugo': '大牟田市 久留米市 柳川市 八女市 筑後市 大川市 小郡市 うきは市 みやま市 三井郡: 三潴郡: 八女郡:', 'buzen': '北九州市 田川市 行橋市 豊前市 田川郡: 京都郡: 築上郡:'},
  '長崎県': {'tsushima': '対馬市', 'iki': '壱岐市'},
  '大分県': {'buzen': '中津市 宇佐市'},
  '鹿児島県': {'osumi': '鹿屋市 志布志市 垂水市 曽於市 霧島市 姶良市 西之表市 姶良郡: 曽於郡: 肝属郡: 熊毛郡:'},
}
DROP_PREF = {'北海道', '沖縄県'}
DROP_GUN = {'大島支庁', '三宅支庁', '八丈支庁', '小笠原支庁', '大島郡'}  # 이즈 제도·오가사와라, 아마미(가고시마 오시마군)
DROP_NAME = {'奄美市', '三島村', '十島村', '所属未定地', '粟島浦村'}

# 전국 시대 지명으로 바꿔 부를 곳(오늘날 이름 → 한글)
RENAME = {'豊岡市': '도요오카', '千代田区': '에도', '東京都区部': '에도', '大阪市': '오사카', '静岡市': '슨푸', '上越市': '가스가야마', '近江八幡市': '아즈치', '名古屋市': '나고야', '京都市': '교토',
          '清須市': '기요스', '安芸高田市': '요시다코리야마', '北九州市': '고쿠라', '福岡市': '하카타', '神戸市': '효고', '堺市': '사카이', '岐阜市': '이나바야마', '長浜市': '오다니',
          '甲府市': '쓰쓰지가사키', '小田原市': '오다와라', '春日部市': '가스카베', 'さいたま市': '이와쓰키', '仙台市': '센다이', '会津若松市': '아이즈', '鹿児島市': '가고시마',
          '山口市': '야마구치', '松江市': '마쓰에', '安来市': '갓산토다', '岡山市': '오카야마', '姫路市': '히메지', '高知市': '오코', '大分市': '후나이', '佐賀市': '사가',
          '熊本市': '구마모토', '宮崎市': '미야자키', '広島市': '히로시마', '金沢市': '오야마고보', '福井市': '기타노쇼', '一乗谷': '이치조다니', '越前市': '후추(에치젠)',
          '富山市': '도야마', '新潟市': '니가타', '長岡市': '도치오', '高山市': '다카야마', '松本市': '후카시', '長野市': '가와나카지마', '上田市': '우에다', '前橋市': '우마야바시',
          '宇都宮市': '우쓰노미야', '水戸市': '미토', '千葉市': '지바', '横浜市': '가나가와', '川崎市': '가와사키', '鎌倉市': '가마쿠라', '岡崎市': '오카자키', '浜松市': '하마마쓰',
          '掛川市': '가케가와', '津市': '아노쓰', '松阪市': '마쓰사카', '伊勢市': '야마다(이세)', '桑名市': '구와나', '彦根市': '사와야마', '大津市': '사카모토', '奈良市': '나라',
          '高槻市': '아쿠타가와', '和歌山市': '사이가', '徳島市': '쇼즈이', '高松市': '다카마쓰', '松山市': '유즈키', '今治市': '이마바리', '唐津市': '나고야(히젠)', '長崎市': '나가사키',
          '平戸市': '히라도', '鳥取市': '돗토리', '米子市': '요나고', '津山市': '쓰야마', '福山市': '빈고 도모', '下関市': '아카마가세키', '萩市': '하기', '岩国市': '이와쿠니',
          '柳川市': '야나가와', '久留米市': '구루메', '臼杵市': '우스키', '人吉市': '히토요시', '八代市': '야쓰시로', '伊東市': '이토', '沼津市': '누마즈', '韮山': '니라야마'}

# 가타카나 → 한글(국립국어원 일본어 표기법: 어두 평음·어중 격음, 장음 생략, ン→ㄴ, ッ→ㅅ)
CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'
def syl(c, v, j=' '):
    return chr(0xAC00 + (CHO.index(c) * 21 + JUNG.index(v)) * 28 + JONG.index(j))
KANA = {}
def _k(row, c0, c1, vs='ㅏㅣㅜㅔㅗ'):
    for ch, v in zip(row, vs): KANA[ch] = (c0, c1, v)
_k('アイウエオ', 'ㅇ', 'ㅇ'); _k('カキクケコ', 'ㄱ', 'ㅋ'); _k('ガギグゲゴ', 'ㄱ', 'ㄱ'); _k('サシスセソ', 'ㅅ', 'ㅅ'); _k('ザジズゼゾ', 'ㅈ', 'ㅈ')
_k('タチツテト', 'ㄷ', 'ㅌ'); _k('ダヂヅデド', 'ㄷ', 'ㄷ'); _k('ナニヌネノ', 'ㄴ', 'ㄴ'); _k('ハヒフヘホ', 'ㅎ', 'ㅎ'); _k('バビブベボ', 'ㅂ', 'ㅂ'); _k('パピプペポ', 'ㅍ', 'ㅍ')
_k('マミムメモ', 'ㅁ', 'ㅁ'); _k('ヤユヨ', 'ㅇ', 'ㅇ', 'ㅑㅠㅛ'); _k('ラリルレロ', 'ㄹ', 'ㄹ'); _k('ワヲ', 'ㅇ', 'ㅇ', 'ㅘㅗ')
KANA['チ'] = ('ㅈ', 'ㅊ', 'ㅣ'); KANA['ヂ'] = ('ㅈ', 'ㅈ', 'ㅣ'); KANA['ツ'] = ('ㅆ', 'ㅆ', 'ㅡ'); KANA['ヅ'] = ('ㅈ', 'ㅈ', 'ㅡ'); KANA['ス'] = ('ㅅ', 'ㅅ', 'ㅡ'); KANA['ズ'] = ('ㅈ', 'ㅈ', 'ㅡ')
SMALL = {'ャ': 'ㅑ', 'ュ': 'ㅠ', 'ョ': 'ㅛ', 'ァ': 'ㅏ', 'ィ': 'ㅣ', 'ゥ': 'ㅜ', 'ェ': 'ㅔ', 'ォ': 'ㅗ'}
def kana2hangul(s):
    s = unicodedata.normalize('NFKC', s)
    out, i, first = [], 0, True
    while i < len(s):
        ch = s[i]
        if ch == 'ン':
            if out: out[-1] = out[-1][:2] + ('ㄴ',)
            i += 1; continue
        if ch == 'ッ':
            if out: out[-1] = out[-1][:2] + ('ㅅ',)
            i += 1; continue
        if ch == 'ー': i += 1; continue
        if ch not in KANA: i += 1; continue
        c0, c1, v = KANA[ch]
        c = c0 if first else c1
        if i + 1 < len(s) and s[i + 1] in SMALL:
            sv = SMALL[s[i + 1]]
            if ch in 'キギシジチヂニヒビピミリ':
                v = {'ㅑ': 'ㅑ', 'ㅠ': 'ㅠ', 'ㅛ': 'ㅛ', 'ㅔ': 'ㅖ'}.get(sv, sv)
                if ch in 'ジチヂ': v = {'ㅑ': 'ㅏ', 'ㅠ': 'ㅜ', 'ㅛ': 'ㅗ', 'ㅖ': 'ㅔ'}.get(v, v)
            else: v = sv
            i += 1
        # 장음: 앞 모음과 같은 계열의 ウ·イ는 생략(オウ·ウウ·エイ는 표기하지 않음)
        if ch in 'ウ' and out and not first and out[-1][1] in 'ㅗㅛㅜㅠ' and out[-1][2] == ' ': i += 1; continue
        if ch == 'オ' and out and not first and out[-1][1] in 'ㅗㅛ' and out[-1][2] == ' ': i += 1; continue
        out.append((c, v, ' ')); first = False; i += 1
    return ''.join(syl(*t) for t in out)

def polys(g): return list(g.geoms) if isinstance(g, MultiPolygon) else [g] if isinstance(g, Polygon) else [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]

def main(src, xlsx):
    import openpyxl
    kana = {}
    wb = openpyxl.load_workbook(xlsx)
    for ws in wb:
        for r in ws.iter_rows(values_only=True):
            if r[2] and r[4]: kana[(r[1], r[2])] = r[4]
    items = {}
    for f in json.load(open(src, encoding='utf8'))['features']:
        p = f['properties']; pref = p['N03_001']
        if pref in DROP_PREF: continue
        gun = p['N03_002'] or ''; city = p['N03_003'] or ''; ward = p['N03_004'] or ''
        if gun in DROP_GUN or city in DROP_GUN: continue
        if city.endswith('市'): name = city               # 정령시의 구 → 시
        elif pref == '東京都' and ward.endswith('区'): name = '東京都区部'
        else: name = ward
        if not name or name in DROP_NAME: continue
        gname = city if (city and not city.endswith('市')) else (gun if gun.endswith('郡') else '')
        kuni = PREF[pref]
        for k, lst in SPLIT.get(pref, {}).items():
            toks = lst.split()
            if name in toks or (gname and gname + ':' in toks): kuni = k
        key = pref + name
        it = items.setdefault(key, {'name': name, 'pref': pref, 'kuni': kuni, 'gun': gname, 'g': []})
        it['g'].append(shape(f['geometry']))
    keys = sorted(items)
    print(len(keys), '시정촌')
    geoms = [transform(unary_union(items[k]['g']).buffer(0)) for k in keys]
    # 시정촌 이름 읽기
    def reading(it):
        n = it['name']
        if n in RENAME: return RENAME[n]
        kk = kana.get((it['pref'], n)) or kana.get((it['pref'], n.replace('ケ', 'ヶ'))) or kana.get((it['pref'], n.replace('ヶ', 'ケ')))
        if not kk:
            if n == '東京都区部': return '에도'
            return n
        kk = unicodedata.normalize('NFKC', kk)
        for suf, ks in (('市', ('シ',)), ('区', ('ク',)), ('町', ('マチ', 'チョウ')), ('村', ('ムラ', 'ソン'))):
            if n.endswith(suf):
                for s in ks:
                    if kk.endswith(s): kk = kk[:-len(s)]; break
        return kana2hangul(kk)
    # 같은 나라 안에서 이웃끼리 묶기(작은 것부터 가장 작은 이웃과 합침)
    area = [g.area for g in geoms]
    TARGET = 530   # 지도 단위²(1단위² ≈ 1.23km²) → 지역 하나 대략 650km²
    reg = {i: {'m': [i], 'g': geoms[i], 'a': area[i], 'kuni': items[keys[i]]['kuni']} for i in range(len(keys))}
    owner = list(range(len(keys)))
    tree = STRtree([g.buffer(0.3) for g in geoms])
    nb = {i: set() for i in range(len(keys))}
    for i, g in enumerate(geoms):
        for j in tree.query(g.buffer(0.3)):
            if j != i and items[keys[j]]['kuni'] == items[keys[i]]['kuni'] and geoms[j].buffer(0.3).intersects(g.buffer(0.3)): nb[i].add(int(j))
    def rnb(r):
        s = set()
        for m in reg[r]['m']:
            for j in nb[m]:
                o = owner[j]
                if o != r: s.add(o)
        return s
    # 땅이 넓고 사람이 적은 곳은 크게, 기나이·도카이 같은 중심지는 잘게
    ZMUL = {'ki': 0.3, 'tk': 0.75, 'ts': 0.9, 'hk': 0.9, 'si': 0.85, 'sy': 0.75, 'nk': 0.85, 'sk': 0.85}
    def tgt(r):
        k = reg[r]['kuni']
        return TARGET * (1.7 if k.startswith('mutsu') or k.startswith('dewa') else ZMUL[KUNI[k][2]])
    while True:
        small = [r for r in reg if reg[r]['a'] < tgt(r) * 0.55]
        if not small: break
        small.sort(key=lambda r: reg[r]['a'])
        merged = False
        for r in small:
            ns = [o for o in rnb(r) if reg[o]['a'] + reg[r]['a'] < tgt(r) * 1.6]
            if not ns: continue
            # 같은 군(郡)이면 먼저, 그다음 작은 것
            gr = {items[keys[m]]['gun'] for m in reg[r]['m']} - {''}
            ns.sort(key=lambda o: (0 if gr & ({items[keys[m]]['gun'] for m in reg[o]['m']} - {''}) else 1, reg[o]['a']))
            o = ns[0]
            reg[o]['m'] += reg[r]['m']; reg[o]['a'] += reg[r]['a']
            for m in reg[r]['m']: owner[m] = o
            del reg[r]; merged = True; break
        if not merged: break
    print(len(reg), '지역')
    # 지역 이름: RENAME에 있는 시정촌 > 시 > 가장 넓은 곳
    out = []
    for r, R in reg.items():
        ms = R['m']
        def score(m):
            it = items[keys[m]]
            return (0 if it['name'] in RENAME else 1, 0 if it['name'].endswith('市') or it['name'] == '東京都区部' else 1, -area[m])
        main_m = min(ms, key=score)
        g = unary_union([geoms[m] for m in ms]).buffer(0)
        out.append({'n': reading(items[keys[main_m]]), 'k': items[keys[main_m]]['name'], 'kuni': R['kuni'], 'g': g, 'ms': [items[keys[m]]['name'] for m in ms]})
    # 경계 공유 단순화
    simp = shapely.coverage_simplify([o['g'] for o in out], 0.3)
    for o, g in zip(out, simp): o['g'] = g
    for o in out:
        ps = sorted(polys(o['g']), key=lambda p: -p.area)
        keep = [ps[0]] + [p for p in ps[1:] if p.area >= 0.15]
        o['g'] = MultiPolygon(keep) if len(keep) > 1 else keep[0]
    # 정렬: 북동 → 남서(대략 위도·경도 순)
    for o in out:
        o['lp'] = polylabel(max(polys(o['g']), key=lambda p: p.area), 0.5)
    out.sort(key=lambda o: (o['lp'].y - o['lp'].x * 0.6))
    from collections import Counter
    cnt = Counter(o['n'] for o in out)
    for o in out:
        if cnt[o['n']] > 1: o['n'] += '(' + KUNI[o['kuni']][0].split('(')[0].split(' ')[0] + ')'
    cnt = Counter(o['n'] for o in out)
    seen = Counter()
    for o in out:
        if cnt[o['n']] > 1: seen[o['n']] += 1; o['n'] += str(seen[o['n']])
    arcs, dongs = [], []
    def add_ring(coords):
        q = [(round(x * 10), round(y * 10)) for x, y in coords]
        res = [q[0][0], q[0][1]]; px, py = q[0]
        for x, y in q[1:]:
            if (x, y) == (px, py): continue
            res += [x - px, y - py]; px, py = x, y
        arcs.append(res); return len(arcs) - 1
    uids = list(KUNI.keys())
    units_g, zones_g = {}, {}
    for i, o in enumerate(out):
        g = o['g']; lp = o['lp']
        pl = [[add_ring(p.exterior.coords)] + [add_ring(r.coords) for r in p.interiors] for p in polys(g)]
        a = g.area * (111.0 / K) ** 2
        dongs.append([i, o['n'], uids.index(o['kuni']), pl, round(lp.x, 1), round(lp.y, 1), round(a), 1, o['k']])
        units_g.setdefault(o['kuni'], []).append(g); zones_g.setdefault(KUNI[o['kuni']][2], []).append(g)
    def box(g): b = g.bounds; return [round(b[0], 1), round(b[1], 1), round(b[2], 1), round(b[3], 1)]
    def lines_of(groups):
        res = []
        for gs in groups.values():
            un = unary_union([x.buffer(0.15) for x in gs]).buffer(-0.15).simplify(0.3)
            for p in polys(un):
                if p.area < 2: continue
                res.append(add_ring(p.exterior.coords))
        return res
    units = {}
    for u, gs in units_g.items():
        un = unary_union(gs); lp = polylabel(max(polys(un), key=lambda p: p.area), 1)
        units[u] = {'n': KUNI[u][0], 'k': KUNI[u][1], 'z': KUNI[u][2], 'lx': round(lp.x, 1), 'ly': round(lp.y, 1), 'a': round(un.area), 'b': box(un)}
    zones = {}
    for z, gs in zones_g.items():
        un = unary_union(gs); lp = polylabel(max(polys(un), key=lambda p: p.area), 1)
        zones[z] = {'n': DO[z], 'lx': round(lp.x, 1), 'ly': round(lp.y, 1), 'b': box(un)}
    ub = lines_of(units_g); zb = lines_of(zones_g)
    allb = unary_union([o['g'] for o in out]).bounds
    M = {'w': math.ceil(allb[2] + 8), 'h': math.ceil(allb[3] + 8), 'arcs': arcs, 'ub': ub, 'zb': zb, 'uids': uids,
         'units': units, 'zones': zones, 'dongs': dongs, 'proj': [LON0, LATN, LAT0]}
    js = ('/* tools/sengoku_map.py 가 만든 지도 자료. 일본 시정촌(국토수치정보 N03 2021, 국토교통성)을 옛 령제국·지역으로 묶은 게임용 근사.\n'
          '   dongs: [번호, 지역 이름, 권역(령제국) 번호(uids), 경계 arc, 이름표 x, y, 면적 km², 1, 대표 시정촌 한자] · units: 령제국 · zones: 오기칠도 */\n'
          "'use strict';\nconst MAP = " + json.dumps(M, ensure_ascii=False, separators=(',', ':')) + ';\n')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, 'w', encoding='utf8').write(js)
    print(len(dongs), '지역', len(units), '령제국', len(zones), '도', len(arcs), 'arcs', len(js), 'bytes', 'w,h', M['w'], M['h'])
    print(Counter(KUNI[o['kuni']][2] for o in out))
    json.dump([[o['n'], o['k'], o['kuni'], o['ms']] for o in out], open(os.path.join(os.path.dirname(src), 'regions.json'), 'w'), ensure_ascii=False)

if __name__ == '__main__':
    main(*sys.argv[1:3])
