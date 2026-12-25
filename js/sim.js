// محرك المحاكاة: لا يعتمد على المتصفح. حالة المباراة G كائن JSON بسيط، والمراجع بين العناصر بالمعرّف id.
let G = null;          // حالة المباراة
let W = null;          // بيانات مشتقة: الخريطة والحواجز والمسارات
const DT = .05;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- إنشاء مباراة ----------
function newGame(o) {
  const map = buildMap(o.map, o.size);
  G = { opt: o, time: 0, tick: 0, nid: 1, players: [], units: [], blds: [], points: map.points, gold: map.gold, trench: [], bridges: [], over: null };
  const slot = Math.floor(Math.random() * 4);
  const slots = [slot, ...({ 1: [2], 2: [1, 3], 3: [1, 2, 3] })[o.foes].map(k => (slot + k) % 4)];
  const used = { us: 0, su: 0 }, other = o.fac === 'us' ? 'su' : 'us';
  slots.forEach((s, i) => {
    const pick = i && o.foeFac && o.foeFac[i - 1], fac = i === 0 ? o.fac : pick === 'rnd' ? Math.random() < .5 ? 'us' : 'su' : pick || other;
    const col = FACTIONS[fac].colors[used[fac]++];
    G.players.push({
      i, fac, col, team: i === 0 ? 0 : o.ally ? 1 : i, ai: i > 0, alive: true, slot: s, money: o.funds,
      q: { inf: [], veh: [], air: [] }, rate: 0, cap: 0, pop: 0, alert: null, gavg: 0, stats: { made: 0, lost: 0, kills: 0, mined: 0 },
      mind: i ? { next: 2 + i, wave: LEVELS[o.level].wave, atkAt: LEVELS[o.level].first + (i - 1) * 45, sent: {} } : null,
    });
  });
  initWorld(map);
  for (const p of G.players) {
    const [cx, cy] = map.starts[p.slot], b = addBld(p.i, 'hq', cx - 1, cy - 1); b.done = 1;
    const dx = Math.sign(map.n / 2 - cx), dy = Math.sign(map.n / 2 - cy);
    ['rifle', 'rifle', 'scout'].forEach((k, j) => addUnit(p.i, k, (cx + dx * 3 + .5) * TILE + (j - 1) * 26 * -dy, (cy + dy * 3 + .5) * TILE + (j - 1) * 26 * dx));
  }
  addHouses(map); economy(); updateFog();
  return G;
}

function addHouses(map) {
  for (const h of map.houses) { const b = { id: G.nid++, o: -1, k: 'house', tx: h.x, ty: h.y, w: h.w, h: h.h, x: (h.x + h.w / 2) * TILE, y: (h.y + h.h / 2) * TILE, hp: BLDS.house.hp * h.w * h.h / 6, done: 1, cd: 0, tg: 0, t: 0, rally: null, rep: false, seen: false, in: [], st: h.st || 0, room: h.st === 1 ? 6 : h.w * h.h > 4 ? 5 : 3 }; b.max = b.hp; G.blds.push(b); W.byId.set(b.id, b); }
  for (const q of map.oils || []) { const b = { id: G.nid++, o: -1, k: 'oil', tx: q.x, ty: q.y, w: 2, h: 2, x: (q.x + 1) * TILE, y: (q.y + 1) * TILE, hp: BLDS.oil.hp, max: BLDS.oil.hp, done: 1, cd: 0, tg: 0, t: 0, rally: null, rep: false, seen: false }; G.blds.push(b); W.byId.set(b.id, b); }
  reblock();
}
function initWorld(map) {
  W = { map, n: map.n, size: map.n * TILE, block: new Uint8Array(map.n * map.n), bAt: new Int32Array(map.n * map.n), fields: new Map(), byId: new Map(), grid: new Map(), projs: [], ev: [], vis: new Uint8Array(map.n * map.n), seen: new Uint8Array(map.n * map.n), ore: new Set(G.gold.map(c => c.y * map.n + c.x)) };
  for (const e of [...G.units, ...G.blds]) W.byId.set(e.id, e);
  G.bridges = G.bridges || []; W.bridges = findBridges(map); W.brAt = new Int16Array(map.n * map.n).fill(-1); W.bridges.forEach((b, i) => { G.bridges[i] = G.bridges[i] || { down: 0, fuse: 0 }; for (const c of b.cells) W.brAt[c] = i; });
  reblock();
}
// كل جسر: مربعاته، ونقطة عمل على كل ضفة
function findBridges(map) {
  const { n, t } = map, seen = new Set(), out = [], grow = (s, ok) => { const q = [s]; seen.add(s); for (const k of q) for (const j of [k - 1, k + 1, k - n, k + n, k - n - 1, k - n + 1, k + n - 1, k + n + 1]) if (!seen.has(j) && ok(j)) { seen.add(j); q.push(j); } return q; };
  for (let i = 0; i < n * n; i++) if (t[i] === T.BRIDGE && !seen.has(i)) {
    const cells = grow(i, j => t[j] === T.BRIDGE), cx = cells.reduce((s, c) => s + c % n, 0) / cells.length, cy = cells.reduce((s, c) => s + (c / n | 0), 0) / cells.length, rim = new Set(); for (const c of cells) for (const j of [c - 1, c + 1, c - n, c + n]) if (PASS[t[j]] && t[j] !== T.BRIDGE) rim.add(j);
    let far = [0, 0, -1]; const L = [...rim]; for (const a of L) for (const b of L) { const d = Math.hypot(a % n - b % n, (a / n | 0) - (b / n | 0)); if (d > far[2]) far = [a, b, d]; }
    const ends = [0, 1].map(k => { const G2 = L.filter(c => { const d = q => Math.hypot(c % n - q % n, (c / n | 0) - (q / n | 0)); return d(far[k]) < d(far[1 - k]); }), x = G2.reduce((s, c) => s + c % n, 0) / (G2.length || 1), y = G2.reduce((s, c) => s + (c / n | 0), 0) / (G2.length || 1), l = Math.hypot(x - cx, y - cy) || 1; let X = Math.round(x + (x - cx) / l), Y = Math.round(y + (y - cy) / l); if (!PASS[t[Y * n + X]] || t[Y * n + X] === T.BRIDGE) { X = far[k] % n; Y = far[k] / n | 0; } return { x: (X + .5) * TILE, y: (Y + .5) * TILE }; });
    if (L.length > 1) out.push({ cells, ends, x: (cx + .5) * TILE, y: (cy + .5) * TILE });
  } return out;
}
function blowBridge(i, by) {
  const b = W.bridges[i]; Object.assign(G.bridges[i], { down: 1, fuse: 0 }); W.ev.push({ t: 'bridge', i, down: 1, x: b.x, y: b.y });
  for (const u of G.units) if (u.hp > 0 && armOf(u) !== 'air' && !(u.para > 0) && W.brAt[cellOf(u.x, u.y)] === i) kill(u, foe(by, u.o) ? by : -1); // من عليه يسقط معه
  reblock();
}
function fixBridge(i) { const b = W.bridges[i]; Object.assign(G.bridges[i], { down: 0, fuse: 0 }); reblock(); W.ev.push({ t: 'bridge', i, down: 0, x: b.x, y: b.y }); }
function stepBridge(u, d) {
  const i = u.ord.b, b = G.bridges[i], eng = u.k === 'eng'; if (!b || (eng ? !b.down : u.k !== 'sapper' || b.down || b.fuse)) { u.ord = null; u.hx = u.x; u.hy = u.y; return; }
  if (Math.hypot(u.ord.x - u.x, u.ord.y - u.y) > 26) { go(u, u.ord.x, u.ord.y, d, false); return; }
  u.work = (u.work || 0) + DT; u.t = u.a = turn(u.a, Math.atan2(W.bridges[i].y - u.y, W.bridges[i].x - u.x), .2);
  if (eng) { if (G.tick % 3 === 0) W.ev.push({ t: 'weld', x: u.x + Math.cos(u.a) * 24, y: u.y + Math.sin(u.a) * 24, w: 0 }); if (u.work >= BRIDGE.mend) { u.ord = null; u.hx = u.x; u.hy = u.y; fixBridge(i); consume(u); } return; }
  if (u.work >= BRIDGE.plant) { b.fuse = BRIDGE.fuse; b.by = u.o; b.cx = u.x; b.cy = u.y; W.ev.push({ t: 'fuse', x: u.x, y: u.y }); const a = u.a + 3.1416; setGoal(u, 'move', u.x + Math.cos(a) * 190, u.y + Math.sin(a) * 190); }
}
// ---------- التوسع ----------
function deploySpot(u) { return [Math.floor(u.x / TILE) - 1, Math.floor(u.y / TILE) - 1]; }
function canDeploy(u) {
  const [tx, ty] = deploySpot(u), n = W.n; if (tx < 1 || ty < 1 || tx + 4 > n || ty + 4 > n) return false; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const i = (ty + y) * n + tx + x; if (W.block[i] || W.ore.has(i) || W.brAt[i] >= 0) return false; }
  return !G.points.some(p => Math.hypot(p.x - tx - 1, p.y - ty - 1) < 3);
}
function deploy(u) { if (!u || !UNITS[u.k].deploy || !canDeploy(u)) return false; const [tx, ty] = deploySpot(u); u.hp = 0; u.dead = 1; W.byId.delete(u.id); const b = addBld(u.o, UNITS[u.k].deploy, tx, ty); W.ev.push({ t: 'deploy', o: u.o, x: b.x, y: b.y }); return true; }
const isBase = b => b.k === 'hq' || b.k === 'fob', baseOf = o => G.blds.find(b => b.o === o && b.k === 'hq') || G.blds.find(b => b.o === o && b.k === 'fob');
// ---------- النقل ----------
const sizeOf = k => UNITS[k].size || 1, loadOf = b => b.in.reduce((s, m) => s + sizeOf(m.k), 0);
const boards = (k, b) => isB(b) ? b.in ? UNITS[k].cat === 'inf' : k === 'eng' && b.k !== 'house' : !!b.in && (UNITS[k].cat === 'inf' || b.k === 'hauler' && !!UNITS[k].size);
const fits = (k, b) => boards(k, b) && (isB(b) && k === 'eng' && b.hp < b.max ? b.done >= 1 : isB(b) && !b.in ? false : loadOf(b) + sizeOf(k) <= b.room);
function consume(u) { W.byId.delete(u.id); u.hp = 0; u.dead = 1; }
function mendNow(u, b) { b.hp = b.max; b.rep = false; b.poor = 0; W.ev.push({ t: 'mended', o: u.o, x: b.x, y: b.y, w: b.w, k: b.k, u: u.id }); consume(u); } // إصلاح فوري، ويُستهلك المهندس
// ---------- تشغيل النفط والاستيلاء على المباني ----------
const canTake = (o, b) => !!b && isB(b) && b.hp > 0 && b.o !== o && (b.k === 'oil' ? b.o < 0 || foe(o, b.o) : foe(o, b.o) && !isBase(b) && b.k !== 'house' && b.done >= 1 && b.hp < b.max * TAKE.under);
const takeTime = b => b.k === 'oil' && b.o < 0 ? TAKE.oil : TAKE.time;
function stepTake(u, d) {
  const b = get(u.ord.id); if (!canTake(u.o, b)) { u.ord = null; u.hx = u.x; u.hy = u.y; return; }
  if (gap(u, b) > 26) { go(u, u.ord.x, u.ord.y, d, false); return; }
  u.t = u.a = turn(u.a, Math.atan2(b.y - u.y, b.x - u.x), .3); if (!b.tk || b.tk.u !== u.id) { if (b.tk && G.time - b.tk.at < .4) return; b.tk = { u: u.id, o: u.o, t: 0 }; if (b.o >= 0) W.ev.push({ t: 'taking', o: b.o, by: u.o, x: b.x, y: b.y, k: b.k }); }
  b.tk.at = G.time; b.tk.t += DT; if (b.tk.t < takeTime(b)) return;
  const old = b.o; Object.assign(b, { o: u.o, tk: null, rep: false, rally: null, tg: 0, pri: false, poor: 0 }); if (u.o === 0) b.seen = true; if (old >= 0) for (const v of G.units) if (v.pad === b.id) v.pad = 0; consume(u); economy(); W.ev.push({ t: 'taken', o: b.o, old, x: b.x, y: b.y, k: b.k });
}
function stepHaul(u, d) {
  if (u.alt === undefined) u.alt = 1; const open = !blocked(u.x, u.y);
  if (u.ord && u.ord.x !== undefined) { u.land = 0; u.alt = Math.min(1, u.alt + DT * 1.1); if (u.alt > .5 && go(u, u.ord.x, u.ord.y, d, true)) u.ord = null; return; }
  u.ord = null; if (!open) { const [x, y] = nearestFree(u.x / TILE | 0, u.y / TILE | 0); u.land = 0; u.alt = 1; go(u, (x + .5) * TILE, (y + .5) * TILE, d, true); return; }
  u.alt = Math.max(0, u.alt - DT * .9); u.land = u.alt <= 0 ? 1 : 0; if (u.land && u.dropNow) { u.dropNow = 0; if (u.in.length) { leaveHouse(u); W.ev.push({ t: 'unload', o: u.o, x: u.x, y: u.y }); } }
}
function reblock() {
  const { n, block, bAt, map } = W; bAt.fill(0);
  for (let i = 0; i < n * n; i++) block[i] = PASS[map.t[i]] && !(W.brAt[i] >= 0 && G.bridges[W.brAt[i]].down) ? 0 : 1;
  for (const b of G.blds) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const i = (b.ty + y) * n + b.tx + x; block[i] = 1; bAt[i] = b.id; }
  W.fields.clear();
}
function saveGame() { const s = []; for (let i = 0; i < W.seen.length; i++) s.push(W.seen[i]); return { v: 1, g: JSON.parse(JSON.stringify(G)), seen: s.join('') }; }
function loadGame(s) {
  G = s.g; const map = buildMap(G.opt.map, G.opt.size), old = !G.gold; map.points = G.points;
  if (old) { G.gold = map.gold; G.trench = []; for (const p of G.players) { p.gavg = 0; p.stats.mined = 0; } } // معركة محفوظة قبل إضافة المعادن
  initWorld(map); if (old) { map.houses = map.houses.filter(h => !G.blds.some(b => b.tx < h.x + h.w + 1 && b.tx + b.w + 1 > h.x && b.ty < h.y + h.h + 1 && b.ty + b.h + 1 > h.y)); addHouses(map); }
  for (let i = 0; i < W.seen.length; i++) W.seen[i] = +s.seen[i];
  const noPw = G.players.filter(p => p.sup === undefined); economy(); for (const p of noPw) { p.bonus = Math.max(0, p.use - p.sup); } // معركة محفوظة قبل إضافة الطاقة: لا تنطفئ قاعدتها
  economy(); updateFog();
}

// ---------- أدوات ----------
const isB = e => e.w !== undefined;
const def = e => isB(e) ? BLDS[e.k] : UNITS[e.k];
const armOf = e => isB(e) ? 'bld' : e.land ? 'light' : UNITS[e.k].arm;
const get = id => W.byId.get(id);
const foe = (a, b) => a >= 0 && b >= 0 && G.players[a].team !== G.players[b].team;
const cellOf = (x, y) => clamp(Math.floor(y / TILE), 0, W.n - 1) * W.n + clamp(Math.floor(x / TILE), 0, W.n - 1);
const blocked = (x, y) => x < 0 || y < 0 || x >= W.size || y >= W.size || W.block[(y / TILE | 0) * W.n + (x / TILE | 0)] === 1;
const isVis = (x, y) => W.vis[cellOf(x, y)] === 1;
function gap(u, t) { // المسافة إلى حافة الهدف
  if (!isB(t)) return Math.max(0, dist(u, t) - UNITS[t.k].r);
  const x0 = t.tx * TILE, y0 = t.ty * TILE, dx = Math.max(x0 - u.x, 0, u.x - x0 - t.w * TILE), dy = Math.max(y0 - u.y, 0, u.y - y0 - t.h * TILE);
  return Math.hypot(dx, dy);
}
const rangeOf = e => (isB(e) ? BLDS[e.k].range : UNITS[e.k].range * (UNITS[e.k].dmg ? FACTIONS[G.players[e.o].fac].range : 1) * (e.dig >= 1 ? 1.25 : 1)) * TILE * RANK.range[e.rank || 0];
const wpn = e => isB(e) ? BLDS[e.k].w8 : UNITS[e.k].w;
const canHit = (e, t) => { const w = wpn(e); return !!w && DMG[w][armOf(t)] > 0; };
const costOf = (p, k) => Math.round((UNITS[k] ? UNITS[k].cost * (UNITS[k].flat ? 1 : FACTIONS[p.fac][(UNITS[k].tab || UNITS[k].cat) + 'Cost'] || 1) : BLDS[k].cost) / 5) * 5;
const hasB = (o, k) => G.blds.some(b => b.o === o && b.k === k && b.done >= 1);
const lockOf = (o, k) => { const d = UNITS[k] || BLDS[k]; if (d.fac && d.fac !== G.players[o].fac) return 'hq'; return [d.need, d.tech].find(t => t && !hasB(o, t)) || null; };

function addUnit(o, k, x, y) {
  const p = G.players[o], hp = Math.round(UNITS[k].hp * FACTIONS[p.fac][UNITS[k].cat === 'inf' ? 'infHp' : UNITS[k].tab ? 'tnkHp' : 'hp']), a = Math.atan2(W.size / 2 - y, W.size / 2 - x);
  const u = { id: G.nid++, o, k, x, y, px: x, py: y, a, t: a, hp, max: hp, cd: 0, tg: 0, ord: null, hx: x, hy: y, kills: 0, xp: 0, rank: 0, dig: 0, pl: UNITS[k].plates || 0, wx: 0, wy: 0, wt: 0, stuck: 0, mv: 0 };
  if (UNITS[k].seat) { u.in = []; u.room = UNITS[k].seat; }
  G.units.push(u); W.byId.set(u.id, u); return u;
}
function addBld(o, k, tx, ty) {
  const d = BLDS[k], b = { id: G.nid++, o, k, tx, ty, w: d.w, h: d.h, x: (tx + d.w / 2) * TILE, y: (ty + d.h / 2) * TILE, hp: d.hp * .15, max: d.hp, done: 0, cd: 0, tg: 0, t: 0, rally: null, rep: false, seen: o === 0 };
  if (k === 'hq') b.hp = b.max;
  G.blds.push(b); W.byId.set(b.id, b); reblock(); return b;
}
function canPlace(o, k, tx, ty, margin) {
  const d = BLDS[k], n = W.n, m = margin || 0;
  if (tx < 1 || ty < 1 || tx + d.w >= n || ty + d.h >= n) return false;
  for (let y = -m; y < d.h + m; y++) for (let x = -m; x < d.w + m; x++) {
    const i = (ty + y) * n + tx + x; if (ty + y < 0 || tx + x < 0 || ty + y >= n || tx + x >= n || W.block[i] || W.ore.has(i)) return false;
    if (o === 0 && !W.seen[i]) return false;
  }
  const cx = tx + d.w / 2, cy = ty + d.h / 2;
  if (G.points.some(p => Math.hypot(p.x + .5 - cx, p.y + .5 - cy) < 2.4)) return false;
  return G.blds.some(b => b.o === o && b.k !== 'house' && (b.k !== 'oil' || TAKE.near.includes(k)) && b.done >= 1 && Math.max(Math.abs(b.x / TILE - cx) - b.w / 2 - d.w / 2, Math.abs(b.y / TILE - cy) - b.h / 2 - d.h / 2) <= 5);
}
const building = o => G.blds.filter(b => b.o === o && b.done < 1).length;
function placeBld(o, k, tx, ty) {
  const p = G.players[o];
  if (lockOf(o, k)) return 'lock'; if (building(o) >= 2) return 'busy'; if (p.money < BLDS[k].cost) return 'money'; if (!canPlace(o, k, tx, ty)) return 'place';
  p.money -= BLDS[k].cost; addBld(o, k, tx, ty); return '';
}
function enqueue(o, k) {
  const p = G.players[o], c = costOf(p, k), q = p.q[UNITS[k].cat];
  if (lockOf(o, k)) return 'lock'; if (p.money < c) return 'money'; if (q.length >= 12) return 'full';
  if (UNITS[k].plane && G.units.filter(u => u.o === o && UNITS[u.k].plane).length + q.filter(i => UNITS[i.k].plane).length >= 4 * G.blds.filter(b => b.o === o && b.k === 'airfield' && b.done >= 1).length) return 'pads';
  if (p.pop + p.q.inf.length + p.q.veh.length + p.q.air.length >= p.cap) return 'cap';
  p.money -= c; q.push({ k, t: 0, c }); return '';
}
function dequeue(o, k) {
  const p = G.players[o], q = p.q[UNITS[k].cat]; for (let i = q.length - 1; i >= 0; i--) if (q[i].k === k) { p.money += q[i].c; q.splice(i, 1); return true; } return false;
}
function sellBld(b) { if (b.k === 'hq' || b.k === 'house' || b.k === 'oil' || isBase(b) && !G.blds.some(q => q !== b && q.o === b.o && isBase(q))) return; G.players[b.o].money += Math.round(BLDS[b.k].cost * .5); kill(b, -1, true); }

// ---------- المسارات: حقل مسافات واحد لكل وجهة تتشاركه المجموعة ----------
function nearestFree(cx, cy) {
  const n = W.n; cx = clamp(cx, 0, n - 1); cy = clamp(cy, 0, n - 1);
  if (!W.block[cy * n + cx]) return [cx, cy];
  for (let r = 1; r < 14; r++) { let best = null, bd = 1e9; for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) { if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || x < 0 || y < 0 || x >= n || y >= n || W.block[y * n + x]) continue; const d = (x - cx) ** 2 + (y - cy) ** 2; if (d < bd) { bd = d; best = [x, y]; } } if (best) return best; }
  return [cx, cy];
}
function field(gx, gy) {
  const n = W.n, key = gy * n + gx; let f = W.fields.get(key);
  if (f) return f;
  f = new Float64Array(n * n).fill(1e9); f[key] = 0;
  const hi = [key], hv = [0], B = W.block, M = W.map.t;
  const push = (i, v) => { let c = hi.length; hi.push(i); hv.push(v); while (c) { const p = (c - 1) >> 1; if (hv[p] <= v) break; hi[c] = hi[p]; hv[c] = hv[p]; c = p; } hi[c] = i; hv[c] = v; };
  while (hi.length) {
    const i = hi[0], v = hv[0], li = hi.pop(), lv = hv.pop();
    if (hi.length) { let c = 0; const L = hi.length; for (;;) { let k = 2 * c + 1; if (k >= L) break; if (k + 1 < L && hv[k + 1] < hv[k]) k++; if (hv[k] >= lv) break; hi[c] = hi[k]; hv[c] = hv[k]; c = k; } hi[c] = li; hv[c] = lv; }
    if (v > f[i]) continue;
    const x = i % n, y = i / n | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
      const j = Y * n + X; if (B[j] || (dx && dy && (B[y * n + X] || B[Y * n + x]))) continue;
      const c = v + (dx && dy ? 1.414 : 1) * (M[j] === T.ROAD || M[j] === T.BRIDGE ? .8 : 1); if (c < f[j] - 1e-4) { f[j] = c; push(j, c); }
    }
  }
  if (W.fields.size > 90) W.fields.delete(W.fields.keys().next().value);
  W.fields.set(key, f); return f;
}
function clearLine(x0, y0, x1, y1, r) {
  const L = Math.hypot(x1 - x0, y1 - y0), s = Math.ceil(L / 10), nx = L ? -(y1 - y0) / L * r : 0, ny = L ? (x1 - x0) / L * r : 0;
  for (let i = 1; i <= s; i++) { const x = x0 + (x1 - x0) * i / s, y = y0 + (y1 - y0) * i / s; if (blocked(x + nx, y + ny) || blocked(x - nx, y - ny)) return false; }
  return true;
}
function waypoint(u, gx, gy) {
  const n = W.n, r = UNITS[u.k].r * .7;
  if (Math.hypot(gx - u.x, gy - u.y) < 260 && clearLine(u.x, u.y, gx, gy, r)) return [gx, gy];
  const [cx, cy] = nearestFree(gx / TILE | 0, gy / TILE | 0), f = field(cx, cy);
  let x = clamp(u.x / TILE | 0, 0, n - 1), y = clamp(u.y / TILE | 0, 0, n - 1), best = null;
  for (let s = 0; s < 6; s++) {
    let bx = x, by = y, bv = f[y * n + x];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if ((!dx && !dy) || X < 0 || Y < 0 || X >= n || Y >= n) continue; if (W.block[Y * n + X] || (dx && dy && (W.block[y * n + X] || W.block[Y * n + x]))) continue; if (f[Y * n + X] < bv) { bv = f[Y * n + X]; bx = X; by = Y; } }
    if (bx === x && by === y) break; x = bx; y = by;
    const wx = (x + .5) * TILE, wy = (y + .5) * TILE; if (!best || clearLine(u.x, u.y, wx, wy, r)) best = [wx, wy]; else break;
  }
  return best || [gx, gy];
}

// ---------- الأوامر ----------
function order(ids, type, x, y, tid) {
  const us = ids.map(get).filter(u => u && !isB(u)); if (!us.length) return;
  if (type === 'stop') { for (const u of us) { u.ord = null; u.tg = 0; u.hx = u.x; u.hy = u.y; u.hold = 1; } return; }
  if (type === 'dig') { for (const u of us) digIn(u); return; }
  if (type === 'bridge') { const i = tid >> 1, e = W.bridges[i].ends[tid & 1]; for (const u of us) if (u.k === 'eng' || u.k === 'sapper') { setGoal(u, 'bridge', e.x, e.y); u.ord.b = i; } return; }
  if (type === 'take') { const b = get(tid); for (const u of us) if (b && u.k === 'eng') { setGoal(u, 'take', b.x, (b.ty + b.h + .5) * TILE); u.ord.id = tid; } return; }
  if (type === 'enter') { const b = get(tid); for (const u of us) if (b && u !== b && boards(u.k, b)) { setGoal(u, 'enter', b.x, isB(b) ? (b.ty + b.h + .5) * TILE : b.y); u.ord.id = tid; } return; }
  if (type === 'atk') { for (const u of us) { const t = get(tid); if (!t) continue; if (u.dig >= 1 && canHit(u, t) && gap(u, t) <= rangeOf(u)) { u.tg = tid; continue; } if (canHit(u, t)) { u.dig = 0; u.ord = { t: 'atk', id: tid }; u.tg = tid; } else setGoal(u, 'amove', t.x, t.y); u.stuck = 0; u.wt = 0; } return; }
  const cols = Math.ceil(Math.sqrt(us.length)), sp = us.some(u => UNITS[u.k].cat !== 'inf') ? 38 : 27;
  const cx = us.reduce((s, u) => s + u.x, 0) / us.length, cy = us.reduce((s, u) => s + u.y, 0) / us.length, a = Math.atan2(y - cy, x - cx);
  const rank = { tank: 0, scout: 1, rifle: 1, at: 2, aa: 3, miner: 3, heli: 2, repair: 3, arty: 4 };
  us.sort((p, q) => (rank[p.k] || 0) - (rank[q.k] || 0));
  us.forEach((u, i) => {
    const row = i / cols | 0, inRow = Math.min(cols, us.length - row * cols), c = i % cols - (inRow - 1) / 2, back = -(row - (Math.ceil(us.length / cols) - 1) / 2) * sp;
    setGoal(u, type, x + Math.cos(a) * back - Math.sin(a) * c * sp, y + Math.sin(a) * back + Math.cos(a) * c * sp);
  });
}
function setGoal(u, type, x, y) {
  x = clamp(x, 12, W.size - 12); y = clamp(y, 12, W.size - 12);
  if (UNITS[u.k].cat !== 'air' && blocked(x, y)) { const [a, b] = nearestFree(x / TILE | 0, y / TILE | 0); x = (a + .5) * TILE; y = (b + .5) * TILE; }
  u.ord = { t: type, x, y }; u.tg = 0; u.dig = 0; u.work = 0; u.hx = x; u.hy = y; u.stuck = 0; u.wt = 0;
}

// ---------- خطوة المحاكاة ----------
function step() {
  if (G.over) return;
  G.tick++; G.time += DT;
  const g = W.grid; g.clear();
  for (const u of G.units) { u.px = u.x; u.py = u.y; const k = (u.y >> 7) * 1000 + (u.x >> 7); const c = g.get(k); c ? c.push(u) : g.set(k, [u]); }
  for (const u of G.units) if (u.hp > 0) stepUnit(u);
  separate();
  for (const b of G.blds) if (b.hp > 0) stepBld(b);
  stepProjs();
  G.units = G.units.filter(u => u.hp > 0);
  G.bridges.forEach((b, i) => { if (b.fuse > 0) { const a = Math.ceil(b.fuse); b.fuse -= DT; if (b.fuse <= 0) blowBridge(i, b.by); else if (Math.ceil(b.fuse) !== a) W.ev.push({ t: 'tick', x: b.cx, y: b.cy }); } });
  if (G.tick % 5 === 0) updateFog();
  if (G.tick % 10 === 0) { points(.5); economy(); for (const c of G.gold) if (c.a < c.m) c.a = Math.min(c.m, c.a + ORE[c.k].g * .5); for (const p of G.players) p.gavg *= .983; }
  production();
  for (const p of G.players) if (p.ai && p.alive && (p.mind.next -= DT) <= 0) { p.mind.next = LEVELS[G.opt.level].think; aiThink(p); }
}
function near(x, y, r, fn) { for (let gy = (y - r) >> 7; gy <= (y + r) >> 7; gy++) for (let gx = (x - r) >> 7; gx <= (x + r) >> 7; gx++) { const c = W.grid.get(gy * 1000 + gx); if (c) for (const u of c) if (u.hp > 0) fn(u); } }

function acquire(e, r) {
  let best = 0, bs = 1e9; const w = wpn(e), min = (def(e).min || 0) * TILE;
  near(e.x, e.y, r + 20, u => { if (!foe(e.o, u.o)) return; const m = DMG[w][armOf(u)]; if (!m) return; const d = gap(e, u); if (d > r || d < min || (e.o === 0 && !isVis(u.x, u.y))) return; const s = d / TILE - m * 3 + (UNITS[u.k].dmg ? 0 : 2); if (s < bs) { bs = s; best = u.id; } });
  if (DMG[w].bld) for (const b of G.blds) { if (b.hp <= 0 || !foe(e.o, b.o)) continue; const d = gap(e, b); if (d > r || d < min || (e.o === 0 && !b.seen)) continue; const s = d / TILE + (b.k === 'tower' || b.k === 'house' ? 0 : 5) - DMG[w].bld * 2; if (s < bs) { bs = s; best = b.id; } }
  return best;
}
const turn = (a, b, m) => { let d = (b - a) % 6.28319; if (d > 3.14159) d -= 6.28319; if (d < -3.14159) d += 6.28319; return Math.abs(d) <= m ? b : a + Math.sign(d) * m; };

function stepUnit(u) {
  const d = UNITS[u.k], air = d.cat === 'air'; u.cd -= DT; u.mv = 0;
  if (u.para > 0) { u.para -= DT; if (u.para <= 0) W.ev.push({ t: 'land', x: u.x, y: u.y, o: u.o }); return; }
  if (d.cargo) return stepCargo(u, d);
  elite(u); if (u.in && u.in.length && u.in[0].k === 'eng') weld(u);
  if (d.plane) return stepPlane(u, d);
  if (d.plates && u.pl < d.plates) u.pl = Math.min(d.plates, u.pl + DT / 6);
  if (d.mine) return stepMiner(u, d);
  if (d.haul) return stepHaul(u, d);
  if (u.ord && u.ord.t === 'bridge') return stepBridge(u, d);
  if (u.ord && u.ord.t === 'take') return stepTake(u, d);
  if (u.ord && u.ord.t === 'enter') { const b = get(u.ord.id), wait = b && b.k === 'hauler' && !b.land; if (!b || b.o >= 0 && b.o !== u.o || !fits(u.k, b)) { u.ord = null; u.hx = u.x; u.hy = u.y; } else if (gap(u, b) < 26) { if (!wait) isB(b) && !b.in ? mendNow(u, b) : enterHouse(u, b); } else if (isB(b)) go(u, u.ord.x, u.ord.y, d, false); else go(u, b.x, b.y, d, false); return; }
  if (d.heal) return stepRepair(u, d);
  if (!d.dmg) { u.t = turn(u.t, u.a, .1); if (u.ord && u.ord.x !== undefined) { if (go(u, u.ord.x, u.ord.y, d, air)) u.ord = null; } else u.ord = null; return; }
  if (u.dig > 0) return stepDug(u, d);
  let t = u.tg && get(u.tg); if (t && t.hp <= 0) t = null; if (!t) { u.tg = 0; if (u.ord && u.ord.t === 'atk') u.ord = null; }
  const R = rangeOf(u), ot = u.ord && u.ord.t;
  if (ot !== 'atk' && (G.tick + u.id) % 8 === 0) {
    if (ot === 'move') { const a = acquire(u, R); u.tg = a; t = a ? get(a) : null; }
    else { const a = acquire(u, Math.max(R, d.sight * TILE)); if (a) { u.tg = a; t = get(a); } else if (t && gap(u, t) > R * 1.5) { u.tg = 0; t = null; } }
  }
  if (t) {
    const g = gap(u, t), ta = Math.atan2(t.y - u.y, t.x - u.x), min = (d.min || 0) * TILE;
    u.t = turn(u.t, ta, .22);
    const vis = u.o !== 0 || isB(t) || isVis(t.x, t.y);
    if (g <= R && g >= min && vis) { if (u.cd <= 0 && Math.abs(turn(u.t, ta, .01) - u.t) < .02) fire(u, t, d); if (ot !== 'move') { if (d.cat !== 'veh' && !d.turn) u.a = turn(u.a, ta, .2); return; } }
    else if (ot === 'atk' || ot === 'amove' || (!ot && Math.hypot(t.x - u.hx, t.y - u.hy) < 8 * TILE)) {
      if (g < min && ot !== 'atk') { u.tg = 0; } else { go(u, t.x, t.y, d, air); return; }
    } else if (!ot) u.tg = 0;
  } else if (d.cat === 'inf' || u.mv === 0) u.t = turn(u.t, u.a, .1);
  if (u.ord && u.ord.t !== 'atk') { if (go(u, u.ord.x, u.ord.y, d, air)) u.ord = null; }
  else if (!u.ord && !u.tg && Math.hypot(u.hx - u.x, u.hy - u.y) > 90) { if (go(u, u.hx, u.hy, d, air)) { u.hx = u.x; u.hy = u.y; } }
}
// ---------- الخنادق ----------
function digIn(u) {
  if (UNITS[u.k].cat !== 'inf' || !UNITS[u.k].dmg || !FACTIONS[G.players[u.o].fac].dig || u.dig > 0) return;
  const free = G.trench.find(q => Math.hypot(q.x - u.x, q.y - u.y) < 44 && !G.units.some(v => v !== u && v.dig > 0 && Math.hypot(v.x - q.x, v.y - q.y) < 20));
  if (free && !blocked(free.x, free.y)) { u.x = free.x; u.y = free.y; u.da = free.a; u.quick = 1; } else { u.da = u.a; u.quick = 0; }
  u.ord = null; u.tg = 0; u.hx = u.x; u.hy = u.y; u.dig = .01;
}
function stepDug(u, d) {
  if (u.dig < 1) { u.dig = Math.min(1, u.dig + DT / (u.quick ? .6 : 2.5)); if (u.dig >= 1 && !u.quick) { G.trench.push({ x: u.x, y: u.y, a: u.da }); if (G.trench.length > 120) G.trench.shift(); } return; }
  u.hx = u.x; u.hy = u.y; const R = rangeOf(u); let t = u.tg && get(u.tg); if (t && (t.hp <= 0 || gap(u, t) > R || u.o === 0 && !isB(t) && !isVis(t.x, t.y))) t = null;
  if (!t) { u.tg = (G.tick + u.id) % 6 === 0 ? acquire(u, R) : 0; t = u.tg && get(u.tg); }
  if (t) { const a = Math.atan2(t.y - u.y, t.x - u.x); u.t = turn(u.t, a, .25); if (u.cd <= 0 && Math.abs(turn(u.t, a, .01) - u.t) < .02) fire(u, t, d); }
}

// ---------- الطيران ----------
function stepPlane(u, d) {
  let f = u.pad && get(u.pad); if (f && f.o !== u.o) f = null; if (u.ammo === undefined) u.ammo = d.ammo;
  if (!f) { f = G.blds.find(b => b.o === u.o && b.k === 'airfield' && b.done >= 1 && G.units.filter(v => v !== u && v.pad === b.id).length < 4) || null; u.pad = f ? f.id : 0; }
  if (u.land && f) {
    const i = G.units.filter(v => v.pad === f.id && v.id < u.id).length; u.x = f.x - 33 + i * 22; u.y = f.y + 6; u.a = u.t = -1.571;
    u.ammo = Math.min(d.ammo, u.ammo + DT * d.ammo / 9); u.hp = Math.min(u.max, u.hp + u.max * .03 * DT); if (u.ammo < d.ammo) return;
    if (!u.ord && d.guard && (G.tick + u.id) % 10 === 0) { let t = null; near(u.x, u.y, 16 * TILE, v => { if (foe(u.o, v.o) && armOf(v) === 'air' && (u.o !== 0 || isVis(v.x, v.y))) t = v; }); if (t) u.ord = { t: 'atk', id: t.id }; }
    if (!u.ord) return; u.loi = 0;
  }
  u.land = 0; let t = null, o = u.ord;
  if (u.ammo >= 1 && o) {
    if (o.t === 'atk') { t = get(o.id); if (!t || t.hp <= 0 || u.o === 0 && !isB(t) && !isVis(t.x, t.y)) { t = null; u.ord = o = null; } }
    else {
      t = u.tg && get(u.tg); if (!t && Math.hypot(o.x - u.x, o.y - u.y) < 9 * TILE) { u.loi = (u.loi || 0) + DT; if ((G.tick + u.id) % 8 === 0) { u.tg = acquire(u, 9 * TILE); t = u.tg && get(u.tg); } if (u.loi > 6) { u.ord = o = null; t = null; } }
    }
  } else if (o && u.ammo < 1 && o.t !== 'atk') u.ord = null; // هدف محدد: تعود إليه بعد التزود
  const back = u.ammo < 1 || !u.ord && !t, hq = back && !f && baseOf(u.o), g = back ? f || hq || u : t || o, D = Math.hypot(g.x - u.x, g.y - u.y), a = Math.atan2(g.y - u.y, g.x - u.x);
  if (back && f && D < 26) { u.land = 1; u.tg = 0; return; }
  const off = Math.abs(Math.atan2(Math.sin(a - u.a), Math.cos(a - u.a)));
  if (!back && D < 260 && off > 1.2 && !(u.out > G.time)) u.out = G.time + .7;
  if (back ? true : !(u.out > G.time)) u.a = turn(u.a, a, back && D < 240 ? .3 : .085);
  const s = d.speed * FACTIONS[G.players[u.o].fac].speed * DT * (back && D < 120 ? .6 : 1); u.x = clamp(u.x + Math.cos(u.a) * s, 4, W.size - 4); u.y = clamp(u.y + Math.sin(u.a) * s, 4, W.size - 4); u.t = u.a; u.mv = 1;
  if (!t || back || u.cd > 0) return;
  if (d.splash) { if (gap(u, t) < 26) { u.cd = d.cd; u.ammo--; W.ev.push({ t: 'bomb', x: u.x, y: u.y }); W.projs.push({ w: 'blast', x: u.x, y: u.y, sx: u.x, sy: u.y, tx: u.x + Math.cos(u.a) * 26, ty: u.y + Math.sin(u.a) * 26, id: 0, src: u.id, o: u.o, dmg: d.dmg * RANK.dmg[u.rank || 0], sp: 70, spl: d.splash, oi: -1, wait: 0, k: 'bomber', prog: 0 }); } }
  else if (gap(u, t) <= rangeOf(u) && off < .3) { fire(u, t, d); u.ammo--; }
}

// ---------- الإنزال المظلي ----------
function dropAt(o, x, y) {
  const p = G.players[o]; if (!p.alive || !(p.drop >= 1) || !p.dropT) return false; const hq = baseOf(o); x = clamp(x, 60, W.size - 60); y = clamp(y, 60, W.size - 60);
  const a = dist(hq, { x, y }) > 200 ? Math.atan2(y - hq.y, x - hq.x) : 0; let r = 0; while (r < 9000) { r += 40; const X = x - Math.cos(a) * r, Y = y - Math.sin(a) * r; if (X < -140 || Y < -140 || X > W.size + 140 || Y > W.size + 140) break; }
  const u = addUnit(o, 'cargo', x - Math.cos(a) * r, y - Math.sin(a) * r); u.a = u.t = a; u.run = r; u.n = 0; u.gx = x; u.gy = y; p.drop = 0; W.ev.push({ t: 'dropgo', o, x, y }); return true;
}
function stepCargo(u, d) {
  const s = d.speed * FACTIONS[G.players[u.o].fac].speed * DT; u.x += Math.cos(u.a) * s; u.y += Math.sin(u.a) * s; u.run -= s; u.mv = 1;
  while (u.n < DROP.team.length && u.run <= (DROP.team.length / 2 - u.n - .5) * 46) { // تقفز الفرق تباعًا على خط الطيران
    const side = (u.n % 2 ? 1 : -1) * 26, [cx, cy] = nearestFree((u.x - Math.sin(u.a) * side) / TILE | 0, (u.y + Math.cos(u.a) * side) / TILE | 0), v = addUnit(u.o, DROP.team[u.n++], (cx + .5) * TILE, (cy + .5) * TILE); v.para = DROP.fall; v.a = v.t = u.a; G.players[u.o].stats.made++; if (G.players[u.o].ai) { v.atk = 1; } W.ev.push({ t: 'jump', x: v.x, y: v.y, o: u.o });
  }
  if (u.n >= DROP.team.length && (u.x < -150 || u.y < -150 || u.x > W.size + 150 || u.y > W.size + 150)) { u.hp = 0; u.dead = 1; W.byId.delete(u.id); }
}

// المهندس داخل العربة الخفيفة: يلحم أقرب مركبتين متضررتين مجانًا
function weld(u) {
  const L = []; near(u.x, u.y, 5 * TILE, v => { if (v !== u && v.o === u.o && UNITS[v.k].cat === 'veh' && v.hp < v.max && dist(u, v) < 5 * TILE) L.push(v); }); if (u.hp < u.max && !L.length) L.push(u);
  L.sort((a, b) => dist(a, u) - dist(b, u)); for (const v of L.slice(0, 2)) { v.hp = Math.min(v.max, v.hp + UNITS.eng.heal * 1.2 * DT); if ((G.tick + v.id) % 3 === 0) W.ev.push({ t: 'weld', x: v.x, y: v.y, w: 0, x0: u.x, y0: u.y }); }
}

// ---------- البيوت ----------
function enterHouse(u, b) {
  if (isB(b) && u.k === 'eng' && b.hp < b.max) return mendNow(u, b);
  b.o = u.o; b.in.push({ k: u.k, hp: u.hp, max: u.max, xp: u.xp, rank: u.rank, kills: u.kills, cd: .5, tg: 0, in: u.in });

  if (u.o === 0) b.seen = true; W.byId.delete(u.id); u.hp = 0; u.dead = 1; W.ev.push({ t: 'enter', x: b.x, y: b.y, o: b.o, id: b.id, u: u.id });
}
function leaveHouse(b, hurtBy) { // للبيت وللعربة الخفيفة
  const o = b.o, bl = isB(b); if (bl) { b.o = -1; b.rep = false; } const L = b.in; b.in = [];
  L.forEach((s, i) => { const [x, y] = bl ? nearestFree(b.tx + i % b.w, b.ty + b.h) : nearestFree((b.x / TILE | 0) + [0, -1, 1, -1, 1, 0][i % 6], (b.y / TILE | 0) + [1, 1, 1, 0, 0, -1][i % 6]), u = addUnit(o, s.k, (x + .5) * TILE + (i % 2) * 8, (y + .5) * TILE + (bl ? (i / b.w | 0) * 20 : 0)); if (s.in) u.in = s.in; Object.assign(u, { hp: s.hp * (hurtBy || 1), max: s.max, xp: s.xp, rank: s.rank, kills: s.kills }); });
}
function stepHouse(b) {
  if (b.o < 0) return;
  b.in.forEach((s, i) => {
    const d = UNITS[s.k]; s.cd -= DT; elite(s); if (!d.dmg) { if (b.hp < b.max) { b.hp = Math.min(b.max, b.hp + d.heal * DT); if (G.tick % 5 === 0) W.ev.push({ t: 'weld', x: b.x, y: b.y + b.h * 12, w: b.w, x0: b.x, y0: b.y }); } return; }
    const e = { id: b.id, o: b.o, k: s.k, x: b.x, y: b.y, rank: s.rank, t: 0, cd: 0 }, R = rangeOf(e) * 1.15 + b.w * 14; let t = s.tg && get(s.tg);
    if (!t || t.hp <= 0 || gap(e, t) > R) { s.tg = (G.tick + b.id + i * 2) % 8 === 0 ? acquire(e, R) : 0; t = s.tg && get(s.tg); }
    if (t && s.cd <= 0) { e.t = Math.atan2(t.y - b.y, t.x - b.x); fire(e, t, d, { i, L: b.w * 15 }); s.cd = e.cd; }
  });
}

// ---------- التعدين ----------
const dock = s => nearestFree(s.x / TILE | 0, s.ty + s.h);
const smelterNear = u => G.blds.reduce((m, b) => b.o === u.o && b.k === 'smelter' && b.done >= 1 && (!m || dist(b, u) < dist(m, u)) ? b : m, null);
function pickOre(u) {
  const s = smelterNear(u); if (!s) return -1;
  const f = field(...dock(s)), used = new Set(); for (const v of G.units) if (v !== u && v.gi >= 0) used.add(v.gi);
  let all = G.gold.map((c, i) => ({ c, i })).filter(({ c, i }) => c.a > 12 && !used.has(i) && f[c.y * W.n + c.x] < 1e8 && (u.o !== 0 || W.seen[c.y * W.n + c.x]));
  if (u.vx) { const v = all.filter(({ c }) => Math.hypot(c.x - u.vx, c.y - u.vy) < 5); if (v.length) all = v; }
  let b = -1, bs = 1e9; for (const { c, i } of all) { const q = (f[c.y * W.n + c.x] + Math.hypot(c.x - u.x / TILE, c.y - u.y / TILE) * .3) / ORE[c.k].v ** .7; if (q < bs) { bs = q; b = i; } }
  return b;
}
function stepMiner(u, d) {
  u.t = turn(u.t, u.a, .1); u.dg = 0; u.load = u.load || 0; u.val = u.val || 0; if (u.gi === undefined) u.gi = -1;
  if (u.ord) {
    if (u.ord.x === undefined) { u.ord = null; return; }
    if (!go(u, u.ord.x, u.ord.y, d, false)) return;
    u.ord = null; const c = G.gold.reduce((m, c) => { const q = Math.hypot((c.x + .5) * TILE - u.x, (c.y + .5) * TILE - u.y); return q < m.q ? { q, c } : m; }, { q: 3.5 * TILE }).c, s = smelterNear(u);
    u.hold = 0; u.gi = -1; if (c) { u.vx = c.x; u.vy = c.y; } else if (s && gap(u, s) < 2.5 * TILE) u.back = u.load > 0 ? 1 : 0; else u.hold = 1; return;
  }
  if (u.hold) return;
  if (u.load >= d.cap - .01) u.back = 1;
  if (u.back) {
    const s = smelterNear(u); if (!s) return;
    if (gap(u, s) > 30) { const [x, y] = dock(s); go(u, (x + .5) * TILE, (y + .5) * TILE, d, false); return; }
    const p = G.players[u.o], q = Math.min(u.load, 110 * DT), m = u.load ? u.val * q / u.load : 0; p.money += m; p.gavg += m / 29; p.stats.mined += m; u.paid = (u.paid || 0) + m; u.load -= q; u.val -= m;
    if (u.load <= .01) { W.ev.push({ t: 'ore', o: u.o, x: u.x, y: u.y, n: Math.round(u.paid) }); u.load = u.val = u.paid = u.back = 0; u.gi = -1; } return;
  }
  let c = G.gold[u.gi]; if (!c || c.a <= 1) { if ((G.tick + u.id) % 10) return; u.gi = pickOre(u); c = G.gold[u.gi]; if (!c) { if (u.load > 5) u.back = 1; return; } }
  const x = (c.x + .5) * TILE, y = (c.y + .5) * TILE;
  if (Math.hypot(x - u.x, y - u.y) > 20) { go(u, x, y, d, false); return; }
  const q = Math.min(d.mine * DT, c.a, d.cap - u.load); c.a -= q; u.load += q; u.val += q * ORE[c.k].v; u.dg = 1;
}

function stepRepair(u, d) {
  let t = u.tg && get(u.tg);
  const ok = t => t && t.hp > 0 && t.hp < t.max && t.o === u.o && t.id !== u.id && (isB(t) ? t.done >= 1 : UNITS[t.k].cat !== 'inf');
  if (!ok(t)) { t = null; u.tg = 0; }
  if (!t && (G.tick + u.id) % 10 === 0 && (!u.ord || u.ord.t !== 'move')) { let bd = 9 * TILE; for (const e of [...G.units, ...G.blds]) if (ok(e)) { const g = gap(u, e); if (g < bd) { bd = g; t = e; } } if (t) u.tg = t.id; }
  if (t) { if (gap(u, t) <= d.range * TILE) { t.hp = Math.min(t.max, t.hp + d.heal * DT); u.t = turn(u.t, Math.atan2(t.y - u.y, t.x - u.x), .3); if (G.tick % 3 === 0) W.ev.push({ t: 'weld', x: t.x, y: t.y, w: t.w || 0, x0: u.x, y0: u.y }); return; } if (!u.ord || u.ord.t !== 'move') { go(u, t.x, t.y, d, false); return; } }
  u.t = turn(u.t, u.a, .1);
  if (u.ord && u.ord.x !== undefined) { if (go(u, u.ord.x, u.ord.y, d, false)) u.ord = null; } else u.ord = null;
}
function go(u, gx, gy, d, air) {
  const D = Math.hypot(gx - u.x, gy - u.y); if (D < 7) return true;
  if (u.wt <= 0 || Math.hypot(u.wx - u.x, u.wy - u.y) < 12) { [u.wx, u.wy] = air ? [gx, gy] : waypoint(u, gx, gy); u.wt = 6 + u.id % 4; } u.wt--;
  const a = Math.atan2(u.wy - u.y, u.wx - u.x), tr = W.map.t[cellOf(u.x, u.y)];
  u.a = turn(u.a, a, d.turn || (d.cat === 'veh' ? .17 : .4));
  let off = Math.abs(Math.atan2(Math.sin(a - u.a), Math.cos(a - u.a)));
  const sp = d.speed * FACTIONS[G.players[u.o].fac][d.tab ? 'tnkSpeed' : 'speed'] * (!air && (tr === T.ROAD || tr === T.BRIDGE) ? 1.2 : 1) * DT * (d.cat === 'veh' ? Math.max(.12, 1 - off * .8) : 1), s = Math.min(sp, D);
  const ox = u.x, oy = u.y; shift(u, Math.cos(a) * s, Math.sin(a) * s, air); u.mv = 1; u.lm = G.time;
  if (Math.hypot(u.x - ox, u.y - oy) < sp * .3 || (D < 90 && u.near)) { u.stuck++; if (u.stuck % 25 === 24) { const j = (u.id * 7 + G.tick) % 6.28; shift(u, Math.cos(j) * 6, Math.sin(j) * 6, air); u.wt = 0; } if (u.stuck > 30 && D < 110 || u.stuck > 260) { u.stuck = 0; return true; } }
  return false;
}
function shift(u, dx, dy, air) {
  if (air) { u.x = clamp(u.x + dx, 10, W.size - 10); u.y = clamp(u.y + dy, 10, W.size - 10); return; }
  if (blocked(u.x, u.y)) { const [a, b] = nearestFree(u.x / TILE | 0, u.y / TILE | 0); const tx = (a + .5) * TILE, ty = (b + .5) * TILE, L = Math.hypot(tx - u.x, ty - u.y) || 1; u.x += (tx - u.x) / L * Math.min(L, 4); u.y += (ty - u.y) / L * Math.min(L, 4); return; }
  if (!blocked(u.x + dx, u.y + dy)) { u.x += dx; u.y += dy; } else if (!blocked(u.x + dx, u.y)) u.x += dx; else if (!blocked(u.x, u.y + dy)) u.y += dy;
}
function separate() {
  for (const u of G.units) {
    if (u.dig > 0 || u.para > 0 || UNITS[u.k].plane || UNITS[u.k].cargo) continue;
    const r = UNITS[u.k].r, air = UNITS[u.k].cat === 'air'; let fx = 0, fy = 0; u.near = 0;
    near(u.x, u.y, r + 18, v => { if (v === u || (UNITS[v.k].cat === 'air') !== air) return; const m = r + UNITS[v.k].r + 1, dx = u.x - v.x, dy = u.y - v.y, d = Math.hypot(dx, dy); if (d < m) { if (!v.mv) u.near = 1; const p = (m - d) * (u.mv && !v.mv ? .12 : v.mv && !u.mv ? .35 : .25); if (d < .1) { fx += (u.id % 3) - 1; fy += (u.id % 2) - .5; } else { fx += dx / d * p; fy += dy / d * p; } } });
    const L = Math.hypot(fx, fy); if (L > 3) { fx *= 3 / L; fy *= 3 / L; } if (L > .05) shift(u, fx, fy, air); else if (!air && blocked(u.x, u.y)) shift(u, 0, 0, false);
  }
}
// إصلاح المباني: الإصلاح الكامل يكلف 40% من ثمن المبنى، ويُخصم أولًا بأول. يتوقف مؤقتًا إن نفدت الموارد.
const fixCost = b => Math.ceil((1 - b.hp / b.max) * .4 * (BLDS[b.k].cost || (b.k === 'hq' ? 2000 : 400)));
const damaged = b => b.o === 0 && b.done >= 1 && b.hp < b.max * .985;
function mend(b) {
  if (!b.rep) return; const p = G.players[b.o]; b.poor = 0; if (b.hp >= b.max) { b.rep = false; return; }
  const q = Math.min(b.max - b.hp, b.max * .035 * DT), c = q / b.max * .4 * (BLDS[b.k].cost || (b.k === 'hq' ? 2000 : 400));
  if (p.money < c) { b.poor = 1; return; } p.money -= c; b.hp += q; if (b.hp > b.max - .01) { b.hp = b.max; b.rep = false; }
}
function stepBld(b) {
  if (b.tk && G.time - b.tk.at > .4) b.tk = null;
  if (b.k === 'oil') { if (b.o >= 0) mend(b); return; }
  if (b.k === 'house') { if (b.o >= 0) mend(b); return stepHouse(b); }
  const d = BLDS[b.k], p = G.players[b.o];
  if (b.done < 1) { const q = DT / d.time * (p.low && b.k !== 'power' && b.k !== 'fob' ? POWER.build : 1); b.done = Math.min(1, b.done + q); b.hp = Math.min(b.max, b.hp + b.max * .85 * q); if (b.done >= 1) { W.ev.push({ t: 'built', o: b.o, k: b.k, x: b.x, y: b.y }); if (b.k === 'smelter') { const [x, y] = dock(b); addUnit(b.o, 'miner', (x + .5) * TILE, (y + .5) * TILE); } economy(); } return; }
  mend(b);
  if (!d.dmg) return;
  elite(b); if (p.low && b.k === 'sam') { b.tg = 0; return; }
  b.cd -= DT * (p.low ? POWER.tower : 1); let t = b.tg && get(b.tg); const R = rangeOf(b);
  if (!t || t.hp <= 0 || gap(b, t) > R) { b.tg = (G.tick + b.id) % 6 === 0 ? acquire(b, R) : 0; t = b.tg && get(b.tg); }
  if (t) { const a = Math.atan2(t.y - b.y, t.x - b.x); b.t = turn(b.t, a, .25); if (b.cd <= 0 && Math.abs(turn(b.t, a, .01) - b.t) < .02) fire(b, t, d); }
}

// ---------- القتال ----------
function fire(e, t, d, occ) { // occ: جندي يطلق من داخل بيت
  const rk = e.rank || 0, inf = d.cat === 'inf'; e.cd = d.cd / RANK.cd[rk] * (.92 + Math.random() * .16);
  const w = wpn(e), L = occ ? occ.L : isB(e) ? 16 : d.r + 6, vet = RANK.dmg[rk] * (inf ? FACTIONS[G.players[e.o].fac].infDmg : 1) * (e.dig >= 1 ? 1.3 : 1) * (d.aim && G.time - (e.lm || 0) > 1.5 ? 1.5 : 1);
  const salvo = e.k === 'arty' && G.players[e.o].fac === 'su' ? 4 : 1, x = e.x + Math.cos(e.t) * L, y = e.y + Math.sin(e.t) * L;
  W.ev.push({ t: 'shot', w, x, y, a: e.t, k: e.k, su: G.players[e.o].fac === 'su' });
  for (let i = 0; i < salvo; i++) {
    const sp = { bullet: 900, tower: 800, shell: 620, aam: 540, flak: 850, aagun: 900, siege: 480, rocket: 380, sam: 460, blast: 300 }[w] * (d.bomb ? .4 : 1), j = salvo > 1 ? 34 : 0, tx = t.x + (Math.random() - .5) * j * 2, ty = t.y + (Math.random() - .5) * j * 2;
    W.projs.push({ w, x, y, sx: x, sy: y, tx, ty, id: w === 'blast' ? 0 : t.id, src: e.id, o: e.o, dmg: d.dmg * vet / salvo * (salvo > 1 ? 1.15 : 1), sp, spl: d.splash || (d.tab === 'tnk' && w === 'shell' && rk >= 3 ? 1 : 0), oi: occ ? occ.i : -1, wait: i * .14, k: e.k, prog: 0 });
  }
}
function stepProjs() {
  W.projs = W.projs.filter(p => {
    if (p.wait > 0) { p.wait -= DT; return true; }
    const t = p.id && get(p.id); if (t) { p.tx = t.x; p.ty = t.y; }
    const L = Math.hypot(p.tx - p.x, p.ty - p.y), s = p.sp * DT; p.ox = p.x; p.oy = p.y;
    if (L > s) { p.x += (p.tx - p.x) / L * s; p.y += (p.ty - p.y) / L * s; const all = Math.hypot(p.tx - p.sx, p.ty - p.sy) || 1; p.prog = 1 - (L - s) / all; return true; }
    W.ev.push({ t: 'hit', w: p.w, x: p.tx, y: p.ty, big: p.w === 'blast' || p.w === 'siege' });
    if (p.spl) { const r = p.spl * TILE; near(p.tx, p.ty, r, u => { const d = Math.hypot(u.x - p.tx, u.y - p.ty); if (d < r && foe(p.o, u.o) && UNITS[u.k].cat !== 'air') hurt(u, p, 1 - d / r * .6); }); for (const b of G.blds) if (b.hp > 0 && foe(p.o, b.o) && gap({ x: p.tx, y: p.ty }, b) < r * .5) hurt(b, p, 1); }
    else if (t && t.hp > 0 && foe(p.o, t.o)) hurt(t, p, 1);
    return false;
  });
}
function hurt(t, p, f) {
  const x = p.dmg * f * DMG[p.w][armOf(t)] * (t.dig >= 1 ? p.w === 'blast' ? .75 : .5 : 1) * guard(t, p); t.hp -= x; t.hitAt = G.time; const pl = G.players[t.o], s = get(p.src), who = s && s.in && p.oi >= 0 ? s.in[p.oi] : s;
  if (isB(t) && t.in && t.in.length) { const i = Math.random() * t.in.length | 0, m = t.in[i]; m.hitAt = G.time; m.hp -= p.dmg * f * DMG[p.w].inf * .3; if (m.hp <= 0) { t.in.splice(i, 1); credit(who, costOf(pl, m.k), s); pl.stats.lost++; G.players[p.o].stats.kills++; if (!t.in.length && t.hp > 0) { t.o = -1; t.rep = false; return; } } }
  if (!pl.alert || G.time - pl.alert.t > 1) { const b = isB(t) && t.k !== 'house' || t.k === 'miner'; pl.alert = { x: t.x, y: t.y, t: G.time, b }; if (t.o === 0) W.ev.push({ t: 'alert', x: t.x, y: t.y, b, k: t.k }); }
  if (!isB(t) && UNITS[t.k].dmg && !t.tg && !t.ord && s && s.hp > 0 && canHit(t, s) && dist(t, s) < 13 * TILE) t.tg = s.id;
  if (t.k === 'house' || !isB(t) && UNITS[t.k].cat === 'inf') yell(t, p, x);
  if (t.hp <= 0) { if (t.k !== 'house') credit(who, isB(t) ? BLDS[t.k].cost || 2000 : costOf(pl, t.k), s); kill(t, p.o); }
}
// ثلاث نجوم: الجنود يتعافون والآليات والأبراج تُصلح نفسها، أسرع بعد 5 ثوانٍ بلا إصابة
function elite(e) {
  if (!(e.rank >= 3) || e.hp <= 0 || e.hp >= e.max) return;
  const calm = !(G.time - e.hitAt < 5); e.hp = Math.min(e.max, e.hp + e.max * (calm ? .04 : .015) * DT);
  if (e.id && (G.tick + e.id) % (calm ? 12 : 30) === 0) W.ev.push({ t: 'heal', x: e.x, y: e.y });
}
// ستار الدخان والصفائح التفاعلية
function guard(t, p) {
  const d = !isB(t) && UNITS[t.k]; if (!d) return 1; let m = 1;
  if (d.smoke) { if (t.hp < t.max * .6 && !(t.smk > G.time - 18)) { t.smk = G.time; W.ev.push({ t: 'smoke', x: t.x, y: t.y }); } if (G.time - t.smk < 4) m = .4; }
  if (d.plates && t.pl >= 1 && !['bullet', 'flak', 'tower'].includes(p.w)) { t.pl--; m *= .25; W.ev.push({ t: 'plate', x: t.x, y: t.y }); }
  return m;
}
// ضغط القتال: يرتفع مع كل إصابة ويهدأ مع الوقت، وعنده يصيح الجنود
function yell(t, p, x) {
  t.sup = Math.max(0, (t.sup || 0) - (G.time - (t.st || 0)) * .1) + Math.min(.5, x / t.max * 1.8); t.st = G.time;
  if (t.hp <= 0 || t.sup < .4 || t.yt > G.time) return; t.yt = G.time + 7 + (t.id % 5);
  let foes = 0, pals = 0; near(t.x, t.y, 8 * TILE, u => { if (UNITS[u.k].dmg) foe(t.o, u.o) ? foes++ : pals++; });
  W.ev.push({ t: 'yell', o: t.o, x: t.x, y: t.y, id: t.id, why: t.in ? 'house' : t.hp < t.max * .35 ? 'low' : p.k === 'bomber' || p.w === 'aam' ? 'air' : p.w === 'blast' || p.w === 'siege' ? 'arty' : foes > pals * 1.8 ? 'many' : 'fire' });
}
function credit(e, val, at) { // خبرة القتال والنجوم
  if (!e || !at || e.hp <= 0) return; e.kills = (e.kills || 0) + 1; e.xp = (e.xp || 0) + val; e.rank = e.rank || 0; const c = (UNITS[e.k] || BLDS[e.k]).cost;
  while (e.rank < 3 && e.xp >= c * RANK.need[e.rank]) { const m = Math.round(e.max * RANK.hp[e.rank + 1] / RANK.hp[e.rank]); e.hp = Math.min(m, e.hp + m - e.max + m * .25); e.max = m; e.rank++; W.ev.push({ t: 'rank', o: at.o, x: at.x, y: at.y, k: e.k, r: e.rank }); }
}
function kill(e, by, quiet) {
  if (e.dead) return; if (e.k === 'oil') { const old = e.o; Object.assign(e, { o: -1, hp: e.max * .35, tk: null, rep: false, tg: 0 }); economy(); W.ev.push({ t: 'taken', o: -1, old, x: e.x, y: e.y, k: 'oil' }); return; } // المحطة لا تزول، بل تتعطل وتعود محايدة
  if (e.k === 'hauler' && !e.land) { if (by >= 0) G.players[e.o].stats.lost += e.in.length; e.in = []; } // في الجو لا ينجو الركاب
  if (e.in && e.in.length) { leaveHouse(e, .5); if (isB(e)) by = -1; } else if (e.k === 'house') by = -1;
  e.dead = 1; e.hp = 0; W.byId.delete(e.id);
  if (by >= 0) { G.players[by].stats.kills++; G.players[e.o].stats.lost++; }
  W.ev.push({ t: 'die', x: e.x, y: e.y, k: e.k, b: isB(e), w: e.w, h: e.h, o: e.o, quiet });
  if (isB(e)) { G.blds = G.blds.filter(b => b !== e); reblock(); if (isBase(e) && !baseOf(e.o)) eliminate(e.o); else if (e.k === 'hq') W.ev.push({ t: 'hqlost', o: e.o }); economy(); }
}
function eliminate(o) {
  const p = G.players[o]; if (!p.alive) return; p.alive = false; W.ev.push({ t: 'out', o });
  for (const b of G.blds.filter(b => b.o === o)) if (b.k === 'house') { b.o = -1; b.in = []; } else if (b.k === 'oil') { b.o = -1; b.tk = null; } else kill(b, -1); for (const u of G.units) if (u.o === o) kill(u, -1);
  for (const q of G.points) if (q.o === o) q.o = -1;
  const teams = new Set(G.players.filter(q => q.alive).map(q => q.team));
  if (!G.players[0].alive || teams.size <= 1) G.over = G.players[0].alive ? 'win' : 'lose';
}

// ---------- الاقتصاد والإنتاج ----------
function points(dt) {
  G.points.forEach(q => {
    const on = new Set(); near((q.x + .5) * TILE, (q.y + .5) * TILE, 80, u => { if (UNITS[u.k].cat !== 'air' && Math.hypot(u.x - (q.x + .5) * TILE, u.y - (q.y + .5) * TILE) < 80) on.add(u.o); });
    const a = [...on];
    if (q.o >= 0 && a.some(o => !foe(o, q.o))) { q.cap = 0; q.by = -1; return; }
    if (!a.length) { q.cap = Math.max(0, q.cap - dt * 15); return; }
    if (new Set(a.map(o => G.players[o].team)).size > 1) return;
    if (q.by !== a[0]) { q.by = a[0]; q.cap = 0; }
    q.cap += dt * 20; if (q.cap >= 100) { const old = q.o; q.o = a[0]; q.cap = 0; q.by = -1; W.ev.push({ t: 'cap', o: q.o, old, x: (q.x + .5) * TILE, y: (q.y + .5) * TILE }); }
  });
}
function economy() {
  for (const p of G.players) {
    if (!p.alive) { p.rate = 0; continue; }
    let r = 0, c = 0, dep = 0, sup = p.bonus || 0, use = 0; for (const b of G.blds) if (b.o === p.i && b.done >= 1) { sup += BLDS[b.k].sup || 0; use += BLDS[b.k].use || 0; if (b.k === 'hq') { r += INCOME.hq; c += CAP.base; } if (b.k === 'fob') { r += INCOME.fob; c += 10; } if (b.k === 'oil') r += INCOME.oil; if (b.k === 'depot') { c += CAP.depot; if (++dep <= 4) r += INCOME.depot; } }
    for (const q of G.points) if (q.o === p.i) r += INCOME.point;
    { const n = k => G.blds.filter(b => b.o === p.i && b.k === k && b.done >= 1).length, r1 = n('radar'), f1 = n('airfield'); p.dropT = p.fac === 'us' && r1 && f1 ? Math.max(DROP.min, DROP.base - DROP.radar * (r1 - 1) - DROP.field * (f1 - 1)) : 0; }
    const was = p.low; p.sup = sup; p.use = use; p.low = use > sup; if (p.i === 0 && was !== undefined && was !== p.low) W.ev.push({ t: 'power', low: p.low });
    p.rate = r; p.cap = Math.min(CAP.max, c); p.pop = 0;
  }
  for (const u of G.units) if (u.hp > 0 && !UNITS[u.k].cargo) G.players[u.o].pop += 1 + (u.in ? u.in.length : 0);
  for (const b of G.blds) if (b.in && b.o >= 0) G.players[b.o].pop += b.in.length;
}
// الوحدات الجديدة تصطف صفوفًا عند نقطة التوجه بدل أن تتكدس فيها
function lineUp(u, f) {
  const r = f.rally, i = f.rn = (f.rn || 0) + 1, a = Math.atan2(r.y - f.y, r.x - f.x), k = (i - 1) % 6, c = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 38, back = ((i - 1) / 6 | 0) % 4 * 40;
  if (u.k === 'miner') setGoal(u, 'amove', r.x, r.y); else setGoal(u, 'amove', r.x - Math.cos(a) * back - Math.sin(a) * c, r.y - Math.sin(a) * back + Math.cos(a) * c);
}
function production() {
  for (const p of G.players) {
    if (!p.alive) continue; p.money += p.rate * DT;
    if (p.dropT && !p.low && !(p.drop >= 1)) { p.drop = Math.min(1, (p.drop || 0) + DT / p.dropT); if (p.drop >= 1 && p.i === 0) W.ev.push({ t: 'dropready' }); }
    for (const c in p.q) {
      const it = p.q[c][0]; if (!it) continue; const d = UNITS[it.k], fs = G.blds.filter(b => b.o === p.i && b.k === d.need && b.done >= 1); if (!fs.length) { p.money += it.c; p.q[c].shift(); continue; }
      it.t += DT / d.time * (p.low ? POWER.make : 1) * (1 + (fs.length - 1) * .5); if (it.t < 1) continue; it.t = 1; if (p.pop >= p.cap) continue;
      const f = fs.find(b => b.pri) || fs[fs.length - 1], [x, y] = nearestFree(Math.floor(f.x / TILE), f.ty + f.h); p.q[c].shift(); p.pop++; p.stats.made++;
      const u = d.cat === 'air' ? Object.assign(addUnit(p.i, it.k, f.x, f.y), d.plane ? { land: 1, pad: f.id, ammo: d.ammo } : {}) : addUnit(p.i, it.k, (x + .5) * TILE, (y + .5) * TILE);
      if (d.plane) { /* تنتظر الأوامر في القاعدة */ } else if (f.rally) lineUp(u, f); else setGoal(u, 'move', (x + .5) * TILE + (u.id % 5 - 2) * 24, (y + 1.6 + u.id % 2) * TILE);
      W.ev.push({ t: 'made', o: p.i, k: it.k });
    }
  }
}

// ---------- ضباب الحرب (للاعب البشري) ----------
const DISC = {};
function disc(r) { return DISC[r] || (DISC[r] = (() => { const a = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * .6) a.push([x, y]); return a; })()); }
function updateFog() {
  const { vis, seen, n } = W; vis.fill(0);
  const see = (x, y, r) => { const cx = x / TILE | 0, cy = y / TILE | 0; for (const [a, b] of disc(r)) { const X = cx + a, Y = cy + b; if (X >= 0 && Y >= 0 && X < n && Y < n) { const i = Y * n + X; vis[i] = 1; seen[i] = 1; } } };
  for (const u of G.units) if (u.o === 0 && u.hp > 0) see(u.x, u.y, UNITS[u.k].sight);
  for (const b of G.blds) if (b.o === 0) see(b.x, b.y, b.done < 1 ? 3 : b.k === 'radar' && G.players[0].low ? 5 : BLDS[b.k].sight);
  for (const q of G.points) if (q.o === 0) see((q.x + .5) * TILE, (q.y + .5) * TILE, 4);
  for (const b of G.blds) if (!b.seen) for (let y = 0; y < b.h && !b.seen; y++) for (let x = 0; x < b.w; x++) if (vis[(b.ty + y) * n + b.tx + x]) { b.seen = true; break; }
}

// ---------- الذكاء الاصطناعي ----------
const PLAN = [ // الطاقة تُبنى تلقائيًا حين يحتاجها المبنى التالي
  ['barracks', 1], ['smelter', 1], ['depot', 1], ['factory', 1], ['tower', 1], ['depot', 2], ['radar', 1], ['sam', 1], ['tower', 2], ['lab', 1], ['airfield', 1], ['helipad', 1], ['smelter', 2], ['expand', 1], ['depot', 3], ['factory', 2], ['sam', 3], ['tower', 4], ['barracks', 2], ['depot', 4], ['tower', 6]];
function aiThink(p) {
  const L = LEVELS[G.opt.level], M = p.mind, own = G.blds.filter(b => b.o === p.i), us = G.units.filter(u => u.o === p.i && u.hp > 0), hq = baseOf(p.i); if (!hq) return;
  const cnt = k => own.filter(b => b.k === k).length;
  for (const b of own) if (b.done >= 1 && b.hp < b.max * .7 && p.money > 200) b.rep = true;
  let next = PLAN.find(([k, n]) => cnt(k) < n && !lockOf(p.i, k)), saving = 0;
  const sup = own.reduce((s, b) => s + (BLDS[b.k].sup || 0), p.bonus || 0), use = own.reduce((s, b) => s + (BLDS[b.k].use || 0), next ? BLDS[next[0]].use || 0 : 0); if (use > sup) next = ['power', 1];
  if (next && building(p.i) < 1) { const c = BLDS[next[0]].cost; if (p.money >= c) aiPlace(p, next[0], hq); else if (us.length >= 5) saving = c * .6; }
  // تدريب الوحدات
  const n = k => us.filter(u => u.k === k).length + p.q[UNITS[k].cat].filter(q => q.k === k).length, fight = us.filter(u => UNITS[u.k].dmg).length + p.q.inf.length + p.q.air.length + p.q.veh.filter(q => UNITS[q.k].dmg).length, room = G.opt.level !== 'easy' && hasB(p.i, 'expand') && !cnt('fob') && !us.some(u => u.k === 'mcu') && p.money > 2600, buy = k => { if (room && p.pop + p.q.inf.length + p.q.veh.length + p.q.air.length >= p.cap - 2) return; // يحجز مكانًا لمركبة القيادة
    if (UNITS[k].dmg && fight >= L.army * share) return; if (p.money - saving >= costOf(p, k)) enqueue(p.i, k); };
  const share = G.opt.ally ? [1, 1, .7, .55][G.opt.foes] : 1; // المتحالفون يتقاسمون سقف الجيش فلا يتضاعف الضغط عليك
  const planes = us.filter(u => UNITS[u.k].plane);
  if (p.q.air.length < 1 && us.length >= 10) { // يدّخر للطيران حين يكبر الجيش
    const k = p.fac === 'su' && !lockOf(p.i, 'airship') && n('airship') < L.ships && G.time > L.first * 2 ? 'airship' : hasB(p.i, 'airfield') && planes.length < 3 ? (n('bomber') <= n('fighter') ? 'bomber' : 'fighter') : ''; if (k && !(hasB(p.i, 'expand') && !cnt('fob') && G.opt.level !== 'easy') && (fight < L.army * share || k === 'airship') && enqueue(p.i, k) === 'money') saving = Math.max(saving, costOf(p, k));
  }
  const car = p.fac === 'us' ? 'caru' : 'cars';
  const types = Object.keys(UNITS).filter(k => UNITS[k].tab === 'tnk' && !lockOf(p.i, k)), tanks = us.filter(u => UNITS[u.k].tab === 'tnk').length;
  const lim = G.opt.level === 'hard' ? 3 : 2;
  if (p.q.inf.length < lim && n('rifle') + n('at') < 16) buy(G.units.some(u => UNITS[u.k].cat === 'air' && foe(p.i, u.o)) && n('aa') < 4 ? 'aa' : n('rifle') <= n('at') * 1.5 ? 'rifle' : 'at');
  if (p.q.veh.length < lim) buy(hasB(p.i, 'smelter') && n('miner') < 2 * cnt('smelter') ? 'miner' : n('scout') < 2 ? 'scout' : tanks > 1 && n(car) < 1 ? car : tanks > 3 && !n('repair') ? 'repair' : hasB(p.i, 'radar') && n('arty') < tanks * .3 ? 'arty' : types[Math.random() * types.length | 0]);
  const raid = planes.filter(u => u.k === 'bomber' && u.land && !u.ord && u.ammo >= UNITS.bomber.ammo);
  if (raid.length && G.time > M.atkAt * .5) { const ts = G.blds.filter(b => foe(p.i, b.o) && b.done >= 1).sort((a, b) => ({ power: 0, smelter: 0, sam: 1, tower: 1 }[a.k] ?? 2) - ({ power: 0, smelter: 0, sam: 1, tower: 1 }[b.k] ?? 2)), t = ts[Math.random() * Math.min(5, ts.length) | 0]; if (t) order(raid.map(u => u.id), 'atk', 0, 0, t.id); }
  if (p.q.air.length < 1 && hasB(p.i, 'helipad') && n('heli') < 5) buy('heli');
  // مهندس في العربة الخفيفة، وإنزال خلف خطوط الخصم
  const gone0 = G.bridges.findIndex(b => b.down);
  const seat = us.find(u => u.k === car && !u.in.length), fixer = us.find(u => u.k === 'eng' && !u.ord); if (seat && !n('eng')) buy('eng'); { // يشغّل محطات النفط التي يصلها برًا
    const f = field(...dock(hq)), oil = G.blds.filter(b => b.k === 'oil' && canTake(p.i, b) && f[(b.ty + b.h) * W.n + b.tx] < 1e8 && !(M.sent['o' + b.id] > G.time)).sort((a, b) => dist(a, hq) - dist(b, hq))[0];
    if (oil && gone0 < 0) { if (fixer && !fixer.ord) { M.sent['o' + oil.id] = G.time + 70; order([fixer.id], 'take', 0, 0, oil.id); } else if (!n('eng') && G.time > 150 && tanks > 1) buy('eng'); }
  }
  if (seat && fixer && !fixer.ord && gone0 < 0) order([fixer.id], 'enter', 0, 0, seat.id);
  if (p.drop >= 1 && G.time > L.first) { const ts = G.blds.filter(b => foe(p.i, b.o) && ['smelter', 'power', 'radar', 'depot'].includes(b.k)), t = ts[Math.random() * ts.length | 0] || G.blds.find(b => foe(p.i, b.o) && b.k === 'hq'); if (t) dropAt(p.i, t.x, t.y + 3 * TILE); }
  // إصلاح جسر مهدّم منذ مدة، ثم قاعدة متقدمة قرب نقطة إمداد بعيدة
  const near1 = i => Math.min(...W.bridges[i].ends.map(q => dist(q, hq))), gone = G.bridges.reduce((m, b, i) => b.down && (m < 0 || near1(i) < near1(m)) ? i : m, -1); if (gone >= 0) { M.gone = M.gone || G.time; const e = us.find(u => u.k === 'eng' && !u.ord); if (G.time - M.gone > 45) { if (e) { const E = W.bridges[gone].ends, k = dist(E[0], hq) < dist(E[1], hq) ? 0 : 1; order([e.id], 'bridge', 0, 0, gone * 2 + k); } else if (!n('eng')) buy('eng'); } } else M.gone = 0;
  if (G.opt.level !== 'easy' && hasB(p.i, 'expand')) { const m = us.find(u => u.k === 'mcu'); if (!m && !cnt('fob') && !n('mcu') && p.money > 2600) enqueue(p.i, 'mcu'); if (m && !m.ord) { if (dist(m, hq) > 16 * TILE && deploy(m)) M.spot = null; else { const g = G.points.map(q => ({ x: (q.x + .5) * TILE, y: (q.y + .5) * TILE })).filter(g => dist(g, hq) > 20 * TILE && dist(g, hq) < 45 * TILE).sort((a, b) => dist(a, hq) - dist(b, hq))[0]; if (g) order([m.id], 'move', g.x + (Math.random() - .5) * 300, g.y + (Math.random() - .5) * 300); } } }
  // الدفاع عن القاعدة
  const free = us.filter(u => UNITS[u.k].dmg && !UNITS[u.k].plane && !u.atk);
  if (p.alert && p.alert.b && G.time - p.alert.t < 5) { const d = free.filter(u => !u.tg && dist(u, p.alert) < 34 * TILE); if (d.length) order(d.map(u => u.id), 'amove', p.alert.x, p.alert.y); }
  // احتلال نقاط الإمداد
  const idle = free.filter(u => !u.ord && !u.tg && ['rifle', 'scout'].includes(u.k));
  const goals = G.points.map((q, i) => ({ q, i, x: (q.x + .5) * TILE, y: (q.y + .5) * TILE })).filter(g => (g.q.o < 0 || foe(p.i, g.q.o)) && !(M.sent[g.i] > G.time) && dist(g, hq) < L.reach * Math.min(...G.blds.filter(b => b.k === 'hq' && foe(p.i, b.o)).map(b => dist(b, g)))).sort((a, b) => dist(a, hq) - dist(b, hq));
  for (const g of goals.slice(0, 2)) { const u = idle.sort((a, b) => dist(a, g) - dist(b, g)).shift(); if (!u) break; M.sent[g.i] = G.time + 30; order([u.id], 'amove', g.x, g.y); }
  // التحصّن في البيوت وحفر الخنادق
  const held = own.filter(b => b.k === 'house').reduce((s, b) => s + b.in.length, 0);
  if (held < 6 && idle.length > 1) { const h = G.blds.filter(b => b.k === 'house' && (b.o < 0 || b.o === p.i && b.in.length < 3) && dist(b, hq) < W.size * .5 && !(M.sent['h' + b.id] > G.time)).sort((a, b) => dist(a, hq) - dist(b, hq))[0], u = idle.find(u => u.k === 'rifle'); if (h && u) { M.sent['h' + h.id] = G.time + 25; order([u.id], 'enter', 0, 0, h.id); } }
  if (FACTIONS[p.fac].dig) for (const u of free) if (!u.ord && !u.tg && !u.dig && UNITS[u.k].cat === 'inf' && Math.random() < .3) digIn(u);
  // الهجوم على موجات
  const foes = G.blds.filter(b => foe(p.i, b.o) && b.k !== 'oil'); if (!foes.length) return;
  const closest = c => foes.reduce((m, b) => { const s = dist(b, c) + (b.k === 'tower' ? 150 : 0); return s < m.s ? { s, b } : m; }, { s: 1e9 }).b;
  if (G.time > M.atkAt && free.length >= M.wave) { const g = free.filter(u => u.k !== 'scout' || free.length > 14), t = closest(hq); for (const u of g) u.atk = 1; order(g.map(u => u.id), 'amove', t.x, t.y); M.wave = Math.min(M.wave + 2, L.max); M.atkAt = G.time + L.gap; M.until = G.time + dist(hq, t) / 45 + L.stay; }
  const wave = us.filter(u => u.atk); if (wave.length && (G.time > M.until || wave.length < 3)) { for (const u of wave) u.atk = 0; order(wave.map(u => u.id), 'move', hq.x, hq.y + 5 * TILE); } // تنسحب الموجة ولا تحاصر القاعدة بلا نهاية
  const lost = us.filter(u => u.atk && !u.ord && !u.tg); if (lost.length) { const t = closest(lost[0]); order(lost.map(u => u.id), 'amove', t.x, t.y); }
}
function aiPlace(p, k, hq) {
  const c = W.n / 2, out = k === 'tower' || k === 'sam' || k === 'depot' && Math.random() < .3; let best = null, bs = 1e9;
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * 6.283, r = 3 + Math.random() * 8, tx = Math.round(hq.x / TILE + Math.cos(a) * r - BLDS[k].w / 2), ty = Math.round(hq.y / TILE + Math.sin(a) * r - BLDS[k].h / 2);
    if (!canPlace(p.i, k, tx, ty, 1)) continue; const dc = Math.hypot(tx - c, ty - c), s = k === 'smelter' ? Math.min(...G.gold.map(q => Math.hypot(q.x - tx - 1, q.y - ty - 1))) : (out ? dc : r - dc * .15) + Math.random() * 3; if (s < bs) { bs = s; best = [tx, ty]; }
  }
  if (best) placeBld(p.i, k, best[0], best[1]);
}

if (typeof module !== 'undefined') module.exports = { newGame, step, saveGame, loadGame, order, enqueue, placeBld, field, pickOre, addUnit, addBld, dropAt, deploy, canDeploy, canTake, sellBld, canPlace, blowBridge, reblock, addUnit, reblock, get G() { return G; }, get W() { return W; } };
