"""조선 가문기(joseon/js/mapdata.js) 지도 자료를 만든다 — 한반도 전체 군현(게임용 근사).
자료: 남한 — 통계청 2013 시군구 경계(southkorea/southkorea-maps, kostat/2013/json/skorea_municipalities_geo_simple.json)
      북한 — geoBoundaries PRK ADM1·ADM2(gbOpen, CC BY 4.0; wmgeolab/geoBoundaries) 군 179곳, 한글 이름은 tools/joseon_nk_names.tsv.
오늘날 시군 경계를 조선 군현으로 근사한다(광역시의 구는 하나로, 일반구는 시로 합침). 도(8도)·권역(좌·우도 등)은 위치로 나눈 근사.
    pip install shapely   (2.1 이상: coverage_simplify)
    curl -O https://raw.githubusercontent.com/southkorea/southkorea-maps/master/kostat/2013/json/skorea_municipalities_geo_simple.json
    curl -LO https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/PRK/ADM1/geoBoundaries-PRK-ADM1_simplified.geojson
    curl -LO https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/PRK/ADM2/geoBoundaries-PRK-ADM2_simplified.geojson
    python3 tools/joseon_map.py skorea_municipalities_geo_simple.json geoBoundaries-PRK-ADM1_simplified.geojson geoBoundaries-PRK-ADM2_simplified.geojson
"""
import json, math, os, sys
import shapely
from shapely.geometry import shape, Polygon, MultiPolygon, mapping
from shapely.ops import unary_union, polylabel
def transform(f, g): return shapely.transform(g, lambda c: __import__('numpy').array([f(x, y) for x, y in c]))

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'joseon', 'js', 'mapdata.js')
K = 100.0  # 위도 1도 = 100
LAT0 = 38.0
def proj(lon, lat):
    return ((lon - 124.0) * K * math.cos(math.radians(LAT0)), (43.2 - lat) * K)

# 광역시 → 조선 이름
METRO = {'11': '한성', '21': '동래', '22': '대구', '23': '인천', '24': '광주', '25': '회덕', '26': '울산', '29': '연기'}
SK_DO = {'11': 'gg', '23': 'gg', '31': 'gg', '32': 'gw', '25': 'cc', '29': 'cc', '33': 'cc', '34': 'cc',
         '24': 'jl', '35': 'jl', '36': 'jl', '39': 'jl', '21': 'gs', '22': 'gs', '26': 'gs', '37': 'gs', '38': 'gs'}
NK_DO = {'Jagang': 'pa', 'North Pyongan': 'pa', 'South Pyongan': 'pa', 'Pyongyang': 'pa', 'Nampo': 'pa',
         'North Hwanghae': 'hh', 'South Hwanghae': 'hh', 'Kangwon': 'gw',
         'North Hamgyong': 'hg', 'South Hamgyong': 'hg', 'Ryanggang': 'hg'}
NK_TO_HG = {'Anbyon', 'Wonsan City', 'Munchon City', 'Chonnae'}  # 오늘날 북한 강원도지만 조선 때 함경도
NK_TO_GG = {'Kaesong City', 'Jangphung'}  # 개성 유수부·장단은 조선 때 경기도
DO = {'gg': '경기도', 'cc': '충청도', 'jl': '전라도', 'gs': '경상도', 'gw': '강원도', 'hh': '황해도', 'pa': '평안도', 'hg': '함경도'}
UNIT = {'gg_l': ('경기 좌도', 'gg'), 'gg_r': ('경기 우도', 'gg'), 'cc_l': ('충청 좌도', 'cc'), 'cc_r': ('충청 우도', 'cc'),
        'jl_l': ('전라 좌도', 'jl'), 'jl_r': ('전라 우도', 'jl'), 'jl_j': ('제주', 'jl'), 'gs_l': ('경상 좌도', 'gs'), 'gs_r': ('경상 우도', 'gs'),
        'gw_e': ('영동', 'gw'), 'gw_w': ('영서', 'gw'), 'hh_n': ('해서 북부', 'hh'), 'hh_s': ('해서 남부', 'hh'),
        'pa_n': ('청북(평안 북부)', 'pa'), 'pa_s': ('청남(평안 남부)', 'pa'), 'hg_n': ('관북(함경 북부)', 'hg'), 'hg_s': ('관남(함경 남부)', 'hg')}

def unit_of(do, lon, lat, prov=None, code=None):
    if do == 'gg': return 'gg_l' if lon >= 127.05 else 'gg_r'
    if do == 'cc': return 'cc_l' if lon >= 127.35 else 'cc_r'
    if do == 'jl':
        if lat < 34.0: return 'jl_j'
        return 'jl_l' if lon >= 127.15 else 'jl_r'
    if do == 'gs': return 'gs_l' if lon >= 128.55 else 'gs_r'
    if do == 'gw': return 'gw_e' if lon >= 128.45 or (prov == 'Kangwon' and lon >= 127.95) else 'gw_w'
    if do == 'hh': return 'hh_n' if prov == 'North Hwanghae' else 'hh_s'
    if do == 'pa': return 'pa_n' if prov in ('North Pyongan', 'Jagang') else 'pa_s'
    if do == 'hg': return 'hg_n' if lat >= 40.6 else 'hg_s'

def polys(g):
    return list(g.geoms) if isinstance(g, MultiPolygon) else [g]

def main(kr, p1, p2):
    nkname = {}
    for ln in open(os.path.join(root, 'tools', 'joseon_nk_names.tsv'), encoding='utf8'):
        a, b = ln.rstrip('\n').split('\t'); nkname[a] = b
    items = {}  # key -> dict(n, do, geoms[], prov)
    for f in json.load(open(kr, encoding='utf8'))['features']:
        c, n = f['properties']['code'], f['properties']['name']
        g = shape(f['geometry'])
        pre = c[:2]
        if pre in METRO and not n.endswith('군') and pre != '29':
            key, name = 'k' + pre, METRO[pre]
        elif pre == '29':
            key, name = 'k29', '연기'
        elif '시' in n and n.endswith('구') and not n.endswith('시'):
            key, name = 'k' + c[:4], n.split('시')[0]
        else:
            key, name = 'k' + c, n[:-1] if len(n) > 2 and n[-1] in '시군' else n
        it = items.setdefault(key, {'n': name, 'do': SK_DO[pre], 'g': [], 'prov': None, 'sk': 1})
        it['g'].append(g)
    P1 = [(f['properties']['shapeName'], shape(f['geometry'])) for f in json.load(open(p1))['features']]
    for i, f in enumerate(json.load(open(p2))['features']):
        nm = f['properties']['shapeName']; g = shape(f['geometry'])
        c = g.representative_point()
        prov = next((n for n, G in P1 if G.contains(c)), None) or min(P1, key=lambda x: x[1].distance(c))[0]
        kn = nkname.get('Unsan2' if (nm == 'Unsan' and prov == 'South Pyongan') else nm)
        if not kn: sys.exit('이름 없음: ' + nm)
        do = 'hg' if nm in NK_TO_HG else 'gg' if nm in NK_TO_GG else NK_DO[prov]
        items['n%03d' % i] = {'n': kn, 'do': do, 'g': [g], 'prov': prov, 'sk': 0}
    keys = sorted(items)
    from collections import Counter
    cnt = Counter(items[k]['n'] for k in keys)
    for k in keys:
        if cnt[items[k]['n']] > 1 and '(' not in items[k]['n']: items[k]['n'] += '(' + DO[items[k]['do']][:2] + ')'
    geoms = []
    for k in keys:
        g = unary_union(items[k]['g']).buffer(0)
        g = transform(lambda x, y, z=None: proj(x, y), g)
        geoms.append(g)
    # 남·북 따로 경계 공유 단순화
    sk_idx = [i for i, k in enumerate(keys) if items[k]['sk']]
    nk_idx = [i for i, k in enumerate(keys) if not items[k]['sk']]
    for idx in (sk_idx, nk_idx):
        simp = shapely.coverage_simplify([geoms[i] for i in idx], 0.35)
        for j, i in enumerate(idx): geoms[i] = simp[j]
    # 작은 섬 조각 버리기(면적 0.15 미만, 단 그 군현의 가장 큰 조각은 남김)
    for i, g in enumerate(geoms):
        ps = sorted(polys(g), key=lambda p: -p.area)
        keep = [ps[0]] + [p for p in ps[1:] if p.area >= 0.15]
        geoms[i] = MultiPolygon(keep) if len(keep) > 1 else keep[0]
    arcs, dongs = [], []
    def add_ring(coords):
        q = [(round(x * 10), round(y * 10)) for x, y in coords]
        out = [q[0][0], q[0][1]]
        px, py = q[0]
        for x, y in q[1:]:
            if (x, y) == (px, py): continue
            out += [x - px, y - py]; px, py = x, y
        arcs.append(out); return len(arcs) - 1
    units_g, zones_g = {}, {}
    uids = list(UNIT.keys())
    for i, k in enumerate(keys):
        it, g = items[k], geoms[i]
        lp = polylabel(max(polys(g), key=lambda p: p.area), 0.5)
        lon = lp.x / (K * math.cos(math.radians(LAT0))) + 124.0; lat = 43.2 - lp.y / K
        u = unit_of(it['do'], lon, lat, it['prov'])
        pl = [[[add_ring(p.exterior.coords)] + [add_ring(r.coords) for r in p.interiors] for p in polys(g)]]
        # 면적 km²: 투영 면적 → 실제(위도 1도 ≈ 111km)
        area = g.area * (111.0 / K) ** 2
        dongs.append([i, it['n'], uids.index(u), pl[0], round(lp.x, 1), round(lp.y, 1), round(area), 1 if it['sk'] else 0])
        units_g.setdefault(u, []).append(g); zones_g.setdefault(it['do'], []).append(g)
    def box(g): b = g.bounds; return [round(b[0], 1), round(b[1], 1), round(b[2], 1), round(b[3], 1)]
    def lines_of(groups):
        out = []
        for gs in groups.values():
            un = unary_union([x.buffer(0.15) for x in gs]).buffer(-0.15).simplify(0.3)
            for p in polys(un):
                if p.area < 2: continue
                out.append(add_ring(p.exterior.coords))
        return out
    units = {}
    for u, gs in units_g.items():
        un = unary_union(gs); lp = polylabel(max(polys(un), key=lambda p: p.area), 1)
        units[u] = {'n': UNIT[u][0], 'z': UNIT[u][1], 'lx': round(lp.x, 1), 'ly': round(lp.y, 1), 'a': round(un.area), 'b': box(un)}
    zones = {}
    for z, gs in zones_g.items():
        un = unary_union(gs); lp = polylabel(max(polys(un), key=lambda p: p.area), 1)
        zones[z] = {'n': DO[z], 'lx': round(lp.x, 1), 'ly': round(lp.y, 1), 'b': box(un)}
    ub = lines_of(units_g); zb = lines_of(zones_g)
    allb = unary_union(geoms).bounds
    M = {'w': math.ceil(allb[2] + 8), 'h': math.ceil(allb[3] + 8), 'arcs': arcs, 'ub': ub, 'zb': zb, 'uids': uids,
         'units': units, 'zones': zones, 'dongs': dongs}
    js = ('/* tools/joseon_map.py 가 만든 지도 자료. 한반도 군현(게임용 근사): 남한은 통계청 2013 시군구, 북한은 geoBoundaries PRK ADM2(CC BY 4.0).\n'
          '   dongs: [번호, 군현 이름, 권역 번호(uids), 경계 arc, 이름표 x, y, 면적 km², 남한 여부] · units: 권역 · zones: 8도 */\n'
          "'use strict';\nconst MAP = " + json.dumps(M, ensure_ascii=False, separators=(',', ':')) + ';\n')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, 'w', encoding='utf8').write(js)
    print(len(dongs), '군현', len(units), '권역', len(zones), '도', len(arcs), 'arcs', len(js), 'bytes', 'w,h', M['w'], M['h'])
    from collections import Counter
    print(Counter(DO[d] for d in (items[k]['do'] for k in keys)))

if __name__ == '__main__':
    main(*sys.argv[1:4])
