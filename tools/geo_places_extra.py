# tools/geo_places.py 끝에서 exec 되는 추가 지형 정의. (변수 items, add, simp_poly, polys_of, load, DL, math 사용)
# 분류 k: city river range peak water land  /  세부 s: 아래 영문 id (페이지의 SUB 표와 일치)

# ---- 기존 항목의 분류 체계 변환 ----
OLD_S = {"사막": "desert", "지역": "region", "평원": "plain", "분지": "basin", "고원": "plateau", "반도": "peninsula", "섬": "island"}
VOLC = {"후지산","아소산","백두산","한라산","피나투보산","아라라트산","다마반드산","클류체프스카야산","에트나산","베수비오산",
        "킬리만자로산","케냐산","레이니어산","마우나케아산","코토팍시산","침보라소산","엘브루스산"}
for it in items:
    if it["k"] == "place":
        if it["s"] == "도시": it["k"], it["s"] = "city", "city"
        else: it["k"], it["s"] = "land", OLD_S[it["s"]]
    elif it["k"] == "river": it["s"] = "river"
    elif it["k"] == "range": it["s"] = "range"
    elif it["k"] == "peak": it["s"] = "volcano" if it["ko"] in VOLC else "mountain"
    if it["ko"] in ("팜파스", "그레이트플레인스"): it["s"] = "prairie"
    if it["ko"] == "그레이트플레인스": it["alt"] = "프레리"

# ---- 폴리곤 소스 ----
def feats_by_name(fs, key):
    d = {}
    for f in fs:
        n = f["properties"].get(key)
        if n and f["geometry"]: d.setdefault(n, []).append(f)
    return d
SRC = {
    "G": feats_by_name(load("ne_10m_geography_regions_polys")["features"], "NAME"),
    "M": feats_by_name(load("ne_10m_geography_marine_polys")["features"], "name"),
    "L": feats_by_name(load("ne_10m_lakes")["features"], "name"),
}
def P(src, name, k, s, ko, en, ct, t, kr=None, hz=None, alt=None):
    names = name if isinstance(name, list) else [name]
    polys = []
    for nm in names:
        for f in SRC[src].get(nm, []): polys += polys_of(f["geometry"])
    if not polys: print("MISSING", src, name); return
    area = sum(abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p[0], p[0][1:]))) for p in polys) / 2
    tol = min(0.08, max(0.003, math.sqrt(area) / 140))
    add(k, s, ko, en, ct, t, {"type": "MultiPolygon", "coordinates": simp_poly(polys, tol)}, kr, hz, alt)
    # 바다 영역 폴리곤은 해안선이 거칠어 육지와 겹치므로, 페이지에서 육지 아래 층에 그린다
    if src == "M": items[-1]["u"] = 1
def PT(k, s, ko, en, ct, t, lat, lon, kr=None, hz=None, alt=None, e=None):
    add(k, s, ko, en, ct, t, {"type": "Point", "coordinates": [lon, lat]}, kr, hz, alt, e)
def LN(k, s, ko, en, ct, t, latlons, kr=None, hz=None, alt=None):
    add(k, s, ko, en, ct, t, {"type": "MultiLineString", "coordinates": [[[lo, la] for la, lo in latlons]]}, kr, hz, alt)

W, Ld = "water", "land"

# ---- 빠졌던 항목: 근사 선 (경유지를 잇는 선, 실제 물길·능선과 다를 수 있음) ----
LN("river", "river", "시나노강", "Shinano River", "AS", 2,
   [(35.90,138.72),(36.25,138.47),(36.40,138.25),(36.63,138.20),(36.85,138.37),(37.13,138.76),(37.45,138.85),(37.70,138.90),(37.93,139.06)],
   "신농천", "信濃川")
LN("range", "range", "태백산맥", "Taebaek Mountains", "AS", 1,
   [(38.95,127.55),(38.58,128.17),(38.12,128.47),(37.80,128.54),(37.45,129.03),(37.10,128.92),(36.80,129.09),(36.39,129.16),(35.83,129.10),(35.62,129.00),(35.28,129.05)],
   None, "太白山脈")
P("G", "TAKLIMAKAN DESERT", Ld, "desert", "타클라마칸사막", "Taklamakan Desert", "AS", 1)

# ---- 물 지형 ----
for a in [
 ("Sea of Japan","동해","East Sea","AS",1,None,"東海","일본해(Sea of Japan)"),
 ("Yellow Sea","황해","Yellow Sea","AS",1,None,"黃海","서해"),
 ("East China Sea","동중국해","East China Sea","AS",1,None,None,None),
 ("South China Sea","남중국해","South China Sea","AS",1,None,None,None),
 ("Bo Hai","보하이해","Bohai Sea","AS",2,"발해","渤海",None),
 ("Sea of Okhotsk","오호츠크해","Sea of Okhotsk","AS",1,None,None,None),
 ("Philippine Sea","필리핀해","Philippine Sea","AS",2,None,None,None),
 ("Mediterranean Sea","지중해","Mediterranean Sea","EU AF",1,None,"地中海",None),
 ("Black Sea","흑해","Black Sea","EU AS",1,None,"黑海",None),
 ("Red Sea","홍해","Red Sea","AF AS",1,None,"紅海",None),
 ("Arabian Sea","아라비아해","Arabian Sea","AS",2,None,None,None),
 ("North Sea","북해","North Sea","EU",1,None,"北海",None),
 ("Baltic Sea","발트해","Baltic Sea","EU",1,None,None,None),
 ("Adriatic Sea","아드리아해","Adriatic Sea","EU",2,None,None,None),
 ("Aegean Sea","에게해","Aegean Sea","EU",2,None,None,None),
 ("Caribbean Sea","카리브해","Caribbean Sea","NA",1,None,None,None),
 ("Bering Sea","베링해","Bering Sea","NA AS",2,None,None,None),
 ("Coral Sea","산호해","Coral Sea","OC",2,None,"珊瑚海",None),
 ("Tasman Sea","태즈먼해","Tasman Sea","OC",2,None,None,None),
 ("Barents Sea","바렌츠해","Barents Sea","EU",2,None,None,None),
 ("Andaman Sea","안다만해","Andaman Sea","AS",2,None,None,None),
 ("Java Sea","자와해","Java Sea","AS",2,None,None,"자바해"),
 ("Sea of Azov","아조프해","Sea of Azov","EU",2,None,None,None),
 ("Tyrrhenian Sea","티레니아해","Tyrrhenian Sea","EU",2,None,None,None),
]: P("M", a[0], W, "sea", a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("Bay of Bengal","벵골만","Bay of Bengal","AS",1,None,None,None),
 ("Hudson Bay","허드슨만","Hudson Bay","NA",1,None,None,None),
 ("Bay of Biscay","비스케이만","Bay of Biscay","EU",1,None,None,None),
 ("Bay of Fundy","펀디만","Bay of Fundy","NA",2,None,None,None),
 ("Chesapeake Bay","체서피크만","Chesapeake Bay","NA",2,None,None,None),
 ("Hangzhou Bay","항저우만","Hangzhou Bay","AS",2,"항주만","杭州灣",None),
 ("East Korea Bay","동한만","East Korea Bay","AS",2,None,"東韓灣",None),
 ("Baffin Bay","배핀만","Baffin Bay","NA",2,None,None,None),
 ("Shark Bay","샤크만","Shark Bay","OC",2,None,None,None),
 ("San Francisco Bay","샌프란시스코만","San Francisco Bay","NA",1,None,None,None),
 ("Bay of Plenty","플렌티만","Bay of Plenty","OC",2,None,None,None),
 ("James Bay","제임스만","James Bay","NA",2,None,None,None),
 ("Uchiura Bay","우치우라만","Uchiura Bay","AS",2,"내포만","內浦灣","분카만(噴火灣)"),
 ("Bight of Benin","베냉만","Bight of Benin","AF",2,None,None,None),
 ("Monterey Bay","몬터레이만","Monterey Bay","NA",2,None,None,None),
]: P("M", a[0], W, "bay", a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("Gulf of Mexico","멕시코만","Gulf of Mexico","NA",1,None),
 ("Persian Gulf","페르시아만","Persian Gulf","AS",1,None),
 ("Gulf of Thailand","타이만","Gulf of Thailand","AS",1,"시암만"),
 ("Gulf of Aden","아덴만","Gulf of Aden","AS AF",1,None),
 ("Gulf of Guinea","기니만","Gulf of Guinea","AF",2,None),
 ("Gulf of Bothnia","보트니아만","Gulf of Bothnia","EU",2,None),
 ("Gulf of Finland","핀란드만","Gulf of Finland","EU",2,None),
 ("Gulf of Alaska","알래스카만","Gulf of Alaska","NA",2,None),
 ("Golfo de California","캘리포니아만","Gulf of California","NA",2,None),
 ("Gulf of Carpentaria","카펀테리아만","Gulf of Carpentaria","OC",2,None),
 ("Gulf of Tonkin","통킹만","Gulf of Tonkin","AS",2,"베이부만(북부만 北部灣)"),
 ("Gulf of Oman","오만만","Gulf of Oman","AS",2,None),
 ("Gulf of Aqaba","아카바만","Gulf of Aqaba","AS",2,None),
 ("Gulf of Suez","수에즈만","Gulf of Suez","AF",2,None),
 ("Great Australian Bight","그레이트오스트레일리아만","Great Australian Bight","OC",2,None),
 ("Gulf of Saint Lawrence","세인트로렌스만","Gulf of St. Lawrence","NA",2,None),
 ("Gulf of Riga","리가만","Gulf of Riga","EU",2,None),
 ("Golfe du Lion","리옹만","Gulf of Lion","EU",2,None),
 ("Gulf of Sidra","시드라만","Gulf of Sidra","AF",2,None),
]: P("M", a[0], W, "gulf", a[1], a[2], a[3], a[4], alt=a[5])

for a in [
 ("Strait of Gibraltar","지브롤터해협","Strait of Gibraltar","EU AF",1,None,None,None),
 ("Bosporus","보스포루스해협","Bosporus","EU AS",1,None,None,None),
 ("Strait of Malacca","믈라카해협","Strait of Malacca","AS",1,None,None,"말라카해협"),
 ("Korea Strait","대한해협","Korea Strait","AS",1,None,"大韓海峽","쓰시마해협"),
 ("Taiwan Strait","타이완해협","Taiwan Strait","AS",1,"대만해협","臺灣海峽",None),
 ("Tsugaru Strait","쓰가루해협","Tsugaru Strait","AS",2,"진경해협","津輕海峽",None),
 ("La Pérouse Strait","라페루즈해협","La Pérouse Strait","AS",2,None,None,"소야해협(종곡해협 宗谷海峽)"),
 ("Tatar Strait","타타르해협","Strait of Tartary","AS",2,None,None,"마미야해협"),
 ("Bab el Mandeb","바브엘만데브해협","Bab-el-Mandeb","AS AF",2,None,None,None),
 ("Bass Strait","배스해협","Bass Strait","OC",2,None,None,None),
 ("Torres Strait","토러스해협","Torres Strait","OC",2,None,None,None),
 ("Estrecho de Magellanes","마젤란해협","Strait of Magellan","SA",1,None,None,None),
 ("Cook Strait","쿡해협","Cook Strait","OC",2,None,None,None),
 ("Davis Strait","데이비스해협","Davis Strait","NA",2,None,None,None),
 ("Denmark Strait","덴마크해협","Denmark Strait","NA EU",2,None,None,None),
 ("Hudson Strait","허드슨해협","Hudson Strait","NA",2,None,None,None),
 ("Palk Strait","포크해협","Palk Strait","AS",2,None,None,None),
 ("Qiongzhou Strait","충저우해협","Qiongzhou Strait","AS",2,"경주해협","瓊州海峽",None),
 ("Luzon Strait","루손해협","Luzon Strait","AS",2,None,None,None),
 ("Makassar Strait","마카사르해협","Makassar Strait","AS",2,None,None,None),
 ("Straits of Florida","플로리다해협","Straits of Florida","NA",2,None,None,None),
]: P("M", a[0], W, "strait", a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("English Channel","영국해협","English Channel","EU",1,"라망슈해협"),
 ("Mozambique Channel","모잠비크해협","Mozambique Channel","AF",1,None),
 ("Drake Passage","드레이크해협","Drake Passage","SA AN",1,None),
 ("Dardanelles","다르다넬스해협","Dardanelles","EU AS",2,"차나칼레해협"),
 ("Bristol Channel","브리스틀해협","Bristol Channel","EU",2,None),
 ("Yucatan Channel","유카탄해협","Yucatán Channel","NA",2,None),
]: P("M", a[0], W, "channel", a[1], a[2], a[3], a[4], alt=a[5])

for a in [
 ("Øresund","외레순","Øresund","EU",1),
 ("Long Island Sound","롱아일랜드사운드","Long Island Sound","NA",2),
 ("Pamlico Sound","팸리코사운드","Pamlico Sound","NA",2),
 ("Albemarle Sound","앨버말사운드","Albemarle Sound","NA",2),
 ("Prince William Sound","프린스윌리엄사운드","Prince William Sound","NA",2),
 ("Norton Sound","노턴사운드","Norton Sound","NA",2),
 ("Kotzebue Sound","코체부사운드","Kotzebue Sound","NA",2),
 ("Queen Charlotte Sound","퀸샬럿사운드","Queen Charlotte Sound","NA",2),
]: P("M", a[0], W, "sound", a[1], a[2], a[3], a[4])
PT(W, "sound", "퓨젓사운드", "Puget Sound", "NA", 1, 47.60, -122.45)

for a in [
 ("Sognefjorden","송네피오르","Sognefjord","EU",1),
 ("Trondheimsfjorden","트론헤임피오르","Trondheimsfjord","EU",2),
 ("Boknafjorden","보크나피오르","Boknafjord","EU",2),
 ("Vestfjorden","베스트피오르","Vestfjord","EU",2),
 ("Kangertittivaq","캉에르티티바크","Kangertittivaq (Scoresby Sund)","NA",2),
 ("Uummannaq Fjord","우마나크피오르","Uummannaq Fjord","NA",2),
]: P("M", a[0], W, "fjord", a[1], a[2], a[3], a[4])
PT(W, "fjord", "게이랑에르피오르", "Geirangerfjord", "EU", 1, 62.10, 7.09)
PT(W, "fjord", "밀퍼드사운드", "Milford Sound", "OC", 1, -44.64, 167.90, alt="피오르지만 이름은 사운드")
PT(W, "fjord", "하르당에르피오르", "Hardangerfjord", "EU", 2, 60.25, 6.20)

for a in [
 ("M","Caspian Sea","카스피해","Caspian Sea","EU AS",1,None,None,"세계에서 가장 큰 호수"),
 ("L","Lake Baikal","바이칼호","Lake Baikal","AS",1,None,None,None),
 ("L","Lake Superior","슈피리어호","Lake Superior","NA",1,None,None,None),
 ("L","Lake Michigan","미시간호","Lake Michigan","NA",2,None,None,None),
 ("L","Lake Huron","휴런호","Lake Huron","NA",2,None,None,None),
 ("L","Lake Erie","이리호","Lake Erie","NA",2,None,None,None),
 ("L","Lake Ontario","온타리오호","Lake Ontario","NA",2,None,None,None),
 ("L","Great Bear Lake","그레이트베어호","Great Bear Lake","NA",2,None,None,None),
 ("L","Lake Victoria","빅토리아호","Lake Victoria","AF",1,None,None,None),
 ("L","Lake Tanganyika","탕가니카호","Lake Tanganyika","AF",2,None,None,None),
 ("L","Lake Malawi","말라위호","Lake Malawi","AF",2,None,None,"니아사호"),
 ("L","Lake Chad","차드호","Lake Chad","AF",2,None,None,None),
 ("L","Lake Turkana","투르카나호","Lake Turkana","AF",2,None,None,None),
 ("L","Lake Tana","타나호","Lake Tana","AF",2,None,None,None),
 ("L","Lago Titicaca","티티카카호","Lake Titicaca","SA",1,None,None,None),
 ("L","Lago de Nicaragua","니카라과호","Lake Nicaragua","NA",2,None,None,None),
 ("L","Great Salt Lake","그레이트솔트호","Great Salt Lake","NA",2,None,None,None),
 ("L","Dead Sea","사해","Dead Sea","AS",1,None,"死海",None),
 ("L",["North Aral Sea","South Aral Sea"],"아랄해","Aral Sea","AS",2,None,None,None),
 ("L","Lake Balkhash","발하시호","Lake Balkhash","AS",2,None,None,None),
 ("L","Issyk-Kul","이식쿨호","Issyk-Kul","AS",2,None,None,None),
 ("L","Khövsgöl Nuur","흡스굴호","Khövsgöl Lake","AS",2,None,None,None),
 ("L","Lake Ladoga","라도가호","Lake Ladoga","EU",2,None,None,None),
 ("L","Vänern","베네른호","Vänern","EU",2,None,None,None),
 ("L","Lake Geneva","레만호","Lake Geneva","EU",2,None,None,"제네바호"),
 ("L","Lago di Como","코모호","Lake Como","EU",2,None,None,None),
 ("L","Loch Ness","네스호","Loch Ness","EU",2,None,None,None),
 ("L","Tonlé Sap","톤레사프호","Tonlé Sap","AS",2,None,None,None),
 ("L","Danau Toba","토바호","Lake Toba","AS",2,None,None,None),
 ("L","Biwa Ko","비와호","Lake Biwa","AS",1,"비파호","琵琶湖",None),
 ("L","Qinghai Hu","칭하이호","Qinghai Lake","AS",1,"청해호","靑海湖",None),
 ("L","Poyang Hu","포양호","Poyang Lake","AS",2,"파양호","鄱陽湖",None),
 ("L","Dongting Hu","둥팅호","Dongting Lake","AS",2,"동정호","洞庭湖",None),
 ("L","Tai Hu","타이호","Lake Tai","AS",2,"태호","太湖",None),
 ("L","Lake Khanka","한카호","Lake Khanka","AS",2,None,None,"싱카이호(흥개호 興凱湖)"),
 ("L",["Lake Eyre North","Lake Eyre South"],"에어호","Lake Eyre","OC",2,None,None,"카티탄다"),
]: P(a[0], a[1], W, "lake", a[2], a[3], a[4], a[5], a[6], a[7], a[8])

for a in [
 ("M","Lagoa dos Patos","파투스석호","Lagoa dos Patos","SA",2,None),
 ("M","Lago de Maracaibo","마라카이보호","Lake Maracaibo","SA",1,"바다와 이어진 석호"),
 ("M","Waddenzee","바덴해","Wadden Sea","EU",1,None),
 ("M","Stettiner Haff","슈체친석호","Szczecin Lagoon","EU",2,None),
 ("M","Lake Pontchartrain","폰차트레인호","Lake Pontchartrain","NA",2,None),
 ("L","Laguna Madre","라구나마드레","Laguna Madre","NA",2,None),
 ("L","Lagoa Mirim","미림석호","Lagoa Mirim","SA",2,None),
]: P(a[0], a[1], W, "lagoon", a[2], a[3], a[4], a[5], alt=a[6])
PT(W, "lagoon", "베네치아석호", "Venetian Lagoon", "EU", 1, 45.42, 12.33)
PT(W, "lagoon", "경포호", "Gyeongpoho", "AS", 1, 37.797, 128.905, hz="鏡浦湖")
PT(W, "lagoon", "화진포", "Hwajinpo", "AS", 2, 38.47, 128.44, hz="花津浦")
PT(W, "lagoon", "사로마호", "Lake Saroma", "AS", 2, 44.12, 143.95)

for a in [
 ("나이아가라폭포","Niagara Falls","NA",1,43.08,-79.07,None,None),
 ("이구아수폭포","Iguazu Falls","SA",1,-25.69,-54.44,None,None),
 ("빅토리아폭포","Victoria Falls","AF",1,-17.92,25.86,None,None),
 ("앙헬폭포","Angel Falls","SA",1,5.97,-62.54,None,None),
 ("천지연폭포","Cheonjiyeon Falls","AS",1,33.247,126.554,None,"天地淵瀑布"),
 ("정방폭포","Jeongbang Falls","AS",2,33.245,126.572,None,"正房瀑布"),
 ("나치폭포","Nachi Falls","AS",2,33.676,135.888,"나지폭포","那智瀧"),
 ("게곤폭포","Kegon Falls","AS",2,36.738,139.502,"화엄폭포","華嚴瀧"),
 ("황궈수폭포","Huangguoshu Falls","AS",2,25.99,105.67,"황과수폭포","黃果樹瀑布"),
 ("후커우폭포","Hukou Waterfall","AS",2,36.14,110.44,"호구폭포","壺口瀑布"),
 ("데티포스","Dettifoss","EU",2,65.81,-16.38,None,None),
 ("굴포스","Gullfoss","EU",2,64.33,-20.12,None,None),
 ("요세미티폭포","Yosemite Falls","NA",2,37.756,-119.597,None,None),
]: PT(W, "waterfall", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("Nile Delta","나일삼각주","Nile Delta","AF",1),("Ganges Delta","갠지스삼각주","Ganges Delta","AS",1),
 ("Mississippi Delta","미시시피삼각주","Mississippi Delta","NA",1),("Mekong Delta","메콩삼각주","Mekong Delta","AS",1),
 ("Niger Delta","니제르삼각주","Niger Delta","AF",2),("Volga Delta","볼가삼각주","Volga Delta","EU",2),
 ("Danube Delta","다뉴브삼각주","Danube Delta","EU",2),("Amazon Delta","아마존삼각주","Amazon Delta","SA",2),
 ("Lena Delta","레나삼각주","Lena Delta","AS",2),("Indus Delta","인더스삼각주","Indus Delta","AS",2),
 ("Irrawaddy Delta","이라와디삼각주","Irrawaddy Delta","AS",2),("Zambezi Delta","잠베지삼각주","Zambezi Delta","AF",2),
]: P("G", a[0], W, "delta", a[1], a[2], a[3], a[4])
PT(W, "delta", "오카방고삼각주", "Okavango Delta", "AF", 1, -19.30, 22.90, alt="바다가 아닌 내륙에 생긴 삼각주")
PT(W, "delta", "주장삼각주", "Pearl River Delta", "AS", 2, 22.60, 113.50, "주강삼각주", "珠江三角洲")
PT(W, "delta", "창장삼각주", "Yangtze River Delta", "AS", 2, 31.20, 121.00, "장강삼각주", "長江三角洲")

for a in [
 ("로스빙붕","Ross Ice Shelf","AN",1,-81.5,-175.0,None),
 ("론빙붕","Ronne Ice Shelf","AN",2,-78.5,-61.0,None),
 ("라르센빙붕","Larsen Ice Shelf","AN",2,-67.5,-62.5,None),
 ("아메리빙붕","Amery Ice Shelf","AN",2,-70.5,70.0,None),
 ("일룰리사트 아이스피오르","Ilulissat Icefjord","NA",1,69.13,-49.90,"빙산이 쏟아져 나오는 피오르"),
 ("아이스버그 앨리","Iceberg Alley","NA",2,48.50,-52.50,"봄마다 빙산이 떠내려오는 바다"),
]: PT(W, "ice", a[0], a[1], a[2], a[3], a[4], a[5], alt=a[6])

P("G", "SUDD", W, "swamp", "수드", "Sudd", "AF", 1)
P("G", "Sundarbans", W, "swamp", "순다르반스", "Sundarbans", "AS", 1, alt="맹그로브 늪")
PT(W, "swamp", "오커퍼노키늪", "Okefenokee Swamp", "NA", 2, 30.75, -82.30)
PT(W, "swamp", "아차팔라야늪", "Atchafalaya Basin", "NA", 2, 30.30, -91.70)
PT(W, "swamp", "우포늪", "Upo Wetland", "AS", 1, 35.555, 128.418, hz="牛浦")
PT(W, "swamp", "바슈간늪", "Great Vasyugan Mire", "AS", 2, 57.00, 78.00)

P("G", "PANTANAL", W, "marsh", "판타나우", "Pantanal", "SA", 1)
PT(W, "marsh", "에버글레이즈", "Everglades", "NA", 1, 25.40, -80.90)
PT(W, "marsh", "메소포타미아습지", "Mesopotamian Marshes", "AS", 2, 31.00, 47.00)
PT(W, "marsh", "순천만습지", "Suncheon Bay Wetland", "AS", 1, 34.88, 127.51, hz="順天灣")
PT(W, "marsh", "구시로습원", "Kushiro Marsh", "AS", 2, 43.10, 144.40, "천로습원", "釧路濕原")
PT(W, "marsh", "카마르그", "Camargue", "EU", 2, 43.50, 4.50)
PT(W, "marsh", "이베라습지", "Iberá Wetlands", "SA", 2, -28.50, -57.20)

# ---- 땅 지형 ----
for a in [
 ("SYRIAN DESERT","시리아사막","Syrian Desert","AS",2),("GARAGUM DESERT","카라쿰사막","Karakum","AS",2),
 ("QIZILQUM DESERT","키질쿰사막","Kyzylkum","AS",2),("NUBIAN DESERT","누비아사막","Nubian Desert","AF",2),
 ("LIBYAN DESERT","리비아사막","Libyan Desert","AF",2),("GREAT SANDY DESERT","그레이트샌디사막","Great Sandy Desert","OC",2),
 ("SONORAN DESERT","소노라사막","Sonoran Desert","NA",2),("CHIHUAHUAN DESERT","치와와사막","Chihuahuan Desert","NA",2),
 ("Negev Desert","네게브사막","Negev","AS",2),("Simpson Desert","심프슨사막","Simpson Desert","OC",2),
 ("Ténéré","테네레사막","Ténéré","AF",2),("LUT DESERT","루트사막","Lut Desert","AS",2),
 ("Salar de Uyuni","우유니소금사막","Salar de Uyuni","SA",1),
]: P("G", a[0], Ld, "desert", a[1], a[2], a[3], a[4])
P("G", "Mu Us Desert", Ld, "desert", "마오우쑤사막", "Mu Us Desert", "AS", 2, "모오소사막", "毛烏素沙漠")
PT(Ld, "desert", "모하비사막", "Mojave Desert", "NA", 2, 35.0, -115.5)

for a in [
 ("시와 오아시스","Siwa Oasis","AF",1,29.20,25.52,None,None),
 ("우아카치나","Huacachina","SA",2,-14.087,-75.763,None,None),
 ("투루판","Turpan","AS",1,42.95,89.18,"토로번","吐魯番"),
 ("둔황","Dunhuang","AS",1,40.14,94.66,"돈황","敦煌"),
 ("알아흐사","Al-Ahsa Oasis","AS",2,25.38,49.59,None,None),
 ("가다메스","Ghadames","AF",2,30.13,9.50,None,None),
]: PT(Ld, "oasis", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("듄 45","Dune 45 (Sossusvlei)","AF",1,-24.74,15.29,None,None),
 ("필라사구","Dune of Pilat","EU",1,44.589,-1.214,None,None),
 ("그레이트샌드듄스","Great Sand Dunes","NA",2,37.73,-105.51,None,None),
 ("신두리해안사구","Sinduri Coastal Dunes","AS",1,36.85,126.20,None,"新斗里"),
 ("돗토리사구","Tottori Sand Dunes","AS",2,35.54,134.23,"조취사구","鳥取砂丘"),
 ("밍사산","Mingsha Shan","AS",2,40.09,94.67,"명사산","鳴沙山"),
 ("화이트샌즈","White Sands","NA",2,32.78,-106.17,None,None),
]: PT(Ld, "dune", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("GANGES PLAIN","갠지스평원","Indo-Gangetic Plain","AS",2,None),
 ("NORTHERN EUROPEAN PLAIN","북유럽평원","North European Plain","EU",1,None),
 ("WESTERN SIBERIAN PLAIN","서시베리아평원","West Siberian Plain","AS",2,None),
 ("TURAN LOWLAND","투란저지","Turan Lowland","AS",2,None),
 ("Alföld","알푈드","Great Hungarian Plain","EU",2,"헝가리대평원"),
 ("NULLARBOR PLAIN","널라버평원","Nullarbor Plain","OC",2,None),
 ("GRAN CHACO","그란차코","Gran Chaco","SA",2,None),
]: P("G", a[0], Ld, "plain", a[1], a[2], a[3], a[4], alt=a[5])
PT(Ld, "plain", "호남평야", "Honam Plain", "AS", 1, 35.80, 126.90, hz="湖南平野", alt="김제·만경평야")
PT(Ld, "plain", "간토평야", "Kantō Plain", "AS", 2, 36.00, 139.60, "관동평야", "關東平野")

for a in [
 ("KAZAKH STEPPE","카자흐스텝","Kazakh Steppe","AS",1),("PONTIC STEPPE","폰토스스텝","Pontic Steppe","EU",2),
 ("LLANOS","야노스","Llanos","SA",2),("Serengeti Plains","세렝게티평원","Serengeti","AF",1),
 ("Masai Steppe","마사이스텝","Maasai Steppe","AF",2),("Llano Estacado","야노에스타카도","Llano Estacado","NA",2),
]: P("G", a[0], Ld, "prairie", a[1], a[2], a[3], a[4])

for a in [
 ("COLORADO PLATEAU","콜로라도고원","Colorado Plateau","NA",1,None,None),
 ("ALTIPLANO","알티플라노","Altiplano","SA",2,None,None),
 ("BRAZILIAN HIGHLANDS","브라질고원","Brazilian Highlands","SA",1,None,None),
 ("CENTRAL SIBERIAN PLATEAU","중앙시베리아고원","Central Siberian Plateau","AS",2,None,None),
 ("YUNGUI PLATEAU","윈구이고원","Yunnan–Guizhou Plateau","AS",2,"운귀고원","雲貴高原"),
 ("Massif Central","마시프상트랄","Massif Central","EU",2,None,None),
 ("Great Karroo","그레이트카루","Great Karoo","AF",2,None,None),
 ("Ozark Plateau","오자크고원","Ozark Plateau","NA",2,None,None),
]: P("G", a[0], Ld, "plateau", a[1], a[2], a[3], a[4], a[5], a[6])
PT(Ld, "plateau", "개마고원", "Kaema Plateau", "AS", 1, 40.70, 127.40, hz="蓋馬高原")

for a in [
 ("테이블산","Table Mountain","AF",1,-33.96,18.40,None),
 ("로라이마산","Mount Roraima","SA",1,5.14,-60.76,"테푸이(탁자 모양 산)"),
 ("아우얀테푸이","Auyán-tepui","SA",2,5.90,-62.50,None),
 ("그랜드메사","Grand Mesa","NA",2,39.05,-108.00,None),
 ("메사베르데","Mesa Verde","NA",2,37.23,-108.46,None),
]: PT(Ld, "mesa", a[0], a[1], a[2], a[3], a[4], a[5], alt=a[6])
for a in [
 ("미튼뷰트","The Mittens (Monument Valley)","NA",1,36.985,-110.10,"모뉴먼트밸리"),
 ("데빌스타워","Devils Tower","NA",2,44.59,-104.715,None),
 ("크레스티드뷰트산","Crested Butte","NA",2,38.88,-106.94,None),
]: PT(Ld, "butte", a[0], a[1], a[2], a[3], a[4], a[5], alt=a[6])

for a in [
 ("GREAT BASIN","그레이트베이슨","Great Basin","NA",2,None,None),
 ("CONGO BASIN","콩고분지","Congo Basin","AF",1,None,None),
 ("MURRAY-DARLING BASIN","머리달링분지","Murray–Darling Basin","OC",2,None,None),
 ("Junggar Basin","중가르분지","Junggar Basin","AS",2,"준갈이분지","準噶爾盆地"),
 ("Qaidam Basin","차이다무분지","Qaidam Basin","AS",2,"시달목분지","柴達木盆地"),
]: P("G", a[0], Ld, "basin", a[1], a[2], a[3], a[4], a[5], a[6])

P("G", "GREAT RIFT VALLEY", Ld, "valley", "그레이트리프트밸리", "Great Rift Valley", "AF", 1, alt="동아프리카 지구대")
P("G", "Fergana Valley", Ld, "valley", "페르가나계곡", "Fergana Valley", "AS", 2, alt="페르가나분지")
P("G", "Central Valley", Ld, "valley", "센트럴밸리", "Central Valley", "NA", 2)
P("G", "Vale of Kashmir", Ld, "valley", "카슈미르계곡", "Kashmir Valley", "AS", 2)
for a in [
 ("데스밸리","Death Valley","NA",1,36.50,-117.00,None,None),
 ("요세미티계곡","Yosemite Valley","NA",1,37.73,-119.60,None,None),
 ("왕가의 계곡","Valley of the Kings","AF",1,25.74,32.60,None,None),
 ("나파밸리","Napa Valley","NA",2,38.40,-122.35,None,None),
 ("훈자계곡","Hunza Valley","AS",2,36.32,74.65,None,None),
 ("주자이거우","Jiuzhaigou","AS",2,33.25,103.92,"구채구","九寨溝"),
]: PT(Ld, "valley", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7])

P("G", "Grand Canyon", Ld, "canyon", "그랜드캐니언", "Grand Canyon", "NA", 1)
P("G", "Yangtze Gorges", Ld, "canyon", "싼샤", "Three Gorges", "AS", 1, "삼협", "三峽")
P("G", "Tsangpo Gorge", Ld, "canyon", "야룽짱포대협곡", "Yarlung Tsangpo Grand Canyon", "AS", 2)
for a in [
 ("콜카캐니언","Colca Canyon","SA",2,-15.61,-71.90,None,None),
 ("피시리버캐니언","Fish River Canyon","AF",2,-27.60,17.60,None,None),
 ("코퍼캐니언","Copper Canyon","NA",2,27.50,-107.60,None,None),
 ("후탸오샤","Tiger Leaping Gorge","AS",2,27.18,100.10,"호도협","虎跳峽"),
 ("구로베협곡","Kurobe Gorge","AS",2,36.80,137.65,"흑부협곡","黑部峽谷"),
 ("브라이스캐니언","Bryce Canyon","NA",2,37.60,-112.17,None,None),
 ("타이루거협곡","Taroko Gorge","AS",2,24.16,121.62,"태로각협곡","太魯閣峽谷"),
]: PT(Ld, "canyon", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("몽마르트르언덕","Montmartre","EU",1,48.886,2.343),("팔라티노언덕","Palatine Hill","EU",1,41.889,12.487),
 ("초콜릿힐스","Chocolate Hills","AS",1,9.83,124.17),("블랙힐스","Black Hills","NA",2,44.00,-103.75),
 ("체비엇힐스","Cheviot Hills","EU",2,55.40,-2.20),("코츠월드","Cotswolds","EU",2,51.80,-1.80),
]: PT(Ld, "hill", *a)

for a in [
 ("도버 백악절벽","White Cliffs of Dover","EU",1,51.13,1.36,None,None),
 ("모허절벽","Cliffs of Moher","EU",1,52.97,-9.43,None,None),
 ("프레이케스톨렌","Preikestolen","EU",2,58.986,6.19,None,None),
 ("엘캐피탄","El Capitan","NA",2,37.734,-119.638,None,None),
 ("나팔리해안 절벽","Nā Pali Coast cliffs","OC",2,22.17,-159.65,None,None),
 ("대포 주상절리","Daepo Columnar Joints","AS",1,33.238,126.425,None,"柱狀節理"),
 ("도진보","Tōjinbō","AS",2,36.238,136.125,"동심방","東尋坊"),
]: PT(Ld, "cliff", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("손둥동굴","Hang Sơn Đoòng","AS",1,17.457,106.287,None,None),
 ("매머드동굴","Mammoth Cave","NA",1,37.187,-86.10,None,None),
 ("칼즈배드동굴","Carlsbad Caverns","NA",2,32.175,-104.444,None,None),
 ("만장굴","Manjanggul Cave","AS",1,33.528,126.771,None,"萬丈窟"),
 ("고수동굴","Gosu Cave","AS",2,36.99,128.38,None,"古藪洞窟"),
 ("와이토모동굴","Waitomo Caves","OC",2,-38.26,175.10,None,None),
 ("포스토이나동굴","Postojna Cave","EU",2,45.78,14.20,None,None),
 ("아키요시도","Akiyoshi-dō","AS",2,34.23,131.30,"추방동","秋芳洞"),
 ("루디옌","Reed Flute Cave","AS",2,25.30,110.26,"노적암","蘆笛巖"),
 ("푸에르토프린세사 지하강","Puerto Princesa Underground River","AS",2,10.19,118.93,None,None),
]: PT(Ld, "cave", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("올드페이스풀","Old Faithful","NA",1,44.4605,-110.8281),("스트로퀴르","Strokkur","EU",1,64.3127,-20.3006),
 ("엘타티오","El Tatio","SA",2,-22.33,-68.01),("포후투간헐천","Pōhutu Geyser","OC",2,-38.163,176.252),
 ("간헐천 계곡","Valley of Geysers (Kamchatka)","AS",2,54.43,160.14),("스팀보트간헐천","Steamboat Geyser","NA",2,44.725,-110.702),
]: PT(Ld, "geyser", *a)

for a in [
 ("알레치빙하","Aletsch Glacier","EU",1,46.45,8.05),("페리토모레노빙하","Perito Moreno Glacier","SA",1,-50.49,-73.13),
 ("바트나이외쿨","Vatnajökull","EU",1,64.40,-16.80),("허버드빙하","Hubbard Glacier","NA",2,60.02,-139.50),
 ("시아첸빙하","Siachen Glacier","AS",2,35.40,77.10),("램버트빙하","Lambert Glacier","AN",2,-73.00,68.00),
 ("프란츠요제프빙하","Franz Josef Glacier","OC",2,-43.47,170.18),("메르드글라스","Mer de Glace","EU",2,45.91,6.93),
 ("컬럼비아빙원","Columbia Icefield","NA",2,52.20,-117.30),
]: PT(Ld, "glacier", *a)

P("G", "BARREN GROUNDS", Ld, "tundra", "배런그라운즈", "Barren Grounds", "NA", 2)
P("G", "Bol’shezemel’skaya Tundra", Ld, "tundra", "볼셰제멜스카야툰드라", "Bolshezemelskaya Tundra", "EU", 2)
P("G", "NORTH SLOPE", Ld, "tundra", "노스슬로프", "North Slope", "NA", 2, alt="알래스카 북부 툰드라")
P("G", "NORTH SIBERIAN LOWLAND", Ld, "tundra", "북시베리아저지", "North Siberian Lowland", "AS", 2)
P("G", "Finnmarks-vidda", Ld, "tundra", "핀마르크고원", "Finnmarksvidda", "EU", 2)

for a in [
 ("슈바르츠발트","Black Forest","EU",1,48.30,8.15,None,None,"흑림"),
 ("셔우드숲","Sherwood Forest","EU",2,53.20,-1.07,None,None,None),
 ("비아워비에자숲","Białowieża Forest","EU",2,52.73,23.85,None,None,None),
 ("아오키가하라","Aokigahara","AS",2,35.47,138.62,"청목원","靑木原",None),
 ("레드우드 국립공원","Redwood National Park","NA",2,41.30,-124.00,None,None,None),
 ("퐁텐블로숲","Forest of Fontainebleau","EU",2,48.40,2.65,None,None,None),
 ("광릉숲","Gwangneung Forest","AS",1,37.75,127.15,None,"光陵",None),
]: PT(Ld, "forest", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8])

for a in [
 ("아마존 열대우림","Amazon Rainforest","SA",1,-3.50,-62.00),("콩고 열대우림","Congo Rainforest","AF",1,0.50,21.00),
 ("보르네오 열대우림","Borneo Rainforest","AS",2,1.00,114.50),("데인트리 열대우림","Daintree Rainforest","OC",2,-16.17,145.42),
 ("대서양림","Atlantic Forest (Mata Atlântica)","SA",2,-24.00,-47.50),("몬테베르데 운무림","Monteverde Cloud Forest","NA",2,10.30,-84.80),
 ("신하라자 숲","Sinharaja Forest","AS",2,6.42,80.48),
]: PT(Ld, "rainforest", *a)

P("G", "SELVAS", Ld, "jungle", "셀바스", "Selvas", "SA", 1, alt="아마존 저지대 밀림")
P("G", "YUNGAS", Ld, "jungle", "융가스", "Yungas", "SA", 2)
for a in [
 ("다리엔갭","Darién Gap","NA",1,8.00,-77.50),("타만네가라","Taman Negara","AS",2,4.60,102.40),
 ("마누 국립공원","Manú National Park","SA",2,-11.90,-71.70),
]: PT(Ld, "jungle", *a)

for a in [
 ("Skeleton Coast","스켈레톤코스트","Skeleton Coast","AF",1),("Gold Coast","황금해안","Gold Coast (Ghana)","AF",2),
 ("Ivory Coast","상아해안","Ivory Coast","AF",2),("Malabar Coast","말라바르해안","Malabar Coast","AS",2),
 ("Coromandel Coast","코로만델해안","Coromandel Coast","AS",2),("Dalmatia","달마티아","Dalmatia","EU",2),
 ("Riviera","리비에라","Riviera","EU",1),("Costa de los Mosquitos","모스키토해안","Mosquito Coast","NA",2),
 ("Wild Coast","와일드코스트","Wild Coast","AF",2),
]: P("G", a[0], Ld, "coast", a[1], a[2], a[3], a[4])
PT(Ld, "coast", "아말피해안", "Amalfi Coast", "EU", 1, 40.63, 14.60)
PT(Ld, "coast", "쥐라기해안", "Jurassic Coast", "EU", 2, 50.65, -2.60)

for a in [
 ("코파카바나해변","Copacabana","SA",1,-22.97,-43.18,None,None),
 ("와이키키해변","Waikiki","OC",1,21.276,-157.827,None,None),
 ("해운대해수욕장","Haeundae Beach","AS",1,35.159,129.160,None,"海雲臺"),
 ("본다이비치","Bondi Beach","OC",1,-33.891,151.277,None,None),
 ("화이트헤이븐비치","Whitehaven Beach","OC",2,-20.28,149.04,None,None),
 ("나바지오해변","Navagio Beach","EU",2,37.86,20.62,None,None),
 ("경포해변","Gyeongpo Beach","AS",2,37.806,128.91,None,"鏡浦"),
 ("시라하마해변","Shirahama Beach","AS",2,33.68,135.34,"백빈","白濱"),
 ("야룽만","Yalong Bay","AS",2,18.23,109.64,"아룡만","亞龍灣"),
 ("보라카이 화이트비치","White Beach, Boracay","AS",2,11.96,121.92,None,None),
]: PT(Ld, "beach", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7])
P("G", "Eighty Mile Beach", Ld, "beach", "에이티마일비치", "Eighty Mile Beach", "OC", 2)

for a in [
 ("희망봉","Cape of Good Hope","AF",1,-34.357,18.474,None,None),
 ("혼곶","Cape Horn","SA",1,-55.98,-67.27,None,None),
 ("호미곶","Homigot","AS",1,36.077,129.567,None,"虎尾串"),
 ("노르카프","Nordkapp","EU",2,71.17,25.78,None,None),
 ("호카곶","Cabo da Roca","EU",2,38.78,-9.50,None,None),
 ("아굴라스곶","Cape Agulhas","AF",2,-34.83,20.00,None,None),
 ("요크곶","Cape York","OC",2,-10.69,142.53,None,None),
 ("소야곶","Cape Sōya","AS",2,45.52,141.94,"종곡갑","宗谷岬"),
 ("커내버럴곶","Cape Canaveral","NA",2,28.46,-80.53,None,None),
]: PT(Ld, "cape", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("CAPE YORK PEN.","케이프요크반도","Cape York Peninsula","OC",2),("KOLA PENINSULA","콜라반도","Kola Peninsula","EU",2),
 ("YAMAL PENINSULA","야말반도","Yamal Peninsula","AS",2),("TAYMYR PENINSULA","타이미르반도","Taymyr Peninsula","AS",2),
 ("ALASKA PENINSULA","알래스카반도","Alaska Peninsula","NA",2),
]: P("G", a[0], Ld, "peninsula", a[1], a[2], a[3], a[4])

for a in [
 ("RYÜKYÜ ISLANDS","류큐제도","Ryukyu Islands","AS",1,"유구제도","琉球諸島",None),
 ("Spratly Islands","난사군도","Spratly Islands","AS",2,"남사군도","南沙群島","스프래틀리제도"),
 ("MALAY ARCHIPELAGO","말레이제도","Malay Archipelago","AS",1,None,None,None),
 ("HAWAIIAN ISLANDS","하와이제도","Hawaiian Islands","OC",1,None,None,None),
 ("ALEUTIAN ISLANDS","알류샨열도","Aleutian Islands","NA",2,None,None,None),
 ("KURIL ISLANDS","쿠릴열도","Kuril Islands","AS",2,None,None,"지시마열도(천도 千島)"),
 ("SVALBARD","스발바르제도","Svalbard","EU",2,None,None,None),
 ("ISLAS CANARIAS","카나리아제도","Canary Islands","AF",1,None,None,None),
 ("AÇORES","아소르스제도","Azores","EU",2,None,None,None),
 ("ARCHIPIÉLAGO DE COLÓN","갈라파고스제도","Galápagos Islands","SA",1,None,None,None),
 ("Maldive Islands","몰디브제도","Maldives","AS",2,None,None,None),
 ("Balearic Islands","발레아레스제도","Balearic Islands","EU",2,None,None,None),
 ("Cyclades","키클라데스제도","Cyclades","EU",2,None,None,None),
 ("ANDAMAN ISLANDS","안다만제도","Andaman Islands","AS",2,None,None,None),
 ("MOLUCCAS","몰루카제도","Maluku Islands","AS",2,None,None,"말루쿠제도"),
 ("Føroyar","페로제도","Faroe Islands","EU",2,None,None,None),
 ("Orkney Is.","오크니제도","Orkney","EU",2,None,None,None),
 ("IZU-SHOTÖ","이즈제도","Izu Islands","AS",2,"이두제도","伊豆諸島",None),
]: P("G", a[0], Ld, "archipelago", a[1], a[2], a[3], a[4], a[5], a[6], a[7])

for a in [
 ("비키니환초","Bikini Atoll","OC",1,11.60,165.38),("미드웨이환초","Midway Atoll","OC",1,28.21,-177.37),
 ("알다브라환초","Aldabra","AF",2,-9.42,46.36),("푸나푸티환초","Funafuti","OC",2,-8.52,179.20),
 ("에니웨톡환초","Enewetak Atoll","OC",2,11.50,162.30),("키리티마티","Kiritimati","OC",2,1.87,-157.36),
 ("무루로아환초","Moruroa","OC",2,-21.83,-138.88),("디에고가르시아","Diego Garcia","AS",2,-7.32,72.42),
 ("팔미라환초","Palmyra Atoll","OC",2,5.88,-162.08),
]: PT(Ld, "atoll", *a)

# ---- 산·화산 추가 ----
for a in [
 ("크라카타우","Krakatoa","AS",1,-6.10,105.42,None,None,None),
 ("세인트헬렌스산","Mount St. Helens","NA",1,46.19,-122.19,None,None,2549),
 ("킬라우에아","Kīlauea","OC",1,19.41,-155.28,None,None,1247),
 ("에이야퍄들라이외퀴들","Eyjafjallajökull","EU",2,63.63,-19.62,None,None,1651),
 ("사쿠라지마","Sakurajima","AS",2,31.58,130.66,"앵도","櫻島",1117),
 ("스트롬볼리","Stromboli","EU",2,38.79,15.21,None,None,924),
 ("탐보라산","Mount Tambora","AS",2,-8.25,117.99,None,None,2850),
 ("니라공고산","Mount Nyiragongo","AF",2,-1.52,29.25,None,None,3470),
 ("포포카테페틀산","Popocatépetl","NA",2,19.02,-98.62,None,None,None),
 ("므라피산","Mount Merapi","AS",2,-7.54,110.44,None,None,None),
]: PT("peak", "volcano", a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], None, a[8])

# ---- 원본 데이터에 없는 곳: 직접 그린 근사 영역 (바다 영역이라 육지 아래에 그려 해안선은 육지가 덮음) ----
def AP(k, s, ko, en, ct, t, lonlats, kr=None, hz=None, alt=None):
    ring = [[lo, la] for lo, la in lonlats] + [list(lonlats[0])]
    add(k, s, ko, en, ct, t, {"type": "MultiPolygon", "coordinates": simp_poly([[ring]], 0.0001)}, kr, hz, alt)
    items[-1]["u"] = 1
AP(W, "strait", "호르무즈해협", "Strait of Hormuz", "AS", 1,
   [(55.85,26.55),(56.20,27.20),(56.75,27.10),(57.05,26.75),(56.95,26.15),(56.55,25.95),(56.30,26.25)])
AP(W, "strait", "베링해협", "Bering Strait", "AS NA", 1,
   [(-170.4,66.45),(-169.6,66.30),(-168.8,66.28),(-167.9,66.40),(-167.2,66.10),(-167.3,65.50),
    (-168.1,65.42),(-168.9,65.52),(-169.7,65.50),(-170.5,65.60),(-171.0,66.00)])
AP(W, "bay", "도쿄만", "Tokyo Bay", "AS", 1,
   [(139.62,35.72),(140.12,35.72),(140.05,35.30),(139.85,34.98),(139.62,35.12),(139.60,35.45)], "동경만", "東京灣")
PT(Ld, "butte", "코트하우스록", "Courthouse Rock", "NA", 2, 41.65, -103.12)

# 직접 그린(근사) 형상 표시
for it in items:
    if it["ko"] in ("호르무즈해협", "베링해협", "도쿄만", "시나노강", "태백산맥"): it["ap"] = 1
