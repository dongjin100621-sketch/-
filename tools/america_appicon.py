"""자본의 대륙 앱 아이콘(PWA·홈 화면·파비콘)을 그린다.
해 질 녘 하늘 아래 두 탑 현수교와 고층 빌딩을 32×32 도트로 찍고 정수배로 키운다.
    python3 tools/america_appicon.py
"""
import math
import os
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'america', 'icons')
GOLD = (242, 193, 78)
DARK = (26, 30, 44)


def art(n=32):
    im = Image.new('RGB', (n, n))
    px = im.load()
    top, bot = (20, 26, 48), (150, 74, 52)  # 해 질 녘
    for y in range(n):
        k = min(1, y / 20)
        for x in range(n):
            px[x, y] = tuple(round(top[i] + (bot[i] - top[i]) * k) for i in range(3))
    # 지는 해
    for y in range(n):
        for x in range(n):
            if ((x - 26) ** 2 + (y - 5) ** 2) ** 0.5 < 2.8:
                px[x, y] = (246, 168, 80)
    base = 20
    # 빌딩 숲(오른쪽)
    sky = [(17, 19, 10), (20, 22, 14), (23, 25, 9), (26, 27, 12), (28, 31, 7)]
    for (x0, x1, h) in sky:
        for y in range(base - h, base):
            for x in range(x0, x1 + 1):
                px[x, y] = DARK
        for y in range(base - h + 1, base - 1, 2):
            for x in range(x0 + 1, x1, 2):
                if (x * 5 + y * 3) % 4 < 2:
                    px[x, y] = GOLD
    px[21, base - 15] = GOLD  # 첨탑
    # 강
    for y in range(base, n):
        for x in range(n):
            px[x, y] = (16, 38, 62) if (x + 2 * y) % 7 else (40, 74, 104)
    # 현수교: 두 탑과 늘어진 케이블, 상판
    deck = base + 1
    for x in range(0, 17):
        px[x, deck] = GOLD
    for tx in (3, 13):
        for y in range(deck - 9, deck + 4):
            px[tx, y] = (200, 160, 96)
        px[tx - 1, deck - 9] = px[tx + 1, deck - 9] = (200, 160, 96)
    for x in range(3, 14):
        sag = round(7 * math.sin(math.pi * (x - 3) / 10))
        px[x, deck - 9 + sag] = GOLD
    for x in range(0, 3):
        px[x, deck - 9 + 3 * (3 - x)] = GOLD
    for x in (14, 15, 16):
        y = deck - 9 + 3 * (x - 13)
        if y < deck:
            px[x, y] = GOLD
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    a = art()
    a.resize((192, 192), Image.NEAREST).save(os.path.join(OUT, 'icon-192.png'))
    a.resize((512, 512), Image.NEAREST).save(os.path.join(OUT, 'icon-512.png'))
    a.resize((180, 180), Image.NEAREST).save(os.path.join(OUT, 'apple-touch-icon.png'))
    m = Image.new('RGB', (512, 512), (20, 26, 48))
    m.paste(a.resize((384, 384), Image.NEAREST), (64, 64))
    m.save(os.path.join(OUT, 'maskable-512.png'))
    print('icons ->', OUT)


if __name__ == '__main__':
    main()
