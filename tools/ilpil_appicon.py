"""일필만리 아이콘: 겹친 산 위로 붓 한 획이 다리처럼 걸린 그림.
    python3 tools/ilpil_appicon.py
필요: pip install pillow"""
import math, os, random
from PIL import Image, ImageDraw, ImageFilter
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ilpil', 'icons')
def art(k):                                          # k: 붓 획을 가운데로 모으는 정도(가장자리가 잘리는 아이콘용)
    random.seed(4); S = 1024; im = Image.new('RGB', (S, S), '#ece5d6'); d = ImageDraw.Draw(im); q = lambda v: S / 2 + (v - S / 2) * k
    d.ellipse([q(640), q(170), q(640) + 190 * k, q(170) + 190 * k], fill='#b0342a')
    for i, (y, c) in enumerate(((560, '#a9bdb4'), (690, '#6f978c'), (820, '#38685f'))):
        P = [(x, y + 80 * math.sin(x * .0062 + i * 2.1) + 46 * math.sin(x * .017 + i * 4) - 70 * abs(math.sin(x * .004 + i * 1.3)) * (3 - i)) for x in range(0, S + 9, 8)]
        d.polygon(P + [(S, S), (0, S)], fill=c); d.line(P, fill='#17171b', width=7 - i)
    hairs = [(random.uniform(-1, 1), random.uniform(.72, 1.04)) for _ in range(150)]
    for h, end in hairs:                             # 왼쪽 아래에서 오른쪽 위로, 끝이 마르는 획
        L = []
        for t in range(0, int(100 * min(1, end)) + 1):
            u = t / 100; x = 110 + 800 * u; y = 735 - 250 * math.sin(u * 1.9) + 40 * u; w = 62 * min(1, .55 + u * 6) * (1 - .3 * u); L.append((q(x + h * w * .35), q(y + h * w)))
        d.line(L, fill='#17171b', width=int(9 * k))
    return im.filter(ImageFilter.GaussianBlur(1.3))
a, m = art(1), art(.78)
for n, im, s in (('icon-512', a, 512), ('icon-192', a, 192), ('apple-touch-icon', a, 180), ('favicon-32', a, 32), ('maskable-512', m, 512)):
    im.resize((s, s), Image.LANCZOS).save(os.path.join(out, n + '.png'), optimize=True)
