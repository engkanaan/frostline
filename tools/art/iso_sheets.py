# لوحات 3×3 للمنظور الجديد، واستيراد نتائجها.
#   python3 tools/art/iso_sheets.py make <مجلد الصور> <مجلد الإخراج>
#   python3 tools/art/iso_sheets.py import <مجلد الصور> iso_us_a=صورة.png [...]
import sys, os, json, io, base64
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); I = {i['key']: i for i in json.load(open(os.path.join(here, 'iso_manifest.json'), encoding='utf8'))}; js = os.path.join(here, '../../art/art.js')
b = lambda f, L: [f'i_{f}_{k}' for k in L.split()]
P = {'iso_us_a': b('us', 'hq barracks power depot smelter factory radar lab helipad'), 'iso_us_b': b('us', 'airfield tower sam expand fob') + ['i_n_oil'], 'iso_su_a': b('su', 'hq barracks power depot smelter factory radar'), 'iso_su_b': b('su', 'lab helipad airfield tower sam expand fob'), 'iso_houses': ['i_n_house0_2', 'i_n_house0_3', 'i_n_house1_3', 'i_n_house2_2', 'i_n_house3_3', 'i_n_house4_2']}
G = 1536; C = G // 3
def load(): return json.loads(open(js, encoding='utf8').read().split('\nObject.assign(ART, ', 1)[1].rsplit(');', 1)[0])
if sys.argv[1] == 'make':
    src, out = sys.argv[2:4]; os.makedirs(out, exist_ok=True); D = load()
    for id, L in P.items():
        im = Image.new('RGBA', (G, G), (255, 255, 255, 255)); ref = [k for k in ('i_us_hq', 'i_us_factory', 'i_us_smelter') if k in D and k not in L][:9 - len(L)] # المبنيان الجاهزان مرجعًا للأسلوب
        for i, k in enumerate(L + ref):
            c = Image.open(io.BytesIO(base64.b64decode(D[k]['u'].split(',')[1]))).convert('RGBA') if k in ref else Image.open(os.path.join(src, I[k]['file'])).convert('RGBA'); im.alpha_composite(c, (i % 3 * C, i // 3 * C))
        im.convert('RGB').save(os.path.join(out, id + '.png')); print(id, len(L), 'ref', ref)
else:
    src = sys.argv[2]; D = load(); bad = 0; box = lambda m: (lambda y, x: (x.min(), y.min(), x.max() + 1, y.max() + 1))(*np.where(m))
    for arg in sys.argv[3:]:
        id, f = arg.split('=', 1); im = Image.open(f).convert('RGBA'); a = np.array(im)
        if (a[..., 3] < 10).mean() < .05: # خلفية بيضاء متصلة بالأطراف
            import cv2
            W = (a[..., :3].min(2) > 236).astype(np.uint8); n, lab = cv2.connectedComponents(W, connectivity=4); e = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])); bg = np.isin(lab, e[e > 0]) & (W > 0)
            al = cv2.GaussianBlur((~bg).astype(np.float32), (0, 0), .8); al = np.clip((al - .35) / .5, 0, 1); a[..., 3] = (al * 255).astype(np.uint8); im = Image.fromarray(a)
        w, h = im.size[0] / 3, im.size[1] / 3
        for i, k in enumerate(P[id]):
            x, y = i % 3, i // 3; cell = im.crop(tuple(round(v) for v in (x * w, y * h, x * w + w, y * h + h))); m = np.array(cell)[..., 3] > 128; O = np.array(Image.open(os.path.join(src, I[k]['file'])).convert('RGBA'))[..., 3] > 128
            if m.sum() < 200: print('  !!', k, 'missing'); bad += 1; continue
            q, t = box(m), [int(v) for v in box(O)]
            def fit(H): # العرض من القاعدة والأسفل ثابت؛ والارتفاع إما ارتفاع الأصل أو بمقياس العرض إن طال هوائي أو مدخنة
                o = Image.new('RGBA', (512, 512)); o.paste(cell.convert('RGBa').resize((t[2] - t[0], H), Image.LANCZOS, box=tuple(map(float, q))).convert('RGBA'), (t[0], t[3] - H)); M = np.array(o)[..., 3] > 128; return (M & O).sum() / (M | O).sum(), o
            out = max((fit(H) for H in {t[3] - t[1], min(t[3], round((q[3] - q[1]) * (t[2] - t[0]) / (q[2] - q[0])))}), key=lambda v: v[0])[1]
            import cv2; A = np.array(out); far = cv2.dilate(O.astype(np.uint8), np.ones((5, 5))) == 0; far = far | (k.endswith('_expand') & (A[..., :3].min(2) > 232)); hole = far & (A[..., :3].min(2) > 200) & (A[..., 3] > 0); A[hole, 3] = 0; ring = (cv2.dilate(hole.astype(np.uint8), np.ones((9, 9))) > 0) & ~hole; dk = A[..., :3].min(2).astype(float); A[..., 3] = np.where(ring & (dk > 110), np.minimum(A[..., 3], np.clip((225 - dk) / 115, 0, 1) ** 1.5 * 255), A[..., 3]).astype(np.uint8); out = Image.fromarray(A); N = A[..., 3] > 128 # بياض محصور بين قوائم الرافعة ونحوها
            iou = (N & O).sum() / (N | O).sum(); bad += iou < .88
            buf = io.BytesIO(); out.save(buf, 'WEBP', quality=90, method=6, alpha_quality=95); c = I[k]; D[k] = {'s': c['scale'], 'x': c['ox'], 'y': c['oy'], 'u': 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()}; print('  ' + ('!!' if iou < .88 else 'ok'), k, f'{iou:.3f}')
    open(js, 'w', encoding='utf8').write('// رسوم محسّنة، يكتبها tools/art/import.py. احذف محتواها لتعود الرسوم الأصلية\nObject.assign(ART, ' + json.dumps(D, separators=(',', ':')) + ');\n'); print(len(D), 'sprites, problems', bad)
