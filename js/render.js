// الرسم: كل الأشكال مرسومة بالكود، بلا صور خارجية. الضوء من أعلى اليسار.
const R = { cv: null, c: null, ground: null, fog: null, cam: { x: 0, y: 0, z: 1 }, fx: [], pings: [], flakes: [], w: 0, h: 0, dpr: 1, time: 0, shake: 0 };
const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lite = (c, t) => mix(c, '#ffffff', t), dark = (c, t) => mix(c, '#0c1418', t);

// ---------- التضاريس ----------
function paintGround(map, px) { // px = بكسل لكل مربع
  const { n, t, def } = map, P = def.pal, S = n * px, cv = mkc(S, S), c = cv.getContext('2d'), Q = rng(n * 31 + 7), k = px / 32;
  const lo = mkc(n, n), l = lo.getContext('2d'); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { l.fillStyle = P.g[Q() < .5 ? 0 : Q() < .5 ? 1 : 2]; l.fillRect(x, y, 1, 1); }
  c.fillStyle = P.g[0]; c.fillRect(0, 0, S, S); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.globalAlpha = .55; c.drawImage(lo, 0, 0, S, S); c.globalAlpha = .5; c.drawImage(lo, 0, 0, n / 4, n / 4, 0, 0, S, S); c.globalAlpha = 1;
  const at = (x, y) => x < 0 || y < 0 || x >= n || y >= n ? -1 : t[y * n + x];
  const each = (f, g) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (f(t[y * n + x], x, y)) g(x, y); };
  const blob = (test, r, col, dx = 0, dy = 0) => { // اتحاد دوائر يعطي حوافًا عضوية
    c.fillStyle = col; c.beginPath(); each(test, (x, y) => { const X = (x + .5) * px + dx * k, Y = (y + .5) * px + dy * k, j = r + ((x * 7 + y * 13) % 5) * .02; c.moveTo(X + j * px, Y); c.arc(X, Y, j * px, 0, 6.29); if (test(at(x + 1, y), x + 1, y)) c.rect(X, Y - r * px, px, 2 * r * px); if (test(at(x, y + 1), x, y + 1)) c.rect(X - r * px, Y, 2 * r * px, px); if (test(at(x + 1, y), x + 1, y) && test(at(x, y + 1), x, y + 1) && test(at(x + 1, y + 1), x + 1, y + 1)) c.rect(X, Y, px, px); }); c.fill();
  };
  if (px > 12) for (let i = 0; i < n * n * 1.6; i++) { c.fillStyle = Q() < .5 ? lite(P.g[1], .25) : dark(P.g[2], .2); c.globalAlpha = .35; const x = Q() * S, y = Q() * S; c.fillRect(x, y, (1 + Q() * 3) * k, (1 + Q() * 2) * k); } c.globalAlpha = 1;
  const wet = v => v === T.WATER || v === T.BRIDGE;
  blob(v => v === T.ROAD, .82, dark(P.road, .12)); blob(v => v === T.ROAD, .72, P.road);
  blob(wet, .98, P.shore); blob(wet, .76, P.water); blob((v, x, y) => wet(v) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => { const q = at(x + a, y + b); return q === -1 || wet(q); }), .55, P.deep);
  if (px > 12) { c.strokeStyle = lite(P.water, .45); c.lineWidth = 1.5 * k; c.globalAlpha = .5; each(v => v === T.WATER, (x, y) => { if (Q() < .22) { const X = x * px + Q() * 12 * k, Y = (y + Q()) * px; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + 6 * k, Y - 3 * k, X + 13 * k, Y); c.stroke(); } }); c.globalAlpha = 1; }
  // جسور
  each(v => v === T.BRIDGE, (x, y) => { const h = [T.ROAD, T.BRIDGE].includes(at(x - 1, y)) && [T.ROAD, T.BRIDGE].includes(at(x + 1, y)); c.fillStyle = '#6d5a43'; c.fillRect(x * px - k, y * px - k, px + 2 * k, px + 2 * k); c.fillStyle = '#a58a66'; for (let i = 0; i < 4; i++) h ? c.fillRect((x + i / 4) * px + k, y * px, px / 4 - 2 * k, px) : c.fillRect(x * px, (y + i / 4) * px + k, px, px / 4 - 2 * k); });
  // صخور بارتفاع ظاهر
  const rk = v => v === T.ROCK; blob(rk, .74, 'rgba(20,24,28,.28)', 9, 11); blob(rk, .74, dark(P.rock, .3), 0, 3); blob(rk, .72, P.rock, 0, -2); blob(rk, .56, P.rockTop, -1, -9); blob((v, x, y) => rk(v) && rk(at(x, y - 1)) && rk(at(x - 1, y)), .34, lite(P.rockTop, .22), -4, -12);
  // أبنية المدينة
  each((v, x, y) => v === T.BLOCK && at(x - 1, y) !== T.BLOCK && at(x, y - 1) !== T.BLOCK, (x, y) => {
    let w = 1, h = 1; while (at(x + w, y) === T.BLOCK) w++; while (at(x, y + h) === T.BLOCK) h++;
    const X = x * px + 2 * k, Y = y * px + 2 * k, A = w * px - 4 * k, B = h * px - 4 * k, col = ['#8a6b58', '#9b9482', '#71808a', '#7f7466'][(x * 3 + y) % 4], up = 16 * k;
    c.fillStyle = 'rgba(20,24,28,.3)'; c.fillRect(X + 10 * k, Y + 8 * k, A, B); c.fillStyle = dark(col, .45); c.fillRect(X, Y, A, B); c.fillStyle = '#e4cf8f'; for (let i = 0; i < A / (11 * k) - 1; i++) if (Q() < .55) c.fillRect(X + (5 + i * 11) * k, Y + B - 11 * k, 5 * k, 6 * k);
    c.fillStyle = col; c.fillRect(X, Y - up, A, B); c.fillStyle = lite(col, .18); c.fillRect(X, Y - up, A, 3 * k); c.fillRect(X, Y - up, 3 * k, B); c.fillStyle = dark(col, .2); for (let i = 0; i < w * h / 2; i++) c.fillRect(X + (8 + Q() * (A / k - 24)) * k, Y - up + (8 + Q() * (B / k - 24)) * k, 9 * k, 7 * k);
  });
  // أشجار
  each(v => v === T.TREE, (x, y) => { for (let i = 0; i < 2; i++) { const X = (x + .25 + i * .45 + Q() * .15) * px, Y = (y + .35 + Q() * .5) * px, r = (9 + Q() * 5) * k; c.fillStyle = 'rgba(16,24,22,.3)'; c.beginPath(); c.ellipse(X + 6 * k, Y + 6 * k, r, r * .7, 0, 0, 6.29); c.fill(); for (let j = 0; j < 3; j++) { const q = r * (1 - j * .28), Z = Y - j * 7 * k; c.fillStyle = j === 2 ? P.tree[1] : mix(P.tree[0], P.tree[1], j * .25); c.beginPath(); c.moveTo(X - q, Z + 2 * k); c.quadraticCurveTo(X, Z + 7 * k, X + q, Z + 2 * k); c.lineTo(X, Z - 13 * k); c.fill(); } if (def.snow) { c.fillStyle = '#f4f8f8'; c.beginPath(); c.moveTo(X - r * .35, Y - 17 * k); c.lineTo(X, Y - 27 * k); c.lineTo(X + r * .35, Y - 17 * k); c.fill(); } } });
  return cv;
}

// ---------- صور الوحدات (مخزّنة) ----------
const CACHE = new Map(), SS = 3;
function sprite(key, w, h, draw) { let s = CACHE.get(key); if (!s) { s = mkc(w * SS, h * SS); const c = s.getContext('2d'); c.scale(SS, SS); c.translate(w / 2, h / 2); c.lineJoin = 'round'; draw(c); s.W = w; s.H = h; CACHE.set(key, s); } return s; }
const put = (c, s, x, y, a) => { c.save(); c.translate(x, y); if (a) c.rotate(a); c.drawImage(s, -s.W / 2, -s.H / 2, s.W, s.H); c.restore(); };
const rr = (c, x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); };
const poly = (c, p, f) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fillStyle = f; c.fill(); };
const circ = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, 6.29); c.fillStyle = f; c.fill(); };
const HULL = { us: '#8b8f78', su: '#59694c' };
function tracks(c, L, W, w) { for (const s of [-1, 1]) { rr(c, -L / 2, s * W / 2 - w / 2, L, w, 2.5, '#2b2e2e'); c.fillStyle = '#4b4f4d'; for (let i = -L / 2 + 2; i < L / 2 - 1; i += 4) c.fillRect(i, s * W / 2 - w / 2 + 1, 2, w - 2); } }
function wheels(c, L, W, n) { for (const s of [-1, 1]) for (let i = 0; i < n; i++) rr(c, -L / 2 + 3 + i * (L - 13) / (n - 1), s * W / 2 - 2.5, 7, 5, 1.5, '#262a2b'); }
const BODY = {
  tank(c, f, col, h) {
    if (f === 'us') { tracks(c, 36, 23, 7); poly(c, [[-17, -9], [12, -9], [18, -5], [18, 5], [12, 9], [-17, 9]], h); poly(c, [[-17, -9], [12, -9], [18, -5], [-17, -5]], lite(h, .22)); c.fillStyle = col; c.fillRect(-16, -8.5, 5, 17); c.fillStyle = dark(h, .35); for (let i = 0; i < 4; i++) c.fillRect(-10 + i * 2.6, -5, 1.2, 10); }
    else { tracks(c, 38, 25, 8); rr(c, -18, -10, 35, 20, 4, h); poly(c, [[10, -9], [18, -7], [18, 7], [10, 9]], lite(h, .16)); c.fillStyle = lite(h, .2); c.fillRect(-15, -10, 26, 2.5); c.fillStyle = col; c.fillRect(-17, -9, 4, 18); for (const s of [-1, 1]) rr(c, -22, s * 6 - 3, 6, 6, 2, dark(h, .3)); }
  },
  scout(c, f, col, h) { if (f === 'us') { wheels(c, 28, 17, 2); rr(c, -14, -7.5, 28, 15, 3, h); rr(c, 3, -6, 5, 12, 1.5, '#a9c4cc'); c.fillStyle = col; c.fillRect(-13, -7, 5, 14); c.fillStyle = lite(h, .25); c.fillRect(-13, -7.5, 25, 2); } else { wheels(c, 30, 17, 3); poly(c, [[-14, -7], [6, -8], [15, -3], [15, 3], [6, 8], [-14, 7]], h); poly(c, [[-14, -7], [6, -8], [15, -3], [-14, -3.5]], lite(h, .22)); c.fillStyle = col; c.fillRect(-13, -6, 4, 12); } },
  repair(c, f, col, h) { wheels(c, 34, 19, 3); rr(c, -17, -8.5, 34, 17, 3, h); rr(c, 8, -7.5, 9, 15, 2.5, lite(h, .2)); rr(c, 12, -6, 3, 12, 1, '#a9c4cc'); rr(c, -15, -7, 20, 14, 2, '#d9ddd6'); c.fillStyle = col; c.fillRect(-7.5, -5, 4, 10); c.fillRect(-10.5, -2, 10, 4); },
  arty(c, f, col, h) { if (f === 'us') { tracks(c, 36, 23, 7); rr(c, -18, -9, 36, 18, 3, h); c.fillStyle = lite(h, .22); c.fillRect(-17, -9, 34, 2.5); c.fillStyle = col; c.fillRect(11, -8, 4, 16); } else { wheels(c, 38, 21, 4); rr(c, -19, -8, 38, 16, 2.5, h); rr(c, 9, -9, 10, 18, 3, lite(h, .15)); rr(c, 14, -7, 3, 14, 1, '#a9c4cc'); c.fillStyle = col; c.fillRect(9.5, -8.5, 3, 17); } },
  heli(c, f, col, h) { const b = f === 'us' ? '#6f7a74' : '#66735a'; c.fillStyle = dark(b, .2); c.fillRect(-27, -2, 20, 4); poly(c, [[-29, -6], [-24, -6], [-22, 0], [-24, 6], [-29, 6]], b); rr(c, f === 'us' ? -3 : -5, -13, 8, 26, 2, dark(b, .3)); for (const s of [-1, 1]) rr(c, -2, s * 11.5 - 2, 11, 4, 2, '#3a4140'); c.beginPath(); c.ellipse(4, 0, f === 'us' ? 15 : 16, f === 'us' ? 6 : 8, 0, 0, 6.29); c.fillStyle = b; c.fill(); c.beginPath(); c.ellipse(4, -2.5, 12, 2.5, 0, 0, 6.29); c.fillStyle = lite(b, .25); c.fill(); c.beginPath(); c.ellipse(13, 0, 5, 4, 0, 0, 6.29); c.fillStyle = '#9fc6d2'; c.fill(); c.fillStyle = col; c.fillRect(-10, -4, 4, 8); },
};
const TUR = {
  tank(c, f, col, h) { if (f === 'us') { rr(c, 6, -1.7, 22, 3.4, 1, dark(h, .4)); c.fillStyle = dark(h, .55); c.fillRect(24, -2.4, 4, 4.8); poly(c, [[-11, -7], [3, -8], [9, -3], [9, 3], [3, 8], [-11, 7]], lite(h, .1)); poly(c, [[-11, -7], [3, -8], [9, -3], [-11, -3.5]], lite(h, .32)); rr(c, -6, 0, 6, 5, 2, dark(h, .25)); c.fillStyle = col; c.fillRect(-11, -6.5, 3, 13); } else { rr(c, 6, -2.2, 21, 4.4, 1, dark(h, .4)); circ(c, 0, 0, 9.5, dark(h, .15)); circ(c, -.6, -.8, 8.6, lite(h, .1)); circ(c, -2.5, -3, 4, lite(h, .28)); circ(c, -3, 3.5, 2.8, dark(h, .3)); circ(c, 2, 0, 2.6, col); } },
  scout(c, f, col, h) { rr(c, 2, -1.2, 12, 2.4, 1, '#2f3434'); circ(c, 0, 0, 4.6, dark(h, .2)); circ(c, -.6, -.8, 3.4, lite(h, .15)); },
  arty(c, f, col, h) { if (f === 'us') { rr(c, 2, -2, 30, 4, 1, dark(h, .4)); rr(c, 29, -3, 4, 6, 1, dark(h, .55)); rr(c, -13, -8, 18, 16, 3, lite(h, .1)); c.fillStyle = lite(h, .32); c.fillRect(-12, -8, 16, 3); c.fillStyle = col; c.fillRect(-13, -7, 3, 14); } else { rr(c, -14, -8.5, 22, 17, 2, dark(h, .25)); for (let i = 0; i < 4; i++) { rr(c, -13, -7.5 + i * 4, 22, 3, 1.5, lite(h, .2)); circ(c, 8, -6 + i * 4, 1.4, '#20282a'); } } },
};
function infantry(c, u, x, y, f, col, still) {
  const n = Math.max(1, Math.ceil(u.hp / u.max * 3)), cl = f === 'us' ? '#6f7550' : '#7d6a4a', at = u.k === 'at';
  for (let i = 0; i < n; i++) { const a = u.a + 2.1 * i + .5, X = x + Math.cos(a) * 7.5, Y = y + Math.sin(a) * 6.5, b = u.mv ? Math.sin(R.time * 14 + i * 2 + u.id) : 0; c.fillStyle = 'rgba(12,18,20,.28)'; c.beginPath(); c.ellipse(X + 2, Y + 3, 4.6, 2.6, 0, 0, 6.29); c.fill(); c.strokeStyle = '#2c2f2b'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(X - 1.4, Y); c.lineTo(X - 1.4 + b, Y + 3.6); c.moveTo(X + 1.4, Y); c.lineTo(X + 1.4 - b, Y + 3.6); c.stroke(); rr(c, X - 3, Y - 5, 6, 6.6, 2, cl); c.fillStyle = col; c.fillRect(X - 3, Y - 1.6, 6, 1.8); const gx = Math.cos(u.t), gy = Math.sin(u.t) * .8; c.strokeStyle = at ? '#3d4a38' : '#24282a'; c.lineWidth = at && i === 0 ? 3 : 1.5; c.beginPath(); c.moveTo(X - gx * (at ? 4 : 0), Y - 3 - gy * (at ? 4 : 0)); c.lineTo(X + gx * 7.5, Y - 3 + gy * 7.5); c.stroke(); circ(c, X, Y - 6.4, 2.7, f === 'us' ? '#8c9163' : '#5e6b45'); circ(c, X - .8, Y - 7.2, 1, 'rgba(255,255,255,.35)'); }
}
function drawUnit(c, u, x, y, fac, col) {
  if (UNITS[u.k].cat === 'inf') return infantry(c, u, x, y, fac, col);
  const h = HULL[fac], air = u.k === 'heli', key = u.k + fac + col, b = sprite('b' + key, 64, 44, q => BODY[u.k](q, fac, col, h)), lift = air ? 16 : 0;
  c.save(); c.globalAlpha = .26; c.translate(x + (air ? 14 : 3), y + (air ? 18 : 4)); c.rotate(u.a); c.fillStyle = '#0d1416'; c.beginPath(); air ? c.ellipse(0, 0, 18, 8, 0, 0, 6.29) : c.roundRect(-19, -12, 38, 24, 4); c.fill(); c.restore();
  put(c, b, x, y - lift, u.a);
  if (TUR[u.k]) { const rec = u.cd > UNITS[u.k].cd - .12 && u.k !== 'scout' ? 3 : 0; put(c, sprite('t' + key, 72, 32, q => TUR[u.k](q, fac, col, h)), x - Math.cos(u.t) * rec, y - 1 - Math.sin(u.t) * rec, u.t); }
  if (u.k === 'repair') { c.save(); c.translate(x, y); c.rotate(u.t); rr(c, -4, -1.5, 19, 3, 1, '#d8a13a'); circ(c, 15, 0, 2.4, '#3a4140'); c.restore(); }
  if (air) { const ra = R.time * 26 + u.id; c.save(); c.translate(x + Math.cos(u.a) * 3, y - lift - 2 + Math.sin(u.a) * 3); circ(c, 0, 0, 21, 'rgba(225,235,235,.13)'); c.rotate(ra); c.fillStyle = 'rgba(28,34,36,.75)'; c.fillRect(-21, -1.1, 42, 2.2); if (fac === 'su') c.fillRect(-1.1, -21, 2.2, 42); circ(c, 0, 0, 2.4, '#2a3032'); c.restore(); }
}

// ---------- صور المباني ----------
const star = (c, x, y, r, f) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.571 + i * .6283, q = i % 2 ? r * .42 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fillStyle = f; c.fill(); };
function box(c, x, y, w, h, up, col) { c.fillStyle = dark(col, .42); c.fillRect(x, y + h - up, w, up); c.fillStyle = col; c.fillRect(x, y - up, w, h); c.fillStyle = lite(col, .25); c.fillRect(x, y - up, w, 2.5); c.fillRect(x, y - up, 2.5, h); c.fillStyle = dark(col, .14); c.fillRect(x + w - 2.5, y - up + 2.5, 2.5, h - 2.5); }
const pad = (c, W, H) => { rr(c, -W / 2 + 5, -H / 2 + 7, W - 2, H - 2, 5, 'rgba(12,18,20,.3)'); rr(c, -W / 2 + 1, -H / 2 + 1, W - 2, H - 2, 4, '#8c8f88'); rr(c, -W / 2 + 3, -H / 2 + 3, W - 6, H - 6, 3, '#a5a79e'); };
const WALL = { us: '#c3bba2', su: '#a59d8c' };
const BSP = {
  hq(c, f, col) { pad(c, 96, 96); const w = WALL[f]; if (f === 'us') { box(c, -40, -18, 80, 56, 16, w); box(c, -40, -34, 46, 44, 26, lite(w, .12)); c.fillStyle = col; c.fillRect(-37, -57, 40, 7); star(c, -17, -36, 9, '#fff'); box(c, 14, -14, 20, 18, 22, dark(w, .12)); } else { box(c, -42, -14, 84, 52, 16, w); box(c, -24, -34, 48, 50, 30, dark(w, .06)); c.fillStyle = col; c.fillRect(-21, -61, 42, 8); star(c, 0, -37, 10, '#f3cf62'); for (const x of [-36, 28]) box(c, x, -4, 9, 12, 22, dark(w, .15)); } c.fillStyle = '#dfe9d8'; for (let i = 0; i < 7; i++) c.fillRect(-36 + i * 11, 27, 6, 6); c.fillStyle = '#2f3638'; c.fillRect(-6, 26, 12, 12); c.strokeStyle = '#3a4244'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(36, 36); c.lineTo(36, 2); c.stroke(); poly(c, [[36, 2], [22, 5], [36, 11]], col); },
  barracks(c, f, col) { pad(c, 64, 64); const w = WALL[f]; if (f === 'us') { box(c, -26, -14, 52, 36, 10, w); poly(c, [[-28, -26], [28, -26], [28, -8], [-28, -8]], lite(col, .12)); poly(c, [[-28, -8], [28, -8], [28, 12], [-28, 12]], dark(col, .18)); star(c, 0, -17, 6, '#fff'); } else { box(c, -26, -12, 52, 34, 8, w); for (let i = 0; i < 6; i++) { c.fillStyle = mix(lite(col, .25), dark(col, .3), i / 5); c.fillRect(-28, -28 + i * 7, 56, 7.4); } star(c, 0, -10, 6.5, '#f3cf62'); } c.fillStyle = '#2f3638'; c.fillRect(-5, 13, 10, 9); c.fillStyle = '#e8dfae'; for (const x of [-20, 13]) c.fillRect(x, 14, 7, 5); },
  depot(c, f, col) { pad(c, 64, 64); const b = ['#9a7a4e', '#ad8a5a', '#7f6440']; [[-26, -18], [-8, -22], [-26, 4], [-9, 2]].forEach(([x, y], i) => { box(c, x, y, 16, 18, 9, b[i % 3]); c.strokeStyle = 'rgba(40,28,14,.5)'; c.lineWidth = 1; c.strokeRect(x + 2.5, y - 6.5, 11, 13); }); box(c, 10, -20, 17, 42, 14, lite(col, .05)); for (let i = 0; i < 3; i++) circ(c, -20 + i * 9, 24, 4.2, i % 2 ? '#5d6a6c' : col); },
  factory(c, f, col) { pad(c, 96, 64); const w = WALL[f]; box(c, -43, -14, 86, 38, 16, w); for (let i = 0; i < 4; i++) { const x = -43 + i * 21.5; poly(c, [[x, -32], [x + 9, -32], [x + 9, 4], [x, 4]], '#a9c4cc'); poly(c, [[x + 9, -32], [x + 21.5, -32], [x + 21.5, 4], [x + 9, 4]], i % 2 ? col : dark(col, .12)); } c.fillStyle = '#23292b'; c.fillRect(-20, 9, 40, 15); c.fillStyle = '#e2bf4a'; for (let i = 0; i < 5; i++) c.fillRect(-20 + i * 8, 9, 4, 2.5); for (const x of f === 'us' ? [32] : [24, 35]) { box(c, x, -24, 7, 8, 20, '#6e6a62'); circ(c, x + 3.5, -40, 2.6, '#23292b'); } },
  radar(c, f, col) { pad(c, 64, 64); box(c, -22, -6, 44, 28, 12, WALL[f]); c.fillStyle = col; c.fillRect(-22, -18, 44, 5); c.fillStyle = '#dfe9d8'; for (let i = 0; i < 4; i++) c.fillRect(-17 + i * 10, 13, 5, 5); circ(c, 0, -4, 7, '#596467'); },
  helipad(c, f, col) { pad(c, 64, 64); circ(c, 0, 0, 26, '#59615f'); c.strokeStyle = '#eef0e6'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 21, 0, 6.29); c.stroke(); poly(c, [[0, -13], [12, 9], [0, 4], [-12, 9]], '#eef0e6'); for (const [x, y] of [[-26, -26], [26, -26], [-26, 26], [26, 26]]) circ(c, x, y, 3, col); },
  tower(c, f, col) { rr(c, -13, -11, 30, 28, 6, 'rgba(12,18,20,.3)'); for (let i = 0; i < 10; i++) { const a = i * .6283; circ(c, Math.cos(a) * 12, Math.sin(a) * 11 + 2, 4.6, i % 2 ? '#b5a57c' : '#a39369'); } circ(c, 0, 1, 9.5, '#6c7473'); c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 1, 8, 0, 6.29); c.stroke(); },
};
const bsp = (k, f, col) => { const d = BLDS[k]; return sprite('B' + k + f + col, d.w * TILE + 28, d.h * TILE + 60, c => BSP[k](c, f, col)); };
function drawBld(c, b, fac, col) {
  const s = bsp(b.k, fac, col);
  if (b.done < 1) { const H = b.h * TILE, W2 = b.w * TILE; rr(c, b.x - W2 / 2 + 1, b.y - H / 2 + 1, W2 - 2, H - 2, 4, '#8d7c5f'); const cut = s.H * (1 - b.done * .92); c.drawImage(s, 0, cut * SS, s.width, (s.H - cut) * SS, b.x - s.W / 2, b.y - s.H / 2 + cut, s.W, s.H - cut); c.strokeStyle = '#e2bf4a'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= b.w * 2; i++) { const x = b.x - W2 / 2 + i * TILE / 2; c.moveTo(x, b.y - H / 2); c.lineTo(x, b.y + H / 2); } for (let i = 0; i <= b.h; i++) { const y = b.y - H / 2 + i * TILE; c.moveTo(b.x - W2 / 2, y); c.lineTo(b.x + W2 / 2, y); } c.globalAlpha = .7 * (1 - b.done); c.stroke(); c.globalAlpha = 1; return; }
  put(c, s, b.x, b.y);
  if (b.k === 'tower') { c.save(); c.translate(b.x, b.y - 3); c.rotate(b.t); rr(c, 2, -4.2, 19, 3, 1, '#2b3132'); rr(c, 2, 1.2, 19, 3, 1, '#2b3132'); rr(c, -7, -6.5, 13, 13, 3, HULL[fac]); c.fillStyle = col; c.fillRect(-6, -6, 3, 12); c.restore(); }
  if (b.k === 'radar') { const a = R.time * .9, w = Math.abs(Math.cos(a)) * 17 + 5; c.fillStyle = '#4b5558'; c.fillRect(b.x - 2, b.y - 28, 4, 24); c.beginPath(); c.ellipse(b.x, b.y - 34, w, 14, 0, 0, 6.29); c.fillStyle = '#dfe4de'; c.fill(); c.beginPath(); c.ellipse(b.x + Math.sin(a) * 4, b.y - 34, w * .66, 9, 0, 0, 6.29); c.fillStyle = '#a7b3b2'; c.fill(); circ(c, b.x + Math.sin(a) * 9, b.y - 34, 2.4, col); }
  const h = b.hp / b.max; if (h < .5 && Math.random() < .25) R.fx.push({ k: 'smoke', x: b.x + (Math.random() - .5) * b.w * 20, y: b.y - 14, r: 5, l: 1.4, m: 1.4 }); if (h < .28 && Math.random() < .3) R.fx.push({ k: 'fire', x: b.x + (Math.random() - .5) * b.w * 22, y: b.y - 8 + (Math.random() - .5) * b.h * 14, r: 6, l: .5, m: .5 });
}
function icon(k, fac, col, w = 72, h = 48) { // صورة زر الإنتاج
  const cv = mkc(w * 2, h * 2), c = cv.getContext('2d'); c.scale(2, 2); c.translate(w / 2, h / 2);
  if (BLDS[k]) { const s = bsp(k, fac, col), z = k === 'tower' ? 1.25 : Math.min(w / (s.W - 24), h / (s.H - 46)); c.scale(z, z); c.translate(0, k === 'tower' ? 0 : 9); put(c, s, 0, 0); if (k === 'tower') drawBld(c, { k, x: 0, y: 0, w: 1, h: 1, done: 1, hp: 1, max: 1, t: -.5 }, fac, col); if (k === 'radar') drawBld(c, { k, x: 0, y: 0, w: 2, h: 2, done: 1, hp: 1, max: 1 }, fac, col); } else { const inf = UNITS[k].cat === 'inf'; c.scale(inf ? 1.75 : 1.3, inf ? 1.75 : 1.3); drawUnit(c, { k, id: 1, a: inf ? 0 : -.35, t: -.35, hp: 1, max: 1, mv: 0, cd: 0 }, -2, inf ? 3 : UNITS[k].cat === 'air' ? 12 : 0, fac, col); }
  return cv;
}

// ---------- المؤثرات ----------
function burst(x, y, big) { const n = big ? 16 : 7; R.fx.push({ k: 'flash', x, y, r: big ? 34 : 15, l: .16, m: .16 }); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = (big ? 90 : 55) * Math.random(); R.fx.push({ k: i % 3 ? 'fire' : 'smoke', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 12, r: (big ? 9 : 5) * (.6 + Math.random()), l: .4 + Math.random() * .6, m: 1 }); } }
function scorch(x, y, r) { if (!R.ground) return; const c = R.ground.getContext('2d'), s = R.ground.width / W.size, g = c.createRadialGradient(x * s, y * s, 0, x * s, y * s, r * s); g.addColorStop(0, 'rgba(30,26,22,.5)'); g.addColorStop(1, 'rgba(30,26,22,0)'); c.fillStyle = g; c.fillRect((x - r) * s, (y - r) * s, r * 2 * s, r * 2 * s); }
function addFx(e) {
  if (!isVis(e.x, e.y) && !['built', 'made'].includes(e.t)) return;
  if (e.t === 'shot') { if (e.w === 'blast' || e.w === 'rocket') for (let i = 0; i < 3; i++) R.fx.push({ k: 'smoke', x: e.x - Math.cos(e.a) * i * 4, y: e.y - Math.sin(e.a) * i * 4, r: 4, l: .5, m: .5 }); R.fx.push({ k: 'flash', x: e.x, y: e.y - (e.k === 'heli' ? 16 : 0), r: e.w === 'bullet' ? 5 : 11, l: .07, m: .07 }); }
  if (e.t === 'hit') { if (e.w === 'bullet' || e.w === 'tower') R.fx.push({ k: 'spark', x: e.x + (Math.random() - .5) * 8, y: e.y + (Math.random() - .5) * 8, r: 3, l: .12, m: .12 }); else burst(e.x, e.y, e.big); if (e.big) scorch(e.x, e.y, 26); }
  if (e.t === 'die') { if (e.b) { for (let i = 0; i < e.w * e.h * 2; i++) burst(e.x + (Math.random() - .5) * e.w * 30, e.y + (Math.random() - .5) * e.h * 30, 1); scorch(e.x, e.y, e.w * 26); R.shake = e.quiet ? 0 : .35; } else if (UNITS[e.k].cat !== 'inf') { burst(e.x, e.y, 1); scorch(e.x, e.y, 28); } else R.fx.push({ k: 'smoke', x: e.x, y: e.y, r: 6, l: .5, m: .5 }); }
  if (e.t === 'heal') R.fx.push({ k: 'plus', x: e.x + (Math.random() - .5) * 20, y: e.y - 8, vy: -22, r: 3, l: .7, m: .7 });
}
function drawFx(c, dt) {
  R.fx = R.fx.filter(f => { f.l -= dt; if (f.l <= 0) return false; const q = f.l / f.m; f.x += (f.vx || 0) * dt; f.y += (f.vy || 0) * dt; if (f.vx) { f.vx *= .94; f.vy *= .94; }
    if (f.k === 'smoke') { f.y -= 14 * dt; circ(c, f.x, f.y, f.r * (2 - q), `rgba(70,72,72,${.38 * q})`); } else if (f.k === 'fire') circ(c, f.x, f.y, f.r * (.4 + q * .6), q > .5 ? `rgba(255,214,120,${q})` : `rgba(226,98,40,${q * 1.4})`); else if (f.k === 'flash') circ(c, f.x, f.y, f.r * (1.3 - q * .5), `rgba(255,240,190,${q * .8})`); else if (f.k === 'spark') circ(c, f.x, f.y, f.r * q, '#ffe9a8'); else if (f.k === 'plus') { c.fillStyle = `rgba(150,240,170,${q})`; c.fillRect(f.x - 4, f.y - 1.2, 8, 2.4); c.fillRect(f.x - 1.2, f.y - 4, 2.4, 8); } return true; });
  if (R.fx.length > 700) R.fx.splice(0, R.fx.length - 700);
}

// ---------- الإطار ----------
function resize() { const b = R.cv.getBoundingClientRect(); R.dpr = Math.min(2, devicePixelRatio || 1); R.w = b.width; R.h = b.height; R.cv.width = R.w * R.dpr; R.cv.height = R.h * R.dpr; }
function clampCam() { const m = R.cam, vw = R.w / m.z, vh = R.h / m.z, e = 90; m.x = vw > W.size + 2 * e ? W.size / 2 - vw / 2 : clamp(m.x, -e, W.size + e - vw); m.y = vh > W.size + 2 * e ? W.size / 2 - vh / 2 : clamp(m.y, -e, W.size + e - vh); }
const toWorld = (sx, sy) => ({ x: R.cam.x + sx / R.cam.z, y: R.cam.y + sy / R.cam.z });
function initRender() { R.ground = paintGround(W.map, 32); R.fog = mkc(W.n, W.n); R.fogD = R.fog.getContext('2d').createImageData(W.n, W.n); R.fogA = new Float32Array(W.n * W.n).fill(255); R.mini = paintGround(W.map, 4); R.fx = []; R.pings = []; }
function bar(c, x, y, w, h, q) { c.fillStyle = 'rgba(10,16,18,.75)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); c.fillStyle = q > .6 ? '#8fd06a' : q > .3 ? '#e8bd4a' : '#e0563f'; c.fillRect(x - w / 2, y, w * clamp(q, 0, 1), h); }
function frame(dt, al, ui) {
  R.time += dt; const c = R.c, m = R.cam, z = m.z * R.dpr; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#10181c'; c.fillRect(0, 0, R.cv.width, R.cv.height);
  let sx = 0, sy = 0; if (R.shake > 0) { R.shake -= dt; if (!ui.calm) { sx = (Math.random() - .5) * 7; sy = (Math.random() - .5) * 7; } }
  c.setTransform(z, 0, 0, z, (-m.x + sx) * z, (-m.y + sy) * z); c.imageSmoothingEnabled = true;
  const x0 = Math.max(0, m.x), y0 = Math.max(0, m.y), x1 = Math.min(W.size, m.x + R.w / m.z), y1 = Math.min(W.size, m.y + R.h / m.z); if (x1 > x0 && y1 > y0) c.drawImage(R.ground, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  const inV = (x, y, r) => x > m.x - r && y > m.y - r && x < m.x + R.w / m.z + r && y < m.y + R.h / m.z + r;
  // نقاط الإمداد
  for (const q of G.points) { const x = (q.x + .5) * TILE, y = (q.y + .5) * TILE; if (!inV(x, y, 90)) continue; const col = q.o < 0 ? '#e9ecea' : G.players[q.o].col; c.strokeStyle = col; c.globalAlpha = .45; c.lineWidth = 2; c.setLineDash([9, 7]); c.beginPath(); c.arc(x, y, 80, 0, 6.29); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; rr(c, x - 17, y - 12, 38, 28, 4, 'rgba(12,18,20,.28)'); rr(c, x - 19, y - 15, 38, 28, 3, '#85776030'); box(c, x - 17, y - 5, 15, 14, 7, '#a5824f'); box(c, x + 1, y - 9, 14, 14, 9, '#8f6e42'); box(c, x + 2, y + 4, 13, 9, 5, '#6d7d70'); c.fillStyle = '#e8ebe6'; c.fillRect(x - 9, y - 42, 2.4, 38); const w = Math.sin(R.time * 3 + q.x) * 2; c.beginPath(); c.moveTo(x - 7, y - 42); c.quadraticCurveTo(x + 3, y - 45 + w, x + 15, y - 40 + w); c.lineTo(x + 15, y - 28 + w); c.quadraticCurveTo(x + 3, y - 32 + w, x - 7, y - 29); c.fillStyle = col; c.fill(); if (q.cap > 0 && q.by >= 0) { c.strokeStyle = G.players[q.by].col; c.lineWidth = 5; c.beginPath(); c.arc(x, y, 80, -1.571, -1.571 + q.cap / 100 * 6.283); c.stroke(); } }
  // اختيار ومسارات
  const sel = new Set(ui.sel);
  for (const id of ui.sel) { const e = get(id); if (!e) continue; c.strokeStyle = '#f7faf6'; c.lineWidth = 1.6; if (isB(e)) { const w = e.w * TILE, h = e.h * TILE; c.strokeRect(e.x - w / 2 - 3, e.y - h / 2 - 3, w + 6, h + 6); if (e.rally) { c.setLineDash([6, 5]); c.beginPath(); c.moveTo(e.x, e.y + h / 2); c.lineTo(e.rally.x, e.rally.y); c.stroke(); c.setLineDash([]); circ(c, e.rally.x, e.rally.y, 5, G.players[0].col); } if (e.k === 'tower') { c.globalAlpha = .3; c.beginPath(); c.arc(e.x, e.y, rangeOf(e), 0, 6.29); c.stroke(); c.globalAlpha = 1; } } }
  const ds = [], air = [];
  for (const b of G.blds) if ((b.o === 0 || b.seen) && inV(b.x, b.y, 90)) ds.push(b);
  for (const u of G.units) { u.rx = u.px + (u.x - u.px) * al; u.ry = u.py + (u.y - u.py) * al; if ((u.o === 0 || isVis(u.x, u.y)) && inV(u.rx, u.ry, 50)) (UNITS[u.k].cat === 'air' ? air : ds).push(u); }
  for (const u of [...ds, ...air]) if (!isB(u) && sel.has(u.id)) { const r = UNITS[u.k].r + 5; c.strokeStyle = '#f7faf6'; c.lineWidth = 1.7; c.beginPath(); c.ellipse(u.rx, u.ry + 2, r, r * .82, 0, 0, 6.29); c.stroke(); }
  ds.sort((a, b) => (isB(a) ? a.y : a.ry) - (isB(b) ? b.y : b.ry));
  const paint = e => { const p = G.players[e.o]; isB(e) ? drawBld(c, e, p.fac, p.col) : drawUnit(c, e, e.rx, e.ry, p.fac, p.col); };
  ds.forEach(paint);
  for (const p of W.projs) { if (p.wait > 0 || !isVis(p.x, p.y)) continue; const ox = p.ox ?? p.x, oy = p.oy ?? p.y, x = ox + (p.x - ox) * al, y = oy + (p.y - oy) * al, a = Math.atan2(p.ty - p.sy, p.tx - p.sx), D = Math.hypot(p.tx - p.sx, p.ty - p.sy); const hi = p.w === 'blast' ? Math.sin(clamp(p.prog, 0, 1) * 3.14) * Math.min(95, D * .3) : 0; if (p.w === 'blast' || p.w === 'rocket') { if (Math.random() < .8) R.fx.push({ k: 'smoke', x, y: y - hi, r: 2.4, l: .45, m: .45 }); if (hi) { c.fillStyle = 'rgba(12,18,20,.3)'; c.fillRect(x - 2, y - 1, 5, 3); } c.save(); c.translate(x, y - hi); c.rotate(a); rr(c, -5, -1.7, 10, 3.4, 1.5, '#e9e4d2'); circ(c, -6, 0, 2.6, '#ffb457'); c.restore(); } else { c.strokeStyle = p.w === 'shell' ? '#ffd98a' : '#fff2c0'; c.lineWidth = p.w === 'shell' ? 3 : 1.5; const L = p.w === 'shell' ? 12 : 16; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(a) * L, y - Math.sin(a) * L); c.stroke(); } }
  air.sort((a, b) => a.ry - b.ry).forEach(paint); drawFx(c, dt);
  for (const e of [...ds, ...air]) { const s = sel.has(e.id), full = e.hp >= e.max; if (isB(e)) { if (s || !full || e.done < 1) bar(c, e.x, e.y - e.h * TILE / 2 - (e.k === 'tower' ? 12 : 24), e.w * 24, 4, e.hp / e.max); if (e.rep && Math.sin(R.time * 6) > 0) { c.fillStyle = '#ffe08a'; c.fillRect(e.x - 1.5, e.y - 6, 3, 12); c.fillRect(e.x - 6, e.y - 1.5, 12, 3); } } else { const y = e.ry - (UNITS[e.k].cat === 'air' ? 36 : 24); if (s || !full) bar(c, e.rx, y, 26, 3, e.hp / e.max); for (let i = 0; i < (e.kills >= 8 ? 2 : e.kills >= 3 ? 1 : 0); i++) star(c, e.rx + 19 + i * 8, y + 1, 4, '#ffe08a'); } }
  // معاينة البناء
  if (ui.place) { const d = BLDS[ui.place], ok = canPlace(0, ui.place, ui.ptx, ui.pty); for (const b of G.blds) if (b.o === 0 && b.done >= 1) { c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; c.strokeRect((b.tx - 5) * TILE, (b.ty - 5) * TILE, (b.w + 10) * TILE, (b.h + 10) * TILE); } const s = bsp(ui.place, G.players[0].fac, G.players[0].col); c.globalAlpha = .65; put(c, s, (ui.ptx + d.w / 2) * TILE, (ui.pty + d.h / 2) * TILE); c.globalAlpha = .4; c.fillStyle = ok ? '#7fe08a' : '#ef5a45'; c.fillRect(ui.ptx * TILE, ui.pty * TILE, d.w * TILE, d.h * TILE); c.globalAlpha = 1; if (ui.place === 'tower') { c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc((ui.ptx + .5) * TILE, (ui.pty + .5) * TILE, 7 * TILE, 0, 6.29); c.stroke(); } }
  // الضباب
  const D = R.fogD.data, A = R.fogA; for (let i = 0; i < A.length; i++) { const t = W.vis[i] ? 0 : W.seen[i] ? 118 : 255; A[i] += (t - A[i]) * Math.min(1, dt * 7); const j = i * 4; D[j] = 16; D[j + 1] = 24; D[j + 2] = 28; D[j + 3] = A[i]; } R.fog.getContext('2d').putImageData(R.fogD, 0, 0); c.drawImage(R.fog, 0, 0, W.size, W.size);
  // علامات الأوامر
  R.pings = R.pings.filter(p => { p.l -= dt; if (p.l <= 0) return false; c.strokeStyle = p.c; c.lineWidth = 2.5; c.globalAlpha = Math.min(1, p.l * 2.5); c.beginPath(); c.arc(p.x, p.y, 6 + p.l * 26, 0, 6.29); c.stroke(); c.globalAlpha = 1; return true; });
  c.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
  if (W.map.def.snow && !ui.calm) { while (R.flakes.length < 70) R.flakes.push({ x: Math.random(), y: Math.random(), s: .4 + Math.random() }); c.fillStyle = 'rgba(255,255,255,.75)'; for (const f of R.flakes) { f.y += dt * .07 * f.s; f.x += dt * .025 * f.s; if (f.y > 1) f.y = 0; if (f.x > 1) f.x = 0; c.fillRect(f.x * R.w, f.y * R.h, 1.4 + f.s, 1.4 + f.s); } }
  if (ui.box) { const b = ui.box, x = Math.min(b.x0, b.x1), y = Math.min(b.y0, b.y1), w = Math.abs(b.x1 - b.x0), h = Math.abs(b.y1 - b.y0); c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x, y, w, h); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.strokeRect(x, y, w, h); }
}
function drawMini(cv) {
  const S = cv.width, c = cv.getContext('2d'), k = S / W.size; c.imageSmoothingEnabled = true; c.drawImage(R.mini, 0, 0, S, S); c.drawImage(R.fog, 0, 0, S, S);
  for (const q of G.points) { const x = (q.x + .5) * TILE * k, y = (q.y + .5) * TILE * k, i = cellOf((q.x + .5) * TILE, (q.y + .5) * TILE); c.fillStyle = '#10181c'; c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x + 7, y); c.lineTo(x, y + 7); c.lineTo(x - 7, y); c.fill(); c.fillStyle = q.o < 0 || !W.seen[i] && q.o ? '#f0f3ef' : G.players[q.o].col; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y); c.lineTo(x, y + 5); c.lineTo(x - 5, y); c.fill(); }
  for (const b of G.blds) if (b.o === 0 || b.seen) { c.fillStyle = G.players[b.o].col; c.fillRect(b.tx * TILE * k, b.ty * TILE * k, b.w * TILE * k + 1, b.h * TILE * k + 1); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; c.strokeRect(b.tx * TILE * k, b.ty * TILE * k, b.w * TILE * k + 1, b.h * TILE * k + 1); }
  for (const u of G.units) if (u.o === 0 || isVis(u.x, u.y)) { c.fillStyle = lite(G.players[u.o].col, .25); c.fillRect(u.x * k - 2, u.y * k - 2, 4.5, 4.5); }
  const a = G.players[0].alert; if (a && G.time - a.t < 3) { c.strokeStyle = '#ff6a50'; c.lineWidth = 3; c.beginPath(); c.arc(a.x * k, a.y * k, 6 + (G.time - a.t) * 9 % 18, 0, 6.29); c.stroke(); }
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(R.cam.x * k, R.cam.y * k, R.w / R.cam.z * k, R.h / R.cam.z * k);
}
