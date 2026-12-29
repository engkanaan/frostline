// اللعب مع الأصدقاء: غرفة برمز، واتصال مباشر بين المتصفحات (WebRTC).
// خادم PeerJS العام يعرّف الأجهزة ببعضها فقط، ثم تنتقل الأوامر مباشرة. المضيف يرتّب الأوامر، وكل جهاز يحاكي المعركة نفسها بنفسه.
const Wire = {
  url: 'wss://0.peerjs.com/peerjs',
  ice: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }],
  rid(n) { const A = 'abcdefghjkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => A[x % A.length]).join(''); },
  // خادم التعارف. نبضه من العامل الخلفي، لأن المتصفح يبطّئ مؤقتات الصفحة المخفية فيسقط الخادم غرفة من ذهب ليرسل الرابط
  ticks: new Set(),
  signal(id, on) {
    const token = this.rid(10); let ws = null, dead = false, tries = 0, beat = 0, next = 0, born = 0; const end = w => { dead = true; this.ticks.delete(tick); try { ws.close(); } catch {} if (w) on.fail(w); };
    const go = () => {
      if (dead) return; next = 0; born = Date.now(); let s; try { s = ws = new WebSocket(`${this.url}?key=peerjs&id=${id}&token=${token}&version=1.5.4`); } catch { return end('net'); }
      s.onmessage = e => { if (s !== ws || dead) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { tries = 0; born = 0; on.open(); } else if (m.type === 'ID-TAKEN') end('taken'); else if (m.type === 'ERROR' || m.type === 'INVALID-KEY') s.close(); else on.msg(m); };
      s.onclose = () => { if (s !== ws || dead) return; ws = null; if (on.down) on.down(); if (++tries > 6) { on.fail('net'); if (dead) return; } next = Date.now() + Math.min(12000, 600 * 2 ** tries); };
    }, tick = now => { if (next && now >= next) go(); else if (ws && ws.readyState === 1 && now - beat > 5000) { beat = now; ws.send('{"type":"HEARTBEAT"}'); } else if (ws && born && now - born > 12000) { const s = ws; born = 0; s.close(); s.onclose(); } };
    this.ticks.add(tick); go();
    return { send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }, close() { end(); }, kick() { if (next) go(); } };
  },
  // اتصال واحد بين جهازين. الرسائل الكبيرة تُقطّع. خادم PeerJS يفحص شكل الرسالة ويقطع من يخالف مكتبته، فالحقول هنا كحقولها تمامًا
  link(sig, dst) {
    const pc = new RTCPeerConnection({ iceServers: this.ice }), L = { pc, open: false, last: Date.now(), onopen() {}, onmsg() {}, onclose() {} }, wait = []; let ch = null, part = '', remote = false, shut = false, cid = 'dc_' + this.rid(11); const tell = (type, p) => sig.send({ type, payload: { ...p, type: 'data', connectionId: cid }, dst });
    L.send = m => { if (!ch || ch.readyState !== 'open') return; const s = typeof m === 'string' ? m : JSON.stringify(m); try { for (let i = 0; i < s.length; i += 14000) ch.send((i + 14000 < s.length ? '+' : '.') + s.slice(i, i + 14000)); } catch { L.close(); } };
    L.close = quiet => { if (shut) return; shut = true; L.open = false; clearInterval(beat); setTimeout(() => { try { pc.close(); } catch {} }, 300); if (!quiet) L.onclose(); };
    const beat = setInterval(() => { if (!L.open) return; L.send('{"t":"i"}'); if (Date.now() - L.last > 12000) L.close(); }, 2000);
    const use = c => { ch = c; const ready = () => { if (L.open) return; L.open = true; L.last = Date.now(); L.onopen(); }; ch.onopen = ready; if (ch.readyState === 'open') setTimeout(ready); ch.onclose = () => L.close(); ch.onmessage = e => { L.last = Date.now(); if (typeof e.data !== 'string') return; part += e.data.slice(1); if (part.length > 3e6) return L.close(); if (e.data[0] === '+') return; let m; try { m = JSON.parse(part); } catch { m = null; } part = ''; if (m && m.t !== 'i') L.onmsg(m); }; };
    pc.ondatachannel = e => use(e.channel); pc.onicecandidate = e => { if (e.candidate && e.candidate.candidate) tell('CANDIDATE', { candidate: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') L.close(); };
    const flush = () => { remote = true; for (const c of wait.splice(0)) pc.addIceCandidate(c).catch(() => {}); };
    L.offer = async () => { use(pc.createDataChannel('g')); await pc.setLocalDescription(await pc.createOffer()); tell('OFFER', { sdp: { type: 'offer', sdp: pc.localDescription.sdp }, label: cid, reliable: true, serialization: 'binary' }); };
    L.signal = async m => { const p = m.payload || {}, sdp = p.sdp && p.sdp.sdp || p.sdp; try { if (m.type === 'OFFER') { cid = String(p.connectionId || cid); await pc.setRemoteDescription({ type: 'offer', sdp }); flush(); await pc.setLocalDescription(await pc.createAnswer()); tell('ANSWER', { sdp: { type: 'answer', sdp: pc.localDescription.sdp } }); } else if (m.type === 'ANSWER') { await pc.setRemoteDescription({ type: 'answer', sdp }); flush(); } else if (m.type === 'CANDIDATE' && p.candidate) remote ? await pc.addIceCandidate(p.candidate) : wait.push(p.candidate); } catch { if (m.type !== 'CANDIDATE') L.close(); } };
    return L;
  },
};

const Net = {
  state: 'off', host: false, play: false, code: '', me: 0, seats: [], cfg: {}, q: [], cmds: [], hold: null, waiting: 0, down: false, acc: 0, stall: 0, sigs: null, conn: null, prints: new Map(), syncs: 0, ui: {}, id: '',
  // بصمة القواعد: لاعبان بنسختين مختلفتين من اللعبة لا يمكن أن تتطابق معركتهما
  get print() { let h = 7; for (const c of [newGame, step, stepUnit, stepBld, stepMiner, stepPlane, aiThink, hurt, fire, order, exec, production, go, separate, buildMap].map(String).join('').replace(/\r/g, '') + JSON.stringify([UNITS, BLDS, FACTIONS, DMG, LEVELS, RANK, ORE, POWER, WORK])) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; },
  tidy: s => String(s || '').replace(/[<>&"'`\\]/g, '').trim().slice(0, 14) || 'لاعب',
  // ---------- الغرفة ----------
  // رمز المضيف ثابت على جهازه: الرابط الذي أرسله مرة يصلح كل مرة، وتحديث الصفحة يعيد فتح الغرفة نفسها
  mine(c) { try { if (c) localStorage.setItem('frostline.code', c); else return /^[A-Z0-9]{6}$/.test(c = localStorage.getItem('frostline.code')) ? c : ''; } catch {} return ''; },
  flag(v) { try { if (v === undefined) return sessionStorage.getItem('frostline.host') === '1'; v ? sessionStorage.setItem('frostline.host', '1') : sessionStorage.removeItem('frostline.host'); } catch {} return false; },
  create(name, fac, cfg, n = 0) {
    this.leave(); let code = n > 3 ? '' : this.mine(); if (!code) { code = Wire.rid(6).toUpperCase(); if (!n) this.mine(code); }
    Object.assign(this, { state: 'busy', host: true, me: 0, cfg, code, seats: [{ name: this.tidy(name), fac }] }); const links = new Map();
    this.sigs = Wire.signal('frostline-' + this.code.toLowerCase(), {
      open: () => { this.down = false; if (this.state === 'busy') { this.state = 'lobby'; this.flag(true); } this.ui.room(); }, down: () => { this.down = true; this.ui.room(); }, fail: w => { if (this.state === 'busy') w === 'taken' ? this.rt = setTimeout(() => this.create(name, this.seats[0].fac, this.cfg, n + 1), 1500) : this.fail('تعذر الوصول إلى خادم الغرف. تأكد من الإنترنت ثم أعد المحاولة.'); },
      msg: m => { if (!m.src) return; let L = links.get(m.src); if (m.type === 'OFFER') { if (L || links.size > 40) return; L = Wire.link(this.sigs, m.src); links.set(m.src, L); L.onmsg = d => this.greet(L, d); L.gone = L.onclose = () => links.delete(m.src); setTimeout(() => { if (!L.open) L.close(); }, 30000); } if (L) L.signal(m); },
    }); this.ui.room();
  },
  join(code, name, fac) {
    code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 6) { this.ui.note('الرمز 6 حروف وأرقام إنجليزية.'); return; }
    this.leave(); let id = ''; try { const s = JSON.parse(sessionStorage.getItem('frostline.seat')); if (s && s.code === code) id = s.id; } catch {} this.id = id || Wire.rid(16); try { sessionStorage.setItem('frostline.seat', JSON.stringify({ code, id: this.id })); } catch {}
    Object.assign(this, { state: 'busy', host: false, code, name: this.tidy(name), fac, waiting: 0 }); this.dial(); this.ui.room();
  },
  dial() { // الضيف يتصل بالمضيف
    const dst = 'frostline-' + this.code.toLowerCase(), again = this.play; let done = false; if (this.sigs) this.sigs.close(); if (this.conn) this.conn.close(true); this.conn = null;
    const bad = (t, absent) => { // المضيف الحاضر يرد فورًا عبر الخادم. إن لم يصل منه شيء فالغرفة مغلقة، وإن رد ثم تعثر الاتصال فالعلة في الشبكة
      if (done) return; done = true; clearTimeout(T); clearTimeout(H); sig.close(); if (L) L.close(true); if (this.sigs !== sig) return; if (again && this.play) this.redial(); else if (absent || !heard && (L || this.waiting)) this.await(); else this.fail(t); }; let L = null;
    let heard = false; const H = setTimeout(() => { if (L && !heard) bad('', true); }, 10000), T = setTimeout(() => bad(L ? 'لم ينجح الاتصال المباشر بينكما. جرّبا شبكة أخرى، أو نقطة اتصال من الجوال.' : 'تعذر الوصول إلى خادم الغرف. تأكد من الإنترنت ثم أعد المحاولة.'), 25000);
    const sig = this.sigs = Wire.signal('fl-' + Wire.rid(16), { fail: () => bad('تعذر الوصول إلى خادم الغرف. تأكد من الإنترنت ثم أعد المحاولة.'), msg: m => { if (m.type === 'EXPIRE' || m.type === 'LEAVE') bad('', true); else if (L && m.src === dst) { heard = true; L.signal(m); } },
      open: () => { if (L) return; L = this.conn = Wire.link(sig, dst); L.onopen = () => { done = true; clearTimeout(T); clearTimeout(H); sig.close(); L.send({ t: 'hi', v: this.print, id: this.id, name: this.name, fac: this.fac }); }; L.onmsg = m => { if (this.conn === L) this.fromHost(m); }; L.onclose = () => { if (!done) return bad('لم ينجح الاتصال المباشر بينكما. جرّبا شبكة أخرى، أو نقطة اتصال من الجوال.'); if (this.conn !== L) return; this.conn = null; if (this.play && !G.over) { this.lostAt = Date.now(); this.setHold({ why: 'me' }); this.redial(); } else if (this.play) this.fail('انقطع الاتصال بالمضيف.'); else this.await(); }; L.offer(); } });
  },
  // الغرفة غير مفتوحة الآن: ننتظر المضيف ونعيد المحاولة وحدنا بدل رفض الضيف
  await() { if (!this.waiting) this.waiting = Date.now(); if (Date.now() - this.waiting > 18e5) return this.fail('لم تُفتح الغرفة. اتفق مع صديقك على وقت ثم أعد المحاولة.'); Object.assign(this, { state: 'busy', seats: [] }); clearTimeout(this.rt); this.rt = setTimeout(() => { if (this.state === 'busy' && !this.host) this.dial(); }, 1500); this.ui.room(); },
  redial() { if (Date.now() - (this.lostAt || 0) > 120000) return this.fail('لم نستطع العودة إلى المعركة.'); clearTimeout(this.rt); this.rt = setTimeout(() => { if (this.play && !this.conn) this.dial(); }, 2500); },
  fail(t) { const was = this.play; this.leave(); this.ui.note(t); if (was) this.ui.gone(t); },
  leave(soft) { // soft: الصفحة تُحدَّث، والغرفة ستعود
    if (!soft) this.flag(false); if (this.host) this.cast(soft && !this.play ? { t: 'brb' } : { t: 'bye' }); else if (this.conn) this.conn.send({ t: 'bye' });
    clearTimeout(this.rt); const cs = [this.conn, ...this.seats.map(s => s.conn)], sg = this.sigs; Object.assign(this, { state: 'off', play: false, host: false, conn: null, sigs: null, seats: [], q: [], cmds: [], hold: null, waiting: 0, down: false }); for (const c of cs) if (c) c.close(true); if (sg) sg.close(); this.ui.room();
  },
  cast(m) { const s = JSON.stringify(m); for (const p of this.seats) if (p.conn) p.conn.send(s); },
  // المضيف يستقبل قادمًا جديدًا، أو عائدًا بعد انقطاع
  greet(L, m) {
    if (m.t !== 'hi' || L.seat) return; const no = why => { L.send({ t: 'no', why }); setTimeout(() => L.close(true), 500); }; if (m.v !== this.print) return no('ver');
    const old = this.seats.find(s => s.id && s.id === m.id && !s.gone); if (this.play && !G.over) { if (!old) return no('busy'); if (old.conn) old.conn.close(true); } else if (!old && this.seats.length >= 4) return no('full');
    const s = L.seat = old || { id: String(m.id).slice(0, 32) }; if (old && old.conn && old.conn !== L) old.conn.close(true); s.conn = L; if (!old) { s.name = this.tidy(m.name); this.seats.push(s); } if (!old || !this.play) s.fac = ['us', 'su'].includes(m.fac) ? m.fac : 'us';
    L.onmsg = d => this.fromGuest(s, d); L.onclose = () => { if (L.gone) L.gone(); if (s.conn === L) { s.conn = null; this.dropped(s); } };
    if (this.play && !G.over) { s.fresh = true; this.sync(); } else this.lobby();
  },
  setFac(f) { if (this.state !== 'lobby') return; if (this.host) { this.seats[0].fac = f; this.lobby(); } else if (this.conn) { this.fac = f; this.conn.send({ t: 'fac', fac: f }); } },
  setCfg(c) { if (!this.host || this.state !== 'lobby') return; this.cfg = c; this.lobby(); },
  get bots() { const c = this.cfg, room = 4 - this.seats.length; return Math.min(room, Math.max(c.coop ? 1 : 0, c.bots || 0)); },
  lobby() { if (this.host) this.seats.forEach((p, i) => p.conn && p.conn.send({ t: 'lobby', you: i, seats: this.seats.map(s => ({ name: s.name, fac: s.fac })), cfg: this.cfg })); this.ui.room(); },
  start() {
    if (!this.host || this.seats.length < 2) return; const c = this.cfg, seats = this.seats.map((s, i) => ({ name: s.name, fac: s.fac, team: c.coop ? 0 : i, ai: false })); for (let i = this.bots; i > 0; i--) seats.push({ name: '', fac: 'rnd', team: c.coop ? 1 : seats.length, ai: true });
    this.opt = { map: c.map, mode: MODES[c.mode] ? c.mode : 'quick', size: c.size, level: c.level, funds: c.funds, foes: seats.length - 1, ally: !!c.coop, fac: seats[0].fac, seats, rs: Math.random() * 4294967296 | 0 };
    this.seats.forEach((p, i) => { p.at = 0; if (p.conn) p.conn.send({ t: 'start', opt: this.opt, you: i }); }); this.launch(this.opt, 0);
  },
  launch(opt, me, save) { Object.assign(this, { state: 'play', play: true, me, opt, q: [], cmds: [], hold: null, acc: 0, stall: 0, warm: !this.host }); this.prints.clear(); this.ui.start(opt, me, save); },
  back() { // من نهاية المعركة إلى الغرفة
    this.play = false; this.hold = null; this.state = 'lobby'; if (this.host) this.seats = this.seats.filter((s, i) => !i || s.conn); this.lobby();
  },
  // ---------- أثناء المعركة ----------
  send(c) { if (this.host) this.cmds.push([0, JSON.parse(JSON.stringify(c))]); else if (this.conn) this.conn.send({ t: 'c', c }); },
  fromGuest(s, m) {
    const i = this.seats.indexOf(s); if (i < 0) return;
    if (m.t === 'bye') { s.gone = true; const c = s.conn; s.conn = null; if (c) c.close(true); return this.dropped(s); }
    if (m.t === 'fac' && !this.play && ['us', 'su'].includes(m.fac)) { s.fac = m.fac; return this.lobby(); } if (!this.play || G.over) return;
    if (m.t === 'c' && m.c && typeof m.c === 'object' && this.cmds.length < 300 && !(m.c.ids && m.c.ids.length > 400)) this.cmds.push([i, m.c]);
    if (m.t === 'p' && num(m.k)) s.at = m.k; if (m.t === 'hold') this.setHold(m.on ? { why: 'user', by: s.name } : null);
    if (m.t === 'h') { const h = this.prints.get(m.k); if (h !== undefined && h !== m.h) this.want = true; }
  },
  dropped(s) {
    if (!this.play) { this.seats = this.seats.filter(q => q !== s); return this.lobby(); } if (G.over) return; const i = this.seats.indexOf(s); if (!G.players[i].alive) return;
    if (s.gone) { this.cmds.push([i, { a: 'quit' }]); this.ui.toast(`${s.name} انسحب من المعركة`); this.setHold(null); } else this.setHold({ why: 'lost', by: s.name });
  },
  without() { for (const s of this.seats.slice(1)) if (!s.conn && !s.gone) { s.gone = true; this.cmds.push([this.seats.indexOf(s), { a: 'quit' }]); } this.setHold(null); },
  toggleHold(on) { if (this.host) this.setHold(on ? { why: 'user', by: this.seats[0].name } : null); else if (this.conn) this.conn.send({ t: 'hold', on }); },
  setHold(h) { if (this.host) { while (this.play && this.q.length && !G.over) this.one(); const l = this.seats.find((s, i) => i && !s.conn && !s.gone && G.players[i].alive); if (l) h = { why: 'lost', by: l.name }; this.cast({ t: 'held', h }); } this.hold = h; this.ui.hold(h); },
  fromHost(m) {
    if (m.t === 'brb' && !this.play) { const c = this.conn; this.conn = null; if (c) c.close(true); return this.await(); } if (m.t === 'bye') return this.fail('أغلق المضيف الغرفة.'); if (m.t === 'no') return this.fail({ ver: 'نسختك من اللعبة تختلف عن نسخة المضيف. افتحا الرابط نفسه، أو نزّلا الملف نفسه.', full: 'الغرفة ممتلئة: 4 لاعبين كحد أقصى.', busy: 'بدأت المعركة في هذه الغرفة. انتظر نهايتها.' }[m.why] || 'رفض المضيف الدخول.');
    if (m.t === 'lobby' && Array.isArray(m.seats)) { this.seats = m.seats.slice(0, 4).map(s => ({ name: this.tidy(s.name), fac: s.fac === 'su' ? 'su' : 'us' })); this.me = m.you | 0; const c = m.cfg || {}; this.cfg = { map: String(c.map), mode: MODES[c.mode] ? c.mode : 'quick', size: SIZES[c.size] ? c.size : 'm', level: LEVELS[c.level] ? c.level : 'normal', funds: +c.funds || 1500, coop: !!c.coop, bots: c.bots | 0 }; if (!this.play) this.state = 'lobby'; this.waiting = 0; return this.ui.room(); }
    if (m.t === 'start') { const o = m.opt; if (!o || !/^(rnd:\d+|[a-z]+)$/.test(o.map) || JSON.stringify(m).includes('<')) return this.fail('رسالة غير مفهومة من المضيف.'); return this.launch(o, m.you | 0, m.s); }
    if (!this.play) return; if (m.t === 'n') this.q.push({ c: m.c }, {}); if (m.t === 'sync' && !JSON.stringify(m).includes('<')) this.q.push({ s: m.s }); if (m.t === 'held') this.setHold(m.h);
  },
  // المضيف يرسل نسخته كاملة: لعائد بعد انقطاع، أو لتصحيح اختلاف. والمضيف يحمّلها أيضًا ليبقى الجميع متطابقين
  sync() {
    while (this.q.length) this.one(); this.want = false; this.syncs++; const s = JSON.stringify(saveGame()); this.seats.forEach((p, i) => { if (!p.conn) return; p.conn.send(p.fresh ? { t: 'start', opt: this.opt, you: i, s: JSON.parse(s) } : `{"t":"sync","s":${s}}`); p.fresh = false; p.at = G.tick; }); loadGame(JSON.parse(s)); this.prints.clear(); if (this.hold && this.hold.why === 'lost') this.setHold(null); else if (this.hold) this.cast({ t: 'held', h: this.hold });
  },
  one() { // خطوة واحدة من الطابور
    const it = this.q.shift(); if (it.s) { loadGame(it.s); return false; } for (const [o, c] of it.c || []) exec(o, c); step(); this.ui.events(); if (G.tick % 100 === 0) { const h = stateHash(); if (this.host) { this.prints.set(G.tick, h); this.prints.delete(G.tick - 2000); } else if (this.conn) this.conn.send({ t: 'h', k: G.tick, h }); } if (!this.host && G.tick % 10 === 0 && this.conn) this.conn.send({ t: 'p', k: G.tick }); return true;
  },
  // يُستدعى كل إطار. يعيد نسبة الاستيفاء للرسم
  advance(dt) {
    if (G.over) return 1; let n = 0;
    if (this.host) {
      const slow = this.seats.find((s, i) => i && s.conn && G.tick - (s.at || 0) > 120); this.slow = slow ? slow.name : ''; if (this.hold || slow) return clamp(this.acc / DT, 0, 1);
      this.acc = Math.min(this.acc + dt, 2); while (this.acc >= DT && n++ < 40 && !G.over) { if (!this.q.length) { if (this.want) this.sync(); const c = this.cmds.splice(0); this.cast(c.length ? { t: 'n', c } : { t: 'n' }); this.q.push({ c }, {}); } this.one(); this.acc -= DT; }
    } else {
      const L = this.q.length; if (this.warm && L < 4) return 0; this.warm = false; // مخزون صغير يمتص تقطّع الشبكة، والسرعة تتكيف معه
      this.acc += dt * (L < 3 ? .94 : L > 40 ? 8 : L > 7 ? 1 + (L - 7) * .06 : 1); while (this.acc >= DT && n++ < 60 && !G.over) { if (!this.q.length) { this.acc = DT * .999; this.stall += dt; break; } if (this.one()) this.acc -= DT; this.stall = 0; }
    } return clamp(this.acc / DT, 0, 1);
  },
};
// المتصفح يبطّئ الصفحة المخفية؛ عامل خلفي يبقي المعركة مستمرة لصديقك حين تبدّل التبويب
{ let w = null, last = 0; const beat = () => { const now = Date.now(); for (const f of [...Wire.ticks]) f(now); const t = performance.now(), dt = Math.min(1.5, (t - last) / 1000); last = t; if (Net.play && document.hidden) Net.advance(dt); };
  if (typeof document !== 'undefined') { try { w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' }))); w.onmessage = beat; w.onerror = () => { w.onerror = null; setInterval(beat, 250); }; } catch { setInterval(beat, 250); } } }
