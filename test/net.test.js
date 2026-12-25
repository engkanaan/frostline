// يشغّل المعركة نفسها على «أجهزة» منفصلة ويتأكد أنها متطابقة خطوة بخطوة. التشغيل: node test/net.test.js
const assert = require('assert'); require('../js/data.js'); require('../js/maps.js');
const fresh = () => { const k = require.resolve('../js/sim.js'); delete require.cache[k]; return require(k); };
const seat = (fac, team, ai) => ({ fac, team, ai: !!ai, name: ai ? '' : 'x' });
for (const [name, map, seats, T] of [['صديقان', 'pine', [seat('us', 0), seat('su', 1)], 9000], ['ثلاثة وكمبيوتر', 'isles', [seat('us', 0), seat('su', 1), seat('rnd', 2), seat('rnd', 3, 1)], 9000], ['معًا ضد اثنين', 'capital', [seat('us', 0), seat('su', 0), seat('rnd', 1, 1), seat('rnd', 1, 1)], 14000]]) {
  const H = seats.filter(s => !s.ai).length, S = Array.from({ length: H }, fresh), opt = { map, size: 's', level: 'normal', funds: 3000, foes: seats.length - 1, ally: true, fac: 'us', seats, rs: 12345 };
  S.forEach((s, i) => { s.ME = i; s.newGame(JSON.parse(JSON.stringify(opt))); }); let sent = 0, bad = 0;
  for (let t = 0; t < T; t++) {
    const cmds = []; if (t % 7 === 0) for (let o = 0; o < H; o++) { // أوامر عشوائية من كل لاعب، وبعضها غير صالح عمدًا
      const s = S[o], G = s.G, R = Math.random, own = G.units.filter(u => u.o === o), b = G.blds.filter(b => b.o === o), any = a => a[R() * a.length | 0], hq = b[0]; if (!hq) continue; const q = R();
      if (q < .3) cmds.push([o, { a: 'put', k: any(Object.keys(BLDS)), x: hq.tx + (R() * 14 - 7 | 0), y: hq.ty + (R() * 14 - 7 | 0) }]);
      else if (q < .55) cmds.push([o, { a: 'que', k: any(Object.keys(UNITS)) }]);
      else if (q < .85 && own.length) cmds.push([o, { a: 'ord', ids: own.filter(() => R() < .4).map(u => u.id).concat(any(G.units).id), k: any(['move', 'amove', 'amove', 'stop', 'dig', 'atk', 'enter', 'take']), x: R() * s.W.size, y: R() * s.W.size, id: any([...G.units, ...G.blds]).id }]);
      else cmds.push([o, any([{ a: 'rally', id: any(b).id, x: R() * 900, y: 400 }, { a: 'rep', ids: b.map(x => x.id), on: true }, { a: 'drop', x: R() * 2000, y: R() * 2000 }, { a: 'out', id: any([...own, ...b]).id }, { a: 'sell', id: R() < .1 ? any(b).id : 0 }, { a: 'que', k: 'constructor' }, { a: 'ord', ids: 'x' }, null])]);
    }
    for (const s of S) for (const [o, c] of cmds) { const r = s.exec(o, c && JSON.parse(JSON.stringify(c))); if (s === S[0]) r ? bad++ : sent++; }
    for (const s of S) { s.step(); s.W.ev.length = 0; }
    if (t % 50 === 0) { const h = S.map(s => s.stateHash()); assert(h.every(x => x === h[0]), `${name}: اختلاف عند الخطوة ${t}`); }
    if (t === 4000) { const j = JSON.stringify(S[0].saveGame()); console.log('  حجم نسخة المزامنة', (j.length / 1024 | 0) + 'KB'); S.forEach(s => s.loadGame(JSON.parse(j))); } // انضمام متأخر أو تصحيح
    if (S[0].G.over) break;
  }
  const same = JSON.stringify(S[0].saveGame()); for (const s of S) assert.strictEqual(JSON.stringify(s.saveGame()), same, name + ': الحالة النهائية مختلفة');
  const G = S[0].G; console.log('ok', name, 'خطوات', G.tick, 'أوامر', sent, 'مرفوضة', bad, 'وحدات', G.units.length, 'over', G.over);
  // انسحاب الجميع إلا الأول
  for (let o = 1; o < seats.length; o++) for (const s of S) if (!s.G.over) s.G.players[o].ai ? 0 : s.exec(o, { a: 'quit' }); if (name === 'صديقان') assert(S[0].won() && !S[1].won());
}
