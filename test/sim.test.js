// يشغّل مباريات كاملة بلا متصفح للتأكد من سلامة الخرائط والمحرك. التشغيل: node test/sim.test.js
const assert = require('assert');
require('../js/data.js'); require('../js/maps.js');
const S = require('../js/sim.js');
for (const d of MAPS) for (const size of ['s', 'm', 'l']) {
  S.newGame({ map: d.id, size, foes: 3, fac: 'us', level: 'normal', ally: true, funds: 1500 });
  const { G, W } = S, n = W.n, h = G.players.map(p => W.map.starts[p.slot]);
  assert(['gold', 'gem', 'dia'].every(k => G.gold.some(c => c.k === k)), 'معدن ناقص');
  const f = S.field(h[0][0] + 3, h[0][1] + 3 < n ? h[0][1] + 3 : h[0][1] - 3);
  if (!d.sea) for (const q of G.points) assert(f[q.y * n + q.x] < 1e8, `${d.id}: نقطة معزولة ${q.x},${q.y}`);
  if (!d.isle) for (const c of G.gold) assert(f[c.y * n + c.x] < 1e8, `${d.id} ${size}: عرق معزول ${c.x},${c.y}`);
  for (const b of G.blds) if (b.k === 'house') assert(f[(b.ty + b.h) * n + b.tx] < 1e8, `${d.id} ${size}: بيت معزول`);
  if (!d.isle) for (const [x, y] of h.slice(1)) assert([[3, 3], [-3, 3], [3, -3], [-3, -3]].some(([a, b]) => f[(y + b) * n + x + a] < 1e8), d.id + ': قاعدة معزولة');
  console.log(d.id, size, 'n=' + n, 'points=' + G.points.length, 'ore=' + G.gold.length, 'houses=' + G.blds.filter(b => b.k === 'house').length);
}
for (const [map, foes, level, ally] of [['pine', 1, 'easy', true], ['ice', 2, 'normal', true], ['mesa', 3, 'hard', false], ['port', 3, 'normal', true]]) {
  S.newGame({ map, size: 'm', foes, fac: 'su', level, ally, funds: 1500 });
  // خصم آلي بدل اللاعب البشري لاختبار مباراة متكافئة
  const p = S.G.players[0]; p.ai = true; p.mind = { next: 1, wave: 7, atkAt: 150, sent: {} };
  const t0 = Date.now(); let mx = 0; const seen = { rank: 0, enter: 0, dug: 0, bomb: 0 };
  while (!S.G.over && S.G.time < 1800) {
    const a = performance.now(); S.step(); mx = Math.max(mx, performance.now() - a); for (const e of S.W.ev) { if (e.t === 'rank') seen.rank = Math.max(seen.rank, e.r); if (e.t === 'enter') seen.enter++; if (e.t === 'bomb') seen.bomb++; } seen.dug = S.G.trench.length; S.W.ev.length = 0;
    if (S.G.tick % 6000 === 0) { const s = JSON.parse(JSON.stringify(S.saveGame())); S.loadGame(s); }
    for (const u of S.G.units) assert(isFinite(u.x) && isFinite(u.hp), 'NaN');
  }
  const G = S.G; console.log(map, foes, level, 'over=' + G.over, JSON.stringify(seen), 't=' + G.time.toFixed(0) + 's', ((Date.now() - t0) / G.tick).toFixed(2) + 'ms/tick max ' + mx.toFixed(0), G.players.map(p => `${p.fac}:${p.alive ? 'حي' : 'خرج'} made${p.stats.made} k${p.stats.kills} mined${p.stats.mined | 0} pop${p.pop}/${p.cap} $${p.money | 0}+${p.rate.toFixed(0)} b${G.blds.filter(b => b.o === p.i).length}`).join(' | '));
}
