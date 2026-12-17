"""작은 여관 앱 아이콘: 32×32 도트(밤하늘 아래 불 켜진 여관 창과 걸린 간판)를 정수배로 키운다.
사용법: python3 tools/inn_appicon.py   (필요: pip install pillow)"""
import os
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(root, 'inn', 'icons')
os.makedirs(out, exist_ok=True)

N = 32
img = Image.new('RGB', (N, N))
px = img.load()
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

def dither(x, y, a, b, t):
    return b if t * 16 > BAYER[y % 4][x % 4] + 0.5 else a

for y in range(N):
    for x in range(N):
        px[x, y] = dither(x, y, (16, 14, 40), (40, 34, 78), y / N)
for sx, sy in [(4, 3), (26, 5), (20, 2), (9, 8), (29, 11)]:
    px[sx, sy] = (230, 230, 255)
# 지붕
for y in range(9, 15):
    for x in range(15 - (y - 9) * 2 - 3, 17 + (y - 9) * 2 + 3):
        if 0 <= x < N:
            px[x, y] = (122, 50, 40) if (x + y) % 3 else (90, 36, 30)
# 벽
for y in range(15, 30):
    for x in range(4, 28):
        px[x, y] = (106, 65, 40) if x % 4 else (74, 44, 28)
# 불 켜진 창 두 개
for wx in (7, 19):
    for y in range(18, 24):
        for x in range(wx, wx + 6):
            glow = (255, 196, 90) if (x + y) % 2 else (240, 160, 64)
            px[x, y] = glow
    for y in range(18, 24):
        px[wx + 3, y] = (60, 36, 24)
    for x in range(wx, wx + 6):
        px[x, 21] = (60, 36, 24)
# 문
for y in range(24, 30):
    for x in range(14, 18):
        px[x, y] = (70, 40, 24)
px[17, 27] = (220, 180, 80)
# 땅
for y in range(30, 32):
    for x in range(N):
        px[x, y] = (30, 40, 30)

for size, name in [(512, 'icon-512.png'), (192, 'icon-192.png'), (180, 'apple-touch-icon.png'), (32, 'favicon-32.png')]:
    img.resize((size, size), Image.NEAREST).save(os.path.join(out, name))
# 마스크 가능 아이콘: 가장자리 여백
m = Image.new('RGB', (512, 512), (16, 14, 40))
m.paste(img.resize((384, 384), Image.NEAREST), (64, 64))
m.save(os.path.join(out, 'maskable-512.png'))
print('icons ->', out)
