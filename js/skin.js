// زينة لوحة الأوامر: معدن محفور بنقش هندسي عربي. نجمة ثمانية (خاتم) وصليبها للأمريكيين، ونجمة سداسية للسوفييت.
// كل قطعة ترسمها هذه الدوال، وتحل محلها صورة من art/art.js باسم ui_us_plate أو ui_su_card وهكذا إن وُجدت.
const SKIN = {
  us: { base: '#1c2a35', lo: '#111b23', hi: '#3d5567', rim: '#9fd2ee', rim2: '#4f7f9d', glow: '#58b4e6', n: 8 },
  su: { base: '#30221e', lo: '#1b1210', hi: '#5e4338', rim: '#e6b878', rim2: '#94683d', glow: '#f0703c', n: 6 },
};
const starPath = (c, x, y, R, n, rot = 0) => { const k = n === 8 ? .7654 : .5774; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, r = i % 2 ? R * k : R; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); };
// حفر: خط داكن وتحته خط ضوء
function engrave(c, draw, w, deep, light) { c.lineJoin = 'miter'; c.save(); c.translate(w * .55, w * .7); c.strokeStyle = light; c.lineWidth = w; draw(); c.stroke(); c.restore(); c.strokeStyle = deep; c.lineWidth = w; draw(); c.stroke(); }
const SKINS = {
  // لوح معدني يتكرر بلا فواصل
  plate(f) {
    const S = SKIN[f], w = 216, h = S.n === 8 ? 216 : 374, cv = mkc(w, h), c = cv.getContext('2d'), Q = rng(f === 'us' ? 41 : 77); c.fillStyle = S.base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const y = Q() * h, x = Q() * w, l = 30 + Q() * 120; c.fillStyle = Q() < .5 ? 'rgba(255,255,255,.014)' : 'rgba(0,0,0,.035)'; c.fillRect(x, y, l, 1); c.fillRect(x - w, y, l, 1); } // تمشيط المعدن
    const at = S.n === 8 ? [[.5, .5]] : [[.5, .5], [0, 0], [1, 0], [0, 1], [1, 1]], R = w / 2, d = 'rgba(0,0,0,.42)', l = 'rgba(255,255,255,.07)';
    for (const [x, y] of at) { const X = x * w, Y = y * h; starPath(c, X, Y, R, S.n); c.fillStyle = 'rgba(0,0,0,.09)'; c.fill(); engrave(c, () => starPath(c, X, Y, R, S.n), 2.6, d, l); engrave(c, () => starPath(c, X, Y, R * .8, S.n), 1.3, d, l); engrave(c, () => starPath(c, X, Y, R * .42, S.n, Math.PI / S.n), 1.8, d, l);
      for (let i = 0; i < S.n; i++) { const a = i * 2 * Math.PI / S.n + Math.PI / S.n, k = S.n === 8 ? .7654 : .5774; engrave(c, () => { c.beginPath(); c.moveTo(X + Math.cos(a) * R * .42, Y + Math.sin(a) * R * .42); c.lineTo(X + Math.cos(a) * R * .8 * k, Y + Math.sin(a) * R * .8 * k); }, 1.3, d, l); } }
    return cv;
  },
  // إطار بزوايا مشطوفة وحافة باردة، يُستخدم بتقسيم تسعي (الزاوية 40 من 160)
  card(f, on) {
    const S = SKIN[f], N = 160, cv = mkc(N, N), c = cv.getContext('2d'), cut = 22, P = (i, q) => { c.beginPath(); c.moveTo(i + q, i); c.lineTo(N - i - q, i); c.lineTo(N - i, i + q); c.lineTo(N - i, N - i - q); c.lineTo(N - i - q, N - i); c.lineTo(i + q, N - i); c.lineTo(i, N - i - q); c.lineTo(i, i + q); c.closePath(); };
    P(1, cut); c.fillStyle = '#070b0d'; c.fill(); P(4, cut - 2); let g = c.createLinearGradient(0, 0, N * .5, N); g.addColorStop(0, on ? '#ffffff' : S.rim); g.addColorStop(.3, on ? S.rim : S.rim2); g.addColorStop(.65, on ? S.glow : S.hi); g.addColorStop(1, on ? S.rim : S.lo); c.fillStyle = g; c.fill();
    P(on ? 12 : 9, cut - (on ? 7 : 5)); c.fillStyle = '#080d10'; c.fill(); P(on ? 14 : 12, cut - (on ? 8 : 6)); g = c.createLinearGradient(0, 0, 0, N); g.addColorStop(0, S.hi); g.addColorStop(.55, S.base); g.addColorStop(1, S.lo); c.fillStyle = g; c.fill();
    for (const [x, y] of [[27, 27], [N - 27, 27]]) { starPath(c, x, y, 9, S.n, S.n === 8 ? Math.PI / 8 : Math.PI / 6); c.fillStyle = 'rgba(0,0,0,.4)'; c.fill(); starPath(c, x, y, 6, S.n, S.n === 8 ? Math.PI / 8 : Math.PI / 6); c.fillStyle = on ? '#fff' : S.rim2; c.fill(); }
    return cv;
  },
  cardon: f => SKINS.card(f, true),
  // إطار الخريطة: حزام نقش بين حافتين، ونجمة كبيرة في كل زاوية
  map(f) {
    const S = SKIN[f], N = 360, B = 44, cv = mkc(N, N), c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, N, N); g.addColorStop(0, S.hi); g.addColorStop(.5, S.base); g.addColorStop(1, S.lo); c.fillStyle = '#070b0d'; c.fillRect(0, 0, N, N); c.fillStyle = g; c.fillRect(4, 4, N - 8, N - 8);
    const s = 34, n = 8, step = (N - 2 * B) / n; for (let i = 0; i < n; i++) for (const q of [0, 1, 2, 3]) { const u = B + step * (i + .5), v = B / 2, [x, y] = [[u, v], [N - v, u], [u, N - v], [v, u]][q]; engrave(c, () => starPath(c, x, y, step / 2, S.n, q % 2 ? Math.PI / 2 : 0), 2, 'rgba(0,0,0,.5)', 'rgba(255,255,255,.1)'); starPath(c, x, y, step * .16, S.n); c.fillStyle = S.rim2; c.fill(); }
    c.lineWidth = 3; c.strokeStyle = S.rim2; c.strokeRect(5.5, 5.5, N - 11, N - 11); c.strokeStyle = S.rim; c.strokeRect(B - 2, B - 2, N - 2 * B + 4, N - 2 * B + 4); c.fillStyle = '#070b0d'; c.fillRect(B, B, N - 2 * B, N - 2 * B);
    for (const [x, y] of [[B / 2, B / 2], [N - B / 2, B / 2], [B / 2, N - B / 2], [N - B / 2, N - B / 2]]) { c.fillStyle = '#0a1013'; c.fillRect(x - B / 2 + 4, y - B / 2 + 4, B - 5, B - 5); starPath(c, x, y, s / 2, S.n); c.fillStyle = S.rim; c.fill(); starPath(c, x, y, s * .3, S.n, Math.PI / S.n); c.fillStyle = S.base; c.fill(); starPath(c, x, y, s * .14, S.n); c.fillStyle = S.glow; c.fill(); }
    return cv;
  },
  // زر أوامر
  btn(f, on) {
    const S = SKIN[f], N = 120, cv = mkc(N, N), c = cv.getContext('2d'), P = (i, q) => { c.beginPath(); c.moveTo(i + q, i); c.lineTo(N - i, i); c.lineTo(N - i, N - i - q); c.lineTo(N - i - q, N - i); c.lineTo(i, N - i); c.lineTo(i, i + q); c.closePath(); }; P(1, 18); c.fillStyle = '#070b0d'; c.fill(); P(4, 17); let g = c.createLinearGradient(0, 0, 0, N); g.addColorStop(0, on ? '#fff' : S.rim2); g.addColorStop(1, on ? S.rim : S.lo); c.fillStyle = g; c.fill(); P(7, 15); g = c.createLinearGradient(0, 0, 0, N); g.addColorStop(0, on ? S.rim : S.hi); g.addColorStop(1, on ? S.glow : S.base); c.fillStyle = g; c.fill(); return cv;
  },
  btnon: f => SKINS.btn(f, true),
};
const skinDone = {};
function dress(node, f) { // يضع زينة الجيش على اللوحة
  if (!skinDone[f]) skinDone[f] = Object.fromEntries(Object.keys(SKINS).map(k => { const a = artOf(`ui_${f}_${k}`); let cv = SKINS[k](f); if (a) { const N = cv.width, H = cv.height; cv = mkc(N, H); const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(a.img, N / 2 - a.x / a.s, H / 2 - a.y / a.s, 512 / a.s, 512 / a.s); } return [k, cv.toDataURL()]; }));
  for (const k in skinDone[f]) node.style.setProperty('--s-' + k, `url("${skinDone[f][k]}")`); for (const [k, v] of Object.entries(SKIN[f])) if (typeof v === 'string') node.style.setProperty('--k-' + k, v);
}
// أيقونات اللوحة
const GLYPH = {
  def: '<path d="M12 1l9 3.500v7c0 5.500-3.800 9.500-9 11.500-5.200-2-9-6-9-11.500v-7z"/><path d="M12 5v13.500c-3.300-1.600-5.500-4.200-5.500-7.500V7z" fill="#0008"/>',
  bld: '<path d="M2 21V11l6-4v4l6-4v4l3-2V3h3v18z"/><path d="M5 15h3v3H5zM10.500 15h3v3h-3z" fill="#0008"/>', inf: '<path d="M5 9.500C5 5 8 3 12 3s7 2 7 6.500l1.500 1.500h-17z"/><path d="M8 12h8v2c0 2-2 3.500-4 3.500S8 16 8 14zM3 22c0-3 2.500-4.500 5.500-4.500 1 1.200 2.200 1.600 3.500 1.600s2.500-.4 3.500-1.600C18.500 17.500 21 19 21 22z"/>',
  veh: '<path d="M1 6h12v10H1zM14 9h4.500L23 13v3h-9z"/><circle cx="6" cy="18" r="2.800"/><circle cx="18" cy="18" r="2.800"/>', tnk: '<path d="M6 8h8l1.500 1H24v2h-8.500l-1 2.500H5.500z"/><path d="M3 14.500h18l2 2.500-3 4H4l-3-4z"/><path d="M6 17h2v2H6zM11 17h2v2h-2zM16 17h2v2h-2z" fill="#0008"/>', air: '<path d="M12 1c1.200 1 1.600 3 1.600 5.500L23 13v2.500l-9.400-2.700-.5 5 2.900 2.200v2L12 21l-4 1v-2l2.900-2.200-.5-5L1 15.500V13l9.400-6.500C10.400 4 10.800 2 12 1z"/>',
  sea: '<path d="M1.500 15h21l-3 6H5z"/><path d="M6 10h7v4H6zM8 6h3v3H8zM14.500 11.500h7V13h-7z"/><path d="M9 2h1v4H9z"/>', army: '<path d="M12 2l3 3v4h-6V5zM5 9l3 3v3H2v-3zM19 9l3 3v3h-6v-3z"/><path d="M8 11h8l1 6H7zM1 17h6v5H1zM17 17h6v5h-6zM8.500 18.500h7V22h-7z"/>', dig: '<path d="M15 2l7 7-2 2-2.500-1.200-6 6L13 17l-7 5.500L1.500 18 7 11l1.200 1.500 6-6L13 4z"/>', move: '<path d="M10 4v5c8 0 12 4 12 11-3-4-6-5-12-5v5l-8-8z"/>', stop: '<path d="M7.500 2h9L22 7.500v9L16.500 22h-9L2 16.500v-9z"/><path d="M7 10h10v4H7z" fill="#0009"/>',
  fix: '<path d="M21.500 6.500l-3.700 3.700-3-.9-.9-3L17.600 2.500A6 6 0 0 0 10 10L2.500 17.500a2.800 2.800 0 0 0 4 4L14 14a6 6 0 0 0 7.500-7.500z"/>', sell: '<circle cx="12" cy="12" r="10"/><path d="M12 5.500l1.700 4.200 4.300 2.300-4.300 2.300L12 18.500l-1.700-4.200L6 12l4.300-2.300z" fill="#0009"/>', clear: '<path d="M5 2l7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z"/>', box: '<path d="M2 2h7v3H5v4H2zM15 2h7v7h-3V5h-4zM2 15h3v4h4v3H2zM19 15h3v7h-7v-3h4z"/>', home: '<path d="M4 2h2v20H4zM7 3h14l-4 5 4 5H7z"/>',
  coin: '<path d="M4 15l4-8h8l4 8zM1 22l3-6h7l1 3 1-3h7l3 6z"/>', bolt: '<path d="M14 1L3 14h7l-1 9 12-14h-8z"/>', pop: '<circle cx="8" cy="7" r="4"/><circle cx="17" cy="8" r="3"/><path d="M1 21c0-6 3-9 7-9s7 3 7 9zM16 21c0-4-.7-6-2-8 5-2 9 1 9 8z"/>', lock: '<path d="M6 10V7a6 6 0 0 1 12 0v3h2v12H4V10zm3 0h6V7a3 3 0 0 0-6 0z"/>',
}, glyph = k => `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true">${GLYPH[k]}</svg>`;
