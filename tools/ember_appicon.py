"""변경의 불씨 앱 아이콘(PWA·홈 화면·파비콘)을 그린다.
땅거미 진 하늘 아래, 언덕 위 망루 실루엣과 그 앞에서 타오르는 모닥불을 512px로 직접 그린다.
    python3 tools/ember_appicon.py
"""
import os, math, random
from PIL import Image, ImageDraw, ImageFilter

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'ember', 'icons')
N = 512


def art(n=N, pad=0.0):
    k = 1 - pad
    c = n / 2
    im = Image.new('RGB', (n, n))
    d = ImageDraw.Draw(im)
    # 하늘: 위는 짙은 남색, 아래로 갈수록 붉은 노을
    for y in range(n):
        t = y / n
        r = int(18 + 120 * max(0, t - 0.35) ** 1.3)
        g = int(16 + 45 * max(0, t - 0.45))
        b = int(40 - 20 * t)
        d.line([(0, y), (n, y)], fill=(r, g, max(10, b)))
    rnd = random.Random(3)
    for _ in range(60):
        x, y = rnd.random() * n, rnd.random() * n * 0.45
        s = rnd.choice([1, 1, 2])
        d.ellipse((x - s, y - s, x + s, y + s), fill=(240, 230, 210))
    # 달
    mr = n * 0.07 * k
    d.ellipse((n * 0.72 - mr, n * 0.2 - mr, n * 0.72 + mr, n * 0.2 + mr), fill=(250, 236, 200))
    d.ellipse((n * 0.72 - mr + n * 0.03, n * 0.2 - mr - n * 0.01, n * 0.72 + mr + n * 0.03, n * 0.2 + mr - n * 0.01), fill=(18, 16, 36))
    # 언덕
    hill = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hill)
    pts = [(0, n)] + [(x, n * 0.66 - math.sin(x / n * math.pi) * n * 0.1 * k) for x in range(0, n + 1, 8)] + [(n, n)]
    hd.polygon(pts, fill=(20, 16, 14, 255))
    # 망루와 깃발
    tx = c - n * 0.2 * k
    tw, th = n * 0.11 * k, n * 0.32 * k
    base = n * 0.6
    hd.rectangle((tx - tw / 2, base - th, tx + tw / 2, base + n * 0.05), fill=(14, 11, 10, 255))
    for i in range(4):
        x0 = tx - tw / 2 - n * 0.012 + i * (tw + n * 0.024) / 4
        hd.rectangle((x0, base - th - n * 0.03, x0 + (tw + n * 0.024) / 8, base - th), fill=(14, 11, 10, 255))
    hd.line([(tx, base - th - n * 0.03), (tx, base - th - n * 0.13 * k)], fill=(14, 11, 10, 255), width=max(2, n // 120))
    hd.polygon([(tx, base - th - n * 0.13 * k), (tx + n * 0.09 * k, base - th - n * 0.11 * k), (tx, base - th - n * 0.085 * k)], fill=(170, 40, 30, 255))
    hd.rectangle((tx - n * 0.012, base - th * 0.6, tx + n * 0.012, base - th * 0.5), fill=(255, 190, 90, 255))
    im.paste(hill, (0, 0), hill)
    # 모닥불 빛
    fx, fy = c + n * 0.1 * k, n * 0.78
    glow = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for r, a in [(0.34, 50), (0.24, 70), (0.15, 110)]:
        rr = r * n * k
        gd.ellipse((fx - rr, fy - rr * 0.8, fx + rr, fy + rr * 0.8), fill=(255, 130, 40, a))
    glow = glow.filter(ImageFilter.GaussianBlur(n * 0.04))
    im.paste(glow, (0, 0), glow)
    fire = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fire)
    s = n * 0.13 * k
    # 장작
    fd.line([(fx - s * 0.9, fy + s * 0.25), (fx + s * 0.9, fy - s * 0.05)], fill=(70, 40, 22, 255), width=int(s * 0.22))
    fd.line([(fx - s * 0.9, fy - s * 0.05), (fx + s * 0.9, fy + s * 0.25)], fill=(84, 50, 28, 255), width=int(s * 0.22))
    def flame(scale, col):
        pts = []
        for i in range(41):
            t = i / 40 * math.pi
            r = s * scale
            x = fx + math.cos(t) * r * 0.62 * (1 if i < 20 else 1)
            y = fy - math.sin(t) * r * (0.55 + 0.9 * math.sin(t) ** 3)
            pts.append((x, y))
        fd.polygon(pts, fill=col)
    flame(1.15, (240, 90, 30, 255))
    flame(0.85, (255, 160, 50, 255))
    flame(0.5, (255, 230, 140, 255))
    im.paste(fire, (0, 0), fire)
    # 불티
    sp = ImageDraw.Draw(im)
    for _ in range(14):
        x = fx + rnd.gauss(0, s * 0.5)
        y = fy - s * 1.3 - rnd.random() * s * 1.8
        r = rnd.choice([2, 2, 3]) * n / 512
        sp.ellipse((x - r, y - r, x + r, y + r), fill=(255, 200, 110))
    return im


os.makedirs(OUT, exist_ok=True)
a = art()
a.save(os.path.join(OUT, 'icon-512.png'))
a.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192.png'))
a.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'apple-touch-icon.png'))
art(pad=0.18).save(os.path.join(OUT, 'maskable-512.png'))
print('icons ->', OUT)
