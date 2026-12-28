"""어느 인생 앱 아이콘: 게임 속 그림과 같이 흰 네모에 검은 글자.
    python3 tools/jinsei_appicon.py
"""
import os
from PIL import Image, ImageDraw, ImageFont
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(root, 'jinsei', 'icons')
FONT = os.environ.get('ICON_FONT', '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc')
os.makedirs(OUT, exist_ok=True)


def make(size, name, pad):
    im = Image.new('RGB', (size, size), (201, 211, 207))
    d = ImageDraw.Draw(im)
    m = round(size * pad)
    d.rectangle([m, m, size - m - 1, size - m - 1], fill='white', outline='black', width=max(2, size // 64))
    f = ImageFont.truetype(FONT, round((size - 2 * m) * 0.34))
    for i, w in enumerate(['어느', '인생']):
        d.text((size / 2, size / 2 + (i - 0.5) * f.size * 1.15), w, font=f, fill='black', anchor='mm')
    im.save(os.path.join(OUT, name))


make(192, 'icon-192.png', 0.07)
make(512, 'icon-512.png', 0.07)
make(180, 'apple-touch-icon.png', 0.07)
make(512, 'maskable-512.png', 0.18)
