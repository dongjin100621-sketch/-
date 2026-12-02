"""한강의 기적 앱 아이콘(PWA·홈 화면·파비콘)을 그린다.
밤하늘 아래 강 위의 아치 다리와 고층 빌딩·공장 굴뚝을 32×32 도트로 찍고 정수배로 키운다.
    python3 tools/hangang_appicon.py
"""
import os
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'hangang', 'icons')


def art(n=32):
    im = Image.new('RGB', (n, n))
    px = im.load()
    top, bot = (14, 22, 38), (44, 52, 78)
    for y in range(n):
        k = y / (n - 1)
        for x in range(n):
            px[x, y] = tuple(round(top[i] + (bot[i] - top[i]) * k) for i in range(3))
    # 달
    for y in range(n):
        for x in range(n):
            d = ((x - 24) ** 2 + (y - 7) ** 2) ** 0.5
            if d < 3.2:
                px[x, y] = (242, 193, 78)
    # 빌딩 숲 (x0, x1, 높이)
    sky = [(1, 4, 9), (5, 7, 12), (8, 11, 7), (12, 14, 15), (15, 18, 10), (19, 21, 13), (22, 25, 8), (26, 28, 11), (29, 31, 6)]
    base = 21
    for (x0, x1, h) in sky:
        for y in range(base - h, base):
            for x in range(x0, x1 + 1):
                px[x, y] = (28, 36, 52)
        # 불 켜진 창
        for y in range(base - h + 1, base - 1, 2):
            for x in range(x0 + 1, x1, 2):
                if (x * 7 + y * 3) % 5 < 2:
                    px[x, y] = (242, 193, 78)
    # 가장 높은 탑 첨탑
    px[13, base - 16] = (242, 193, 78)
    # 강
    for y in range(base, n):
        for x in range(n):
            px[x, y] = (18, 44, 70) if (x + y) % 6 else (36, 74, 108)
    # 아치 다리
    gold = (242, 193, 78)
    for x in range(n):
        px[x, base] = gold
    import math
    for x in range(2, 30):
        y = base + 1 + round(4 * math.sin(math.pi * ((x - 2) % 9) / 9))
        if 0 <= y < n:
            px[x, y] = gold
    for x in range(2, 31, 9):
        for y in range(base, min(n, base + 6)):
            px[x, y] = gold
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    a = art()
    a.resize((192, 192), Image.NEAREST).save(os.path.join(OUT, 'icon-192.png'))
    a.resize((512, 512), Image.NEAREST).save(os.path.join(OUT, 'icon-512.png'))
    a.resize((180, 180), Image.NEAREST).save(os.path.join(OUT, 'apple-touch-icon.png'))
    m = Image.new('RGB', (512, 512), (14, 22, 38))
    m.paste(a.resize((384, 384), Image.NEAREST), (64, 64))
    m.save(os.path.join(OUT, 'maskable-512.png'))
    print('icons ->', OUT)


if __name__ == '__main__':
    main()
