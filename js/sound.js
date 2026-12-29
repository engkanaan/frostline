// الصوت كله مولّد بالكود: لا ملفات. لكل سلاح طابع، ومع كل مرة اختلاف بسيط كي لا يتكرر الصوت نفسه.
const Snd = {
  mode: 2, ac: null, out: null, nb: null, last: {}, talkAt: 0, // mode: 2 كامل، 1 مؤثرات بلا كلام، 0 صامت
  wake() {
    try {
      if (!this.ac) {
        const A = this.ac = new (window.AudioContext || window.webkitAudioContext)(), c = A.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; this.out = A.createGain(); this.out.gain.value = .9; this.out.connect(c).connect(A.destination);
        this.nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = this.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } this.ac.resume();
    } catch { this.ac = null; }
  },
  gap: { bullet: .06, quad: .05, tower: .06, scout: .06, hit: .09, spark: .08, build: .3, weld: .3, chute: .2, props: 2, shovel: .13, dug: .2, undig: .2, engine: .3, yell: .5, coin: .15, frost: .16, icejet: .16, wind: .17, beam: .17, absorb: .07, crunch: .16, crack: .12, swarm: .2, polar: .16, boat: .07, sonar: .8, splash: .14, scramble: .25 },
  play(k, x, y, id = 0) {
    const A = this.ac; if (!this.mode || !A || A.state !== 'running') return; const now = A.currentTime; if (now - (this.last[k] || -9) < (this.gap[k] || .09)) return;
    let v = 1, pan = 0; if (x !== undefined) { const p = toWorld(R.w / 2, R.h / 2), q = R.cam.z / Math.max(R.w, R.h); v = clamp(1.25 - Math.hypot(p.x - x, p.y - y) * q * 1.5, 0, 1); pan = clamp((x - p.x) * q * 1.6, -.8, .8); if (v < .05) return; }
    this.last[k] = now; const bus = A.createGain(); bus.gain.value = v; if (A.createStereoPanner) { const s = A.createStereoPanner(); s.pan.value = pan; bus.connect(s).connect(this.out); } else bus.connect(this.out);
    const j = (a = .12) => 1 + (Math.random() - .5) * 2 * a;
    const env = (t0, a, at, t) => { const g = A.createGain(); g.gain.setValueAtTime(.0001, now + t0); g.gain.exponentialRampToValueAtTime(a, now + t0 + at); g.gain.exponentialRampToValueAtTime(.0004, now + t0 + t); g.connect(bus); return g; };
    // ضجيج مرشّح: f0→f1 تردد المرشّح، t المدة، a الشدة
    const N = (f0, f1, t, a, t0 = 0, type = 'lowpass', Q = .8, at = .003) => { const s = A.createBufferSource(), f = A.createBiquadFilter(), r = j(); s.buffer = this.nb; s.loop = true; f.type = type; f.Q.value = Q; f.frequency.setValueAtTime(f0 * r, now + t0); f.frequency.exponentialRampToValueAtTime(f1 * r, now + t0 + t); s.connect(f).connect(env(t0, a, at, t)); s.start(now + t0, Math.random() * 1.5); s.stop(now + t0 + t + .02); };
    const O = (f0, f1, t, a, t0 = 0, type = 'sine', at = .004) => { const o = A.createOscillator(), r = j(.05); o.type = type; o.frequency.setValueAtTime(f0 * r, now + t0); o.frequency.exponentialRampToValueAtTime(f1 * r, now + t0 + t); o.connect(env(t0, a, at, t)); o.start(now + t0); o.stop(now + t0 + t + .02); };
    const T = (fs, d, a, type = 'triangle') => fs.forEach((f, i) => { const o = A.createOscillator(); o.type = type; o.frequency.value = f; o.connect(env(i * d, a, .008, d * 1.5)); o.start(now + i * d); o.stop(now + i * d * 1 + d * 1.6); });
    ({
      // أسلحة
      rifle: () => { for (let i = 0; i < 3; i++) { N(3400, 900, .06, .13, i * .075); O(240, 90, .05, .07, i * .075); } }, scout: () => { N(2600, 700, .07, .13); O(190, 80, .06, .09); }, quad: () => { N(1900, 500, .08, .15); O(150, 60, .07, .14); }, tower: () => { N(2200, 420, .11, .17); O(170, 60, .09, .15); },
      tank: () => { O(130, 38, .32, .5); N(1500, 140, .34, .34); N(5200, 2200, .04, .16); }, lynx: () => { O(210, 60, .18, .3); N(2400, 300, .2, .26); }, sniper: () => { N(6500, 1500, .07, .3); O(180, 34, .5, .42); N(900, 120, .75, .16, .05); }, react: () => { O(115, 34, .36, .52); N(1200, 120, .38, .34); }, siege: () => { O(82, 24, .7, .75); N(700, 60, .8, .5); N(2600, 500, .08, .2); },
      artyus: () => { O(95, 28, .55, .6); N(1000, 90, .6, .42); N(300, 90, .9, .12, .2); }, artysu: () => { for (let i = 0; i < 4; i++) { N(700, 3000, .34, .15, i * .14, 'bandpass', 1.4, .05); N(500, 120, .16, .16, i * .14); } }, at: () => { N(1400, 300, .12, .3); N(900, 3200, .42, .13, .05, 'bandpass', 1.6, .04); }, aa: () => { N(1800, 500, .1, .22); N(1500, 5200, .6, .12, .06, 'bandpass', 2.4, .06); },
      guided: () => { N(1100, 250, .14, .3); N(700, 2600, .5, .17, .04, 'bandpass', 1.3, .05); }, heli: () => { N(1300, 3600, .34, .16, 0, 'bandpass', 1.7, .03); N(600, 160, .12, .2); }, caru: () => { N(3000, 800, .06, .14); O(260, 110, .05, .1); }, cars: () => { N(2300, 600, .07, .14); O(170, 70, .06, .1); }, airship: () => { O(1100, 260, .75, .1); N(500, 160, .15, .16); }, fighter: () => { N(2000, 5600, .4, .16, 0, 'bandpass', 2, .03); }, sam: () => { N(800, 200, .2, .32); N(900, 4600, .8, .17, .05, 'bandpass', 1.8, .1); }, bomb: () => { O(1500, 420, .5, .07); },
      // العلوم الخاصة
      swarm: () => { for (let i = 0; i < 6; i++) { O(210 + i * 22, 330 + i * 30, .5, .06, i * .11, 'sawtooth', .06); N(1500, 4200, .16, .08, i * .11, 'bandpass', 2, .02); } }, frost: () => { N(5200, 2600, .22, .1, 0, 'bandpass', .9, .04); N(900, 500, .2, .07); }, icejet: () => { N(4600, 2400, .24, .13, 0, 'bandpass', .9, .04); O(1700, 900, .1, .03, .05, 'triangle'); }, mole: () => { N(700, 1300, .3, .22, 0, 'bandpass', 3, .03); O(95, 70, .3, .18, 0, 'sawtooth', .02); }, wheel: () => { O(105, 30, .45, .6); N(1300, 110, .5, .42); O(108, 30, .4, .4, .09); },
      wind: () => { N(420, 760, .24, .2, 0, 'bandpass', .7, .08); N(2600, 3600, .22, .05, 0, 'bandpass', 2, .06); }, beam: () => { O(420, 470, .22, .07, 0, 'sawtooth', .03); O(843, 940, .22, .05, 0, 'triangle', .03); N(3800, 5200, .2, .03, 0, 'highpass'); }, freeze: () => { T([2093, 2637, 3136], .045, .08); N(6200, 3000, .35, .12, 0, 'highpass'); }, crack: () => { O(1900, 300, .09, .16, 0, 'square'); N(4200, 900, .22, .2); }, sink: () => { N(500, 180, .9, .34, 0, 'lowpass', 1, .06); for (let i = 0; i < 6; i++) O(260 + i * 60, 520 + i * 70, .07, .08, .15 + i * .1); },
      absorb: () => { O(700, 1500, .12, .07, 0, 'triangle'); N(2400, 4800, .08, .04, 0, 'highpass'); }, domeout: () => { O(900, 70, .9, .2, 0, 'sawtooth', .01); for (let i = 0; i < 6; i++) O(2600 - i * 220, 900, .12, .07, i * .05, 'triangle'); }, domeup: () => T([392, 587, 880], .08, .08), zap: () => { O(1500, 200, .1, .12, 0, 'square'); N(3000, 700, .1, .14); }, cast: () => { for (let i = 0; i < 8; i++) O(600 + i * 190, 1500 + i * 120, .12, .05, i * .05, 'triangle'); N(3000, 6000, .5, .05, 0, 'highpass', .8, .1); },
      burrow: () => { N(500, 160, 1.1, .4, 0, 'lowpass', 1, .08); O(64, 38, 1.1, .3, 0, 'sawtooth', .08); }, erupt: () => { O(58, 22, .9, .75); N(900, 60, 1.1, .6); for (let i = 0; i < 7; i++) N(2200, 500, .08, .16, .15 + Math.random() * .7); }, crunch: () => { N(1800, 300, .16, .3); O(320, 80, .14, .22, 0, 'square'); }, stormgo: () => { N(260, 900, 3, .4, 0, 'bandpass', .8, .9); N(1400, 2600, 3, .1, 0, 'bandpass', 2, 1.2); },
      // البحرية
      destroyer: () => { O(105, 32, .5, .6); N(1300, 100, .55, .42); N(4200, 1500, .05, .16); }, boat: () => { N(2400, 700, .07, .13); O(200, 90, .06, .1); }, rail: () => { O(180, 2400, .5, .1, 0, 'sawtooth', .3); N(6800, 900, .5, .34, .5, 'highpass'); O(2600, 60, .7, .34, .5, 'sawtooth'); O(60, 24, .9, .7, .52); }, sub: () => { N(420, 160, .5, .3, 0, 'lowpass', 1, .05); for (let i = 0; i < 6; i++) O(220 + i * 40, 420 + i * 50, .06, .06, .1 + i * .07); }, msub: () => { for (let i = 0; i < 3; i++) { N(500, 2600, .8, .24, .9 + i * .42, 'bandpass', 1.1, .08); O(70, 40, .5, .3, .9 + i * .42); } }, coast: () => { N(700, 200, .22, .34); N(800, 4200, .7, .18, .05, 'bandpass', 1.6, .08); }, polar: () => { N(5000, 2400, .22, .11, 0, 'bandpass', .9, .04); },
      sonar: () => { O(1480, 1440, 1.1, .16, 0, 'sine', .006); O(1480, 1430, .9, .06, .42, 'sine', .01); }, splash: () => { N(900, 2600, .5, .24, 0, 'bandpass', .6, .02); N(420, 140, .5, .26); }, depth: () => { O(220, 120, .12, .16); N(900, 300, .12, .14); }, shipdown: () => { O(74, 20, 1.6, .75); N(900, 50, 1.8, .55); for (let i = 0; i < 5; i++) O(300 - i * 22, 90, .5, .08, .4 + i * .3, 'sawtooth', .05); N(300, 900, 2.2, .16, .6, 'bandpass', .6, .5); }, scramble: () => { N(500, 3600, .8, .18, 0, 'bandpass', .9, .15); }, surface: () => { N(260, 1500, 1.2, .3, 0, 'bandpass', .5, .2); }, horn: () => { for (const f of [92, 116]) O(f, f * .99, .8, .17, 0, 'sawtooth', .06); },
      // إصابات وانفجارات
      hit: () => { N(1300, 130, .3, .3); O(110, 40, .2, .22); }, hitbig: () => { O(70, 24, .7, .65); N(900, 60, .8, .5); N(3200, 900, .1, .16); }, spark: () => N(5200, 2600, .04, .07, 0, 'highpass'), plate: () => { O(1900, 900, .22, .12, 0, 'square'); O(2750, 1500, .16, .07, .01, 'triangle'); N(5000, 1800, .08, .14); }, smoke: () => N(2600, 500, 1.1, .16, 0, 'bandpass', .7, .12),
      boom: () => { O(88, 24, .8, .65); N(1100, 70, .95, .5); for (let i = 0; i < 4; i++) N(2600, 700, .07, .1, .22 + Math.random() * .5); }, collapse: () => { O(60, 20, 1.5, .8); N(800, 45, 1.8, .6); for (let i = 0; i < 9; i++) { N(1700, 300, .14, .17, .2 + Math.random() * 1.2); O(160 * j(.5), 60, .1, .1, .2 + Math.random() * 1.1); } },
      // قاعدة وواجهة
      build: () => { O(980, 700, .07, .1, 0, 'triangle'); N(3400, 1300, .05, .1); }, place: () => { O(120, 48, .22, .4); N(700, 160, .2, .24); T([392, 523], .09, .06); }, ready: () => T([523, 659, 784], .09, .09), unit: () => T([440, 660], .1, .08), coin: () => { T([1318, 1760], .07, .05); N(6200, 4200, .1, .03, 0, 'highpass'); }, fix: () => { for (let i = 0; i < 3; i++) O(1250, 850, .06, .08, i * .1, 'triangle'); }, rally: () => T([587, 784], .07, .08),
      powerdown: () => { O(330, 55, 1.1, .2, 0, 'sawtooth', .02); N(900, 120, 1, .08); }, powerup: () => { O(80, 420, .7, .15, 0, 'sawtooth', .05); T([523, 784], .12, .06); }, door: () => { O(210, 130, .1, .16); N(900, 300, .12, .18, .06); }, pick: () => { for (const t of [0, .16]) { O(2300, 1500, .09, .12, t, 'triangle'); N(4200, 1400, .06, .14, t, 'bandpass', 1.5); } }, shovel: () => { N(3600, 1100, .17, .2, 0, 'bandpass', 1.6, .02); O(165, 70, .1, .2, .15); N(700, 240, .12, .2, .15); N(2400, 700, .26, .1, .3, 'bandpass', .7, .05); }, // نصل يحتك بالتراب، ثم رمية
      dug: () => { for (const t of [0, .17, .3]) { O(120, 48, .15, .34, t); N(640, 160, .17, .26, t); } for (const t of [.52, .64]) { O(2100, 1300, .035, .13, t, 'square'); N(5200, 2600, .04, .15, t, 'highpass'); } }, // أكياس تُرص ثم سحب أقسام البندقية
      // النهوض: أكياس تنزاح ثم خطوات
      undig: () => { N(2600, 900, .28, .16, 0, 'bandpass', .8, .04); for (const t of [.1, .24]) { O(105, 44, .14, .26, t); N(520, 150, .16, .2, t); } for (let i = 0; i < 4; i++) N(900, 300, .06, .16, .42 + i * .13); O(1500, 1100, .03, .07, .36, 'square'); }, jet: () => N(500, 2400, 1.3, .22, 0, 'bandpass', .8, .3),
      click: () => O(620, 520, .04, .07, 0, 'triangle'), no: () => T([196, 147], .1, .1, 'square'), rank: () => T([523, 659, 784, 1047], .08, .1), cap: () => T([392, 523, 659, 784], .1, .09), alert: () => T([466, 349, 466, 349], .15, .08, 'square'), win: () => T([392, 523, 659, 784, 1047], .16, .12), lose: () => T([392, 349, 294, 220], .24, .12),
      tick: () => T([1175], .07, .14, 'square'), fuse: () => { T([880, 1175], .08, .12, 'square'); N(3000, 1200, .5, .08, .1, 'highpass'); }, mended: () => { for (let i = 0; i < 4; i++) O(1300, 900, .05, .09, i * .07, 'triangle'); T([523, 659, 784], .08, .08); }, deploy: () => { O(70, 46, 1.4, .3, 0, 'sawtooth', .1); N(700, 200, 1.4, .24); for (let i = 0; i < 4; i++) { O(420, 180, .1, .16, .3 + i * .28, 'triangle'); N(2200, 600, .08, .16, .3 + i * .28); } },
      weld: () => { for (let i = 0; i < 6; i++) N(5200, 2600, .035, .1 + Math.random() * .08, i * .05 + Math.random() * .03, 'highpass', .8, .002); O(118, 100, .34, .07, 0, 'sawtooth', .02); N(1800, 2600, .34, .05, 0, 'bandpass', 3, .03); }, chute: () => { N(900, 260, .3, .24, 0, 'bandpass', .7, .05); }, props: () => { O(74, 92, 2.6, .2, 0, 'sawtooth', .7); O(111, 124, 2.6, .1, 0, 'sawtooth', .7); N(320, 520, 2.6, .16, 0, 'lowpass', 1, .8); }, balloon: () => { O(46, 52, 1.6, .3, 0, 'sawtooth', .4); N(180, 240, 1.6, .2, 0, 'lowpass', 1, .4); },
      // استجابة الوحدات
      engine: () => { O(58, 105, .5, .2, 0, 'sawtooth', .08); N(420, 260, .5, .14, 0, 'lowpass', 1, .08); }, rotor: () => { for (let i = 0; i < 7; i++) N(420, 180, .06, .22, i * .075); }, ack: () => this.voice(bus, now, id, 'ack'), ackatk: () => this.voice(bus, now, id, 'atk'), yell: () => this.voice(bus, now, id, 'yell'), cry: () => this.voice(bus, now, id, 'cry'),
    })[k]?.();
  },
  // حنجرة مركّبة: موجة منشار تمر في مرشّحات تشكّل حروف العلة، وطبقة الصوت تختلف من جندي لآخر
  voice(bus, now, id, kind) {
    const A = this.ac, V = { a: [760, 1250], e: [520, 1850], o: [470, 860], u: [340, 780], i: [320, 2250] }, f0 = 112 + (id * 37 % 9) * 8, sy = { ack: [['a', .1, 1.05], ['i', .13, .92]], atk: [['e', .09, 1.15], ['a', .17, 1.25]], yell: [['a', .13, 1.75], ['o', .12, 2], ['a', .3, 1.6]], cry: [['a', .5, 1.95]] }[kind], loud = kind === 'yell' ? .55 : kind === 'cry' ? .4 : .26; let t = now;
    for (const [vw, d, p] of sy) { const o = A.createOscillator(), g = A.createGain(), F = f0 * p; o.type = 'sawtooth'; o.frequency.setValueAtTime(F * .92, t); o.frequency.linearRampToValueAtTime(F * 1.08, t + d * .35); o.frequency.linearRampToValueAtTime(F * (kind === 'cry' ? .6 : .86), t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(loud, t + .025); g.gain.linearRampToValueAtTime(loud * .7, t + d * .7); g.gain.linearRampToValueAtTime(.0001, t + d); g.connect(bus);
      V[vw].concat(2600).forEach((f, i) => { const b = A.createBiquadFilter(), k = A.createGain(); b.type = 'bandpass'; b.frequency.value = f * (1 + (id % 5 - 2) * .025); b.Q.value = i ? 9 : 6; k.gain.value = [1, .6, .22][i]; o.connect(b).connect(k).connect(g); }); const s = A.createBufferSource(), b = A.createBiquadFilter(), k = A.createGain(); s.buffer = this.nb; b.type = 'bandpass'; b.frequency.value = V[vw][1]; b.Q.value = 2; k.gain.value = kind === 'yell' ? .16 : .06; s.connect(b).connect(k).connect(g); s.start(t, Math.random()); s.stop(t + d); o.start(t); o.stop(t + d + .02); t += d + .015; }
  },
  // ---------- ليلى، مذيعة غرفة العمليات ----------
  // تتكلم بصوت عربي نسائي من المتصفح أو الجهاز. لاستخدام تسجيلات حقيقية ضع الملفات في مجلد voice واكتب أسماءها في CLIPS.
  FEM: /zariyah|salma|hoda|la[iy]la|fatima|amina|amany|amal|sana|rana|noura|iman|mouna|reem|aysha|mar[iy]am|female/i, MAN: /naayf|hamed|shakir|ma[gj]e?d|tari[kq]|hamdan|ismael|ali\b|bassel|taim|fahed|rami|omar|jamal|abdullah|moaz|laith|hedi|saleh|\bmale/i,
  q: [], cool: {}, clip: null, tts: null, ttsVoice: '', // نطق المنصة: يعمل حين تُفتح اللعبة في Claude، وبعد أن يختار اللاعب صوتًا
  shout(kind, x, y, id, su, n) { // تسجيل حقيقي لصيحة أو رد إن وُجد؛ يعيد false إن لم يوجد
    const L = Object.keys(CLIPS).filter(k => k.startsWith(`${su ? 'su' : 'us'}_${kind}_`)); if (!L.length || !this.mode) return false; const now = performance.now(); if (now < (this.shAt || 0)) return true; let v = 1; if (x !== undefined) { const p = toWorld(R.w / 2, R.h / 2); v = clamp(1.25 - Math.hypot(p.x - x, p.y - y) * R.cam.z / Math.max(R.w, R.h) * 1.5, 0, 1); if (v < .08) return true; }
    this.shAt = now + 900; const k = L[(n ?? Math.random() * L.length | 0) % L.length], a = new Audio('voice/' + CLIPS[k]); a.volume = v * .9; a.playbackRate = .95 + id % 5 * .025; a.play().catch(() => {}); return true;
  },
  voices() { try { return speechSynthesis.getVoices().filter(v => /^ar/i.test(v.lang)); } catch { return []; } },
  lady() { const v = this.voices(); return v.find(x => this.FEM.test(x.name)) || null; }, // صوت نسائي أو لا كلام
  speak(text, v, pitch, rate = 1.08) { const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.pitch = pitch; u.rate = rate; u.volume = 1; speechSynthesis.speak(u); },
  announce(key, urgent) { // يعيد false إن لم يحن وقت العبارة بعد
    const L = LINES[key], now = performance.now(); if (!L || now < (this.cool[key] || 0)) return false; this.cool[key] = now + L[1] * 1000; if (this.mode < 2) return true;
    try {
      if (CLIPS[key]) { const a = new Audio('voice/' + CLIPS[key]); a.volume = 1; if (urgent && this.clip) this.clip.pause(); this.clip = a; a.play().catch(() => {}); return true; }
      if (this.tts && this.ttsVoice) { if (!urgent && now < (this.ttsAt || 0)) return true; this.ttsAt = now + 2600; this.tts.speak(L[0], { voice: this.ttsVoice, rate: 1.1 }).catch(e => { if (e && e.code === 'rate_limited') this.ttsAt = performance.now() + 15000; if (e && e.code === 'not_granted') this.tts = null; }); return true; }
      const v = this.lady(), S = window.speechSynthesis; if (!v) return true; if (urgent) S.cancel(); else if (S.pending) return true; // لا تتراكم العبارات
      this.speak(L[0], v, 1.12);
    } catch {} return true;
  },
};
const CLIPS = {}; // يملؤها voice/clips.js الذي تكتبه أداة tools/make_voice.mjs
// العبارة، ثم أقل فاصل بالثواني قبل تكرارها
const LINES = {
  built: ['انتهى البناء', 1.5], made: ['الوحدة جاهزة', 3], base: ['المباني تتعرض للهجوم', 12], miner: ['مركبة التعدين تتعرض للهجوم', 12], army: ['قواتنا تحت النار', 40], low: ['الطاقة منخفضة', 8], power: ['عادت الطاقة', 5], poor: ['الموارد لا تكفي', 4],
  brdown: ['دُمّر الجسر', 3], brup: ['أُصلح الجسر', 3], fob: ['القاعدة المتقدمة جاهزة', 3], hqlost: ['سقط المقر الأول، القاعدة المتقدمة تقود الآن', 5],
  oil: ['محطة النفط تعمل لصالحنا', 3], oillost: ['خسرنا محطة نفط', 5], taking: ['مهندس معادٍ يستولي على مبنى', 8], taken: ['استولينا على المبنى', 3], stolen: ['استولى العدو على مبنى', 5],
  drop: ['المظليون جاهزون للإنزال', 5], dropgo: ['طائرة الإنزال في الطريق', 3], ship: ['منطاد معادٍ يقترب', 30], raid: ['مظليون معادون', 20], storm: ['عاصفة القطب جاهزة', 5], stormgo: ['العاصفة قادمة', 3], stormfoe: ['عاصفة صقيع معادية', 12], crate: ['صندوق إمداد يهبط', 20], legend: ['سلاح أسطوري معادٍ في الميدان', 90], domeout: ['انطفأت القبة', 8],
  sonar: ['السونار يرصد غواصة معادية', 14], spotted: ['غواصتنا مكشوفة', 14], last: ['سقط آخر مبنى لدينا', 5], lastfoe: ['لم يبق للخصم إلا جنوده', 5], wiped: ['قُضي على آخر جندي للخصم', 2],
  tech: ['أسلحة جديدة متاحة', 3], point: ['احتللنا نقطة إمداد', 6], lost: ['خسرنا نقطة إمداد', 6], out: ['سقط مقر الخصم', 2], elite: ['لدينا وحدة نخبة', 8], win: ['انتهت المعركة، انتصرنا', 1], lose: ['سقط مقر القيادة', 1], hello: ['أنا ليلى، غرفة العمليات جاهزة', 0],
};
try { speechSynthesis.getVoices(); } catch {} // يبدأ تحميل قائمة الأصوات
// ردود الجنود على الأوامر
const ACK = { ack: ['حاضر سيدي!', 'نحن في الطريق!', 'مفهوم، نتقدم!', 'أوامرك!'], atk: ['إلى الهجوم!', 'الهدف أمامنا!', 'أطلقوا النار!', 'لن ينجوا منا!'] };
// ما يصيح به الجنود تحت الضغط
const CRY = {
  fire: ['إطلاق نار كثيف!', 'احتموا!', 'نحتاج إسنادًا!', 'اخفضوا رؤوسكم!'], many: ['إنهم كثيرون!', 'العدو يطوّقنا!', 'أرسلوا الدعم فورًا!'], low: ['لن نصمد طويلًا!', 'أخرجونا من هنا!', 'لدينا إصابات!'],
  arty: ['قذائف! انبطحوا!', 'مدفعيتهم تصيبنا!'], air: ['غارة جوية!', 'أين الدفاع الجوي؟'], house: ['البيت ينهار علينا!', 'اثبتوا عند النوافذ!'],
};
