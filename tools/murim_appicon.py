"""묵검행 아이콘: 종이 위 먹 원, 붓글씨 「묵」, 붉은 해.
    python3 tools/murim_appicon.py <NanumBrushScript-Regular.ttf>
필요: pip install pillow"""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'murim', 'icons')
random.seed(7)
def art(pad):
    S = 1024; im = Image.new('RGB', (S, S), '#efe7d6'); d = ImageDraw.Draw(im); c = S / 2; R = S * (.40 - pad)
    d.ellipse([c + R * .15, c - R * 1.02, c + R * .95, c - R * .22], fill='#a5322a')
    for k in range(46):                              # 붓으로 그은 원
        r = R + (k - 23) * R * .0065; a0 = random.uniform(-70, -55); a1 = a0 + random.uniform(285, 325)
        d.arc([c - r, c - r, c + r, c + r], a0 + 20, a1 + 20, fill='#1a181b', width=max(2, int(R * .012)))
    f = ImageFont.truetype(sys.argv[1], int(R * 1.75)); b = d.textbbox((0, 0), '묵', font=f)
    d.text((c - (b[0] + b[2]) / 2, c - (b[1] + b[3]) / 2 + R * .05), '묵', font=f, fill='#1a181b', stroke_width=int(R * .03), stroke_fill='#1a181b')
    return im.filter(ImageFilter.GaussianBlur(1.2))
a, m = art(0), art(.09)
for n, im, s in (('icon-512', a, 512), ('icon-192', a, 192), ('apple-touch-icon', a, 180), ('favicon-32', a, 32), ('maskable-512', m, 512)):
    im.resize((s, s), Image.LANCZOS).save(os.path.join(out, n + '.png'), optimize=True)
