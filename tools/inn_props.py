"""작은 여관: 사용자가 준 가구·물건 그림판(tools/inn_art/props.png)에서 쓸 물건을 잘라
inn/img/props.webp 한 장과 inn/js/props.js(자른 위치)로 만든다.
사용법: python3 tools/inn_props.py   (그다음 python3 tools/build_pwa.py inn)

그림판 배경은 검정이다. 가장자리에서 이어진 검정만 걷어 내므로, 물건 안쪽의 어두운 곳(벽난로 아궁이 등)은 남는다.
물건마다 그림판의 몇 번째 덩어리인지(위→아래, 왼→오른 순으로 센 번호)로 고른다.
번호를 다시 보려면: python3 tools/inn_props.py --list"""
import os, sys, json
import numpy as np
from PIL import Image
from scipy import ndimage

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = np.array(Image.open(os.path.join(root, 'tools', 'inn_art', 'props.png')).convert('RGB')).astype(int)
H, W = src.shape[:2]

dark = src.max(2) <= 14
lab, n = ndimage.label(dark)
edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
bg = np.isin(lab, edge[edge > 0])
fg = ndimage.binary_opening(~bg, iterations=1)
blab, bn = ndimage.label(fg)
boxes = []
for i, s in enumerate(ndimage.find_objects(blab)):
    if (blab[s] == i + 1).sum() < 60: continue
    boxes.append((s[0].start, s[1].start, s[0].stop, s[1].stop, i + 1))
boxes.sort(key=lambda b: (b[0], b[1]))  # 위에서 아래로(같은 줄이면 왼쪽부터)
if '--list' in sys.argv:
    for k, b in enumerate(boxes): print(k, b[:4])
    sys.exit()

# 이름 → 덩어리 번호
PICK = {
    'fireplace': 40, 'bookshelf': 41, 'sack': 45, 'potion_g': 48, 'potion': 50, 'bag': 51, 'bread': 52,
    'herb': 55, 'bowl': 58, 'shield': 61, 'chest': 63, 'flowers': 70, 'candle': 76, 'wardrobe': 77,
    'bed_blue': 78, 'bed_green': 79, 'bed_red': 80, 'gift': 83, 'bucket': 87, 'barrel': 88, 'table': 89,
    'plant': 93, 'book': 96, 'scroll': 99, 'paper': 100, 'letter': 102, 'plant_big': 103, 'rug': 105,
    'stool': 106, 'sword': 108, 'tankard': 111, 'vase': 117, 'prayerbook': 118, 'note': 120,
    'emblem': 146, 'picture': 157, 'parchment': 161, 'quill': 162, 'envelope': 184, 'map': 185,
    'window_arch': 168,
}


NOFILL = {'table'}  # 다리 사이 어둠은 뚫린 곳이다


def piece_component(k, name=''):
    y0, x0, y1, x1, lid = boxes[k]
    m = blab[y0:y1, x0:x1] == lid
    if name not in NOFILL: m = ndimage.binary_fill_holes(m) | m
    rgba = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
    rgba[..., :3] = src[y0:y1, x0:x1]
    rgba[..., 3] = np.where(m, 255, 0)
    return Image.fromarray(rgba)


def piece_rect(x0, y0, x1, y1, keep):
    rgba = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
    rgba[..., :3] = src[y0:y1, x0:x1]
    yy, xx = np.mgrid[y0:y1, x0:x1]
    rgba[..., 3] = np.where(keep(xx, yy), 255, 0)
    return Image.fromarray(rgba)


pieces = {name: piece_component(k, name) for name, k in PICK.items()}
# 벽 그림 안에 그려진 것: 네모로 잘라 낸다
# 창문: 유리 칸은 비워 둔다(게임이 시간에 따라 하늘을 그 뒤에 그린다)
PANES = [(51, 319, 98, 371), (107, 319, 156, 371), (51, 377, 98, 427), (107, 377, 156, 427)]
pieces['window'] = piece_rect(44, 312, 166, 435, lambda x, y: ~np.any([(x >= a) & (x < c) & (y >= b) & (y < d) for a, b, c, d in PANES], axis=0))
# 아치 문: 아치 바깥(위 모서리)의 벽 판자는 버린다
pieces['door'] = piece_rect(543, 454, 616, 589, lambda x, y: (y >= 482) | (((x - 579.5) / 36.5) ** 2 + ((y - 482) / 28) ** 2 <= 1))

# 한 장으로 모은다
SW = 1024
x = y = rh = 0
out, place = {}, []
for name, im in pieces.items():
    w, h = im.size
    if x + w > SW: x = 0; y += rh + 2; rh = 0
    place.append((name, x, y)); x += w + 2; rh = max(rh, h)
sheet = Image.new('RGBA', (SW, y + rh), (0, 0, 0, 0))
for name, px, py in place:
    im = pieces[name]; sheet.paste(im, (px, py)); out[name] = [px, py, im.size[0], im.size[1]]
sheet.save(os.path.join(root, 'inn', 'img', 'props.webp'), quality=92, alpha_quality=100, method=6)
meta = {'panes': [[a - 44, b - 312, c - a, d - b] for a, b, c, d in PANES]}
js = ('// tools/inn_props.py 가 만든 파일 — 손으로 고치지 말 것\n'
      '// 가구·물건 그림(img/props.webp) 안의 위치: [x, y, 너비, 높이]\n'
      'const PROPS = ' + json.dumps(out, separators=(',', ':')) + ';\n'
      'const PROPS_META = ' + json.dumps(meta, separators=(',', ':')) + ';\n')
open(os.path.join(root, 'inn', 'js', 'props.js'), 'w', encoding='utf8').write(js)
print(len(pieces), 'props', sheet.size, os.path.getsize(os.path.join(root, 'inn', 'img', 'props.webp')) // 1024, 'KB')
