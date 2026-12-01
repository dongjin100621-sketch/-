"""기원 앱 아이콘(PWA·홈 화면·파비콘)을 그린다.
보랏빛 나선 은하의 한가운데에 막과 핵을 가진 세포가 빛나는 그림을 512px로 직접 그린다(부드러운 원과 나선팔).
    python3 tools/origin_appicon.py
"""
import os, math, random
from PIL import Image, ImageDraw, ImageFilter

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'origin', 'icons')
N = 512


def art(n=N, pad=0.0):
    im = Image.new('RGB', (n, n), (7, 8, 15))
    c = n / 2
    # 배경 성운
    glow = Image.new('RGB', (n, n), (0, 0, 0))
    d = ImageDraw.Draw(glow)
    for r, col in [(0.48, (40, 20, 80)), (0.36, (70, 40, 140)), (0.22, (120, 80, 200))]:
        rr = r * n * (1 - pad)
        d.ellipse((c - rr, c - rr, c + rr, c + rr), fill=col)
    glow = glow.filter(ImageFilter.GaussianBlur(n * 0.08))
    im = Image.blend(im, glow, 0.9)
    # 나선팔의 별
    rnd = random.Random(7)
    stars = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    sd = ImageDraw.Draw(stars)
    for arm in range(2):
        for k in range(900):
            t = rnd.random()
            rad = (0.08 + 0.38 * t) * n * (1 - pad)
            a = arm * math.pi + t * 4.2 + rnd.gauss(0, 0.22) * (1.1 - t * 0.6)
            x, y = c + math.cos(a) * rad, c + math.sin(a) * rad * 0.92
            s = rnd.choice([1, 1, 1, 2, 2, 3])
            hue = rnd.choice([(255, 240, 220), (200, 180, 255), (150, 210, 255), (255, 220, 150)])
            al = int(120 + 135 * (1 - t) * rnd.random())
            sd.ellipse((x - s, y - s, x + s, y + s), fill=hue + (al,))
    stars = stars.filter(ImageFilter.GaussianBlur(0.6))
    im.paste(stars, (0, 0), stars)
    # 가운데 세포
    cell = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    cd = ImageDraw.Draw(cell)
    R = 0.15 * n * (1 - pad)
    pts = []
    for k in range(64):
        a = k / 64 * math.tau
        rr = R * (1 + 0.05 * math.sin(3 * a + 0.5) + 0.03 * math.sin(5 * a))
        pts.append((c + math.cos(a) * rr, c + math.sin(a) * rr))
    halo = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse((c - R * 1.7, c - R * 1.7, c + R * 1.7, c + R * 1.7), fill=(120, 240, 220, 120))
    halo = halo.filter(ImageFilter.GaussianBlur(n * 0.04))
    im.paste(halo, (0, 0), halo)
    cd.polygon(pts, fill=(70, 200, 190, 240), outline=(200, 255, 245, 255))
    cd.line(pts + [pts[0]], fill=(210, 255, 248, 255), width=max(2, n // 90))
    nr = R * 0.42
    cd.ellipse((c - nr - R * 0.12, c - nr + R * 0.1, c + nr - R * 0.12, c + nr + R * 0.1), fill=(40, 60, 120, 235))
    cd.ellipse((c - R * 0.3, c - R * 0.05, c - R * 0.12, c + R * 0.13), fill=(255, 255, 255, 120))
    im.paste(cell, (0, 0), cell)
    return im


os.makedirs(OUT, exist_ok=True)
a = art()
a.save(os.path.join(OUT, 'icon-512.png'))
a.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192.png'))
a.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'apple-touch-icon.png'))
art(pad=0.2).save(os.path.join(OUT, 'maskable-512.png'))
print('icons ->', OUT)
