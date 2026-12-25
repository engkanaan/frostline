// يصدّر رسوم اللعبة صورًا شفافة كبيرة. التشغيل: node tools/art/export.js <مجلد الإخراج>   (يحتاج playwright وChrome)
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..'), out = process.argv[2];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' }), p = await b.newPage(); p.on('pageerror', e => { console.error(e.message); process.exit(1); }); await p.route(/googleapis/, r => r.abort()); await p.goto('file://' + path.join(root, 'index.html'));
  const R = await p.evaluate(() => {
    const items = [], COL = { us: '#2f7cc4', su: '#cf3f31', n: '#c9cfc6' }, crop = cv => { const g = cv.getContext('2d'), W = cv.width, H = cv.height, D = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (D[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1 - x0 + 1, y1 - y0 + 1]; };
    // كل صورة في مربع 512؛ k معامل التكبير ونقطة الأصل محفوظان لإرجاعها إلى مكانها
    const add = (key, name, kind, cv, ss) => { const [x, y, w, h] = crop(cv), k = Math.min(448 / w, 448 / h), o = mkc(512, 512), g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, x, y, w, h, 256 - w * k / 2, 256 - h * k / 2, w * k, h * k); items.push({ key, name, kind, scale: +(k * ss).toFixed(4), ox: +(256 + (cv.width / 2 - x - w / 2) * k).toFixed(2), oy: +(256 + (cv.height / 2 - y - h / 2) * k).toFixed(2), url: o.toDataURL('image/png'), cv: o }); };
    const flat = (w, h, draw) => { const s = 14, cv = mkc(w * s, h * s), c = cv.getContext('2d'); c.scale(s, s); c.translate(w / 2, h / 2); c.lineJoin = 'round'; draw(c); return [cv, s]; }, SS0 = B3.SS;
    for (const f of ['us', 'su']) {
      const F = FACTIONS[f], h = mix(HULL[f], COL[f], .06);
      for (const k in UNITS) { const u = UNITS[k]; if (u.cat === 'inf' || u.fac && u.fac !== f || !F.units[k]) continue; const n = F.units[k];
        if (FLY[k]) { B3.SS = 6; const m = new Mesh(); FLY[k].make(m, f, COL[f]); add(`${f}_${k}`, n, 'big', bake(m, FLY[k].w, FLY[k].h, false), 6); continue; }
        add(`${f}_${k}_body`, n + (TUR[k] ? ' - الجسم' : ''), 'veh', ...flat(76, 70, c => BODY[k](c, f, COL[f], h))); if (TUR[k]) add(`${f}_${k}_turret`, n + ' - البرج', 'veh', ...flat(80, 40, c => TUR[k](c, f, COL[f], h))); }
      B3.SS = 9; for (const k in D3) { if (!BLDS[k] || k === 'oil') continue; const m = new Mesh(); D3[k](m, f, COL[f]); add(`${f}_${k}`, bname(k, f) + (PART[k] ? ' - القاعدة' : ''), 'bld', bake(m, BLDS[k].w * TILE + 60, BLDS[k].h * TILE + 96, false), 9); }
      for (const k in COUNT) { manB = 0; const cv = man3(k, f, COL[f], 1, 0, false, 0); add(`${f}_${k}`, F.units[k], 'inf', cv, 3); }
    }
    B3.SS = 9; { const m = new Mesh(); D3.oil(m, 'us', COL.n); add('n_oil', 'محطة نفط - القاعدة', 'neu', bake(m, 124, 160, false), 9); }
    const real = bake; bake = (m, w, h) => real(m, w, h, false); [['بيت صغير', 2, 2, 0, 0], ['بيت كبير', 3, 2, 1, 0], ['عمارة', 3, 2, 0, 1], ['متجر', 2, 2, 1, 2], ['حظيرة', 3, 2, 0, 3], ['طاحونة - بلا مراوح', 2, 2, 0, 4]].forEach(([n, w, h, v, st], i) => add(`n_house${st}_${w}`, n, 'neu', house3(w, h, v, false, false, st), 9)); bake = real; B3.SS = SS0;
    { const o = [B3.kx, B3.SS]; B3.kx = .12; B3.SS = 9; for (const [k, n] of [['gold', 'ذهب'], ['gem', 'جواهر'], ['dia', 'ألماس']]) { for (let v = 0; v < 4; v++) add(`n_${k}_${v}`, `${n} ${v + 1}`, 'ore', bake(lodeMesh(k, v, 3), 64, 60, false), 9); add(`n_${k}_low`, `${n} - بقايا`, 'ore', bake(lodeMesh(k, 1, 1), 64, 60, false), 9); } [B3.kx, B3.SS] = o; }
    for (const f of ['us', 'su']) for (const [k, n] of [['card', 'بطاقة'], ['cardon', 'بطاقة مختارة'], ['map', 'إطار الخريطة'], ['btn', 'زر'], ['btnon', 'زر مضغوط']]) add(`ui_${f}_${k}`, `${n} ${f === 'us' ? 'أمريكي' : 'سوفييتي'}`, 'ui', SKINS[k](f), 1);
    // لوحات 2×2 بحجم 1024: تناسب التنزيل المجاني، وتحافظ على أسلوب واحد
    const by = q => items.filter(q), sheets = [], put4 = (id, name, kind, L) => { const cv = mkc(1024, 1024), g = cv.getContext('2d'); L.forEach((it, i) => it && g.drawImage(it.cv, i % 2 * 512, (i / 2 | 0) * 512)); sheets.push({ id, name, kind, cells: L.map(i => i ? { key: i.key, name: i.name, scale: i.scale, ox: i.ox, oy: i.oy } : null), url: cv.toDataURL('image/png') }); };
    for (const f of ['us', 'su']) { const N = f === 'us' ? 'الأمريكيون' : 'السوفييت', B = by(i => i.kind === 'bld' && i.key.startsWith(f)); let n = 0; for (let i = 0; i < B.length; i += 4) put4(`${f}_buildings_${++n}`, `${N} - مبانٍ ${n}`, 'bld', B.slice(i, i + 4));
      const T = by(i => i.key.startsWith(f) && i.key.endsWith('_turret')).map(t => [items.find(q => q.key === t.key.replace('_turret', '_body')), t]); n = 0; for (let i = 0; i < T.length; i += 2) { const a = T[i], c = T[i + 1]; put4(`${f}_tanks_${++n}`, `${N} - مدرعات ${n}`, 'tur', [a[0], c && c[0], a[1], c && c[1]]); }
      const V = by(i => i.kind === 'veh' && i.key.startsWith(f) && i.key.endsWith('_body') && !items.some(q => q.key === i.key.replace('_body', '_turret'))); n = 0; for (let i = 0; i < V.length; i += 4) put4(`${f}_vehicles_${++n}`, `${N} - عربات وطائرات ${n}`, 'veh', V.slice(i, i + 4)); }
    const Q = by(i => i.kind === 'neu'); put4('n_buildings_1', 'محايد - مبانٍ 1', 'neu', Q.slice(0, 4)); put4('n_buildings_2', 'محايد - مبانٍ 2', 'neu', Q.slice(4, 8));
    return { items: items.map(({ cv, ...i }) => i), sheets };
  });
  const clean = s => s.replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').replace(/ - /g, ' ').trim(), dir = { us: 'الأمريكيون', su: 'السوفييت', n: 'محايد', ui: 'لوحة الأوامر' }, save = (f, u) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); };
  for (const i of R.items) { i.file = `صور منفردة/${dir[i.key.split('_')[0]]}/${i.key} ${clean(i.name)}.png`; save(path.join(out, i.file), i.url); delete i.url; } for (const s of R.sheets) { s.file = `لوحات/${s.id} ${clean(s.name)}.png`; save(path.join(out, s.file), s.url); delete s.url; }
  fs.writeFileSync(path.join(__dirname, 'manifest.json'), JSON.stringify(R, null, 1)); console.log('items', R.items.length, 'sheets', R.sheets.map(s => s.id + ':' + s.cells.filter(Boolean).length).join(' ')); await b.close();
})();
