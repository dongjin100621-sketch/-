"""조선 가문기 앱 아이콘(PWA·홈 화면·파비콘)을 그린다.
새벽 하늘 아래 기와지붕(종가)과 먼 산을 32×32 도트로 찍고 정수배로 키운다.
    python3 tools/joseon_appicon.py
"""
import os
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'joseon', 'icons')
BRASS = (200, 162, 83)
INK = (24, 22, 26)


def art(n=32):
    im = Image.new('RGB', (n, n))
    px = im.load()
    top, bot = (22, 26, 40), (120, 92, 70)
    for y in range(n):
        k = min(1, y / 22)
        for x in range(n):
            px[x, y] = tuple(round(top[i] + (bot[i] - top[i]) * k) for i in range(3))
    # 먼 산 능선
    for x in range(n):
        h = 15 + round(3 * abs(((x * 7) % 23) - 11) / 11)
        for y in range(h, n):
            px[x, y] = (52, 50, 58)
    # 달
    for y in range(n):
        for x in range(n):
            if ((x - 24) ** 2 + (y - 7) ** 2) ** 0.5 < 3.0:
                px[x, y] = (236, 222, 180)
    # 기와지붕: 처마 곡선
    for x in range(3, 29):
        d = abs(x - 16)
        y0 = 16 + (0 if d < 9 else -(d - 8))
        for y in range(y0, 21):
            px[x, y] = INK
        px[x, y0] = BRASS
    for x in range(2, 30, 2):
        px[x, 20] = (70, 64, 60)
    # 몸채와 기둥
    for y in range(21, 28):
        for x in range(7, 26):
            px[x, y] = (150, 120, 84) if (x in (7, 12, 20, 25)) else (96, 70, 48)
    for y in range(23, 28):
        for x in range(14, 19):
            px[x, y] = (40, 30, 26)
    # 기단
    for x in range(4, 29):
        for y in range(28, 30):
            px[x, y] = (128, 122, 110)
    for x in range(n):
        for y in range(30, n):
            px[x, y] = (34, 32, 34)
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    a = art()
    a.resize((192, 192), Image.NEAREST).save(os.path.join(OUT, 'icon-192.png'))
    a.resize((512, 512), Image.NEAREST).save(os.path.join(OUT, 'icon-512.png'))
    a.resize((180, 180), Image.NEAREST).save(os.path.join(OUT, 'apple-touch-icon.png'))
    m = Image.new('RGB', (512, 512), (22, 26, 40))
    m.paste(a.resize((384, 384), Image.NEAREST), (64, 64))
    m.save(os.path.join(OUT, 'maskable-512.png'))
    print('icons ->', OUT)


if __name__ == '__main__':
    main()
