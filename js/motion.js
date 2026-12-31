// أصوات الحركة المستمرة (مجنزرات، عجلات، مراوح، مظلات) وأجواء المعركة.
// كلها مولّدة بالكود: لا ملفات ولا حقوق لأحد.
const TRACKED = new Set(['tank', 'lynx', 'sniper', 'guided', 'react', 'quad', 'siege', 'arty', 'swarm', 'decoy', 'dome', 'frost', 'mole', 'wind', 'wheel']), HEAVY = { siege: .82, react: .92, wheel: .7, lynx: 1.16, sniper: .95, quad: 1.04, arty: 1.02 };
const Amb = {
  B: null, S: null, at: 0, rate: 22050,
  // ---------- مولّدات الحلقات: كل ما يخرج عن آخر الحلقة يلتف إلى أولها فلا تُسمع وصلة ----------
  make() {
    const r = this.rate, TAU = 6.28318, R = (a = 1) => (Math.random() * 2 - 1) * a, buf = (s, f) => { const n = Math.round(s * r), d = new Float32Array(n); f(d, n); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) d[i] *= .9 / m; const b = Snd.ac.createBuffer(1, n, r); b.getChannelData(0).set(d); return b; };
    const hiss = (n, lo, hi, seed = 1) => { const x = new Float32Array(n), o = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = R(); const a = Math.exp(-TAU * hi / r), b = Math.exp(-TAU * lo / r); let l = 0, l2 = 0, h = 0; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { l = x[i] * (1 - a) + l * a; l2 = l * (1 - a) + l2 * a; h = l2 * (1 - b) + h * b; o[i] = l2 - h; } let m = 0; for (const v of o) m += v * v; m = Math.sqrt(m / n) || 1; for (let i = 0; i < n; i++) o[i] /= m; return o; };
    const hitAt = (d, n, t, len, f) => { const i0 = Math.round(t * r), L = Math.round(len * r); for (let i = 0; i < L; i++) d[(i0 + i) % n] += f(i / r); }, q = (f, s) => Math.round(f * s) / s; // عدد صحيح من الدورات في الحلقة
    const diesel = (s, rpm, lo, hi) => buf(s, (d, n) => { const P = Math.round(rpm * s), cyl = Array.from({ length: 6 }, () => 1 + R(.32)), rum = hiss(n, 40, 210), ex = hiss(n, 250, 1500); for (let k = 0; k < P; k++) { const A = cyl[k % 6] * (1 + R(.1)), f = lo + R(5), p = R(3); hitAt(d, n, k / P * s + R(.0012) + .002, .11, t => A * (.75 * Math.sin(TAU * f * t + p * .1) * Math.exp(-t * 38) + .7 * Math.sin(TAU * hi * t) * Math.exp(-t * 55) + .32 * Math.sin(TAU * hi * 2.3 * t) * Math.exp(-t * 80) + .5 * R() * Math.exp(-t * 130))); } const w = q(rpm * 41, s), w2 = q(rpm * 27, s); for (let i = 0; i < n; i++) { const t = i / r, am = .7 + .3 * Math.sin(TAU * q(rpm / 6, s) * t); d[i] += rum[i] * .13 * am + ex[i] * .17 * am + .025 * Math.sin(TAU * w * t) + .03 * Math.sin(TAU * w2 * t); } });
    const turbine = s => buf(s, (d, n) => { const air = hiss(n, 280, 1900), low = hiss(n, 35, 130), F = [[611, .16], [1223, .11], [1838, .06], [2447, .035], [306, .1]].map(([f, a]) => [q(f, s), a, R(3)]), g = q(27, s); for (let i = 0; i < n; i++) { const t = i / r, wob = Math.sin(TAU * t / s * 2); d[i] = air[i] * .24 + low[i] * .5 * (.75 + .25 * Math.sin(TAU * g * t)) + .22 * Math.sin(TAU * q(54, s) * t + wob * .6); for (const [f, a, p] of F) d[i] += a * Math.sin(TAU * f * t + p + wob * f / 900); } });
    // الجنزير: كل لوح يضرب العجلة ثم الأرض، ومعه صرير متقطع
    const track = (s, n1) => buf(s, (d, n) => { const roll = hiss(n, 90, 700); for (let k = 0; k < n1; k++) { const t0 = k / n1 * s + Math.abs(R(.006)), A = 1 + R(.35), f1 = 1150 + R(260), f2 = 2380 + R(420), f3 = 3650 + R(500); hitAt(d, n, t0, .09, t => A * (.34 * Math.sin(TAU * f1 * t) * Math.exp(-t * 95) + .24 * Math.sin(TAU * f2 * t) * Math.exp(-t * 130) + .13 * Math.sin(TAU * f3 * t) * Math.exp(-t * 170) + .3 * R() * Math.exp(-t * 260))); hitAt(d, n, t0 + .021, .12, t => A * (.6 * Math.sin(TAU * (108 - t * 260) * t) * Math.exp(-t * 42) + .16 * R() * Math.exp(-t * 90))); } for (let i = 0; i < n; i++) d[i] += roll[i] * .09; for (const [t0, f, L] of [[s * .13, 1480, .16], [s * .47, 1730, .11], [s * .78, 1390, .2]]) hitAt(d, n, t0, L, t => { const e = Math.sin(Math.PI * t / L); return .1 * e * e * (Math.sin(TAU * (f * t + 420 * t * t)) + .5 * Math.sin(TAU * 2.01 * (f * t + 420 * t * t))) * (1 + .5 * Math.sin(TAU * 61 * t)); }); });
    const wheels = s => buf(s, (d, n) => { const road = hiss(n, 260, 1300), P = Math.round(46 * s); for (let k = 0; k < P; k++) { const A = 1 + R(.18); hitAt(d, n, k / P * s, .06, t => A * (Math.sin(TAU * 118 * t) * Math.exp(-t * 60) + .3 * Math.sin(TAU * 310 * t) * Math.exp(-t * 90))); } for (let i = 0; i < n; i++) d[i] += road[i] * .22; });
    const rotor = s => buf(s, (d, n) => { const a = hiss(n, 60, 420), b = hiss(n, 500, 2400), w = q(11, s), tw = q(1730, s); for (let i = 0; i < n; i++) { const t = i / r, p = (t * w) % 1, e = Math.exp(-p * 7) * Math.min(1, p * 30); d[i] = a[i] * (.25 + e * 1.3) + b[i] * (.05 + e * .28) + .3 * Math.sin(TAU * q(66, s) * t) * (.3 + e) + .02 * Math.sin(TAU * tw * t); } });
    // أربع مراوح بأطوال موجة متقاربة: الفرق بينها يصنع الخفقان المعروف لطائرة النقل
    const cargo = s => buf(s, (d, n) => { const a = hiss(n, 90, 520), b = hiss(n, 700, 2600); for (let i = 0; i < n; i++) { const t = i / r; let y = 0; for (const [f, g] of [[68, 1], [69.25, .9], [70.5, .95], [67.25, .85]]) { const p = TAU * q(f, s) * t; y += g * (Math.sin(p) + .62 * Math.sin(2 * p + .4) + .4 * Math.sin(3 * p + 1.1) + .22 * Math.sin(5 * p)); } d[i] = y * .3 + a[i] * .4 + b[i] * .09; } });
    const chute = s => buf(s, (d, n) => { const a = hiss(n, 280, 1100), b = hiss(n, 1400, 4200), c = hiss(n, 3, 14); for (let i = 0; i < n; i++) { const t = i / r, g = .65 + .35 * Math.sin(TAU * t / s) , f = Math.max(0, .5 + .5 * c[i]); d[i] = a[i] * g * .7 + b[i] * f * .3 * g; } });
    // محرك يتسارع ثم يهدأ: رد الدبابة على الأمر
    const rev = (turb) => buf(1.5, (d, n) => { let ph = 0, w = 0; const ex = hiss(n, 80, 700); for (let i = 0; i < n; i++) { const t = i / r, up = Math.min(1, t / .45), dn = Math.max(0, (t - .6) / .9), k = Math.sin(up * 1.5708) * (1 - dn * dn), f = 19 + 27 * k, e = Math.min(1, t * 14) * Math.pow(1 - t / 1.5, .7); ph += f / r; const p = ph % 1; w += TAU * ((turb ? 380 : 900) + (turb ? 900 : 600) * k) / r; d[i] = e * ((turb ? .5 : 1) * (Math.sin(TAU * 78 * p / f) * Math.exp(-p * 3.6) + .4 * Math.sin(TAU * 170 * p / f) * Math.exp(-p * 6)) + ex[i] * (.12 + .3 * k) + (turb ? .3 : .05) * Math.sin(w) + (turb ? .13 : 0) * Math.sin(w * 2.01)); } });
    this.B = { su: diesel(3, 25, 98, 236), us: turbine(3), trk: track(2.4, 31), whl: wheels(2), rot: rotor(2), cargo: cargo(4), chute: chute(3), revsu: rev(false), revus: rev(true) };
  },
  slot(...k) { const A = Snd.ac, p = A.createStereoPanner ? A.createStereoPanner() : A.createGain(); p.connect(Snd.out); const L = k.map(() => { const g = A.createGain(); g.gain.value = 0; g.connect(p); return { g, s: null, k: '' }; }); return { p, L, id: 0, mv: 0 }; },
  set(S, i, k, vol, rate) { // يبدّل الحلقة عند الحاجة ويقرّب الشدة والسرعة بنعومة
    const A = Snd.ac, c = S.L[i], t = A.currentTime; if (k && c.k !== k && (vol > .004 || !c.s)) { if (c.s) c.s.stop(t + .05); c.s = A.createBufferSource(); c.s.buffer = this.B[k]; c.s.loop = true; c.s.connect(c.g); c.s.start(t, Math.random() * this.B[k].duration); c.k = k; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(0, t); }
    c.g.gain.setTargetAtTime(vol, t, vol > c.g.gain.value ? .16 : .3); if (c.s && rate) c.s.playbackRate.setTargetAtTime(rate, t, .25);
  },
  quiet() { if (this.S) for (const S of [...this.S.v, this.S.air, this.S.cargo, this.S.chute]) S.L.forEach((_, i) => this.set(S, i, '', 0)); },
  tick(on) {
    const A = Snd.ac, now = performance.now(); if (!A || A.state !== 'running' || now - this.at < 85) return; this.at = now; if (!this.B) { this.make(); this.S = { v: [0, 1, 2].map(() => this.slot('e', 't')), air: this.slot('r'), cargo: this.slot('c'), chute: this.slot('w') }; }
    if (!on || !Snd.mode) return this.quiet();
    const V = [], used = new Set(this.S.v.map(s => s.id)); let air = null, cg = null, ch = null, moving = 0;
    for (const u of G.units) {
      const D = UNITS[u.k]; if (u.hp <= 0 || u.fake || D.cat === 'sea' && u.k !== 'hover' || D.cat === 'inf' && !(u.para > 0) || u.o !== ME && !isVis(u.x, u.y)) continue; const [v, pan] = Snd.where(u.x, u.y); if (v < .04) continue;
      if (u.para > 0) { if (!ch || v > ch.v) ch = { v, pan }; } else if (D.cargo) { if (!cg || v > cg.v) cg = { v, pan }; } else if (['heli', 'hauler'].includes(u.k)) { if (!u.land && (!air || v > air.v)) air = { v, pan, mv: u.mv }; } else if (D.cat === 'veh' && !D.leg && !(u.dn >= 1)) { const m = u.mv ? 1 : 0; moving += m * v; V.push({ u, v, pan, m, s: v * (m ? 1 : .4) + (used.has(u.id) ? .12 : 0) }); }
    }
    V.sort((a, b) => b.s - a.s); const top = V.slice(0, 3), mass = 1 + Math.min(.7, Math.max(0, moving - 3) * .12);
    for (const S of this.S.v) if (S.id && !top.some(q => q.u.id === S.id)) S.id = 0;
    for (const q of top) if (!this.S.v.some(S => S.id === q.u.id)) { const S = this.S.v.find(S => !S.id); S.id = q.u.id; S.mv = q.m; }
    for (const S of this.S.v) { const q = top.find(q => q.u.id === S.id); if (!q) { this.set(S, 0, '', 0); this.set(S, 1, '', 0); continue; } const { u, v, pan, m } = q, t = TRACKED.has(u.k), h = HEAVY[u.k] || 1, j = 1 + (u.id % 7 - 3) * .018, su = G.players[u.o].fac === 'su'; if (S.p.pan) S.p.pan.setTargetAtTime(pan, A.currentTime, .1);
      this.set(S, 0, t ? su ? 'su' : 'us' : 'whl', v * mass * (t ? m ? .46 : S.still < 40 ? .14 : .05 : m ? .2 : 0), (m ? 1.06 : .62) * h * j); this.set(S, 1, 'trk', t && m ? v * mass * .34 : 0, clamp(UNITS[u.k].speed / 62, .7, 1.4) * j); if (m && !S.mv && t) Snd.play('clank', u.x, u.y); S.mv = m; S.still = m ? 0 : (S.still || 0) + 1; }
    const one = (S, k, q, g, rate = 1) => { if (q && S.p.pan) S.p.pan.setTargetAtTime(q.pan, A.currentTime, .1); this.set(S, 0, k, q ? q.v * g : 0, rate); };
    one(this.S.air, 'rot', air, .3, air && air.mv ? 1.06 : 1); one(this.S.cargo, 'cargo', cg, .62, cg ? .94 + cg.v * .1 : 1); one(this.S.chute, 'chute', ch, .3);
  },
};
// موضع الصوت: الشدة تخفت كلما ابتعد عن مركز الشاشة، والجهة من مكانه عليها
Snd.where = (x, y) => { const p = toWorld(R.w / 2, R.h / 2), d = Math.hypot(p.x - x, p.y - y); if (typeof G3 !== 'undefined' && G3) { const v = clamp(1.25 - d / (GL3.want.d * TILE * 1.6), 0, 1), s = GL3.at2(x, y); return [v * clamp(1.25 - GL3.want.d / 90, .6, 1), s[2] > .2 ? clamp((s[0] / R.w - .5) * 1.5, -.8, .8) : 0]; } const q = R.cam.z / Math.max(R.w, R.h); return [clamp(1.25 - d * q * 1.5, 0, 1), clamp((x - p.x) * q * 1.6, -.8, .8)]; };
Snd.buf = function (k, bus, now, g = 1, rate = 1) { if (!Amb.B) return; const s = this.ac.createBufferSource(), a = this.ac.createGain(); s.buffer = Amb.B[k]; s.playbackRate.value = rate; a.gain.value = g; s.connect(a).connect(bus); s.start(now); };

// ---------- المظليون ----------
// إنزال واحد: جرس الباب، ثم صيحة القفز، ثم حبال ومظلات، ثم أقدام على الأرض وصيحة التقدم
const Para = {
  t: -99, land: -99, say(e, kind, near) { const u = G.units.find(u => u.o === e.o && Math.abs(u.x - e.x) < 3 && Math.abs(u.y - e.y) < 3), L = CRY[kind], i = Math.random() * L.length | 0; if (!u) return; if (e.o === ME && R.says.length < 4) R.says.push({ id: u.id, x: u.x, y: u.y, s: L[i], l: 2 }); if (e.o === ME && !Snd.shout(kind, e.x, e.y, u.id, G.players[e.o].fac === 'su', i)) Snd.play('yell', e.x, e.y, u.id); },
  jump(e) { const n = R.time; if (n - this.t > 6) { Snd.play('golight', e.x, e.y); setTimeout(() => { if (G) this.say(e, 'jump'); }, 420); } this.t = n; Snd.play('jump', e.x, e.y); },
  down(e) { const n = R.time; Snd.play('bootsdown', e.x, e.y); if (n - this.land > 8) setTimeout(() => { if (G) this.say(e, 'landed'); }, 700); this.land = n; },
};

// ---------- أجواء المعركة ----------
// لا ألحان: ريح خفيفة وأمواج حسب الخريطة، وطبول منخفضة يصنعها القتال نفسه. تدخل مع إطلاق النار، تشتد معه، وتسكت بعده
const Mus = {
  on: true, heat: 0, lvl: 0, G: null, B: null, t: 0, i: 0,
  begin() { this.heat = this.lvl = 0; },
  stop() { this.heat = this.lvl = 0; if (this.G) for (const k of ['wind', 'sea', 'drum']) this.G[k].gain.setTargetAtTime(0, Snd.ac.currentTime, .15); },
  shot() { this.heat = Math.min(90, this.heat + 1); },
  make() {
    const A = Snd.ac, r = 22050, TAU = 6.28318, mk = (s, f) => { const n = Math.round(s * r), b = A.createBuffer(1, n, r), d = b.getChannelData(0); f(d, n); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) d[i] *= .9 / m; return b; }, R = () => Math.random() * 2 - 1;
    // ضجيج يمر بمرشّح تتحرك نغمته ببطء. دورتان على الحلقة، والثانية تُحفظ، فلا تُسمع وصلة
    const air = (d, n, f0, f1, gust, turns) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = R(); let l = 0, b = 0; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const p = i / n * TAU, w = .5 + .25 * Math.sin(p * turns) + .25 * Math.sin(p * (turns + 1) + 1.7), f = 2 * Math.sin(Math.PI * (f0 + (f1 - f0) * w) / r), h = x[i] - l - .5 * b; b += f * h; l += f * b; d[i] = b * (1 - gust + gust * w * w); } };
    const drum = (f, q, slap) => mk(1.3, (d, n) => { let p = 0, l = 0; for (let i = 0; i < n; i++) { const t = i / r; p += TAU * f * (1 + .7 * Math.exp(-t * 30)) / r; l += (R() - l) * .12; d[i] = Math.sin(p) * Math.exp(-t * q) + .42 * Math.sin(p * 1.59 + .4) * Math.exp(-t * q * 1.9) + .2 * Math.sin(p * 2.3) * Math.exp(-t * q * 2.6) + l * slap * Math.exp(-t * 45); } d.forEach((v, i) => { if (i > n - 2000) d[i] = v * (n - i) / 2000; }); });
    this.B = { wind: mk(17, (d, n) => air(d, n, 170, 620, .8, 2)), sea: mk(13, (d, n) => air(d, n, 260, 1300, .92, 1)), big: drum(82, 4.6, 2.4), mid: drum(122, 7, 3), rim: drum(230, 17, 3.8) };
    const o = this.G = {}; for (const k of ['wind', 'sea', 'drum']) { o[k] = A.createGain(); o[k].gain.value = 0; o[k].connect(Snd.out); } for (const k of ['wind', 'sea']) { const s = A.createBufferSource(); s.buffer = this.B[k]; s.loop = true; s.connect(o[k]); s.start(); }
  },
  hit(k, t, v) { const A = Snd.ac, s = A.createBufferSource(), g = A.createGain(); s.buffer = this.B[k]; s.playbackRate.value = .97 + Math.random() * .06; g.gain.value = v * (.88 + Math.random() * .2); s.connect(g).connect(this.G.drum); s.start(t + Math.random() * .008); },
  tick(dt, on) {
    this.heat *= Math.exp(-dt / 7); const A = Snd.ac; if (!A || A.state !== 'running') return; if (!this.G) this.make(); const ok = on && this.on && Snd.mode > 0, now = A.currentTime, m = W.map || {};
    let talk = false; try { talk = Snd.clip && !Snd.clip.paused && !Snd.clip.ended || speechSynthesis.speaking; } catch {}
    const to = ok ? clamp((this.heat - 5) / 38, 0, 1) : 0; this.lvl += (to - this.lvl) * Math.min(1, dt * (to > this.lvl ? .9 : .4));
    this.G.wind.gain.setTargetAtTime(ok ? m.snow ? .085 : .04 : 0, now, .8); this.G.sea.gain.setTargetAtTime(ok && m.sea ? .05 : 0, now, .8); this.G.drum.gain.setTargetAtTime(ok && this.lvl > .03 ? (.07 + .12 * this.lvl) * (talk ? .45 : 1) : 0, now, .3);
    // ثمانيات بسرعة 92. كلما اشتد القتال امتلأ الإيقاع
    const step = 60 / 92 / 2; if (this.t < now) { this.t = now + .06; this.i = 0; } while (this.t < now + .22) { const L = this.lvl, k = this.i % 16; if (L > .03) { if (k === 0 || k === 8) this.hit('big', this.t, 1); if (k === 3 || k === 11 && L > .2) this.hit('big', this.t, .55); if (L > .28 && (k === 6 || k === 14)) this.hit('mid', this.t, .75); if (L > .45 && (k === 4 || k === 12)) this.hit('mid', this.t, .5); if (L > .6 && k % 2) this.hit('rim', this.t, k === 15 || k === 7 ? .4 : .22); if (L > .75 && k > 12) { this.hit('mid', this.t, .5 + (k - 13) * .15); this.hit('mid', this.t + step / 2, .45); } } this.i++; this.t += step; }
  },
};
