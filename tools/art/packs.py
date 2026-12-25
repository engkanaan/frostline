# لوحات شاملة: كل ما بقي في أقل عدد من الصور.  python3 tools/art/packs.py <مجلد الصور المنفردة> <مجلد الإخراج>
import json, os, sys, html
from PIL import Image
src, out = sys.argv[1:3]; here = os.path.dirname(os.path.abspath(__file__)); M = json.load(open(os.path.join(here, 'manifest.json'), encoding='utf8')); I = {i['key']: i for i in M['items']}; os.makedirs(out, exist_ok=True)
veh = lambda f, L: [f'{f}_{k}_{p}' for k in L for p in ('body', 'turret') if f'{f}_{k}_{p}' in I]
P = {
 'ore_all': (4, [f'n_{k}_{v}' for k in ('gold', 'gem', 'dia') for v in range(4)] + [f'n_{k}_low' for k in ('gold', 'gem', 'dia')], 'الذهب والجواهر والألماس'),
 'ui_all': (4, [f'ui_us_{k}' for k in ('card', 'cardon', 'btn', 'btnon')] + ['ui_us_map', 'ui_su_map', None, None] + [f'ui_su_{k}' for k in ('card', 'cardon', 'btn', 'btnon')], 'زينة لوحة الأوامر'),
 'us_vehicles_all': (5, veh('us', ['tank', 'lynx', 'sniper', 'guided', 'arty', 'scout', 'caru', 'miner', 'mcu', 'repair', 'hauler', 'heli', 'fighter', 'bomber']), 'مركبات الأمريكيين كلها'),
 'su_vehicles_all': (5, veh('su', ['tank', 'react', 'quad', 'siege', 'arty', 'scout', 'cars', 'miner', 'mcu', 'repair', 'hauler', 'heli', 'fighter', 'bomber']), 'مركبات السوفييت كلها'),
 'su_buildings_a': (3, ['su_' + k for k in ('hq', 'barracks', 'power', 'depot', 'smelter', 'factory', 'radar')] + ['+us_hq', '+us_factory'], 'مباني السوفييت 1'),
 'su_buildings_b': (3, ['su_' + k for k in ('lab', 'helipad', 'airfield', 'tower', 'sam', 'expand', 'fob')] + ['+us_hq', '+us_factory'], 'مباني السوفييت 2'),
 'rest_buildings': (3, ['us_expand', 'us_fob', 'n_oil', 'n_house0_2', 'n_house0_3', 'n_house1_3', 'n_house2_2', 'n_house3_3', 'n_house4_2'], 'مبنيان أمريكيان، والبيوت، ومحطة النفط') ,
 'us_last': (3, ['us_expand', 'us_fob', 'n_oil', '+us_hq', '+us_factory', '+us_smelter', '+us_depot', '+us_radar', '+us_airfield'], 'الورشة والقاعدة الأمامية ومحطة النفط') }
ART = json.loads(open(os.path.join(here, '../../art/art.js'), encoding='utf8').read().split('Object.assign(ART, ', 1)[1].rsplit(');', 1)[0]); packs = {}
import base64, io
for id, (n, L, name) in P.items():
    S = 1024; g = S / n; im = Image.new('RGBA', (S, S)); assert len(L) <= n * n, (id, len(L))
    for i, k in enumerate(L):
        if not k: continue
        c = Image.open(io.BytesIO(base64.b64decode(ART[k[1:]]['u'].split(',')[1]))).convert('RGBA') if k[0] == '+' else Image.open(os.path.join(src, I[k]['file'])).convert('RGBA')
        x0, y0, x1, y1 = [round(v) for v in (i % n * g, i // n * g, (i % n + 1) * g, (i // n + 1) * g)]; im.alpha_composite(c.convert('RGBa').resize((x1 - x0, y1 - y0), Image.LANCZOS).convert('RGBA'), (x0, y0))
    im.save(os.path.join(out, id + '.png')); packs[id] = {'n': n, 'name': name, 'cells': [None if not k or k[0] == '+' else k for k in L]}; print(id, len(L), 'cells', round(g), 'px')
json.dump(packs, open(os.path.join(here, 'packs.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
