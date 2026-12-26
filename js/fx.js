// المؤثرات في المنظور الأيزومتري: انفجارات ودخان وشظايا وحطام.
// عرض فقط: تستعمل Math.random ولا تمس حالة المحاكاة، فلا تؤثر في اللعب الجماعي.
// المواضع في مستوى العرض (x, y) والارتفاع h منفصل، فيبقى الظل على الأرض.
const FXC = new Map(), fr = (a, b) => a + Math.random() * (b - a), fxSeed = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const lobes = (g, L, col, k, dx = 0, dy = 0) => { g.fillStyle = col; g.beginPath(); for (const [x, y, r] of L) { const q = Math.max(0, r * k); g.moveTo(x + dx + q, y + dy); g.arc(x + dx, y + dy, q, 0, 6.29); } g.fill(); };
const mixc = (a, b, t) => { const p = hex(a), q = hex(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join()})`; };

// ---------- صور الدخان والنار المرسومة مسبقًا ----------
const TONE = { dark: ['#1d1a18', '#34302d', '#4a4541', '#645e58'], grey: ['#4c4b48', '#73716c', '#918e87', '#aeaaa1'], dust: ['#6e5c40', '#9a835d', '#b9a27a', '#d3c09a'], snow: ['#8c9aa3', '#c3cfd6', '#dfe8ec', '#f6fafb'], steam: ['#8f979a', '#c0c6c7', '#d9dddd', '#f0f2f1'] };
function smokeSpr(v, tone) {
  const k = 's' + v + tone; let s = FXC.get(k); if (s) return s; s = mkc(96, 96); const g = s.getContext('2d'), R1 = fxSeed(v * 977 + 131), T = TONE[tone], L = [[48, 50, 20]];
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + R1() * .5, d = 16 + R1() * 8; L.push([48 + Math.cos(a) * d, 50 + Math.sin(a) * d * .86, 9 + R1() * 8]); }
  lobes(g, L.map(([x, y, r]) => [x, y, r + 1.8]), T[0], 1); lobes(g, L, T[1], 1); g.globalCompositeOperation = 'source-atop'; lobes(g, L, T[2], .8, -2.5, -4); lobes(g, L.filter((q, i) => i % 3 !== 1), T[3], .48, -5, -7.5); g.globalCompositeOperation = 'source-over'; FXC.set(k, s); return s;
}
const FN = 14, FV = 3; // كرة النار: ثلاثة أشكال، ولكل منها 14 إطارًا
function fireSpr(v, i) {
  const k = 'f' + v + '_' + i; let s = FXC.get(k); if (s) return s; s = mkc(150, 150); const g = s.getContext('2d'), R1 = fxSeed(v * 3571 + 97), t = i / (FN - 1), grow = 1 - Math.pow(1 - Math.min(1, t * 1.9), 3), L = [];
  for (let j = 0; j < 13; j++) { const a = j * 2.4 + R1(), d = Math.sqrt(j / 13) * 40 * (.45 + R1() * .75), r = (13 + R1() * 11) * (j ? 1 : 1.3), late = Math.max(0, t - .45), shrink = 1 - late * (.75 + R1() * .9); L.push([75 + Math.cos(a) * d * (grow + late * .5), 80 + Math.sin(a) * d * .82 * grow - t * 15, Math.max(0, r * (.5 + grow * .55) * shrink), R1()]); }
  const sm = Math.min(1, Math.max(0, (t - .42) / .4)), c0 = mixc('#5a1c0c', '#1d1a18', sm), c1 = mixc('#d8421a', '#3a3532', sm), hot = q => Math.max(0, 1 - t / q);
  g.globalAlpha = t > .72 ? 1 - (t - .72) / .3 : 1; lobes(g, L.map(q => [q[0], q[1], q[2] ? q[2] + 2 : 0]), c0, 1); lobes(g, L, c1, 1); g.globalCompositeOperation = 'source-atop';
  if (sm > .3) lobes(g, L, '#575049', .62, -3, -5);
  if (hot(.86)) lobes(g, L.filter(q => q[3] > t - .35), '#ff8324', .5 + .38 * hot(.86), -1, -2); if (hot(.6)) lobes(g, L, '#ffc53d', .3 + .42 * hot(.6), -1.5, -2.5); if (hot(.32)) lobes(g, L, '#fff5cc', .2 + .5 * hot(.32), -1, -2);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; FXC.set(k, s); return s;
}
function glowSpr(c) { const k = 'g' + c; let s = FXC.get(k); if (s) return s; s = mkc(128, 128); const g = s.getContext('2d'), G = g.createRadialGradient(64, 64, 0, 64, 64, 64), p = hex(c).join(); G.addColorStop(0, `rgba(${p},1)`); G.addColorStop(.35, `rgba(${p},.42)`); G.addColorStop(1, `rgba(${p},0)`); g.fillStyle = G; g.fillRect(0, 0, 128, 128); FXC.set(k, s); return s; }
function burnSpr(v) { // بقعة محترقة غير منتظمة الحواف
  const k = 'b' + v; let s = FXC.get(k); if (s) return s; s = mkc(160, 160); const g = s.getContext('2d'), R1 = fxSeed(v * 613 + 41); g.filter = 'blur(3px)'; const L = [[80, 80, 34]]; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28, d = 26 + R1() * 24; L.push([80 + Math.cos(a) * d, 80 + Math.sin(a) * d, 6 + R1() * 12]); } lobes(g, L, 'rgba(34,28,22,.5)', 1); lobes(g, L, 'rgba(20,16,13,.5)', .62); g.filter = 'none';
  g.strokeStyle = 'rgba(22,18,14,.4)'; g.lineWidth = 2; for (let i = 0; i < 11; i++) { const a = R1() * 6.28, d = 30 + R1() * 16, e = d + 8 + R1() * 18; g.beginPath(); g.moveTo(80 + Math.cos(a) * d, 80 + Math.sin(a) * d); g.lineTo(80 + Math.cos(a) * e, 80 + Math.sin(a) * e); g.stroke(); } FXC.set(k, s); return s;
}
function fxPrebake() { for (let v = 0; v < FV; v++) for (let i = 0; i < FN; i++) bakeSoon(() => fireSpr(v, i)); for (let v = 0; v < 6; v++) for (const t of ['dark', 'grey', 'dust']) bakeSoon(() => smokeSpr(v, t)); }
const spr = (c, s, x, y, w, a = 1, rot = 0, sy = 1) => { if (a <= 0 || w <= 0) return; c.globalAlpha = a > 1 ? 1 : a; if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(s, -w / 2, -w / 2 * sy, w, w * sy); c.restore(); } else c.drawImage(s, x - w / 2, y - w / 2 * sy, w, w * sy); c.globalAlpha = 1; };
// تُستدعى من drawFx للأنواع القديمة: دخان وحرائق المباني المتضررة وغيرها
function softFx(c, f, q) { f.v ??= Math.random() * 6 | 0; if (f.k === 'smoke') spr(c, smokeSpr(f.v, f.r > 7 ? 'dark' : 'grey'), f.x, f.y, f.r * (2.1 - q) * 2.3, Math.min(.72, q * 1.1)); else if (f.k === 'dust') spr(c, smokeSpr(f.v, 'dust'), f.x, f.y, f.r * (2 - q) * 2.3, q * .7); else spr(c, fireSpr(f.v % FV, Math.min(FN - 1, (1 - q) * FN | 0)), f.x, f.y, f.r * 4.2); }

// ---------- قائمة المؤثرات ----------
R.fz = []; R.wr = []; R.bref = new Map();
let fxSlow = 1 / 60; // متوسط زمن الإطار: الجهاز البطيء يرسم مؤثرات أقل
const fxCap = () => fxSlow > 1 / 26 ? 170 : fxSlow > 1 / 40 ? 300 : 520;
const Z = f => { if (R.fz.length < fxCap() || f.k === 'crash' || f.k === 'fold') { f.m = f.l; R.fz.push(f); } };
const onScr = (x, y) => { const m = R.cam; return x > m.x - 80 && y > m.y - 80 && x < m.x + R.w / m.z + 80 && y < m.y + R.h / m.z + 80; };
const quake = (x, y, v) => { if (onScr(x, y)) R.shake = Math.min(.62, Math.max(0, R.shake) + v); };
const smoke = (x, y, h, r, l, tone = 'dark', o = {}) => Z({ k: 'puff', x, y, h, r, l, tone, v: Math.random() * 6 | 0, vx: fr(-7, 7), vy: 0, vh: fr(16, 30), a: .85, ...o });
const groundTone = () => W.map.def.snow ? 'snow' : 'dust';
const MAT = { metal: ['#5a6064', '#3f4447', '#7a8185', '#2e3234'], conc: ['#a8a294', '#8b8678', '#c2bcab', '#6f6b61'], brick: ['#a45a3f', '#8a4a35', '#b98a6a', '#cdbd9c'], wood: ['#8a6239', '#6e4c2b', '#a57b4b', '#54391f'], dirt: ['#5d4a30', '#7a6340', '#463722', '#8d7650'], ice: ['#dfe8ec', '#c3cfd6', '#f6fafb', '#9fb0ba'] };
function chunks(x, y, h, n, mat, pow, col) {
  if (R.fz.length > fxCap() * .7) n >>= 1; if (fxCap() < 200) n >>= 1; const M = MAT[mat]; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = fr(.25, 1) * pow, big = mat === 'dirt' || mat === 'ice' ? fr(1.2, 3) : fr(1.8, 5); Z({ k: 'bit', x, y, h: h + fr(0, 6), vx: Math.cos(a) * v, vy: Math.sin(a) * v * .5, vh: fr(.6, 1.5) * pow, r: big, asp: mat === 'wood' ? fr(2.2, 3.6) : fr(.6, 1.6), rot: Math.random() * 6, vr: fr(-11, 11), col: col && Math.random() < .3 ? col : M[Math.random() * 4 | 0], l: fr(1, 1.9), hot: mat === 'metal' && Math.random() < .28 }); }
}
function sparks(x, y, h, n, pow) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = fr(.4, 1) * pow; Z({ k: 'spk', x, y, h, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6, vh: fr(.1, 1.1) * pow, l: fr(.18, .5) }); } }
function boom(x, y, h, s, o = {}) { // s: الحجم، 1 = دبابة
  const d = o.d || 0; Z({ k: 'glow', x, y, h, r: 46 * s, l: .14, d }); Z({ k: 'ball', x, y, h: h + 5 * s, r: 48 * s, l: .5 + .2 * s, v: Math.random() * FV | 0, d, fl: Math.random() < .5 });
  if (s > .8) for (let i = 0; i < 2 + (s > 1.2 ? 2 : 0); i++) Z({ k: 'ball', x: x + fr(-15, 15) * s, y: y + fr(-7, 7) * s, h: h + fr(2, 14) * s, r: fr(20, 31) * s, l: .55, v: Math.random() * FV | 0, d: d + fr(.05, .2), fl: Math.random() < .5 });
  if (s > .9 && h < 14) Z({ k: 'ring', x, y, h: 0, r: 58 * s, l: .34, d });
  if (R.fz.length < fxCap() * .8) for (let i = 0; i < 2 + s * 3; i++) smoke(x + fr(-9, 9) * s, y + fr(-4, 4) * s, h + fr(8, 18) * s, fr(5, 8) * s, fr(.9, 1.7) + s * .3, 'dark', { d: d + fr(.3, .52) });
  sparks(x, y, h + 4, 4 + s * 6 | 0, 150 + 60 * s);
}
function dustRing(x, y, n, r, pow, l) { const t = groundTone(); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + fr(0, .4); Z({ k: 'puff', x: x + Math.cos(a) * r * .8, y: y + Math.sin(a) * r * .4, h: 3, d: .1, vx: Math.cos(a) * pow, vy: Math.sin(a) * pow * .5, vh: fr(3, 9), r: fr(8, 13), l: l * fr(.7, 1.2), tone: t, v: Math.random() * 6 | 0, a: .72, drag: 1 }); } }

// ---------- الحطام ----------
function charred(w, h, draw) { const q = 2.4, s = mkc(w * q, h * q), g = s.getContext('2d'); s.W = w; s.H = h; g.scale(q, q); g.translate(w / 2, h / 2); g.save(); draw(g); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(24,19,16,.66)'; g.fillRect(0, 0, s.width, s.height); for (let i = 0; i < 16; i++) { g.fillStyle = i % 4 ? 'rgba(12,10,9,.4)' : 'rgba(140,78,44,.3)'; g.beginPath(); g.arc(fr(.2, .8) * s.width, fr(.2, .8) * s.height, fr(3, 11), 0, 6.29); g.fill(); } g.globalCompositeOperation = 'source-over'; return s; }
const husk = (k, a, land) => ({ k, id: 1, x: 0, y: 0, rx: 0, ry: 0, a, t: a + (land ? 0 : fr(-1.1, 1.1)), hp: 1, max: 1, mv: 0, cd: 0, tg: 0, load: 0, val: 0, lm: 1e9, land: 1 });
function wreck(X, Y, k, a, p, air) { // X وY على خريطة اللعبة
  const [x, y] = PV(X, Y), s = charred(120, 110, g => { g.rotate(air ? .16 : fr(-.07, .07)); unitIso(g, husk(k, a, air), p.fac, p.col); }); R.wr.push({ x, y, z: X + Y, s, l: 17, m: 17, burn: 8 }); if (R.wr.length > 26) R.wr.shift();
}
function rubble(X, Y, w, h, house) {
  const m = new Mesh(), P = MAT[house ? 'brick' : 'conc'], n = w * h * 4 + 5, A = w * 15, B = h * 15; for (let i = 0; i < n; i++) { const x = fr(-A, A - 6), y = fr(-B, B - 6), e = 1 - Math.max(Math.abs(x) / A, Math.abs(y) / B), q = fr(4, 12); m.box(x, y, 0, q * fr(.6, 1.4), q * fr(.5, 1.2), 1.5 + e * fr(3, 15), dark(i % 4 ? P[i % 4] : MAT.metal[i % 3], fr(0, .28))); } for (let i = 0; i < w + h; i++) m.box(fr(-A, A - 20), fr(-B, B - 4), 2, house ? fr(14, 26) : fr(10, 24), 1.8, 1.8 + fr(0, 5), house ? '#4c3823' : '#4a4f52');
  const s = inked(() => bake(m, w * 40 + 30, h * 40 + 30), 3), [x, y] = PV(X, Y); R.wr.push({ x, y, z: X + Y - 30, X, Y, w, h, s, l: 34, m: 34, burn: 15, wide: (w + h) * 9 }); if (R.wr.length > 26) R.wr.shift();
}
function wreckItems(add) { for (const q of R.wr) if (onScr(q.x, q.y)) add(q.z, () => { const c = R.c; c.globalAlpha = Math.min(1, q.l / 3); put(c, q.s, q.x, q.y); c.globalAlpha = 1; }); for (const q of R.fz) if (q.k === 'fold' && !(q.d > 0)) add(q.z, () => { const c = R.c, t = 1 - q.l / q.m, s = q.s, cut = s.H * .62 * t * t, k = s.height / s.H, bot = s.H / 2 + q.foot; c.drawImage(s, 0, 0, s.width, (bot - cut) * k, q.x - s.W / 2 + Math.sin(R.time * 70) * 1.4, q.y - s.H / 2 + cut, s.W, bot - cut); }); }
const bldWas = bldIso; bldIso = (c, b, f, col) => { R.bref.set(b.x + ',' + b.y, b); bldWas(c, b, f, col); };

// ---------- الأحداث ----------
const evWas = addFx; addFx = function (e) {
  if (!ISO || !['shot', 'hit', 'die', 'bridge', 'plate'].includes(e.t)) return evWas(e); if (e.t === 'bridge') syncBridges(); if (!isVis(e.x, e.y)) return; const [x, y] = PV(e.x, e.y);
  if (e.t === 'shot') { const h = 9 + (UNITS[e.k] ? liftOf({ k: e.k }) : 14), a = va(e.a), big = { blast: 1.7, siege: 2, shell: 1.25, rocket: 1, seeker: 1, sam: 1.1 }[e.w] || .5; Z({ k: 'muz', x, y, h, a, r: 15 * big, l: big > .6 ? .1 : .06 }); if (big > .6) { Z({ k: 'glow', x, y, h, r: 26 * big, l: .09 }); for (let i = 0; i < 2 + big; i++) smoke(x + Math.cos(a) * i * 6, y + Math.sin(a) * i * 6, h, fr(2.5, 4.5) * big, fr(.4, .8), 'grey', { vx: Math.cos(a) * 26, vy: Math.sin(a) * 26, vh: 9, a: .55 }); if (big > 1.5) { dustRing(x, y, 6, 14, 34, .7); quake(x, y, .06); } } return; }
  if (e.t === 'plate') { sparks(x, y, 9, 12, 190); Z({ k: 'glow', x, y, h: 9, r: 30, l: .1 }); return; }
  if (e.t === 'hit') { const h = e.tk ? liftOf({ k: e.tk }) * (FLY[e.tk] || UNITS[e.tk].haul ? 1 : 1.7) : 0, j = e.tk === 'airship' ? 40 : 7, X = x + fr(-j, j), Y = y + fr(-j, j) * .5, up = h || 7;
    if (['bullet', 'tower', 'flak', 'aagun'].includes(e.w)) { if (e.w === 'flak' && h) { smoke(X, Y, up, 6, .8, 'dark', { vh: 2 }); Z({ k: 'ball', x: X, y: Y, h: up, r: 20, l: .26, v: Math.random() * FV | 0 }); } else { sparks(X, Y, up, 3, 90); if (!h && Math.random() < .5) smoke(X, Y, 3, 2.6, .4, groundTone(), { a: .6, vh: 12 }); } return; }
    const s = { blast: .95, siege: 1.25, shell: .5, rocket: .58, seeker: .6, sam: .6, aam: .55 }[e.w] || .5; boom(X, Y, up, s); if (e.big) { scorch(x, y, 34); chunks(X, Y, 2, 12, W.map.def.snow ? 'ice' : 'dirt', 95); dustRing(X, Y, 7, 18, 46, .8); quake(x, y, .12); } else if (!h) chunks(X, Y, 3, 3, 'dirt', 60); return; }
  if (e.t === 'bridge') { if (e.down) { for (let i = 0; i < 6; i++) boom(x + fr(-55, 55), y + fr(-28, 28), 4, fr(.8, 1.3), { d: i * .09 }); chunks(x, y, 6, 26, 'wood', 130); for (let i = 0; i < 10; i++) smoke(x + fr(-50, 50), y + fr(-25, 25), 0, fr(8, 13), fr(.8, 1.4), 'steam', { d: fr(.25, .6), vh: 34 }); quake(x, y, .5); } return; }
  // تدمير
  const p = G.players[e.o] || NEU;
  if (e.b) { const b = R.bref.get(e.x + ',' + e.y), hs = e.k === 'house', S = e.w * 16 + e.h * 16, q = e.w * e.h; R.bref.delete(e.x + ',' + e.y);
    if (e.quiet) { dustRing(x, y, 12, S * .6, 40, 1); for (let i = 0; i < 6; i++) smoke(x + fr(-S, S) * .4, y + fr(-S, S) * .2, fr(4, 20), fr(8, 12), fr(.7, 1.2), groundTone()); return; }
    if (b && b.done >= 1) { const s = hs ? house3(b.w, b.h, b.id % 4, W.map.def.snow, false, b.st || 0) : bld3(b.k, p.fac, p.col); Z({ k: 'fold', x, y, h: 0, z: e.x + e.y, s, foot: (e.w + e.h) * 32 * IB / 2 + 2, l: .72, d: 0 }); }
    for (let i = 0; i < 2 + q; i++) { const [a, c] = PV(e.x + fr(-.4, .4) * e.w * 32, e.y + fr(-.4, .4) * e.h * 32); boom(a, c, fr(4, 30), fr(.6, 1.05), { d: i * .08 }); } boom(x, y, 12, 1 + q * .07, { d: .34 }); chunks(x, y, 18, 10 + q * 2, hs ? 'brick' : 'conc', 135, hs ? null : p.col); chunks(x, y, 22, 6 + q, hs ? 'wood' : 'metal', 160); R.late = R.late || []; R.late.push({ t: .5, f: () => { dustRing(x, y, 14 + q, S * .8, 74, 1.7); rubble(e.x, e.y, e.w, e.h, hs); } }); scorch(x, y, e.w * 30); quake(x, y, .28 + q * .025); return; }
  if (e.k === 'airship') return evWas(e);
  if (e.air) { const h = liftOf({ k: e.k }) * (FLY[e.k] || UNITS[e.k].haul ? 1 : 1.7); boom(x, y, h, .7); chunks(x, y, h, 6, 'metal', 90, p.col); Z({ k: 'crash', X: e.x, Y: e.y, x, y, h, up: h, a: e.a, u: e.k, p, l: .85 + h * .003, spin: Math.random() < .5 ? -5 : 5 }); return; }
  if (UNITS[e.k].cat !== 'inf') { const big = UNITS[e.k].r > 15 ? 1.25 : 1; boom(x, y, 7, big); chunks(x, y, 9, 9, 'metal', 125, p.col); dustRing(x, y, 6, 16, 40, .8); scorch(x, y, 34); wreck(e.x, e.y, e.k, e.a, p); quake(x, y, .13 * big); return; }
  for (let i = 0; i < 3; i++) smoke(x + fr(-5, 5), y + fr(-3, 3), 4, fr(3, 5), fr(.4, .7), groundTone(), { a: .6 });
};
const scWas = scorch; scorch = (x, y, r) => { if (!ISO) return scWas(x, y, r); const near = (R.sc = R.sc || []).filter(q => Math.hypot(q[0] - x, (q[1] - y) * 2) < 40).length; if (near > 1) return; R.sc.push([x, y]); if (R.sc.length > 300) R.sc.shift(); const S = LAND.S, s = burnSpr(Math.random() * 4 | 0), a = Math.random() * 6.28; r *= 1.25; eachTile(x - r, y - r / 2, x + r, y + r / 2, (i, j) => { const t = LAND.tiles.get(i + ',' + j); if (!t) return; const c = t.getContext('2d'); c.save(); c.setTransform(S, 0, 0, S * .5, x * S - i * TS + 1, y * S - j * TS + 1); c.rotate(a); c.globalAlpha = near ? .4 : .8; c.drawImage(s, -r, -r, r * 2, r * 2); c.restore(); }); };

// ---------- التحديث والرسم ----------
function fxStep(dt) {
  if (dt > 0 && dt < .3) fxSlow += (dt - fxSlow) * .03;
  if (R.late) R.late = R.late.filter(q => (q.t -= dt) > 0 || (q.f(), false));
  R.wr = R.wr.filter(q => { q.l -= dt; if (q.w && G.blds.some(b => Math.abs(b.x - q.X) < (b.w + q.w) * 16 && Math.abs(b.y - q.Y) < (b.h + q.h) * 16)) q.l = Math.min(q.l, .3); if (q.burn > 0 && onScr(q.x, q.y)) { q.burn -= dt; const w = q.wide || 8; if (Math.random() < dt * (q.wide ? 7 : 6)) smoke(q.x + fr(-w, w) * .6, q.y + fr(-w, w) * .2, fr(6, 14), fr(4, 7) * (q.wide ? 1.35 : 1), fr(1.3, 2.3), 'dark', { a: .7 * Math.min(1, q.burn / 3 + .25) }); if (q.burn > 3 && Math.random() < dt * (q.wide ? 6 : 4)) Z({ k: 'ball', x: q.x + fr(-w, w) * .6, y: q.y + fr(-w, w) * .25, h: fr(4, 10), r: fr(12, 20), l: fr(.4, .6), v: Math.random() * FV | 0 }); } return q.l > 0; });
  for (const u of G.units) if (UNITS[u.k].cat === 'veh' && u.hp < u.max * .4 && Math.random() < dt * 5 && (u.o === ME || isVis(u.x, u.y))) { const [x, y] = PV(u.rx ?? u.x, u.ry ?? u.y); if (onScr(x, y)) smoke(x + fr(-4, 4), y, 12, fr(2.5, 4.5), fr(.7, 1.2), 'dark', { a: .65 }); }
}
function fxLow(c) { for (const f of R.fz) { if (f.d > 0) continue; const q = f.l / f.m; if (f.k === 'ring') { const t = 1 - q, r = f.r * (1 - (1 - t) ** 2.4); c.strokeStyle = `rgba(255,232,190,${q * .75})`; c.lineWidth = 1 + 6 * q; c.beginPath(); c.ellipse(f.x, f.y, r, r / 2, 0, 0, 6.29); c.stroke(); } else if (f.k === 'glow' && f.h < 40) { c.globalCompositeOperation = 'lighter'; spr(c, glowSpr('#ff9a3c'), f.x, f.y, f.r * 2.4, q * .32, 0, .5); c.globalCompositeOperation = 'source-over'; } else if (f.k === 'bit' && f.h > 1.5) { c.fillStyle = 'rgba(12,18,20,.3)'; c.beginPath(); c.ellipse(f.x + f.h * .3, f.y + f.h * .1, f.r, f.r * .5, 0, 0, 6.29); c.fill(); } else if (f.k === 'crash') { c.fillStyle = 'rgba(12,18,20,.3)'; c.beginPath(); c.ellipse(f.x, f.y, 26, 11, 0, 0, 6.29); c.fill(); } } }
const dfWas = drawFx; drawFx = function (c, dt) {
  dfWas(c, dt); if (!ISO) return; const L = R.fz, next = []; R.fz = [];
  for (const f of L) {
    if (f.d > 0) { f.d -= dt; next.push(f); continue; } f.l -= dt; const q = Math.max(0, f.l / f.m), y = f.y - f.h;
    if (f.k === 'puff') { f.x += f.vx * dt; f.y += f.vy * dt; f.h += f.vh * dt; const g = 1 - dt * (f.drag ? 2.4 : 1.1); f.vx *= g; f.vy *= g; f.vh *= 1 - dt * .5; spr(c, smokeSpr(f.v, f.tone), f.x, y, f.r * (3.4 - q * 1.7) * 1.25, f.a * Math.min(1, q * 1.7) * Math.min(1, (1 - q) * 9 + .35)); }
    else if (f.k === 'ball') { const s = fireSpr(f.v, Math.min(FN - 1, (1 - q) * FN | 0)), w = f.r * 1.75; if (f.fl) { c.save(); c.translate(f.x, y); c.scale(-1, 1); c.drawImage(s, -w / 2, -w / 2, w, w); c.restore(); } else c.drawImage(s, f.x - w / 2, y - w / 2, w, w); }
    else if (f.k === 'glow') { c.globalCompositeOperation = 'lighter'; spr(c, glowSpr('#ffcf7a'), f.x, y, f.r * 2, q * .6); c.globalCompositeOperation = 'source-over'; }
    else if (f.k === 'muz') { const r = f.r * (.7 + q * .5); c.save(); c.translate(f.x, y); c.rotate(f.a); for (const [k, col] of [[1, '#c8501c'], [.8, '#ffb03a'], [.5, '#fff3c4']]) poly(c, [[-r * .2 * k, 0], [r * .25, -r * .34 * k], [r * .5, -r * .14 * k], [r * 1.35 * k, 0], [r * .5, r * .14 * k], [r * .25, r * .34 * k]], col); c.restore(); }
    else if (f.k === 'spk') { const x0 = f.x, y0 = y; f.x += f.vx * dt; f.y += f.vy * dt; f.vh -= 300 * dt; f.h = Math.max(0, f.h + f.vh * dt); c.strokeStyle = q > .5 ? '#fff1b8' : '#ffa03c'; c.globalAlpha = Math.min(1, q * 2); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0 - f.vx * .022, y0 - f.vy * .022 + f.vh * .022); c.lineTo(f.x, f.y - f.h); c.stroke(); c.globalAlpha = 1; }
    else if (f.k === 'bit') { if (f.h > 0 || f.vh > 0) { f.x += f.vx * dt; f.y += f.vy * dt; f.vh -= 330 * dt; f.h += f.vh * dt; f.rot += f.vr * dt; if (f.h <= 0) { f.h = 0; if (Math.abs(f.vh) > 45) { f.vh *= -.34; f.vx *= .5; f.vy *= .5; f.vr *= .5; } else f.vh = 0; } if (f.hot && f.l > .8 && Math.random() < dt * 16) smoke(f.x, f.y, f.h, 1.8, .5, 'dark', { a: .6, vh: 5 }); }
      c.save(); c.globalAlpha = Math.min(1, f.l * 2.2); c.translate(f.x, f.y - f.h); c.rotate(f.rot); const w = f.r * f.asp, h = f.r; c.fillStyle = '#17130f'; c.fillRect(-w / 2 - .7, -h / 2 - .7, w + 1.4, h + 1.4); c.fillStyle = f.col; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(-w / 2, -h / 2, w, h * .38); if (f.hot && q > .45) { c.fillStyle = 'rgba(255,140,50,.75)'; c.fillRect(-w / 2, -h / 2, w * .5, h); } c.restore(); }
    else if (f.k === 'crash') { const t = 1 - q; f.h = f.up * (1 - t * t); f.X += Math.cos(f.a) * 34 * dt; f.Y += Math.sin(f.a) * 34 * dt; [f.x, f.y] = PV(f.X, f.Y); const a = f.a + f.spin * t * t; if (FLY[f.u]) put(c, fly3(f.u, f.p.fac, f.p.col, a), f.x, f.y - f.h); else { c.save(); c.translate(f.x, f.y - f.h); unitIso(c, husk(f.u, a, 1), f.p.fac, f.p.col); c.restore(); } if (Math.random() < dt * 34) smoke(f.x, f.y, f.h + 8, fr(4, 7), fr(.8, 1.4), 'dark', { vh: 8 }); if (Math.random() < dt * 14) Z({ k: 'ball', x: f.x + fr(-6, 6), y: f.y, h: f.h + 6, r: fr(13, 20), l: .35, v: Math.random() * FV | 0 });
      if (f.l <= 0) { boom(f.x, f.y, 5, 1.1); chunks(f.x, f.y, 6, 9, 'metal', 125, f.p.col); dustRing(f.x, f.y, 7, 18, 44, .9); scorch(f.x, f.y, 34); quake(f.x, f.y, .14); if (!FLY[f.u]) wreck(f.X, f.Y, f.u, a, f.p, 1); } }
    if (f.l > 0) next.push(f);
  }
  c.globalAlpha = 1; R.fz = next.concat(R.fz);
};
{ const old = initRender; initRender = () => { R.fz = []; R.wr = []; R.late = []; R.sc = []; R.bref = new Map(); old(); if (ISO) fxPrebake(); }; }
