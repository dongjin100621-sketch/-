"""조선 가문기 인물 초상을 로컬 ComfyUI(127.0.0.1:8188)로 만들어 joseon/img/*.webp 로 저장한다.
모델: anima-turbo-v1.2b + qwen_3_06b_base + qwen_image_vae + ANIFR_CpL LoRA (미리 설치돼 있어야 한다)
사용법(Pillow가 있는 파이썬, 예: ComfyUI의 파이썬):
  python tools/joseon_portraits.py            없는 초상만 만든다
  python tools/joseon_portraits.py 키 [키…]    그 초상만 다시 만든다
  --seed N  시드를 바꾼다   --out 폴더  다른 곳에 저장한다"""
import argparse, io, json, os, time, urllib.parse, urllib.request
from PIL import Image

HOST = 'http://127.0.0.1:8188'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, OUT_W, OUT_H = 832, 1216, 416, 608

HEAD = 'masterpiece, best quality, very aesthetic, absurdres, newest, score_9, score_8, score_7, '
TAIL = (' Historical Joseon dynasty Korea, modest fully covering traditional clothing, portrait from the waist up, facing the viewer, '
        'empty space above the head, plain dark muted brown background, soft warm light, elegant anime illustration.')
TAGS = 'solo, upper body, portrait, looking at viewer, black eyes, korean clothes, hanbok, simple background, brown background, '

# 얼굴 3종: 같은 번호는 나이가 들어도 같은 인상을 유지한다
MF = ['a gentle oval face with soft thoughtful eyes', 'a lean angular face with sharp narrow eyes and straight thick eyebrows', 'a broad square face with a warm confident expression']
FF = ['a gentle oval face with a soft warm smile', 'a slender face with cool composed narrow eyes', 'a round friendly face with bright lively eyes']
AGE_M = {'y': ('25 years old', 'black hair', 'He is twenty-five, clean-shaven with a faint thin mustache, jet-black hair.'),
         'm': ('mature male, 45 years old', 'black hair, mustache, goatee', 'He is forty-five, with a neat black mustache and short black goatee and light wrinkles.'),
         'o': ('old man, 68 years old, wrinkles', 'white hair, white beard, long beard', 'He is an elderly man of sixty-eight with deep wrinkles, white hair and a long white beard.')}
AGE_F = {'y': ('adult woman, 25 years old', 'black hair', 'She is a young married woman of twenty-five with glossy jet-black hair.'),
         'm': ('mature female, 45 years old', 'black hair', 'She is a dignified married woman of forty-five with black hair and faint lines around her eyes.'),
         'o': ('old woman, 68 years old, wrinkles', 'white hair, grey hair', 'She is an elderly grandmother of sixty-eight with wrinkles and silver-white hair.')}
ROBE = ['white', 'pale jade green', 'light grey-blue']
JEO = [('ivory', 'deep red'), ('pale jade green', 'navy blue'), ('soft pink', 'indigo')]
JEO_M = [('jade green', 'dark navy'), ('ivory', 'dark plum'), ('light ochre', 'deep green')]
JEO_O = [('light grey', 'dark grey-blue'), ('white', 'muted brown'), ('pale violet', 'charcoal')]
# 'binyeo hairpin' 태그를 쓰면 정수리 상투가 생긴다. 목 높이의 낮은 쪽이라고 풀어 쓴다.
BUN = 'The top of her head is smooth and flat with sleek center-parted hair; a low chignon rests at the nape of her neck with a short silver hairpin at neck level. '

def specs():
    P = {}
    P['m_baby'] = '1boy, child, toddler, ' + TAGS + 'A cheerful three-year-old Korean toddler boy in a colorful striped-sleeve saekdong jeogori jacket, short black hair.'
    P['f_baby'] = '1girl, child, toddler, ' + TAGS + 'A cheerful three-year-old Korean toddler girl in a colorful striped-sleeve saekdong jeogori jacket and a red skirt, short black hair.'
    for i in range(3):
        P[f'm_child{i}'] = '1boy, child, male focus, ' + TAGS + f'black hair, single braid, hair pulled back, forehead, thick eyebrows, bare head. A handsome boyish eleven-year-old Korean boy with bare head, strong eyebrows and {MF[i]}, black hair tied in a single braid hidden behind his back, wearing a {["light blue", "pale green", "cream"][i]} jeogori and a dark vest, holding a closed book.'
        P[f'f_child{i}'] = '1girl, child, ' + TAGS + f'black hair, single braid. A well-behaved eleven-year-old Korean girl with {FF[i]}, black hair parted in the middle in a single braid with a red ribbon, wearing a {["yellow", "pale green", "light pink"][i]} jeogori jacket and a red skirt.'
        P[f'f_maid{i}'] = '1girl, adult woman, 20 years old, ' + TAGS + f'black hair, single braid, hair ribbon. An unmarried Korean noblewoman of twenty with {FF[i]}, black hair parted in the middle in one long braid with a dark red daenggi ribbon over her shoulder, wearing a {["yellow", "light pink", "pale mint"][i]} jeogori and a {["red", "navy blue", "deep crimson"][i]} chima.'
        P[f'f_gi{i}'] = '1girl, adult woman, 25 years old, ' + TAGS + f'black hair, large braided updo. A dignified adult Korean court musician and poet of twenty-five with {FF[i]}, black hair in a large elaborate braided gache updo wig with ornaments, wearing a {["deep violet", "teal", "crimson"][i]} jeogori with a high closed white collar and a {["navy", "deep red", "black"][i]} chima, holding a {["folding fan", "writing brush", "bamboo flute"][i]}.'
        P[f'm_mu{i}'] = '1boy, mature male, 35 years old, ' + TAGS + f'black hair, short beard, military officer. A Joseon dynasty Korean military officer of thirty-five with {MF[i]}, short black mustache and beard, wearing a black wide-brimmed round jeonrip felt hat with a red tassel on top and a string of beads under the chin, a {["dark red", "navy blue", "dark green"][i]} cheollik robe and a black sash, a sheathed sword at his side.'
        for a in 'ymo':
            t, hr, d = AGE_M[a]
            P[f'm_seon_{a}{i}'] = f'1boy, {t}, ' + TAGS + f'{hr}, gat, black hat. {d} A Joseon dynasty Korean scholar with {MF[i]}, wearing a black translucent horsehair gat hat with a tall flat-topped cylindrical crown and a wide flat round brim, tied under the chin with a black ribbon, and a {ROBE[i]} dopo scholar robe with a white collar.'
            # 사모의 양옆 뿔은 이 모델이 새 날개·막대로 그려서, 뿔 없는 모자 몸체만 쓴다
            P[f'm_gwan_{a}{i}'] = f'1boy, {t}, ' + TAGS + f'{hr}, tate eboshi, black headwear. {d} A Korean court official with {MF[i]}, wearing a plain brimless tall black gauze cap covering the top of the head, forehead visible, dallyeong, a {["deep red", "dark blue", "dark green"][i]} round-neck silk robe with one large square embroidered crane badge centered on the chest and a belt.'
            t, hr, d = AGE_F[a]
            j, c = {'y': JEO, 'm': JEO_M, 'o': JEO_O}[a][i]
            P[f'f_wife_{a}{i}'] = f'1girl, {t}, ' + TAGS + f'{hr}, hair pulled back, parted hair, low bun, hair bun behind neck, long sleeves. {d} {BUN}A Korean noblewoman with {FF[i]}, wearing a {j} jeogori with a neatly tied goreum ribbon and a {c} chima, hands folded.'
    return {k: HEAD + v + TAIL for k, v in P.items()}

# 기본 시드로 나온 그림이 어색해 다시 뽑은 것
SEEDS = {'f_wife_y0': 22, 'm_child0': 21}

NEG = 'worst quality, low quality, signature, watermark, kimono, hanfu, bad anatomy, bad hands, nsfw'

def graph(key, text, seed):
    n = lambda c, **i: {'class_type': c, 'inputs': i}
    return {
        '1': n('UNETLoader', unet_name='anima-turbo-v1.2b.safetensors', weight_dtype='default'),
        '2': n('CLIPLoader', clip_name='qwen_3_06b_base.safetensors', type='qwen_image', device='default'),
        '3': n('VAELoader', vae_name='qwen_image_vae.safetensors'),
        '4': n('LoraLoader', lora_name='ANIFR_CpL.safetensors', strength_model=1.0, strength_clip=1.0, model=['1', 0], clip=['2', 0]),
        '5': n('ModelSamplingAuraFlow', shift=3.0, sampling='flow', model=['4', 0]),
        '6': n('CLIPTextEncode', text=text, clip=['4', 1]), '7': n('CLIPTextEncode', text=NEG, clip=['4', 1]),
        '8': n('EmptySD3LatentImage', width=W, height=H, batch_size=1),
        '9': n('KSampler', seed=seed, steps=8, cfg=1.0, sampler_name='res_multistep', scheduler='simple', denoise=1.0, model=['5', 0], positive=['6', 0], negative=['7', 0], latent_image=['8', 0]),
        '10': n('VAEDecode', samples=['9', 0], vae=['3', 0]),
        '11': n('SaveImage', filename_prefix='joseon_portraits/' + key, images=['10', 0])}

def call(path, data=None):
    req = urllib.request.Request(HOST + path, json.dumps(data).encode() if data else None, {'Content-Type': 'application/json'})
    return urllib.request.urlopen(req, timeout=60).read()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('keys', nargs='*'); ap.add_argument('--seed', type=int); ap.add_argument('--out', default=os.path.join(ROOT, 'joseon', 'img'))
    a = ap.parse_args()
    S = specs(); os.makedirs(a.out, exist_ok=True)
    bad = [k for k in a.keys if k not in S]
    if bad: raise SystemExit('없는 키: ' + ', '.join(bad))
    keys = a.keys or [k for k in S if not os.path.exists(os.path.join(a.out, k + '.webp'))]
    for i, k in enumerate(keys):
        t = time.time(); seed = a.seed if a.seed is not None else SEEDS.get(k, 1394 + list(S).index(k))
        pid = json.loads(call('/prompt', {'prompt': graph(k, S[k], seed)}))['prompt_id']
        while True:
            h = json.loads(call('/history/' + pid)).get(pid)
            if h: break
            if time.time() - t > 300: raise SystemExit(k + ': 시간 초과')
            time.sleep(1)
        if h['status']['status_str'] != 'success': raise SystemExit(k + ': ' + json.dumps(h['status'])[:1500])
        im = h['outputs']['11']['images'][0]
        raw = call('/view?' + urllib.parse.urlencode({f: im[f] for f in ('filename', 'subfolder', 'type')}))
        Image.open(io.BytesIO(raw)).convert('RGB').resize((OUT_W, OUT_H), Image.LANCZOS).save(os.path.join(a.out, k + '.webp'), quality=82, method=6)
        print(f'{i + 1}/{len(keys)} {k} seed={seed} {time.time() - t:.0f}s', flush=True)

if __name__ == '__main__':
    main()
