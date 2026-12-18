"""작은 여관: 사용자가 준 인물 그림판(tools/inn_art/)에서 손님 얼굴을 잘라 inn/img/portraits.webp 한 장과
inn/js/portraits.js(자른 위치)로 만든다.
사용법: python3 tools/inn_portraits.py   (그다음 python3 tools/build_pwa.py inn)

- deep_faces.png: 깊은 인연 5명 × 표정 6~7개 (줄 순서: 에단, 리라, 토비, 마르타, 노아)
- deep_bodies.png: 깊은 인연 5명의 상반신(계산대 앞에 설 때). 같은 순서. 절반 크기로 줄여 넣는다
- heroes.png: 일반 용사 30명 (6칸 × 5줄). 게임에 나오는 10명만 쓴다.
배경은 이미 투명하다. 가장자리의 반투명 번짐만 걷어 낸다."""
import os, json
import numpy as np
from PIL import Image
from scipy import ndimage

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
art = os.path.join(root, 'tools', 'inn_art')

DEEP = ['ethan', 'lira', 'toby', 'marta', 'noah']
# 표정 칸: 1 무표정, 2 미소, 3 눈 감음, 4 입 벌림(화남·외침), 5 땀(놀람), 6 고개 숙임
DEEP_EXPR = ['n', 's', 'b', 'a', 'o', 'd']
# 일반 용사: (줄, 칸) — 0부터
GEN = {
    'bram': (4, 0), 'cecil': (2, 1), 'orban': (1, 2), 'fiona': (4, 5), 'el': (0, 1),
    'pip': (2, 5), 'rowan': (0, 0), 'kaira': (0, 5), 'mon': (4, 2), 'sofia': (0, 4),
}


def grid(a, bottoms):
    """줄마다 [위, 아래) 와 칸마다 [왼, 오른) 을 찾는다. 줄 아래는 평평하게 잘려 있다."""
    rows, top = [], 0
    for b in bottoms:
        rows.append((top, b + 1)); top = b + 1
    cells = []
    for (y0, y1) in rows:
        c = a[y0:y1].sum(0)
        runs, s = [], None
        for x in range(a.shape[1]):
            if c[x] > 0 and s is None: s = x
            if c[x] == 0 and s is not None: runs.append((s, x)); s = None
        if s is not None: runs.append((s, a.shape[1]))
        cells.append([(y0, y1, x0, x1) for (x0, x1) in runs if x1 - x0 > 20])
    return cells


def cut(img, a, box):
    y0, y1, x0, x1 = box
    rgba = img[y0:y1, x0:x1].copy()
    m = a[y0:y1, x0:x1]
    lab, n = ndimage.label(m)
    if n > 1:  # 가장 큰 덩어리와, 그 곁의 작은 장식(귀걸이 등)만 남긴다
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        keep = np.zeros_like(m)
        big = int(np.argmax(sizes)) + 1
        for i in range(1, n + 1):
            if i == big or sizes[i - 1] >= 12: keep |= lab == i
        m = keep
    rgba[..., 3] = np.where(m, 255, 0)
    ys, xs = np.nonzero(m)
    by0, by1, bx0, bx1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = rgba[by0:by1, bx0:bx1]
    mm = m[by0:by1, bx0:bx1]
    # 기준점: 어깨(아래 24줄)의 가운데
    sh = mm[-24:]
    ax = int(round(np.nonzero(sh)[1].mean()))
    return Image.fromarray(rgba), ax


def load(name):
    im = np.array(Image.open(os.path.join(art, name)).convert('RGBA'))
    return im, im[..., 3] > 128


pieces = []  # (id, expr, image, ax)
img, a = load('deep_faces.png')
cells = grid(a, [212, 412, 612, 816, a.shape[0] - 1])
for r, hid in enumerate(DEEP):
    row = cells[r]
    for k, e in enumerate(DEEP_EXPR):
        y0, y1, x0, x1 = row[k]
        if k == 5: x1 = min(x1, 1388)  # 6번째 칸 옆에 붙은 7번째(작은 그림)는 쓰지 않는다
        im, ax = cut(img, a, (y0, y1, x0, x1))
        pieces.append((hid, e, im, ax))

img, a = load('deep_bodies.png')
bounds = [0, 446, 888, 1305, 1734, a.shape[1]]
for k, hid in enumerate(DEEP):
    im, ax = cut(img, a, (0, a.shape[0], bounds[k], bounds[k + 1]))
    w, h = im.size
    im = im.resize((round(w / 2), round(h / 2)), Image.LANCZOS)
    arr = np.array(im); arr[..., 3] = np.where(arr[..., 3] > 128, 255, 0); im = Image.fromarray(arr)
    pieces.append((hid, 'body', im, round(ax / 2)))

img, a = load('heroes.png')
cells = grid(a, [206, 401, 596, 797, 1004])
for hid, (r, c) in GEN.items():
    im, ax = cut(img, a, cells[r][c])
    pieces.append((hid, 'n', im, ax))

# 한 장으로 모은다(줄 단위로 채움)
W = 2048
x = y = rh = 0
place = []
for p in pieces:
    w, h = p[2].size
    if x + w > W: x = 0; y += rh + 2; rh = 0
    place.append((x, y)); x += w + 2; rh = max(rh, h)
H = y + rh
sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
out = {}
for (hid, e, im, ax), (px, py) in zip(pieces, place):
    sheet.paste(im, (px, py))
    out.setdefault(hid, {})[e] = [px, py, im.size[0], im.size[1], ax]
os.makedirs(os.path.join(root, 'inn', 'img'), exist_ok=True)
sheet.save(os.path.join(root, 'inn', 'img', 'portraits.webp'), quality=92, alpha_quality=100, method=6)  # 화면에서는 줄여 그리므로 손실 압축으로 충분하다
js = ('// tools/inn_portraits.py 가 만든 파일 — 손으로 고치지 말 것\n'
      '// 손님 얼굴 그림(img/portraits.webp) 안의 위치: [x, y, 너비, 높이, 어깨 가운데 x]\n'
      'const PORTRAITS = ' + json.dumps(out, separators=(',', ':')) + ';\n')
open(os.path.join(root, 'inn', 'js', 'portraits.js'), 'w', encoding='utf8').write(js)
print(len(pieces), 'pieces', sheet.size, os.path.getsize(os.path.join(root, 'inn', 'img', 'portraits.webp')) // 1024, 'KB')
