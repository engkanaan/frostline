// دراسة التوازن: مواجهات متكررة بميزانية متساوية على أرض مفتوحة. التشغيل: node test/balance.js
require('../js/data.js'); require('../js/maps.js'); const S = require('../js/sim.js');
const N = +process.argv[2] || 24, BUDGET = 4000;
function duel(a, b, cx, cy) { // جيش a أمريكي، b سوفيتي
  const G = S.G, W = S.W; G.units.length = 0; G.trench.length = 0; W.projs = []; const side = (o, ks, dx) => { const ids = [], f = FACTIONS[G.players[o].fac]; for (const k of ks) { const n = Math.max(1, Math.round(BUDGET / ks.length / (UNITS[k].cost * (f[(UNITS[k].tab || UNITS[k].cat) + 'Cost'] || 1)))); for (let i = 0; i < n; i++) { const u = S.addUnit(o, k, cx + dx + Math.sign(dx) * (i / 6 | 0) * 40, cy + (i % 6 - 2.5) * 40 + ids.length % 2 * 8); ids.push(u.id); } } return ids; };
  const A = side(0, a, -330), B = side(1, b, 330); S.order(A, 'amove', cx + 200, cy); S.order(B, 'amove', cx - 200, cy);
  const val = o => G.units.filter(u => u.o === o).reduce((s, u) => s + UNITS[u.k].cost * u.hp / u.max, 0), a0 = val(0), b0 = val(1);
  for (let t = 0; t < 20 * 90; t++) { S.step(); W.vis.fill(1); W.ev.length = 0; if (!G.units.some(u => u.o === 0) || !G.units.some(u => u.o === 1)) break; } return val(0) / a0 - val(1) / b0;
}
S.newGame({ map: 'port', size: 'l', foes: 1, fac: 'us', level: 'easy', ally: true, funds: 0 }); const G = S.G; G.players[1].ai = false; for (const p of G.players) p.money = 0; G.points.length = 0;
G.blds = G.blds.filter(b => b.k === 'hq'); S.W.map.t.fill(0); S.reblock(); const c = S.W.size / 2;
const T1 = [[['tank'], ['tank']], [['tank', 'lynx'], ['tank', 'react']], [['tank', 'lynx'], ['tank', 'quad']], [['sniper', 'guided', 'tank'], ['siege', 'react', 'tank']], [['sniper'], ['siege']], [['sniper'], ['react']], [['guided'], ['react']], [['guided'], ['siege']], [['lynx'], ['quad']], [['lynx'], ['react']], [['rifle'], ['rifle']], [['rifle', 'at'], ['rifle', 'at']], [['at'], ['tank']], [['tank'], ['at']], [['rifle'], ['quad']], [['heli'], ['quad']], [['heli'], ['aa']], [['aa'], ['heli']], [['guided'], ['heli']]];
for (const [a, b] of T1) { let w = 0, m = 0; for (let i = 0; i < N; i++) { const r = duel(a, b, c, c + (i % 3 - 1) * 60); if (r > 0) w++; m += r; } console.log(a.join('+').padEnd(22), 'ضد', b.join('+').padEnd(20), 'فوز الأمريكيين', String(Math.round(w / N * 100)).padStart(3) + '%', 'الفارق', (m / N * 100).toFixed(0)); }
