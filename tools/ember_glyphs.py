"""ember 의 흑백 문양 글꼴(EmberGlyph)을 다시 만든다.
js/*.js·index.html 에 쓰인 기호 문자를 모아 DejaVu Sans(대부분)와 GNU FreeSerif(DejaVu 에 없는 것)에서
부분집합을 떼어 ember/fonts/glyph-a.woff2, glyph-b.woff2 로 저장하고 css/style.css 의 unicode-range 를 고친다.
사용법: python3 tools/ember_glyphs.py   (pip install fonttools brotli 필요, 아이콘 문자를 새로 쓴 뒤 실행)"""
import glob, os, re, sys
from fontTools.ttLib import TTFont
from fontTools import subset

root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ember')
DV = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FS = '/usr/share/fonts/truetype/freefont/FreeSerif.ttf'


def wanted(o):
    if o in (0xA4, 0xA7):
        return True
    if o < 0x2100:
        return False
    skip = [(0xAC00, 0xD7A3), (0x3130, 0x318F), (0x4E00, 0x9FFF), (0x3000, 0x303F), (0xFF00, 0xFFEF),
            (0x2500, 0x257F), (0xFE00, 0xFE0F), (0x1100, 0x11FF)]
    return not any(a <= o <= b for a, b in skip)


cps = set()
for f in glob.glob(f'{root}/js/*.js') + [f'{root}/index.html']:
    cps |= {ord(c) for c in open(f, encoding='utf8').read() if wanted(ord(c))}
dv, fs = TTFont(DV).getBestCmap(), TTFont(FS).getBestCmap()
A = sorted(c for c in cps if c in dv)
B = sorted(c for c in cps if c not in dv and c in fs)
miss = sorted(c for c in cps if c not in dv and c not in fs)
if miss:
    print('글꼴에 없는 문자(색 이모지로 보일 수 있음):', ''.join(map(chr, miss)))


def build(src, uni, out, name):
    o = subset.Options()
    o.flavor = 'woff2'; o.layout_features = []; o.name_IDs = ['*']; o.notdef_outline = True; o.hinting = False
    o.drop_tables += ['FFTM']
    f = TTFont(src)
    s = subset.Subsetter(o); s.populate(unicodes=uni); s.subset(f)
    for r in f['name'].names:  # 바꾼 글꼴이므로 원래 이름을 쓰지 않는다(Bitstream Vera 라이선스)
        if r.nameID in (1, 4, 16): r.string = name
        elif r.nameID == 6: r.string = name.replace(' ', '')
        elif r.nameID == 3: r.string = name + '-1'
    f.flavor = 'woff2'; f.save(out)


os.makedirs(f'{root}/fonts', exist_ok=True)
build(DV, A, f'{root}/fonts/glyph-a.woff2', 'EmberGlyph A')
build(FS, B, f'{root}/fonts/glyph-b.woff2', 'EmberGlyph B')
rng = lambda u: ','.join('U+%X' % c for c in u)
css_p = f'{root}/css/style.css'
css = open(css_p, encoding='utf8').read()
css = re.sub(r'(glyph-a\.woff2"\) format\("woff2"\); font-display: block; unicode-range: )[^;]*;', lambda m: m.group(1) + rng(A) + ';', css)
css = re.sub(r'(glyph-b\.woff2"\) format\("woff2"\); font-display: block; unicode-range: )[^;]*;', lambda m: m.group(1) + rng(B) + ';', css)
open(css_p, 'w', encoding='utf8').write(css)
print(f'glyph-a {len(A)}자, glyph-b {len(B)}자')
