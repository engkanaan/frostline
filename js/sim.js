// محرك المحاكاة: لا يعتمد على المتصفح. حالة المباراة G كائن JSON بسيط، والمراجع بين العناصر بالمعرّف id.
let G = null;          // حالة المباراة
let W = null;          // بيانات مشتقة: الخريطة والحواجز والمسارات
const DT = .05;
let ME = 0;            // رقم اللاعب على هذا الجهاز. ضد الكمبيوتر دائمًا 0
// مولّد عشوائي محفوظ داخل حالة المباراة: البذرة نفسها تعطي المعركة نفسها على كل جهاز
function rnd() { let a = G.rs = (G.rs | 0) + 0x6D2B79F5 | 0, t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- إنشاء مباراة ----------
function newGame(o) {
  const map = buildMap(o.map, o.size);
  G = { opt: o, time: 0, tick: 0, nid: 1, players: [], units: [], blds: [], points: map.points, gold: map.gold, trench: [], bridges: [], ice: [], storms: [], crates: [], crT: CRATE.every, over: null, rs: o.rs ?? Math.random() * 4294967296 | 0 };
  // seats: معركة مع أصدقاء، لكل مقعد جيشه وفريقه. بدونها: لاعب واحد ضد الكمبيوتر
  const other = o.fac === 'us' ? 'su' : 'us', seats = o.seats || Array.from({ length: o.foes + 1 }, (_, i) => ({ fac: i ? o.foeFac && o.foeFac[i - 1] || other : o.fac, ai: i > 0, team: i === 0 ? 0 : o.ally ? 1 : i }));
  const slot = Math.floor(rnd() * 4), slots = ({ 2: [0, 2], 3: [0, 1, 3], 4: [0, 1, 2, 3] })[seats.length].map(k => (slot + k) % 4), used = { us: 0, su: 0 }, bots = seats.findIndex(q => q.ai);
  seats.forEach((q, i) => {
    const fac = q.fac === 'rnd' ? rnd() < .5 ? 'us' : 'su' : q.fac, col = FACTIONS[fac].colors[used[fac]++];
    G.players.push({
      i, fac, col, name: q.name || '', team: q.team, ai: !!q.ai, alive: true, slot: slots[i], money: o.funds,
      q: { inf: [], veh: [], air: [], sea: [] }, rate: 0, cap: 0, pop: 0, alert: null, gavg: 0, stats: { made: 0, lost: 0, kills: 0, mined: 0 },
      mind: q.ai ? { next: 2 + i, wave: LEVELS[o.level].wave, atkAt: LEVELS[o.level].first + (i - bots) * 45, sent: {} } : null,
    });
  });
  initWorld(map);
  for (const p of G.players) {
    const [cx, cy] = map.starts[p.slot], b = addBld(p.i, 'hq', cx - 1, cy - 1); b.done = 1;
    const dx = Math.sign(map.n / 2 - cx), dy = Math.sign(map.n / 2 - cy);
    ['rifle', 'rifle', 'scout'].forEach((k, j) => addUnit(p.i, k, (cx + dx * 3 + .5) * TILE + (j - 1) * 26 * -dy, (cy + dy * 3 + .5) * TILE + (j - 1) * 26 * dx));
  }
  if (W.naval) for (const p of G.players) { const F = W.fog[p.i]; if (F) for (const [a, b] of disc(21)) { const X = map.starts[p.slot][0] + a, Y = map.starts[p.slot][1] + b; if (X >= 0 && Y >= 0 && X < map.n && Y < map.n) F.seen[Y * map.n + X] = 1; } } // ساحل الوطن معروف، فيُبنى الميناء دون استكشاف
  addHouses(map); economy(); updateFog();
  return G;
}

function addHouses(map) {
  for (const h of map.houses) { const b = { id: G.nid++, o: -1, k: 'house', tx: h.x, ty: h.y, w: h.w, h: h.h, x: (h.x + h.w / 2) * TILE, y: (h.y + h.h / 2) * TILE, hp: BLDS.house.hp * h.w * h.h / 6, done: 1, cd: 0, tg: 0, t: 0, rally: null, rep: false, seen: 0, in: [], st: h.st || 0, room: h.st === 1 ? 6 : h.w * h.h > 4 ? 5 : 3 }; b.max = b.hp; G.blds.push(b); W.byId.set(b.id, b); }
  for (const q of map.oils || []) { const b = { id: G.nid++, o: -1, k: 'oil', tx: q.x, ty: q.y, w: 2, h: 2, x: (q.x + 1) * TILE, y: (q.y + 1) * TILE, hp: BLDS.oil.hp, max: BLDS.oil.hp, done: 1, cd: 0, tg: 0, t: 0, rally: null, rep: false, seen: 0 }; G.blds.push(b); W.byId.set(b.id, b); }
  reblock();
}
function initWorld(map) {
  W = { map, n: map.n, size: map.n * TILE, block: new Uint8Array(map.n * map.n), sea: new Uint8Array(map.n * map.n), amp: new Uint8Array(map.n * map.n), comp: null, near: new Map(), naval: !!map.def.sea, bAt: new Int32Array(map.n * map.n), fans: [], fields: new Map(), byId: new Map(), grid: new Map(), projs: [], ev: [], fog: G.players.map(p => hum(p.i) || p.i === ME ? { vis: new Uint8Array(map.n * map.n), seen: new Uint8Array(map.n * map.n) } : null), ore: new Set(G.gold.map(c => c.y * map.n + c.x)) };
  W.vis = W.fog[ME].vis; W.seen = W.fog[ME].seen; // ما يراه لاعب هذا الجهاز
  for (const p of G.players) p.q.sea = p.q.sea || []; W.deep = deepOf(map);
  for (const e of [...G.units, ...G.blds]) W.byId.set(e.id, e);
  for (const k of ['ice', 'storms', 'crates']) G[k] = G[k] || []; W.ice = new Uint8Array(map.n * map.n); for (const q of G.ice) W.ice[q.i] = 1; W.domes = [];
  G.bridges = G.bridges || []; W.bridges = findBridges(map); W.brAt = new Int16Array(map.n * map.n).fill(-1); W.bridges.forEach((b, i) => { G.bridges[i] = G.bridges[i] || { down: 0, fuse: 0 }; for (const c of b.cells) W.brAt[c] = i; });
  reblock();
}
// الماء العميق: مربع كل جيرانه ماء، ضمن بحر واسع. البرك الصغيرة ليست بحرًا
function deepOf(map) {
  const n = map.n, t = map.t, D = new Uint8Array(n * n), w = (x, y) => x < 0 || y < 0 || x >= n || y >= n || t[y * n + x] === T.WATER || t[y * n + x] === T.BRIDGE; if (!map.def.sea) return D;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let ok = 1; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!w(x + a, y + b)) ok = 0; D[y * n + x] = ok; }
  const seen = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) if (D[i] && !seen[i]) { const q = [i]; seen[i] = 1; for (const k of q) for (const j of [k - 1, k + 1, k - n, k + n]) if (j >= 0 && j < n * n && Math.abs(j % n - k % n) < 2 && D[j] && !seen[j]) { seen[j] = 1; q.push(j); } if (q.length < NAVY.body) for (const k of q) D[k] = 0; }
  return D;
}
// كل جسر: مربعاته، ونقطة عمل على كل ضفة
function findBridges(map) {
  const { n, t } = map, seen = new Set(), out = [], grow = (s, ok) => { const q = [s]; seen.add(s); for (const k of q) for (const j of [k - 1, k + 1, k - n, k + n, k - n - 1, k - n + 1, k + n - 1, k + n + 1]) if (!seen.has(j) && ok(j)) { seen.add(j); q.push(j); } return q; };
  for (let i = 0; i < n * n; i++) if (t[i] === T.BRIDGE && !seen.has(i)) {
    const cells = grow(i, j => t[j] === T.BRIDGE), cx = cells.reduce((s, c) => s + c % n, 0) / cells.length, cy = cells.reduce((s, c) => s + (c / n | 0), 0) / cells.length, rim = new Set(); for (const c of cells) for (const j of [c - 1, c + 1, c - n, c + n]) if (PASS[t[j]] && t[j] !== T.BRIDGE) rim.add(j);
    let far = [0, 0, -1]; const L = [...rim]; for (const a of L) for (const b of L) { const d = hyp(a % n - b % n, (a / n | 0) - (b / n | 0)); if (d > far[2]) far = [a, b, d]; }
    const ends = [0, 1].map(k => { const G2 = L.filter(c => { const d = q => hyp(c % n - q % n, (c / n | 0) - (q / n | 0)); return d(far[k]) < d(far[1 - k]); }), x = G2.reduce((s, c) => s + c % n, 0) / (G2.length || 1), y = G2.reduce((s, c) => s + (c / n | 0), 0) / (G2.length || 1), l = hyp(x - cx, y - cy) || 1; let X = Math.round(x + (x - cx) / l), Y = Math.round(y + (y - cy) / l); if (!PASS[t[Y * n + X]] || t[Y * n + X] === T.BRIDGE) { X = far[k] % n; Y = far[k] / n | 0; } return { x: (X + .5) * TILE, y: (Y + .5) * TILE }; });
    if (L.length > 1) out.push({ cells, ends, x: (cx + .5) * TILE, y: (cy + .5) * TILE });
  } return out;
}
function blowBridge(i, by) {
  const b = W.bridges[i]; Object.assign(G.bridges[i], { down: 1, fuse: 0 }); W.ev.push({ t: 'bridge', i, down: 1, x: b.x, y: b.y });
  for (const u of G.units) if (u.hp > 0 && !flies(u) && !(u.para > 0) && !UNITS[u.k].leg && UNITS[u.k].cat !== 'sea' && !(u.dn >= 1) && W.brAt[cellOf(u.x, u.y)] === i) kill(u, foe(by, u.o) ? by : -1); // من عليه يسقط معه
  reblock();
}
function fixBridge(i) { const b = W.bridges[i]; Object.assign(G.bridges[i], { down: 0, fuse: 0 }); reblock(); W.ev.push({ t: 'bridge', i, down: 0, x: b.x, y: b.y }); }
function stepBridge(u, d) {
  const i = u.ord.b, b = G.bridges[i], eng = u.k === 'eng'; if (!b || (eng ? !b.down : u.k !== 'sapper' || b.down || b.fuse)) { u.ord = null; u.hx = u.x; u.hy = u.y; return; }
  if (hyp(u.ord.x - u.x, u.ord.y - u.y) > 26) { go(u, u.ord.x, u.ord.y, d, false); return; }
  u.work = (u.work || 0) + DT; u.t = u.a = turn(u.a, atanD(W.bridges[i].y - u.y, W.bridges[i].x - u.x), .2);
  if (eng) { if (G.tick % 3 === 0) W.ev.push({ t: 'weld', x: u.x + cosD(u.a) * 24, y: u.y + sinD(u.a) * 24, w: 0 }); if (u.work >= BRIDGE.mend) { u.ord = null; u.hx = u.x; u.hy = u.y; fixBridge(i); consume(u); } return; }
  if (u.work >= BRIDGE.plant) { b.fuse = BRIDGE.fuse; b.by = u.o; b.cx = u.x; b.cy = u.y; W.ev.push({ t: 'fuse', x: u.x, y: u.y }); const a = u.a + 3.1416; setGoal(u, 'move', u.x + cosD(a) * 190, u.y + sinD(a) * 190); }
}
// ---------- التوسع ----------
function deploySpot(u) { return [Math.floor(u.x / TILE) - 1, Math.floor(u.y / TILE) - 1]; }
function canDeploy(u) {
  const [tx, ty] = deploySpot(u), n = W.n; if (tx < 1 || ty < 1 || tx + 4 > n || ty + 4 > n) return false; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const i = (ty + y) * n + tx + x; if (W.block[i] || W.ice[i] || W.ore.has(i) || W.brAt[i] >= 0) return false; }
  return !G.points.some(p => hyp(p.x - tx - 1, p.y - ty - 1) < 3);
}
function deploy(u) { if (!u || !UNITS[u.k].deploy || !canDeploy(u)) return false; const [tx, ty] = deploySpot(u); u.hp = 0; u.dead = 1; W.byId.delete(u.id); const b = addBld(u.o, UNITS[u.k].deploy, tx, ty); W.ev.push({ t: 'deploy', o: u.o, x: b.x, y: b.y }); return true; }
const isBase = b => b.k === 'hq' || b.k === 'fob', baseOf = o => G.blds.find(b => b.o === o && b.k === 'hq') || G.blds.find(b => b.o === o && b.k === 'fob');
// ---------- النقل ----------
const sizeOf = k => UNITS[k].size || (UNITS[k].cat === 'veh' ? UNITS[k].deploy ? 6 : 3 : 1), loadOf = b => b.in.reduce((s, m) => s + sizeOf(m.k), 0);
const boards = (k, b) => isB(b) ? b.in ? UNITS[k].cat === 'inf' : k === 'eng' && b.k !== 'house' : !!b.in && (UNITS[k].cat === 'inf' || b.k === 'hauler' && !!UNITS[k].size || b.k === 'hover' && UNITS[k].cat === 'veh' && !UNITS[k].legend);
const fits = (k, b) => boards(k, b) && (isB(b) && k === 'eng' && b.hp < b.max ? b.done >= 1 : isB(b) && !b.in ? false : loadOf(b) + sizeOf(k) <= b.room);
function consume(u) { W.byId.delete(u.id); u.hp = 0; u.dead = 1; }
function mendNow(u, b) { b.hp = b.max; b.rep = false; b.poor = 0; W.ev.push({ t: 'mended', o: u.o, x: b.x, y: b.y, w: b.w, k: b.k, u: u.id }); consume(u); } // إصلاح فوري، ويُستهلك المهندس
// ---------- تشغيل النفط والاستيلاء على المباني ----------
const canTake = (o, b) => !!b && isB(b) && b.hp > 0 && b.o !== o && (b.k === 'oil' ? b.o < 0 || foe(o, b.o) : foe(o, b.o) && !isBase(b) && b.k !== 'house' && b.done >= 1 && b.hp < b.max * TAKE.under);
const takeTime = b => b.k === 'oil' && b.o < 0 ? TAKE.oil : TAKE.time;
function stepTake(u, d) {
  const b = get(u.ord.id); if (!canTake(u.o, b)) { u.ord = null; u.hx = u.x; u.hy = u.y; return; }
  if (gap(u, b) > 26) { go(u, u.ord.x, u.ord.y, d, false); return; }
  u.t = u.a = turn(u.a, atanD(b.y - u.y, b.x - u.x), .3); if (!b.tk || b.tk.u !== u.id) { if (b.tk && G.time - b.tk.at < .4) return; b.tk = { u: u.id, o: u.o, t: 0 }; if (b.o >= 0) W.ev.push({ t: 'taking', o: b.o, by: u.o, x: b.x, y: b.y, k: b.k }); }
  b.tk.at = G.time; b.tk.t += DT; if (b.tk.t < takeTime(b)) return;
  const old = b.o; Object.assign(b, { o: u.o, tk: null, rep: false, rally: null, tg: 0, pri: false, poor: 0 }); b.seen |= bit(u.o); if (old >= 0) for (const v of G.units) if (v.pad === b.id) v.pad = 0; consume(u); economy(); W.ev.push({ t: 'taken', o: b.o, old, x: b.x, y: b.y, k: b.k });
}
function stepHaul(u, d) {
  if (u.alt === undefined) u.alt = 1; const open = !blocked(u.x, u.y);
  if (u.ord && u.ord.x !== undefined) { u.land = 0; u.alt = Math.min(1, u.alt + DT * 1.1); if (u.alt > .5 && go(u, u.ord.x, u.ord.y, d, true)) u.ord = null; return; }
  u.ord = null; if (!open) { const [x, y] = nearestFree(u.x / TILE | 0, u.y / TILE | 0); u.land = 0; u.alt = 1; go(u, (x + .5) * TILE, (y + .5) * TILE, d, true); return; }
  u.alt = Math.max(0, u.alt - DT * .9); u.land = u.alt <= 0 ? 1 : 0; if (u.land && u.dropNow) { u.dropNow = 0; if (u.in.length) { leaveHouse(u); W.ev.push({ t: 'unload', o: u.o, x: u.x, y: u.y }); } }
}
function reblock() {
  const { n, block, bAt, map } = W; bAt.fill(0);
  for (let i = 0; i < n * n; i++) block[i] = PASS[map.t[i]] && !(W.brAt[i] >= 0 && G.bridges[W.brAt[i]].down) || W.ice[i] ? 0 : 1;
  for (const b of G.blds) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const i = (b.ty + y) * n + b.tx + x; block[i] = 1; bAt[i] = b.id; }
  // sea للسفن، وamp للحوّامات: ماء وبر معًا
  for (let i = 0; i < n * n; i++) { const t = map.t[i]; W.sea[i] = W.deep[i] && !W.ice[i] && !bAt[i] && !(W.brAt[i] >= 0 && !G.bridges[W.brAt[i]].down) ? 0 : 1; W.amp[i] = !bAt[i] && (!block[i] || t === T.WATER || t === T.BRIDGE) ? 0 : 1; }
  W.fields.clear(); W.comp = null; W.near.clear();
}
// أقاليم متصلة لكل نوع سير، لنعرف ما يمكن بلوغه دون حساب مسار
const gridOf = k => UNITS[k].hover ? W.amp : UNITS[k].cat === 'sea' ? W.sea : W.block;
function compOf(B) {
  if (!W.comp) W.comp = new Map(); let C = W.comp.get(B); if (C) return C; const n = W.n; C = new Int32Array(n * n); let id = 0;
  for (let i = 0; i < n * n; i++) if (!B[i] && !C[i]) { C[i] = ++id; const q = [i]; for (const k of q) { const x = k % n; if (x && !B[k - 1] && !C[k - 1]) { C[k - 1] = id; q.push(k - 1); } if (x < n - 1 && !B[k + 1] && !C[k + 1]) { C[k + 1] = id; q.push(k + 1); } if (k >= n && !B[k - n] && !C[k - n]) { C[k - n] = id; q.push(k - n); } if (k < n * n - n && !B[k + n] && !C[k + n]) { C[k + n] = id; q.push(k + n); } } }
  W.comp.set(B, C); return C;
}
// أقرب مربع إلى الوجهة يمكن لهذه الوحدة بلوغه فعلًا: من يُؤمر بجزيرة أخرى يقف على الشاطئ المقابل
function reachCell(u, cx, cy) {
  const B = gridOf(u.k), n = W.n, C = compOf(B); let [sx, sy] = nearestFree(u.x / TILE | 0, u.y / TILE | 0, B); const me = C[sy * n + sx]; cx = clamp(cx, 0, n - 1); cy = clamp(cy, 0, n - 1); if (!me || C[cy * n + cx] === me) return [cx, cy];
  const key = (B === W.sea ? 1 : B === W.amp ? 2 : 0) + ':' + me + ':' + (cy * n + cx); let v = W.near.get(key); if (v) return v;
  for (let r = 1; r < n && !v; r++) { let bd = 1e9; for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x += y === cy - r || y === cy + r ? 1 : 2 * r) { if (x < 0 || y < 0 || x >= n || y >= n || C[y * n + x] !== me) continue; const d = (x - cx) ** 2 + (y - cy) ** 2; if (d < bd) { bd = d; v = [x, y]; } } }
  v = v || [sx, sy]; if (W.near.size > 4000) W.near.clear(); W.near.set(key, v); return v;
}
const sameLand = (a, b) => { const C = compOf(W.block), f = e => { const [x, y] = nearestFree(e.x / TILE | 0, isB(e) ? e.ty + e.h : e.y / TILE | 0); return C[y * W.n + x]; }; return f(a) === f(b); };
function saveGame() { const o = { v: 1, g: JSON.parse(JSON.stringify(G)) }; if (G.opt.seats) o.fog = W.fog.map(f => f ? f.seen.join('') : ''); else o.seen = W.seen.join(''); return o; }
function loadGame(s) {
  G = s.g; const map = buildMap(G.opt.map, G.opt.size), old = !G.gold; map.points = G.points;
  if (old) { G.gold = map.gold; G.trench = []; for (const p of G.players) { p.gavg = 0; p.stats.mined = 0; } } // معركة محفوظة قبل إضافة المعادن
  initWorld(map); if (old) { map.houses = map.houses.filter(h => !G.blds.some(b => b.tx < h.x + h.w + 1 && b.tx + b.w + 1 > h.x && b.ty < h.y + h.h + 1 && b.ty + b.h + 1 > h.y)); addHouses(map); }
  (s.fog || [s.seen]).forEach((t, o) => { const F = W.fog[o]; if (F) for (let i = 0; i < F.seen.length; i++) F.seen[i] = +t[i]; });
  const noPw = G.players.filter(p => p.sup === undefined); economy(); for (const p of noPw) { p.bonus = Math.max(0, p.use - p.sup); } // معركة محفوظة قبل إضافة الطاقة: لا تنطفئ قاعدتها
  economy(); updateFog();
}

// ---------- أدوات ----------
const isB = e => e.w !== undefined;
const def = e => isB(e) ? BLDS[e.k] : UNITS[e.k];
const flies = e => armOf(e) === 'air' || armOf(e) === 'ship';
const armOf = e => isB(e) ? e.k === 'port' ? 'dock' : 'bld' : UNITS[e.k].dive ? under(e) ? 'deep' : 'hull' : e.land ? 'light' : UNITS[e.k].arm;
const get = id => W.byId.get(id);
const foe = (a, b) => a >= 0 && b >= 0 && G.players[a].team !== G.players[b].team;
const cellOf = (x, y) => clamp(Math.floor(y / TILE), 0, W.n - 1) * W.n + clamp(Math.floor(x / TILE), 0, W.n - 1);
const blocked = (x, y, B = W.block) => x < 0 || y < 0 || x >= W.size || y >= W.size || B[(y / TILE | 0) * W.n + (x / TILE | 0)] === 1;
const isVis = (x, y) => W.vis[cellOf(x, y)] === 1;
// الضباب لكل لاعب بشري على حدة، والكمبيوتر بلا ضباب. b.seen بت لكل لاعب
const hum = o => G.opt.seats ? o >= 0 && !G.players[o].ai : o === 0, bit = o => hum(o) ? 1 << o : 0;
const sees = (o, t) => !isB(t) && (t.dn >= 1 && foe(o, t.o) || veiled(o, t)) ? false : !hum(o) || isB(t) || W.fog[o].vis[cellOf(t.x, t.y)] === 1;
const known = (o, b) => b.o === o || !hum(o) || (b.seen >> o & 1) === 1;
function gap(u, t) { // المسافة إلى حافة الهدف
  if (!isB(t)) return Math.max(0, dist(u, t) - UNITS[t.k].r);
  const x0 = t.tx * TILE, y0 = t.ty * TILE, dx = Math.max(x0 - u.x, 0, u.x - x0 - t.w * TILE), dy = Math.max(y0 - u.y, 0, u.y - y0 - t.h * TILE);
  return hyp(dx, dy);
}
const rangeOf = e => (isB(e) ? BLDS[e.k].range : UNITS[e.k].range * (UNITS[e.k].dmg ? FACTIONS[G.players[e.o].fac].range : 1) * (e.dig >= 1 ? 1.25 : 1)) * TILE * RANK.range[e.rank || 0];
const wpn = e => isB(e) ? BLDS[e.k].w8 : UNITS[e.k].w;
// السلاح الأنسب للهدف: الثاني يعمل حين لا يصيبه الأول
const wFor = (e, t) => { const w = wpn(e), d = def(e); return d.w2 && !DMG[w][armOf(t)] && DMG[d.w2][armOf(t)] ? d.w2 : w; };
const reachOf = (e, t) => def(e).w2 && wFor(e, t) === def(e).w2 ? def(e).range2 * TILE * RANK.range[e.rank || 0] : rangeOf(e);
const canHit = (e, t) => { const w = wFor(e, t); return !!w && DMG[w][armOf(t)] > 0; };
// الزمن بالثواني عند طاقة كافية، والسرعة الحالية مع العجز
const timeOf = (p, k) => (BLDS[k] || UNITS[k]).time || Math.max(1, costOf(p, k) / WORK), pace = p => p.low ? clamp(p.sup / (p.use || 1) * POWER.top, POWER.low, POWER.top) : 1;
// المبنى الذي تخرج منه الوحدات: ما اختاره اللاعب، وإلا آخر ما بُني
const makersOf = (o, k) => G.blds.filter(b => b.o === o && b.k === k && b.done >= 1), makerOf = (o, k) => { const L = makersOf(o, k); return L.find(b => b.pri) || L[L.length - 1]; };
const costOf = (p, k) => Math.round((UNITS[k] ? UNITS[k].cost * (UNITS[k].flat ? 1 : FACTIONS[p.fac][(UNITS[k].tab || UNITS[k].cat) + 'Cost'] || 1) : BLDS[k].cost) / 5) * 5;
const hasB = (o, k) => G.blds.some(b => b.o === o && b.k === k && b.done >= 1);
const lockOf = (o, k) => { const d = UNITS[k] || BLDS[k]; if (d.fac && d.fac !== G.players[o].fac) return 'hq'; if (d.sea && !W.naval) return 'port'; if (BLDS[k] && k !== 'power' && !G.players[o].lit) return 'power'; return [d.need, ...techOf(d)].find(t => t && !hasB(o, t)) || null; };

function addUnit(o, k, x, y) {
  const p = G.players[o], hp = Math.round(UNITS[k].hp * FACTIONS[p.fac][UNITS[k].cat === 'inf' ? 'infHp' : UNITS[k].tab ? 'tnkHp' : 'hp']), a = atanD(W.size / 2 - y, W.size / 2 - x);
  const u = { id: G.nid++, o, k, x, y, px: x, py: y, a, t: a, hp, max: hp, cd: 0, tg: 0, ord: null, hx: x, hy: y, kills: 0, xp: 0, rank: 0, dig: 0, pl: UNITS[k].plates || 0, wx: 0, wy: 0, wt: 0, stuck: 0, mv: 0 };
  if (UNITS[k].shield) u.sh = UNITS[k].shield; if (UNITS[k].burrow) u.dn = 0;
  if (UNITS[k].dive) { u.spy = 0; u.expo = 0; }
  if (UNITS[k].seat) { u.in = []; u.room = UNITS[k].seat; }
  G.units.push(u); W.byId.set(u.id, u); return u;
}
function addBld(o, k, tx, ty) {
  const d = BLDS[k], b = { id: G.nid++, o, k, tx, ty, w: d.w, h: d.h, x: (tx + d.w / 2) * TILE, y: (ty + d.h / 2) * TILE, hp: d.hp * .15, max: d.hp, done: 0, cd: 0, tg: 0, t: 0, rally: null, rep: false, seen: bit(o) };
  if (k === 'hq') b.hp = b.max;
  G.blds.push(b); W.byId.set(b.id, b); reblock(); return b;
}
function canPlace(o, k, tx, ty, margin) {
  if (k === 'port') return portSpot(o, tx, ty);
  const d = BLDS[k], n = W.n, m = margin || 0;
  if (tx < 1 || ty < 1 || tx + d.w >= n || ty + d.h >= n) return false;
  for (let y = -m; y < d.h + m; y++) for (let x = -m; x < d.w + m; x++) {
    const i = (ty + y) * n + tx + x; if (ty + y < 0 || tx + x < 0 || ty + y >= n || tx + x >= n || W.block[i] || W.ice[i] || W.ore.has(i)) return false;
    if (hum(o) && !W.fog[o].seen[i]) return false;
  }
  const cx = tx + d.w / 2, cy = ty + d.h / 2;
  if (G.points.some(p => hyp(p.x + .5 - cx, p.y + .5 - cy) < 2.4)) return false;
  return G.blds.some(b => b.o === o && b.k !== 'house' && (b.k !== 'oil' || TAKE.near.includes(k)) && b.done >= 1 && Math.max(Math.abs(b.x / TILE - cx) - b.w / 2 - d.w / 2, Math.abs(b.y / TILE - cy) - b.h / 2 - d.h / 2) <= 5);
}
// مبنيان معًا، ودفاعان معًا، وكل نوع في قائمته
const building = (o, def) => G.blds.filter(b => b.o === o && b.done < 1 && (def === undefined || !!BLDS[b.k].def === !!def)).length;
// إنتاج المحطة يتبع سلامتها
const supOf = b => (BLDS[b.k].sup || 0) * (b.k === 'power' ? Math.round(clamp(b.hp / b.max, 0, 1) * 20) / 20 : 1);
const noPlace = (o, k, tx, ty) => lockOf(o, k) ? 'lock' : building(o, BLDS[k].def) >= 2 ? BLDS[k].def ? 'busydef' : 'busy' : G.players[o].money < BLDS[k].cost ? 'money' : canPlace(o, k, tx, ty) ? '' : 'place';
function placeBld(o, k, tx, ty) {
  const p = G.players[o];
  const no = noPlace(o, k, tx, ty); if (no) return no;
  p.money -= BLDS[k].cost; plus(p.stats, 'built'); plus(p.stats, 'spent', BLDS[k].cost); addBld(o, k, tx, ty); return '';
}
const queued = p => p.q.inf.length + p.q.veh.length + p.q.air.length + p.q.sea.length;
function noQueue(o, k) { // سبب المنع، أو فراغ
  const p = G.players[o], c = costOf(p, k), q = p.q[UNITS[k].cat];
  if (lockOf(o, k)) return 'lock'; if (p.money < c) return 'money'; if (q.length >= 12) return 'full';
  if (UNITS[k].plane && G.units.filter(u => u.o === o && UNITS[u.k].plane).length + q.filter(i => UNITS[i.k].plane).length >= 4 * G.blds.filter(b => b.o === o && b.k === 'airfield' && b.done >= 1).length) return 'pads';
  if (UNITS[k].max && G.units.filter(u => u.o === o && u.k === k).length + q.filter(i => i.k === k).length >= UNITS[k].max) return 'max';
  if (UNITS[k].legend && (G.units.some(u => u.o === o && u.k === k) || q.some(i => i.k === k))) return 'one';
  if (p.pop + queued(p) >= p.cap) return 'cap'; return '';
}
function enqueue(o, k) { const no = noQueue(o, k); if (no) return no; const p = G.players[o], c = costOf(p, k); p.money -= c; plus(p.stats, 'spent', c); p.q[UNITS[k].cat].push({ k, t: 0, c }); return ''; }
function dequeue(o, k) {
  const p = G.players[o], q = p.q[UNITS[k].cat]; for (let i = q.length - 1; i >= 0; i--) if (q[i].k === k) { p.money += q[i].c; plus(p.stats, 'spent', -q[i].c); q.splice(i, 1); return true; } return false;
}
function sellBld(b) { if (b.k === 'hq' || b.k === 'house' || b.k === 'oil' || isBase(b) && !G.blds.some(q => q !== b && q.o === b.o && isBase(q))) return; G.players[b.o].money += Math.round(BLDS[b.k].cost * .5); kill(b, -1, true); }

// ---------- أوامر اللاعبين ----------
// كل ما يفعله لاعب يمر من هنا رسالةً بسيطة: فورًا ضد الكمبيوتر، وفي اللحظة نفسها على كل الأجهزة مع الأصدقاء
const ORDERS = ['move', 'amove', 'atk', 'stop', 'dig', 'bridge', 'take', 'enter', 'ice'], num = v => typeof v === 'number' && isFinite(v);
function check(o, c) { // سبب الرفض، أو فراغ إن كان الأمر مقبولًا. لا يغيّر شيئًا
  const p = G.players[o]; if (!p || !p.alive || G.over || !c) return 'no'; const own = id => { const e = get(id); return e && e.o === o && e.hp > 0 ? e : null; }, e = c.id ? get(c.id) : null;
  switch (c.a) {
    case 'ord': return Array.isArray(c.ids) && ORDERS.includes(c.k) && num(c.x) && num(c.y) && (c.k !== 'bridge' || num(c.id) && W.bridges[c.id >> 1]) && c.ids.some(own) ? '' : 'no';
    case 'que': return Object.hasOwn(UNITS, c.k) ? noQueue(o, c.k) : 'no';
    case 'deq': return Object.hasOwn(UNITS, c.k) && p.q[UNITS[c.k].cat].some(q => q.k === c.k) ? '' : 'no';
    case 'put': return Object.hasOwn(BLDS, c.k) && !['hq', 'house'].includes(c.k) && !BLDS[c.k].hidden && Number.isInteger(c.x) && Number.isInteger(c.y) ? noPlace(o, c.k, c.x, c.y) : 'no';
    case 'sell': return own(c.id) && isB(e) && e.done >= 1 && !['hq', 'house', 'oil'].includes(e.k) && (!isBase(e) || G.blds.some(q => q !== e && q.o === o && isBase(q))) ? '' : 'no';
    case 'rep': return Array.isArray(c.ids) ? '' : 'no';
    case 'rally': return own(c.id) && isB(e) && (c.off || num(c.x) && num(c.y)) ? '' : 'no';
    case 'prime': return own(c.id) && isB(e) && e.done >= 1 ? '' : 'no';
    case 'out': return own(c.id) && e.in && e.in.length ? '' : 'no';
    case 'dep': return own(c.id) && !isB(e) && (UNITS[e.k].deploy && canDeploy(e) || UNITS[e.k].fakes && !(e.ct > G.time)) ? '' : 'place';
    case 'drop': return num(c.x) && num(c.y) && p.drop >= 1 && p.dropT ? '' : 'no';
    case 'quit': return '';
  } return 'no';
}
function exec(o, c) {
  const no = check(o, c); if (no) return no; const e = c.id ? get(c.id) : null;
  switch (c.a) {
    case 'ord': order(c.ids.filter(i => { const u = get(i); return u && u.o === o && !isB(u) && !UNITS[u.k].cargo && !UNITS[u.k].deck; }), c.k, c.x, c.y, c.id); break;
    case 'que': return enqueue(o, c.k);
    case 'deq': dequeue(o, c.k); break;
    case 'put': return placeBld(o, c.k, c.x, c.y);
    case 'sell': sellBld(e); break;
    case 'rep': for (const i of c.ids) { const b = get(i); if (b && isB(b) && b.o === o) { b.rep = !!c.on; b.poor = 0; } } break;
    case 'rally': if (c.off) { e.rally = null; break; } e.rally = { x: clamp(c.x, 0, W.size), y: clamp(c.y, 0, W.size) }; e.rn = 0; if (!makersOf(o, e.k).some(q => q.pri)) e.pri = true; break;
    case 'prime': for (const q of G.blds) if (q.o === o && q.k === e.k) q.pri = q === e; break;
    case 'out': if (e.k === 'hauler' || e.k === 'hover') { e.ord = null; e.dropNow = 1; } else leaveHouse(e); break;
    case 'dep': UNITS[e.k].fakes ? castFakes(e) : deploy(e); break;
    case 'drop': dropAt(o, c.x, c.y); break;
    case 'quit': eliminate(o); break;
  } return '';
}
// بصمة الحالة: إن اختلفت بين جهازين أرسل المضيف نسخته
const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer);
function stateHash() {
  let h = 2166136261; const add = v => { F64[0] = v || 0; h = Math.imul(h ^ U32[0], 16777619); h = Math.imul(h ^ U32[1], 16777619); };
  add(G.tick); add(G.rs); add(G.ice.length); add(G.storms.length); add(G.crates.length); for (const p of G.players) { add(p.money); add(p.alive ? 1 : 0); add(p.drop); } for (const u of G.units) { add(u.id); add(u.x); add(u.y); add(u.hp); add(u.t); } for (const b of G.blds) { add(b.id); add(b.o); add(b.hp); add(b.done); } for (const c of G.gold) add(c.a); return h >>> 0;
}
const won = () => G.over === 'win' || G.over === 'end' && G.players[ME].team === G.win;

// ---------- المسارات: حقل مسافات واحد لكل وجهة تتشاركه المجموعة ----------
function nearestFree(cx, cy, B = W.block) {
  const n = W.n; cx = clamp(cx, 0, n - 1); cy = clamp(cy, 0, n - 1);
  if (!B[cy * n + cx]) return [cx, cy];
  for (let r = 1; r < 14; r++) { let best = null, bd = 1e9; for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) { if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || x < 0 || y < 0 || x >= n || y >= n || B[y * n + x]) continue; const d = (x - cx) ** 2 + (y - cy) ** 2; if (d < bd) { bd = d; best = [x, y]; } } if (best) return best; }
  return [cx, cy];
}
function field(gx, gy, B = W.block) {
  const n = W.n, g0 = gy * n + gx, key = g0 + (B === W.sea ? 1 : B === W.amp ? 2 : 0) * n * n; let f = W.fields.get(key);
  if (f) return f;
  f = new Float64Array(n * n).fill(1e9); f[g0] = 0;
  const hi = [g0], hv = [0], M = W.map.t;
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
function clearLine(x0, y0, x1, y1, r, B) {
  const L = hyp(x1 - x0, y1 - y0), s = Math.ceil(L / 10), nx = L ? -(y1 - y0) / L * r : 0, ny = L ? (x1 - x0) / L * r : 0;
  for (let i = 1; i <= s; i++) { const x = x0 + (x1 - x0) * i / s, y = y0 + (y1 - y0) * i / s; if (blocked(x + nx, y + ny, B) || blocked(x - nx, y - ny, B)) return false; }
  return true;
}
function waypoint(u, gx, gy) {
  const n = W.n, r = Math.min(UNITS[u.k].r * .7, 20), B = gridOf(u.k);
  if (hyp(gx - u.x, gy - u.y) < 260 && clearLine(u.x, u.y, gx, gy, r, B)) return [gx, gy];
  const [cx, cy] = reachCell(u, ...nearestFree(gx / TILE | 0, gy / TILE | 0, B)), f = field(cx, cy, B);
  let x = clamp(u.x / TILE | 0, 0, n - 1), y = clamp(u.y / TILE | 0, 0, n - 1), best = null;
  for (let s = 0; s < 6; s++) {
    let bx = x, by = y, bv = f[y * n + x];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if ((!dx && !dy) || X < 0 || Y < 0 || X >= n || Y >= n) continue; if (B[Y * n + X] || (dx && dy && (B[y * n + X] || B[Y * n + x]))) continue; if (f[Y * n + X] < bv) { bv = f[Y * n + X]; bx = X; by = Y; } }
    if (bx === x && by === y) break; x = bx; y = by;
    const wx = (x + .5) * TILE, wy = (y + .5) * TILE; if (!best || clearLine(u.x, u.y, wx, wy, r, B)) best = [wx, wy]; else break;
  }
  return best || [gx, gy];
}

// ---------- الأوامر ----------
function order(ids, type, x, y, tid) {
  const us = ids.map(get).filter(u => u && !isB(u) && !UNITS[u.k].deck); if (!us.length) return;
  if (type === 'stop') { for (const u of us) { u.ord = null; u.tg = 0; u.hx = u.x; u.hy = u.y; u.hold = 1; } return; }
  if (type === 'dig') { const L = us.filter(canDig), all = L.length && L.every(u => u.dig > 0); for (const u of L) all ? digOut(u) : digIn(u); return; } // ضغطة ثانية تفك التمترس
  if (type === 'bridge') { const i = tid >> 1, e = W.bridges[i].ends[tid & 1]; for (const u of us) if (u.k === 'eng' || u.k === 'sapper') { setGoal(u, 'bridge', e.x, e.y); u.ord.b = i; } return; }
  if (type === 'ice') { const u = us.filter(u => u.k === 'frost' || u.k === 'polar').sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y))[0]; if (u) u.k === 'polar' ? polarOrder(u, x, y) : iceOrder(u, x, y); return; }
  if (type === 'take') { const b = get(tid); for (const u of us) if (b && u.k === 'eng') { setGoal(u, 'take', b.x, (b.ty + b.h + .5) * TILE); u.ord.id = tid; } return; }
  if (type === 'enter') { const b = get(tid); for (const u of us) if (b && u !== b && boards(u.k, b)) { setGoal(u, 'enter', b.x, isB(b) ? (b.ty + b.h + .5) * TILE : b.y); u.ord.id = tid; } return; }
  if (type === 'atk') { for (const u of us) { const t = get(tid); if (!t) continue; if (u.dig >= 1 && canHit(u, t) && gap(u, t) <= rangeOf(u)) { u.tg = tid; continue; } if (canHit(u, t) && !UNITS[u.k].deck) { digOut(u); u.ord = { t: 'atk', id: tid }; u.tg = tid; } else if (!isB(t) && flies(t)) continue; else { const a = atanD(u.y - t.y, u.x - t.x), q = Math.min(6 * TILE, dist(u, t)); setGoal(u, 'amove', t.x + cosD(a) * q, t.y + sinD(a) * q); } u.stuck = 0; u.wt = 0; } return; } // من لا يصيب الهدف يتبع الهجوم من مسافة
  const cols = Math.ceil(Math.sqrt(us.length)), sp = us.some(u => UNITS[u.k].cat === 'sea') ? 66 : us.some(u => UNITS[u.k].cat !== 'inf') ? 38 : 27;
  const cx = us.reduce((s, u) => s + u.x, 0) / us.length, cy = us.reduce((s, u) => s + u.y, 0) / us.length, a = atanD(y - cy, x - cx);
  const rank = { tank: 0, scout: 1, rifle: 1, at: 2, aa: 3, miner: 3, heli: 2, repair: 4, eng: 4, mcu: 4, arty: 4 };
  us.sort((p, q) => (rank[p.k] || 0) - (rank[q.k] || 0));
  us.forEach((u, i) => {
    const row = i / cols | 0, inRow = Math.min(cols, us.length - row * cols), c = i % cols - (inRow - 1) / 2, back = -(row - (Math.ceil(us.length / cols) - 1) / 2) * sp;
    setGoal(u, type, x + cosD(a) * back - sinD(a) * c * sp, y + sinD(a) * back + cosD(a) * c * sp);
  });
}
function setGoal(u, type, x, y) {
  x = clamp(x, 12, W.size - 12); y = clamp(y, 12, W.size - 12);
  if (UNITS[u.k].cat !== 'air' && !UNITS[u.k].leg) { const B = gridOf(u.k), [a0, b0] = nearestFree(x / TILE | 0, y / TILE | 0, B), [a, b] = UNITS[u.k].burrow ? [a0, b0] : reachCell(u, a0, b0); if (blocked(x, y, B) || a !== a0 || b !== b0) { x = (a + .5) * TILE; y = (b + .5) * TILE; } }
  digOut(u); u.ord = { t: type, x, y }; u.tg = 0; u.work = 0; u.stay = 0; u.hx = x; u.hy = y; u.stuck = 0; u.wt = 0;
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
  if (W.naval && G.tick % 5 === 0) sonar();
  if (G.tick % 5 === 0) updateFog();
  if (G.tick % 10 === 0) { points(.5); economy(); for (const c of G.gold) if (c.a < c.m) c.a = Math.min(c.m, c.a + ORE[c.k].g * .5); for (const p of G.players) p.gavg *= .983; if (isLong()) lastStand(); }
  sciStep();
  production();
  record();
  for (const p of G.players) if (p.ai && p.alive && (p.mind.next -= DT) <= 0) { p.mind.next = lvl(p).think; aiThink(p); }
}
function near(x, y, r, fn) { for (let gy = (y - r) >> 7; gy <= (y + r) >> 7; gy++) for (let gx = (x - r) >> 7; gx <= (x + r) >> 7; gx++) { const c = W.grid.get(gy * 1000 + gx); if (c) for (const u of c) if (u.hp > 0 && !(u.dn >= 1) && !(u.home && u.land)) fn(u); } }

function acquire(e, r) {
  let best = 0, bs = 1e9; const w = wpn(e), d0 = def(e), w2 = d0.w2, r2 = w2 ? d0.range2 * TILE + (isB(e) ? 0 : 5 * TILE) : 0, min = (d0.min || 0) * TILE;
  near(e.x, e.y, r + 20, u => { if (!foe(e.o, u.o)) return; let m = DMG[w][armOf(u)], R = r; if (!m && w2) { m = DMG[w2][armOf(u)]; R = Math.min(r, r2); } if (!m) return; const d = gap(e, u); if (d > R || d < min || !sees(e.o, u)) return; const s = d / TILE - m * 3 + (UNITS[u.k].dmg ? 0 : 2) + (UNITS[u.k].deck && !(DMG[w].air > 1) ? 4 : 0); if (s < bs) { bs = s; best = u.id; } });
  if (DMG[w].bld) for (const b of G.blds) { if (b.hp <= 0 || !foe(e.o, b.o)) continue; const d = gap(e, b); if (d > r || d < min || !known(e.o, b)) continue; const s = d / TILE + (b.k === 'tower' || b.k === 'house' || b.k === 'coast' && d0.cat === 'sea' ? 0 : 5) - DMG[w].bld * 2; if (s < bs) { bs = s; best = b.id; } }
  return best;
}
const turn = (a, b, m) => { let d = (b - a) % 6.28319; if (d > 3.14159) d -= 6.28319; if (d < -3.14159) d += 6.28319; return Math.abs(d) <= m ? b : a + Math.sign(d) * m; };

function stepUnit(u) {
  const d = UNITS[u.k], air = d.cat === 'air' || !!d.leg, ch = u.chill || 0; u.cd -= DT * (1 - ch * .5); u.mv = 0;
  if (u.fake && G.time > u.die) return kill(u, -1, true);
  if (ch && G.time - u.chAt > 1) u.chill = Math.max(0, ch - DT * .16);
  if (u.ice > G.time && !(u.para > 0)) return; // متجمد: لا حركة ولا نار
  if (u.para > 0) { u.para -= DT; if (u.para <= 0) W.ev.push({ t: 'land', x: u.x, y: u.y, o: u.o }); return; }
  if (d.cargo) return stepCargo(u, d); if (d.deck) return stepJet(u, d);
  elite(u); if (u.in && u.in.length && u.in[0].k === 'eng') weld(u);
  if (d.plane) return stepPlane(u, d);
  if (d.plates && u.pl < d.plates) u.pl = Math.min(d.plates, u.pl + DT / 6);
  if (d.wing) stepCarrier(u, d); if (d.cat === 'sea' && G.ice.length && !d.hover) u.jam = iceBound(u); if (d.hover) return stepHover(u, d);
  if (d.crush) roll(u, d); if (d.fakes) seduce(u, d); if (d.shield) recharge(u, d); if (d.burrow && stepMole(u, d)) return;
  if (u.ord && u.ord.t === 'ice') return d.ice ? stepPolar(u) : stepIce(u, d);
  if (d.mine) return stepMiner(u, d);
  if (d.haul) return stepHaul(u, d);
  if (u.ord && u.ord.t === 'bridge') return stepBridge(u, d);
  if (u.ord && u.ord.t === 'take') return stepTake(u, d);
  if (u.ord && u.ord.t === 'enter') { const b = get(u.ord.id), wait = b && b.k === 'hauler' && !b.land; if (b && b.k === 'hover' && !b.ord && fits(u.k, b) && blocked(b.x, b.y)) { const [x, y] = reachCell(u, b.x / TILE | 0, b.y / TILE | 0); setGoal(b, 'move', (x + .5) * TILE, (y + .5) * TILE); b.sail = 0; b.fetch = 1; } if (!b || b.o >= 0 && b.o !== u.o || !fits(u.k, b)) { u.ord = null; u.hx = u.x; u.hy = u.y; } else if (gap(u, b) < 30) { if (!wait) isB(b) && !b.in ? mendNow(u, b) : enterHouse(u, b); } else if (isB(b)) go(u, u.ord.x, u.ord.y, d, false); else go(u, b.x, b.y, d, false); return; }
  if (d.heal) return stepRepair(u, d);
  if (!d.dmg) { u.t = turn(u.t, u.a, .1); if (u.ord && u.ord.x !== undefined) { if (go(u, u.ord.x, u.ord.y, d, air)) u.ord = null; } else u.ord = null; return; }
  if (u.dig > 0) return stepDug(u, d);
  let t = u.tg && get(u.tg); if (t && (t.hp <= 0 || t.dn >= 1)) t = null; if (!t) { u.tg = 0; if (u.ord && u.ord.t === 'atk') u.ord = null; }
  const R = rangeOf(u), ot = u.ord && u.ord.t;
  if (ot !== 'atk' && (G.tick + u.id) % 8 === 0) {
    if (ot === 'move') { const a = acquire(u, R); u.tg = a; t = a ? get(a) : null; }
    else { const a = acquire(u, Math.max(R, d.sight * TILE)); if (a) { u.tg = a; t = get(a); } else if (t && gap(u, t) > R * 1.5) { u.tg = 0; t = null; } }
  }
  if (t) {
    const g = gap(u, t), ta = atanD(t.y - u.y, t.x - u.x), min = (d.min || 0) * TILE, w9 = d.cat === 'sea' ? wFor(u, t) : '', Rt = d.w2 ? reachOf(u, t) : R, wetOk = w9 !== 'torp' || g < 60 || seaLine(u, t);
    u.t = turn(u.t, ta, .22);
    const vis = sees(u.o, t);
    if (g <= Rt && g >= min && vis && wetOk) { if (u.cd <= 0 && Math.abs(turn(u.t, ta, .01) - u.t) < .02) fire(u, t, d); if (d.crush && ot !== 'move' && !isB(t) && g > 6) { go(u, t.x, t.y, d, air); return; } if (ot !== 'move') { if (d.cat !== 'veh' && d.cat !== 'sea' && !d.turn) u.a = turn(u.a, ta, .2); return; } }
    else if (ot === 'atk' || ot === 'amove' || (!ot && !(u.stay > G.time) && hyp(t.x - u.hx, t.y - u.hy) < 8 * TILE)) {
      if (g < min && (ot !== 'atk' || d.cat === 'sea')) { if (d.cat === 'sea' && !ot) { u.tg = 0; } else if (d.cat === 'sea') { const a = ta + 3.1416; go(u, u.x + cosD(a) * 90, u.y + sinD(a) * 90, d, false); return; } else u.tg = 0; } else { go(u, t.x, t.y, d, air); return; }
    } else if (!ot) u.tg = 0;
  } else if (d.cat === 'inf' || u.mv === 0) u.t = turn(u.t, u.a, .1);
  if (u.ord && u.ord.t !== 'atk') { if (go(u, u.ord.x, u.ord.y, d, air)) { if (ot === 'move' && G.time - u.hitAt < 20) u.stay = G.time + 10; u.ord = null; } } // من انسحب تحت النار لا يعود إليها وحده
  else if (!u.ord && !u.tg && hyp(u.hx - u.x, u.hy - u.y) > (d.cat === 'sea' ? 150 : 90)) { if (go(u, u.hx, u.hy, d, air)) { u.hx = u.x; u.hy = u.y; } }
}
// ---------- الخنادق ----------
const canDig = u => u.k === 'rifle' && !!FACTIONS[G.players[u.o].fac].dig; // الرماة فقط
function digOut(u) { if (!u.dig) return; const was = u.dig; u.dig = 0; u.hx = u.x; u.hy = u.y; W.ev.push({ t: 'undig', x: u.x, y: u.y, a: u.da, o: u.o, full: was >= 1 }); }
function digIn(u) {
  if (!canDig(u) || u.dig > 0) return;
  const free = G.trench.find(q => hyp(q.x - u.x, q.y - u.y) < 44 && !G.units.some(v => v !== u && v.dig > 0 && hyp(v.x - q.x, v.y - q.y) < 20));
  if (free && !blocked(free.x, free.y)) { u.x = free.x; u.y = free.y; u.da = free.a; u.quick = 1; } else { u.da = u.a; u.quick = 0; }
  u.ord = null; u.tg = 0; u.hx = u.x; u.hy = u.y; u.dig = .01;
}
function stepDug(u, d) {
  if (u.dig < 1) { u.dig = Math.min(1, u.dig + DT / (u.quick ? .6 : 2.5)); if (!u.quick && (G.tick + u.id) % 14 === 0) W.ev.push({ t: 'shovel', x: u.x, y: u.y, a: u.da, o: u.o }); if (u.dig >= 1) W.ev.push({ t: 'dug', x: u.x, y: u.y, a: u.da, o: u.o }); if (u.dig >= 1 && !u.quick) { G.trench.push({ x: u.x, y: u.y, a: u.da }); if (G.trench.length > 120) G.trench.shift(); } return; }
  u.hx = u.x; u.hy = u.y; const R = rangeOf(u); let t = u.tg && get(u.tg); if (t && (t.hp <= 0 || gap(u, t) > R || !sees(u.o, t))) t = null;
  if (!t) { u.tg = (G.tick + u.id) % 6 === 0 ? acquire(u, R) : 0; t = u.tg && get(u.tg); }
  if (t) { const a = atanD(t.y - u.y, t.x - u.x); u.t = turn(u.t, a, .25); if (u.cd <= 0 && Math.abs(turn(u.t, a, .01) - u.t) < .02) fire(u, t, d); }
}

// ---------- الطيران ----------
function stepPlane(u, d) {
  let f = u.pad && get(u.pad); if (f && f.o !== u.o) f = null; if (u.ammo === undefined) u.ammo = d.ammo;
  if (!f) { f = G.blds.find(b => b.o === u.o && b.k === 'airfield' && b.done >= 1 && G.units.filter(v => v !== u && v.pad === b.id).length < 4) || null; u.pad = f ? f.id : 0; }
  if (!f) { u.fuel = (u.fuel ?? NAVY.field) - DT; if (u.fuel <= 0) return kill(u, -1); } else if (u.fuel !== undefined) u.fuel = undefined; // بلا مدرج ينفد الوقود
  if (u.land && f) {
    const i = G.units.filter(v => v.pad === f.id && v.id < u.id).length; u.x = f.x - 33 + i * 22; u.y = f.y + 6; u.a = u.t = -1.571;
    u.ammo = Math.min(d.ammo, u.ammo + DT * d.ammo / 9); u.hp = Math.min(u.max, u.hp + u.max * .03 * DT); if (u.ammo < d.ammo) return;
    if (!u.ord && d.guard && (G.tick + u.id) % 10 === 0) { let t = null; near(u.x, u.y, 16 * TILE, v => { if (foe(u.o, v.o) && flies(v) && sees(u.o, v)) t = v; }); if (t) u.ord = { t: 'atk', id: t.id }; }
    if (!u.ord) return; u.loi = 0;
  }
  u.land = 0; let t = null, o = u.ord;
  if (u.ammo >= 1 && o) {
    if (o.t === 'atk') { t = get(o.id); if (!t || t.hp <= 0 || !sees(u.o, t)) { t = null; u.ord = o = null; } }
    else {
      t = u.tg && get(u.tg); if (!t && hyp(o.x - u.x, o.y - u.y) < 9 * TILE) { u.loi = (u.loi || 0) + DT; if ((G.tick + u.id) % 8 === 0) { u.tg = acquire(u, 9 * TILE); t = u.tg && get(u.tg); } if (u.loi > 6) { u.ord = o = null; t = null; } }
    }
  } else if (o && u.ammo < 1 && o.t !== 'atk') u.ord = null; // هدف محدد: تعود إليه بعد التزود
  const back = u.ammo < 1 || !u.ord && !t, hq = back && !f && homeOf(u.o), g = back ? f || hq || u : t || o, D = hyp(g.x - u.x, g.y - u.y), a = atanD(g.y - u.y, g.x - u.x);
  if (back && f && D < 26) { u.land = 1; u.tg = 0; return; }
  const off = Math.abs(atanD(sinD(a - u.a), cosD(a - u.a)));
  if (!back && D < 260 && off > 1.2 && !(u.out > G.time)) u.out = G.time + .7;
  if (back ? true : !(u.out > G.time)) u.a = turn(u.a, a, back && D < 240 ? .3 : .085);
  const s = d.speed * FACTIONS[G.players[u.o].fac].speed * DT * (back && D < 120 ? .6 : 1); u.x = clamp(u.x + cosD(u.a) * s, 4, W.size - 4); u.y = clamp(u.y + sinD(u.a) * s, 4, W.size - 4); u.t = u.a; u.mv = 1;
  if (!t || back || u.cd > 0) return;
  if (d.splash) { if (gap(u, t) < 26) { u.cd = d.cd; u.ammo--; W.ev.push({ t: 'bomb', x: u.x, y: u.y }); W.projs.push({ w: 'blast', x: u.x, y: u.y, sx: u.x, sy: u.y, tx: u.x + cosD(u.a) * 26, ty: u.y + sinD(u.a) * 26, id: 0, src: u.id, o: u.o, dmg: d.dmg * RANK.dmg[u.rank || 0], sp: 70, spl: d.splash, oi: -1, wait: 0, k: 'bomber', prog: 0 }); } }
  else if (gap(u, t) <= rangeOf(u) && off < .3) { fire(u, t, d); u.ammo--; }
}

// ---------- الإنزال المظلي ----------
function dropAt(o, x, y) {
  const p = G.players[o]; if (!p.alive || !(p.drop >= 1) || !p.dropT) return false; const hq = homeOf(o) || { x, y }; x = clamp(x, 60, W.size - 60); y = clamp(y, 60, W.size - 60);
  if (p.fac === 'su') { p.drop = 0; G.storms.push({ x, y, o, t: STORM.t }); W.ev.push({ t: 'stormgo', o, x, y }); return true; }
  const a = dist(hq, { x, y }) > 200 ? atanD(y - hq.y, x - hq.x) : 0; let r = 0; while (r < 9000) { r += 40; const X = x - cosD(a) * r, Y = y - sinD(a) * r; if (X < -140 || Y < -140 || X > W.size + 140 || Y > W.size + 140) break; }
  const u = addUnit(o, 'cargo', x - cosD(a) * r, y - sinD(a) * r); u.a = u.t = a; u.run = r; u.n = 0; u.gx = x; u.gy = y; p.drop = 0; W.ev.push({ t: 'dropgo', o, x, y }); return true;
}
function stepCargo(u, d) {
  const s = d.speed * FACTIONS[G.players[u.o].fac].speed * DT; u.x += cosD(u.a) * s; u.y += sinD(u.a) * s; u.run -= s; u.mv = 1;
  while (u.n < DROP.team.length && u.run <= (DROP.team.length / 2 - u.n - .5) * 46) { // تقفز الفرق تباعًا على خط الطيران
    const side = (u.n % 2 ? 1 : -1) * 26, [cx, cy] = nearestFree((u.x - sinD(u.a) * side) / TILE | 0, (u.y + cosD(u.a) * side) / TILE | 0), v = addUnit(u.o, DROP.team[u.n++], (cx + .5) * TILE, (cy + .5) * TILE); v.para = DROP.fall; v.a = v.t = u.a; G.players[u.o].stats.made++; if (G.players[u.o].ai) { v.atk = 1; } W.ev.push({ t: 'jump', x: v.x, y: v.y, o: u.o });
  }
  if (u.n >= DROP.team.length && (u.x < -150 || u.y < -150 || u.x > W.size + 150 || u.y > W.size + 150)) { u.hp = 0; u.dead = 1; W.byId.delete(u.id); }
}

// المهندس داخل العربة الخفيفة: يلحم أقرب مركبتين متضررتين مجانًا
function weld(u) {
  const L = []; near(u.x, u.y, 5 * TILE, v => { if (v !== u && v.o === u.o && UNITS[v.k].cat === 'veh' && v.hp < v.max && dist(u, v) < 5 * TILE) L.push(v); }); if (u.hp < u.max && !L.length) L.push(u);
  L.sort((a, b) => dist(a, u) - dist(b, u)); for (const v of L.slice(0, 2)) { v.hp = Math.min(v.max, v.hp + UNITS.eng.heal * 1.2 * DT); if ((G.tick + v.id) % 3 === 0) W.ev.push({ t: 'weld', x: v.x, y: v.y, w: 0, x0: u.x, y0: u.y }); }
}

// ---------- العلوم الخاصة ----------
// الصقيع: يتراكم فيبطئ الحركة والإطلاق، ثم يتجمد الهدف ويصير هشًا، وبعدها مناعة قصيرة
function chillUp(t, q, max = 1) {
  if (!q || t.ice > G.time || t.thaw > G.time || t.dn >= 1 || t.fake || !isB(t) && flies(t) || isB(t) && !BLDS[t.k].dmg) return;
  if (!isB(t) && UNITS[t.k].legend) q /= 3; t.chAt = G.time; t.chill = Math.min(max, Math.max(t.chill || 0, Math.min(max, (t.chill || 0) + q)));
  if (t.chill >= 1) { t.chill = 0; t.ice = G.time + SCI.ice; t.thaw = t.ice + SCI.thaw; t.tg = 0; W.ev.push({ t: 'freeze', x: t.x, y: t.y, w: t.w || 0 }); }
}
// الجليد فوق الماء: مربعات تُعبر ثم تذوب، ويكسرها القصف الثقيل فيغرق من عليها
const canFreeze = i => !W.ice[i] && !W.bAt[i] && (W.map.t[i] === T.WATER || W.brAt[i] >= 0 && !!G.bridges[W.brAt[i]].down);
function freezeCells(L, dur) { let n = 0; for (const i of L) { if (!canFreeze(i)) { const q = W.ice[i] && G.ice.find(q => q.i === i); if (q) q.t = Math.max(q.t, G.time + dur); continue; } W.ice[i] = 1; G.ice.push({ i, t: G.time + dur, a: G.time }); n++; } if (n) reblock(); return n; }
const onCell = (i, f) => { const x = (i % W.n + .5) * TILE, y = ((i / W.n | 0) + .5) * TILE; near(x, y, 24, u => { if (!flies(u) && !UNITS[u.k].leg && !(u.para > 0) && cellOf(u.x, u.y) === i) f(u); }); };
function crackIce(x, y, r, by) {
  const hit = G.ice.filter(q => hyp((q.i % W.n + .5) * TILE - x, ((q.i / W.n | 0) + .5) * TILE - y) < r + 12); if (!hit.length) return;
  for (const q of hit) { onCell(q.i, u => { W.ev.push({ t: 'sink', x: u.x, y: u.y }); kill(u, foe(by, u.o) ? by : -1); }); W.ice[q.i] = 0; W.ev.push({ t: 'crack', x: (q.i % W.n + .5) * TILE, y: ((q.i / W.n | 0) + .5) * TILE }); }
  G.ice = G.ice.filter(q => !hit.includes(q)); reblock();
}
function iceOrder(u, x, y) { // ممر من الضفة الأقرب للدبابة إلى حيث نقرت، ويكمل إلى الضفة المقابلة إن كانت قريبة
  const n = W.n, D = hyp(x - u.x, y - u.y) || 1, dx = (x - u.x) / D, dy = (y - u.y) / D, wet = (a, b) => { const i = cellOf(a, b); return W.map.t[i] === T.WATER || W.map.t[i] === T.BRIDGE && W.block[i] === 1; }; let s = D; while (s > 0 && (wet(u.x + dx * s, u.y + dy * s) || W.ice[cellOf(u.x + dx * s, u.y + dy * s)])) s -= 8;
  s = Math.max(0, s); let e = D; for (let k = 0; k < 4 * TILE; k += 8) if (!wet(u.x + dx * (D + k), u.y + dy * (D + k))) { e = D + k + 10; break; } e = Math.min(e, s + SCI.lane * TILE);
  const x0 = u.x + dx * s, y0 = u.y + dy * s, C = []; for (let i = 0; i < n * n; i++) { if (!canFreeze(i)) continue; const a = (i % n + .5) * TILE - x0, b = ((i / n | 0) + .5) * TILE - y0, q = a * dx + b * dy; if (q > -20 && q < e - s + 10 && Math.abs(a * dy - b * dx) < 1.6 * TILE) C.push([q, i]); }
  if (!C.length) { setGoal(u, 'move', x, y); return; } C.sort((a, b) => a[0] - b[0] || a[1] - b[1]); setGoal(u, 'ice', x0 - dx * 8, y0 - dy * 8); u.ord.c = C.map(q => q[1]); u.ord.n = 0;
}
function stepIce(u, d) {
  const o = u.ord, i = o.c[o.n]; if (i === undefined) { u.ord = null; u.hx = u.x; u.hy = u.y; return; }
  const x = (i % W.n + .5) * TILE, y = ((i / W.n | 0) + .5) * TILE, D = hyp(x - u.x, y - u.y); if (!o.on) { if (go(u, o.x, o.y, d, false) || D < 2.6 * TILE) o.on = 1; return; }
  u.t = turn(u.t, atanD(y - u.y, x - u.x), .2); if (D > 4.4 * TILE && o.n > 1) { const j = o.c[Math.max(0, o.n - 4)]; if (!W.block[j]) go(u, (j % W.n + .5) * TILE, ((j / W.n | 0) + .5) * TILE, d, false); } if (G.tick % 2 === 0) W.ev.push({ t: 'jet', x: u.x, y: u.y, tx: x, ty: y });
  u.work = (u.work || 0) + DT; if (u.work >= .3 && D < 6 * TILE) { u.work = 0; freezeCells(o.c.slice(o.n, o.n + 3), SCI.melt); o.n += 3; }
}
// الإعصار: مخروط ريح يؤذي قليلًا ويدفع كثيرًا
function gust(e, d, vet) {
  const R = rangeOf(e); W.ev.push({ t: 'wind', x: e.x, y: e.y, a: e.t, r: R }); near(e.x, e.y, R + 20, v => {
    if (!foe(e.o, v.o)) return; const g = hyp(v.x - e.x, v.y - e.y); if (g > R + 10) return; const a = atanD(v.y - e.y, v.x - e.x); if (Math.abs(atanD(sinD(a - e.t), cosD(a - e.t))) > .5) return;
    hurt(v, { w: 'wind', dmg: d.dmg * vet, src: e.id, o: e.o, oi: -1, k: e.k }, 1); if (v.hp <= 0 || UNITS[v.k].plane || UNITS[v.k].cargo) return; if (v.dig > 0) digOut(v);
    const q = SCI.push[armOf(v)] * (1.15 - g / R * .6) * (UNITS[v.k].legend ? .15 : 1); shift(v, cosD(a) * q, sinD(a) * q, UNITS[v.k].cat === 'air' || UNITS[v.k].leg); if (!v.ord) { v.hx = v.x; v.hy = v.y; }
  });
}
// العنكبوت: شعاع يشتد ما دام على الهدف نفسه
function beam(e, t, d, vet) {
  if (!foe(e.o, t.o)) { e.tg = 0; if (e.ord && e.ord.t === 'atk') e.ord = null; return; }
  e.heat = e.ht === t.id && G.time - e.hAt < .7 ? Math.min(4, e.heat + .2) : 1; e.ht = t.id; e.hAt = G.time;
  W.ev.push({ t: 'beam', x: e.x, y: e.y, tx: t.x, ty: t.y, id: e.id, to: t.id, h: e.heat, b: isB(t) }); hurt(t, { w: 'ray', dmg: d.dmg * vet * e.heat, src: e.id, o: e.o, oi: -1, k: e.k }, 1);
}
// ما يوقف القذيفة قبل هدفها: القبة تمتصها، والريح تحرفها، والمضادات تسقط المسيّرات
const deflects = { rocket: .7, seeker: .7, sam: .7, aam: .5, shell: .38, siege: .25, blast: .4, swarm: .8 };
function ward(p) {
  for (const u of W.domes) { if (u.hp <= 0 || !(u.sh > 0) || !foe(p.o, u.o)) continue; const R = SCI.dome * TILE; if (hyp(p.x - u.x, p.y - u.y) < R && hyp(p.sx - u.x, p.sy - u.y) > R) { u.sh -= p.dmg * (p.w === 'bullet' || p.w === 'frost' ? .6 : 1); u.shAt = G.time; W.ev.push({ t: 'absorb', x: p.x, y: p.y, id: u.id }); if (u.sh <= 0) { u.sh = 0; u.shOff = G.time + SCI.domeOff; W.ev.push({ t: 'domeout', x: u.x, y: u.y, o: u.o }); } return true; } }
  if (deflects[p.w]) for (const u of W.fans) if (!p.fan && u.hp > 0 && foe(p.o, u.o) && hyp(p.x - u.x, p.y - u.y) < 3.2 * TILE) { p.fan = u.id; if (rnd() < deflects[p.w]) { p.id = 0; p.tx = p.x + (rnd() - .5) * 260; p.ty = p.y + (rnd() - .5) * 260; p.sx = p.x; p.sy = p.y; W.ev.push({ t: 'deflect', x: p.x, y: p.y }); } }
  if (p.w === 'swarm' || p.w === 'cruise') {
    if (p.w === 'swarm' && p.id && !get(p.id)) { p.id = 0; let b = 5 * TILE; near(p.x, p.y, b, v => { const g = hyp(v.x - p.x, v.y - p.y); if (g < b && foe(p.o, v.o) && !(v.dn >= 1)) { b = g; p.id = v.id; } }); }
    p.n = (p.n || 0) + 1; if (p.n % 8 === 0) { let s = null; near(p.x, p.y, 6 * TILE, v => { if (!s && foe(p.o, v.o) && UNITS[v.k].dmg && !(v.ice > G.time) && !UNITS[v.k].plane && DMG[UNITS[v.k].w].air >= .6 && UNITS[v.k].w !== 'swarm') s = v; }); if (!s) s = G.blds.find(b => (b.k === 'sam' || b.k === 'tower') && b.done >= 1 && foe(p.o, b.o) && !G.players[b.o].low && !(b.ice > G.time) && hyp(b.x - p.x, b.y - p.y) < 7 * TILE); if (s && rnd() < (s.k === 'tower' ? .12 : .3) * (p.w === 'cruise' ? .55 : 1)) { W.ev.push({ t: 'zap', x: p.x, y: p.y, sx: s.x, sy: s.y }); return true; } }
  } return false;
}
// السراب: دبابات وهمية تطلق بلا ضرر وتختفي بعد مدة
function castFakes(u) {
  u.ct = G.time + SCI.fakeCd; W.ev.push({ t: 'cast', x: u.x, y: u.y, o: u.o }); const go1 = u.ord && u.ord.x !== undefined ? u.ord : null;
  for (let i = 0; i < UNITS[u.k].fakes; i++) { const a = u.a + (i - (UNITS[u.k].fakes - 1) / 2) * .8, [x, y] = nearestFree((u.x + cosD(a) * 58) / TILE | 0, (u.y + sinD(a) * 58) / TILE | 0), v = addUnit(u.o, 'tank', (x + .5) * TILE, (y + .5) * TILE); Object.assign(v, { fake: 1, hp: 130, max: 130, die: G.time + SCI.fake + i * .3, a: u.a, t: u.a }); setGoal(v, 'amove', (go1 ? go1.x : u.x + cosD(u.a) * 130) + cosD(a) * 40, (go1 ? go1.y : u.y + sinD(u.a) * 130) + sinD(a) * 40); }
}
function seduce(u) { if (u.ct > G.time || (G.tick + u.id) % 10) return; let f = false; near(u.x, u.y, 9 * TILE, v => { if (foe(u.o, v.o) && UNITS[v.k].dmg && !v.fake && sees(u.o, v)) f = true; }); if (f) castFakes(u); }
function recharge(u, d) { if (u.shOff > G.time) return; if (u.shOff) { u.shOff = 0; u.sh = d.shield * .35; W.ev.push({ t: 'domeup', x: u.x, y: u.y }); } if (u.sh < d.shield && !(G.time - u.shAt < 4)) u.sh = Math.min(d.shield, u.sh + 45 * DT); }
// عجلة القيصر: تسحق ما تمر فوقه
function roll(u, d) { near(u.x, u.y, 40, v => { if (foe(u.o, v.o) && !flies(v) && !(v.para > 0) && !UNITS[v.k].legend && hyp(v.x - u.x, v.y - u.y) < 36) { hurt(v, { w: 'crush', dmg: d.crush * DT, src: u.id, o: u.o, oi: -1, k: u.k }, 1); if ((G.tick + u.id) % 6 === 0) W.ev.push({ t: 'crunch', x: v.x, y: v.y }); } }); }
// الخُلد: يغوص للمسافات البعيدة، ويمر تحت كل شيء، ثم ينفجر خارجًا. dn عمقه من 0 إلى 1
function boomAt(x, y, r, dmg, o, src) { near(x, y, r, v => { const g = hyp(v.x - x, v.y - y); if (g < r && foe(o, v.o) && !flies(v)) hurt(v, { w: 'blast', dmg, src, o, oi: -1, k: 'mole' }, 1 - g / r * .5); }); for (const b of G.blds.slice()) if (b.hp > 0 && foe(o, b.o) && gap({ x, y }, b) < r * .7) hurt(b, { w: 'blast', dmg, src, o, oi: -1, k: 'mole' }, 1); }
function stepMole(u, d) {
  const o = u.ord, t = o && o.t === 'atk' && get(o.id), gx = t ? t.x : o && o.x, gy = t ? t.y : o && o.y, far = gx !== undefined && gx !== null && (!o || o.t !== 'enter') && hyp(gx - u.x, gy - u.y) > 5 * TILE;
  if (!u.dn && far) { u.dn = .01; u.up = 0; u.tg = 0; W.ev.push({ t: 'burrow', x: u.x, y: u.y }); }
  if (!u.dn) return false; u.tg = 0; if (!o && !u.up) u.up = 1;
  if (!u.up && u.dn < 1) { u.dn = Math.min(1, u.dn + DT / 1.1); return true; }
  if (u.up) { if (u.up === 1) { if (blocked(u.x, u.y)) { const [x, y] = nearestFree(u.x / TILE | 0, u.y / TILE | 0); if (!go(u, (x + .5) * TILE, (y + .5) * TILE, { ...d, speed: d.speed * 1.4 }, true) && blocked(u.x, u.y)) return true; u.x = (x + .5) * TILE; u.y = (y + .5) * TILE; } u.up = 2; u.dn = .99; W.ev.push({ t: 'erupt', x: u.x, y: u.y }); boomAt(u.x, u.y, 1.9 * TILE, 85, u.o, u.id); }
    u.dn = Math.max(0, u.dn - DT / .7); if (!u.dn) { u.up = 0; if (u.ord && u.ord.t !== 'atk') u.ord = null; u.hx = u.x; u.hy = u.y; if (u.in.length) { const n = G.units.length; leaveHouse(u); if (G.players[u.o].ai) for (const v of G.units.slice(n)) v.atk = 1; W.ev.push({ t: 'unload', o: u.o, x: u.x, y: u.y }); } } return true; }
  const near1 = t ? Math.max(38, gap(u, t) < 34 ? 1e9 : 0) : 16; if (hyp(gx - u.x, gy - u.y) < near1 || go(u, gx, gy, { ...d, speed: d.speed * 1.4 }, true)) u.up = 1; return true;
}
// الصناديق: تهبط في منتصف الطريق بين الخصوم، ولمن يصل أولًا مفاجأة
function dropCrate() {
  const H = G.players.filter(p => p.alive).map(p => baseOf(p.i)).filter(Boolean); if (H.length < 2) return; let best = null, bs = 1e9;
  for (let i = 0; i < 24; i++) { const x = (rnd() * .8 + .1) * W.n | 0, y = (rnd() * .8 + .1) * W.n | 0, k = y * W.n + x; if (W.block[k] || W.ice[k] || W.ore.has(k)) continue; const X = (x + .5) * TILE, Y = (y + .5) * TILE, D = H.map(h => hyp(h.x - X, h.y - Y)), s = Math.max(...D) - Math.min(...D) + rnd() * 160; if (Math.min(...D) > 14 * TILE && s < bs && !G.crates.some(c => hyp(c.x - X, c.y - Y) < 400) && field(x, y)[(H[0].ty + H[0].h) * W.n + H[0].tx + 1] < 1e8) { bs = s; best = [X, Y]; } }
  if (best) { G.crates.push({ id: G.nid++, x: best[0], y: best[1], t: G.time }); W.ev.push({ t: 'cratein', x: best[0], y: best[1] }); }
}
function openCrate(c, u) {
  const p = G.players[u.o], q = rnd(); let k = 'money', n = 300 + Math.min(500, G.time / 60 * 25 | 0);
  if (q < .4) p.money += n; else if (q < .6) { k = 'heal'; for (const v of G.units) if (v.o === u.o && !v.fake && hyp(v.x - c.x, v.y - c.y) < 14 * TILE) v.hp = v.max; }
  else if (q < .8) { k = 'star'; const L = []; near(c.x, c.y, 5 * TILE, v => { if (v.o === u.o && !v.fake && UNITS[v.k].dmg && (v.rank || 0) < 3) L.push(v); }); for (const v of L.slice(0, 6)) { const m = Math.round(v.max * RANK.hp[v.rank + 1] / RANK.hp[v.rank]); v.hp = Math.min(m, v.hp + m - v.max); v.max = m; v.rank++; W.ev.push({ t: 'rank', o: v.o, x: v.x, y: v.y, k: v.k, r: v.rank }); } if (!L.length) { k = 'money'; p.money += n; } }
  else { k = 'unit'; const L = Object.keys(UNITS).filter(i => UNITS[i].tab === 'tnk' && !UNITS[i].legend && (!UNITS[i].fac || UNITS[i].fac === p.fac)); n = L[rnd() * L.length | 0]; const [x, y] = nearestFree(c.x / TILE | 0, c.y / TILE | 0); addUnit(u.o, n, (x + .5) * TILE + 20, (y + .5) * TILE); }
  W.ev.push({ t: 'crate', o: u.o, x: c.x, y: c.y, k, n });
}
function sciStep() {
  W.domes = G.units.filter(u => u.sh > 0 && !(u.ice > G.time)); W.fans = G.units.filter(u => u.k === 'wind' && !(u.ice > G.time));
  if (G.ice.length && G.tick % 10 === 0) { let ch = false; G.ice = G.ice.filter(q => { if (q.t > G.time) return true; let on = false; onCell(q.i, () => { on = true; }); if (on && G.time - q.t < 15) return true; if (on) onCell(q.i, u => { W.ev.push({ t: 'sink', x: u.x, y: u.y }); kill(u, -1); }); W.ice[q.i] = 0; ch = true; return false; }); if (ch) reblock(); }
  for (const s of G.storms) { s.t -= DT; if (G.tick % 5) continue; const R = STORM.r * TILE; near(s.x, s.y, R, u => { if (foe(s.o, u.o) && hyp(u.x - s.x, u.y - s.y) < R) chillUp(u, .09, .85); }); for (const b of G.blds) if (foe(s.o, b.o) && hyp(b.x - s.x, b.y - s.y) < R) chillUp(b, .09, .85);
    if (G.tick % 20 === 0) { const L = [], r = STORM.r | 0, cx = s.x / TILE | 0, cy = s.y / TILE | 0; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const X = cx + x, Y = cy + y; if (x * x + y * y <= r * r && X >= 0 && Y >= 0 && X < W.n && Y < W.n && canFreeze(Y * W.n + X) && rnd() < .22) L.push(Y * W.n + X); } if (L.length) freezeCells(L, 50); } }
  G.storms = G.storms.filter(s => s.t > 0);
  if ((G.crT -= DT) <= 0) { G.crT = CRATE.every * (.85 + rnd() * .3); if (G.crates.length < CRATE.max) dropCrate(); }
  if (G.crates.length && G.tick % 4 === 0) G.crates = G.crates.filter(c => { let u = null; near(c.x, c.y, 34, v => { if (!u && !flies(v) && !v.fake && v.k !== 'miner' && !(v.para > 0) && hyp(v.x - c.x, v.y - c.y) < 32) u = v; }); if (u) openCrate(c, u); return !u; });
}

// ---------- البحرية ----------
const isSea = u => !isB(u) && UNITS[u.k].cat === 'sea' && !UNITS[u.k].hover, under = u => !isB(u) && !!UNITS[u.k].dive && !(u.up > G.time);
// غواصة معادية لم يكشفها سونار ولم تطلق للتو
const veiled = (o, u) => !isB(u) && !!UNITS[u.k].dive && foe(o, u.o) && !(u.expo > G.time) && !(u.spy >> o & 1);
function sonar() { // مرة كل ربع ثانية: من يرى كل غواصة
  const S = G.units.filter(u => UNITS[u.k].dive && u.hp > 0); if (!S.length) return; for (const s of S) s.spy = 0;
  const hear = e => { const q = def(e).sonar; if (!q || isB(e) && (e.done < 1 || G.players[e.o].low)) return; for (const s of S) if (foe(e.o, s.o) && dist(e, s) < q * TILE) for (const p of G.players) if (p.team === G.players[e.o].team) { if (!s.spy) s.pinged = G.time; s.spy |= 1 << p.i; } };
  for (const u of G.units) if (u.hp > 0 && UNITS[u.k].sonar) hear(u); for (const b of G.blds) if (b.o >= 0 && BLDS[b.k].sonar) hear(b);
  for (const s of S) { if (s.spy && !s.was) W.ev.push({ t: 'sonar', x: s.x, y: s.y, o: s.o, spy: s.spy }); s.was = s.spy; }
}
// سفينة علقت في الجليد: لا تتحرك حتى تكسره، وتبقى تطلق
function iceBound(u) { const c = cellOf(u.x, u.y); if (!W.ice[c]) { u.tr = 0; return false; } u.tr = (u.tr || 0) + DT; if (UNITS[u.k].ice || u.tr > NAVY.crack) { u.tr = 0; crackIce(u.x, u.y, 40, u.o); return false; } return true; }
const wet1 = (x, y) => { const t = W.map.t[cellOf(x, y)]; return t === T.WATER || t === T.BRIDGE; };
const seaLine = (a, b) => { const L = dist(a, b), n = Math.ceil(L / 26); for (let i = 1; i < n; i++) if (!wet1(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false; return true; }; // الطوربيد لا يعبر اليابسة
// الصاعقة: خط واحد يخترق كل ما عليه
function railgun(e, d, vet, t) {
  const R = rangeOf(e) + 40, C = cosD(e.t), S = sinD(e.t), off = v => { const a = v.x - e.x, b = v.y - e.y, q = a * C + b * S; return q > 0 && q < R ? Math.abs(a * S - b * C) : 1e9; }, p = { w: 'rail', dmg: d.dmg * vet, src: e.id, o: e.o, oi: -1, k: e.k };
  W.ev.push({ t: 'rail', x: e.x, y: e.y, tx: e.x + C * R, ty: e.y + S * R, a: e.t }); const L = []; for (const v of G.units) if (v.hp > 0 && foe(e.o, v.o) && !(v.dn >= 1) && !(UNITS[v.k].deck && v.land) && off(v) < UNITS[v.k].r + 8) L.push(v); for (const v of L) hurt(v, p, 1);
  for (const b of G.blds.slice()) if (b.hp > 0 && foe(e.o, b.o) && (b === t || off(b) < Math.max(b.w, b.h) * 13)) hurt(b, p, 1);
}
// الحاملة: تطلق طائرة كل نصف ثانية على الهدف، وتبني بديلًا لكل طائرة سقطت
const wingOf = u => G.units.filter(v => v.home === u.id && v.hp > 0);
function addJet(u) { const j = addUnit(u.o, 'jet', u.x, u.y); Object.assign(j, { home: u.id, land: 1, ammo: UNITS.jet.ammo, a: u.a, t: u.a }); return j; }
function stepCarrier(u, d) {
  if ((G.tick + u.id) % 10 === 0) u.nj = wingOf(u).length; if (u.nj === undefined) { for (let i = 0; i < d.wing; i++) addJet(u); u.nj = d.wing; }
  if (u.nj < d.wing && !(u.ice > G.time)) { u.rb = (u.rb || 0) + DT; if (u.rb >= NAVY.build) { u.rb = 0; addJet(u); u.nj++; W.ev.push({ t: 'newjet', o: u.o, x: u.x, y: u.y }); } } else u.rb = 0;
}
function scramble(u, t) { const j = G.units.find(v => v.home === u.id && v.land && v.hp > 0 && v.ammo >= UNITS.jet.ammo && !(v.age < 0)); u.cd = .45; if (!j) return; Object.assign(j, { land: 0, tgt: t.id, x: u.x + cosD(u.a) * 30, y: u.y + sinD(u.a) * 30, a: u.a, t: u.a }); W.ev.push({ t: 'scramble', x: u.x, y: u.y, o: u.o }); }
function stepJet(u, d) {
  let h = get(u.home); if (h && (h.o !== u.o || h.k !== 'carrier')) h = null;
  if (!h) { if (u.land) return kill(u, -1, true); h = G.units.find(v => v.o === u.o && v.k === 'carrier' && v.hp > 0 && dist(u, v) < 40 * TILE && wingOf(v).length < UNITS.carrier.wing + 2); if (h) { u.home = h.id; u.fuel = undefined; } else { u.fuel = (u.fuel ?? NAVY.fuel) - DT; if (u.fuel <= 0) return kill(u, -1); } }
  if (u.land && h) { const i = G.units.filter(v => v.home === h.id && v.land && v.id < u.id).length, [a, b] = [[17, 12], [-19, 12], [-55, 12], [-52, -13], [-16, -13], [51, 7]][i % 6], C = cosD(h.a), S = sinD(h.a); u.x = h.x + C * a - S * b; u.y = h.y + S * a + C * b; u.px = u.x; u.py = u.y; u.a = u.t = h.a; u.ammo = Math.min(d.ammo, u.ammo + DT * d.ammo / 5); u.hp = Math.min(u.max, u.hp + u.max * .08 * DT); return; }
  let t = u.tgt && get(u.tgt); if (t && (t.hp <= 0 || !sees(u.o, t) || !canHit(u, t))) t = null; if (!t && u.ammo >= 1) { u.tgt = (h && h.tg && get(h.tg) && canHit(u, get(h.tg)) ? h.tg : 0) || ((G.tick + u.id) % 6 === 0 ? acquire(u, 8 * TILE) : 0); t = u.tgt && get(u.tgt); }
  const back = u.ammo < 1 || !t || h && dist(u, h) > 24 * TILE, g = back ? h || u : t, D = dist(u, g), a = D > 1 ? atanD(g.y - u.y, g.x - u.x) : u.a + .4;
  if (back && h && D < 30) { u.land = 1; u.tgt = 0; u.out = 0; W.ev.push({ t: 'touch', x: u.x, y: u.y }); return; }
  const off = Math.abs(atanD(sinD(a - u.a), cosD(a - u.a))); if (!back && D < 120 && off > 1 && !(u.out > G.time)) u.out = G.time + .8; if (back || !(u.out > G.time)) u.a = turn(u.a, a, back && D < 200 ? .3 : .1);
  const s = d.speed * FACTIONS[G.players[u.o].fac].speed * DT * (back && D < 90 ? .6 : 1); u.x = clamp(u.x + cosD(u.a) * s, 4, W.size - 4); u.y = clamp(u.y + sinD(u.a) * s, 4, W.size - 4); u.t = u.a; u.mv = 1;
  if (!back && u.cd <= 0 && off < .3 && gap(u, t) <= rangeOf(u)) { fire(u, t, d); u.ammo--; }
}
// الحوّامة: تنزل حمولتها وحدها حين تصل شاطئًا بعد عبور الماء
function stepHover(u, d) {
  const dry = !blocked(u.x, u.y); if (!dry && wet1(u.x, u.y)) u.sail = 1; if (u.ord && u.ord.x === undefined) u.ord = null;
  if (u.dropNow) { if (!u.in.length) u.dropNow = 0; else if (dry) { u.dropNow = 0; u.sail = 0; const n = G.units.length, ai = G.players[u.o].ai && u.raid; leaveHouse(u); if (ai) for (const v of G.units.slice(n)) { v.atk = 1; v.far = 1; } W.ev.push({ t: 'unload', o: u.o, x: u.x, y: u.y }); } else if (!u.ord) { const [x, y] = nearestFree(u.x / TILE | 0, u.y / TILE | 0); setGoal(u, 'move', (x + .5) * TILE, (y + .5) * TILE); } }
  if (u.ord) { if (go(u, u.ord.x, u.ord.y, d, false)) { u.ord = null; u.hx = u.x; u.hy = u.y; if (dry && u.sail && u.in.length) u.dropNow = 1; } } else u.t = u.a;
}
// كاسحة القطب: تمد الجليد من مكانها إلى حيث نقرت
function polarOrder(u, x, y) {
  const n = W.n, D = hyp(x - u.x, y - u.y) || 1, dx = (x - u.x) / D, dy = (y - u.y) / D, e = Math.min(D + 40, SCI.lane * TILE), C = []; for (let i = 0; i < n * n; i++) { if (!canFreeze(i)) continue; const a = (i % n + .5) * TILE - u.x, b = ((i / n | 0) + .5) * TILE - u.y, q = a * dx + b * dy; if (q > 1.9 * TILE && q < e && Math.abs(a * dy - b * dx) < 1.6 * TILE) C.push([q, i]); }
  C.sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (!C.length) { setGoal(u, 'move', x, y); return; } u.ord = { t: 'ice', c: C.map(q => q[1]), n: 0 }; u.tg = 0; u.work = 0; u.hx = u.x; u.hy = u.y;
}
function stepPolar(u) { const o = u.ord, i = o.c[o.n]; if (i === undefined) { u.ord = null; return; } const x = (i % W.n + .5) * TILE, y = ((i / W.n | 0) + .5) * TILE; u.t = turn(u.t, atanD(y - u.y, x - u.x), .2); if (G.tick % 2 === 0) W.ev.push({ t: 'jet', x: u.x, y: u.y, tx: x, ty: y }); u.work = (u.work || 0) + DT; if (u.work >= .26) { u.work = 0; freezeCells(o.c.slice(o.n, o.n + 3), SCI.melt); o.n += 3; } }
// الميناء: كله على الماء، ملاصق ليابسة، وأمامه بحر مفتوح
function portSpot(o, tx, ty) {
  const d = BLDS.port, n = W.n; let shore = false, open = false; if (!W.naval || tx < 0 || ty < 0 || tx + d.w > n || ty + d.h > n) return false;
  for (let y = -2; y < d.h + 2; y++) for (let x = -2; x < d.w + 2; x++) { const X = tx + x, Y = ty + y; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const i = Y * n + X, inn = x >= 0 && y >= 0 && x < d.w && y < d.h; if (inn) { if (W.map.t[i] !== T.WATER || W.ice[i] || W.bAt[i] || hum(o) && !W.fog[o].seen[i]) return false; } else { if (!W.sea[i]) open = true; if (!W.block[i] && (x >= -1 && x <= d.w && y >= 0 && y < d.h || y >= -1 && y <= d.h && x >= 0 && x < d.w)) shore = true; } }
  if (!shore || !open) return false; const cx = tx + d.w / 2, cy = ty + d.h / 2; return G.blds.some(b => b.o === o && b.k !== 'house' && b.k !== 'oil' && b.done >= 1 && Math.max(Math.abs(b.x / TILE - cx) - b.w / 2 - d.w / 2, Math.abs(b.y / TILE - cy) - b.h / 2 - d.h / 2) <= NAVY.reach);
}
// أقرب موضع صالح للميناء من نقطة، لتلتصق به المعاينة
function portNear(o, x, y, r = 9) { let best = null, bd = 1e9; const cx = Math.round(x / TILE - 1.5), cy = Math.round(y / TILE - 1.5); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const q = a * a + b * b; if (q < bd && portSpot(o, cx + a, cy + b)) { bd = q; best = [cx + a, cy + b]; } } return best; }
// ---------- نهاية المباراة الطويلة ----------
const isLong = () => G.opt.mode === 'long';
const soldier = u => u.hp > 0 && !u.fake && !UNITS[u.k].deck && !UNITS[u.k].cargo && (!!UNITS[u.k].dmg || UNITS[u.k].cat === 'inf' || !!UNITS[u.k].deploy || !!(u.in && u.in.length));
function lastStand() { // الهزيمة حين لا يبقى مبنى ولا مقاتل. ومن فقد كل مبانيه تنكشف بقاياه لخصومه
  for (const p of G.players) { if (!p.alive) continue; const b = G.blds.some(b => b.o === p.i && b.k !== 'oil' && b.k !== 'house'), n = G.units.filter(u => u.o === p.i && soldier(u)).length + G.blds.filter(b => b.o === p.i && b.k === 'house').reduce((s, b) => s + b.in.length, 0); if (!b && !n) eliminate(p.i); else { if (!b && !p.last) W.ev.push({ t: 'last', o: p.i, n }); p.last = b ? 0 : 1; } }
}
const homeOf = o => baseOf(o) || G.blds.find(b => b.o === o && b.k !== 'house' && b.k !== 'oil' && b.done >= 1) || null;

// ---------- البيوت ----------
function enterHouse(u, b) {
  if (isB(b) && u.k === 'eng' && b.hp < b.max) return mendNow(u, b);
  b.o = u.o; b.in.push({ k: u.k, hp: u.hp, max: u.max, xp: u.xp, rank: u.rank, kills: u.kills, cd: .5, tg: 0, in: u.in });

  b.seen |= bit(u.o); W.byId.delete(u.id); u.hp = 0; u.dead = 1; W.ev.push({ t: 'enter', x: b.x, y: b.y, o: b.o, id: b.id, u: u.id });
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
    if (t && s.cd <= 0) { e.t = atanD(t.y - b.y, t.x - b.x); fire(e, t, d, { i, L: b.w * 15 }); s.cd = e.cd; }
  });
}

// ---------- التعدين ----------
const dock = s => nearestFree(s.x / TILE | 0, s.ty + s.h);
const smelterNear = u => G.blds.reduce((m, b) => b.o === u.o && b.k === 'smelter' && b.done >= 1 && (!m || dist(b, u) < dist(m, u)) ? b : m, null);
function pickOre(u) {
  const s = smelterNear(u); if (!s) return -1;
  const f = field(...dock(s)), used = new Set(); for (const v of G.units) if (v !== u && v.gi >= 0) used.add(v.gi);
  let all = G.gold.map((c, i) => ({ c, i })).filter(({ c, i }) => c.a > 12 && !used.has(i) && f[c.y * W.n + c.x] < 1e8 && (!hum(u.o) || W.fog[u.o].seen[c.y * W.n + c.x]));
  if (u.vx) { const v = all.filter(({ c }) => hyp(c.x - u.vx, c.y - u.vy) < 5); if (v.length) all = v; }
  let b = -1, bs = 1e9; for (const { c, i } of all) { const q = (f[c.y * W.n + c.x] + hyp(c.x - u.x / TILE, c.y - u.y / TILE) * .3) / powD(ORE[c.k].v, .7); if (q < bs) { bs = q; b = i; } }
  return b;
}
function stepMiner(u, d) {
  u.t = turn(u.t, u.a, .1); u.dg = 0; u.load = u.load || 0; u.val = u.val || 0; if (u.gi === undefined) u.gi = -1;
  if (u.ord) {
    if (u.ord.x === undefined) { u.ord = null; return; }
    if (!go(u, u.ord.x, u.ord.y, d, false)) return;
    u.ord = null; const c = G.gold.reduce((m, c) => { const q = hyp((c.x + .5) * TILE - u.x, (c.y + .5) * TILE - u.y); return q < m.q ? { q, c } : m; }, { q: 3.5 * TILE }).c, s = smelterNear(u);
    u.hold = 0; u.gi = -1; if (c) { u.vx = c.x; u.vy = c.y; } else if (s && gap(u, s) < 2.5 * TILE) u.back = u.load > 0 ? 1 : 0; else u.hold = 1; return;
  }
  if (u.hold) return;
  if (u.load >= d.cap - .01) u.back = 1;
  if (u.back) {
    const s = smelterNear(u); if (!s) return;
    if (gap(u, s) > 30) { const [x, y] = dock(s); go(u, (x + .5) * TILE, (y + .5) * TILE, d, false); return; }
    const p = G.players[u.o], q = Math.min(u.load, 110 * DT), m = u.load ? u.val * q / u.load * eco(G.players[u.o]) : 0, m0 = u.load ? u.val * q / u.load : 0; p.money += m; p.gavg += m / 29; p.stats.mined += m; u.paid = (u.paid || 0) + m; u.load -= q; u.val -= m0;
    if (u.load <= .01) { W.ev.push({ t: 'ore', o: u.o, x: u.x, y: u.y, n: Math.round(u.paid) }); u.load = u.val = u.paid = u.back = 0; u.gi = -1; } return;
  }
  let c = G.gold[u.gi]; if (!c || c.a <= 1) { if ((G.tick + u.id) % 10) return; u.gi = pickOre(u); c = G.gold[u.gi]; if (!c) { if (u.load > 5) u.back = 1; return; } }
  const x = (c.x + .5) * TILE, y = (c.y + .5) * TILE;
  if (hyp(x - u.x, y - u.y) > 20) { go(u, x, y, d, false); return; }
  const q = Math.min(d.mine * DT, c.a, d.cap - u.load); c.a -= q; u.load += q; u.val += q * ORE[c.k].v; u.dg = 1;
}

// عربة الصيانة: أمرك أولًا. تسير حيث أرسلتها وتُصلح ما تمر به، ثم تبحث عن المتضرر حول مكانها
function stepRepair(u, d) {
  const go1 = u.ord && u.ord.x !== undefined, R = d.range * TILE, ok = t => t && t.hp > 0 && t.hp < t.max && t.o === u.o && t.id !== u.id && (isB(t) ? t.done >= 1 : UNITS[t.k].cat !== 'inf');
  let t = u.tg && get(u.tg); if (!ok(t) || go1 && gap(u, t) > R) { t = null; u.tg = 0; }
  if (!t && (G.tick + u.id) % 10 === 0) { let bd = go1 ? R : 9 * TILE; for (const e of [...G.units, ...G.blds]) if (ok(e)) { const g = gap(u, e); if (g < bd && (go1 || hyp(e.x - u.hx, e.y - u.hy) < 11 * TILE)) { bd = g; t = e; } } if (t) u.tg = t.id; }
  if (t) { if (gap(u, t) <= R) { t.hp = Math.min(t.max, t.hp + d.heal * DT); u.t = turn(u.t, atanD(t.y - u.y, t.x - u.x), .3); if (G.tick % 3 === 0) W.ev.push({ t: 'weld', x: t.x, y: t.y, w: t.w || 0, x0: u.x, y0: u.y }); if (!go1) return; } else if (!go1) { go(u, t.x, t.y, d, false); return; } }
  else u.t = turn(u.t, u.a, .1);
  if (go1) { if (go(u, u.ord.x, u.ord.y, d, false)) u.ord = null; } else u.ord = null;
}
function go(u, gx, gy, d, air) {
  const D = hyp(gx - u.x, gy - u.y); if (D < 7) return true;
  if (u.wt <= 0 || hyp(u.wx - u.x, u.wy - u.y) < 12) { [u.wx, u.wy] = air ? [gx, gy] : waypoint(u, gx, gy); u.wt = 6 + u.id % 4; } u.wt--;
  const a = atanD(u.wy - u.y, u.wx - u.x), tr = W.map.t[cellOf(u.x, u.y)];
  u.a = turn(u.a, a, d.turn || (d.cat === 'veh' ? .17 : .4));
  let off = Math.abs(atanD(sinD(a - u.a), cosD(a - u.a)));
  const sp = d.speed * FACTIONS[G.players[u.o].fac][d.tab ? 'tnkSpeed' : 'speed'] * (!air && d.cat !== 'sea' && (tr === T.ROAD || tr === T.BRIDGE) ? 1.2 : 1) * DT * (d.cat === 'veh' || d.cat === 'sea' ? Math.max(.12, 1 - off * .8) : 1) * (1 - (u.chill || 0) * .65), s = Math.min(sp, D);
  const ox = u.x, oy = u.y; shift(u, cosD(a) * s, sinD(a) * s, air); u.mv = 1; u.lm = G.time;
  if (hyp(u.x - ox, u.y - oy) < sp * .3 || (D < 90 && u.near)) { u.stuck++; if (u.stuck % 25 === 24) { const j = (u.id * 7 + G.tick) % 6.28; shift(u, cosD(j) * 6, sinD(j) * 6, air); u.wt = 0; } if (u.stuck > 30 && D < 110 || u.stuck > 260) { u.stuck = 0; return true; } }
  return false;
}
function shift(u, dx, dy, air) {
  const B = UNITS[u.k].cat === 'sea' ? gridOf(u.k) : W.block; if (u.jam && !air) { dx *= .06; dy *= .06; }
  if (air) { u.x = clamp(u.x + dx, 10, W.size - 10); u.y = clamp(u.y + dy, 10, W.size - 10); return; }
  if (blocked(u.x, u.y, B) && !u.jam) { const [a, b] = nearestFree(u.x / TILE | 0, u.y / TILE | 0, B); const tx = (a + .5) * TILE, ty = (b + .5) * TILE, L = hyp(tx - u.x, ty - u.y) || 1; u.x += (tx - u.x) / L * Math.min(L, 4); u.y += (ty - u.y) / L * Math.min(L, 4); return; }
  if (!blocked(u.x + dx, u.y + dy, B) || u.jam) { u.x += dx; u.y += dy; } else if (!blocked(u.x + dx, u.y, B)) u.x += dx; else if (!blocked(u.x, u.y + dy, B)) u.y += dy;
}
function separate() {
  for (const u of G.units) {
    if (u.dig > 0 || u.para > 0 || u.dn > .5 || UNITS[u.k].plane || UNITS[u.k].cargo || UNITS[u.k].deck) continue;
    const r = UNITS[u.k].r, air = UNITS[u.k].cat === 'air', big = UNITS[u.k].legend, free = air || UNITS[u.k].leg; let fx = 0, fy = 0; u.near = 0;
    near(u.x, u.y, r + 44, v => { if (v === u || (UNITS[v.k].cat === 'air') !== air || (UNITS[u.k].crush || UNITS[v.k].crush) && foe(u.o, v.o)) return; const m = r + UNITS[v.k].r + 1, dx = u.x - v.x, dy = u.y - v.y, d = hyp(dx, dy); if (d < m) { if (!v.mv) u.near = 1; const p = (m - d) * (u.mv && !v.mv ? .12 : v.mv && !u.mv ? .35 : .25) * (big && !UNITS[v.k].legend ? .12 : 1); if (d < .1) { fx += (u.id % 3) - 1; fy += (u.id % 2) - .5; } else { fx += dx / d * p; fy += dy / d * p; } } });
    const L = hyp(fx, fy); if (L > 3) { fx *= 3 / L; fy *= 3 / L; } if (L > .05) shift(u, fx, fy, free); else if (!free && blocked(u.x, u.y, gridOf(u.k))) shift(u, 0, 0, false);
  }
}
// إصلاح المباني: الإصلاح الكامل يكلف 40% من ثمن المبنى، ويُخصم أولًا بأول. يتوقف مؤقتًا إن نفدت الموارد.
const fixCost = b => Math.ceil((1 - b.hp / b.max) * .4 * (BLDS[b.k].cost || (b.k === 'hq' ? 2000 : 400)));
const damaged = b => b.o === ME && b.done >= 1 && b.hp < b.max * .985;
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
  if (b.done < 1) { const q = DT / timeOf(p, b.k) * (b.k !== 'power' && b.k !== 'fob' ? pace(p) : 1); b.done = Math.min(1, b.done + q); b.hp = Math.min(b.max, b.hp + b.max * .85 * q); if (b.done >= 1) { W.ev.push({ t: 'built', o: b.o, k: b.k, x: b.x, y: b.y }); if (b.k === 'smelter') { const [x, y] = dock(b); addUnit(b.o, 'miner', (x + .5) * TILE, (y + .5) * TILE); } economy(); } return; }
  mend(b);
  if (!d.dmg) return;
  if (b.chill && G.time - b.chAt > 1) b.chill = Math.max(0, b.chill - DT * .16); if (b.ice > G.time) { b.tg = 0; return; }
  elite(b); if (p.low) { b.tg = 0; return; } // بلا طاقة كافية لا يعمل أي دفاع ثابت
  b.cd -= DT * (1 - (b.chill || 0) * .5); let t = b.tg && get(b.tg); const R = rangeOf(b);
  if (!t || t.hp <= 0 || t.dn >= 1 || gap(b, t) > R) { b.tg = (G.tick + b.id) % 6 === 0 ? acquire(b, R) : 0; t = b.tg && get(b.tg); }
  if (t) { const a = atanD(t.y - b.y, t.x - b.x); b.t = turn(b.t, a, .25); if (b.cd <= 0 && Math.abs(turn(b.t, a, .01) - b.t) < .02) fire(b, t, d); }
}

// ---------- القتال ----------
function fire(e, t, d, occ) { // occ: جندي يطلق من داخل بيت
  const rk = e.rank || 0, inf = d.cat === 'inf'; e.cd = d.cd / RANK.cd[rk] * (.92 + rnd() * .16);
  if (d.wing) return scramble(e, t); const w = wFor(e, t), two = d.w2 && w === d.w2, D0 = two ? d.dmg2 : d.dmg; if (two) e.cd = 1.9 * (.92 + rnd() * .16); const L = occ ? occ.L : isB(e) ? 16 : d.r + 6, vet = RANK.dmg[rk] * (inf ? FACTIONS[G.players[e.o].fac].infDmg : 1) * (e.dig >= 1 ? 1.3 : 1) * (d.aim && G.time - (e.lm || 0) > 1.5 ? 1.5 : 1);
  if (w === 'ray') return beam(e, t, d, vet); if (w === 'wind') return gust(e, d, vet); if (w === 'rail') return railgun(e, d, vet, t); if (d.dive) { e.expo = G.time + (d.w === 'cruise' ? NAVY.up : NAVY.show); if (d.w === 'cruise') { e.up = e.expo; W.ev.push({ t: 'surface', x: e.x, y: e.y }); } }
  const salvo = d.salvo || e.k === 'arty' && G.players[e.o].fac === 'su' && 4 || 1, x = e.x + cosD(e.t) * L, y = e.y + sinD(e.t) * L;
  W.ev.push({ t: 'shot', w, x, y, a: e.t, k: e.k, su: G.players[e.o].fac === 'su' });
  for (let i = 0; i < salvo; i++) {
    const sp = { bullet: 900, tower: 800, shell: 620, aam: 540, flak: 850, aagun: 900, siege: 480, rocket: 380, seeker: 400, sam: 460, blast: 300, swarm: 185, frost: 430, drill: 900, naval: 560, torp: 135, depth: 170, cruise: 210, strike: 430, coast: 330 }[w] * (d.bomb ? .4 : 1), j = w === 'cruise' ? 26 : salvo > 1 && !d.salvo ? 34 : 0, tx = t.x + (rnd() - .5) * j * 2, ty = t.y + (rnd() - .5) * j * 2;
    W.projs.push({ w, x, y, sx: x, sy: y, tx, ty, id: w === 'blast' || w === 'cruise' && isB(t) ? 0 : t.id, src: e.id, o: e.o, dmg: e.fake ? 0 : d.salvo ? D0 * vet : D0 * vet / salvo * (salvo > 1 ? 1.15 : 1), sp, spl: two ? w === 'depth' ? 1.2 : 0 : d.splash || (d.tab === 'tnk' && w === 'shell' && rk >= 3 ? 1 : 0), oi: occ ? occ.i : -1, wait: i * (w === 'cruise' ? .42 : .14) + (w === 'cruise' ? .9 : 0), k: e.k, prog: 0 });
  }
}
function stepProjs() {
  W.projs = W.projs.filter(p => {
    if (p.wait > 0) { p.wait -= DT; return true; }
    if ((W.domes.length || W.fans.length || p.w === 'swarm' || p.w === 'cruise') && p.w !== 'torp' && p.w !== 'depth') { const no = ward(p); if (no) return false; }
    const t = p.id && get(p.id); if (t) { p.tx = t.x; p.ty = t.y; }
    const L = hyp(p.tx - p.x, p.ty - p.y), s = p.sp * DT; p.ox = p.x; p.oy = p.y;
    if (L > s) { p.x += (p.tx - p.x) / L * s; p.y += (p.ty - p.y) / L * s; const all = hyp(p.tx - p.sx, p.ty - p.sy) || 1; p.prog = 1 - (L - s) / all; return true; }
    W.ev.push({ t: 'hit', w: p.w, x: p.tx, y: p.ty, tk: t && !isB(t) && !t.land ? t.k : '', big: ['blast', 'siege', 'cruise', 'torp'].includes(p.w), wet: W.naval && wet1(p.tx, p.ty) });
    if (p.spl && G.ice.length && (p.w === 'blast' || p.w === 'siege' || p.w === 'cruise')) crackIce(p.tx, p.ty, p.spl * TILE * .8, p.o); if (p.spl) { const r = p.spl * TILE; near(p.tx, p.ty, r, u => { const d = hyp(u.x - p.tx, u.y - p.ty); if (d < r && foe(p.o, u.o) && UNITS[u.k].cat !== 'air') hurt(u, p, 1 - d / r * .6); }); for (const b of G.blds) if (b.hp > 0 && foe(p.o, b.o) && gap({ x: p.tx, y: p.ty }, b) < r * .5) hurt(b, p, 1); }
    else if (t && t.hp > 0 && foe(p.o, t.o)) hurt(t, p, 1);
    return false;
  });
}
// أرقام تقرير المعركة. الحقول الجديدة تُنشأ عند أول استعمال فتبقى المعارك المحفوظة صالحة
const plus = (s, k, v = 1) => { s[k] = (s[k] || 0) + v; }, tally = (s, k, u) => { const m = s[k] = s[k] || {}; m[u] = (m[u] || 0) + 1; };
function record() { // قوة كل جيش ودخله كل بضع ثوانٍ، لرسم المعركة بعد انتهائها
  const H = G.hist = G.hist || { step: 5, rows: [] }; if (!G.over && G.tick % (H.step * 20)) return; const v = G.players.map(() => 0); for (const u of G.units) if (u.hp > 0 && !UNITS[u.k].cargo && !u.fake && UNITS[u.k].dmg) v[u.o] += UNITS[u.k].cost * u.hp / u.max;
  H.rows.push([Math.round(G.time), v.map(Math.round), G.players.map(p => Math.round((p.rate + (p.gavg || 0)) * 10) / 10)]); if (H.rows.length > 240) { H.rows = H.rows.filter((_, i) => i % 2 === 0); H.step *= 2; }
}
function hurt(t, p, f) {
  if (t.dn >= 1) return; if (p.w === 'frost') chillUp(t, SCI.chill[armOf(t)] || 0); if (!DMG[p.w][armOf(t)]) return;
  const x = p.dmg * f * DMG[p.w][armOf(t)] * (t.ice > G.time && p.w !== 'frost' ? SCI.brittle : 1) * (t.dig >= 1 ? p.w === 'blast' ? .75 : .5 : 1) * guard(t, p); if (t.k !== 'house') plus(G.players[p.o].stats, 'dmg', t.fake ? 0 : Math.max(0, Math.min(x, t.hp))); t.hp -= x; t.hitAt = G.time; const pl = G.players[t.o], s = get(p.src), who = s && s.in && p.oi >= 0 ? s.in[p.oi] : s;
  if (isB(t) && t.in && t.in.length) { const i = rnd() * t.in.length | 0, m = t.in[i]; m.hitAt = G.time; m.hp -= p.dmg * f * DMG[p.w].inf * .3; if (m.hp <= 0) { t.in.splice(i, 1); credit(who, costOf(pl, m.k), s); pl.stats.lost++; G.players[p.o].stats.kills++; if (!t.in.length && t.hp > 0) { t.o = -1; t.rep = false; return; } } }
  if (!pl.alert || G.time - pl.alert.t > 1) { const b = isB(t) && t.k !== 'house' || t.k === 'miner'; pl.alert = { x: t.x, y: t.y, t: G.time, b }; if (hum(t.o)) W.ev.push({ t: 'alert', o: t.o, x: t.x, y: t.y, b, k: t.k }); }
  if (!isB(t) && UNITS[t.k].dmg && !t.tg && !t.ord && s && s.hp > 0 && canHit(t, s) && dist(t, s) < 13 * TILE) t.tg = s.id;
  if (t.k === 'house' || !isB(t) && UNITS[t.k].cat === 'inf') yell(t, p, x);
  if (t.hp <= 0) { if (t.k !== 'house' && !t.fake) credit(who, isB(t) ? BLDS[t.k].cost || 2000 : costOf(pl, t.k), s); kill(t, p.o); }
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
  if (d.plates && t.pl >= 1 && !['bullet', 'flak', 'tower', 'frost', 'wind', 'crush', 'ray'].includes(p.w)) { t.pl--; m *= .25; W.ev.push({ t: 'plate', x: t.x, y: t.y }); }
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
  if (!e || !at || e.hp <= 0) return; e.kills = (e.kills || 0) + 1; e.xp = (e.xp || 0) + val; e.rank = e.rank || 0; { const s = G.players[at.o].stats; if (e.kills > (s.top ? s.top.n : 0) || s.top && s.top.id === (e.id || 0) && e.id) s.top = { k: e.k, n: e.kills, r: e.rank, id: e.id || 0 }; } const c = (UNITS[e.k] || BLDS[e.k]).cost;
  while (e.rank < 3 && e.xp >= c * RANK.need[e.rank]) { const m = Math.round(e.max * RANK.hp[e.rank + 1] / RANK.hp[e.rank]); e.hp = Math.min(m, e.hp + m - e.max + m * .25); e.max = m; e.rank++; W.ev.push({ t: 'rank', o: at.o, x: at.x, y: at.y, k: e.k, r: e.rank }); }
}
function kill(e, by, quiet) {
  if (e.dead) return; if (e.k === 'oil') { const old = e.o; Object.assign(e, { o: -1, hp: e.max * .35, tk: null, rep: false, tg: 0 }); economy(); W.ev.push({ t: 'taken', o: -1, old, x: e.x, y: e.y, k: 'oil' }); return; } // المحطة لا تزول، بل تتعطل وتعود محايدة
  if (e.k === 'hauler' && !e.land || e.k === 'hover' && blocked(e.x, e.y)) { if (by >= 0) G.players[e.o].stats.lost += e.in.length; e.in = []; } // في الجو لا ينجو الركاب
  if (e.in && e.in.length) { leaveHouse(e, .5); if (isB(e)) by = -1; } else if (e.k === 'house') by = -1;
  e.dead = 1; e.hp = 0; W.byId.delete(e.id);
  if (by >= 0 && !e.fake) { const a = G.players[by].stats, z = G.players[e.o].stats; if (isB(e)) { plus(a, 'razed'); plus(z, 'fell'); } else { a.kills++; z.lost++; } }
  W.ev.push({ t: 'die', x: e.x, y: e.y, a: e.a, air: !isB(e) && flies(e), sea: !isB(e) && UNITS[e.k].cat === 'sea' && wet1(e.x, e.y), k: e.k, b: isB(e), w: e.w, h: e.h, o: e.o, quiet, fake: e.fake, ice: e.ice > G.time });
  if (isB(e)) { G.blds = G.blds.filter(b => b !== e); reblock(); if (isBase(e) && !baseOf(e.o) && !isLong()) eliminate(e.o); else if (e.k === 'hq') W.ev.push({ t: 'hqlost', o: e.o }); economy(); }
}
function eliminate(o) {
  const p = G.players[o]; if (!p.alive) return; p.alive = false; W.ev.push({ t: 'out', o });
  for (const b of G.blds.filter(b => b.o === o)) if (b.k === 'house') { b.o = -1; b.in = []; } else if (b.k === 'oil') { b.o = -1; b.tk = null; } else kill(b, -1); for (const u of G.units) if (u.o === o) kill(u, -1);
  for (const q of G.points) if (q.o === o) q.o = -1;
  const left = G.players.filter(q => q.alive), teams = new Set(left.map(q => q.team));
  if (G.opt.seats) { if (teams.size <= 1 || !left.some(q => !q.ai)) { G.over = 'end'; G.win = teams.size === 1 ? left[0].team : -1; } return; }
  if (!G.players[0].alive || teams.size <= 1) G.over = G.players[0].alive ? 'win' : 'lose';
}

// ---------- الاقتصاد والإنتاج ----------
function points(dt) {
  G.points.forEach(q => {
    const on = new Set(); near((q.x + .5) * TILE, (q.y + .5) * TILE, 80, u => { if (UNITS[u.k].cat !== 'air' && UNITS[u.k].cat !== 'sea' && !u.fake && hyp(u.x - (q.x + .5) * TILE, u.y - (q.y + .5) * TILE) < 80) on.add(u.o); });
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
    let r = 0, c = 0, dep = 0, sup = p.bonus || 0, use = 0; for (const b of G.blds) if (b.o === p.i && b.done >= 1) { sup += supOf(b); if (b.k === 'power') p.lit = 1; use += BLDS[b.k].use || 0; if (b.k === 'hq') { r += INCOME.hq; c += CAP.base; } if (b.k === 'fob') { r += INCOME.fob; c += 10; } if (b.k === 'oil') r += INCOME.oil; if (b.k === 'depot') { c += CAP.depot; if (++dep <= 4) r += INCOME.depot; } }
    if (isLong() && !baseOf(p.i)) c += CAP.base; for (const q of G.points) if (q.o === p.i) r += INCOME.point;
    { const n = k => G.blds.filter(b => b.o === p.i && b.k === k && b.done >= 1).length, r1 = n('radar'), f1 = n('airfield'); p.dropT = p.fac === 'us' && r1 && f1 ? Math.max(DROP.min, DROP.base - DROP.radar * (r1 - 1) - DROP.field * (f1 - 1)) : p.fac === 'su' && r1 && n('lab') ? Math.max(STORM.min, STORM.base - STORM.radar * (r1 - 1) - STORM.lab * (n('lab') - 1)) : 0; }
    const was = p.low; p.sup = sup; p.use = use; p.low = use > sup; if (was !== undefined && was !== p.low) W.ev.push({ t: 'power', o: p.i, low: p.low });
    p.rate = r; p.cap = Math.min(CAP.max, c); p.pop = 0;
  }
  for (const u of G.units) if (u.hp > 0 && !UNITS[u.k].cargo && !UNITS[u.k].deck && !u.fake) G.players[u.o].pop += 1 + (u.in ? u.in.length : 0);
  for (const b of G.blds) if (b.in && b.o >= 0) G.players[b.o].pop += b.in.length;
}
// الوحدات الجديدة تصطف صفوفًا عند نقطة التوجه بدل أن تتكدس فيها
function lineUp(u, f) {
  const r = f.rally, i = f.rn = (f.rn || 0) + 1, a = atanD(r.y - f.y, r.x - f.x), k = (i - 1) % 6, c = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 38, back = ((i - 1) / 6 | 0) % 4 * 40;
  if (u.k === 'miner') setGoal(u, 'amove', r.x, r.y); else setGoal(u, 'amove', r.x - cosD(a) * back - sinD(a) * c, r.y - sinD(a) * back + cosD(a) * c);
}
function production() {
  for (const p of G.players) {
    if (!p.alive) continue; p.money += p.rate * DT * eco(p);
    if (p.dropT && !p.low && !(p.drop >= 1)) { p.drop = Math.min(1, (p.drop || 0) + DT / p.dropT); if (p.drop >= 1) W.ev.push({ t: 'dropready', o: p.i }); }
    for (const c in p.q) {
      const it = p.q[c][0]; if (!it) continue; const d = UNITS[it.k], fs = makersOf(p.i, d.need); if (!fs.length) { p.money += it.c; p.q[c].shift(); continue; }
      it.t += DT / timeOf(p, it.k) * pace(p) * (1 + (fs.length - 1) * .5); if (it.t < 1) continue; it.t = 1; if (p.pop >= p.cap) continue;
      const f = makerOf(p.i, d.need), sea = d.cat === 'sea', [x, y] = sea ? nearestFree(f.x / TILE | 0, f.y / TILE | 0, W.sea) : nearestFree(Math.floor(f.x / TILE), f.ty + f.h); p.q[c].shift(); p.pop++; p.stats.made++; tally(p.stats, 'by', it.k);
      const u = d.cat === 'air' ? Object.assign(addUnit(p.i, it.k, f.x, f.y), d.plane ? { land: 1, pad: f.id, ammo: d.ammo } : {}) : addUnit(p.i, it.k, (x + .5) * TILE, (y + .5) * TILE);
      if (d.plane) { /* تنتظر الأوامر في القاعدة */ } else if (f.rally) lineUp(u, f); else if (sea) { const a = atanD((y + .5) * TILE - f.y, (x + .5) * TILE - f.x); setGoal(u, 'move', (x + .5) * TILE + cosD(a) * 110 + (u.id % 3 - 1) * 60, (y + .5) * TILE + sinD(a) * 110); } else setGoal(u, 'move', (x + .5) * TILE + (u.id % 5 - 2) * 24, (y + 1.6 + u.id % 2) * TILE);
      W.ev.push({ t: 'made', o: p.i, k: it.k });
    }
  }
}

// ---------- ضباب الحرب (للاعب البشري) ----------
const DISC = {};
function disc(r) { return DISC[r] || (DISC[r] = (() => { const a = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * .6) a.push([x, y]); return a; })()); }
function updateFog() {
  const n = W.n;
  G.players.forEach((p, o) => {
    const F = W.fog[o]; if (!F) return; const { vis, seen } = F; if (!p.alive && G.opt.seats) { vis.fill(1); seen.fill(1); } else vis.fill(0); // من خسر يتفرج على المعركة كلها
    const mine = G.players.map(q => q.i === o || hum(o) && hum(q.i) && q.team === p.team); // الأصدقاء في الفريق نفسه يتشاركون الرؤية
    const see = (x, y, r) => { const cx = x / TILE | 0, cy = y / TILE | 0; for (const [a, b] of disc(r)) { const X = cx + a, Y = cy + b; if (X >= 0 && Y >= 0 && X < n && Y < n) { const i = Y * n + X; vis[i] = 1; seen[i] = 1; } } };
    for (const u of G.units) if (mine[u.o] && u.hp > 0) see(u.x, u.y, UNITS[u.k].sight);
    for (const b of G.blds) if (mine[b.o]) see(b.x, b.y, b.done < 1 ? 3 : b.k === 'radar' && G.players[b.o].low ? 5 : BLDS[b.k].sight);
    if (isLong()) for (const u of G.units) if (G.players[u.o].last && foe(o, u.o)) see(u.x, u.y, 2);
    for (const q of G.points) if (mine[q.o]) see((q.x + .5) * TILE, (q.y + .5) * TILE, 4);
    const m = 1 << o; for (const b of G.blds) if (!(b.seen & m)) for (let y = 0; y < b.h && !(b.seen & m); y++) for (let x = 0; x < b.w; x++) if (vis[(b.ty + y) * n + b.tx + x]) { b.seen |= m; break; }
  });
}

// ---------- الذكاء الاصطناعي ----------
const PLAN = [ // الطاقة تُبنى تلقائيًا حين يحتاجها المبنى التالي
  ['power', 1], ['barracks', 1], ['smelter', 1], ['depot', 1], ['factory', 1], ['tower', 1], ['depot', 2], ['radar', 1], ['sam', 1], ['tower', 2], ['lab', 1], ['airfield', 1], ['helipad', 1], ['smelter', 2], ['expand', 1], ['depot', 3], ['factory', 2], ['sam', 3], ['tower', 4], ['barracks', 2], ['depot', 4], ['tower', 6]];
// على خريطة بحرية يدخل الميناء الخطة، ومبكرًا إن كان الخصم على جزيرة أخرى
const planOf = isle => { if (!W.naval) return PLAN; const L = PLAN.slice(), at = L.findIndex(q => q[0] === 'factory') + 1; L.splice(at, 0, ['port', 1]); L.splice(isle ? at + 4 : at + 6, 0, ['coast', 1]); L.push(['port', 2], ['coast', 3]); return L; };
const lvl = p => LEVELS[p.lv || G.opt.level] || LEVELS.normal, eco = p => p.ai ? lvl(p).eco || 1 : 1;
function aiThink(p) {
  const L = lvl(p), M = p.mind, own = G.blds.filter(b => b.o === p.i), us = G.units.filter(u => u.o === p.i && u.hp > 0 && !u.fake && !UNITS[u.k].deck), hq = isLong() ? homeOf(p.i) : baseOf(p.i); if (!hq) { if (isLong() && us.length) aiLast(p, us); return; }
  const isle = W.naval && !G.blds.some(b => foe(p.i, b.o) && b.k !== 'oil' && b.k !== 'house' && sameLand(b, hq)), land1 = e => !W.naval || sameLand(e, hq);
  const cnt = k => own.filter(b => b.k === k).length;
  for (const b of own) if (b.done >= 1 && b.hp < b.max * (b.k === 'power' ? .92 : .7) && p.money > 200) b.rep = true;
  let next = planOf(isle).find(([k, n]) => cnt(k) < n && !lockOf(p.i, k) && !(M.fail && M.fail[k] > G.time)), saving = 0;
  const sup = own.reduce((s, b) => s + (BLDS[b.k].sup || 0), p.bonus || 0), use = own.reduce((s, b) => s + (BLDS[b.k].use || 0), next ? BLDS[next[0]].use || 0 : 0); if (use > sup) next = ['power', 1];
  if (next && building(p.i) < 1) { const c = BLDS[next[0]].cost; if (p.money >= c) aiPlace(p, next[0], hq); else if (us.length >= 5) saving = c * .6; }
  // تدريب الوحدات
  const n = k => us.filter(u => u.k === k).length + p.q[UNITS[k].cat].filter(q => q.k === k).length, fight = us.filter(u => UNITS[u.k].dmg && UNITS[u.k].cat !== 'sea').length + p.q.inf.length + p.q.air.length + p.q.veh.filter(q => UNITS[q.k].dmg).length, room = (p.lv || G.opt.level) !== 'easy' && hasB(p.i, 'expand') && !cnt('fob') && !us.some(u => u.k === 'mcu') && p.money > 2600, buy = k => { if (room && p.pop + queued(p) >= p.cap - 2) return; // يحجز مكانًا لمركبة القيادة
    if (UNITS[k].dmg && fight >= L.army * share) return; if (p.money - saving >= costOf(p, k)) enqueue(p.i, k); };
  const share = G.opt.ally ? [1, 1, .7, .55][G.players.filter(q => q.ai).length] || 1 : 1; // المتحالفون يتقاسمون سقف الجيش فلا يتضاعف الضغط عليك
  const planes = us.filter(u => UNITS[u.k].plane);
  if (p.q.air.length < 1 && us.length >= 10) { // يدّخر للطيران حين يكبر الجيش
    const k = p.fac === 'su' && !lockOf(p.i, 'airship') && n('airship') < L.ships && G.time > L.first * 2 ? 'airship' : hasB(p.i, 'airfield') && planes.length < 3 ? (n('bomber') <= n('fighter') ? 'bomber' : 'fighter') : ''; if (k && !(hasB(p.i, 'expand') && !cnt('fob') && (p.lv || G.opt.level) !== 'easy') && (fight < L.army * share || k === 'airship') && enqueue(p.i, k) === 'money') saving = Math.max(saving, costOf(p, k));
  }
  const car = p.fac === 'us' ? 'caru' : 'cars';
  const types = Object.keys(UNITS).filter(k => UNITS[k].tab === 'tnk' && !UNITS[k].legend && !lockOf(p.i, k) && !(UNITS[k].aid && n(k))), hero = Object.keys(UNITS).find(k => UNITS[k].legend && !lockOf(p.i, k) && !n(k) && G.time > L.legend), tanks = us.filter(u => UNITS[u.k].tab === 'tnk').length;
  const lim = L.lim; if (hero && us.length >= 8 && p.q.veh.length < lim && enqueue(p.i, hero) === 'money') saving = Math.max(saving, costOf(p, hero));
  if (p.q.inf.length < lim && n('rifle') + n('at') < 16) buy(!lockOf(p.i, 'aa') && n('aa') < Math.min(5, G.units.filter(u => UNITS[u.k].cat === 'air' && foe(p.i, u.o)).length * 2) ? 'aa' : lockOf(p.i, 'at') || n('rifle') <= n('at') * 1.5 ? 'rifle' : 'at');
  if (p.q.veh.length < lim) buy(hasB(p.i, 'smelter') && n('miner') < 2 * cnt('smelter') ? 'miner' : n('scout') < 2 ? 'scout' : tanks > 1 && n(car) < 1 ? car : tanks > 3 && !n('repair') ? 'repair' : hasB(p.i, 'radar') && n('arty') < tanks * .3 ? 'arty' : types[rnd() * types.length | 0]);
  const raid = planes.filter(u => u.k === 'bomber' && u.land && !u.ord && u.ammo >= UNITS.bomber.ammo);
  if (raid.length && G.time > M.atkAt * .5) { const ts = G.blds.filter(b => foe(p.i, b.o) && b.done >= 1).sort((a, b) => ({ power: 0, smelter: 0, sam: 1, tower: 1 }[a.k] ?? 2) - ({ power: 0, smelter: 0, sam: 1, tower: 1 }[b.k] ?? 2)), t = ts[rnd() * Math.min(5, ts.length) | 0]; if (t) order(raid.map(u => u.id), 'atk', 0, 0, t.id); }
  if (p.q.air.length < 1 && hasB(p.i, 'helipad') && n('heli') < 5) buy('heli');
  if (W.naval) saving = Math.max(saving, aiNavy(p, us, hq, L, isle, n, saving) || 0);
  // مهندس في العربة الخفيفة، وإنزال خلف خطوط الخصم
  const gone0 = G.bridges.findIndex(b => b.down);
  const seat = us.find(u => u.k === car && !u.in.length), fixer = us.find(u => u.k === 'eng' && !u.ord); if (seat && !n('eng')) buy('eng'); { // يشغّل محطات النفط التي يصلها برًا
    const f = field(...dock(hq)), oil = G.blds.filter(b => b.k === 'oil' && canTake(p.i, b) && f[(b.ty + b.h) * W.n + b.tx] < 1e8 && !(M.sent['o' + b.id] > G.time)).sort((a, b) => dist(a, hq) - dist(b, hq))[0];
    if (oil && gone0 < 0) { if (fixer && !fixer.ord) { M.sent['o' + oil.id] = G.time + 70; order([fixer.id], 'take', 0, 0, oil.id); } else if (!n('eng') && G.time > 150 && tanks > 1) buy('eng'); }
  }
  if (seat && fixer && !fixer.ord && gone0 < 0) order([fixer.id], 'enter', 0, 0, seat.id);
  if (p.drop >= 1 && p.fac === 'su') { const v = us.filter(u => u.atk && u.tg), t = v.length > 2 && get(v[0].tg); if (t && foe(p.i, t.o)) dropAt(p.i, t.x, t.y); }
  if (G.crates.length) for (const c of G.crates) { if (M.sent['c' + c.id]) continue; const u = us.filter(u => (u.k === 'scout' || u.k === 'rifle' || u.k === 'boat') && !u.atk && !u.ord && (u.k === 'boat' ? wet1(c.x, c.y) : land1(c) && !wet1(c.x, c.y))).sort((a, b) => hyp(a.x - c.x, a.y - c.y) - hyp(b.x - c.x, b.y - c.y))[0]; if (u && hyp(u.x - c.x, u.y - c.y) < 40 * TILE * L.reach) { M.sent['c' + c.id] = 1; order([u.id], 'amove', c.x, c.y); } }
  if (p.drop >= 1 && p.fac === 'us' && G.time > L.first) { const ts = G.blds.filter(b => foe(p.i, b.o) && ['smelter', 'power', 'radar', 'depot'].includes(b.k)), t = ts[rnd() * ts.length | 0] || G.blds.find(b => foe(p.i, b.o) && b.k === 'hq'); if (t) dropAt(p.i, t.x, t.y + 3 * TILE); }
  // إصلاح جسر مهدّم منذ مدة، ثم قاعدة متقدمة قرب نقطة إمداد بعيدة
  const near1 = i => Math.min(...W.bridges[i].ends.map(q => dist(q, hq))), gone = G.bridges.reduce((m, b, i) => b.down && (m < 0 || near1(i) < near1(m)) ? i : m, -1); if (gone >= 0) { M.gone = M.gone || G.time; const e = us.find(u => u.k === 'eng' && !u.ord); if (G.time - M.gone > 45) { if (e) { const E = W.bridges[gone].ends, k = dist(E[0], hq) < dist(E[1], hq) ? 0 : 1; order([e.id], 'bridge', 0, 0, gone * 2 + k); } else if (!n('eng')) buy('eng'); } } else M.gone = 0;
  if ((p.lv || G.opt.level) !== 'easy' && hasB(p.i, 'expand')) { const m = us.find(u => u.k === 'mcu'); if (!m && !cnt('fob') && !n('mcu') && p.money > 2600) enqueue(p.i, 'mcu'); if (m && !m.ord) { if (dist(m, hq) > 16 * TILE && deploy(m)) M.spot = null; else { const g = G.points.map(q => ({ x: (q.x + .5) * TILE, y: (q.y + .5) * TILE })).filter(g => dist(g, hq) > 20 * TILE && dist(g, hq) < 45 * TILE && land1(g)).sort((a, b) => dist(a, hq) - dist(b, hq))[0]; if (g) order([m.id], 'move', g.x + (rnd() - .5) * 300, g.y + (rnd() - .5) * 300); } } }
  // الدفاع عن القاعدة
  const free = us.filter(u => (UNITS[u.k].dmg || UNITS[u.k].aid) && !UNITS[u.k].plane && !u.atk && !isSea(u) && !u.far);
  if (p.alert && p.alert.b && G.time - p.alert.t < 5) { const d = free.filter(u => !u.tg && dist(u, p.alert) < 34 * TILE); if (d.length) order(d.map(u => u.id), 'amove', p.alert.x, p.alert.y); }
  // احتلال نقاط الإمداد
  const idle = free.filter(u => !u.ord && !u.tg && ['rifle', 'scout'].includes(u.k));
  const goals = G.points.map((q, i) => ({ q, i, x: (q.x + .5) * TILE, y: (q.y + .5) * TILE })).filter(g => (g.q.o < 0 || foe(p.i, g.q.o)) && land1(g) && !(M.sent[g.i] > G.time) && dist(g, hq) < L.reach * Math.min(...G.blds.filter(b => b.k === 'hq' && foe(p.i, b.o)).map(b => dist(b, g)))).sort((a, b) => dist(a, hq) - dist(b, hq));
  for (const g of goals.slice(0, 2)) { const u = idle.sort((a, b) => dist(a, g) - dist(b, g)).shift(); if (!u) break; M.sent[g.i] = G.time + 30; order([u.id], 'amove', g.x, g.y); }
  // التحصّن في البيوت وحفر الخنادق
  const held = own.filter(b => b.k === 'house').reduce((s, b) => s + b.in.length, 0);
  if (held < 6 && idle.length > 1) { const h = G.blds.filter(b => b.k === 'house' && (b.o < 0 || b.o === p.i && b.in.length < 3) && dist(b, hq) < W.size * .5 && land1(b) && !(M.sent['h' + b.id] > G.time)).sort((a, b) => dist(a, hq) - dist(b, hq))[0], u = idle.find(u => u.k === 'rifle'); if (h && u) { M.sent['h' + h.id] = G.time + 25; order([u.id], 'enter', 0, 0, h.id); } }
  if (FACTIONS[p.fac].dig) for (const u of free) if (!u.ord && !u.tg && !u.dig && canDig(u) && rnd() < .3) digIn(u);
  // الهجوم على موجات
  const foes = G.blds.filter(b => foe(p.i, b.o) && b.k !== 'oil'); if (!foes.length) return;
  const closest = c => foes.reduce((m, b) => { const s = dist(b, c) + (b.k === 'tower' ? 150 : 0); return s < m.s ? { s, b } : m; }, { s: 1e9 }).b;
  if (G.time > M.atkAt && free.length >= M.wave && !isle) { const g = free.filter(u => u.k !== 'scout' || free.length > 14), t = closest(hq); for (const u of g) u.atk = 1; order(g.map(u => u.id), 'amove', t.x, t.y); M.wave = Math.min(M.wave + 2, L.max); M.atkAt = G.time + L.gap; M.until = G.time + dist(hq, t) / 45 + L.stay; }
  const wave = us.filter(u => u.atk && !isSea(u) && !u.far); if (wave.length && (G.time > M.until || wave.length < 3)) { for (const u of wave) u.atk = 0; order(wave.map(u => u.id), 'move', hq.x, hq.y + 5 * TILE); } // تنسحب الموجة ولا تحاصر القاعدة بلا نهاية
  const lost = us.filter(u => u.atk && !u.ord && !u.tg && !isSea(u)); if (lost.length) { const t = closest(lost[0]); order(lost.map(u => u.id), 'amove', t.x, t.y); }
}
// آخر الرجال: بلا مبانٍ، يهاجمون أقرب مبنى للخصم
function aiLast(p, us) { const L = us.filter(u => !u.ord && !u.tg && UNITS[u.k].dmg && !UNITS[u.k].plane); if (!L.length) return; const t = G.blds.filter(b => foe(p.i, b.o) && b.k !== 'oil').sort((a, b) => dist(a, L[0]) - dist(b, L[0]))[0] || G.units.find(u => foe(p.i, u.o)); if (t) order(L.map(u => u.id), 'amove', t.x, t.y); }
// الأسطول والإنزال. يعيد ما يجب ادخاره
function aiNavy(p, us, hq, L, isle, n, saving) {
  const M = p.mind, ships = us.filter(isSea), hov = us.filter(u => u.k === 'hover'), cap = L.navy, ground = us.filter(u => UNITS[u.k].cat !== 'sea' && UNITS[u.k].cat !== 'air' && UNITS[u.k].dmg); let save = 0; if (!hasB(p.i, 'port')) return 0;
  const buy = k => { if (p.q.sea.length || lockOf(p.i, k)) return false; if (p.money - saving < costOf(p, k)) { save = costOf(p, k) * .7; return true; } return enqueue(p.i, k) === ''; };
  // ما يحتاجه الأسطول الآن: حوّامات للجزر، ثم مدمرة، ثم سفن الجيش الخاصة
  const subs = G.units.some(u => foe(p.i, u.o) && UNITS[u.k].dive), need = isle ? L.max > 8 ? 2 : 1 : 0;
  if (!p.q.sea.length && p.pop < p.cap) {
    if (isle && n('hover') < need && ground.length > 2) buy('hover');
    else if (ships.length < cap) { const us1 = p.fac === 'us', pick = [n('destroyer') < 1 + (subs && us1 ? 1 : 0) && 'destroyer', n('boat') < 1 && ships.length > 0 && 'boat', us1 && L.max > 8 && n('carrier') < 1 && ships.length > 2 && 'carrier', !us1 && n('sub') < Math.min(Math.ceil(cap * .3), 1 + G.units.filter(u => foe(p.i, u.o) && isSea(u)).length) && 'sub', !us1 && L.max > 8 && n('msub') < 2 && ships.length > 1 && 'msub', us1 && n('rail') < Math.ceil(cap * .3) && 'rail', !us1 && n('polar') < 1 && L.max > 8 && ships.length > 3 && 'polar', n('destroyer') < Math.ceil(cap * (us1 ? .4 : .5)) && 'destroyer', 'boat'].find(k => k && !lockOf(p.i, k)); if (pick) buy(pick); }
  }
  // الأسطول: يدافع عن ساحله، ثم يخرج بعد أول موجة بقليل
  const calm = ships.filter(u => !u.atk); if (p.alert && G.time - p.alert.t < 5) { const d = calm.filter(u => !u.tg && dist(u, p.alert) < 30 * TILE); if (d.length) order(d.map(u => u.id), 'amove', p.alert.x, p.alert.y); }
  const goal = c => { let b = null, bd = 1e9; for (const e of [...G.blds, ...G.units]) { if (!foe(p.i, e.o) || e.hp <= 0 || e.k === 'house' || e.k === 'oil' || !isB(e) && (!isSea(e) || !sees(p.i, e))) continue; const [x, y] = reachCell(c, e.x / TILE | 0, e.y / TILE | 0), q = hyp((x + .5) * TILE - e.x, (y + .5) * TILE - e.y); if (q > 12 * TILE) continue; const s = dist(c, e) + q * 1.5 - (e.k === 'port' ? 500 : isB(e) ? 0 : 200); if (s < bd) { bd = s; b = e; } } return b; };
  M.seaAt = M.seaAt || L.first * 1.05; if (G.time > M.seaAt && calm.length >= Math.min(cap, 2 + Math.floor(L.wave / 3))) { const t = goal(calm[0]); if (t) { for (const u of calm) u.atk = 1; order(calm.map(u => u.id), 'amove', t.x, t.y); M.seaAt = G.time + L.gap * 1.1; M.seaEnd = G.time + 100 + L.stay * 1.4; } }
  const out = ships.filter(u => u.atk); if (out.length) { if (G.time > M.seaEnd) { for (const u of out) u.atk = 0; const f = makerOf(p.i, 'port'); if (f) order(out.map(u => u.id), 'move', f.x, f.y); } else { const idle = out.filter(u => !u.ord && !u.tg); if (idle.length) { const t = goal(idle[0]); if (t) order(idle.map(u => u.id), 'amove', t.x, t.y); } } }
  // الإنزال: تحميل، ثم عبور، ثم عودة
  const A = M.amph; if (A) {
    const H = A.h.map(get).filter(Boolean); if (!H.length) { M.amph = null; return save; }
    if (A.st === 'load') { const wait = A.u.map(get).filter(u => u && u.ord && u.ord.t === 'enter'); if (!wait.length || G.time > A.t) { for (const u of wait) { u.ord = null; u.hx = u.x; u.hy = u.y; } const F = H.filter(h => h.in.length); if (!F.length) { M.amph = null; return save; } A.st = 'go'; A.t = G.time + 150; F.forEach((h, i) => { h.raid = A.raid; h.sail = 1; h.fetch = 0; const a = i ? 70 : 0; order([h.id], 'move', A.x + a, A.y + a * .4); }); } }
    else if (!H.some(h => h.in.length)) { M.amph = null; const f = makerOf(p.i, 'port'); if (f) order(H.map(h => h.id), 'move', f.x, f.y); }
    else if (G.time > A.t) { for (const h of H) if (h.in.length) h.dropNow = 1; A.t = G.time + 30; } return save;
  }
  const free = hov.filter(h => !h.in.length && !h.ord); if (!free.length) return save;
  const send = (list, x, y, raid) => { const U = []; let q = 0; for (const h of free) { let room = h.room; while (q < list.length && room > 0) { const u = list[q]; if (sizeOf(u.k) > room) { q++; continue; } room -= sizeOf(u.k); order([u.id], 'enter', 0, 0, h.id); u.far = raid ? 1 : 0; U.push(u.id); q++; } if (!raid) break; } if (U.length) M.amph = { st: 'load', t: G.time + 40, u: U, h: free.map(h => h.id), x, y, raid }; };
  const ok = ground.filter(u => !u.atk && !UNITS[u.k].legend && u.k !== 'arty' && !u.far && land0(u, hq));
  if (isle && G.time > M.atkAt && ok.length >= Math.min(M.wave, 4 * free.length)) { const ts = G.blds.filter(b => foe(p.i, b.o) && b.k !== 'oil' && b.k !== 'house' && b.k !== 'port').sort((a, b) => dist(a, hq) - dist(b, hq)), t = ts[0], at = t && beach(t, hq); if (at) { ok.sort((a, b) => (UNITS[b.k].tab === 'tnk') - (UNITS[a.k].tab === 'tnk')); send(ok, at[0], at[1], 1); M.wave = Math.min(M.wave + 1, L.max); M.atkAt = G.time + L.gap * .8; return save; } }
  // نقاط الجزر البعيدة: فرقتان في حوّامة
  if (!(M.capAt > G.time) && ok.filter(u => u.k === 'rifle').length > 1) { M.capAt = G.time + 35; const g = G.points.map(q => ({ q, x: (q.x + .5) * TILE, y: (q.y + .5) * TILE })).filter(g => (g.q.o < 0 || foe(p.i, g.q.o)) && !sameLand(g, hq) && dist(g, hq) < W.size * .62 && !G.blds.some(b => foe(p.i, b.o) && BLDS[b.k].dmg && dist(b, g) < 9 * TILE)).sort((a, b) => dist(a, hq) - dist(b, hq))[0]; if (g) send(ok.filter(u => u.k === 'rifle').slice(0, 2), g.x, g.y, 0); }
  return save;
}
const land0 = (u, hq) => sameLand(u, hq);
function beach(t, from) { // أقرب شاطئ من مبنى الخصم، بعيد قليلًا عن دفاعاته
  const n = W.n, C = compOf(W.block), [a, b] = nearestFree(t.x / TILE | 0, t.ty + t.h), me = C[b * n + a], G1 = G.blds.filter(q => foe(from.o, q.o) && BLDS[q.k].dmg); let v = null, bd = 1e9;
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x; if (C[i] !== me || !(W.map.t[i - 1] === T.WATER || W.map.t[i + 1] === T.WATER || W.map.t[i - n] === T.WATER || W.map.t[i + n] === T.WATER)) continue; const X = (x + .5) * TILE, Y = (y + .5) * TILE; let s = hyp(X - t.x, Y - t.y) + hyp(X - from.x, Y - from.y) * .5; for (const q of G1) if (hyp(q.x - X, q.y - Y) < 9 * TILE) s += 260; if (s < bd) { bd = s; v = [X, Y]; } } return v;
}
function aiPlace(p, k, hq) {
  if (k === 'port') { const at = portNear(p.i, hq.x, hq.y, 20); if (at) placeBld(p.i, k, at[0], at[1]); else { const M = p.mind; (M.fail = M.fail || {})[k] = G.time + 120; } return; }
  const c = W.n / 2, out = k === 'tower' || k === 'sam' || k === 'coast' || k === 'depot' && rnd() < .3; let best = null, bs = 1e9;
  for (let i = 0; i < 90; i++) {
    const a = rnd() * 6.283, r = 3 + rnd() * 8, tx = Math.round(hq.x / TILE + cosD(a) * r - BLDS[k].w / 2), ty = Math.round(hq.y / TILE + sinD(a) * r - BLDS[k].h / 2);
    if (!canPlace(p.i, k, tx, ty, 1)) continue; const dc = hyp(tx - c, ty - c), port = k === 'coast' && G.blds.find(b => b.o === p.i && b.k === 'port'), s = port ? hyp(tx - port.x / TILE, ty - port.y / TILE) : k === 'smelter' ? Math.min(...G.gold.map(q => hyp(q.x - tx - 1, q.y - ty - 1))) : (out ? dc : r - dc * .15) + rnd() * 3; if (s < bs) { bs = s; best = [tx, ty]; }
  }
  if (best) placeBld(p.i, k, best[0], best[1]); else if (W.naval) (p.mind.fail = p.mind.fail || {})[k] = G.time + 25;
}

if (typeof module !== 'undefined') module.exports = { portSpot, portNear, sees, veiled, compOf, sameLand, exec, check, canDig, stateHash, won, rnd, set ME(v) { ME = v; }, newGame, step, saveGame, loadGame, order, enqueue, placeBld, field, pickOre, addUnit, addBld, dropAt, deploy, canDeploy, canTake, sellBld, freezeCells, castFakes, crackIce, dropCrate, canPlace, blowBridge, reblock, addUnit, reblock, get G() { return G; }, get W() { return W; } };
