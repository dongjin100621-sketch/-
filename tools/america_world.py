"""자본의 대륙 세계 지도(america/js/worlddata.js)를 만든다(tools/hangang_world.py에서 중심 경도만 바꿈).
자료: world-atlas 2.0.2(countries-110m.json, Natural Earth 1:110m 국가 경계, 공개 자료 / 패키지 ISC 라이선스).
    npm pack world-atlas@2.0.2 && tar xzf world-atlas-2.0.2.tgz
    python3 tools/america_world.py package/countries-110m.json
대서양 중심(서경 10도)으로 돌려 밀러 원통 도법으로 그린다. 남극은 뺀다. shapely 필요."""
import json, math, sys
from shapely.geometry import Polygon, MultiPolygon, box
from shapely.ops import unary_union

CENTER = -10.0
W = 1000.0
LAT_N, LAT_S = 78.0, -56.0


def miller(lat):
    p = math.radians(lat)
    return 1.25 * math.log(math.tan(math.pi / 4 + 0.4 * p))


Y0, Y1 = miller(LAT_N), miller(LAT_S)
H = W * (Y0 - Y1) / (2 * math.pi)


def proj(lon, lat):
    lat = max(LAT_S, min(LAT_N, lat))
    return ((lon + 180) / 360 * W, (Y0 - miller(lat)) / (Y0 - Y1) * H)


def decode(topo):
    sx, sy = topo['transform']['scale']
    tx, ty = topo['transform']['translate']
    arcs = []
    for a in topo['arcs']:
        x = y = 0
        pts = []
        for dx, dy in a:
            x += dx; y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    return arcs


def ring(arcs, ix):
    pts = []
    for i in ix:
        a = arcs[i] if i >= 0 else arcs[~i][::-1]
        pts.extend(a if not pts else a[1:])
    return pts


def geom(arcs, g):
    polys = []
    if g['type'] == 'Polygon':
        groups = [g['arcs']]
    elif g['type'] == 'MultiPolygon':
        groups = g['arcs']
    else:
        return None
    for rings in groups:
        shell = ring(arcs, rings[0])
        holes = [ring(arcs, r) for r in rings[1:]]
        if len(shell) >= 4:
            p = Polygon(shell, holes)
            if not p.is_valid:
                p = p.buffer(0)
            polys.append(p)
    return unary_union(polys) if polys else None


def shift(g, dx):
    from shapely import affinity
    return affinity.translate(g, xoff=dx)


def recentre(g):
    s = shift(g, -CENTER)  # 경도 범위: [-180-c, 180-c]
    a = s.intersection(box(-180, -90, 180, 90))
    b = shift(s.intersection(box(-540, -90, -180, 90)), 360)
    return unary_union([x for x in (a, b) if not x.is_empty])


def path(g):
    out = []
    polys = [g] if isinstance(g, Polygon) else list(getattr(g, 'geoms', []))
    for p in polys:
        if not isinstance(p, Polygon) or p.area < 0.02:
            continue
        for r in [p.exterior] + list(p.interiors):
            pts = [proj(x, y) for x, y in r.coords]
            if len(pts) < 4:
                continue
            out.append('M' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts[:-1]) + 'Z')
    return ''.join(out)


def main(src):
    topo = json.load(open(src))
    arcs = decode(topo)
    out = []
    for g in topo['objects']['countries']['geometries']:
        if g.get('id') in ('010', None) and g['properties'].get('name') in ('Antarctica', 'Fr. S. Antarctic Lands'):
            continue
        G = geom(arcs, g)
        if G is None or G.is_empty:
            continue
        G = recentre(G).simplify(0.18, preserve_topology=True)
        d = path(G)
        if not d:
            continue
        c = G.representative_point()
        cx, cy = proj(c.x, c.y)
        out.append({'id': g.get('id') or g['properties']['name'], 'n': g['properties']['name'], 'd': d, 'c': [round(cx, 1), round(cy, 1)], 'a': round(G.area, 1)})
    js = ('/* 세계 지도: Natural Earth 1:110m(world-atlas 2.0.2), 대서양 중심(서경 10도) 밀러 도법 — tools/america_world.py가 만든다 */\n'
          f'const WORLD = {{w: {W:.0f}, h: {H:.1f}, c: ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '};\n')
    open('america/js/worlddata.js', 'w').write(js)
    print(len(out), 'countries', len(js), 'bytes', 'h', round(H, 1))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'package/countries-110m.json')
