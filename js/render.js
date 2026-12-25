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
  lynx(c, f, col, h) { tracks(c, 31, 19, 5.5); poly(c, [[-14, -7.5], [8, -7.5], [16, -2], [16, 2], [8, 7.5], [-14, 7.5]], h); poly(c, [[-14, -7.5], [8, -7.5], [16, -2], [-14, -3]], lite(h, .28)); c.fillStyle = col; c.fillRect(-14, -7, 3.5, 14); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) circ(c, 3 + i * 3, s * 6.4, 1.1, '#343a38'); },
  sniper(c, f, col, h) { tracks(c, 40, 23, 7); rr(c, -19, -9, 38, 18, 3, h); poly(c, [[6, -9], [19, -5], [19, 5], [6, 9]], lite(h, .18)); c.fillStyle = col; c.fillRect(-18, -8.5, 4, 17); for (const s of [-1, 1]) { c.fillStyle = dark(h, .4); c.fillRect(-22, s * 8 - 1.5, 7, 3); } },
  guided(c, f, col, h) { tracks(c, 36, 23, 7); poly(c, [[-17, -9], [14, -9], [18, 0], [14, 9], [-17, 9]], h); c.fillStyle = lite(h, .24); c.fillRect(-16, -9, 29, 2.6); c.fillStyle = col; c.fillRect(9, -8, 3.5, 16); },
  react(c, f, col, h) { tracks(c, 39, 27, 8); rr(c, -18, -11, 36, 22, 3, h); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) rr(c, -16 + i * 6.4, s * 8.5 - 2.4, 5.4, 4.8, 1, i % 2 ? '#8b7d55' : '#9a8b60'); for (let i = 0; i < 3; i++) rr(c, 14, -7 + i * 5, 4.4, 4.2, 1, '#a59668'); c.fillStyle = col; c.fillRect(-18, -5, 3.5, 10); },
  quad(c, f, col, h) { tracks(c, 36, 24, 7.5); rr(c, -17, -9.5, 34, 19, 4, h); c.fillStyle = lite(h, .2); c.fillRect(-15, -9.5, 28, 2.5); c.fillStyle = col; c.fillRect(12, -8, 3.5, 16); rr(c, -16, -6, 6, 12, 1.5, dark(h, .3)); },
  siege(c, f, col, h) { tracks(c, 45, 32, 10); rr(c, -21, -13, 42, 26, 4, h); poly(c, [[11, -12], [22, -8], [22, 8], [11, 12]], lite(h, .16)); c.fillStyle = lite(h, .2); c.fillRect(-19, -13, 30, 3); c.fillStyle = col; c.fillRect(-20, -11, 5, 22); for (const s of [-1, 1]) circ(c, 16, s * 9.5, 1.8, '#f0e6b4'); },
  miner(c, f, col, h) { wheels(c, 42, 24, 3); const b = f === 'us' ? '#b98f3e' : '#9c6b3a'; rr(c, -20, -10, 29, 20, 2.5, b); rr(c, -17.5, -7.5, 24, 15, 2, '#33302a'); c.fillStyle = lite(b, .3); c.fillRect(-20, -10, 29, 2); rr(c, 10, -9, 11, 18, 3, lite(h, .15)); rr(c, 16, -7, 3.4, 14, 1, '#a9c4cc'); c.fillStyle = col; c.fillRect(10.5, -8.5, 3, 17); },
  fighter(c, f, col, h) { const b = f === 'us' ? '#8d9a9f' : '#7f8f86'; if (f === 'us') { poly(c, [[6, 0], [-9, -21], [-15, -21], [-10, 0], [-15, 21], [-9, 21]], dark(b, .12)); poly(c, [[-14, 0], [-24, -9], [-27, -9], [-23, 0], [-27, 9], [-24, 9]], dark(b, .2)); } else { poly(c, [[9, 0], [-16, -19], [-18, 0], [-16, 19]], dark(b, .12)); poly(c, [[17, 0], [10, -7], [8, 0], [10, 7]], dark(b, .2)); } c.beginPath(); c.moveTo(29, 0); c.quadraticCurveTo(10, -6, -22, -3.6); c.lineTo(-22, 3.6); c.quadraticCurveTo(10, 6, 29, 0); c.fillStyle = b; c.fill(); c.beginPath(); c.moveTo(27, -.5); c.quadraticCurveTo(10, -5, -20, -3); c.lineTo(-20, -1); c.fillStyle = lite(b, .35); c.fill(); c.beginPath(); c.ellipse(11, 0, 5.5, 2.3, 0, 0, 6.29); c.fillStyle = '#27414d'; c.fill(); for (const s of [-1, 1]) { c.fillStyle = col; c.fillRect(-13, s * 14 - 2.5, 5, 5); } circ(c, -22, 0, 2.4, '#ffb457'); },
  bomber(c, f, col, h) { const b = f === 'us' ? '#717f86' : '#6d7a66'; poly(c, f === 'us' ? [[8, 0], [-8, -29], [-15, -29], [-12, 0], [-15, 29], [-8, 29]] : [[7, -3], [3, -30], [-5, -30], [-9, 0], [-5, 30], [3, 30], [7, 3]], dark(b, .12)); poly(c, [[-20, 0], [-27, -12], [-31, -12], [-29, 0], [-31, 12], [-27, 12]], dark(b, .22)); for (const s of [-1, 1]) for (const q of f === 'us' ? [12] : [10, 19]) rr(c, -5, s * q - 2.4, 13, 4.8, 2.2, '#3b4448'); c.beginPath(); c.moveTo(27, 0); c.quadraticCurveTo(22, -7, 0, -6.4); c.lineTo(-29, -2.6); c.lineTo(-29, 2.6); c.lineTo(0, 6.4); c.quadraticCurveTo(22, 7, 27, 0); c.fillStyle = b; c.fill(); c.beginPath(); c.moveTo(25, -2); c.quadraticCurveTo(18, -6, 0, -5.4); c.lineTo(-27, -2); c.lineTo(-27, -.6); c.fillStyle = lite(b, .32); c.fill(); rr(c, 15, -3.4, 6, 6.8, 2, '#27414d'); for (const s of [-1, 1]) { c.fillStyle = col; c.fillRect(-9, s * 24 - 3, 7, 6); } },
  caru(c, f, col, h) { wheels(c, 30, 20, 2); poly(c, [[-14, -6], [6, -6], [14, -4], [14, 4], [6, 6], [-14, 6]], h); poly(c, [[-14, -6], [6, -6], [14, -4], [-14, -3]], lite(h, .28)); rr(c, -13, -4.6, 9, 9.2, 2, '#2f3638'); c.strokeStyle = '#c9d0c8'; c.lineWidth = 1.4; c.strokeRect(-3, -5, 7, 10); rr(c, 4.5, -4.6, 2, 9.2, .8, '#a9c4cc'); c.fillStyle = col; c.fillRect(8, -4.4, 3, 8.8); },
  cars(c, f, col, h) { tracks(c, 20, 21, 5); c.save(); c.translate(-5, 0); c.restore(); for (const s of [-1, 1]) rr(c, 8, s * 9 - 2.4, 8, 4.8, 1.5, '#262a2b'); rr(c, -14, -7.5, 21, 15, 1.5, h); rr(c, -12, -5, 10, 10, 1, '#2f3638'); poly(c, [[7, -6.5], [15, -4.5], [15, 4.5], [7, 6.5]], lite(h, .16)); c.fillStyle = lite(h, .28); c.fillRect(-14, -7.5, 21, 1.8); c.fillStyle = col; c.fillRect(3.5, -6.5, 3, 13); },
  scout(c, f, col, h) { if (f === 'us') { wheels(c, 28, 17, 2); rr(c, -14, -7.5, 28, 15, 3, h); rr(c, 3, -6, 5, 12, 1.5, '#a9c4cc'); c.fillStyle = col; c.fillRect(-13, -7, 5, 14); c.fillStyle = lite(h, .25); c.fillRect(-13, -7.5, 25, 2); } else { wheels(c, 30, 17, 3); poly(c, [[-14, -7], [6, -8], [15, -3], [15, 3], [6, 8], [-14, 7]], h); poly(c, [[-14, -7], [6, -8], [15, -3], [-14, -3.5]], lite(h, .22)); c.fillStyle = col; c.fillRect(-13, -6, 4, 12); } },
  repair(c, f, col, h) { wheels(c, 34, 19, 3); rr(c, -17, -8.5, 34, 17, 3, h); rr(c, 8, -7.5, 9, 15, 2.5, lite(h, .2)); rr(c, 12, -6, 3, 12, 1, '#a9c4cc'); rr(c, -15, -7, 20, 14, 2, '#d9ddd6'); c.fillStyle = '#d99f25'; c.fillRect(-15, -7, 20, 2.6); c.fillRect(-15, 4.4, 20, 2.6); c.fillStyle = col; c.fillRect(-12, -1.3, 10, 2.6); circ(c, -1, 0, 3.2, col); c.fillStyle = '#d9ddd6'; c.fillRect(-.8, -1.2, 4, 2.4); },
  arty(c, f, col, h) { if (f === 'us') { tracks(c, 36, 23, 7); rr(c, -18, -9, 36, 18, 3, h); c.fillStyle = lite(h, .22); c.fillRect(-17, -9, 34, 2.5); c.fillStyle = col; c.fillRect(11, -8, 4, 16); } else { wheels(c, 38, 21, 4); rr(c, -19, -8, 38, 16, 2.5, h); rr(c, 9, -9, 10, 18, 3, lite(h, .15)); rr(c, 14, -7, 3, 14, 1, '#a9c4cc'); c.fillStyle = col; c.fillRect(9.5, -8.5, 3, 17); } },
  heli(c, f, col, h) { const b = f === 'us' ? '#6f7a74' : '#66735a'; c.fillStyle = dark(b, .2); c.fillRect(-27, -2, 20, 4); poly(c, [[-29, -6], [-24, -6], [-22, 0], [-24, 6], [-29, 6]], b); rr(c, f === 'us' ? -3 : -5, -13, 8, 26, 2, dark(b, .3)); for (const s of [-1, 1]) rr(c, -2, s * 11.5 - 2, 11, 4, 2, '#3a4140'); c.beginPath(); c.ellipse(4, 0, f === 'us' ? 15 : 16, f === 'us' ? 6 : 8, 0, 0, 6.29); c.fillStyle = b; c.fill(); c.beginPath(); c.ellipse(4, -2.5, 12, 2.5, 0, 0, 6.29); c.fillStyle = lite(b, .25); c.fill(); c.beginPath(); c.ellipse(13, 0, 5, 4, 0, 0, 6.29); c.fillStyle = '#9fc6d2'; c.fill(); c.fillStyle = col; c.fillRect(-10, -4, 4, 8); },
};
const TUR = {
  caru(c, f, col, h) { circ(c, 0, 0, 5, dark(h, .2)); for (const y of [-3, 3]) { rr(c, 0, y - .9, 15, 1.8, .7, '#2b3132'); rr(c, 13, y - 1.4, 3, 2.8, .7, '#4b5558'); } rr(c, -5, -4, 6, 8, 1.5, lite(h, .14)); circ(c, -6, 0, 2.6, '#d5dbd6'); circ(c, -6, 0, 1.2, col); },
  cars(c, f, col, h) { rr(c, 3, -1.1, 13, 2.2, .8, '#2b3132'); poly(c, [[3, -7], [6, -6], [6, 6], [3, 7]], lite(h, .2)); circ(c, 0, 0, 4, dark(h, .25)); circ(c, -.6, -.6, 2.4, col); },
  lynx(c, f, col, h) { rr(c, 5, -1.3, 17, 2.6, 1, dark(h, .4)); poly(c, [[-8, -5], [4, -5], [8, 0], [4, 5], [-8, 5]], lite(h, .12)); poly(c, [[-8, -5], [4, -5], [8, 0], [-8, -1.5]], lite(h, .34)); circ(c, -3, 1.5, 2, col); },
  sniper(c, f, col, h) { rr(c, 4, -1.5, 30, 3, 1, dark(h, .4)); rr(c, 29, -2.6, 6, 5.2, 1, dark(h, .6)); c.fillStyle = dark(h, .2); c.fillRect(12, -2.4, 5, 4.8); poly(c, [[-13, -6], [2, -7], [8, -2], [8, 2], [2, 7], [-13, 6]], lite(h, .08)); poly(c, [[-13, -6], [2, -7], [8, -2], [-13, -2]], lite(h, .3)); circ(c, -2, 3, 2.2, '#8fd0e0'); c.fillStyle = col; c.fillRect(-13, -5.5, 3, 11); },
  guided(c, f, col, h) { circ(c, 0, 0, 7, dark(h, .15)); for (const s of [-1, 1]) { rr(c, -9, s * 6 - 3.6, 21, 7.2, 1.5, lite(h, .1)); c.fillStyle = lite(h, .34); c.fillRect(-8, s * 6 - 3.4, 19, 1.6); for (const q of [-1.6, 1.6]) circ(c, 12, s * 6 + q, 1.4, '#c8503a'); } circ(c, 0, 0, 2.6, col); },
  react(c, f, col, h) { rr(c, 6, -2.2, 22, 4.4, 1, dark(h, .4)); circ(c, 0, 0, 9, dark(h, .1)); for (let i = 0; i < 7; i++) { const a = -1.3 + i * .43; c.save(); c.rotate(a); rr(c, 6, -2, 4.4, 4, 1, i % 2 ? '#8b7d55' : '#a59668'); c.restore(); } circ(c, -1.5, -1.5, 5, lite(h, .22)); circ(c, -2, 3, 2.2, col); },
  quad(c, f, col, h) { for (const y of [-5.6, -2.6, 2.6, 5.6]) rr(c, 3, y - 1, 17, 2, .8, '#2b3132'); rr(c, -9, -8, 15, 16, 4, lite(h, .06)); rr(c, -9, -8, 15, 4, 3, lite(h, .3)); circ(c, -3, 1, 3, '#3a4241'); c.fillStyle = col; c.fillRect(-9, 3, 12, 2.6); },
  siege(c, f, col, h) { rr(c, 6, -4.2, 19, 8.4, 2, dark(h, .35)); rr(c, 21, -5.4, 6, 10.8, 2, dark(h, .55)); rr(c, -13, -10, 22, 20, 5, lite(h, .06)); rr(c, -13, -10, 22, 5, 4, lite(h, .28)); circ(c, -5, 3, 3.6, dark(h, .3)); c.fillStyle = col; c.fillRect(-13, -4, 3.5, 8); },
  tank(c, f, col, h) { if (f === 'us') { rr(c, 6, -1.7, 22, 3.4, 1, dark(h, .4)); c.fillStyle = dark(h, .55); c.fillRect(24, -2.4, 4, 4.8); poly(c, [[-11, -7], [3, -8], [9, -3], [9, 3], [3, 8], [-11, 7]], lite(h, .1)); poly(c, [[-11, -7], [3, -8], [9, -3], [-11, -3.5]], lite(h, .32)); rr(c, -6, 0, 6, 5, 2, dark(h, .25)); c.fillStyle = col; c.fillRect(-11, -6.5, 3, 13); } else { rr(c, 6, -2.2, 21, 4.4, 1, dark(h, .4)); circ(c, 0, 0, 9.5, dark(h, .15)); circ(c, -.6, -.8, 8.6, lite(h, .1)); circ(c, -2.5, -3, 4, lite(h, .28)); circ(c, -3, 3.5, 2.8, dark(h, .3)); circ(c, 2, 0, 2.6, col); } },
  scout(c, f, col, h) { rr(c, 2, -1.2, 12, 2.4, 1, '#2f3434'); circ(c, 0, 0, 4.6, dark(h, .2)); circ(c, -.6, -.8, 3.4, lite(h, .15)); },
  arty(c, f, col, h) { if (f === 'us') { rr(c, 2, -2, 30, 4, 1, dark(h, .4)); rr(c, 29, -3, 4, 6, 1, dark(h, .55)); rr(c, -13, -8, 18, 16, 3, lite(h, .1)); c.fillStyle = lite(h, .32); c.fillRect(-12, -8, 16, 3); c.fillStyle = col; c.fillRect(-13, -7, 3, 14); } else { rr(c, -14, -8.5, 22, 17, 2, dark(h, .25)); for (let i = 0; i < 4; i++) { rr(c, -13, -7.5 + i * 4, 22, 3, 1.5, lite(h, .2)); circ(c, 8, -6 + i * 4, 1.4, '#20282a'); } } },
};
// جندي واحد بثمانية اتجاهات وأربع خطوات مشي؛ low يعني أنه داخل خندق
function soldier(c, k, f, col, a, fr, low, role) {
  const gx = Math.cos(a), gy = Math.sin(a) * .7, us = f === 'us', away = gy < -.35, coat = mix(us ? '#76805a' : '#8c7449', col, .3), vest = mix(us ? '#4c5639' : '#6d5834', col, .22), pant = us ? '#8d8562' : '#5c4d36', ln = (x0, y0, x1, y1, w, s) => { c.strokeStyle = s; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  if (!low) { const st = [0, 1, 0, -1][fr] * 2.6; for (const q of [-1, 1]) { const fx = q * 1.9 + gx * q * st, fy = 8.4 + gy * q * st * .7; ln(q * 1.7, 3, fx, fy - 1, 3, pant); rr(c, fx - 2 + gx * .7, fy - 1, 4.2, 2.6, 1, '#2a2420'); } if (!us) poly(c, [[-4, 1], [4, 1], [4.9, 6], [-4.9, 6]], dark(coat, .12)); }
  const gun = () => {
    if (k === 'eng') { if (role) { rr(c, gx * 5 - 3.5, 1.5 + gy * 4, 7, 5, 1, '#c8503a'); c.fillStyle = '#2b3132'; c.fillRect(gx * 5 - 1.5, .3 + gy * 4, 3, 1.4); } else { ln(gx * 2, -1 + gy * 2, gx * 9, -.5 + gy * 9, 2, '#4b5558'); ln(gx * 9, -.5 + gy * 9, gx * 11.5, 1.2 + gy * 11, 1.6, '#e2bf4a'); } }
    else if (k === 'at' && role === 0) { ln(-gx * 8, -5.5 - gy * 8, gx * 10, -5.5 + gy * 10, 3.8, us ? '#55624a' : '#4b5638'); ln(gx * 8, -5.5 + gy * 8, gx * 11, -5.5 + gy * 11, 4.6, us ? '#30352c' : '#6b5a34'); }
    else if (k === 'aa' && role === 0) { ln(-gx * 7, -4 - gy * 7, gx * 8, -9 + gy * 8, 3.4, '#5c6a70'); circ(c, gx * 9.5, -9.8 + gy * 9, 2.1, '#e7ede9'); rr(c, gx * 2 - 1.5, -4, 3, 3.6, .8, '#2b3132'); }
    else { ln(gx * .5, -.8 + gy * .5, gx * 5, -1.4 + gy * 5, 2.4, us ? '#3a3f3a' : '#7a4f2c'); ln(gx * 5, -1.4 + gy * 5, gx * 12, -2 + gy * 12, 1.5, '#1f2324'); if (!us) ln(gx * 5, -1 + gy * 5, gx * 5.6, 1.8 + gy * 5, 1.8, '#2a2622'); }
    for (const q of [-1, 1]) ln(q * 3.8, -2.6, gx * (q > 0 ? 6 : 3), -1 + gy * (q > 0 ? 6 : 3), 2.5, coat); circ(c, gx * 6, -1.2 + gy * 6, 1.2, '#d8a67c');
  };
  const pack = () => { rr(c, -gx * 4 - 2.9, -4.4 - gy * 2.4, 5.8, 7, 1.6, dark(vest, .25)); c.fillStyle = lite(vest, .18); c.fillRect(-gx * 4 - 2.4, -4.2 - gy * 2.4, 4.8, 1.4); if (role === 3) ln(-gx * 4 + 1.5, -5, -gx * 5 + 2, -17, .8, '#1f2324'); };
  if (away) gun(); else pack();
  rr(c, -4.2, -5.2, 8.4, 9.2, 2.8, coat); rr(c, -3.4, -4.4, 6.8, 6, 1.8, vest); c.fillStyle = lite(coat, .3); c.fillRect(-4, -4, 1.1, 6); c.fillStyle = dark(vest, .4); c.fillRect(-4.1, 1.7, 8.2, 1.5); if (!away) for (const x of [-2.9, -.4, 2]) { c.fillStyle = lite(vest, .16); c.fillRect(x, -.8, 1.8, 2.2); } else if (us) ln(-2.6, -4, 2.6, 1, .9, dark(vest, .3));
  for (const q of [-1, 1]) rr(c, q * 4.2 - 1.3, -4, 2.6, 3.2, 1, col); if (away) pack(); else gun();
  circ(c, gx * 1.1, -8 + gy * .5, 3.1, '#d8a67c'); if (!away) for (const q of [-1, 1]) { const ex = gx * 2.2 + q * 1.1 * (1 - Math.abs(gx) * .6); c.fillStyle = '#2a2420'; c.fillRect(ex - .4, -8, .9, 1); }
  if (k === 'eng') { c.beginPath(); c.ellipse(0, -9.2, 4.5, 4, 0, 3.05, 6.38); c.fillStyle = us ? '#f0c33c' : '#e8803a'; c.fill(); rr(c, -5, -9.8, 10, 1.6, .8, us ? '#d3a524' : '#c5642a'); circ(c, -1.5, -11.2, 1.2, '#fff3c4'); for (const q of [-1, 1]) { c.fillStyle = '#ffd65a'; c.fillRect(q * 2.6 - .6, -4.6, 1.2, 6); } }
  else if (us) { c.beginPath(); c.ellipse(0, -9.3, 4.5, 3.6, 0, 3.05, 6.38); c.fillStyle = '#69734c'; c.fill(); rr(c, -4.7, -9.8, 9.4, 1.5, .7, '#4e5838'); circ(c, -1.6, -11, 1.2, '#8e9969'); c.fillStyle = '#4e5838'; for (const [x, y] of [[1.2, -11.6], [2.6, -10.6], [-.2, -10.6]]) c.fillRect(x, y, 1, 1); }
  else { c.beginPath(); c.ellipse(0, -9.5, 4.1, 3.9, 0, 3.0, 6.43); c.fillStyle = '#59683f'; c.fill(); for (const q of [-1, 1]) rr(c, q * 3.7 - 1, -9.8, 2, 3.6, .9, '#6b4a2e'); circ(c, -1.4, -11.5, 1.3, '#83946180'); star(c, gx * 1.4, -10.6, 1.5, away ? '#59683f' : '#e8c35a'); }
}
const COUNT = { rifle: 4, at: 3, aa: 3, eng: 2 };
const liftOf = u => { const d = UNITS[u.k]; return u.para > 0 ? u.para / DROP.fall * 80 : d.cat !== 'air' || u.land ? 0 : u.k === 'airship' ? 46 : d.cargo ? 58 : d.plane ? 26 : 16; };
// هبوط بالمظلات: كل جندي بمظلته
function descend(c, u, x, y, f, col) {
  const n = COUNT[u.k] || 3, up = liftOf(u);
  for (let i = 0; i < n; i++) { const a = 6.283 / n * i + .6, sw = Math.sin(R.time * 2 + i * 1.7 + u.id) * 4, gx = x + Math.cos(a) * 15, gy = y + Math.sin(a) * 11, X = gx + sw, Y = gy - up - (i % 2) * 7; c.fillStyle = 'rgba(12,18,20,.24)'; c.beginPath(); c.ellipse(gx + up * .3, gy + up * .2 + 4, 9, 4, 0, 0, 6.29); c.fill();
    c.strokeStyle = 'rgba(240,238,225,.8)'; c.lineWidth = .7; c.beginPath(); for (const q of [-11, -4, 4, 11]) { c.moveTo(X + q, Y - 27); c.lineTo(X, Y - 8); } c.stroke(); put(c, sprite(`i${u.k}${f}${col}200${i}`, 34, 40, q => soldier(q, u.k, f, col, 1.571, 0, 0, i)), X, Y);
    c.beginPath(); c.moveTo(X - 14, Y - 26); c.bezierCurveTo(X - 14, Y - 46, X + 14, Y - 46, X + 14, Y - 26); c.quadraticCurveTo(X + 9, Y - 30, X + 5, Y - 26); c.quadraticCurveTo(X, Y - 30, X - 5, Y - 26); c.quadraticCurveTo(X - 9, Y - 30, X - 14, Y - 26); c.fillStyle = '#efe9d6'; c.fill(); c.beginPath(); c.moveTo(X - 5, Y - 26); c.quadraticCurveTo(X - 6, Y - 40, X, Y - 41); c.quadraticCurveTo(X + 6, Y - 40, X + 5, Y - 26); c.quadraticCurveTo(X, Y - 30, X - 5, Y - 26); c.fillStyle = col; c.fill(); }
}
function props(c, x, y, a, L, r) { for (const [px, py, pz] of L) { const X = px * Math.cos(a) - py * Math.sin(a), Y = px * Math.sin(a) + py * Math.cos(a); c.save(); c.translate(x + X - pz * .25, y + Y - pz * .8); c.rotate(a + 1.571); c.fillStyle = 'rgba(225,232,232,.3)'; c.beginPath(); c.ellipse(0, 0, r, r * .3, 0, 0, 6.29); c.fill(); c.fillStyle = 'rgba(30,36,38,.7)'; const w = Math.abs(Math.cos(R.time * 30 + px)) * r; c.fillRect(-w, -.8, w * 2, 1.6); c.restore(); } }
function drawBig(c, u, x, y, fac, col) {
  const up = liftOf(u), bob = u.k === 'airship' ? Math.sin(R.time * .9 + u.id) * 2.5 : 0; c.save(); c.globalAlpha = .26; c.translate(x + up * .62, y + up * .42); c.rotate(u.a); c.fillStyle = '#0d1416'; c.beginPath(); if (u.k === 'airship') { c.ellipse(0, -19, 52, 13, 0, 0, 6.29); c.ellipse(0, 19, 52, 13, 0, 0, 6.29); c.rect(-30, -14, 60, 28); } else { c.ellipse(-2, 0, 50, 8, 0, 0, 6.29); c.rect(-6, -60, 18, 120); c.rect(-54, -24, 12, 48); } c.fill(); c.restore();
  put(c, fly3(u.k, fac, col, u.a), x, y - up + bob); const Y = y - up + bob; u.k === 'airship' ? props(c, x, Y, u.a, [[25, 40, 15], [25, -40, 15], [-34, 40, 15], [-34, -40, 15]].map(p => [p[0] > 0 ? 36 : -18, p[1], 15]), 9) : props(c, x, Y, u.a, [[22, 20, 20], [22, 41, 20], [22, -20, 20], [22, -41, 20]], 10);
}
function drawTrench(c, x, y, a, q, front) {
  c.save(); c.translate(x, y + 2); c.scale(1, .82); c.rotate(a + 1.571);
  if (front) { if (Math.sin(a) > -.35) { rr(c, -20 * q, -11, 40 * q, 5.5, 2.7, '#8f7149'); rr(c, -19 * q, -11, 38 * q, 2, 1, '#ab8b5e'); } }
  else { rr(c, -22 * q, -12, 44 * q, 24, 10, '#7f643f'); rr(c, -21 * q, -12, 42 * q, 20, 9, '#977951'); rr(c, -17 * q, -6, 34 * q, 13, 5, '#35291c'); c.fillStyle = '#6b5233'; for (let i = -3; i <= 3; i++) c.fillRect(i * 5 * q - 1, -6, 1.6, 4); c.fillStyle = '#a98a5c'; for (const [i, j] of [[-24, -6], [23, 4], [-15, 13], [12, -14]]) c.fillRect(i * q, j, 3, 2); }
  c.restore();
}
function infantry(c, u, x, y, f, col) {
  const max = COUNT[u.k], n = Math.max(1, Math.ceil(u.hp / u.max * max)), low = u.dig >= 1, d8 = v => ((Math.round(v / .7854) % 8) + 8) % 8, L = [];
  if (u.dig > 0) drawTrench(c, x, y, u.da, Math.max(.3, u.dig));
  for (let i = 0; i < n; i++) { const a = u.a + 6.283 / max * i + .6; let X = x + Math.cos(a) * 9.5, Y = y + Math.sin(a) * 7.5; if (low) { const q = (i - (n - 1) / 2) * 9; X = x - Math.sin(u.da) * q; Y = y + Math.cos(u.da) * q * .82 + 1; } L.push([X, Y, i]); }
  L.sort((p, q) => p[1] - q[1]); for (const [X, Y, i] of L) { const fr = u.mv ? Math.floor(R.time * 9 + i * 1.3 + u.id) & 3 : 0, d = d8(u.t); if (!low) { c.fillStyle = 'rgba(12,18,20,.26)'; c.beginPath(); c.ellipse(X + 2.5, Y + 6, 5.4, 2.6, 0, 0, 6.29); c.fill(); } put(c, sprite(`i${u.k}${f}${col}${d}${fr}${low ? 1 : 0}${i}`, 34, 40, q => soldier(q, u.k, f, col, d * .7854, fr, low, i)), X, Y - 1); }
  if (low) drawTrench(c, x, y, u.da, 1, true);
}
function drawUnit(c, u, x, y, fac, col) {
  if (u.para > 0) return descend(c, u, x, y, fac, col);
  if (UNITS[u.k].cat === 'inf') return infantry(c, u, x, y, fac, col);
  if (FLY[u.k]) return drawBig(c, u, x, y, fac, col);
  const h = mix(HULL[fac], col, .34), pl = UNITS[u.k].plane, air = UNITS[u.k].cat === 'air' && !u.land, key = u.k + fac + col, b = sprite('b' + key, 68, 66, q => BODY[u.k](q, fac, col, h)), lift = air ? pl ? 26 : 16 : 0;
  c.save(); c.globalAlpha = .26; c.translate(x + (air ? 14 : 3), y + (air ? pl ? 26 : 18 : 4)); c.rotate(u.a); c.fillStyle = '#0d1416'; c.beginPath(); if (pl) { c.ellipse(0, 0, 25, 4, 0, 0, 6.29); c.ellipse(-6, 0, 6, 20, 0, 0, 6.29); } else air ? c.ellipse(0, 0, 18, 8, 0, 0, 6.29) : c.roundRect(-19, -12, 38, 24, 4); c.fill(); c.restore();
  put(c, b, x, y - lift, u.a);
  if (TUR[u.k]) { const rec = u.cd > UNITS[u.k].cd - .12 && u.k !== 'scout' ? 3 : 0; put(c, sprite('t' + key, 72, 32, q => TUR[u.k](q, fac, col, h)), x - Math.cos(u.t) * rec, y - 1 - Math.sin(u.t) * rec, u.t); }
  if (u.k === 'miner') { const q = Math.min(1, (u.load || 0) / UNITS.miner.cap); if (q > .03) { const v = u.val / u.load, o = v > 2.4 ? 'dia' : v > 1.4 ? 'gem' : 'gold'; c.save(); c.translate(x, y); c.rotate(u.a); for (let i = 0; i < 9 * q; i++) circ(c, -14 + (i * 7) % 19, -4.5 + (i * 5) % 9, 3, i % 2 ? ORE[o].col : dark(ORE[o].col, .25)); c.restore(); } if (u.dg) { c.save(); c.translate(x, y); c.rotate(u.a); rr(c, 20, -8, 6, 16, 2.5, '#4b5153'); c.fillStyle = '#c9cfca'; for (let i = 0; i < 4; i++) c.fillRect(21 + (R.time * 20 + i) % 4, -7 + i * 4, 2, 2.4); c.restore(); if (Math.random() < .12) R.fx.push({ k: 'smoke', x: x + Math.cos(u.a) * 24, y: y + Math.sin(u.a) * 24, r: 3, l: .5, m: .5 }); } }
  if (u.pl >= 1 && UNITS[u.k].plates) for (let i = 0; i < (u.pl | 0); i++) { c.fillStyle = '#ffe08a'; c.fillRect(x - 11 + i * 4.6, y + 19, 3.4, 2.4); }
  if (u.in && u.in.length) { const e = u.in[0].k === 'eng', X = x - Math.cos(u.a) * 9, Y = y - Math.sin(u.a) * 9 - 3; circ(c, X, Y, 4, e ? fac === 'us' ? '#f0c33c' : '#e8803a' : fac === 'us' ? '#69734c' : '#59683f'); circ(c, X - 1.2, Y - 1.3, 1.3, 'rgba(255,255,255,.5)'); }
  if (u.k === 'repair') { c.save(); c.translate(x, y); c.rotate(u.t); rr(c, -4, -1.5, 19, 3, 1, '#d8a13a'); circ(c, 15, 0, 2.4, '#3a4140'); c.restore(); }
  if (air && !pl) { const ra = R.time * 26 + u.id; c.save(); c.translate(x + Math.cos(u.a) * 3, y - lift - 2 + Math.sin(u.a) * 3); circ(c, 0, 0, 21, 'rgba(225,235,235,.13)'); c.rotate(ra); c.fillStyle = 'rgba(28,34,36,.75)'; c.fillRect(-21, -1.1, 42, 2.2); if (fac === 'su') c.fillRect(-1.1, -21, 2.2, 42); circ(c, 0, 0, 2.4, '#2a3032'); c.restore(); }
}

// ---------- صور المباني ----------
const star = (c, x, y, r, f) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.571 + i * .6283, q = i % 2 ? r * .42 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fillStyle = f; c.fill(); };
function box(c, x, y, w, h, up, col) { c.fillStyle = dark(col, .42); c.fillRect(x, y + h - up, w, up); c.fillStyle = col; c.fillRect(x, y - up, w, h); c.fillStyle = lite(col, .25); c.fillRect(x, y - up, w, 2.5); c.fillRect(x, y - up, 2.5, h); c.fillStyle = dark(col, .14); c.fillRect(x + w - 2.5, y - up + 2.5, 2.5, h - 2.5); }
const NEU = { fac: 'us', col: '#c9cfc6' };
function drawHouse(c, b, col) {
  const on = b.in && b.in.length, top = b.y - (b.w > 2 ? 38 : 27); put(c, house3(b.w, b.h, b.id % 4, W && W.map.def.snow, !!on), b.x, b.y);
  if (on) { c.fillStyle = '#e8ebe6'; c.fillRect(b.x - 12, top - 26, 2, 27); poly(c, [[b.x - 10, top - 26], [b.x + 7, top - 21], [b.x - 10, top - 15]], col); }
}
function oreSprite(k, v, s) { return sprite(`O${k}${v}${s}`, 40, 40, c => { const Q = rng(v * 97 + s * 7 + k.length * 31), n = 2 + s * 2, col = ORE[k].col; c.beginPath(); for (let i = 0; i < 9; i++) { const a = i * .698, r = 11 + Q() * 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * .75 + 3); } c.closePath(); c.fillStyle = k === 'gold' ? '#5a4a3a' : k === 'gem' ? '#4a3d48' : '#4b5a63'; c.fill();
  for (let i = 0; i < n; i++) { const x = (Q() - .5) * 21, y = (Q() - .5) * 14 + 2, r = 3 + Q() * 2.6; if (k === 'gold') { poly(c, [[x - r, y + 1], [x - r * .4, y - r * .8], [x + r * .7, y - r * .6], [x + r, y + r * .4], [x, y + r * .8]], '#d99f25'); poly(c, [[x - r * .8, y], [x - r * .3, y - r * .7], [x + r * .6, y - r * .5], [x, y]], '#ffe07a'); } else { const q = k === 'gem' ? ['#d8386f', '#2fae7a', '#8a5be0'][i % 3] : '#bfeefb'; poly(c, [[x - r, y - r * .3], [x - r * .5, y - r], [x + r * .5, y - r], [x + r, y - r * .3], [x, y + r]], q); poly(c, [[x - r, y - r * .3], [x - r * .5, y - r], [x + r * .5, y - r], [x + r * .2, y - r * .3]], lite(q, .55)); poly(c, [[x, y + r], [x + r, y - r * .3], [x + r * .2, y - r * .3]], dark(q, .18)); } } }); }
const puff = (x, y, r, l) => R.fx.push({ k: 'smoke', x, y, r, l, m: l });
function drawBld(c, b, fac, col) {
  if (b.k === 'house') { drawHouse(c, b, col); smokeUp(b); return; }
  const s = bld3(b.k, fac, col), off = b.o === 0 && G && G.players[0].low;
  if (b.done < 1) { const H = b.h * TILE, W2 = b.w * TILE, q = s.width / s.W; rr(c, b.x - W2 / 2 + 1, b.y - H / 2 + 1, W2 - 2, H - 2, 4, '#8d7c5f'); const cut = s.H * (1 - b.done * .92); c.drawImage(s, 0, cut * q, s.width, (s.H - cut) * q, b.x - s.W / 2, b.y - s.H / 2 + cut, s.W, s.H - cut); c.strokeStyle = '#e2bf4a'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= b.w * 2; i++) { const x = b.x - W2 / 2 + i * TILE / 2; c.moveTo(x, b.y - H / 2); c.lineTo(x, b.y + H / 2); } for (let i = 0; i <= b.h; i++) { const y = b.y - H / 2 + i * TILE; c.moveTo(b.x - W2 / 2, y); c.lineTo(b.x + W2 / 2, y); } c.globalAlpha = .7 * (1 - b.done); c.stroke(); c.globalAlpha = 1; return; }
  rr(c, b.x - b.w * 16 - 2, b.y - b.h * 16 - 2, b.w * TILE + 4, b.h * TILE + 4, 6, col); put(c, s, b.x, b.y);
  if (PART[b.k]) put(c, part3(b.k, fac, col, b.k === 'radar' ? off ? .6 : R.time * .9 : b.t), b.x, b.y);
  if (R.fx && b.id && !off) { const q = Math.random(); if (b.k === 'smelter' && q < .07) puff(b.x - 50, b.y - 62, 5, 1.6); if (b.k === 'power' && q < .09) fac === 'su' ? q < .06 ? puff(b.x - 22 + q * 60, b.y - 44, 8, 1.9) : puff(b.x + 11, b.y - 20, 4, 1.4) : q < .04 && puff(b.x + 14, b.y - (q < .02 ? 24 : 6), 3, .8); }
  smokeUp(b);
}
function smokeUp(b) {
  const h = b.hp / b.max; if (h < .5 && Math.random() < .25) R.fx.push({ k: 'smoke', x: b.x + (Math.random() - .5) * b.w * 20, y: b.y - 14, r: 5, l: 1.4, m: 1.4 }); if (h < .28 && Math.random() < .3) R.fx.push({ k: 'fire', x: b.x + (Math.random() - .5) * b.w * 22, y: b.y - 8 + (Math.random() - .5) * b.h * 14, r: 6, l: .5, m: .5 });
}
function icon(k, fac, col, w = 72, h = 48) { // صورة زر الإنتاج
  const cv = mkc(w * 2, h * 2), c = cv.getContext('2d'); c.scale(2, 2); c.translate(w / 2, h / 2);
  if (BLDS[k]) { const d = BLDS[k], d1 = d.w === 1, s = bld3(k, fac, col), z = d1 ? 1.15 : Math.min(w / (d.w * TILE + 8), h / (d.h * TILE + 22)); c.imageSmoothingQuality = 'high'; c.scale(z, z); const y = d1 ? 5 : k === 'hq' ? 12 : 11; put(c, s, d1 ? 2 : 3, y); if (PART[k]) put(c, part3(k, fac, col, k === 'radar' ? .5 : -.5), d1 ? 2 : 3, y); } else { const inf = UNITS[k].cat === 'inf'; const z = FLY[k] ? .56 : inf ? 1.4 : UNITS[k].plane ? .95 : 1.25; c.scale(z, z); drawUnit(c, { k, id: 1, a: inf ? 0 : -.35, t: -.35, hp: 1, max: 1, mv: 0, cd: 0, load: 100, val: 100 }, -2, inf ? 2 : FLY[k] ? 58 : UNITS[k].plane ? 24 : UNITS[k].cat === 'air' ? 12 : 0, fac, col); }
  return cv;
}

// ---------- المؤثرات ----------
function burst(x, y, big) { const n = big ? 16 : 7; R.fx.push({ k: 'flash', x, y, r: big ? 34 : 15, l: .16, m: .16 }); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = (big ? 90 : 55) * Math.random(); R.fx.push({ k: i % 3 ? 'fire' : 'smoke', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 12, r: (big ? 9 : 5) * (.6 + Math.random()), l: .4 + Math.random() * .6, m: 1 }); } }
function scorch(x, y, r) { if (!R.ground) return; const c = R.ground.getContext('2d'), s = R.ground.width / W.size, g = c.createRadialGradient(x * s, y * s, 0, x * s, y * s, r * s); g.addColorStop(0, 'rgba(30,26,22,.5)'); g.addColorStop(1, 'rgba(30,26,22,0)'); c.fillStyle = g; c.fillRect((x - r) * s, (y - r) * s, r * 2 * s, r * 2 * s); }
function addFx(e) {
  if (!isVis(e.x, e.y) && !['built', 'made', 'out'].includes(e.t)) return;
  if (e.t === 'shot') { if (e.w === 'blast' || e.w === 'rocket') for (let i = 0; i < 3; i++) R.fx.push({ k: 'smoke', x: e.x - Math.cos(e.a) * i * 4, y: e.y - Math.sin(e.a) * i * 4, r: 4, l: .5, m: .5 }); R.fx.push({ k: 'flash', x: e.x, y: e.y - (e.k === 'heli' ? 16 : 0), r: e.w === 'bullet' ? 5 : 11, l: .07, m: .07 }); }
  if (e.t === 'hit') { if (['bullet', 'tower', 'flak', 'aagun'].includes(e.w)) R.fx.push({ k: 'spark', x: e.x + (Math.random() - .5) * 8, y: e.y + (Math.random() - .5) * 8, r: 3, l: .12, m: .12 }); else burst(e.x, e.y, e.big); if (e.big) scorch(e.x, e.y, 26); }
  if (e.t === 'die') { if (e.b) { for (let i = 0; i < e.w * e.h * 2; i++) burst(e.x + (Math.random() - .5) * e.w * 30, e.y + (Math.random() - .5) * e.h * 30, 1); scorch(e.x, e.y, e.w * 26); R.shake = e.quiet ? 0 : .35; } else if (UNITS[e.k].cat !== 'inf') { burst(e.x, e.y, 1); scorch(e.x, e.y, 28); } else R.fx.push({ k: 'smoke', x: e.x, y: e.y, r: 6, l: .5, m: .5 }); }
  if (e.t === 'smoke') for (let i = 0; i < 14; i++) R.fx.push({ k: 'smoke', x: e.x + (Math.random() - .5) * 44, y: e.y + (Math.random() - .5) * 34, r: 12, l: 2 + Math.random() * 2, m: 3 });
  if (e.t === 'plate') burst(e.x, e.y, 0);
  if (e.t === 'rank') for (let i = 0; i < 6; i++) R.fx.push({ k: 'star', x: e.x + (Math.random() - .5) * 26, y: e.y - 10, vy: -30 - Math.random() * 20, r: 5, l: 1.1, m: 1.1 });
  if (e.t === 'ore' && e.o === 0) R.fx.push({ k: 'txt', s: '+' + e.n, x: e.x, y: e.y - 24, vy: -20, r: 1, l: 1.6, m: 1.6 });
  if (e.t === 'weld') { const w = Math.max(1, e.w), X = e.x + (Math.random() - .5) * (e.w ? w * 26 : 20), Y = e.y + (Math.random() - .5) * (e.w ? w * 16 : 14) - (e.w ? 6 : 4); R.fx.push({ k: 'arc', x: X, y: Y, r: 9, l: .12, m: .12 }); for (let i = 0; i < 3; i++) R.fx.push({ k: 'ember', x: X, y: Y, vx: (Math.random() - .5) * 90, vy: -20 - Math.random() * 55, r: 1.5, l: .3 + Math.random() * .35, m: .6 }); if (Math.random() < .2) R.fx.push({ k: 'smoke', x: X, y: Y, r: 3, l: .7, m: .7 }); }
  if (e.t === 'heal') R.fx.push({ k: 'plus', x: e.x + (Math.random() - .5) * 20, y: e.y - 8, vy: -22, r: 3, l: .7, m: .7 });
}
function drawFx(c, dt) {
  R.fx = R.fx.filter(f => { f.l -= dt; if (f.l <= 0) return false; const q = f.l / f.m; f.x += (f.vx || 0) * dt; f.y += (f.vy || 0) * dt; if (f.vx) { f.vx *= .94; f.vy *= .94; }
    if (f.k === 'smoke') { f.y -= 14 * dt; circ(c, f.x, f.y, f.r * (2 - q), `rgba(70,72,72,${.38 * q})`); } else if (f.k === 'fire') circ(c, f.x, f.y, f.r * (.4 + q * .6), q > .5 ? `rgba(255,214,120,${q})` : `rgba(226,98,40,${q * 1.4})`); else if (f.k === 'flash') circ(c, f.x, f.y, f.r * (1.3 - q * .5), `rgba(255,240,190,${q * .8})`); else if (f.k === 'spark') circ(c, f.x, f.y, f.r * q, '#ffe9a8'); else if (f.k === 'arc') { circ(c, f.x, f.y, f.r * 1.9, `rgba(120,190,255,${q * .28})`); circ(c, f.x, f.y, f.r * .8, `rgba(190,228,255,${q * .75})`); circ(c, f.x, f.y, f.r * .34, '#ffffff'); } else if (f.k === 'ember') { f.vy += 190 * dt; circ(c, f.x, f.y, f.r * (.5 + q), q > .5 ? '#fff0b0' : '#ff9a3a'); } else if (f.k === 'star') star(c, f.x, f.y, f.r, `rgba(255,214,90,${q})`); else if (f.k === 'txt') { c.font = '700 15px "IBM Plex Sans Arabic",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = `rgba(16,24,28,${q})`; c.strokeText(f.s, f.x, f.y); c.fillStyle = `rgba(255,224,122,${q})`; c.fillText(f.s, f.x, f.y); } else if (f.k === 'plus') { c.fillStyle = `rgba(150,240,170,${q})`; c.fillRect(f.x - 4, f.y - 1.2, 8, 2.4); c.fillRect(f.x - 1.2, f.y - 4, 2.4, 8); } return true; });
  if (R.fx.length > 700) R.fx.splice(0, R.fx.length - 700);
}

// ---------- الإطار ----------
function resize() { const b = R.cv.getBoundingClientRect(); R.dpr = Math.min(2, devicePixelRatio || 1); R.w = b.width; R.h = b.height; R.cv.width = R.w * R.dpr; R.cv.height = R.h * R.dpr; }
function clampCam() { const m = R.cam, vw = R.w / m.z, vh = R.h / m.z, e = 90; m.x = vw > W.size + 2 * e ? W.size / 2 - vw / 2 : clamp(m.x, -e, W.size + e - vw); m.y = vh > W.size + 2 * e ? W.size / 2 - vh / 2 : clamp(m.y, -e, W.size + e - vh); }
const toWorld = (sx, sy) => ({ x: R.cam.x + sx / R.cam.z, y: R.cam.y + sy / R.cam.z });
function initRender() { R.ground = paintGround(W.map, Math.min(32, (Math.min(screen.width, screen.height) < 600 ? 3000 : 4096) / W.n | 0)); R.fog = mkc(W.n, W.n); R.fogD = R.fog.getContext('2d').createImageData(W.n, W.n); R.fogA = new Float32Array(W.n * W.n).fill(255); R.mini = paintGround(W.map, 4); R.fx = []; R.pings = []; R.says = []; prebake(); }
function bar(c, x, y, w, h, q, en) { c.fillStyle = 'rgba(10,16,18,.75)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); c.fillStyle = en ? '#ff5340' : q > .6 ? '#8fd06a' : q > .3 ? '#e8bd4a' : '#e0563f'; c.fillRect(x - w / 2, y, w * clamp(q, 0, 1), h); }
function frame(dt, al, ui) {
  R.time += dt; const c = R.c, m = R.cam, z = m.z * R.dpr; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#10181c'; c.fillRect(0, 0, R.cv.width, R.cv.height);
  let sx = 0, sy = 0; if (R.shake > 0) { R.shake -= dt; if (!ui.calm) { sx = (Math.random() - .5) * 7; sy = (Math.random() - .5) * 7; } }
  c.setTransform(z, 0, 0, z, (-m.x + sx) * z, (-m.y + sy) * z); c.imageSmoothingEnabled = true;
  const x0 = Math.max(0, m.x), y0 = Math.max(0, m.y), x1 = Math.min(W.size, m.x + R.w / m.z), y1 = Math.min(W.size, m.y + R.h / m.z); if (x1 > x0 && y1 > y0) { const q = R.ground.width / W.size; c.drawImage(R.ground, x0 * q, y0 * q, (x1 - x0) * q, (y1 - y0) * q, x0, y0, x1 - x0, y1 - y0); }
  const inV = (x, y, r) => x > m.x - r && y > m.y - r && x < m.x + R.w / m.z + r && y < m.y + R.h / m.z + r;
  // المعادن والخنادق
  for (const o of G.gold) { const x = (o.x + .5) * TILE, y = (o.y + .5) * TILE; if (o.a < 12 || !inV(x, y, 30)) continue; put(c, oreSprite(o.k, (o.x * 3 + o.y) % 4, Math.ceil(o.a / o.m * 3)), x, y); if (!ui.calm) { const s = Math.sin(R.time * 1.6 + o.x * 5.3 + o.y * 2.9); if (s > .95) star(c, x + (o.x % 3 - 1) * 6, y - 4, (s - .95) * 100, '#ffffffcc'); } }
  for (const q of G.trench) if (inV(q.x, q.y, 40)) drawTrench(c, q.x, q.y, q.a, 1);
  // نقاط الإمداد
  for (const q of G.points) { const x = (q.x + .5) * TILE, y = (q.y + .5) * TILE; if (!inV(x, y, 90)) continue; const col = q.o < 0 ? '#e9ecea' : G.players[q.o].col; c.strokeStyle = col; c.globalAlpha = .45; c.lineWidth = 2; c.setLineDash([9, 7]); c.beginPath(); c.arc(x, y, 80, 0, 6.29); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; rr(c, x - 17, y - 12, 38, 28, 4, 'rgba(12,18,20,.28)'); rr(c, x - 19, y - 15, 38, 28, 3, '#85776030'); box(c, x - 17, y - 5, 15, 14, 7, '#a5824f'); box(c, x + 1, y - 9, 14, 14, 9, '#8f6e42'); box(c, x + 2, y + 4, 13, 9, 5, '#6d7d70'); c.fillStyle = '#e8ebe6'; c.fillRect(x - 9, y - 42, 2.4, 38); const w = Math.sin(R.time * 3 + q.x) * 2; c.beginPath(); c.moveTo(x - 7, y - 42); c.quadraticCurveTo(x + 3, y - 45 + w, x + 15, y - 40 + w); c.lineTo(x + 15, y - 28 + w); c.quadraticCurveTo(x + 3, y - 32 + w, x - 7, y - 29); c.fillStyle = col; c.fill(); if (q.cap > 0 && q.by >= 0) { c.strokeStyle = G.players[q.by].col; c.lineWidth = 5; c.beginPath(); c.arc(x, y, 80, -1.571, -1.571 + q.cap / 100 * 6.283); c.stroke(); } }
  // اختيار ومسارات
  const sel = new Set(ui.sel);
  for (const id of ui.sel) { const e = get(id); if (!e) continue; c.strokeStyle = '#f7faf6'; c.lineWidth = 1.6; if (isB(e)) { const w = e.w * TILE, h = e.h * TILE; c.strokeRect(e.x - w / 2 - 3, e.y - h / 2 - 3, w + 6, h + 6); rallyLine(c, e, e.rally, 1); if (ui.aimW && !ui.box) rallyLine(c, e, ui.aimW, .5); if (e.k === 'tower') { c.globalAlpha = .3; c.beginPath(); c.arc(e.x, e.y, rangeOf(e), 0, 6.29); c.stroke(); c.globalAlpha = 1; } } }
  const ds = [], air = [];
  for (const b of G.blds) if ((b.o === 0 || b.seen) && inV(b.x, b.y, 90)) ds.push(b);
  for (const u of G.units) { u.rx = u.px + (u.x - u.px) * al; u.ry = u.py + (u.y - u.py) * al; if ((u.o === 0 || isVis(u.x, u.y)) && inV(u.rx, u.ry, 130)) ((UNITS[u.k].cat === 'air' && !u.land) || u.para > 0 ? air : ds).push(u); }
  for (const u of [...ds, ...air]) if (!isB(u) && sel.has(u.id)) { const r = UNITS[u.k].r + 5; c.strokeStyle = '#f7faf6'; c.lineWidth = 1.7; c.beginPath(); c.ellipse(u.rx, u.ry + 2, r, r * .82, 0, 0, 6.29); c.stroke(); }
  ds.sort((a, b) => (isB(a) ? a.y : a.ry + (a.land ? 60 : 0)) - (isB(b) ? b.y : b.ry + (b.land ? 60 : 0)));
  const paint = e => { const p = G.players[e.o] || NEU; if (isB(e)) return drawBld(c, e, p.fac, p.col);
    if (UNITS[e.k].cat !== 'air' && !(e.para > 0)) { const r = UNITS[e.k].r + 4; c.beginPath(); c.ellipse(e.rx, e.ry + 4, r, r * .72, 0, 0, 6.29); c.globalAlpha = .34; c.fillStyle = p.col; c.fill(); c.globalAlpha = .9; c.lineWidth = 1.6; c.strokeStyle = p.col; c.stroke(); c.globalAlpha = 1; } // حلقة بلون الجيش
    drawUnit(c, e, e.rx, e.ry, p.fac, p.col); };
  ds.forEach(paint);
  for (const p of W.projs) { if (p.wait > 0 || !isVis(p.x, p.y)) continue; const ox = p.ox ?? p.x, oy = p.oy ?? p.y, x = ox + (p.x - ox) * al, y = oy + (p.y - oy) * al, a = Math.atan2(p.ty - p.sy, p.tx - p.sx), D = Math.hypot(p.tx - p.sx, p.ty - p.sy); const hi = p.w === 'blast' ? Math.sin(clamp(p.prog, 0, 1) * 3.14) * Math.min(95, D * .3) : 0; if (['blast', 'rocket', 'sam', 'aam', 'siege'].includes(p.w)) { if (Math.random() < .8) R.fx.push({ k: 'smoke', x, y: y - hi, r: 2.4, l: .45, m: .45 }); if (hi) { c.fillStyle = 'rgba(12,18,20,.3)'; c.fillRect(x - 2, y - 1, 5, 3); } c.save(); c.translate(x, y - hi); c.rotate(a); rr(c, -5, -1.7, 10, 3.4, 1.5, '#e9e4d2'); circ(c, -6, 0, 2.6, '#ffb457'); c.restore(); } else { c.strokeStyle = p.w === 'shell' ? '#ffd98a' : '#fff2c0'; c.lineWidth = p.w === 'shell' ? 3 : 1.5; const L = p.w === 'shell' ? 12 : 16; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(a) * L, y - Math.sin(a) * L); c.stroke(); } }
  air.sort((a, b) => a.ry - b.ry).forEach(paint); drawFx(c, dt);
  for (const e of [...ds, ...air]) { const s = sel.has(e.id), full = e.hp >= e.max; if (isB(e)) { if (s || !full || e.done < 1) bar(c, e.x, e.y - e.h * TILE / 2 - (e.k === 'tower' ? 12 : 24), e.w * 24, 4, e.hp / e.max, foe(0, e.o)); if (e.o === 0 && (e.rep || damaged(e))) drawFix(c, e, ui.fix === e.id); } else { const y = e.ry - (FLY[e.k] ? liftOf(e) + 44 : UNITS[e.k].cat === 'air' ? 36 : 24); if (s || !full) bar(c, e.rx, y, 26, 3, e.hp / e.max, foe(0, e.o)); stars(c, e.rx, y - 7, e.rank); }
    if (isB(e) && e.k !== 'house') stars(c, e.x, e.y - e.h * TILE / 2 - 20, e.rank);
    if (isB(e) && e.o === 0 && e.done >= 1 && G.players[0].low && BLDS[e.k].use && Math.sin(R.time * 5) > -.3) bolt(c, e.x - e.w * 16 + 4, e.y - e.h * 16 - 6);
    if (e.k === 'house' && e.o >= 0) { const y = e.y - e.h * 16 - 48; c.font = '700 13px "IBM Plex Sans Arabic",sans-serif'; c.textAlign = 'center'; rr(c, e.x - 19, y - 12, 38, 17, 4, '#10181ccc'); c.fillStyle = '#fff'; c.fillText(e.in.length + '/' + e.room, e.x, y + 1); stars(c, e.x, y - 18, Math.max(...e.in.map(m => m.rank || 0))); } }
  // إطار الهدف تحت المؤشر
  const hv = ui.hover && get(ui.hover); if (hv) { const en = foe(0, hv.o), hb = isB(hv), x = hb ? hv.x : hv.rx ?? hv.x, y = (hb ? hv.y : hv.ry ?? hv.y) - (hb ? 0 : liftOf(hv)), a = hb ? hv.w * 16 + 5 : UNITS[hv.k].r + 7, b = hb ? hv.h * 16 + 5 : a, q = 9; c.strokeStyle = en ? '#ff3b2a' : '#f7faf6'; c.lineWidth = en ? 3 : 1.6; c.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(x + i * a, y + j * (b - q)); c.lineTo(x + i * a, y + j * b); c.lineTo(x + i * (a - q), y + j * b); } c.stroke(); }
  // معاينة البناء
  if (ui.place) { const d = BLDS[ui.place], ok = canPlace(0, ui.place, ui.ptx, ui.pty); for (const b of G.blds) if (b.o === 0 && b.done >= 1) { c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; c.strokeRect((b.tx - 5) * TILE, (b.ty - 5) * TILE, (b.w + 10) * TILE, (b.h + 10) * TILE); } const s = bld3(ui.place, G.players[0].fac, G.players[0].col); c.globalAlpha = .65; put(c, s, (ui.ptx + d.w / 2) * TILE, (ui.pty + d.h / 2) * TILE); c.globalAlpha = .4; c.fillStyle = ok ? '#7fe08a' : '#ef5a45'; c.fillRect(ui.ptx * TILE, ui.pty * TILE, d.w * TILE, d.h * TILE); c.globalAlpha = 1; if (ui.place === 'tower') { c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc((ui.ptx + .5) * TILE, (ui.pty + .5) * TILE, 7 * TILE, 0, 6.29); c.stroke(); } }
  if (ui.dropW) dropMark(c, ui.dropW, 0);
  // الضباب
  const D = R.fogD.data, A = R.fogA; for (let i = 0; i < A.length; i++) { const t = W.vis[i] ? 0 : W.seen[i] ? 118 : 255; A[i] += (t - A[i]) * Math.min(1, dt * 7); const j = i * 4; D[j] = 16; D[j + 1] = 24; D[j + 2] = 28; D[j + 3] = A[i]; } R.fog.getContext('2d').putImageData(R.fogD, 0, 0); c.drawImage(R.fog, 0, 0, W.size, W.size);
  for (const u of G.units) if (u.k === 'cargo' && u.o === 0 && u.n < DROP.team.length) dropMark(c, { x: u.gx, y: u.gy }, 1);
  if (ui.dropW) dropMark(c, ui.dropW, 1);
  speak(c, dt);
  // علامات الأوامر
  R.pings = R.pings.filter(p => { p.l -= dt; if (p.l <= 0) return false; c.strokeStyle = p.c; c.lineWidth = 2.5; c.globalAlpha = Math.min(1, p.l * 2.5); c.beginPath(); c.arc(p.x, p.y, 6 + p.l * 26, 0, 6.29); c.stroke(); c.globalAlpha = 1; return true; });
  c.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
  if (W.map.def.snow && !ui.calm) { while (R.flakes.length < 70) R.flakes.push({ x: Math.random(), y: Math.random(), s: .4 + Math.random() }); c.fillStyle = 'rgba(255,255,255,.75)'; for (const f of R.flakes) { f.y += dt * .07 * f.s; f.x += dt * .025 * f.s; if (f.y > 1) f.y = 0; if (f.x > 1) f.x = 0; c.fillRect(f.x * R.w, f.y * R.h, 1.4 + f.s, 1.4 + f.s); } }
  if (ui.box) { const b = ui.box, x = Math.min(b.x0, b.x1), y = Math.min(b.y0, b.y1), w = Math.abs(b.x1 - b.x0), h = Math.abs(b.y1 - b.y0); c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x, y, w, h); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.strokeRect(x, y, w, h); }
}
// علامة المفتاح: بيضاء تنتظر النقر، صفراء تتحرك أثناء الإصلاح، حمراء عند نفاد الموارد
const fixAt = b => ({ x: b.x + b.w * 16 - 2, y: b.y - b.h * 16 - (b.w === 1 ? 14 : 6), r: 13 / Math.max(.65, Math.min(1, R.cam.z)) });
function drawFix(c, b, hot) {
  const p = fixAt(b), col = b.rep ? b.poor ? '#ff6a50' : '#ffd65a' : '#f3f5f1'; circ(c, p.x + 1.5, p.y + 2, p.r, 'rgba(12,18,20,.35)'); circ(c, p.x, p.y, p.r * (hot ? 1.15 : 1), '#1c282e'); c.strokeStyle = col; c.lineWidth = hot ? 3 : 2; c.beginPath(); c.arc(p.x, p.y, p.r * (hot ? 1.15 : 1) - 1, b.rep ? -1.571 : 0, b.rep ? -1.571 + 6.283 * b.hp / b.max : 6.283); c.stroke();
  c.save(); c.translate(p.x, p.y); c.scale(p.r / 13, p.r / 13); c.rotate(-.785 + (b.rep && !b.poor ? Math.sin(R.time * 7) * .4 : 0)); c.fillStyle = col; c.fillRect(-6.5, -1.6, 9, 3.2); circ(c, -6, 0, 2.4, col); circ(c, 4.6, 0, 4.4, col); c.fillStyle = '#1c282e'; c.fillRect(4.4, -1.6, 6, 3.2); circ(c, -6, 0, .9, '#1c282e'); c.restore();
}
// خط مستقيم من المبنى إلى نقطة توجه الوحدات، بأسهم تتحرك باتجاهها
function rallyLine(c, b, r, al) {
  if (!r) return; const x0 = b.x, y0 = b.y, L = Math.hypot(r.x - x0, r.y - y0), a = Math.atan2(r.y - y0, r.x - x0), col = lite(G.players[0].col, .45); if (L < 20) return;
  c.save(); c.globalAlpha = al; c.lineCap = 'round'; c.strokeStyle = 'rgba(12,18,20,.6)'; c.lineWidth = 5; c.beginPath(); c.moveTo(x0, y0); c.lineTo(r.x, r.y); c.stroke(); c.strokeStyle = col; c.lineWidth = 2.6; c.stroke(); c.translate(x0, y0); c.rotate(a); c.strokeStyle = '#fff'; c.lineWidth = 2.2; c.beginPath(); for (let d = (R.time * 45) % 46; d < L - 8; d += 46) { c.moveTo(d - 5, -5); c.lineTo(d, 0); c.lineTo(d - 5, 5); } c.stroke(); c.restore();
  c.save(); c.globalAlpha = al; c.beginPath(); c.ellipse(r.x, r.y, 13, 9, 0, 0, 6.29); c.fillStyle = 'rgba(12,18,20,.35)'; c.fill(); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); c.fillStyle = '#fff'; c.fillRect(r.x - 1, r.y - 24, 2, 24); poly(c, [[r.x + 1, r.y - 24], [r.x + 15, r.y - 19], [r.x + 1, r.y - 13]], G.players[0].col); c.restore();
}
function speak(c, dt) { // فقاعات صياح الجنود
  R.says = (R.says || []).filter(s => { s.l -= dt; if (s.l <= 0) return false; const u = get(s.id); if (u) { s.x = isB(u) ? u.x : u.rx ?? u.x; s.y = isB(u) ? u.y - 60 : (u.ry ?? u.y); } const k = 1 / Math.max(.8, R.cam.z * .8), y = s.y - 34 - 14 * k; c.save(); c.translate(s.x, y); c.scale(k, k); c.globalAlpha = Math.min(1, s.l * 3); c.font = '700 14px "IBM Plex Sans Arabic",sans-serif'; c.textAlign = 'center'; c.direction = 'rtl'; const w = c.measureText(s.s).width + 18; rr(c, -w / 2, -14, w, 24, 7, '#fffdf4'); poly(c, [[-5, 9], [6, 9], [0, 17]], '#fffdf4'); c.fillStyle = '#8e1f14'; c.fillText(s.s, 0, 3); c.restore(); return true; });
}
function dropMark(c, w, top) { // علامة منطقة الإنزال، وتظهر فوق الظلام أيضًا
  c.save(); c.translate(w.x, w.y); if (!top) { c.globalAlpha = .16; circ(c, 0, 0, 110, '#ffffff'); } else { c.strokeStyle = '#ffffff'; c.lineWidth = 2.4; c.setLineDash([14, 9]); c.lineDashOffset = -R.time * 26; c.beginPath(); c.arc(0, 0, 110, 0, 6.29); c.stroke(); c.setLineDash([]); const s = 1 + Math.sin(R.time * 4) * .06; c.scale(s, s); chute(c, 0, 4, 1.7, G.players[0].col); } c.restore();
}
function chute(c, x, y, z, col) { c.save(); c.translate(x, y); c.scale(z, z); c.strokeStyle = '#f3f0e2'; c.lineWidth = .8; c.beginPath(); for (const q of [-10, -4, 4, 10]) { c.moveTo(q, -4); c.lineTo(0, 9); } c.stroke(); c.beginPath(); c.moveTo(-12, -4); c.bezierCurveTo(-12, -20, 12, -20, 12, -4); c.quadraticCurveTo(8, -7, 4, -4); c.quadraticCurveTo(0, -7, -4, -4); c.quadraticCurveTo(-8, -7, -12, -4); c.fillStyle = '#f3ecd6'; c.fill(); c.beginPath(); c.moveTo(-4, -4); c.quadraticCurveTo(-5, -15, 0, -16); c.quadraticCurveTo(5, -15, 4, -4); c.quadraticCurveTo(0, -7, -4, -4); c.fillStyle = col; c.fill(); rr(c, -2, 9, 4, 6, 1.6, '#3f4a34'); circ(c, 0, 8, 2.1, '#69734c'); c.restore(); }
// العداد الدائري للمظليين: صورة إنزال تُكشف مع تقدم الوقت
function drawDial(cv, p) {
  const c = cv.getContext('2d'), S = cv.width, r = S / 2, q = Math.min(1, p.drop || 0), on = p.dropT > 0, ok = on && q >= 1, k = S / 100; c.clearRect(0, 0, S, S); c.save(); c.scale(k, k); c.translate(50, 50);
  circ(c, 0, 0, 49, '#10181c'); c.save(); c.beginPath(); c.arc(0, 0, 39, 0, 6.29); c.clip(); const g = c.createLinearGradient(0, -40, 0, 40); g.addColorStop(0, '#2b6ea6'); g.addColorStop(1, '#a9d3e4'); c.fillStyle = g; c.fillRect(-40, -40, 80, 80);
  c.fillStyle = '#ffffff90'; for (const [x, y, w] of [[-22, 12, 13], [18, -14, 15], [6, 22, 17]]) { c.beginPath(); c.ellipse(x, y, w, 4.5, 0, 0, 6.29); c.ellipse(x + 4, y - 3, w * .5, 4, 0, 0, 6.29); c.fill(); } c.fillStyle = '#5f7a4b'; c.beginPath(); c.moveTo(-40, 30); c.quadraticCurveTo(-12, 20, 10, 28); c.quadraticCurveTo(26, 33, 40, 27); c.lineTo(40, 40); c.lineTo(-40, 40); c.fill();
  c.fillStyle = '#42525a'; c.beginPath(); c.ellipse(-8, -27, 15, 3, -.06, 0, 6.29); c.fill(); c.fillRect(-10, -33, 5, 12); poly(c, [[-24, -27], [-20, -34], [-17, -27]], '#42525a'); chute(c, 14, -4, 1.05, p.col); chute(c, -15, 6, 1.25, p.col); chute(c, 9, 19, .8, p.col); c.restore();
  if (!ok) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 39, -1.571 + q * 6.283, 4.712); c.closePath(); c.fillStyle = 'rgba(14,20,24,.74)'; c.fill(); }
  c.lineWidth = 6; c.strokeStyle = '#33444c'; c.beginPath(); c.arc(0, 0, 44, 0, 6.29); c.stroke(); c.lineCap = 'round'; c.strokeStyle = ok ? '#ffd65a' : p.low ? '#ff6a50' : lite(p.col, .35); if (q > .005) { c.beginPath(); c.arc(0, 0, 44, -1.571, -1.571 + q * 6.283); c.stroke(); } c.strokeStyle = '#10181c'; c.lineWidth = 1.2; for (let i = 0; i < 12; i++) { const a = i * .5236; c.beginPath(); c.moveTo(Math.cos(a) * 41, Math.sin(a) * 41); c.lineTo(Math.cos(a) * 47, Math.sin(a) * 47); c.stroke(); }
  if (ok) { c.strokeStyle = `rgba(255,214,90,${.4 + Math.sin(R.time * 5) * .35})`; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 48, 0, 6.29); c.stroke(); } else { const t = on ? Math.ceil((1 - q) * p.dropT) + '' : ''; if (t) { c.font = '700 22px "IBM Plex Sans Arabic",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = '#10181c'; c.strokeText(t, 0, 2); c.fillStyle = '#fff'; c.fillText(t, 0, 2); } else { rr(c, -9, -3, 18, 14, 3, '#f3f5f1'); c.strokeStyle = '#f3f5f1'; c.lineWidth = 3.4; c.beginPath(); c.arc(0, -3, 6, 3.14, 6.29); c.stroke(); } } c.restore();
}
function bolt(c, x, y) { circ(c, x, y, 10, '#1c282e'); poly(c, [[x + 2, y - 7], [x - 5, y + 1.5], [x - .5, y + 1.5], [x - 2, y + 7], [x + 5, y - 1.5], [x + .5, y - 1.5]], '#ffd65a'); }
const stars = (c, x, y, n) => { for (let i = 0; i < (n || 0); i++) { star(c, x + (i - (n - 1) / 2) * 11, y, 6, '#10181c'); star(c, x + (i - (n - 1) / 2) * 11, y, 4.8, '#ffd65a'); } };
function drawMini(cv) {
  const S = cv.width, c = cv.getContext('2d'), k = S / W.size; c.imageSmoothingEnabled = true; c.drawImage(R.mini, 0, 0, S, S); c.drawImage(R.fog, 0, 0, S, S);
  for (const o of G.gold) if (o.a > 12 && W.seen[o.y * W.n + o.x]) { c.fillStyle = ORE[o.k].col; c.fillRect(o.x * TILE * k, o.y * TILE * k, 4, 4); }
  for (const q of G.points) { const x = (q.x + .5) * TILE * k, y = (q.y + .5) * TILE * k, i = cellOf((q.x + .5) * TILE, (q.y + .5) * TILE); c.fillStyle = '#10181c'; c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x + 7, y); c.lineTo(x, y + 7); c.lineTo(x - 7, y); c.fill(); c.fillStyle = q.o < 0 || !W.seen[i] && q.o ? '#f0f3ef' : G.players[q.o].col; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y); c.lineTo(x, y + 5); c.lineTo(x - 5, y); c.fill(); }
  for (const b of G.blds) if (b.o === 0 || b.seen) { c.fillStyle = (G.players[b.o] || NEU).col; c.fillRect(b.tx * TILE * k, b.ty * TILE * k, b.w * TILE * k + 1, b.h * TILE * k + 1); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; c.strokeRect(b.tx * TILE * k, b.ty * TILE * k, b.w * TILE * k + 1, b.h * TILE * k + 1); }
  for (const u of G.units) if (u.o === 0 || isVis(u.x, u.y)) { c.fillStyle = lite(G.players[u.o].col, .25); c.fillRect(u.x * k - 2, u.y * k - 2, 4.5, 4.5); }
  const a = G.players[0].alert; if (a && G.time - a.t < 3) { c.strokeStyle = '#ff6a50'; c.lineWidth = 3; c.beginPath(); c.arc(a.x * k, a.y * k, 6 + (G.time - a.t) * 9 % 18, 0, 6.29); c.stroke(); }
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(R.cam.x * k, R.cam.y * k, R.w / R.cam.z * k, R.h / R.cam.z * k);
}
