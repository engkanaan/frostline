// يتحقق من دورة الطيران: إقلاع، قصف، عودة، تزود، ومن أن الدفاع الجوي يُسقط الطائرات.
const assert = require('assert'); require('../js/data.js'); require('../js/maps.js'); const S = require('../js/sim.js');
S.newGame({ map: 'pine', size: 'm', foes: 1, fac: 'us', level: 'easy', ally: true, funds: 0 }); const { G, W } = S; G.players[1].ai = false;
const hq = o => G.blds.find(b => b.o === o && b.k === 'hq'), mk = (o, k, dx, dy) => { const b = S.addBld(o, k, hq(o).tx + dx, hq(o).ty + dy); b.done = 1; b.hp = b.max; return b; };
const f = mk(0, 'airfield', 4, 0), t = mk(1, 'depot', -3, 0); t.seen = true; const hp0 = t.hp;
const b = Object.assign(S.addUnit(0, 'bomber', f.x, f.y), { land: 1, pad: f.id, ammo: 4 }); let ev = 0, landed = 0;
S.order([b.id], 'atk', 0, 0, t.id);
for (let i = 0; i < 20 * 120 && t.hp > 0; i++) { S.step(); for (const e of W.ev) if (e.t === 'bomb') ev++; W.ev.length = 0; if (ev && b.land) landed = 1; if (i % 200 === 0) console.log((i / 20) + 's', b.x | 0, b.y | 0, 'هدف', t.x, t.y, 'ذخيرة', b.ammo.toFixed(1), 'land', b.land, 'hp', t.hp | 0); }
console.log('قنابل', ev, 'عادت', landed, 'قوة الهدف', hp0, '→', t.hp | 0); assert(ev >= 4 && landed && t.hp < hp0);
mk(1, 'power', 5, 4); for (const [dx, dy] of [[-2, 4], [4, -2]]) mk(1, 'sam', dx, dy); b.ord = null; b.hp = b.max; S.order([b.id], 'atk', 0, 0, hq(1).id); hq(1).seen = true;
for (let i = 0; i < 20 * 90 && b.hp > 0; i++) { S.step(); W.ev.length = 0; } console.log('أسقطها الدفاع الجوي:', b.hp <= 0); assert(b.hp <= 0);
{ // من يصيب الطيران: قائمة محددة، وما عداها لا يصيبه
  const hits = a => Object.keys(UNITS).filter(k => UNITS[k].dmg && DMG[UNITS[k].w][a] > 0).sort().join(); console.log('يصيب الطائرات:', hits('air'), '| يصيب المنطاد:', hits('ship'));
  assert.strictEqual(hits('air'), ['aa', 'caru', 'fighter', 'guided', 'heli', 'quad', 'spider', 'swarm', 'wind', 'boat', 'carrier', 'jet'].sort().join()); assert.strictEqual(hits('ship'), hits('air'));
}
