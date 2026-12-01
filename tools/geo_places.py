"""지도 조각 퀴즈(geo/)의 문항 데이터 geo/data/places.json 을 만든다.
Natural Earth 10m GeoJSON(rivers_lake_centerlines, geography_regions_polys, geography_regions_elevation_points,
populated_places_simple, geography_marine_polys, lakes)을 <dl_dir>에 받아 둔 뒤 실행한다.
  https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/<이름>.geojson
사용: python3 -I tools/geo_places.py <dl_dir> geo/data/places.json   (그 뒤 python3 tools/build_pwa.py geo)
지형 목록 추가·수정은 tools/geo_places_extra.py 에서 한다.
항목 필드: k(분류) s(세부) ko kr(한자음) hz(한자) alt en ct(대륙) t(등급) g(geometry) e(해발 m)
"""
import json, sys, math

DL, OUT = sys.argv[1], sys.argv[2]
load = lambda n: json.load(open(f"{DL}/{n}.geojson"))

# ---------- 단순화(Douglas-Peucker) ----------
def dp(pts, tol):
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]; bx, by = pts[b]
        dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
        best, bi = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            if L == 0: d = (px - ax) ** 2 + (py - ay) ** 2
            else:
                t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
                d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
            if d > best: best, bi = d, i
        if best > tol * tol:
            keep[bi] = True; stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]

def rnd(pts): return [[round(x, 3), round(y, 3)] for x, y in pts]

def simp_lines(lines, tol):
    out = []
    for l in lines:
        s = rnd(dp(l, tol))
        if len(s) >= 2: out.append(s)
    return out

def simp_poly(polys, tol):
    out = []
    for p in polys:
        rings = []
        for i, r in enumerate(p):
            s = dp(r, tol)
            if len(s) < 4 and len(r) >= 4: s = dp(r, tol / 10) if len(dp(r, tol / 10)) >= 4 else r
            if len(s) >= 4: rings.append(rnd(s))
            elif i == 0: break
        if rings:
            # d3 구면 규칙: 외곽 고리는 시계 방향(평면 부호 면적 < 0), 구멍은 반대
            for i, r in enumerate(rings):
                a = sum(p[0]*q[1]-q[0]*p[1] for p, q in zip(r, r[1:]))
                if (i == 0 and a > 0) or (i > 0 and a < 0): r.reverse()
            out.append(rings)
    return out

def lines_of(g):
    return [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
def polys_of(g):
    return [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]

def bbox_lines(lines):
    xs = [p[0] for l in lines for p in l]; ys = [p[1] for l in lines for p in l]
    return min(xs), min(ys), max(xs), max(ys)

items = []
def add(k, s, ko, en, ct, t, g, kr=None, hz=None, alt=None, e=None):
    it = {"k": k, "s": s, "ko": ko, "en": en, "ct": ct, "t": t, "g": g}
    if kr: it["kr"] = kr
    if hz: it["hz"] = hz
    if alt: it["alt"] = alt
    if e is not None: it["e"] = e
    items.append(it)

# ---------- 강 ----------
R = load("ne_10m_rivers_lake_centerlines")["features"]
# (한국어, 영문, 대륙, 등급, [원본 이름들], bbox 필터 or None, 한자음, 한자, 다른 이름)
RIVERS = [
 ("나일강","Nile","AF",1,["Nile","El Bahr el Abyad","Bahr el Jebel","Albert Nile","Victoria Nile","Rosetta Branch","Damietta Branch"],None,None,None,None),
 ("아마존강","Amazon","SA",1,["Amazonas"],None,None,None,None),
 ("창장","Yangtze","AS",1,["Chang Jiang","Yangtze","Jinsha","Tongtian","Tuotuo"],None,"장강","長江","양쯔강"),
 ("황허","Yellow River","AS",1,["Huang"],None,"황하","黃河",None),
 ("메콩강","Mekong","AS",1,["Mekong","Lancang"],None,None,None,"란창강(난창강 瀾滄江)"),
 ("미시시피강","Mississippi","NA",1,["Mississippi"],None,None,None,None),
 ("미주리강","Missouri","NA",2,["Missouri"],None,None,None,None),
 ("오하이오강","Ohio","NA",2,["Ohio"],None,None,None,None),
 ("콜로라도강","Colorado","NA",2,["Colorado"],(-125,25,-100,45),None,None,None),
 ("컬럼비아강","Columbia","NA",2,["Columbia"],None,None,None,None),
 ("유콘강","Yukon","NA",2,["Yukon"],None,None,None,None),
 ("매켄지강","Mackenzie","NA",2,["Mackenzie"],None,None,None,None),
 ("세인트로렌스강","St. Lawrence","NA",2,["St. Lawrence"],None,None,None,None),
 ("리오그란데강","Rio Grande","NA",2,["Rio Grande"],(-110,24,-95,40),None,None,None),
 ("허드슨강","Hudson","NA",2,["Hudson"],(-76,40,-72,45),None,None,None),
 ("파라나강","Paraná","SA",2,["Paraná"],None,None,None,None),
 ("오리노코강","Orinoco","SA",2,["Orinoco"],None,None,None,None),
 ("상프란시스쿠강","São Francisco","SA",2,["São  Francisco"],None,None,None,None),
 ("다뉴브강","Danube","EU",1,["Danube","Donau"],None,None,None,"도나우강"),
 ("라인강","Rhine","EU",1,["Rhine","Rhein","Rhin","Nederrijn"],None,None,None,None),
 ("볼가강","Volga","EU",1,["Volga"],None,None,None,None),
 ("센강","Seine","EU",1,["Seine"],None,None,None,None),
 ("템스강","Thames","EU",1,["Thames"],None,None,None,None),
 ("루아르강","Loire","EU",2,["Loire"],None,None,None,None),
 ("론강","Rhône","EU",2,["Rhône","Rhne"],None,None,None,None),
 ("엘베강","Elbe","EU",2,["Elbe"],None,None,None,None),
 ("비스와강","Vistula","EU",2,["Vistula"],None,None,None,None),
 ("오데르강","Oder","EU",2,["Oder"],None,None,None,None),
 ("포강","Po","EU",2,["Po"],None,None,None,None),
 ("타호강","Tagus","EU",2,["Tajo","Tejo"],None,None,None,"테주강"),
 ("에브로강","Ebro","EU",2,["Ebro"],None,None,None,None),
 ("드니프로강","Dnipro","EU",1,["Dnipro","Dnepre"],None,None,None,None),
 ("돈강","Don","EU",2,["Don"],(30,45,45,55),None,None,None),
 ("오비강","Ob","AS",2,["Ob"],None,None,None,None),
 ("예니세이강","Yenisey","AS",2,["Yenisey","Verkhniy Yenisey","Malyy Yenisey"],None,None,None,None),
 ("레나강","Lena","AS",2,["Lena"],None,None,None,None),
 ("아무르강","Amur","AS",1,["Amur","Heilong Jiang"],None,None,None,"헤이룽장(흑룡강 黑龍江)"),
 ("쑹화강","Songhua","AS",2,["Songhua"],None,"송화강","松花江",None),
 ("랴오허","Liao","AS",2,["Liao"],None,"요하","遼河",None),
 ("화이허","Huai","AS",2,["Huai"],None,"회하","淮河",None),
 ("웨이허","Wei","AS",2,["Wei"],(103,33,111,36),"위하","渭河",None),
 ("시장","Xi","AS",2,["Xi"],None,"서강","西江",None),
 ("홍강","Red River","AS",2,["Hong"],None,"홍하","紅河",None),
 ("압록강","Yalu","AS",1,["Yalu"],None,None,"鴨綠江",None),
 ("두만강","Tumen","AS",1,["Tumen"],None,None,"豆滿江",None),
 ("한강","Han River","AS",1,["#626","#555"],None,None,"漢江",None),
 ("낙동강","Nakdong","AS",1,["Nakdong"],None,None,"洛東江",None),
 ("도네강","Tone","AS",2,["Tone"],None,"이근천","利根川",None),
 ("이시카리강","Ishikari","AS",2,["Ishikari"],None,"석수천","石狩川",None),
 ("갠지스강","Ganges","AS",1,["Ganges"],None,None,None,None),
 ("인더스강","Indus","AS",1,["Indus"],None,None,None,None),
 ("브라마푸트라강","Brahmaputra","AS",2,["Brahmaputra","Yarlung","Dihang"],None,None,None,"야루짱포강"),
 ("유프라테스강","Euphrates","AS",1,["Euphrates","Al Furat","Firat"],None,None,None,None),
 ("티그리스강","Tigris","AS",1,["Tigris","Dicle"],None,None,None,None),
 ("요르단강","Jordan","AS",2,["Jordan"],(34,29,37,34),None,None,None),
 ("이라와디강","Irrawaddy","AS",2,["Ayeyarwady"],None,None,None,"에야와디강"),
 ("아무다리야강","Amu Darya","AS",2,["Amu  Darya","Panj"],None,None,None,None),
 ("시르다리야강","Syr Darya","AS",2,["Syr  Darya","Naryn"],None,None,None,None),
 ("콩고강","Congo","AF",1,["Congo","Lualaba"],None,None,None,None),
 ("니제르강","Niger","AF",1,["Niger"],None,None,None,None),
 ("잠베지강","Zambezi","AF",1,["Zambezi"],None,None,None,None),
 ("오렌지강","Orange","AF",2,["Orange"],None,None,None,None),
 ("림포포강","Limpopo","AF",2,["Limpopo"],None,None,None,None),
 ("오카방고강","Okavango","AF",2,["Okavango","Cubango"],None,None,None,None),
 ("머리강","Murray","OC",1,["Murray"],None,None,None,None),
 ("달링강","Darling","OC",2,["Darling","Barwon"],None,None,None,None),
]
def in_bb(lines, bb):
    x0, y0, x1, y1 = bbox_lines(lines)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return bb[0] <= cx <= bb[2] and bb[1] <= cy <= bb[3]

for ko, en, ct, t, names, bb, kr, hz, alt in RIVERS:
    nums = set()
    for f in R:
        p = f["properties"]
        if not f["geometry"]: continue
        hit = p["name"] in names or f"#{p['rivernum']}" in names
        if hit and (bb is None or in_bb(lines_of(f["geometry"]), bb)): nums.add(p["rivernum"])
    lines = []
    for f in R:
        if f["geometry"] and f["properties"]["rivernum"] in nums:
            lines += lines_of(f["geometry"])
    if not lines: print("MISSING river", en); continue
    add("river", "강", ko, en, ct, t, {"type": "MultiLineString", "coordinates": simp_lines(lines, 0.01)}, kr, hz, alt)

# 배경 강(맥락용, 흐리게)
bg = []
for f in R:
    if f["geometry"] and (f["properties"]["scalerank"] or 9) <= 5:
        bg += lines_of(f["geometry"])
bg = simp_lines(bg, 0.05)

# ---------- 산맥·지형 폴리곤 ----------
G = load("ne_10m_geography_regions_polys")["features"]
# (원본 NAME, 분류, 세부, 한국어, 영문, 대륙, 등급, 한자음, 한자, 다른 이름)
POLYS = [
 ("HIMALAYAS","range","산맥","히말라야산맥","Himalayas","AS",1,None,None,None),
 ("ALPS","range","산맥","알프스산맥","Alps","EU",1,None,None,None),
 ("ANDES","range","산맥","안데스산맥","Andes","SA",1,None,None,None),
 ("ROCKY MOUNTAINS","range","산맥","로키산맥","Rocky Mountains","NA",1,None,None,None),
 ("URAL MOUNTAINS","range","산맥","우랄산맥","Ural Mountains","EU AS",1,None,None,None),
 ("CAUCASUS MTS.","range","산맥","캅카스산맥","Caucasus","EU AS",1,None,None,"코카서스산맥"),
 ("TIAN SHAN","range","산맥","톈산산맥","Tian Shan","AS",1,"천산","天山",None),
 ("KUNLUN MOUNTAINS","range","산맥","쿤룬산맥","Kunlun","AS",2,"곤륜","崑崙",None),
 ("KARAKORAM RA.","range","산맥","카라코람산맥","Karakoram","AS",2,None,None,None),
 ("HINDU KUSH","range","산맥","힌두쿠시산맥","Hindu Kush","AS",2,None,None,None),
 ("ALTAY MOUNTAINS","range","산맥","알타이산맥","Altai","AS",2,None,None,None),
 ("GREATER KHINGAN RANGE","range","산맥","다싱안링산맥","Greater Khingan","AS",2,"대흥안령","大興安嶺",None),
 ("Lesser Khingan Range","range","산맥","샤오싱안링산맥","Lesser Khingan","AS",2,"소흥안령","小興安嶺",None),
 ("QUILIAN MOUNTAINS","range","산맥","치롄산맥","Qilian","AS",2,"기련","祁連",None),
 ("Qinling Mountains","range","산맥","친링산맥","Qinling","AS",2,"진령","秦嶺",None),
 ("Taihang Mts.","range","산맥","타이항산맥","Taihang","AS",2,"태항","太行",None),
 ("Nan Ling Mts.","range","산맥","난링산맥","Nanling","AS",2,"남령","南嶺",None),
 ("Wuyi Mts.","range","산맥","우이산맥","Wuyi","AS",2,"무이","武夷",None),
 ("Hamgyong Mts.","range","산맥","함경산맥","Hamgyong","AS",2,None,"咸鏡",None),
 ("CHAÎNE ANNAMITIQUE","range","산맥","쯔엉선산맥","Annamite Range","AS",2,"장산","長山","안남산맥"),
 ("ZAGROS MOUNTAINS","range","산맥","자그로스산맥","Zagros","AS",2,None,None,None),
 ("ELBURZ MTS.","range","산맥","엘부르즈산맥","Alborz","AS",2,None,None,None),
 ("WESTERN GHATS","range","산맥","서고츠산맥","Western Ghats","AS",2,None,None,None),
 ("EASTERN GHATS","range","산맥","동고츠산맥","Eastern Ghats","AS",2,None,None,None),
 ("VERKHOYANSK RANGE","range","산맥","베르호얀스크산맥","Verkhoyansk","AS",2,None,None,None),
 ("STANOVOY RANGE","range","산맥","스타노보이산맥","Stanovoy","AS",2,None,None,None),
 ("SIKHOTE-ALIN’ RANGE","range","산맥","시호테알린산맥","Sikhote-Alin","AS",2,None,None,None),
 ("PYRENEES","range","산맥","피레네산맥","Pyrenees","EU",1,None,None,None),
 ("CARPATHIAN MOUNTAINS","range","산맥","카르파티아산맥","Carpathians","EU",2,None,None,None),
 ("APPENNINI","range","산맥","아펜니노산맥","Apennines","EU",2,None,None,None),
 ("KJØLEN MOUNTAINS","range","산맥","스칸디나비아산맥","Scandinavian Mountains","EU",2,None,None,None),
 ("ATLAS MOUNTAINS","range","산맥","아틀라스산맥","Atlas","AF",1,None,None,None),
 ("DRAKENSBERG","range","산맥","드라켄즈버그산맥","Drakensberg","AF",2,None,None,None),
 ("APPALACHIAN MTS.","range","산맥","애팔래치아산맥","Appalachians","NA",1,None,None,None),
 ("SIERRA NEVADA","range","산맥","시에라네바다산맥","Sierra Nevada","NA",2,None,None,None),
 ("CASCADE RANGE","range","산맥","캐스케이드산맥","Cascade Range","NA",2,None,None,None),
 ("BROOKS RANGE","range","산맥","브룩스산맥","Brooks Range","NA",2,None,None,None),
 ("ALASKA RANGE","range","산맥","알래스카산맥","Alaska Range","NA",2,None,None,None),
 ("SIERRA MADRE OCCIDENTAL","range","산맥","시에라마드레옥시덴탈산맥","Sierra Madre Occidental","NA",2,None,None,None),
 ("SIERRA MADRE ORIENTAL","range","산맥","시에라마드레오리엔탈산맥","Sierra Madre Oriental","NA",2,None,None,None),
 ("GREAT DIVIDING RANGE","range","산맥","그레이트디바이딩산맥","Great Dividing Range","OC",1,None,None,"대분수령산맥"),
 ("SOUTHERN ALPS","range","산맥","서던알프스산맥","Southern Alps","OC",2,None,None,None),
 # 지명(지역·지형)
 ("SAHARA","place","사막","사하라사막","Sahara","AF",1,None,None,None),
 ("GOBI DESERT","place","사막","고비사막","Gobi","AS",1,None,None,None),
 ("KALAHARI DESERT","place","사막","칼라하리사막","Kalahari","AF",2,None,None,None),
 ("NAMIB DESERT","place","사막","나미브사막","Namib","AF",2,None,None,None),
 ("DESIERTO DE ATACAMA","place","사막","아타카마사막","Atacama","SA",2,None,None,None),
 ("RUB’ AL KHALI","place","사막","룹알할리사막","Rub' al Khali","AS",2,None,None,None),
 ("THAR DESERT","place","사막","타르사막","Thar","AS",2,None,None,None),
 ("GREAT VICTORIA DESERT","place","사막","그레이트빅토리아사막","Great Victoria Desert","OC",2,None,None,None),
 ("SIBERIA","place","지역","시베리아","Siberia","AS",1,None,None,None),
 ("PATAGONIA","place","지역","파타고니아","Patagonia","SA",1,None,None,None),
 ("ANATOLIA","place","지역","아나톨리아","Anatolia","AS",2,None,None,"소아시아"),
 ("Mesopotamia","place","지역","메소포타미아","Mesopotamia","AS",2,None,None,None),
 ("SAHEL","place","지역","사헬","Sahel","AF",2,None,None,None),
 ("PAMPAS","place","평원","팜파스","Pampas","SA",2,None,None,None),
 ("GREAT PLAINS","place","평원","그레이트플레인스","Great Plains","NA",2,None,None,None),
 ("NORTH CHINA PLAIN","place","평원","화베이평원","North China Plain","AS",2,"화북","華北",None),
 ("MANCHURIAN PLAIN","place","평원","둥베이평원","Northeast China Plain","AS",2,"동북","東北","만주평원"),
 ("SICHUAN BASIN","place","분지","쓰촨분지","Sichuan Basin","AS",2,"사천","四川",None),
 ("TARIM BASIN","place","분지","타림분지","Tarim Basin","AS",2,None,None,None),
 ("AMAZON BASIN","place","분지","아마존분지","Amazon Basin","SA",2,None,None,None),
 ("PLATEAU OF TIBET","place","고원","티베트고원","Tibetan Plateau","AS",1,None,None,"칭짱고원(청장 靑藏)"),
 ("DECCAN PLATEAU","place","고원","데칸고원","Deccan","AS",2,None,None,None),
 ("MONGOLIAN PLATEAU","place","고원","몽골고원","Mongolian Plateau","AS",2,None,None,None),
 ("Loess Plateau","place","고원","황투고원","Loess Plateau","AS",2,"황토","黃土",None),
 ("ETHIOPIAN HIGHLANDS","place","고원","에티오피아고원","Ethiopian Highlands","AF",2,None,None,None),
 ("KOREA","place","반도","한반도","Korean Peninsula","AS",1,None,"韓半島",None),
 ("SCANDINAVIA","place","반도","스칸디나비아반도","Scandinavia","EU",1,None,None,None),
 ("PENÍNSULA IBÉRICA","place","반도","이베리아반도","Iberian Peninsula","EU",1,None,None,None),
 ("BALKAN PEN.","place","반도","발칸반도","Balkans","EU",1,None,None,None),
 ("ARABIAN PENINSULA","place","반도","아라비아반도","Arabian Peninsula","AS",1,None,None,None),
 ("INDOCHINA PENINSULA","place","반도","인도차이나반도","Indochina","AS",1,None,None,None),
 ("MALAY PENINSULA","place","반도","말레이반도","Malay Peninsula","AS",2,None,None,None),
 ("KAMCHATKA PENINSULA","place","반도","캄차카반도","Kamchatka","AS",1,None,None,None),
 ("CRIMEA","place","반도","크림반도","Crimea","EU",2,None,None,None),
 ("Shandong Pen.","place","반도","산둥반도","Shandong Peninsula","AS",2,"산동","山東",None),
 ("PEN. DE YUCATÁN","place","반도","유카탄반도","Yucatán","NA",2,None,None,None),
 ("FLORIDA","place","반도","플로리다반도","Florida","NA",2,None,None,None),
 ("BAJA CALIFORNIA","place","반도","바하칼리포르니아반도","Baja California","NA",2,None,None,None),
 ("SOMALI PENINSULA","place","반도","소말리반도","Horn of Africa","AF",2,None,None,"아프리카의 뿔"),
 ("HONSHÜ","place","섬","혼슈","Honshu","AS",1,"본주","本州",None),
 ("KYÜSHÜ","place","섬","규슈","Kyushu","AS",1,"구주","九州",None),
 ("SHIKOKU","place","섬","시코쿠","Shikoku","AS",2,"사국","四國",None),
 ("HOKKAIDÖ","place","섬","홋카이도","Hokkaido","AS",1,"북해도","北海道",None),
 ("Cheju I.","place","섬","제주도","Jeju Island","AS",1,None,"濟州島",None),
 ("HAINAN","place","섬","하이난섬","Hainan","AS",2,"해남","海南",None),
 ("SAKHALIN","place","섬","사할린섬","Sakhalin","AS",2,None,None,None),
 ("BORNEO","place","섬","보르네오섬","Borneo","AS",1,None,None,None),
 ("SUMATRA","place","섬","수마트라섬","Sumatra","AS",2,None,None,None),
 ("JAVA","place","섬","자와섬","Java","AS",2,None,None,"자바섬"),
 ("SULAWESI","place","섬","술라웨시섬","Sulawesi","AS",2,None,None,None),
 ("LUZON","place","섬","루손섬","Luzon","AS",2,None,None,None),
 ("NEW GUINEA","place","섬","뉴기니섬","New Guinea","OC",1,None,None,None),
 ("TASMANIA","place","섬","태즈메이니아섬","Tasmania","OC",2,None,None,None),
 ("GREAT BRITAIN","place","섬","그레이트브리튼섬","Great Britain","EU",1,None,None,None),
 ("Sicilia","place","섬","시칠리아섬","Sicily","EU",1,None,None,None),
 ("Sardegna","place","섬","사르데냐섬","Sardinia","EU",2,None,None,None),
 ("Corse","place","섬","코르시카섬","Corsica","EU",2,None,None,None),
 ("BAFFIN ISLAND","place","섬","배핀섬","Baffin Island","NA",2,None,None,None),
 ("ISLAND OF NEWFOUNDLAND","place","섬","뉴펀들랜드섬","Newfoundland","NA",2,None,None,None),
 ("TIERRA DEL FUEGO","place","섬","티에라델푸에고","Tierra del Fuego","SA",2,None,None,None),
]
byname = {}
for f in G:
    n = f["properties"]["NAME"]
    if n and f["geometry"]: byname.setdefault(n, []).append(f)
for nm, k, s, ko, en, ct, t, kr, hz, alt in POLYS:
    fs = byname.get(nm)
    if not fs: print("MISSING poly", nm); continue
    polys = []
    for f in fs: polys += polys_of(f["geometry"])
    area = sum(abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p[0], p[0][1:]))) for p in polys) / 2
    tol = min(0.08, max(0.005, math.sqrt(area) / 120))
    sp = simp_poly(polys, tol)
    add(k, s, ko, en, ct, t, {"type": "MultiPolygon", "coordinates": sp}, kr, hz, alt)

# ---------- 산(봉우리) ----------
E = load("ne_10m_geography_regions_elevation_points")["features"]
ebyname = {f["properties"]["name"]: f for f in E if f["properties"]["name"]}
# 원본 이름 또는 None(직접 좌표), 한국어, 영문, 대륙, 등급, 해발(m, None=원본값), [lon,lat], 한자음, 한자, 다른 이름
PEAKS = [
 ("Mount Everest","에베레스트산","Mount Everest","AS",1,8849,None,None,None,"초모룽마"),
 ("K2","K2","K2","AS",1,8611,None,None,None,"고드윈오스틴산"),
 (None,"칸첸중가산","Kangchenjunga","AS",2,8586,[88.147,27.703],None,None,None),
 ("Dhaulagiri","다울라기리산","Dhaulagiri","AS",2,8167,None,None,None,None),
 (None,"안나푸르나산","Annapurna","AS",2,8091,[83.820,28.596],None,None,None),
 ("Nanda Devi","난다데비산","Nanda Devi","AS",2,7816,None,None,None,None),
 ("Kailash","카일라스산","Mount Kailash","AS",2,6638,None,None,None,"강린포체"),
 ("Gongga Shan","궁가산","Gongga Shan","AS",2,7556,None,"공갈산","貢嘎山",None),
 ("Wutai Shan","우타이산","Wutai Shan","AS",2,3058,None,"오대산","五臺山",None),
 (None,"타이산","Mount Tai","AS",1,1545,[117.101,36.255],"태산","泰山",None),
 (None,"황산","Huangshan","AS",2,1864,[118.167,30.130],"황산","黃山",None),
 (None,"후지산","Mount Fuji","AS",1,3776,[138.727,35.361],"부사산","富士山",None),
 (None,"아소산","Mount Aso","AS",2,1592,[131.104,32.884],"아소산","阿蘇山",None),
 (None,"위산","Yushan","AS",2,3952,[120.957,23.470],"옥산","玉山",None),
 (None,"백두산","Paektu","AS",1,2744,[128.078,41.993],None,"白頭山","창바이산(장백산 長白山)"),
 (None,"한라산","Hallasan","AS",1,1947,[126.529,33.362],None,"漢拏山",None),
 (None,"지리산","Jirisan","AS",2,1915,[127.731,35.337],None,"智異山",None),
 (None,"설악산","Seoraksan","AS",2,1708,[128.465,38.119],None,"雪嶽山",None),
 ("Gunung Kinabalu","키나발루산","Mount Kinabalu","AS",2,4095,None,None,None,None),
 (None,"피나투보산","Mount Pinatubo","AS",2,1486,[120.350,15.130],None,None,None),
 (None,"아라라트산","Mount Ararat","AS",2,5137,[44.298,39.702],None,None,None),
 (None,"다마반드산","Mount Damavand","AS",2,5610,[52.109,35.955],None,None,None),
 (None,"시나이산","Mount Sinai","AF",2,2285,[33.975,28.539],None,None,None),
 ("Klyuchevskaya Sopka","클류체프스카야산","Klyuchevskaya Sopka","AS",2,None,None,None,None,None),
 ("Belukha","벨루하산","Belukha","AS",2,None,None,None,None,None),
 ("Mont Blanc","몽블랑산","Mont Blanc","EU",1,None,None,None,None,None),
 (None,"마터호른","Matterhorn","EU",1,4478,[7.659,45.976],None,None,None),
 ("Gora Elbrus","엘브루스산","Mount Elbrus","EU",1,None,None,None,None,None),
 (None,"올림포스산","Mount Olympus","EU",2,2918,[22.358,40.086],None,None,None),
 (None,"에트나산","Mount Etna","EU",2,None,[14.993,37.751],None,None,None),
 (None,"베수비오산","Mount Vesuvius","EU",2,1281,[14.426,40.821],None,None,None),
 ("Mount Kilimanjaro","킬리만자로산","Kilimanjaro","AF",1,None,None,None,None,None),
 ("Mount Kenya","케냐산","Mount Kenya","AF",2,None,None,None,None,None),
 ("Jebel Toubkal","투브칼산","Toubkal","AF",2,None,None,None,None,None),
 ("Ras Dejen","라스다셴산","Ras Dashen","AF",2,None,None,None,None,None),
 ("Denali","디날리산","Denali","NA",1,6190,None,None,None,"매킨리산"),
 ("Mount Whitney","휘트니산","Mount Whitney","NA",2,None,None,None,None,None),
 (None,"레이니어산","Mount Rainier","NA",2,4392,[-121.760,46.853],None,None,None),
 (None,"마우나케아산","Mauna Kea","OC",2,4207,[-155.468,19.821],None,None,None),
 ("Cerro Aconcagua","아콩카과산","Aconcagua","SA",1,6961,None,None,None,None),
 ("Chimborazo","침보라소산","Chimborazo","SA",2,None,None,None,None,None),
 (None,"코토팍시산","Cotopaxi","SA",2,5897,[-78.438,-0.681],None,None,None),
 ("Mount Kosciuszko","코지어스코산","Mount Kosciuszko","OC",2,None,None,None,None,None),
 (None,"아오라키산","Aoraki / Mount Cook","OC",2,3724,[170.142,-43.595],None,None,"쿡산"),
 ("Puncak Jaya","푼착자야산","Puncak Jaya","OC",2,None,None,None,None,None),
]
for src, ko, en, ct, t, elev, xy, kr, hz, alt in PEAKS:
    if src:
        f = ebyname.get(src)
        if not f: print("MISSING peak", src); continue
        xy = [round(v, 3) for v in f["geometry"]["coordinates"]]
        if elev is None: elev = f["properties"]["elevation"]
    add("peak", "산", ko, en, ct, t, {"type": "Point", "coordinates": xy}, kr, hz, alt, elev)

# ---------- 도시 ----------
P = load("ne_10m_populated_places_simple")["features"]
# (원본 name, adm0name 일부, 한국어, 영문, 대륙, 등급, 한자음, 한자, 다른 이름)
CITIES = [
 ("Seoul","Korea","서울","Seoul","AS",1,None,None,None),
 ("Busan","Korea","부산","Busan","AS",1,None,"釜山",None),
 ("Pyongyang","Korea","평양","Pyongyang","AS",1,None,"平壤",None),
 ("Tokyo","Japan","도쿄","Tokyo","AS",1,"동경","東京",None),
 ("Osaka","Japan","오사카","Osaka","AS",1,"대판","大阪",None),
 ("Kyoto","Japan","교토","Kyoto","AS",1,"경도","京都",None),
 ("Sapporo","Japan","삿포로","Sapporo","AS",2,"찰황","札幌",None),
 ("Fukuoka","Japan","후쿠오카","Fukuoka","AS",2,"복강","福岡",None),
 ("Hiroshima","Japan","히로시마","Hiroshima","AS",2,"광도","廣島",None),
 ("Nagoya","Japan","나고야","Nagoya","AS",2,"명고옥","名古屋",None),
 ("Beijing","China","베이징","Beijing","AS",1,"북경","北京",None),
 ("Shanghai","China","상하이","Shanghai","AS",1,"상해","上海",None),
 ("Hong Kong","Hong Kong","홍콩","Hong Kong","AS",1,"향항","香港",None),
 ("Guangzhou","China","광저우","Guangzhou","AS",2,"광주","廣州",None),
 ("Chongqing","China","충칭","Chongqing","AS",2,"중경","重慶",None),
 ("Xian","China","시안","Xi'an","AS",2,"서안","西安",None),
 ("Wuhan","China","우한","Wuhan","AS",2,"무한","武漢",None),
 ("Nanjing","China","난징","Nanjing","AS",2,"남경","南京",None),
 ("Harbin","China","하얼빈","Harbin","AS",2,"합이빈","哈爾濱",None),
 ("Shenyeng","China","선양","Shenyang","AS",2,"심양","瀋陽",None),
 ("Qingdao","China","칭다오","Qingdao","AS",2,"청도","靑島",None),
 ("Chengdu","China","청두","Chengdu","AS",2,"성도","成都",None),
 ("Lhasa","China","라싸","Lhasa","AS",2,"랍살","拉薩",None),
 ("Taipei","Taiwan","타이베이","Taipei","AS",1,"대북","臺北",None),
 ("Hanoi","Vietnam","하노이","Hanoi","AS",1,"하내","河內",None),
 ("Ho Chi Minh City","Vietnam","호찌민","Ho Chi Minh City","AS",1,None,None,"사이공"),
 ("Ulaanbaatar","Mongolia","울란바토르","Ulaanbaatar","AS",2,None,None,None),
 ("Bangkok","Thailand","방콕","Bangkok","AS",1,None,None,None),
 ("Jakarta","Indonesia","자카르타","Jakarta","AS",1,None,None,None),
 ("Manila","Philippines","마닐라","Manila","AS",1,None,None,None),
 ("Mumbai","India","뭄바이","Mumbai","AS",1,None,None,None),
 ("New Delhi","India","뉴델리","New Delhi","AS",1,None,None,None),
 ("Kolkata","India","콜카타","Kolkata","AS",2,None,None,None),
 ("Karachi","Pakistan","카라치","Karachi","AS",2,None,None,None),
 ("Kathmandu","Nepal","카트만두","Kathmandu","AS",2,None,None,None),
 ("Tashkent","Uzbekistan","타슈켄트","Tashkent","AS",2,None,None,None),
 ("Tehran","Iran","테헤란","Tehran","AS",1,None,None,None),
 ("Baghdad","Iraq","바그다드","Baghdad","AS",2,None,None,None),
 ("Dubai","United Arab Emirates","두바이","Dubai","AS",1,None,None,None),
 ("Riyadh","Saudi Arabia","리야드","Riyadh","AS",2,None,None,None),
 ("Makkah","Saudi Arabia","메카","Mecca","AS",2,None,None,None),
 ("Istanbul","Turkey","이스탄불","Istanbul","AS",1,None,None,None),
 ("Jerusalem","Israel","예루살렘","Jerusalem","AS",1,None,None,None),
 ("London","United Kingdom","런던","London","EU",1,None,None,None),
 ("Edinburgh","United Kingdom","에든버러","Edinburgh","EU",2,None,None,None),
 ("Dublin","Ireland","더블린","Dublin","EU",2,None,None,None),
 ("Paris","France","파리","Paris","EU",1,None,None,None),
 ("Marseille","France","마르세유","Marseille","EU",2,None,None,None),
 ("Berlin","Germany","베를린","Berlin","EU",1,None,None,None),
 ("Munich","Germany","뮌헨","Munich","EU",2,None,None,None),
 ("Rome","Italy","로마","Rome","EU",1,None,None,None),
 ("Venice","Italy","베네치아","Venice","EU",1,None,None,None),
 ("Milan","Italy","밀라노","Milan","EU",2,None,None,None),
 ("Madrid","Spain","마드리드","Madrid","EU",1,None,None,None),
 ("Barcelona","Spain","바르셀로나","Barcelona","EU",1,None,None,None),
 ("Lisbon","Portugal","리스본","Lisbon","EU",2,None,None,None),
 ("Amsterdam","Netherlands","암스테르담","Amsterdam","EU",1,None,None,None),
 ("Geneva","Switzerland","제네바","Geneva","EU",2,None,None,None),
 ("Vienna","Austria","빈","Vienna","EU",1,None,None,"비엔나"),
 ("Prague","Czech","프라하","Prague","EU",1,None,None,None),
 ("Budapest","Hungary","부다페스트","Budapest","EU",2,None,None,None),
 ("Warsaw","Poland","바르샤바","Warsaw","EU",2,None,None,None),
 ("Athens","Greece","아테네","Athens","EU",1,None,None,None),
 ("Stockholm","Sweden","스톡홀름","Stockholm","EU",2,None,None,None),
 ("Oslo","Norway","오슬로","Oslo","EU",2,None,None,None),
 ("Helsinki","Finland","헬싱키","Helsinki","EU",2,None,None,None),
 ("Moscow","Russia","모스크바","Moscow","EU",1,None,None,None),
 ("St. Petersburg","Russia","상트페테르부르크","Saint Petersburg","EU",2,None,None,None),
 ("Kiev","Ukraine","키이우","Kyiv","EU",2,None,None,None),
 ("Vladivostok","Russia","블라디보스토크","Vladivostok","AS",2,None,None,None),
 ("Cairo","Egypt","카이로","Cairo","AF",1,None,None,None),
 ("Casablanca","Morocco","카사블랑카","Casablanca","AF",2,None,None,None),
 ("Nairobi","Kenya","나이로비","Nairobi","AF",2,None,None,None),
 ("Addis Ababa","Ethiopia","아디스아바바","Addis Ababa","AF",2,None,None,None),
 ("Lagos","Nigeria","라고스","Lagos","AF",2,None,None,None),
 ("Dakar","Senegal","다카르","Dakar","AF",2,None,None,None),
 ("Kinshasa","Congo (Kinshasa)","킨샤사","Kinshasa","AF",2,None,None,None),
 ("Cape Town","South Africa","케이프타운","Cape Town","AF",1,None,None,None),
 ("Johannesburg","South Africa","요하네스버그","Johannesburg","AF",2,None,None,None),
 ("New York","United States","뉴욕","New York","NA",1,None,None,None),
 ("Washington, D.C.","United States","워싱턴 D.C.","Washington, D.C.","NA",1,None,None,None),
 ("Los Angeles","United States","로스앤젤레스","Los Angeles","NA",1,None,None,None),
 ("San Francisco","United States","샌프란시스코","San Francisco","NA",1,None,None,None),
 ("Seattle","United States","시애틀","Seattle","NA",2,None,None,None),
 ("Chicago","United States","시카고","Chicago","NA",1,None,None,None),
 ("Miami","United States","마이애미","Miami","NA",2,None,None,None),
 ("Houston","United States","휴스턴","Houston","NA",2,None,None,None),
 ("Anchorage","United States","앵커리지","Anchorage","NA",2,None,None,None),
 ("Honolulu","United States","호놀룰루","Honolulu","OC",2,None,None,None),
 ("Vancouver","Canada","밴쿠버","Vancouver","NA",1,None,None,None),
 ("Toronto","Canada","토론토","Toronto","NA",1,None,None,None),
 ("Montréal","Canada","몬트리올","Montreal","NA",2,None,None,None),
 ("Mexico City","Mexico","멕시코시티","Mexico City","NA",1,None,None,None),
 ("Havana","Cuba","아바나","Havana","NA",2,None,None,None),
 ("Rio de Janeiro","Brazil","리우데자네이루","Rio de Janeiro","SA",1,None,None,None),
 ("São Paulo","Brazil","상파울루","São Paulo","SA",1,None,None,None),
 ("Manaus","Brazil","마나우스","Manaus","SA",2,None,None,None),
 ("Buenos Aires","Argentina","부에노스아이레스","Buenos Aires","SA",1,None,None,None),
 ("Santiago","Chile","산티아고","Santiago","SA",2,None,None,None),
 ("Lima","Peru","리마","Lima","SA",2,None,None,None),
 ("Bogota","Colombia","보고타","Bogotá","SA",2,None,None,None),
 ("Quito","Ecuador","키토","Quito","SA",2,None,None,None),
 ("La Paz","Bolivia","라파스","La Paz","SA",2,None,None,None),
 ("Sydney","Australia","시드니","Sydney","OC",1,None,None,None),
 ("Melbourne","Australia","멜버른","Melbourne","OC",1,None,None,None),
 ("Perth","Australia","퍼스","Perth","OC",2,None,None,None),
 ("Darwin","Australia","다윈","Darwin","OC",2,None,None,None),
 ("Auckland","New Zealand","오클랜드","Auckland","OC",2,None,None,None),
 ("Wellington","New Zealand","웰링턴","Wellington","OC",2,None,None,None),
]
for nm, adm, ko, en, ct, t, kr, hz, alt in CITIES:
    cands = [f for f in P if f["properties"]["name"] in (nm,) or f["properties"]["nameascii"] == nm]
    cands = [f for f in cands if adm.lower() in (f["properties"]["adm0name"] or "").lower() or adm.lower() in (f["properties"]["sov0name"] or "").lower()]
    if not cands: print("MISSING city", nm, adm); continue
    f = max(cands, key=lambda f: f["properties"]["pop_max"] or 0)
    xy = [round(f["properties"]["longitude"], 3), round(f["properties"]["latitude"], 3)]
    add("place", "도시", ko, en, ct, t, {"type": "Point", "coordinates": xy}, kr, hz, alt)

exec(open(__file__.replace("geo_places.py", "geo_places_extra.py")).read())
json.dump({"items": items, "bgRivers": {"type": "MultiLineString", "coordinates": bg}}, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
from collections import Counter
print(Counter(i["k"] for i in items), len(items))
