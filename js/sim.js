// محرك المحاكاة: لا يعتمد على المتصفح. حالة المباراة G كائن JSON بسيط، والمراجع بين العناصر بالمعرّف id.
let G = null;          // حالة المباراة
let W = null;          // بيانات مشتقة: الخريطة والحواجز والمسارات
const DT = .05;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- إنشاء مباراة ----------
function newGame(o) {
  const map = buildMap(o.map);
  G = { opt: o, time: 0, tick: 0, nid: 1, players: [], units: [], blds: [], points: map.points, over: null };
  const slot = Math.floor(Math.random() * 4);
  const slots = [slot, ...({ 1: [2], 2: [1, 3], 3: [1, 2, 3] })[o.foes].map(k => (slot + k) % 4)];
  const used = { us: 0, su: 0 }, other = o.fac === 'us' ? 'su' : 'us';
  slots.forEach((s, i) => {
    const fac = i === 0 ? o.fac : o.ally || i % 2 ? other : o.fac;
    const col = FACTIONS[fac].colors[used[fac]++];
    G.players.push({
      i, fac, col, team: i === 0 ? 0 : o.ally ? 1 : i, ai: i > 0, alive: true, slot: s, money: o.funds,
      q: { inf: [], veh: [], air: [] }, rate: 0, cap: 0, pop: 0, alert: null, stats: { made: 0, lost: 0, kills: 0 },
      mind: i ? { next: 2 + i, wave: LEVELS[o.level].wave, atkAt: LEVELS[o.level].first + (i - 1) * 45, sent: {} } : null,
    });
  });
  initWorld(map);
  for (const p of G.players) {
    const [cx, cy] = map.starts[p.slot], b = addBld(p.i, 'hq', cx - 1, cy - 1); b.done = 1;
    const dx = Math.sign(map.n / 2 - cx), dy = Math.sign(map.n / 2 - cy);
    ['rifle', 'rifle', 'scout'].forEach((k, j) => addUnit(p.i, k, (cx + dx * 3 + .5) * TILE + (j - 1) * 26 * -dy, (cy + dy * 3 + .5) * TILE + (j - 1) * 26 * dx));
  }
  economy(); updateFog();
  return G;
}

function initWorld(map) {
  W = { map, n: map.n, size: map.n * TILE, block: new Uint8Array(map.n * map.n), bAt: new Int32Array(map.n * map.n), fields: new Map(), byId: new Map(), grid: new Map(), projs: [], ev: [], vis: new Uint8Array(map.n * map.n), seen: new Uint8Array(map.n * map.n) };
  for (const e of [...G.units, ...G.blds]) W.byId.set(e.id, e);
  reblock();
}
function reblock() {
  const { n, block, bAt, map } = W; bAt.fill(0);
  for (let i = 0; i < n * n; i++) block[i] = PASS[map.t[i]] ? 0 : 1;
  for (const b of G.blds) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const i = (b.ty + y) * n + b.tx + x; block[i] = 1; bAt[i] = b.id; }
  W.fields.clear();
}
function saveGame() { const s = []; for (let i = 0; i < W.seen.length; i++) s.push(W.seen[i]); return { v: 1, g: JSON.parse(JSON.stringify(G)), seen: s.join('') }; }
function loadGame(s) {
  G = s.g; const map = buildMap(G.opt.map); map.points = G.points; initWorld(map);
  for (let i = 0; i < W.seen.length; i++) W.seen[i] = +s.seen[i]; economy(); updateFog();
}

// ---------- أدوات ----------
const isB = e => e.w !== undefined;
const def = e => isB(e) ? BLDS[e.k] : UNITS[e.k];
const armOf = e => isB(e) ? 'bld' : UNITS[e.k].arm;
const get = id => W.byId.get(id);
const foe = (a, b) => G.players[a].team !== G.players[b].team;
const cellOf = (x, y) => clamp(Math.floor(y / TILE), 0, W.n - 1) * W.n + clamp(Math.floor(x / TILE), 0, W.n - 1);
const blocked = (x, y) => x < 0 || y < 0 || x >= W.size || y >= W.size || W.block[(y / TILE | 0) * W.n + (x / TILE | 0)] === 1;
const isVis = (x, y) => W.vis[cellOf(x, y)] === 1;
function gap(u, t) { // المسافة إلى حافة الهدف
  if (!isB(t)) return Math.max(0, dist(u, t) - UNITS[t.k].r);
  const x0 = t.tx * TILE, y0 = t.ty * TILE, dx = Math.max(x0 - u.x, 0, u.x - x0 - t.w * TILE), dy = Math.max(y0 - u.y, 0, u.y - y0 - t.h * TILE);
  return Math.hypot(dx, dy);
}
const rangeOf = e => isB(e) ? BLDS[e.k].range * TILE : UNITS[e.k].range * TILE * (UNITS[e.k].dmg ? FACTIONS[G.players[e.o].fac].range : 1);
const wpn = e => isB(e) ? BLDS[e.k].w8 : UNITS[e.k].w;
const canHit = (e, t) => { const w = wpn(e); return !!w && DMG[w][armOf(t)] > 0; };
const costOf = (p, k) => Math.round((UNITS[k] ? UNITS[k].cost * (UNITS[k].cat === 'inf' ? FACTIONS[p.fac].infCost : 1) : BLDS[k].cost) / 5) * 5;
const hasB = (o, k) => G.blds.some(b => b.o === o && b.k === k && b.done >= 1);
const lockOf = (o, k) => { const d = UNITS[k] || BLDS[k]; return [d.need, d.tech].find(t => t && !hasB(o, t)) || null; };

function addUnit(o, k, x, y) {
  const p = G.players[o], hp = Math.round(UNITS[k].hp * FACTIONS[p.fac].hp), a = Math.atan2(W.size / 2 - y, W.size / 2 - x);
  const u = { id: G.nid++, o, k, x, y, px: x, py: y, a, t: a, hp, max: hp, cd: 0, tg: 0, ord: null, hx: x, hy: y, kills: 0, wx: 0, wy: 0, wt: 0, stuck: 0, mv: 0 };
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
    const i = (ty + y) * n + tx + x; if (ty + y < 0 || tx + x < 0 || ty + y >= n || tx + x >= n || W.block[i]) return false;
    if (o === 0 && !W.seen[i]) return false;
  }
  const cx = tx + d.w / 2, cy = ty + d.h / 2;
  if (G.points.some(p => Math.hypot(p.x + .5 - cx, p.y + .5 - cy) < 2.4)) return false;
  return G.blds.some(b => b.o === o && b.done >= 1 && Math.max(Math.abs(b.x / TILE - cx) - b.w / 2 - d.w / 2, Math.abs(b.y / TILE - cy) - b.h / 2 - d.h / 2) <= 5);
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
  if (p.pop + p.q.inf.length + p.q.veh.length + p.q.air.length >= p.cap) return 'cap';
  p.money -= c; q.push({ k, t: 0, c }); return '';
}
function dequeue(o, k) {
  const p = G.players[o], q = p.q[UNITS[k].cat]; for (let i = q.length - 1; i >= 0; i--) if (q[i].k === k) { p.money += q[i].c; q.splice(i, 1); return true; } return false;
}
function sellBld(b) { if (b.k === 'hq') return; G.players[b.o].money += Math.round(BLDS[b.k].cost * .5 * b.hp / b.max); kill(b, -1, true); }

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
  if (type === 'stop') { for (const u of us) { u.ord = null; u.tg = 0; u.hx = u.x; u.hy = u.y; } return; }
  if (type === 'atk') { for (const u of us) { const t = get(tid); if (!t) continue; if (canHit(u, t)) { u.ord = { t: 'atk', id: tid }; u.tg = tid; } else setGoal(u, 'amove', t.x, t.y); u.stuck = 0; u.wt = 0; } return; }
  const cols = Math.ceil(Math.sqrt(us.length)), sp = us.some(u => UNITS[u.k].cat !== 'inf') ? 38 : 27;
  const cx = us.reduce((s, u) => s + u.x, 0) / us.length, cy = us.reduce((s, u) => s + u.y, 0) / us.length, a = Math.atan2(y - cy, x - cx);
  const rank = { tank: 0, scout: 1, rifle: 1, at: 2, heli: 2, repair: 3, arty: 4 };
  us.sort((p, q) => rank[p.k] - rank[q.k]);
  us.forEach((u, i) => {
    const row = i / cols | 0, inRow = Math.min(cols, us.length - row * cols), c = i % cols - (inRow - 1) / 2, back = -(row - (Math.ceil(us.length / cols) - 1) / 2) * sp;
    setGoal(u, type, x + Math.cos(a) * back - Math.sin(a) * c * sp, y + Math.sin(a) * back + Math.cos(a) * c * sp);
  });
}
function setGoal(u, type, x, y) {
  x = clamp(x, 12, W.size - 12); y = clamp(y, 12, W.size - 12);
  if (UNITS[u.k].cat !== 'air' && blocked(x, y)) { const [a, b] = nearestFree(x / TILE | 0, y / TILE | 0); x = (a + .5) * TILE; y = (b + .5) * TILE; }
  u.ord = { t: type, x, y }; u.tg = 0; u.hx = x; u.hy = y; u.stuck = 0; u.wt = 0;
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
  if (G.tick % 5 === 0) updateFog();
  if (G.tick % 10 === 0) { points(.5); economy(); }
  production();
  for (const p of G.players) if (p.ai && p.alive && (p.mind.next -= DT) <= 0) { p.mind.next = LEVELS[G.opt.level].think; aiThink(p); }
}
function near(x, y, r, fn) { for (let gy = (y - r) >> 7; gy <= (y + r) >> 7; gy++) for (let gx = (x - r) >> 7; gx <= (x + r) >> 7; gx++) { const c = W.grid.get(gy * 1000 + gx); if (c) for (const u of c) if (u.hp > 0) fn(u); } }

function acquire(e, r) {
  let best = 0, bs = 1e9; const w = wpn(e), min = (def(e).min || 0) * TILE;
  near(e.x, e.y, r + 20, u => { if (!foe(e.o, u.o)) return; const m = DMG[w][armOf(u)]; if (!m) return; const d = gap(e, u); if (d > r || d < min || (e.o === 0 && !isVis(u.x, u.y))) return; const s = d / TILE - m * 3 + (UNITS[u.k].dmg ? 0 : 2); if (s < bs) { bs = s; best = u.id; } });
  if (DMG[w].bld) for (const b of G.blds) { if (b.hp <= 0 || !foe(e.o, b.o)) continue; const d = gap(e, b); if (d > r || d < min || (e.o === 0 && !b.seen)) continue; const s = d / TILE + (b.k === 'tower' ? 0 : 5) - DMG[w].bld * 2; if (s < bs) { bs = s; best = b.id; } }
  return best;
}
const turn = (a, b, m) => { let d = (b - a) % 6.28319; if (d > 3.14159) d -= 6.28319; if (d < -3.14159) d += 6.28319; return Math.abs(d) <= m ? b : a + Math.sign(d) * m; };

function stepUnit(u) {
  const d = UNITS[u.k], air = d.cat === 'air'; u.cd -= DT; u.mv = 0;
  if (d.heal) return stepRepair(u, d);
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
    if (g <= R && g >= min && vis) { if (u.cd <= 0 && Math.abs(turn(u.t, ta, .01) - u.t) < .02) fire(u, t, d); if (ot !== 'move') { if (d.cat !== 'veh') u.a = turn(u.a, ta, .2); return; } }
    else if (ot === 'atk' || ot === 'amove' || (!ot && Math.hypot(t.x - u.hx, t.y - u.hy) < 8 * TILE)) {
      if (g < min && ot !== 'atk') { u.tg = 0; } else { go(u, t.x, t.y, d, air); return; }
    } else if (!ot) u.tg = 0;
  } else if (d.cat === 'inf' || u.mv === 0) u.t = turn(u.t, u.a, .1);
  if (u.ord && u.ord.t !== 'atk') { if (go(u, u.ord.x, u.ord.y, d, air)) u.ord = null; }
  else if (!u.ord && !u.tg && Math.hypot(u.hx - u.x, u.hy - u.y) > 90) { if (go(u, u.hx, u.hy, d, air)) { u.hx = u.x; u.hy = u.y; } }
}
function stepRepair(u, d) {
  let t = u.tg && get(u.tg);
  const ok = t => t && t.hp > 0 && t.hp < t.max && t.o === u.o && t.id !== u.id && (isB(t) ? t.done >= 1 : UNITS[t.k].cat !== 'inf');
  if (!ok(t)) { t = null; u.tg = 0; }
  if (!t && (G.tick + u.id) % 10 === 0 && (!u.ord || u.ord.t !== 'move')) { let bd = 9 * TILE; for (const e of [...G.units, ...G.blds]) if (ok(e)) { const g = gap(u, e); if (g < bd) { bd = g; t = e; } } if (t) u.tg = t.id; }
  if (t) { if (gap(u, t) <= d.range * TILE) { t.hp = Math.min(t.max, t.hp + d.heal * DT); u.t = turn(u.t, Math.atan2(t.y - u.y, t.x - u.x), .3); if (G.tick % 6 === 0) W.ev.push({ t: 'heal', x: t.x, y: t.y }); return; } if (!u.ord || u.ord.t !== 'move') { go(u, t.x, t.y, d, false); return; } }
  u.t = turn(u.t, u.a, .1);
  if (u.ord && u.ord.x !== undefined) { if (go(u, u.ord.x, u.ord.y, d, false)) u.ord = null; } else u.ord = null;
}
function go(u, gx, gy, d, air) {
  const D = Math.hypot(gx - u.x, gy - u.y); if (D < 7) return true;
  if (u.wt <= 0 || Math.hypot(u.wx - u.x, u.wy - u.y) < 12) { [u.wx, u.wy] = air ? [gx, gy] : waypoint(u, gx, gy); u.wt = 6 + u.id % 4; } u.wt--;
  const a = Math.atan2(u.wy - u.y, u.wx - u.x), tr = W.map.t[cellOf(u.x, u.y)];
  u.a = turn(u.a, a, d.cat === 'veh' ? .17 : .4);
  let off = Math.abs(Math.atan2(Math.sin(a - u.a), Math.cos(a - u.a)));
  const sp = d.speed * FACTIONS[G.players[u.o].fac].speed * (!air && (tr === T.ROAD || tr === T.BRIDGE) ? 1.2 : 1) * DT * (d.cat === 'veh' ? Math.max(.12, 1 - off * .8) : 1), s = Math.min(sp, D);
  const ox = u.x, oy = u.y; shift(u, Math.cos(a) * s, Math.sin(a) * s, air); u.mv = 1;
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
    const r = UNITS[u.k].r, air = UNITS[u.k].cat === 'air'; let fx = 0, fy = 0; u.near = 0;
    near(u.x, u.y, r + 18, v => { if (v === u || (UNITS[v.k].cat === 'air') !== air) return; const m = r + UNITS[v.k].r + 1, dx = u.x - v.x, dy = u.y - v.y, d = Math.hypot(dx, dy); if (d < m) { if (!v.mv) u.near = 1; const p = (m - d) * (u.mv && !v.mv ? .12 : v.mv && !u.mv ? .35 : .25); if (d < .1) { fx += (u.id % 3) - 1; fy += (u.id % 2) - .5; } else { fx += dx / d * p; fy += dy / d * p; } } });
    const L = Math.hypot(fx, fy); if (L > 3) { fx *= 3 / L; fy *= 3 / L; } if (L > .05) shift(u, fx, fy, air); else if (!air && blocked(u.x, u.y)) shift(u, 0, 0, false);
  }
}
function stepBld(b) {
  const d = BLDS[b.k], p = G.players[b.o];
  if (b.done < 1) { b.done = Math.min(1, b.done + DT / d.time); b.hp = Math.min(b.max, b.hp + b.max * .85 * DT / d.time); if (b.done >= 1) { W.ev.push({ t: 'built', o: b.o, k: b.k, x: b.x, y: b.y }); economy(); } return; }
  if (b.rep) { if (b.hp >= b.max) b.rep = false; else if (p.money >= 5 * DT) { p.money -= 6 * DT; b.hp = Math.min(b.max, b.hp + 26 * DT); } }
  if (!d.dmg) return;
  b.cd -= DT; let t = b.tg && get(b.tg); const R = rangeOf(b);
  if (!t || t.hp <= 0 || gap(b, t) > R) { b.tg = (G.tick + b.id) % 6 === 0 ? acquire(b, R) : 0; t = b.tg && get(b.tg); }
  if (t) { const a = Math.atan2(t.y - b.y, t.x - b.x); b.t = turn(b.t, a, .25); if (b.cd <= 0 && Math.abs(turn(b.t, a, .01) - b.t) < .02) fire(b, t, d); }
}

// ---------- القتال ----------
function fire(e, t, d) {
  e.cd = d.cd * (.92 + Math.random() * .16); const w = wpn(e), L = isB(e) ? 16 : d.r + 6, vet = e.kills >= 8 ? 1.5 : e.kills >= 3 ? 1.25 : 1;
  const salvo = e.k === 'arty' && G.players[e.o].fac === 'su' ? 4 : 1, x = e.x + Math.cos(e.t) * L, y = e.y + Math.sin(e.t) * L;
  W.ev.push({ t: 'shot', w, x, y, a: e.t, k: e.k });
  for (let i = 0; i < salvo; i++) {
    const sp = { bullet: 900, tower: 800, shell: 620, rocket: 380, blast: 300 }[w], j = salvo > 1 ? 34 : 0, tx = t.x + (Math.random() - .5) * j * 2, ty = t.y + (Math.random() - .5) * j * 2;
    W.projs.push({ w, x, y, sx: x, sy: y, tx, ty, id: w === 'blast' ? 0 : t.id, src: e.id, o: e.o, dmg: d.dmg * vet / salvo * (salvo > 1 ? 1.15 : 1), sp, spl: d.splash, wait: i * .14, k: e.k, prog: 0 });
  }
}
function stepProjs() {
  W.projs = W.projs.filter(p => {
    if (p.wait > 0) { p.wait -= DT; return true; }
    const t = p.id && get(p.id); if (t) { p.tx = t.x; p.ty = t.y; }
    const L = Math.hypot(p.tx - p.x, p.ty - p.y), s = p.sp * DT; p.ox = p.x; p.oy = p.y;
    if (L > s) { p.x += (p.tx - p.x) / L * s; p.y += (p.ty - p.y) / L * s; const all = Math.hypot(p.tx - p.sx, p.ty - p.sy) || 1; p.prog = 1 - (L - s) / all; return true; }
    W.ev.push({ t: 'hit', w: p.w, x: p.tx, y: p.ty, big: p.w === 'blast' });
    if (p.spl) { const r = p.spl * TILE; near(p.tx, p.ty, r, u => { const d = Math.hypot(u.x - p.tx, u.y - p.ty); if (d < r && foe(p.o, u.o) && UNITS[u.k].cat !== 'air') hurt(u, p, 1 - d / r * .6); }); for (const b of G.blds) if (b.hp > 0 && foe(p.o, b.o) && gap({ x: p.tx, y: p.ty }, b) < r * .5) hurt(b, p, 1); }
    else if (t && t.hp > 0) hurt(t, p, 1);
    return false;
  });
}
function hurt(t, p, f) {
  t.hp -= p.dmg * f * DMG[p.w][armOf(t)]; const pl = G.players[t.o];
  if (!pl.alert || G.time - pl.alert.t > 1) { pl.alert = { x: t.x, y: t.y, t: G.time, b: isB(t) }; if (t.o === 0) W.ev.push({ t: 'alert', x: t.x, y: t.y, b: isB(t) }); }
  const s = get(p.src);
  if (!isB(t) && UNITS[t.k].dmg && !t.tg && !t.ord && s && s.hp > 0 && canHit(t, s) && dist(t, s) < 13 * TILE) t.tg = s.id;
  if (t.hp <= 0) { if (s) s.kills = (s.kills || 0) + 1; kill(t, p.o); }
}
function kill(e, by, quiet) {
  if (e.dead) return; e.dead = 1; e.hp = 0; W.byId.delete(e.id);
  if (by >= 0) { G.players[by].stats.kills++; G.players[e.o].stats.lost++; }
  W.ev.push({ t: 'die', x: e.x, y: e.y, k: e.k, b: isB(e), w: e.w, h: e.h, o: e.o, quiet });
  if (isB(e)) { G.blds = G.blds.filter(b => b !== e); reblock(); if (e.k === 'hq') eliminate(e.o); economy(); }
}
function eliminate(o) {
  const p = G.players[o]; if (!p.alive) return; p.alive = false; W.ev.push({ t: 'out', o });
  for (const b of G.blds.filter(b => b.o === o)) kill(b, -1); for (const u of G.units) if (u.o === o) kill(u, -1);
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
    let r = 0, c = 0, dep = 0; for (const b of G.blds) if (b.o === p.i && b.done >= 1) { if (b.k === 'hq') { r += INCOME.hq; c += CAP.base; } if (b.k === 'depot') { c += CAP.depot; if (++dep <= 4) r += INCOME.depot; } }
    for (const q of G.points) if (q.o === p.i) r += INCOME.point;
    if (p.ai) r *= LEVELS[G.opt.level].income * (G.opt.ally ? [1, 1, .8, .68][G.opt.foes] : 1);
    p.rate = r; p.cap = Math.min(CAP.max, c); p.pop = 0;
  }
  for (const u of G.units) if (u.hp > 0) G.players[u.o].pop++;
}
function production() {
  for (const p of G.players) {
    if (!p.alive) continue; p.money += p.rate * DT;
    for (const c in p.q) {
      const it = p.q[c][0]; if (!it) continue; const d = UNITS[it.k], fs = G.blds.filter(b => b.o === p.i && b.k === d.need && b.done >= 1); if (!fs.length) continue;
      it.t += DT / d.time * (1 + (fs.length - 1) * .5); if (it.t < 1) continue; it.t = 1; if (p.pop >= p.cap) continue;
      const f = fs.find(b => b.pri) || fs[fs.length - 1], [x, y] = nearestFree(Math.floor(f.x / TILE), f.ty + f.h); p.q[c].shift(); p.pop++; p.stats.made++;
      const u = d.cat === 'air' ? addUnit(p.i, it.k, f.x, f.y) : addUnit(p.i, it.k, (x + .5) * TILE, (y + .5) * TILE);
      if (f.rally) setGoal(u, 'amove', f.rally.x, f.rally.y); else setGoal(u, 'move', (x + .5) * TILE + (u.id % 5 - 2) * 24, (y + 1.6 + u.id % 2) * TILE);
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
  for (const b of G.blds) if (b.o === 0) see(b.x, b.y, b.done < 1 ? 3 : BLDS[b.k].sight);
  for (const q of G.points) if (q.o === 0) see((q.x + .5) * TILE, (q.y + .5) * TILE, 4);
  for (const b of G.blds) if (!b.seen) for (let y = 0; y < b.h && !b.seen; y++) for (let x = 0; x < b.w; x++) if (vis[(b.ty + y) * n + b.tx + x]) { b.seen = true; break; }
}

// ---------- الذكاء الاصطناعي ----------
const PLAN = [['barracks', 1], ['depot', 1], ['factory', 1], ['tower', 1], ['depot', 2], ['radar', 1], ['tower', 2], ['helipad', 1], ['depot', 3], ['factory', 2], ['tower', 4], ['barracks', 2], ['depot', 4], ['tower', 6]];
function aiThink(p) {
  const L = LEVELS[G.opt.level], M = p.mind, own = G.blds.filter(b => b.o === p.i), us = G.units.filter(u => u.o === p.i && u.hp > 0), hq = own.find(b => b.k === 'hq'); if (!hq) return;
  const cnt = k => own.filter(b => b.k === k).length;
  for (const b of own) if (b.done >= 1 && b.hp < b.max * .7 && p.money > 200) b.rep = true;
  const next = PLAN.find(([k, n]) => cnt(k) < n && !lockOf(p.i, k)); let saving = 0;
  if (next && building(p.i) < 1) { const c = BLDS[next[0]].cost; if (p.money >= c) aiPlace(p, next[0], hq); else if (us.length >= 5) saving = c * .6; }
  // تدريب الوحدات
  const n = k => us.filter(u => u.k === k).length + p.q[UNITS[k].cat].filter(q => q.k === k).length, buy = k => { if (p.money - saving >= costOf(p, k)) enqueue(p.i, k); };
  const lim = G.opt.level === 'hard' ? 3 : 2;
  if (p.q.inf.length < lim && n('rifle') + n('at') < 16) buy(n('rifle') <= n('at') * 1.5 ? 'rifle' : 'at');
  if (p.q.veh.length < lim) buy(n('scout') < 2 ? 'scout' : n('tank') > 3 && !n('repair') ? 'repair' : hasB(p.i, 'radar') && n('arty') < n('tank') * .35 ? 'arty' : 'tank');
  if (p.q.air.length < 1 && hasB(p.i, 'helipad') && n('heli') < 5) buy('heli');
  // الدفاع عن القاعدة
  const free = us.filter(u => UNITS[u.k].dmg && !u.atk);
  if (p.alert && p.alert.b && G.time - p.alert.t < 5) { const d = free.filter(u => !u.tg && dist(u, p.alert) < 34 * TILE); if (d.length) order(d.map(u => u.id), 'amove', p.alert.x, p.alert.y); }
  // احتلال نقاط الإمداد
  const idle = free.filter(u => !u.ord && !u.tg && ['rifle', 'scout'].includes(u.k));
  const goals = G.points.map((q, i) => ({ q, i, x: (q.x + .5) * TILE, y: (q.y + .5) * TILE })).filter(g => (g.q.o < 0 || foe(p.i, g.q.o)) && !(M.sent[g.i] > G.time)).sort((a, b) => dist(a, hq) - dist(b, hq));
  for (const g of goals.slice(0, 2)) { const u = idle.sort((a, b) => dist(a, g) - dist(b, g)).shift(); if (!u) break; M.sent[g.i] = G.time + 30; order([u.id], 'amove', g.x, g.y); }
  // الهجوم على موجات
  const foes = G.blds.filter(b => foe(p.i, b.o)); if (!foes.length) return;
  const closest = c => foes.reduce((m, b) => { const s = dist(b, c) + (b.k === 'tower' ? 150 : 0); return s < m.s ? { s, b } : m; }, { s: 1e9 }).b;
  if (G.time > M.atkAt && free.length >= M.wave) { const g = free.filter(u => u.k !== 'scout' || free.length > 14), t = closest(hq); for (const u of g) u.atk = 1; order(g.map(u => u.id), 'amove', t.x, t.y); M.wave = Math.min(M.wave + 3, 28); M.atkAt = G.time + 55; }
  const lost = us.filter(u => u.atk && !u.ord && !u.tg); if (lost.length) { const t = closest(lost[0]); order(lost.map(u => u.id), 'amove', t.x, t.y); }
}
function aiPlace(p, k, hq) {
  const c = W.n / 2, out = k === 'tower' || k === 'depot' && Math.random() < .3; let best = null, bs = 1e9;
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * 6.283, r = 3 + Math.random() * 8, tx = Math.round(hq.x / TILE + Math.cos(a) * r - BLDS[k].w / 2), ty = Math.round(hq.y / TILE + Math.sin(a) * r - BLDS[k].h / 2);
    if (!canPlace(p.i, k, tx, ty, 1)) continue; const dc = Math.hypot(tx - c, ty - c), s = (out ? dc : r - dc * .15) + Math.random() * 3; if (s < bs) { bs = s; best = [tx, ty]; }
  }
  if (best) placeBld(p.i, k, best[0], best[1]);
}

if (typeof module !== 'undefined') module.exports = { newGame, step, saveGame, loadGame, order, enqueue, placeBld, field, get G() { return G; }, get W() { return W; } };
