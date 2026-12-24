// الخرائط: كل خريطة تُرسم في ربع واحد ثم تُدار أربع مرات، فتتساوى فرص كل المواقع.
const MAPS = [
  {
    id: 'pine', name: 'وادي الصنوبر', n: 60, m: 88, l: 124, veins: [[26, 11, 'gem'], [23, 24, 'dia']], houses: [[13, 21, 2, 2], [36, 11, 3, 3]], info: 'نهر وأربعة جسور',
    pal: { g: ['#7f8f55', '#8f9a5e', '#6f8250'], road: '#a8946b', shore: '#b9a878', water: '#3f7f8f', deep: '#2f6878', rock: '#7d776b', rockTop: '#a39c8b', tree: ['#38573a', '#4a6d45'] },
    make(m) {
      m.blob(29.5, 29.5, 5, T.WATER); m.line(29.5, 27, 32, 14, 2.2, T.WATER); m.line(32, 14, 29.5, -1, 2.4, T.WATER);
      m.blob(22, 8, 2.6, T.TREE); m.blob(20, 20, 2.6, T.ROCK); m.blob(8, 22, 2.8, T.TREE); m.blob(23, 14, 1.6, T.TREE);
      m.blob(15, 25, 1.8, T.ROCK); m.blob(2, 2, 3, T.TREE); m.blob(14, 1, 2, T.TREE);
      m.line(9, 9, 18, 14, 1, T.ROAD); m.line(18, 14, 42, 17, 1.1, T.ROAD); m.line(42, 17, 50, 9, 1, T.ROAD);
    },
    points: [[17, 8], [9, 17], [25, 18], [29, 21]],
  },
  {
    id: 'ice', name: 'خليج الجليد', n: 68, m: 94, l: 130, veins: [[18, 28, 'gem'], [28, 29, 'dia']], houses: [[15, 17, 2, 2], [36, 18, 3, 3]], info: 'بحيرات وهضبة وسطى', snow: true,
    pal: { g: ['#dfe6e8', '#eef2f2', '#ccd8dd'], road: '#b9bdb9', shore: '#c3dbe3', water: '#5d9db5', deep: '#3f7f9c', rock: '#77838c', rockTop: '#b9c5cc', tree: ['#38564f', '#dfeaea'] },
    make(m) {
      m.blob(33.5, 6, 5.5, T.WATER); m.blob(30, 1, 5, T.WATER); m.blob(37, 1, 5, T.WATER);
      m.line(25, 25, 30, 22, 1.7, T.ROCK); m.line(25, 25, 22, 30, 1.7, T.ROCK);
      m.blob(20, 15, 2.4, T.WATER); m.blob(14, 23, 1.8, T.TREE); m.blob(24, 10, 1.9, T.TREE); m.blob(2, 3, 2.6, T.TREE);
      m.blob(28, 16, 1.5, T.ROCK); m.line(9, 9, 24, 21, .9, T.ROAD); m.line(33.5, 15, 33.5, 33, .9, T.ROAD);
    },
    points: [[18, 9], [10, 19], [33, 14], [31, 31]],
  },
  {
    id: 'mesa', name: 'هضبة النحاس', n: 76, m: 100, l: 136, veins: [[26, 28, 'gem'], [32, 37, 'dia']], houses: [[13, 21, 2, 2], [28, 16, 3, 3]], info: 'أخاديد وممرات ضيقة',
    pal: { g: ['#cf9f68', '#dcae76', '#bd8a56'], road: '#e2c394', shore: '#d8c08c', water: '#4f9a96', deep: '#3b7f7d', rock: '#95532f', rockTop: '#c27a4b', tree: ['#6f7c42', '#87924e'] },
    make(m) {
      m.line(20, 1, 20, 7, 1.8, T.ROCK); m.line(20, 14, 21, 24, 2, T.ROCK); m.line(21, 24, 13, 27, 1.7, T.ROCK);
      m.line(31, 11, 38, 14, 1.9, T.ROCK); m.line(30, 22, 32, 29, 1.7, T.ROCK); m.blob(37.5, 37.5, 2.6, T.WATER);
      m.blob(27, 5, 1.4, T.TREE); m.blob(26, 17, 1.2, T.TREE); m.blob(2, 14, 1.6, T.TREE); m.blob(37, 5, 1.8, T.ROCK);
      m.line(9, 9, 19, 10.5, .9, T.ROAD); m.line(19, 10.5, 33, 18, .9, T.ROAD); m.line(33, 18, 37.5, 31, .9, T.ROAD);
    },
    points: [[17, 5], [6, 18], [26, 12], [37, 20], [35, 33]],
  },
  {
    id: 'port', name: 'مدينة الميناء', n: 84, m: 104, l: 140, info: 'مدينة بيوتها تصلح للتحصّن', veins: [[20, 31, 'gem'], [38, 38, 'dia']],
    houses: [[25, 25, 3, 3], [31, 25, 3, 3], [37, 25, 2, 2], [25, 31, 2, 2], [31, 31, 3, 3], [37, 31, 3, 3], [25, 37, 3, 3], [31, 37, 2, 2], [30, 13, 3, 3], [36, 16, 2, 2], [15, 26, 3, 3], [20, 18, 2, 2]],
    pal: { g: ['#8d938c', '#9a9f95', '#7f877f'], road: '#5d6468', shore: '#b7b19f', water: '#3b7690', deep: '#2a5c76', rock: '#6d7074', rockTop: '#9a9da0', tree: ['#4b6a49', '#61805a'] },
    make(m) {
      m.rect(33, 0, 50, 7, T.WATER);
      for (let v = 23; v <= 41; v += 6) m.line(23, v, 41.5, v, .8, T.ROAD);
      for (let v = 23; v <= 41; v += 6) m.line(v, 23, v, 41.5, .8, T.ROAD);
      m.line(9, 9, 23, 23, 1, T.ROAD); m.blob(25, 4, 1.8, T.TREE); m.blob(2, 2, 2.2, T.TREE); m.blob(17, 21, 1.3, T.TREE);
    },
    points: [[19, 9], [10, 20], [28, 20], [41, 11], [40, 40]],
  },
];

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function buildMap(id, size) {
  // المقاسات الأكبر تمدّد الرسم نفسه، فتبتعد القواعد وتتسع الممرات
  const def = MAPS.find(d => d.id === id), n = def[size] || def.n, F = n / def.n, sc = v => (v + .5) * F - .5, t = new Uint8Array(n * n), R = rng(n * 977);
  const wob = Array.from({ length: 16 }, () => R() * .7);
  const rot = (x, y) => { const o = []; for (let i = 0; i < 4; i++) { o.push([x, y]); [x, y] = [n - 1 - y, x]; } return o; };
  const set = (x, y, v) => { for (const [a, b] of rot(x, y)) if (a >= 0 && b >= 0 && a < n && b < n) { const i = b * n + a; t[i] = v === T.ROAD && (t[i] === T.WATER || t[i] === T.BRIDGE) ? T.BRIDGE : v; } };
  const m = {
    blob(cx, cy, r, v) {
      cx = sc(cx); cy = sc(cy); r *= F;
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const a = Math.atan2(y - cy, x - cx), w = r > 2 ? wob[Math.floor((a + Math.PI) / 6.284 * 15.9)] : 0;
        if (x >= 0 && y >= 0 && x < n && y < n && Math.hypot(x - cx, y - cy) <= r + w - .2) set(x, y, v);
      }
    },
    line(x0, y0, x1, y1, w, v) {
      x0 = sc(x0); y0 = sc(y0); x1 = sc(x1); y1 = sc(y1); w *= v === T.ROAD ? F ** .4 : F ** .8;
      const c = new Set(), L = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let i = 0; i <= L; i++) { const cx = x0 + (x1 - x0) * i / L, cy = y0 + (y1 - y0) * i / L; for (let y = Math.floor(cy - w); y <= cy + w; y++) for (let x = Math.floor(cx - w); x <= cx + w; x++) if (x >= 0 && y >= 0 && x < n && y < n && Math.hypot(x - cx, y - cy) <= w) c.add(y * n + x); }
      for (const i of c) set(i % n, i / n | 0, v);
    },
    rect(x0, y0, x1, y1, v) { x0 = Math.round(sc(x0)); y0 = Math.round(sc(y0)); x1 = Math.round(sc(x1)); y1 = Math.round(sc(y1)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); },
  };
  def.make(m);
  const clear = (cx, cy, r) => { for (const [a, b] of rot(cx, cy)) for (let y = Math.max(0, Math.floor(b - r)); y <= Math.min(n - 1, b + r); y++) for (let x = Math.max(0, Math.floor(a - r)); x <= Math.min(n - 1, a + r); x++) if (Math.hypot(x - a, y - b) <= r && !PASS[t[y * n + x]]) t[y * n + x] = T.GROUND; };
  const S0 = Math.round(sc(8)), home = [S0 - 4, S0 + 7, 'gold'], P0 = def.points.map(p => p.map(v => Math.round(sc(v)))), V0 = [home, ...def.veins.map(([x, y, k]) => [Math.round(sc(x)), Math.round(sc(y)), k])];
  clear(S0, S0, 8.5);
  for (const p of P0) clear(p[0], p[1], 2.3);
  for (const v of V0) clear(v[0], v[1], 3);
  const seen = new Set(), points = [];
  for (const p of P0) for (const [x, y] of rot(p[0], p[1])) {
    if (points.some(q => Math.hypot(q.x - x, q.y - y) < 5)) continue;
    if (!seen.has(y * n + x)) { seen.add(y * n + x); points.push({ x, y, o: -1, by: -1, cap: 0 }); }
  }
  const starts = rot(S0, S0), far = (x, y, d) => starts.every(s => Math.hypot(s[0] - x, s[1] - y) > d);
  // بيوت محايدة
  const houses = [], taken = new Set();
  for (const [hx, hy, w0, h0] of def.houses) {
    let x = Math.round(sc(hx)), y = Math.round(sc(hy)), w = w0, h = h0;
    for (let i = 0; i < 4; i++) {
      const cells = []; for (let b = -1; b <= h; b++) for (let a = -1; a <= w; a++) cells.push([x + a, y + b]);
      const ok = cells.every(([a, b]) => a > 0 && b > 0 && a < n - 1 && b < n - 1 && !taken.has(b * n + a)) && far(x + w / 2, y + h / 2, 9) && points.every(p => Math.hypot(p.x + .5 - x - w / 2, p.y + .5 - y - h / 2) > 3);
      if (ok) { houses.push({ x, y, w, h }); for (const [a, b] of cells) { taken.add(b * n + a); if (!PASS[t[b * n + a]]) t[b * n + a] = T.GROUND; } }
      [x, y, w, h] = [n - y - h, x, h, w];
    }
  }
  // عروق المعادن
  const gold = [], at = new Set();
  for (const [vx, vy, k] of V0) for (const [cx, cy] of rot(vx, vy)) for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
    const i = y * n + x; if (x < 1 || y < 1 || x >= n - 1 || y >= n - 1 || Math.hypot(x - cx, y - cy) > (k === 'gold' ? 1.9 : 1.5) || !PASS[t[i]] || t[i] === T.BRIDGE || taken.has(i) || at.has(i) || points.some(p => Math.hypot(p.x - x, p.y - y) < 1.8)) continue;
    at.add(i); gold.push({ x, y, k, a: ORE[k].a, m: ORE[k].a });
  }
  return { def, n, t, points, starts, houses, gold };
}

if (typeof module !== 'undefined') Object.assign(globalThis, { MAPS, buildMap, rng });
