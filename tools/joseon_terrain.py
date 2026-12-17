"""조선 가문기 지형 그림을 만든다: 고도 타일(Terrarium) → 지도 좌표계(joseon_map.py의 proj)에 맞춘
   지형 색 그림(relief.webp)·고도 그림(height.png)·자료(js/terraindata.js).

   python3 tools/joseon_terrain.py [고도 타일 캐시 폴더] [joseon|sengoku]
   (sengoku: 전국 가문기 일본 지도. 투영·범위·출력 폴더만 다르다)

   자료:
   - 고도: AWS Terrain Tiles(Terrarium, z9). SRTM·GMTED·ETOPO1 등을 합친 공개 자료(Mapzen/Tilezen, 출처 표시).
     https://registry.opendata.aws/terrain-tiles/
   - 강·호수: Natural Earth 10m rivers_lake_centerlines·lakes(퍼블릭 도메인). 캐시 폴더에 zip이 있으면 쓴다.
   - 육지 모양: joseon/js/mapdata.js의 군현 경계(한반도). 그 밖의 육지(만주·연해주·일본)는 고도 > 0으로 정한다.
   색·논밭 무늬·숲은 고도·경사·무작위 잡음으로 그린 게임용 그림이다(실제 토지 이용 자료가 아니다).
   pip install numpy pillow scipy pyshp shapely
"""
import io, json, math, os, re, sys, urllib.request, zipfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join('/tmp', 'joseon_dem')
os.makedirs(CACHE, exist_ok=True)
APP = sys.argv[2] if len(sys.argv) > 2 else 'joseon'
# 앱마다: 투영(경도 원점, 위도 원점, 축척 위도), 먼 바탕 범위, 자세한 그림 범위·너비, 고도 그림 너비, 강을 고를 경위도 범위
CFG = {
    'joseon': {'lon0': 124.0, 'latn': 43.2, 'lat0': 38.0, 'wide': (-480.0, -420.0, 1040.0, 1440.0), 'det': (-90.0, -70.0, 650.0, 1080.0), 'w': 4096, 'hw': 512, 'bb': (122, 32, 133, 44.5)},
    'sengoku': {'lon0': 128.3, 'latn': 41.8, 'lat0': 36.0, 'wide': (-560.0, -480.0, 1700.0, 1660.0), 'det': (-70.0, -60.0, 1200.0, 1230.0), 'w': 6144, 'hw': 640, 'bb': (126, 28, 147, 45)},
}[APP]
OUT_IMG = os.path.join(root, APP, 'img', 'terrain')
os.makedirs(OUT_IMG, exist_ok=True)
K, LAT0 = 100.0, CFG['lat0']
LON0, LATN = CFG['lon0'], CFG['latn']
KX = K * math.cos(math.radians(LAT0))
# 그릴 범위(지도 단위)
X0, Y0, X1, Y1 = CFG['det']
W = 2048
H = int(round(W * (Y1 - Y0) / (X1 - X0)))
HW = CFG['hw']  # 고도 그림 너비(입체 지도 메시)
HH = int(round(HW * (Y1 - Y0) / (X1 - X0)))
Z = 9
rng = np.random.default_rng(1394)


def lonlat(x, y): return LON0 + x / KX, LATN - y / K


def tile_xy(lon, lat, z):
    n = 2 ** z
    lat_r = np.radians(lat)
    return (lon + 180.0) / 360.0 * n, (1.0 - np.log(np.tan(lat_r) + 1 / np.cos(lat_r)) / math.pi) / 2.0 * n


def fetch(z, x, y):
    p = os.path.join(CACHE, f'{z}_{x}_{y}.png')
    if not os.path.exists(p):
        u = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
        with urllib.request.urlopen(u, timeout=60) as r: open(p, 'wb').write(r.read())
    a = np.asarray(Image.open(p).convert('RGB'), dtype=np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def dem_grid(w, h):
    xs = X0 + (np.arange(w) + 0.5) / w * (X1 - X0)
    ys = Y0 + (np.arange(h) + 0.5) / h * (Y1 - Y0)
    lon, lat = lonlat(xs[None, :], ys[:, None])
    lon = np.broadcast_to(lon, (h, w)); lat = np.broadcast_to(lat, (h, w))
    tx, ty = tile_xy(lon, lat, Z)
    tx0, tx1 = int(tx.min()), int(tx.max()); ty0, ty1 = int(ty.min()), int(ty.max())
    mos = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    n = 0
    for ty_ in range(ty0, ty1 + 1):
        for tx_ in range(tx0, tx1 + 1):
            mos[(ty_ - ty0) * 256:(ty_ - ty0 + 1) * 256, (tx_ - tx0) * 256:(tx_ - tx0 + 1) * 256] = fetch(Z, tx_, ty_); n += 1
    print('tiles', n)
    px = (tx - tx0) * 256 - 0.5; py = (ty - ty0) * 256 - 0.5
    return ndimage.map_coordinates(mos, [py, px], order=1, mode='nearest')


def load_map():
    s = open(os.path.join(root, APP, 'js', 'mapdata.js'), encoding='utf8').read()
    M = json.loads(s[s.index('{'):s.rindex('}') + 1])
    arcs = []
    for a in M['arcs']:
        x, y = a[0], a[1]; pts = [(x / 10, y / 10)]
        for i in range(2, len(a), 2): x += a[i]; y += a[i + 1]; pts.append((x / 10, y / 10))
        arcs.append(pts)
    def arc(i): return arcs[i] if i >= 0 else arcs[~i][::-1]
    def ring(ix):
        if not isinstance(ix, list): return arc(ix)[:]
        pts = []
        for i in ix:
            a = arc(i)
            pts += a[1:] if pts else a
        return pts
    return M, ring


def to_px(p, w, h): return ((p[0] - X0) / (X1 - X0) * w, (p[1] - Y0) / (Y1 - Y0) * h)


def korea_mask(M, ring, w, h, ss=2):
    im = Image.new('L', (w * ss, h * ss), 0); d = ImageDraw.Draw(im)
    for dg in M['dongs']:
        for poly in dg[3]:
            for k, r in enumerate(poly):
                pts = [to_px(p, w * ss, h * ss) for p in ring(r)]
                if len(pts) > 2: d.polygon(pts, fill=255 if k == 0 else 0)
    return np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255


def noise(h, w, scales, seed):
    g = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); tot = 0
    for s, amp in scales:
        sh, sw = max(2, h // s + 2), max(2, w // s + 2)
        a = g.random((sh, sw)).astype(np.float32)
        out += amp * np.asarray(Image.fromarray(a).resize((w, h), Image.BICUBIC), np.float32); tot += amp
    return out / tot


def fields(h, w, seed):
    """논밭 조각: 흔들린 격자 칸마다 색 번호를 주고 칸 경계를 어둡게 한다"""
    g = np.random.default_rng(seed)
    cell = 7
    gh, gw = h // cell + 3, w // cell + 3
    ids = g.integers(0, 6, (gh, gw))
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # 칸 경계를 흔든다
    jx = (noise(h, w, [(40, 1), (11, .6)], seed + 1) - .5) * cell * 1.6
    jy = (noise(h, w, [(40, 1), (11, .6)], seed + 2) - .5) * cell * 1.6
    cx = np.clip(((xx + jx) / cell).astype(int), 0, gw - 1); cy = np.clip(((yy + jy) / cell).astype(int), 0, gh - 1)
    cid = ids[cy, cx]
    edge = (np.abs(np.diff(cx, axis=1, prepend=cx[:, :1])) + np.abs(np.diff(cy, axis=0, prepend=cy[:1, :]))) > 0
    return cid, edge


def streams(e, land, f=2):
    """고도에서 물길을 계산한다: 웅덩이 메우기(priority flood) → 가장 가파른 아래쪽(D8) → 위에서부터 유역 누적"""
    import heapq
    h, w = e.shape[0] // f, e.shape[1] // f
    E = e[:h * f, :w * f].reshape(h, f, w, f).mean(axis=(1, 3))
    L = land[:h * f, :w * f].reshape(h, f, w, f).mean(axis=(1, 3)) > 0.5
    fill = np.where(L, np.inf, E).astype(np.float64)
    done = ~L
    pq = []
    # 바다와 맞닿은 땅, 가장자리 땅부터
    edge = L & (ndimage.binary_dilation(~L) | np.pad(np.zeros((h - 2, w - 2), bool), 1, constant_values=True))
    for y, x in zip(*np.nonzero(edge)):
        fill[y, x] = E[y, x]; done[y, x] = True; heapq.heappush(pq, (E[y, x], y, x))
    nb = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    while pq:
        z, y, x = heapq.heappop(pq)
        for dy, dx in nb:
            yy, xx = y + dy, x + dx
            if 0 <= yy < h and 0 <= xx < w and not done[yy, xx]:
                done[yy, xx] = True
                v = max(E[yy, xx], z + 1e-3); fill[yy, xx] = v; heapq.heappush(pq, (v, yy, xx))
    fill = np.where(L, fill, E)
    # 받는 칸(D8)
    P = np.pad(fill, 1, constant_values=np.inf)
    best = np.zeros((h, w)); rec = np.full((h, w), -1, np.int64)
    idx = np.arange(h * w).reshape(h, w)
    for dy, dx in nb:
        d = math.hypot(dy, dx)
        sl = (fill - P[1 + dy:1 + dy + h, 1 + dx:1 + dx + w]) / d
        yy = np.clip(np.arange(h)[:, None] + dy, 0, h - 1); xx = np.clip(np.arange(w)[None, :] + dx, 0, w - 1)
        m = sl > best
        best = np.where(m, sl, best); rec = np.where(m, idx[yy, xx], rec)
    rec = np.where(L, rec, -1).ravel()
    acc = np.where(L, 1.0, 0).ravel()
    order = np.argsort(-fill.ravel(), kind='stable')
    order = order[L.ravel()[order]]
    for i in order:
        r = rec[i]
        if r >= 0: acc[r] += acc[i]
    acc = acc.reshape(h, w)
    return np.asarray(Image.fromarray(acc.astype(np.float32)).resize((e.shape[1], e.shape[0]), Image.BILINEAR), np.float32)


def lerp3(a, b, t): return a + (b - a) * t[..., None]


def render(M, ring):
    print('grid', W, H, 'z', Z)
    e = dem_grid(W, H)
    kor = korea_mask(M, ring, W, H)
    land_foreign = (e > 0.5).astype(np.float32)
    # 육지는 고도 자료(실제 해안선)로 정한다. 군현 경계는 단순화되어 만·섬이 뭉개져 있으므로 쓰지 않는다
    land = land_foreign
    land = ndimage.gaussian_filter(land, 0.6)
    landb = land > 0.5
    # 섬처럼 작은 바다 웅덩이 정리
    e_land = np.where(landb, np.maximum(e, 1.0), np.minimum(e, -1.0))

    # 음영: 픽셀 간격(m)
    pxm = (X1 - X0) / W * 1113.2
    ez = ndimage.gaussian_filter(np.where(landb, e_land, 0), 0.8) * 2.2  # 높이 과장
    gy, gx = np.gradient(ez, pxm)
    slope = np.hypot(gx, gy)
    def shade(az, alt):
        az, alt = math.radians(az), math.radians(alt)
        lx, ly, lz = math.sin(az) * math.cos(alt), -math.cos(az) * math.cos(alt), math.sin(alt)
        nz = 1 / np.sqrt(1 + gx * gx + gy * gy)
        return np.clip((-gx * lx * nz - gy * ly * nz + lz * nz), 0, 1)
    hs = 0.55 * shade(315, 40) + 0.25 * shade(270, 50) + 0.2 * shade(0, 60)
    hs = hs / max(1e-6, np.percentile(hs[landb], 60))
    hsl = np.clip(hs, 0.25, 1.45)

    n1 = noise(H, W, [(180, 1), (60, .7), (18, .5), (5, .35)], 7)
    n2 = noise(H, W, [(90, 1), (25, .6), (7, .4)], 8)
    el = e_land
    # 땅 색: 고도·경사·잡음
    C = lambda *v: np.array(v, np.float32)
    lowg, lowy = C(118, 142, 68), C(150, 154, 84)
    forest, forest2 = C(58, 92, 48), C(42, 70, 40)
    high, rock, snow = C(112, 104, 78), C(140, 128, 112), C(214, 214, 206)
    t_low = np.clip(el / 140, 0, 1)
    col = lerp3(lerp3(lowg, lowy, n2), forest, np.clip((t_low - 0.25) * 1.6 + (slope - 0.04) * 4, 0, 1))
    col = lerp3(col, forest2, np.clip((el - 400) / 700, 0, 1) * (0.6 + 0.4 * n1))
    col = lerp3(col, high, np.clip((el - 1300) / 700, 0, 1))
    col = lerp3(col, rock, np.clip((slope - 0.55) * 1.4, 0, 0.8) * np.clip(el / 600, 0, 1))
    col = lerp3(col, snow, np.clip((el - 2150) / 350, 0, 0.85))
    # 논밭: 낮고 평평한 곳
    cid, edge = fields(H, W, 11)
    pal = np.array([[132, 156, 72], [158, 170, 84], [178, 166, 96], [118, 142, 64], [192, 176, 110], [146, 150, 78]], np.float32)
    farm = np.clip((90 - el) / 60, 0, 1) * np.clip((0.06 - slope) / 0.04, 0, 1) * np.clip((n1 - 0.32) * 4, 0, 1) * landb
    fcol = pal[cid] * np.where(edge, 0.78, 1.0)[..., None]
    col = lerp3(col, fcol, farm * 0.85)
    col *= (0.9 + 0.2 * n2)[..., None]
    col *= hsl[..., None] ** 0.9
    # 바다 밖 다른 나라 땅은 어둡고 흐리게
    # 다른 나라 땅: 군현 밖 육지 가운데 큰 덩어리(만주·연해주·일본 섬). 작은 섬·호수 구멍은 조선 땅 색
    korN = ndimage.binary_dilation(kor > 0.5, iterations=max(2, W // 400))
    cand = landb & ~korN
    lab, n = ndimage.label(cand)
    sz = ndimage.sum(cand, lab, range(1, n + 1))
    big = np.zeros(n + 1, bool); big[1:] = sz > 3000 * (W / 2048) ** 2
    foreign = big[lab]
    g_ = col.mean(axis=2, keepdims=True)
    col = np.where(foreign[..., None], (col * 0.45 + g_ * 0.55) * 0.62, col)

    # 바다: 깊이 색, 얕은 바다·해안 띠
    dep = np.clip(-np.minimum(e, 0), 0, 3000)
    dist = ndimage.distance_transform_edt(~landb) * pxm / 1000  # km
    shallow, mid, deep = C(64, 140, 146), C(30, 86, 118), C(12, 38, 66)
    t1 = np.clip(dep / 60, 0, 1) ** 0.7
    t2 = np.clip((dep - 60) / 1400, 0, 1) ** 0.6
    sea = lerp3(lerp3(shallow, mid, t1), deep, t2)
    sea = lerp3(sea, C(96, 170, 168), np.clip(1 - dist / 2.2, 0, 1) * 0.55)
    sea *= (0.94 + 0.12 * noise(H, W, [(120, 1), (30, .5)], 9))[..., None]
    a = np.clip(land, 0, 1)[..., None]
    img = sea * (1 - a) + col * a
    # 해안선: 얇은 밝은 거품 + 땅 쪽 그림자
    coast = np.clip(1 - np.abs(ndimage.distance_transform_edt(~landb) - 1.0) / 1.2, 0, 1)
    img = lerp3(img, C(205, 220, 210), coast * 0.45)

    # 강·호수
    ov = Image.new('L', (W * 2, H * 2), 0); od = ImageDraw.Draw(ov)
    lake = Image.new('L', (W * 2, H * 2), 0); ld = ImageDraw.Draw(lake)
    try:
        import shapefile
        def shp(zp, name):
            z = zipfile.ZipFile(zp)
            return shapefile.Reader(shp=io.BytesIO(z.read(name + '.shp')), dbf=io.BytesIO(z.read(name + '.dbf')))
        def P(lon, lat): x = (lon - LON0) * KX; y = (LATN - lat) * K; return to_px((x, y), W * 2, H * 2)
        rv = os.path.join(CACHE, 'ne_10m_rivers_lake_centerlines.zip')
        if os.path.exists(rv):
            r = shp(rv, 'ne_10m_rivers_lake_centerlines'); nr = 0
            fl = [f[0] for f in r.fields[1:]]
            for sr, rec in zip(r.shapes(), r.records()):
                bx = sr.bbox
                if bx[2] < CFG['bb'][0] or bx[0] > CFG['bb'][2] or bx[3] < CFG['bb'][1] or bx[1] > CFG['bb'][3]: continue
                sc = rec[fl.index('scalerank')] if 'scalerank' in fl else 6
                wd = max(2, int(round((10 - sc) * 0.9)))
                pts = sr.points; parts = list(sr.parts) + [len(pts)]
                for i in range(len(parts) - 1):
                    seg = [P(*p) for p in pts[parts[i]:parts[i + 1]]]
                    if len(seg) > 1: od.line(seg, fill=255, width=wd, joint='curve'); nr += 1
            print('river parts', nr)
        lk = os.path.join(CACHE, 'ne_10m_lakes.zip')
        if os.path.exists(lk):
            r = shp(lk, 'ne_10m_lakes')
            for sr in r.shapes():
                bx = sr.bbox
                if bx[2] < CFG['bb'][0] or bx[0] > CFG['bb'][2] or bx[3] < CFG['bb'][1] or bx[1] > CFG['bb'][3]: continue
                pts = sr.points; parts = list(sr.parts) + [len(pts)]
                for i in range(len(parts) - 1):
                    seg = [P(*p) for p in pts[parts[i]:parts[i + 1]]]
                    if len(seg) > 2: ld.polygon(seg, fill=255)
    except ImportError:
        print('pyshp 없음: 강을 건너뛴다')
    # 고도에서 계산한 물길(유역이 넓을수록 굵고 진하다)
    acc = streams(e_land, landb.astype(np.float32), max(2, W // 1024))
    cell_km2 = (pxm * 2 / 1000) ** 2
    basin = acc * cell_km2
    st = np.clip((np.log10(np.maximum(basin, 1)) - 2.0) / 1.6, 0, 1)  # 100 km²부터
    st = ndimage.grey_dilation(st, size=(2, 2))
    st = ndimage.gaussian_filter(st, 0.7) * landb
    print('stream px', int((st > 0.3).sum()))
    riv = np.asarray(ov.filter(ImageFilter.GaussianBlur(0.8)).resize((W, H), Image.LANCZOS), np.float32) / 255 * landb
    lak = np.asarray(lake.resize((W, H), Image.LANCZOS), np.float32) / 255 * landb
    wcol = C(64, 132, 150)
    img = lerp3(img, wcol * 0.95, np.clip(np.maximum(riv * 1.3, st * 0.85), 0, 0.9))
    img = lerp3(img, wcol * 1.05, np.clip(lak, 0, 1))

    return np.clip(img, 0, 255).astype(np.uint8), e_land, land, landb


def extent(x0, y0, x1, y1, w, z):
    global X0, Y0, X1, Y1, W, H, Z
    X0, Y0, X1, Y1, W, Z = x0, y0, x1, y1, w, z
    H = int(round(W * (Y1 - Y0) / (X1 - X0)))


def main():
    M, ring = load_map()
    # 1) 먼 바탕(넓고 거칠게): 화면이 넓어도 지도 밖이 비지 않도록
    extent(*CFG['wide'], 1024, 7)
    wide, _, _, wlandb = render(M, ring)
    wide_ext = [X0, Y0, X1, Y1]
    wh, ww = wide.shape[:2]; fw = 90
    ax = np.minimum(np.arange(ww), np.arange(ww)[::-1]) / fw; ay = np.minimum(np.arange(wh), np.arange(wh)[::-1]) / fw
    wa = (np.clip(np.minimum(ax[None, :], ay[:, None]), 0, 1) ** 1.5 * 255).astype(np.uint8)
    Image.fromarray(np.dstack([wide, wa]), 'RGBA').save(os.path.join(OUT_IMG, 'wide.webp'), quality=78, method=6)
    edge_col = np.concatenate([wide[0], wide[-1], wide[:, 0], wide[:, -1]])[np.concatenate([~wlandb[0], ~wlandb[-1], ~wlandb[:, 0], ~wlandb[:, -1]])].mean(axis=0)
    # 2) 자세한 그림(4096): 가장자리를 투명하게 흐려 먼 바탕과 잇는다
    extent(*CFG['det'], CFG['w'], 9)
    img, e_land, land, landb = render(M, ring)
    fe = 48
    ax = np.minimum(np.arange(W), np.arange(W)[::-1]) / fe; ay = np.minimum(np.arange(H), np.arange(H)[::-1]) / fe
    alpha = (np.clip(np.minimum(ax[None, :], ay[:, None]), 0, 1) * 255).astype(np.uint8)
    rgba = np.dstack([img, alpha])
    full = Image.fromarray(rgba, 'RGBA')
    full.resize((W // 2, H // 2), Image.LANCZOS).save(os.path.join(OUT_IMG, 'relief.webp'), quality=82, method=6)
    full.resize((W // 4, H // 4), Image.LANCZOS).save(os.path.join(OUT_IMG, 'relief_s.webp'), quality=80, method=6)
    # 땅 가리개(군현 색·경계를 실제 해안선 안으로만): 흰 땅·검은 바다
    Image.fromarray((np.clip(land, 0, 1) * 255).astype(np.uint8)).resize((W // 2, H // 2), Image.LANCZOS).save(os.path.join(OUT_IMG, 'landmask.png'), optimize=True)
    # 군현 번호 그림: 실제 육지 화소마다 가장 가까운 군현(다각형 안이면 그 군현). R + G×256 = 군현 순번 + 1, 바다 0
    RW, RH = W // 2, H // 2
    idim = Image.new('I', (RW * 2, RH * 2), 0); d = ImageDraw.Draw(idim)
    for k, dg in enumerate(M['dongs']):
        for poly in dg[3]:
            for q, r in enumerate(poly):
                pts = [to_px(p, RW * 2, RH * 2) for p in ring(r)]
                if len(pts) > 2: d.polygon(pts, fill=(k + 1) if q == 0 else 0)
    ids = np.asarray(idim, np.int32)[::2, ::2]
    lm = np.asarray(Image.fromarray((np.clip(land, 0, 1) * 255).astype(np.uint8)).resize((RW, RH), Image.BILINEAR)) > 127
    dist, (iy, ix) = ndimage.distance_transform_edt(ids == 0, return_indices=True)
    near = ids[iy, ix]
    rid = np.where(lm & (dist <= 40), near, 0)
    rid = np.where(lm & (ids > 0), ids, rid)
    Image.fromarray(np.dstack([rid & 255, rid >> 8, np.zeros_like(rid)]).astype(np.uint8)).save(os.path.join(OUT_IMG, 'regionid.png'), optimize=True)
    print('regionid', os.path.getsize(os.path.join(OUT_IMG, 'regionid.png')) // 1024, 'KB')
    # 가까이 볼 때 쓰는 조각(1024×1024)
    T = 1024; tdir = os.path.join(OUT_IMG, 'hi'); os.makedirs(tdir, exist_ok=True)
    nx, ny = math.ceil(W / T), math.ceil(H / T); tot = 0
    for j in range(ny):
        for i in range(nx):
            t = full.crop((i * T, j * T, min(W, (i + 1) * T), min(H, (j + 1) * T)))
            f = os.path.join(tdir, f'{i}_{j}.webp'); t.save(f, quality=80, method=6); tot += os.path.getsize(f)
    print('tiles', nx, ny, tot // 1024, 'KB')

    # 고도 그림(입체 지도): R·G = (고도 + 1000) × 4 의 위·아래 8비트, B = 육지(255)/바다(0)
    eh = np.asarray(Image.fromarray(e_land.astype(np.float32)).resize((HW, HH), Image.BILINEAR), np.float32)
    lh = np.asarray(Image.fromarray((land * 255).astype(np.uint8)).resize((HW, HH), Image.BILINEAR))
    v = np.clip((eh + 1000) * 4, 0, 65535).astype(np.uint32)
    rgb = np.stack([(v >> 8) & 255, v & 255, lh.astype(np.uint32)], axis=-1).astype(np.uint8)
    Image.fromarray(rgb).save(os.path.join(OUT_IMG, 'height.png'), optimize=True)

    meta = {'x0': X0, 'y0': Y0, 'x1': X1, 'y1': Y1, 'w': W, 'h': H, 'hw': HW, 'hh': HH, 'tile': T, 'nx': nx, 'ny': ny, 'wide': wide_ext,
            'emax': round(float(e_land.max())), 'emin': round(float(e_land.min())), 'sea': '#%02x%02x%02x' % tuple(int(c) for c in edge_col)}
    js = ('/* tools/joseon_terrain.py 가 만든 지형 그림의 범위(지도 단위)와 고도. 고도: AWS Terrain Tiles(Terrarium, SRTM·GMTED·ETOPO1 등). */\n'
          "'use strict';\nconst TERRAIN = " + json.dumps(meta) + ';\n')
    open(os.path.join(root, APP, 'js', 'terraindata.js'), 'w', encoding='utf8').write(js)
    for f in ('wide.webp', 'relief.webp', 'relief_s.webp', 'height.png'): print(f, os.path.getsize(os.path.join(OUT_IMG, f)) // 1024, 'KB')
    print(meta)


if __name__ == '__main__':
    main()
