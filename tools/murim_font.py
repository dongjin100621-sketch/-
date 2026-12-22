"""묵검행과 일필만리에 쓰는 한글 글꼴(나눔손글씨 붓, 고운바탕. 둘 다 SIL OFL 1.1)을 게임에 나오는 글자만 남겨 줄인다.
게임 글(murim/ 의 html·js)을 고친 뒤 다시 실행하세요.

    python3 tools/murim_font.py <NanumBrushScript-Regular.ttf, GowunBatang-Regular.ttf, GowunBatang-Bold.ttf 가 있는 폴더> [murim|ilpil]

원본: https://github.com/google/fonts 의 ofl/nanumbrushscript, ofl/gowunbatang
필요: pip install fonttools brotli
"""
import os, sys
from fontTools import subset

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
app = os.path.join(root, sys.argv[2] if len(sys.argv) > 2 else 'murim')
if len(sys.argv) < 2:
    sys.exit(__doc__)
chars = set(chr(c) for c in range(0x20, 0x7f)) | set('·…「」『』—–●○×')
for base, _, files in os.walk(app):
    for f in files:
        if f.endswith(('.html', '.js', '.css', '.webmanifest')) and 'three' not in f:
            chars |= set(open(os.path.join(base, f), encoding='utf8').read())
text = ''.join(sorted(c for c in chars if c.isprintable()))
print(len(text), 'glyphs')
# 일필만리는 지도 자료의 지명을 그대로 보여 주므로 본문 글꼴에 KS X 1001 한글 2350자를 모두 둔다
ks = ''.join(bytes((a, b)).decode('euc-kr') for a in range(0xb0, 0xc9) for b in range(0xa1, 0xff)) if app.endswith('ilpil') else ''
for src, dst in (('NanumBrushScript-Regular.ttf', 'brush'), ('GowunBatang-Regular.ttf', 'batang'), ('GowunBatang-Bold.ttf', 'batang-bold')):
    o = subset.Options(); o.flavor = 'woff2'; o.name_IDs = ['*']; o.notdef_outline = True
    font = subset.load_font(os.path.join(sys.argv[1], src), o)
    s = subset.Subsetter(o); s.populate(text=text + (ks if dst != 'brush' else '')); s.subset(font)
    out = os.path.join(app, 'fonts', dst + '.woff2'); subset.save_font(font, out, o)
    print(dst, os.path.getsize(out) // 1024, 'KB')
