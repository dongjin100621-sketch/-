"""한강의 기적 지도 자료(hangang/js/mapdata.js)를 만든다.
통계청 2013 시군구 경계(southkorea/southkorea-maps, kostat/2013/json/skorea_municipalities_topo.json)의
공유 경계선(arc)을 하나씩 단순화한 뒤(이웃 지역과 경계가 어긋나지 않음) 읍면동 3,481곳을 공장 터(구역)로 쓰고,
시군구 251곳(일반구 포함)·권역 40곳으로 묶어 경계를 함께 저장한다. 인구는 tools/hangang_pop.tsv(위키백과, 2025년 10월 주민등록 인구).
    pip install shapely
    curl -O https://raw.githubusercontent.com/southkorea/southkorea-maps/master/kostat/2013/json/skorea_municipalities_topo.json
    curl -O https://raw.githubusercontent.com/southkorea/southkorea-maps/master/kostat/2013/json/skorea_submunicipalities_topo.json
    python3 tools/hangang_map.py skorea_municipalities_topo.json skorea_submunicipalities_topo.json
"""
import json, math, os, sys
import shapely
from shapely.geometry import shape, Polygon, MultiPolygon
from shapely.ops import unary_union

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'hangang', 'js', 'mapdata.js')

# 게임 지역: id → (이름, 시군구 코드 앞자리 목록). 코드는 2013년 통계청 기준.
R = {
    'seoul': ('서울 도심', [f'11{n:03d}' for n in range(10, 150, 10)]),
    'yeongdeungpo': ('영등포·구로', ['11150', '11160', '11170', '11180', '11190', '11200', '11210']),
    'gangnam': ('강남', ['11220', '11230', '11240', '11250']),
    'incheon': ('인천', ['23']),
    'ansan': ('안산·부천·안양', ['31041', '31042', '31051', '31052', '31053', '31060', '31091', '31092', '31110', '31150', '31160', '31170']),
    'suwon': ('수원·화성·용인', ['31011', '31012', '31013', '31014', '31140', '31191', '31192', '31193', '31240']),
    'seongnam': ('성남·하남·광주', ['31021', '31022', '31023', '31180', '31250']),
    'pyeongtaek': ('평택·안성', ['31070', '31220']),
    'icheon': ('이천·여주·양평', ['31210', '31280', '31380']),
    'uijeongbu': ('경기 북부', ['31030', '31080', '31120', '31130', '31260', '31270', '31350', '31370']),
    'goyang': ('고양·파주·김포', ['31101', '31103', '31104', '31200', '31230']),
    'chuncheon': ('춘천·영서 북부', ['32010', '32310', '32360', '32370', '32380', '32390']),
    'wonju': ('원주·횡성·평창', ['32020', '32320', '32340']),
    'taebaek': ('태백 탄광 지대', ['32040', '32050', '32070', '32330', '32350']),
    'gangneung': ('강릉·속초', ['32030', '32060', '32400', '32410']),
    'cheongju': ('청주·진천·음성', ['33011', '33012', '33310', '33390', '33350', '33370']),
    'chungju': ('충주·제천·단양', ['33020', '33030', '33360', '33380']),
    'okcheon': ('보은·옥천·영동·금산', ['33320', '33330', '33340', '34310']),
    'daejeon': ('대전', ['250', '34070']),
    'sejong': ('연기(세종)', ['29010']),
    'cheonan': ('천안·아산', ['34011', '34012', '34040']),
    'dangjin': ('당진·서산·태안', ['34050', '34080', '34380']),
    'gongju': ('공주·논산·보령', ['34020', '34030', '34060', '34330', '34340', '34350', '34360', '34370']),
    'jeonju': ('전주·익산·김제', ['35011', '35012', '35030', '35060', '35310']),
    'gunsan': ('군산·부안·고창', ['35020', '35370', '35380']),
    'namwon': ('전북 동부', ['35040', '35050', '35320', '35330', '35340', '35350', '35360']),
    'gwangju': ('광주·나주', ['240', '36040', '36310', '36370', '36450']),
    'mokpo': ('목포·전남 서부', ['36010', '36380', '36390', '36400', '36410', '36420', '36430', '36440', '36460', '36470', '36480']),
    'yeosu': ('여수·광양·순천', ['36020', '36030', '36060', '36320', '36330', '36350', '36360']),
    'busan': ('부산', ['21']),
    'ulsan': ('울산', ['26']),
    'changwon': ('창원·마산·김해', ['38070', '38111', '38112', '38113', '38114', '38115', '38320']),
    'geoje': ('거제·통영·사천', ['38050', '38060', '38090', '38340', '38350']),
    'jinju': ('진주·경남 서부', ['38030', '38310', '38360', '38370', '38380', '38390', '38400']),
    'yangsan': ('양산·밀양·창녕', ['38080', '38100', '38330']),
    'daegu': ('대구·경산', ['22', '37100', '37360', '37370', '37380', '37390']),
    'gumi': ('구미·김천·상주', ['37030', '37050', '37080', '37090']),
    'pohang': ('포항·경주', ['37011', '37012', '37020', '37070', '37350', '37430']),
    'andong': ('안동·경북 북부', ['37040', '37060', '37310', '37320', '37330', '37340', '37400', '37410', '37420']),
    'jeju': ('제주', ['39']),
}

LON0, LAT0 = 124.55, 38.65
KX = math.cos(math.radians(36)) * 150
KY = 150
TOL = 0.45     # 단순화 허용 오차(화면 단위, 1단위 ≈ 0.74 km)
KEEP = 2.0     # 이보다 작은 섬은 뺀다(화면 단위²)
SIDO = {'11': '서울', '21': '부산', '22': '대구', '23': '인천', '24': '광주', '25': '대전', '26': '울산', '29': '세종',
        '31': '경기', '32': '강원', '33': '충북', '34': '충남', '35': '전북', '36': '전남', '37': '경북', '38': '경남', '39': '제주'}
METRO = {'11', '21', '22', '23', '24', '25', '26'}
SIDO_FULL = {'11': ['서울특별시'], '21': ['부산광역시'], '22': ['대구광역시'], '23': ['인천광역시'], '24': ['전남광주통합특별시', '광주광역시'],
             '25': ['대전광역시'], '26': ['울산광역시'], '31': ['경기도'], '32': ['강원특별자치도', '강원도'], '33': ['충청북도'], '34': ['충청남도'],
             '35': ['전북특별자치도', '전라북도'], '36': ['전남광주통합특별시', '전라남도'], '37': ['경상북도', '대구광역시'], '38': ['경상남도']}
# 표에 없거나 2013년 뒤 개편된 곳의 인구(명, 2025년 무렵 근사): 인천 중·동·서구는 2026년 개편 전 구역 기준
FIXED = {'23010': 160000, '23020': 60000, '23080': 650000, '29010': 390000, '39010': 492000, '39020': 181000}
# 2013년 이름 → 지금 이름
RENAME = {'23030': '미추홀구'}


def proj(lon, lat):
    return ((lon - LON0) * KX, (LAT0 - lat) * KY)


def unproj(x, y):
    return (x / KX + LON0, LAT0 - y / KY)


def load_pop():
    rows = {}
    for line in open(os.path.join(root, 'tools', 'hangang_pop.tsv'), encoding='utf8'):
        if line.startswith('#') or line.startswith('이름'):
            continue
        n, sido, kind, area, pop = line.rstrip('\n').split('\t')
        rows.setdefault(n, []).append((sido, float(area or 0), int(pop or 0)))
    return rows


def find_pop(rows, code, name):
    for full in SIDO_FULL.get(code[:2], []):
        for (sd, area, pop) in rows.get(name, []):
            if sd == full and pop:
                return pop
    return None


def load_topo(src):
    t = json.load(open(src, encoding='utf8'))
    sx, sy = t['transform']['scale']
    tx, ty = t['transform']['translate']
    raw, arcs = [], []
    for a in t['arcs']:
        x = y = 0
        pts = []
        for dx, dy in a:
            x += dx; y += dy
            pts.append(proj(x * sx + tx, y * sy + ty))
        raw.append(pts)
        if len(pts) > 2:
            pts = list(shapely.LineString(pts).simplify(TOL, preserve_topology=False).coords)
        arcs.append(pts)
    obj = list(t['objects'].values())[0]
    use = {}
    for g in obj['geometries']:
        polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
        for poly in polys:
            for r in poly:
                for i in r:
                    k = i if i >= 0 else ~i
                    use[k] = use.get(k, 0) + 1

    def arc(i):
        return arcs[i] if i >= 0 else arcs[~i][::-1]

    def ring(ix):
        out = []
        for i in ix:
            a = arc(i)
            out.extend(a if not out else a[1:])
        return out

    def sea_arc(k):  # 한 번만 쓰인 경계 = 나라 바깥 경계. 휴전선 구간은 뺀다.
        n = 0
        for (x, y) in raw[k]:
            lon, lat = unproj(x, y)
            if not (lat > 37.72 and 126.68 < lon < 128.38):
                n += 1
        return n

    feats = []
    for g in obj['geometries']:
        polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
        ps, sea = [], 0
        for poly in polys:
            for r in poly:
                for i in r:
                    k = i if i >= 0 else ~i
                    if use[k] == 1:
                        sea += sea_arc(k)
            rings = [ring(r) for r in poly]
            if len(rings[0]) < 4:
                continue
            ps.append(Polygon(rings[0], [r for r in rings[1:] if len(r) >= 4]).buffer(0))
        keep_rings, cand = [], []
        for poly in polys:
            rings = [ring(r) for r in poly]
            if len(rings[0]) < 4:
                continue
            cand.append((Polygon(rings[0]).area, [list(r) for r in poly]))
        if cand:
            big = max(cand, key=lambda c: c[0])
            keep_rings = [c[1] for c in cand if c[0] >= KEEP or c is big]  # 작은 섬은 빼되 가장 큰 땅은 남긴다
        feats.append((g['properties']['code'], g['properties']['name'], unary_union(ps), sea, keep_rings))
    return feats, arcs


def path_of(g, keep):
    parts = list(g.geoms) if isinstance(g, MultiPolygon) else [g]
    big = max(parts, key=lambda p: p.area)
    parts = [p for p in parts if p.area >= keep or p is big]
    d = []
    for p in parts:
        for r in [p.exterior] + list(p.interiors):
            cs = list(r.coords)[:-1]
            if len(cs) >= 3:
                d.append('M' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in cs) + 'Z')
    return ''.join(d), big, (MultiPolygon(parts) if len(parts) > 1 else parts[0])


def disp_name(code, name):
    sd = SIDO[code[:2]]
    if code[:2] in METRO:
        if sd == '인천' and name == '남구':
            name = '미추홀구'
        return f'{sd} {name}'
    for city in ('수원시', '성남시', '고양시', '용인시', '부천시', '안양시', '안산시', '청주시', '천안시', '전주시', '포항시', '창원시'):
        if name.startswith(city) and len(name) > len(city):
            return city[:-1] + ' ' + name[len(city):]
    if name == '고성군':
        return f'고성군({sd})'
    return name


def municipal_pop(feats):
    """시군구 인구(명): 자치구·시·군은 표 그대로, 일반구는 시 인구를 면적^0.3 비율로 나눈다(근사)"""
    pops = load_pop()
    pop, cities = {}, {}
    for code, name, geom, sea, rings in feats:
        sd = SIDO[code[:2]]
        city = None
        for c in ('수원시', '성남시', '고양시', '용인시', '부천시', '안양시', '안산시', '청주시', '천안시', '전주시', '포항시', '창원시'):
            if name.startswith(c):
                city = c
        if code == '33310':
            city = '청주시'
        if city:
            cities.setdefault(city, []).append((code, geom.area))
            continue
        if code in FIXED:
            pop[code] = FIXED[code]
            continue
        pv = find_pop(pops, code, RENAME.get(code, name))
        if pv is None:
            sys.exit(f'인구 없음: {code} {sd} {name}')
        pop[code] = pv
    for city, lst in cities.items():
        tot = find_pop(pops, lst[0][0], city)
        w = {c: a ** 0.3 for c, a in lst}
        if city == '청주시':
            w = {c: (0.18 if c == '33310' else 0.41) for c, a in lst}
        sw = sum(w.values())
        for c, a in lst:
            pop[c] = tot * w[c] / sw
    return pop


def label_of(g):
    parts = list(g.geoms) if isinstance(g, MultiPolygon) else [g]
    big = max(parts, key=lambda p: p.area)
    return big.centroid if big.contains(big.centroid) else big.representative_point()


def main(msrc, dsrc):
    mfeats, _ = load_topo(msrc)
    mname = {code: name for code, name, geom, sea, rings in mfeats}
    pop = municipal_pop(mfeats)
    zone_of = {}
    for code, name in mname.items():
        hit = [k for k, (_, pre) in R.items() if any(code.startswith(p) for p in pre)]
        if len(hit) != 1:
            sys.exit(f'{code} {name} → {hit}')
        zone_of[code] = hit[0]
    dfeats, arcs = load_topo(dsrc)
    dfeats = [f for f in dfeats if f[4]]  # 작은 섬만 있던 곳은 뺀다
    used = sorted({(i if i >= 0 else ~i) for f in dfeats for poly in f[4] for r in poly for i in r})
    remap = {k: n for n, k in enumerate(used)}
    enc = []
    for k in used:
        q = [(round(x * 10), round(y * 10)) for x, y in arcs[k]]
        flat = [q[0][0], q[0][1]]
        for a, b in zip(q, q[1:]):
            flat += [b[0] - a[0], b[1] - a[1]]
        enc.append(flat)
    uown, zown = {}, {}
    ugeo = {}
    dongs = []
    uids = sorted(mname)
    uidx = {c: i for i, c in enumerate(uids)}
    for code, name, geom, sea, rings in dfeats:
        mc = code[:5]
        if mc not in mname:
            sys.exit(f'시군구 없음: {code} {name}')
        ugeo.setdefault(mc, []).append(geom)
        rr = [[[(remap[i] if i >= 0 else ~remap[~i]) for i in r] for r in poly] for poly in rings]
        for poly in rings:
            for r in poly:
                for i in r:
                    k = remap[i if i >= 0 else ~i]
                    uown.setdefault(k, set()).add(mc)
                    zown.setdefault(k, set()).add(zone_of[mc])
        lp = label_of(geom)
        kind = name[-1] if name[-1] in '동읍면' else '동'
        dongs.append([code, name, uidx[mc], rr, round(lp.x, 1), round(lp.y, 1), round(geom.area * 0.74 * 0.74, 1), 1 if sea >= 2 else 0, kind])
    units = {}
    zone_geoms = {k: [] for k in R}
    allg = []
    for mc in uids:
        g = unary_union(ugeo[mc]).buffer(0)
        zone_geoms[zone_of[mc]].append(g)
        allg.append(g)
        lp = label_of(g)
        coast = any(d[7] for d in dongs if d[2] == uidx[mc])
        units['k' + mc] = {'n': disp_name(mc, mname[mc]), 'z': zone_of[mc], 'lx': round(lp.x, 1), 'ly': round(lp.y, 1),
                           'a': round(g.area * 0.74 * 0.74), 'b': [round(v, 1) for v in g.bounds], 'c': 1 if coast else 0,
                           'p': round(pop[mc] / 1e4, 1)}
    zones = {}
    for k in R:
        g = unary_union(zone_geoms[k]).buffer(0)
        lp = label_of(g)
        if k in LABEL:
            lp = shapely.Point(proj(*LABEL[k]))
        zones[k] = {'n': R[k][0], 'lx': round(lp.x, 1), 'ly': round(lp.y, 1), 'b': [round(v, 1) for v in g.bounds]}
    ub = [k for k, v in uown.items() if len(v) > 1]
    zb = [k for k, v in zown.items() if len(v) > 1]
    allb = unary_union(allg).bounds
    dok = proj(131.8655, 37.2421)
    js = ('/* tools/hangang_map.py 가 만든 지도 자료. 통계청 2013 읍면동 경계(southkorea-maps) 3,482곳 → 시군구 251곳 → 권역 40곳.\n'
          '   units.p: 시군구 2025년 10월 주민등록 인구(만 명, 위키백과 「대한민국의 기초자치단체 목록」; 일반구는 시 인구를 나눈 근사치)\n'
          '   dongs: [코드, 이름, 시군구 번호(uids), 경계 arc, 이름표 x, y, 면적 km², 해안, 동·읍·면] */\n'
          "'use strict';\nconst MAP = " + json.dumps({
              'w': math.ceil(max(allb[2], dok[0]) + 12), 'h': math.ceil(allb[3] + 6),
              'dokdo': [round(dok[0], 1), round(dok[1], 1)], 'arcs': enc, 'ub': ub, 'zb': zb, 'uids': ['k' + c for c in uids],
              'zones': zones, 'units': units, 'dongs': dongs}, ensure_ascii=False, separators=(',', ':')) + ';\n')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, 'w', encoding='utf8').write(js)
    print(len(dongs), 'dongs', len(units), 'units', len(zones), 'zones', len(enc), 'arcs', len(js), 'bytes ->', OUT, 'pop', round(sum(pop.values())))


# 권역 이름표 위치(경도, 위도)
LABEL = {'seoul': (126.99, 37.585), 'yeongdeungpo': (126.88, 37.50), 'gangnam': (127.07, 37.49),
         'incheon': (126.70, 37.45), 'mokpo': (126.55, 34.85), 'geoje': (128.25, 34.98),
         'ansan': (126.86, 37.37), 'seongnam': (127.20, 37.42), 'uijeongbu': (127.15, 37.85)}

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'skorea_municipalities_topo.json',
         sys.argv[2] if len(sys.argv) > 2 else 'skorea_submunicipalities_topo.json')
