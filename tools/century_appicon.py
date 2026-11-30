"""산업의 세기 앱 아이콘(PWA·홈 화면·파비콘)을 그린다.
해 질 녘 하늘 아래 연기를 뿜는 공장 굴뚝을 32×32 도트로 찍고 정수배로 키운다.
    python3 tools/century_appicon.py
"""
import os
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'century', 'icons')


def art(n=32):
    im = Image.new('RGB', (n, n))
    px = im.load()
    top, bot = (27, 31, 32), (92, 64, 38)
    for y in range(n):
        k = y / (n - 1)
        for x in range(n):
            px[x, y] = tuple(round(top[i] + (bot[i] - top[i]) * k) for i in range(3))
    # 해
    for y in range(n):
        for x in range(n):
            d = ((x - 23) ** 2 + (y - 19) ** 2) ** 0.5
            if d < 5:
                px[x, y] = (241, 196, 91)
            elif d < 6.5:
                px[x, y] = (200, 140, 60)
    # 연기
    for (x, y, r) in [(8, 7, 2), (11, 5, 2), (14, 4, 3), (18, 3, 2), (6, 10, 1), (21, 4, 1)]:
        for yy in range(y - r, y + r + 1):
            for xx in range(x - r, x + r + 1):
                if 0 <= xx < n and 0 <= yy < n and (xx - x) ** 2 + (yy - y) ** 2 <= r * r:
                    px[xx, yy] = (150, 156, 158)
    dark, edge, lit = (20, 22, 23), (58, 64, 66), (241, 196, 91)
    # 굴뚝 두 개
    for (x0, x1, y0) in [(5, 8, 10), (11, 13, 14)]:
        for y in range(y0, 24):
            for x in range(x0, x1 + 1):
                px[x, y] = edge if x in (x0, x1) else dark
        for x in range(x0, x1 + 1):
            px[x, y0] = (120, 70, 50)
    # 톱니 지붕 공장
    for x in range(3, 30):
        h = 20 - ((x - 3) % 6) if (x - 3) % 6 < 4 else 16
        for y in range(h, 28):
            px[x, y] = dark
        px[x, h] = edge
    for y in range(28, n):
        for x in range(n):
            px[x, y] = (14, 16, 17)
    # 불 켜진 창
    for x in range(5, 29, 3):
        px[x, 23] = lit
        px[x, 24] = lit
    return im


os.makedirs(OUT, exist_ok=True)
a = art()
a.resize((512, 512), Image.NEAREST).save(os.path.join(OUT, 'icon-512.png'))
a.resize((192, 192), Image.NEAREST).save(os.path.join(OUT, 'icon-192.png'))
a.resize((192, 192), Image.NEAREST).resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'apple-touch-icon.png'))
m = Image.new('RGB', (40, 40), (27, 31, 32))
m.paste(a, (4, 4))
m.resize((520, 520), Image.NEAREST).crop((4, 4, 516, 516)).save(os.path.join(OUT, 'maskable-512.png'))
print('icons ->', OUT)
