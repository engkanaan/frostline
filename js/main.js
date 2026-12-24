// الواجهة: القائمة، التحكم بالفأرة واللمس ولوحة المفاتيح، لوحة الأوامر، الصوت.
{
const $ = i => document.getElementById(i), el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const store = { get(k) { try { return JSON.parse(localStorage.getItem('frostline.' + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('frostline.' + k) : localStorage.setItem('frostline.' + k, JSON.stringify(v)); } catch {} } };
const opt = Object.assign({ fac: 'us', map: 'pine', foes: 1, ally: true, level: 'normal', funds: 1500 }, store.get('opt'));
const ui = { sel: [], box: null, place: null, ptx: 0, pty: 0, mode: null, tab: 'bld', calm: matchMedia('(prefers-reduced-motion:reduce)').matches };
let running = false, paused = false, speed = 1, acc = 0, last = 0, groups = {}, keys = new Set(), edge = null, sound = store.get('sound') !== false, touchBox = false, uiT = 0, saveT = 0, raf = 0;
const KEYS = [['تحديد وحدة أو مجموعة', 'نقرة، أو سحب مستطيل'], ['تحديد كل النوع نفسه', 'نقرتان'], ['تحريك أو هجوم', 'زر الفأرة الأيمن'], ['تقدّم مع الاشتباك', 'A ثم نقرة'], ['توقف', 'S'], ['كل الجيش', 'E'], ['حفظ مجموعة واستدعاؤها', 'Ctrl+1 ثم 1'], ['تحريك الشاشة', 'الأسهم أو حافة الشاشة'], ['تقريب وإبعاد', 'عجلة الفأرة'], ['العودة إلى المقر', 'المسافة'], ['نقطة تجمع المباني', 'اختر المبنى ثم زر أيمن'], ['على الجوال', 'إصبع للتحريك، إصبعان للتقريب']];

// ---------- القائمة ----------
$('facs').innerHTML = ['us', 'su'].map(f => `<button role="radio" data-v="${f}"><b>${FACTIONS[f].name}</b><span>${FACTIONS[f].trait}</span><i></i></button>`).join('');
$('maps').innerHTML = MAPS.map(m => `<button role="radio" data-v="${m.id}"><div><b>${m.name}</b><span>${m.info}</span></div></button>`).join('');
MAPS.forEach((d, i) => { const m = buildMap(d.id), cv = paintGround(m, 6), c = cv.getContext('2d'); for (const p of m.points) { c.fillStyle = '#10181c'; c.fillRect(p.x * 6 - 4, p.y * 6 - 4, 14, 14); c.fillStyle = '#fff'; c.fillRect(p.x * 6 - 1, p.y * 6 - 1, 8, 8); } for (const [x, y] of m.starts) { circ(c, x * 6 + 3, y * 6 + 3, 17, '#10181c'); circ(c, x * 6 + 3, y * 6 + 3, 13, '#f2c23e'); } $('maps').children[i].prepend(cv); });
const SEG = { foes: [[1, '1'], [2, '2'], [3, '3']], ally: [[true, 'حلفاء ضدك'], [false, 'الكل ضد الكل']], level: Object.entries(LEVELS).map(([k, v]) => [k, v.name]), funds: [[1000, '1000'], [1500, '1500'], [3000, '3000']] };
for (const k in SEG) { $(k).setAttribute('role', 'radiogroup'); $(k).innerHTML = SEG[k].map(([v, t], i) => `<button role="radio" data-i="${i}">${t}</button>`).join(''); $(k).onclick = e => { const b = e.target.closest('button'); if (b) { opt[k] = SEG[k][b.dataset.i][0]; paintMenu(); } }; }
$('facs').onclick = e => { const b = e.target.closest('button'); if (b) { opt.fac = b.dataset.v; paintMenu(); } };
$('maps').onclick = e => { const b = e.target.closest('button'); if (b) { opt.map = b.dataset.v; paintMenu(); } };
$('keys').innerHTML = KEYS.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
function paintMenu() {
  document.body.className = opt.fac;
  for (const b of $('facs').children) { const on = b.dataset.v === opt.fac; b.setAttribute('aria-checked', on); b.querySelector('i').textContent = on ? 'جيشك' : 'اختر'; }
  for (const b of $('maps').children) b.setAttribute('aria-checked', b.dataset.v === opt.map);
  for (const k in SEG) [...$(k).children].forEach((b, i) => b.setAttribute('aria-checked', SEG[k][i][0] === opt[k]));
  $('ally').parentNode.style.opacity = opt.foes === 1 ? .45 : 1; $('resume').hidden = !store.get('save'); store.set('opt', opt);
}
function hero() { // ملصق: جيشان على طرفي خط ثلجي
  const cv = $('hero'), b = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = b.width, h = b.height; if (!w) return; cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'); c.scale(d, d);
  c.fillStyle = '#1f5f9e'; c.fillRect(0, 0, w, h); poly(c, [[0, 0], [w * .54, 0], [w * .46, h], [0, h]], '#b5342a');
  const Q = rng(9); for (const [s, col, y] of [[1, '#2f77b8', .5], [0, '#c9493c', .5], [1, '#184f86', .66], [0, '#972a22', .66]]) { c.beginPath(); const x0 = s ? w * .5 : 0, x1 = s ? w : w * .5; c.moveTo(x0, h); for (let i = 0; i <= 8; i++) c.lineTo(x0 + (x1 - x0) * i / 8, h * (y - (i % 2 ? .13 : .02) * (.6 + Q() * .7))); c.lineTo(x1, h); c.fillStyle = col; c.fill(); }
  c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * .74); c.quadraticCurveTo(w * .25, h * .64, w * .5, h * .73); c.quadraticCurveTo(w * .75, h * .64, w, h * .74); c.lineTo(w, h); c.fillStyle = '#22333c'; c.fill();
  poly(c, [[w * .512, h * .3], [w * .512, h * .3], [w * .505, h * .62], [w * .47, h], [w * .45, h], [w * .49, h * .6]], '#eef5f6');
  const z = clamp(Math.min(w / 380, h / 145), 1.15, 2.9), army = (f, dir, cx) => { const col = FACTIONS[f].colors[0]; const put1 = (k, x, y, s, a) => { c.save(); c.translate(cx + dir * x * z, h * .43 + y * z); c.scale(s * z, s * z); drawUnit(c, { k, id: 3, a, t: a, hp: 1, max: 1, mv: 0, cd: 0 }, 0, 0, f, col); c.restore(); }; const A = dir > 0 ? 0 : Math.PI; put1('heli', -8, -22, .95, A); put1('tank', -34, 10, 1, A); put1('tank', 8, 22, 1.25, A); put1('rifle', 36, 14, 1, A); put1('at', 40, 34, 1, A); };
  army('su', 1, w * .22); army('us', -1, w * .78); c.fillStyle = '#ffffffb0'; for (let i = 0; i < 90; i++) c.fillRect(Q() * w, Q() * h, 1 + Q() * 2.5, 1 + Q() * 2.5);
}
const heroRO = new ResizeObserver(hero); heroRO.observe($('hero'));

// ---------- الصوت (مولّد بالكامل) ----------
let ac = null, nb = null; const lastS = {};
function snd(k, x, y) {
  if (!sound || !ac) return; const now = ac.currentTime; if (now - (lastS[k] || 0) < ({ bullet: .07, tower: .07 }[k] || .1)) return; lastS[k] = now; let v = 1;
  if (x !== undefined) { const p = toWorld(R.w / 2, R.h / 2), d = Math.hypot(p.x - x, p.y - y) * R.cam.z / Math.max(R.w, R.h); v = clamp(1.25 - d * 1.5, 0, 1); if (v < .04) return; }
  const g = ac.createGain(); g.connect(ac.destination); const env = (a, t) => { g.gain.setValueAtTime(a * v, now); g.gain.exponentialRampToValueAtTime(.0008, now + t); };
  const noise = (f, t, a) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(); s.buffer = nb; q.type = 'lowpass'; q.frequency.setValueAtTime(f, now); q.frequency.exponentialRampToValueAtTime(f * .2 + 30, now + t); s.connect(q).connect(g); s.start(now, Math.random()); s.stop(now + t); env(a, t); };
  const tone = (fs, t, a, type = 'triangle') => { env(a, t); fs.forEach((f, i) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(g); o.start(now + i * t / fs.length); o.stop(now + (i + 1) * t / fs.length); }); };
  ({ bullet: () => noise(2600, .08, .13), tower: () => noise(1900, .1, .16), shell: () => noise(700, .3, .4), rocket: () => noise(1500, .45, .16), blast: () => noise(480, .5, .45), hit: () => noise(420, .35, .28), boom: () => noise(260, 1.2, .8), click: () => tone([520], .05, .07), move: () => tone([330, 440], .1, .08), atk: () => tone([300, 240], .12, .1), ready: () => tone([440, 660], .24, .12), cap: () => tone([392, 523, 659], .4, .13), alert: () => tone([220, 175, 220, 175], .6, .14, 'square'), no: () => tone([160], .12, .12, 'square') })[k]?.();
}
function wake() { try { if (!ac) { ac = new AudioContext(); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } ac.resume(); } catch {} }
function toast(t, col) { const d = document.createElement('div'); d.textContent = t; if (col) d.style.setProperty('--c', col); $('toast').append(d); while ($('toast').children.length > 3) $('toast').firstChild.remove(); setTimeout(() => d.remove(), 2800); }

// ---------- تشغيل المباراة ----------
function begin(save) {
  if (save) { try { loadGame(save); } catch { store.set('save', null); paintMenu(); return; } } else newGame({ ...opt });
  document.body.className = G.players[0].fac; $('menu').hidden = true; $('game').hidden = false; R.cv = $('cv'); R.c = R.cv.getContext('2d'); initRender(); resize();
  Object.assign(ui, { sel: [], box: null, place: null, mode: null, tab: 'bld' }); groups = {}; paused = false; speed = 1; acc = 0; $('veil').hidden = true; $('bSpeed').textContent = '×1';
  R.cam.z = R.w < 760 ? .8 : 1; home(); buildTabs(); refresh(true); running = true; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); R.cv.focus({ preventScroll: true });
  if (!save) toast('احتل نقاط الإمداد القريبة، وابدأ ببناء ثكنة', G.players[0].col);
}
function quit() { running = false; $('game').hidden = true; $('menu').hidden = false; paintMenu(); hero(); }
function home() { const b = G.blds.find(b => b.o === 0 && b.k === 'hq'); if (b) look(b.x, b.y); }
function look(x, y) { R.cam.x = x - R.w / R.cam.z / 2; R.cam.y = y - R.h / R.cam.z / 2; clampCam(); }
function loop(t) {
  if (!running) return; raf = requestAnimationFrame(loop); const dt = Math.min(.1, (t - last) / 1000); last = t;
  if (!paused && !G.over) { acc += dt * speed; let n = 0; while (acc >= DT && n++ < 8) { step(); events(); acc -= DT; } if (n >= 8) acc = 0; }
  const v = 620 * dt / R.cam.z, has = (...k) => k.some(q => keys.has(q)); let dx = 0, dy = 0; if (has('ArrowLeft')) dx--; if (has('ArrowRight')) dx++; if (has('ArrowUp')) dy--; if (has('ArrowDown')) dy++; if (edge && !paused) { dx += edge[0]; dy += edge[1]; } if (dx || dy) { R.cam.x += dx * v; R.cam.y += dy * v; clampCam(); }
  ui.sel = ui.sel.filter(id => get(id)); frame(paused ? 0 : dt, clamp(acc / DT, 0, 1), ui);
  if ((uiT -= dt) <= 0) { uiT = .15; refresh(); drawMini($('mini')); }
  if ((saveT -= dt) <= 0) { saveT = 15; if (!G.over) store.set('save', saveGame()); }
}
function events() {
  for (const e of W.ev) {
    addFx(e); const vis = e.x === undefined || isVis(e.x, e.y);
    if (e.t === 'shot' && vis) snd(e.w, e.x, e.y); else if (e.t === 'hit' && vis && !['bullet', 'tower'].includes(e.w)) snd('hit', e.x, e.y); else if (e.t === 'die' && vis && (e.b || UNITS[e.k].cat !== 'inf')) snd('boom', e.x, e.y);
    if (e.t === 'built' && e.o === 0) { snd('ready'); toast('اكتمل البناء: ' + BNAMES[e.k], G.players[0].col); refresh(true); }
    if (e.t === 'made' && e.o === 0) snd('ready');
    if (e.t === 'cap') { if (e.o === 0) { snd('cap'); toast('احتللت نقطة إمداد', G.players[0].col); } else if (e.old === 0) { snd('alert'); toast('خسرت نقطة إمداد', G.players[e.o].col); } }
    if (e.t === 'alert' && e.b && !(events.t > G.time - 12)) { events.t = G.time; snd('alert'); toast('قاعدتك تتعرض للهجوم', '#ff6a50'); }
    if (e.t === 'out' && e.o) toast('سقط مقر الخصم ' + e.o, G.players[e.o].col);
  }
  W.ev.length = 0; if (events.t > G.time) events.t = 0; if (G.over) end();
}
function sheet(h) { $('sheet').innerHTML = h; $('veil').hidden = false; $('sheet').querySelector('button')?.focus(); $('sheet').onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a === 'go') pause(false); if (a === 'again') { opt.map = G.opt.map; begin(); } if (a === 'menu') quit(); }; }
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function end() { store.set('save', null); const s = G.players[0].stats, w = G.over === 'win'; if (w) W.vis.fill(1), W.seen.fill(1); setTimeout(() => { if (running && G.over) sheet(`<h2>${w ? 'انتصرت' : 'سقط مقرك'}</h2><p>${w ? 'لم يبق على الخريطة مقر لأي خصم.' : 'جرّب برجي دفاع مبكرين، أو صعوبة أقل.'}</p><dl><div><dt>المدة</dt><dd>${mmss(G.time)}</dd></div><div><dt>أنتجت</dt><dd>${s.made}</dd></div><div><dt>دمّرت</dt><dd>${s.kills}</dd></div><div><dt>خسرت</dt><dd>${s.lost}</dd></div></dl><div class="row"><button class="main" data-a="again">معركة جديدة</button><button data-a="menu">القائمة</button></div>`); }, 1600); }
function pause(v) { if (G.over) return; paused = v; if (v) { store.set('save', saveGame()); sheet(`<h2>استراحة</h2><div id="keys">${KEYS.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div><div class="row"><button class="main" data-a="go">متابعة</button><button data-a="again">إعادة المعركة</button><button data-a="menu">حفظ والخروج</button></div>`); } else { $('veil').hidden = true; last = performance.now(); R.cv.focus({ preventScroll: true }); } }

// ---------- لوحة الأوامر ----------
const TABS = [['bld', 'المباني'], ['inf', 'المشاة'], ['veh', 'المركبات'], ['air', 'الطيران']];
const WHY = { money: 'الموارد لا تكفي', cap: 'بلغت سعة الجيش، ابنِ مستودعًا', full: 'قائمة الإنتاج ممتلئة', busy: 'يمكن بناء مبنيين فقط في وقت واحد', place: 'لا يمكن البناء هنا، اختر أرضًا خالية قرب قاعدتك' };
function buildTabs() {
  $('tabs').innerHTML = TABS.map(([k, t]) => `<button role="tab" data-k="${k}" aria-selected="${k === ui.tab}">${t}</button>`).join(''); const p = G.players[0], F = FACTIONS[p.fac];
  const list = ui.tab === 'bld' ? Object.keys(BLDS).filter(k => k !== 'hq') : Object.keys(UNITS).filter(k => UNITS[k].cat === ui.tab);
  $('cards').replaceChildren(...list.map(k => { const b = el(`<button data-k="${k}" title="${DESC[k]}"><b>${BLDS[k] ? BNAMES[k] : F.units[k]}</b><small></small><u></u><em hidden></em></button>`); b.prepend(icon(k, p.fac, p.col)); return b; }));
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { ui.tab = b.dataset.k; ui.place = null; buildTabs(); refresh(true); snd('click'); } };
const press = k => {
  const lock = lockOf(0, k); if (lock) { snd('no'); toast('يتطلب: ' + BNAMES[lock]); return; }
  if (BLDS[k]) { if (ui.place === k) ui.place = null; else if (G.players[0].money < BLDS[k].cost) { snd('no'); toast(WHY.money); return; } else { ui.place = k; const m = toWorld(R.w / 2, R.h / 2); aim(m); } snd('click'); }
  else { const r = enqueue(0, k); if (r) { snd('no'); toast(WHY[r] || ''); } else snd('click'); } refresh(true);
};
$('cards').onclick = e => { const b = e.target.closest('button'); if (b) press(b.dataset.k); };
$('cards').oncontextmenu = e => { e.preventDefault(); const b = e.target.closest('button'); if (b && UNITS[b.dataset.k] && dequeue(0, b.dataset.k)) { snd('click'); refresh(true); } };
$('cmd').innerHTML = [['army', 'كل الجيش'], ['amove', 'تقدّم واشتبك'], ['stop', 'توقف'], ['clear', 'إلغاء'], ['box', 'تحديد باللمس'], ['home', 'المقر']].map(([k, t]) => `<button data-k="${k}">${t}</button>`).join('');
$('cmd').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) cmd(k); };
function cmd(k) { if (k === 'army') ui.sel = G.units.filter(u => u.o === 0 && u.hp > 0 && UNITS[u.k].dmg).map(u => u.id); if (k === 'amove') ui.mode = ui.mode ? null : 'amove'; if (k === 'stop') order(ui.sel, 'stop'); if (k === 'clear') { ui.sel = []; ui.place = null; ui.mode = null; } if (k === 'box') touchBox = !touchBox; if (k === 'home') home(); snd('click'); refresh(true); }
let infoKey = '';
function refresh(force) {
  const p = G.players[0]; $('money').textContent = Math.floor(p.money); $('rate').textContent = `+${Math.round(p.rate)} في الثانية`; $('pop').textContent = `الجيش ${p.pop} من ${p.cap}`; $('clock').textContent = mmss(G.time);
  $('foesBar').innerHTML = G.players.slice(1).map(q => `<i class="${q.alive ? '' : 'out'}" style="background:${q.col}" title="${FACTIONS[q.fac].name}"></i>`).join('');
  for (const b of $('cards').children) { const k = b.dataset.k, lk = lockOf(0, k), c = BLDS[k] ? BLDS[k].cost : costOf(p, k); b.className = lk ? 'lock' : p.money < c ? 'poor' : ''; if (ui.place === k) b.classList.add('on'); b.querySelector('small').textContent = lk ? 'يتطلب ' + BNAMES[lk] : c; let pr = 0, n = 0; if (UNITS[k]) { const q = p.q[UNITS[k].cat]; n = q.filter(i => i.k === k).length; if (q[0]?.k === k) pr = q[0].t; } else { const w = G.blds.filter(x => x.o === 0 && x.k === k && x.done < 1); n = w.length; if (n) pr = w[0].done; } b.querySelector('u').style.height = pr * 100 + '%'; const em = b.querySelector('em'); em.hidden = !n; em.textContent = n; }
  for (const b of $('cmd').children) b.classList.toggle('on', b.dataset.k === 'amove' && !!ui.mode || b.dataset.k === 'box' && touchBox);
  const s = ui.sel.map(get).filter(Boolean), F = FACTIONS[p.fac]; let h = '', key = s.map(e => e.id + (e.rep ? 'r' : '') + (e.pri ? 'p' : '')).join();
  if (!s.length) h = `<h3>${F.name}</h3><p>${ui.place ? 'اختر موقعًا قرب مبانيك.' : 'اختر وحدة أو مبنى لإصدار الأوامر.'}</p>`;
  else if (s.length === 1) { const e = s[0], b = isB(e), d = def(e); h = `<h3>${b ? BNAMES[e.k] : F.units[e.k]}</h3><div class="hp"><i style="width:${e.hp / e.max * 100}%"></i></div><p>${DESC[e.k]}</p>` + (b ? `<div class="row"><button data-a="rep">${e.rep ? 'أوقف الإصلاح' : 'إصلاح'}</button>${e.k !== 'hq' ? '<button data-a="sell">بيع</button>' : ''}</div>` : `<p>القوة ${Math.ceil(e.hp)}${d.dmg ? `، الضرر ${d.dmg}، المدى ${d.range}` : ''}</p>`); }
  else { const n = {}; for (const e of s) n[e.k] = (n[e.k] || 0) + 1; h = `<h3>${s.length} وحدة</h3><div class="row">${Object.entries(n).map(([k, v]) => `<button data-t="${k}">${F.units[k]} ${v}</button>`).join('')}</div>`; key += h; }
  if (force || key !== infoKey || !s.length || s.length > 1 && key !== infoKey) { if (force || key + ui.place !== refresh.k) $('info').innerHTML = h; infoKey = key; refresh.k = key + ui.place; } else if (s.length === 1) $('info').querySelector('.hp i').style.width = s[0].hp / s[0].max * 100 + '%';
}
$('info').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = get(ui.sel[0]); if (b.dataset.t) ui.sel = ui.sel.filter(i => get(i)?.k === b.dataset.t); else if (s && b.dataset.a === 'rep') s.rep = !s.rep; else if (s && b.dataset.a === 'sell') { sellBld(s); ui.sel = []; } snd('click'); refresh(true); };

// ---------- الإدخال ----------
const cv = $('cv'), ptr = new Map(); let down = null, pinch = null, lastTap = { t: 0, id: 0 };
const aim = w => { if (!ui.place) return; const d = BLDS[ui.place]; ui.ptx = Math.round(w.x / TILE - d.w / 2); ui.pty = Math.round(w.y / TILE - d.h / 2); };
function pick(w, mineOnly) { let best = null, bd = 1e9; for (const u of G.units) { if (u.hp <= 0 || (u.o !== 0 && (mineOnly || !isVis(u.x, u.y)))) continue; const y = UNITS[u.k].cat === 'air' ? u.y - 16 : u.y, d = Math.hypot(u.x - w.x, y - w.y); if (d < UNITS[u.k].r + 9 / R.cam.z && d < bd) { bd = d; best = u; } } if (best) return best; return G.blds.find(b => (b.o === 0 || b.seen && !mineOnly) && w.x >= b.tx * TILE && w.y >= b.ty * TILE - 10 && w.x <= (b.tx + b.w) * TILE && w.y <= (b.ty + b.h) * TILE) || null; }
function tryPlace(w) { aim(w); const r = placeBld(0, ui.place, ui.ptx, ui.pty); if (r) { snd('no'); toast(WHY[r] || ''); } else { snd('move'); ui.place = null; } refresh(true); }
function command(w, type) {
  const us = ui.sel.map(get).filter(e => e && !isB(e)), t = pick(w);
  if (!us.length) { const b = get(ui.sel[0]); if (b && isB(b) && ['barracks', 'factory', 'helipad'].includes(b.k)) { b.rally = { x: w.x, y: w.y }; for (const q of G.blds) if (q.o === 0 && q.k === b.k) q.pri = q === b; snd('move'); } return; }
  const ids = us.map(u => u.id); if (t && foe(0, t.o)) { order(ids, 'atk', 0, 0, t.id); R.pings.push({ x: t.x, y: t.y, l: .5, c: '#ff6a50' }); snd('atk'); } else { order(ids, type, w.x, w.y); R.pings.push({ x: w.x, y: w.y, l: .5, c: type === 'amove' ? '#ffb457' : '#a5f0a0' }); snd('move'); } ui.mode = null;
}
function select(w, add) { const e = pick(w, true); const now = performance.now(); if (e && !isB(e) && lastTap.id === e.id && now - lastTap.t < 350) { const a = toWorld(0, 0), b = toWorld(R.w, R.h); ui.sel = G.units.filter(u => u.o === 0 && u.k === e.k && u.x > a.x && u.y > a.y && u.x < b.x && u.y < b.y).map(u => u.id); } else if (!e) { if (!add) ui.sel = []; } else if (add && !isB(e)) ui.sel = ui.sel.includes(e.id) ? ui.sel.filter(i => i !== e.id) : [...ui.sel.filter(i => !isB(get(i))), e.id]; else ui.sel = [e.id]; lastTap = { t: now, id: e?.id || 0 }; if (e) { snd('click'); const c = { barracks: 'inf', factory: 'veh', helipad: 'air', hq: 'bld' }[e.k]; if (c && c !== ui.tab) { ui.tab = c; buildTabs(); } } refresh(true); }
function boxSelect(b, add) { const a = toWorld(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1)), z = toWorld(Math.max(b.x0, b.x1), Math.max(b.y0, b.y1)); const s = G.units.filter(u => u.o === 0 && u.hp > 0 && u.x > a.x - 8 && u.y > a.y - 8 && u.x < z.x + 8 && u.y < z.y + 8).map(u => u.id); ui.sel = add ? [...new Set([...ui.sel.filter(i => !isB(get(i))), ...s])] : s; if (s.length) snd('click'); refresh(true); }
const pos = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
cv.onpointerdown = e => {
  if (paused) return; e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch {} const p = pos(e); ptr.set(e.pointerId, p);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: R.cam.z }; ui.box = null; down = null; return; }
  const w = toWorld(p.x, p.y), touch = e.pointerType !== 'mouse';
  if (e.button === 2) { if (ui.place) { ui.place = null; refresh(true); } else if (ui.mode) ui.mode = null; else command(w, 'move'); return; }
  if (e.button === 1) { down = { pan: true, x: p.x, y: p.y }; return; }
  if (e.button === 0) down = { x: p.x, y: p.y, touch, pan: touch && !touchBox, moved: false, add: e.shiftKey };
};
cv.onpointermove = e => {
  const p = pos(e), old = ptr.get(e.pointerId); if (old) ptr.set(e.pointerId, p);
  if (e.pointerType === 'mouse') { const m = 14, dx = p.x < m ? -1 : p.x > R.w - m ? 1 : 0, dy = p.y < m ? -1 : 0; edge = dx || dy ? [dx, dy] : null; }
  if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()]; zoom(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
  aim(toWorld(p.x, p.y)); if (!down) return; if (Math.hypot(p.x - down.x, p.y - down.y) > (down.touch ? 9 : 5)) down.moved = true;
  if (down.pan) { if (old && (down.moved || !down.touch)) { R.cam.x -= (p.x - old.x) / R.cam.z; R.cam.y -= (p.y - old.y) / R.cam.z; clampCam(); } } else if (down.moved && !ui.place) ui.box = { x0: down.x, y0: down.y, x1: p.x, y1: p.y };
};
cv.onpointerup = cv.onpointercancel = e => {
  ptr.delete(e.pointerId); if (pinch) { if (ptr.size < 2) pinch = null; down = null; return; } const d = down, p = pos(e); down = null; if (!d || e.button === 2 || e.type === 'pointercancel') { ui.box = null; return; } const w = toWorld(p.x, p.y);
  if (ui.box) { boxSelect(ui.box, d.add); ui.box = null; if (d.touch) touchBox = false; refresh(true); return; } if (e.button === 1 || d.moved && d.pan) return;
  if (ui.place) return tryPlace(w); if (ui.mode) { command(w, ui.mode); refresh(true); return; }
  if (d.touch && ui.sel.length) { const t = pick(w); if (!t || t.o !== 0) { const b = get(ui.sel[0]); if (b && isB(b) && !['barracks', 'factory', 'helipad'].includes(b.k)) { select(w); return; } command(w, 'amove'); return; } } select(w, d.add);
};
cv.onpointerleave = () => { edge = null; }; cv.oncontextmenu = e => e.preventDefault();
function zoom(z, sx, sy) { const w = toWorld(sx, sy); R.cam.z = clamp(z, .45, 1.9); R.cam.x = w.x - sx / R.cam.z; R.cam.y = w.y - sy / R.cam.z; clampCam(); }
cv.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e); zoom(R.cam.z * Math.exp(-e.deltaY * .0014), p.x, p.y); }, { passive: false });
const mini = $('mini'), mAt = e => { const b = mini.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * W.size, y: (e.clientY - b.top) / b.height * W.size }; };
mini.onpointerdown = e => { e.preventDefault(); const w = mAt(e); if (e.button === 2) return command(w, 'move'); if (ui.mode) return command(w, ui.mode); mini.setPointerCapture(e.pointerId); look(w.x, w.y); }; mini.onpointermove = e => { if (e.buttons & 1 && !ui.mode) { const w = mAt(e); look(w.x, w.y); } }; mini.oncontextmenu = e => e.preventDefault();
addEventListener('keydown', e => {
  if (!running || e.altKey) return; const c = e.code; if (c === 'KeyP' || c === 'Escape' && (paused || !ui.place && !ui.mode && !ui.sel.length)) { pause(!paused); return; } if (paused || G.over) return;
  if (c.startsWith('Arrow')) { keys.add(c); e.preventDefault(); return; } const n = c.startsWith('Digit') ? c[5] : null;
  if (n) { e.preventDefault(); if (e.ctrlKey || e.metaKey) { groups[n] = ui.sel.filter(i => !isB(get(i))); toast(`حُفظت المجموعة ${n}`); } else if (groups[n]?.some(get)) { const g = groups[n].filter(get); if (ui.sel.join() === g.join()) { const u = get(g[0]); look(u.x, u.y); } ui.sel = g; snd('click'); refresh(true); } return; }
  if (e.ctrlKey || e.metaKey) return; if (c === 'KeyA') cmd('amove'); else if (c === 'KeyS') cmd('stop'); else if (c === 'KeyE') cmd('army'); else if (c === 'Escape') cmd('clear'); else if (c === 'Space' && !e.target.closest('button')) { e.preventDefault(); home(); }
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); edge = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused && !G.over) pause(true); });
const cvRO = new ResizeObserver(() => { if (running) { resize(); clampCam(); } }); cvRO.observe(cv);
$('bPause').onclick = () => pause(true); $('bSpeed').onclick = () => { speed = { 1: 1.5, 1.5: 2, 2: 1 }[speed]; $('bSpeed').textContent = '×' + speed; };
const paintSound = () => { $('bSound').textContent = sound ? 'الصوت يعمل' : 'صامت'; }; $('bSound').onclick = () => { sound = !sound; store.set('sound', sound); paintSound(); if (sound) wake(); }; paintSound();
$('start').onclick = () => { wake(); begin(); }; $('resume').onclick = () => { wake(); const s = store.get('save'); if (s) begin(s); };
paintMenu(); if (document.fonts) document.fonts.ready.then(hero);
// عند نشر نسخة جديدة أثناء اللعب تعود المعركة إلى مكانها
const hot = window.claude?.hot; hot?.snapshot?.(() => running && !G.over ? { save: saveGame() } : {}); const boot = d => { if (d?.save) begin(d.save); }; hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.frostline = { ui, look, begin, get speed() { return speed; } };
}
