# يقص اللوحات المحسّنة ويركّبها في اللعبة:  python3 tools/art/import.py us_buildings_1=صورة.png [...]
# لوحة:بداية_اسم=صورة تستورد جزءًا من اللوحة فقط، مثل rest_buildings:n_house=صورة.png
# يحاذي كل رسمة مع أصلها ويكتب art/art.js. الصور داخل الملف نصًا كي يعمل تبديل اللون حتى عند فتح اللعبة من القرص.
import sys, os, json, io, base64
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, '../..'); M = json.load(open(os.path.join(here, 'manifest.json'), encoding='utf8')); SH = {s['id']: s for s in M['sheets']}; IT = {i['key']: i for i in M['items']}; PK = json.load(open(os.path.join(here, 'packs.json'), encoding='utf8')); orig = os.environ.get('ART_SRC', '/home/claude/art')
os.makedirs(os.path.join(root, 'art'), exist_ok=True); js = os.path.join(root, 'art/art.js'); D = json.loads(open(js, encoding='utf8').read().split('\nObject.assign(ART, ', 1)[1].rsplit(');', 1)[0]) if os.path.exists(js) and 'Object.assign(ART, {"' in open(js, encoding='utf8').read() else {}
def box(m): y, x = np.where(m); return x.min(), y.min(), x.max() + 1, y.max() + 1
bad = 0
for arg in sys.argv[1:]:
    sid, f = arg.split('=', 1); sid, _, pre = sid.partition(':'); im = Image.open(f).convert('RGBA'); a = np.array(im); s = SH.get(sid); g = 2; pack = PK.get(sid)
    if pack: g = pack['n']; s = {'cells': [k and IT[k] for k in pack['cells']]}
    if (a[..., 3] < 10).mean() < .05: # بلا شفافية: تُزال الخلفية البيضاء المتصلة بالأطراف
        from collections import deque
        W = (a[..., :3].min(2) > 238); H, L = W.shape; seen = np.zeros_like(W); q = deque([(y, x) for y in range(H) for x in (0, L // 2, L - 1)] + [(y, x) for x in range(L) for y in (0, H // 2, H - 1)])
        while q:
            y, x = q.popleft()
            if 0 <= y < H and 0 <= x < L and W[y, x] and not seen[y, x]: seen[y, x] = True; q.extend([(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)])
        a[seen, 3] = 0; im = Image.fromarray(a); print(sid, 'white background removed')
    w, h = im.size[0] / g, im.size[1] / g; o = None if pack else np.array(Image.open(os.path.join(orig, s['file'])).convert('RGBA'))[..., 3]
    for i, c in enumerate(s['cells']):
        if not c or not c['key'].startswith(pre): continue
        x, y = i % g, i // g; cell = im.crop(tuple(round(v) for v in (x * w, y * h, x * w + w, y * h + h))); m = np.array(cell)[..., 3] > 128; O = (np.array(Image.open(os.path.join(orig, c['file'])).convert('RGBA'))[..., 3] if pack else o[y * 512:y * 512 + 512, x * 512:x * 512 + 512]) > 128
        if m.sum() < 200: print('  !!', c['key'], 'missing'); bad += 1; continue
        if c['key'].startswith('n_house'): # البيوت تُقص كما هي، واللعبة تضعها على قاعدتها
            b = box(m); p = cell.crop(tuple(map(int, b))); buf = io.BytesIO(); p.save(buf, 'WEBP', quality=88, method=6, alpha_quality=95); D[c['key']] = {'s': 1, 'x': 0, 'y': 0, 'u': 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()}; print('  ok', c['key'], p.size, len(buf.getvalue()) // 1024, 'KB'); continue
        b, t = box(m), box(O); free = c['kind'] == 'ore' if 'kind' in c else c['key'].startswith(('n_gold', 'n_gem', 'n_dia')) # الصخور: لا يهم أن تطابق الأصل، فتبقى بنسبها
        if free: q = min((t[2] - t[0]) / (b[2] - b[0]), (t[3] - t[1]) / (b[3] - b[1])) * 1.06; w2, h2 = (b[2] - b[0]) * q, (b[3] - b[1]) * q; X, Y = (t[0] + t[2]) / 2, (t[1] + t[3]) / 2; t = [round(max(0, X - w2 / 2)), round(max(0, Y - h2 / 2)), round(min(512, X + w2 / 2)), round(min(512, Y + h2 / 2))]
        out = Image.new('RGBA', (512, 512)); p = cell.convert('RGBa').resize((t[2] - t[0], t[3] - t[1]), Image.LANCZOS, box=tuple(map(float, b))).convert('RGBA'); out.paste(p, (int(t[0]), int(t[1]))); n = np.array(out)[..., 3] > 128; iou = (n & O).sum() / (n | O).sum(); bad += iou < .85 and not free
        buf = io.BytesIO(); out.save(buf, 'WEBP', quality=88, method=6, alpha_quality=95); D[c['key']] = {'s': c['scale'], 'x': c['ox'], 'y': c['oy'], 'u': 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()}; print('  ' + ('!!' if iou < .85 and not free else 'ok'), c['key'], f'match {iou:.3f}', len(buf.getvalue()) // 1024, 'KB')
open(js, 'w', encoding='utf8').write('// رسوم محسّنة، يكتبها tools/art/import.py. احذف محتواها لتعود الرسوم الأصلية\nObject.assign(ART, ' + json.dumps(D, separators=(',', ':')) + ');\n'); print(len(D), 'sprites', os.path.getsize(js) // 1024, 'KB', 'problems', bad)
