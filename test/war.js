// مباريات كاملة بين لاعبين آليين لقياس تكافؤ الجيشين. التشغيل: node test/war.js [عدد] [المستوى]
require('../js/data.js'); require('../js/maps.js'); const S = require('../js/sim.js');
const N = +process.argv[2] || 12, level = process.argv[3] || 'normal'; let w = { us: 0, su: 0, draw: 0 }, T = 0; const inc = { us: 0, su: 0 }, made = { us: 0, su: 0 };
for (let i = 0; i < N; i++) {
  const fac = i % 2 ? 'us' : 'su'; S.newGame({ map: MAPS[(i >> 1) % MAPS.length].id, size: process.argv[4] || 'm', foes: 1, fac, level, ally: true, funds: 1500 });
  const G = S.G, p = G.players[0]; p.ai = true; p.mind = { next: 1, wave: LEVELS[level].wave, atkAt: LEVELS[level].first, sent: {} };
  while (!G.over && G.time < 1500) { S.step(); S.W.ev.length = 0; }
  if (!G.over) w.draw++; else w[G.over === 'win' ? fac : G.players[1].fac]++; T += G.time; for (const q of G.players) { inc[q.fac] += q.stats.mined / G.time * 60; made[q.fac] += q.stats.made; }
}
console.log(level, 'فوز الأمريكيين', w.us, 'السوفييت', w.su, 'بلا حسم', w.draw, '| متوسط المدة', Math.round(T / N) + 'ث | تعدين/دقيقة', Math.round(inc.us / N), Math.round(inc.su / N), '| وحدات', Math.round(made.us / N), Math.round(made.su / N));
