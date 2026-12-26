// الواجهة: القائمة، التحكم بالفأرة واللمس ولوحة المفاتيح، لوحة الأوامر، الصوت.
{
const $ = i => document.getElementById(i), el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const store = { get(k) { try { return JSON.parse(localStorage.getItem('frostline.' + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('frostline.' + k) : localStorage.setItem('frostline.' + k, JSON.stringify(v)); } catch {} } };
const opt = Object.assign({ fac: 'us', map: 'pine', size: 'm', foes: 1, ally: true, level: 'normal', funds: 1500, foeFac: [], seed: 1 + Math.random() * 9999 | 0 }, store.get('opt'));
const ui = { sel: [], box: null, place: null, ptx: 0, pty: 0, mode: null, tab: 'bld', hover: 0, calm: matchMedia('(prefers-reduced-motion:reduce)').matches };
let running = false, paused = false, speed = 1, acc = 0, last = 0, groups = {}, keys = new Set(), edge = null, touchBox = false, uiT = 0, saveT = 0, raf = 0;
const KEYS = [['تحديد مجموعة', 'اسحب مربعًا بالزر الأيسر'], ['تحديد كل النوع نفسه', 'نقرتان على وحدة'], ['تقدّم أو هجوم', 'نقرة يسرى على المكان أو العدو'], ['إلغاء التحديد', 'الزر الأيمن أو Esc'], ['انسحاب تحت النار', 'انقر بعيدًا عن العدو، أو R ثم نقرة'], ['تمترس الرماة أو فك تمترسهم', 'D'], ['دخول بيت', 'حدد المشاة ثم انقر البيت'], ['توجيه عربة التعدين', 'حددها ثم انقر المعدن'], ['إصلاح مبنى', 'انقر علامة المفتاح فوقه'], ['إصلاح كل المباني', 'F'], ['بيع مبنى بنصف سعره', 'X ثم المبنى'], ['تشغيل النفط أو الاستيلاء', 'حدد مهندسًا ثم انقر المبنى'], ['إنزال المظليين (أمريكي)', 'T أو الصورة الدائرية'], ['ركوب العربة أو المروحية', 'حدد الوحدات ثم انقرها'], ['إخراج الركاب أو نشر القاعدة', 'U أو الشعار البرتقالي'], ['المهندس: إصلاح فوري', 'حدده ثم انقر المبنى'], ['الجسور', 'حدد المهندس أو الخبير ثم المربع'], ['توقف', 'S'], ['كل الجيش', 'E'], ['حفظ مجموعة واستدعاؤها', 'Ctrl+1 ثم 1'], ['تحريك الشاشة', 'الأسهم أو حافة الشاشة'], ['تقريب وإبعاد', 'عجلة الفأرة أو + و −'], ['العودة إلى المقر', 'المسافة'], ['نقطة تجمع الوحدات', 'حدد الثكنة أو المصنع ثم G وانقر المكان'], ['اختيار المبنى المنتج', 'حدده ثم «أنتِج من هنا»'], ['على الجوال', 'إصبع للتحريك، إصبعان للتقريب']];

// ---------- القائمة ----------
$('facs').innerHTML = ['us', 'su'].map(f => `<button role="radio" data-v="${f}"><b>${FACTIONS[f].name}</b><span>${FACTIONS[f].trait}</span><i></i></button>`).join('');
$('maps').innerHTML = MAPS.map(m => `<button role="radio" data-v="${m.id}"><div><b>${m.name}</b><span>${m.info}</span></div></button>`).join('') + '<button role="radio" data-v="rnd"><div><b></b><span></span></div></button>';
function preview(id, into) { // صورة مصغرة بالقواعد والنقاط والمعادن والبيوت والنفط
  const m = buildMap(id, 's'), cv = paintGround(m, 7), c = cv.getContext('2d'), q = 7, box2 = (x, y, w, h, a, b) => { c.fillStyle = a; c.fillRect(x * q, y * q, w * q, h * q); c.fillStyle = b; c.fillRect(x * q + 1, y * q + 1, w * q - 2, h * q - 4); };
  for (const h of m.houses) box2(h.x, h.y, h.w, h.h, '#4d322a', ['#b8604a', '#b9ab8c', '#4f98a5', '#a8402f', '#e6dfcc'][h.st]); for (const o of m.gold) { c.fillStyle = dark(ORE[o.k].col, .35); c.fillRect(o.x * q, o.y * q, q + 1, q + 1); c.fillStyle = ORE[o.k].col; c.fillRect(o.x * q, o.y * q, q - 1, q - 1); }
  for (const o of m.oils) { box2(o.x, o.y, 2, 2, '#ffffff', '#23282a'); circ(c, o.x * q + 7, o.y * q + 8, 2.6, '#ffffff'); } for (const p of m.points) { c.fillStyle = '#10181c'; c.fillRect(p.x * q - 4, p.y * q - 4, 15, 15); c.fillStyle = '#fff'; c.fillRect(p.x * q - 1, p.y * q - 1, 9, 9); } for (const [x, y] of m.starts) { circ(c, x * q + 3, y * q + 3, 19, '#10181c'); circ(c, x * q + 3, y * q + 3, 15, '#e8623f'); }
  const old = into.querySelector('canvas'); if (old) old.remove(); into.prepend(cv);
}
MAPS.forEach((d, i) => { const card = $('maps').children[i], cv = mkc(10, 8); card.prepend(cv); bakeSoon(() => preview(d.id, card)); });
function reroll(n) { opt.seed = n || 1 + Math.random() * 9999 | 0; const card = $('maps').lastElementChild, d = mapDef('rnd:' + opt.seed); preview(d.id, card); card.querySelector('b').textContent = d.name; card.querySelector('span').textContent = d.info; }
$('reroll').onclick = () => { reroll(); opt.map = 'rnd'; paintMenu(); }; bakeSoon(() => reroll(opt.seed));
const SEG = { size: Object.entries(SIZES), foes: [[1, '1'], [2, '2'], [3, '3']], ally: [[true, 'حلفاء ضدك'], [false, 'الكل ضد الكل']], level: Object.entries(LEVELS).map(([k, v]) => [k, v.name]), funds: [[1000, '1000'], [1500, '1500'], [3000, '3000']] };
for (const k in SEG) { $(k).setAttribute('role', 'radiogroup'); $(k).innerHTML = SEG[k].map(([v, t], i) => `<button role="radio" data-i="${i}">${t}</button>`).join(''); $(k).onclick = e => { const b = e.target.closest('button'); if (b) { opt[k] = SEG[k][b.dataset.i][0]; paintMenu(); } }; }
$('facs').onclick = e => { const b = e.target.closest('button'); if (b) { opt.fac = b.dataset.v; paintMenu(); } };
$('maps').onclick = e => { const b = e.target.closest('button'); if (b) { opt.map = b.dataset.v; paintMenu(); } };
$('keys').innerHTML = KEYS.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
// خريطة التطوير: تُبنى من data.js مباشرة، فلا تختلف عن اللعبة
let treeFac = '';
function paintTree() {
  if (treeFac === opt.fac) return; treeFac = opt.fac; const F = FACTIONS[opt.fac], col = F.colors[0], num = v => Math.round(v * 10) / 10;
  $('treeName').textContent = F.name + ': ' + F.trait;
  $('tree').replaceChildren(...['power', 'barracks', 'smelter', 'factory', 'radar', 'lab', 'expand', 'helipad', 'airfield', 'tower', 'sam', 'depot'].map(k => {
    const b = BLDS[k], row = el(`<li><div class="bl"><div><b>${bname(k, opt.fac)}</b><span>${b.cost}${b.sup ? `، ينتج ${b.sup} طاقة` : b.use ? `، يستهلك ${b.use} طاقة` : ''}${b.tech ? '، يتطلب ' + BNAMES[b.tech] : '، متاح من البداية'}</span></div></div><div class="un"></div></li>`); { const cv = mkc(144, 96), f = opt.fac; row.firstChild.prepend(cv); bakeSoon(() => cv.getContext('2d').drawImage(icon(k, f, col), 0, 0)); }
    const us = Object.keys(UNITS).filter(u => (!UNITS[u].fac || UNITS[u].fac === opt.fac) && (UNITS[u].tech || UNITS[u].need) === k);
    row.lastChild.replaceChildren(...us.map(u => { const d = UNITS[u], inf = d.cat === 'inf', c = el(`<div><b>${F.units[u]}</b><span>${costOf({ fac: opt.fac }, u)}</span><p>${DESC[u]}</p><small>المدة ${Math.round(Math.max(1, costOf({ fac: opt.fac }, u) / WORK))} ث، القوة ${Math.round(d.hp * F[inf ? 'infHp' : d.tab ? 'tnkHp' : 'hp'])}${d.dmg ? `، الضرر ${num(d.dmg * (inf ? F.infDmg : 1))}${d.range > 1 ? `، المدى ${num(d.range * F.range)}` : ''}` : ''}</small></div>`); c.prepend(icon(u, opt.fac, col)); return c; }));
    if (k === 'airfield' && opt.fac === 'us') { const c = el('<div><b>إنزال مظليين</b><span>مجاني، كل 240 ثانية</span><p>6 فرق مشاة تهبط في أي مكان، حتى المجهول. يتطلب محطة رادار معه، وكل رادار أو قاعدة إضافية يقصّر الانتظار حتى 90 ثانية</p></div>'), cv = mkc(144, 96), q = cv.getContext('2d'); q.scale(2, 2); for (const [x, y, z] of [[20, 26, 1.3], [44, 18, 1], [58, 30, .9]]) chute(q, x, y, z, col); c.prepend(cv); row.lastChild.append(c); }
    if (!us.length) row.lastChild.append(el(`<p class="only">${DESC[k]}</p>`)); return row;
  }));
}
// نوع كل خصم على حدة
const FF = [['us', 'أمريكي'], ['su', 'سوفييتي'], ['rnd', 'عشوائي']], foeOf = i => opt.foeFac[i] || (opt.fac === 'us' ? 'su' : 'us');
$('foeFac').onclick = e => { const b = e.target.closest('button'); if (b) { opt.foeFac = [0, 1, 2].map(i => i === +b.dataset.n ? b.dataset.v : opt.foeFac[i] || null); paintMenu(); $('foeFac').querySelector(`[data-n="${b.dataset.n}"][data-v="${b.dataset.v}"]`).focus(); } };
function paintFoes() { $('foeFac').innerHTML = Array.from({ length: opt.foes }, (_, i) => `<div><span>${opt.foes === 1 ? 'الخصم' : 'الخصم ' + (i + 1)}</span><div class="seg" role="radiogroup" aria-label="نوع الخصم ${i + 1}">${FF.map(([v, t]) => `<button role="radio" data-n="${i}" data-v="${v}" aria-checked="${foeOf(i) === v}">${t}</button>`).join('')}</div></div>`).join(''); }
function paintMenu() {
  document.body.className = opt.fac; paintTree();
  for (const b of $('facs').children) { const on = b.dataset.v === opt.fac; b.setAttribute('aria-checked', on); b.querySelector('i').textContent = on ? 'جيشك' : 'اختر'; }
  for (const b of $('maps').children) b.setAttribute('aria-checked', b.dataset.v === opt.map);
  paintFoes();
  for (const k in SEG) [...$(k).children].forEach((b, i) => b.setAttribute('aria-checked', SEG[k][i][0] === opt[k]));
  $('room').dataset.k = ''; if (Net.host) Net.setCfg(roomCfg()); if (Net.state === 'lobby') Net.fac0 !== opt.fac && Net.setFac(Net.fac0 = opt.fac); paintRoom();
  $('ally').parentNode.style.opacity = opt.foes === 1 ? .45 : 1; $('resume').hidden = !store.get('save') || Net.state !== 'off'; store.set('opt', opt);
}
// ---------- غرفة الأصدقاء ----------
const inClaude = !!window.claude, web = location.protocol.startsWith('http'); let roomNote = ''; const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const roomCfg = () => ({ map: opt.map === 'rnd' ? 'rnd:' + opt.seed : opt.map, size: opt.size, level: opt.level, funds: opt.funds, coop: !!opt.coop, bots: opt.bots || 0 });
function paintRoom() {
  const S = Net.state, on = S !== 'off', lob = S === 'lobby'; document.body.classList.toggle('hosting', on && Net.host); document.body.classList.toggle('guest', on && !Net.host); const inv = !on && paintRoom.inv; document.body.classList.toggle('invited', !!inv); $('friends').firstElementChild.textContent = inv ? 'صديقك يدعوك إلى معركة' : 'العب مع أصدقائك';
  const n = Net.seats.length, go = $('start'); go.textContent = on && Net.host ? 'ابدأ مع الأصدقاء' : 'ابدأ المعركة'; go.disabled = on && (!Net.host || !lob || n < 2);
  const c = Net.cfg, mp = lob && MAPS.find(m => m.id === c.map), seg = (k, L, v) => `<div class="seg" role="radiogroup">${L.map(([x, t]) => `<button type="button" role="radio" data-a="${k}" data-v="${x}" aria-checked="${x === v}">${t}</button>`).join('')}</div>`;
  let h = ''; if (inClaude) h = '<p>هذا الوضع يعمل من النسخة المنزّلة أو من رابط موقعك على GitHub، لا من داخل Claude.</p>';
  else if (inv) h = `<p>اختر جيشك من الأعلى واكتب اسمك، ثم اضغط «ادخل المعركة». الخريطة والموارد يختارها صديقك.</p><div class="ro inv"><label>اسمك<input id="rName" maxlength="14" value="${esc(opt.name || '')}"></label><button type="button" class="big" data-a="join">ادخل المعركة</button></div><div class="alt"><span>رمز الغرفة <b dir="ltr">${esc(paintRoom.code)}</b></span><button type="button" data-a="solo">افتح القائمة الكاملة</button></div>`;
  else if (S === 'off') h = `<p>أنشئ غرفة وأرسل رمزها لصديقك، أو اكتب رمز غرفته. حتى 4 لاعبين، بلا حساب.</p><div class="ro"><label>اسمك<input id="rName" maxlength="14" value="${esc(opt.name || '')}"></label><button type="button" data-a="make">أنشئ غرفة</button><label>رمز الغرفة<input id="rCode" maxlength="8" dir="ltr" autocapitalize="characters" autocomplete="off" value="${esc(paintRoom.code || '')}"></label><button type="button" data-a="join">ادخل الغرفة</button></div>`;
  else if (S === 'busy') h = `<p>${Net.host ? 'جارٍ فتح الغرفة...' : Net.waiting ? `الغرفة <b dir="ltr">${esc(Net.code)}</b> غير مفتوحة الآن. اطلب من صديقك أن يفتح اللعبة ويضغط «أنشئ غرفة»، وستدخل وحدك فور فتحها. إن كان الرمز مختلفًا عن رمزه فاضغط «إلغاء».` : 'جارٍ الاتصال بصديقك...'}</p><div class="ro"><button type="button" data-a="out">إلغاء</button></div>`;
  else if (lob) h = `<div class="rc"><div><span>رمز الغرفة</span><b dir="ltr">${esc(Net.code)}</b></div>${Net.host ? `<button type="button" data-a="copy">${web ? 'انسخ رابط الدعوة' : 'انسخ الرمز'}</button>` : ''}<button type="button" data-a="out">${Net.host ? 'أغلق الغرفة' : 'اخرج'}</button></div><ul>${Net.seats.map((s, i) => `<li class="${s.fac}"><b>${esc(s.name)}</b><span>${FACTIONS[s.fac].name}${i === Net.me ? '، أنت' : i ? '' : '، المضيف'}</span></li>`).join('')}${Array.from({ length: Net.bots }, () => '<li><b>الكمبيوتر</b><span>جيش عشوائي</span></li>').join('')}</ul>`
    + (Net.host ? `<div class="ro two">${seg('coop', [[0, 'ضد بعض'], [1, 'معًا ضد الكمبيوتر']], c.coop ? 1 : 0)}<div class="bots"><span>خصوم من الكمبيوتر</span>${seg('bots', Array.from({ length: 5 - Math.max(2, n) }, (_, i) => [i, i]).filter(([i]) => i || !c.coop), Net.bots)}</div></div><p>${Net.down ? 'انقطع اتصال الغرفة بالخادم، ونعيده الآن.' : n < 2 ? `أرسل ${web ? 'رابط الدعوة' : 'الرمز'} لصديقك، وأبقِ هذه الصفحة مفتوحة حتى يدخل. رمزك ثابت ويصلح كل مرة.` : 'الكل جاهز.'} الخريطة والموارد تختارها من الأعلى، وكل لاعب يختار جيشه.</p>` : `<p>الخريطة: ${mp ? mp.name : 'مولّدة'}، الحجم ${SIZES[c.size]}، الموارد ${c.funds}، ${c.coop ? 'معًا ضد الكمبيوتر' : 'ضد بعض'}. اختر جيشك من الأعلى، وستبدأ المعركة حين يبدؤها المضيف.</p>`);
  if (roomNote) h += `<p class="bad" role="alert">${esc(roomNote)}</p>`; if ($('room').dataset.k === h) return; const f = document.activeElement?.closest?.('#room [data-a]'), fa = f && [f.dataset.a, f.dataset.v]; $('room').innerHTML = h; $('room').dataset.k = h; if (fa) $('room').querySelector(`[data-a="${fa[0]}"]${fa[1] ? `[data-v="${fa[1]}"]` : ''}`)?.focus({ preventScroll: true });
}
const enter = join => { wake(); const name = $('rName').value.trim(); if (!name) { roomNote = 'اكتب اسمك أولًا ليعرفك صديقك.'; paintRoom(); $('rName').focus(); return; } opt.name = name; store.set('opt', opt); roomNote = ''; Net.fac0 = opt.fac; if (join) { if ($('rCode')) paintRoom.code = $('rCode').value; Net.join(paintRoom.code, name, opt.fac); } else Net.create(name, opt.fac, roomCfg()); };
$('room').onclick = async e => { const b = e.target.closest('button'), a = b?.dataset.a; if (!a) return; if (a === 'make') enter(); if (a === 'join') enter(true); if (a === 'solo') { paintRoom.inv = false; paintRoom.code = roomNote = ''; history.replaceState(null, '', location.pathname + location.search); paintMenu(); } if (a === 'out') { roomNote = ''; Net.leave(); paintMenu(); } if (a === 'coop' || a === 'bots') { opt[a] = +b.dataset.v; paintMenu(); }
  if (a === 'copy') { const t = web ? location.origin + location.pathname + (document.querySelector('script[src*="net.js?"]')?.src.match(/\?v=\w+/)?.[0] || '') + '#room=' + Net.code : Net.code; try { await navigator.clipboard.writeText(t); b.textContent = 'نُسخ'; } catch { prompt('انسخ:', t); } setTimeout(() => { $('room').dataset.k = ''; paintRoom(); }, 1500); } };
$('room').onkeydown = e => { if (e.key === 'Enter' && (e.target.id === 'rCode' || paintRoom.inv && e.target.id === 'rName')) enter(true); };
$('room').oninput = e => { if (e.target.id === 'rName') opt.name = e.target.value.trim(); if (e.target.id === 'rCode') paintRoom.code = e.target.value; }; // اختيار الجيش يعيد رسم اللوحة، فلا يضيع ما كُتب
const netBar = () => { const t = Net.slow ? `ننتظر ${Net.slow}، اتصاله بطيء` : Net.stall > .8 && !Net.hold ? 'ننتظر الشبكة...' : '', w = $('wait'); w.hidden = !t; if (t) w.textContent = t; };
Object.assign(Net.ui, {
  room: () => { if (Net.state !== 'play') { roomNote = Net.state === 'off' ? roomNote : ''; if (!running) paintRoom(); } }, note: t => { roomNote = t; if (!running) { paintRoom(); paintMenu(); } }, toast: t => toast(t),
  start: (o, me, save) => begin(save, { opt: o, me }), events: () => events(),
  hold: h => { if (!running || G.over) return; if (!h) { paused = false; $('veil').hidden = true; R.cv.focus({ preventScroll: true }); return; } paused = true; const by = Net.tidy(h.by);
    sheet(h.why === 'user' ? `<h2>استراحة</h2><p>${by} أوقف المعركة.</p><div class="row"><button class="main" data-a="free">متابعة</button><button data-a="menu">انسحاب</button></div>` : h.why === 'lost' ? `<h2>انقطع اتصال ${by}</h2><p>توقفت المعركة حتى يعود. إن أُغلقت صفحته فليفتحها ويدخل بالرمز نفسه: <b dir="ltr">${esc(Net.code)}</b></p><div class="row">${Net.host ? '<button class="main" data-a="without">أكمل من دونه</button>' : ''}<button data-a="menu">انسحاب</button></div>` : '<h2>انقطع اتصالك</h2><p>نحاول العودة إلى المعركة. لا تغلق الصفحة.</p><div class="row"><button data-a="menu">انسحاب</button></div>'); },
  gone: t => { if (running) { paused = true; sheet(`<h2>انتهت المعركة</h2><p>${esc(t)}</p><div class="row"><button class="main" data-a="menu">القائمة</button></div>`); } },
});
addEventListener('pagehide', () => { if (Net.host) Net.leave(true); });
const reopen = () => { if (Net.flag() && opt.name && Net.state === 'off' && !running && !inClaude) { Net.fac0 = opt.fac; Net.create(opt.name, opt.fac, roomCfg()); } }; addEventListener('pageshow', e => { if (e.persisted) reopen(); });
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

// ---------- الصوت: انظر sound.js ----------
const snd = (k, x, y, id) => Snd.play(k, x, y, id), wake = () => Snd.wake();
function herald(key, sub, bad) { // بطاقة ليلى: صورتها وعبارتها، وتبقى مفيدة حتى بلا صوت
  if (!Snd.announce(key, bad)) return; const h = $('herald'); h.className = bad ? 'bad' : ''; h.hidden = false; h.querySelector('b').textContent = LINES[key][0]; h.querySelector('small').textContent = sub || ''; clearTimeout(herald.t); herald.t = setTimeout(() => { h.hidden = true; }, bad ? 4200 : 2600);
}
function toast(t, col) { const d = document.createElement('div'); d.textContent = t; if (col) d.style.setProperty('--c', col); $('toast').append(d); while ($('toast').children.length > 3) $('toast').firstChild.remove(); setTimeout(() => d.remove(), 2800); }

// ---------- تشغيل المباراة ----------
function begin(save, net) { // net: معركة مع أصدقاء { opt, me }
  if (!net && Net.play) Net.leave(); ME = net ? net.me : 0;
  if (save) { try { loadGame(save); } catch { if (net) return Net.fail('تعذر فتح المعركة.'); store.set('save', null); paintMenu(); return; } } else newGame(net ? net.opt : { ...opt, map: opt.map === 'rnd' ? 'rnd:' + opt.seed : opt.map, foeFac: [0, 1, 2].map(foeOf) });
  document.body.className = G.players[ME].fac; $('menu').hidden = true; $('game').hidden = false; R.cv = $('cv'); R.c = R.cv.getContext('2d'); isoMode(store.get('iso') !== 0); initRender(); resize();
  Object.assign(ui, { sel: [], box: null, place: null, mode: null, tab: 'bld' }); groups = {}; paused = false; speed = 1; acc = 0; $('veil').hidden = true; $('bReport').hidden = true; dress($('game'), G.players[ME].fac); $('bSpeed').textContent = '×1'; $('bSpeed').hidden = !!net; $('bPause').textContent = net ? 'القائمة' : 'إيقاف';
  R.cam.z = clamp(store.get('zoom') || (R.w < 760 ? 1.05 : 1.45), .45, 2.6); home(); buildTabs(); refresh(true); running = true; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); R.cv.focus({ preventScroll: true });
  if (!save) toast('ابنِ ثكنة ومصهرًا ومحطة طاقة، ثم اسحب مربعًا حول جنودك وانقر حيث تريدهم', G.players[ME].col);
}
function quit() { running = false; isoMode(false); if (Net.play) Net.leave(); ME = 0; $('game').hidden = true; $('menu').hidden = false; paintMenu(); hero(); }
function home() { const b = baseOf(ME); if (b) look(b.x, b.y); }
function look(x, y) { if (ISO) [x, y] = PV(x, y); R.cam.x = x - R.w / R.cam.z / 2; R.cam.y = y - R.h / R.cam.z / 2; clampCam(); }
function loop(t) {
  if (!running) return; raf = requestAnimationFrame(loop); const dt = Math.min(.1, (t - last) / 1000); last = t;
  let al = 0; if (Net.play) { al = Net.advance(dt); netBar(); } else if (!paused && !G.over) { acc += dt * speed; let n = 0; while (acc >= DT && n++ < 8) { step(); events(); acc -= DT; } if (n >= 8) acc = 0; }
  const v = 620 * dt / R.cam.z, has = (...k) => k.some(q => keys.has(q)); let dx = 0, dy = 0; if (has('ArrowLeft')) dx--; if (has('ArrowRight')) dx++; if (has('ArrowUp')) dy--; if (has('ArrowDown')) dy++; if (edge && !paused) { dx += edge[0]; dy += edge[1]; } if (dx || dy) { R.cam.x += dx * v; R.cam.y += dy * v; clampCam(); }
  ui.sel = ui.sel.filter(id => get(id)); frame(paused && !Net.play ? 0 : dt, Net.play ? al : clamp(acc / DT, 0, 1), ui);
  if ((uiT -= dt) <= 0) { uiT = .15; refresh(); drawMini($('mini')); }
  if ((saveT -= dt) <= 0) { saveT = 15; if (!G.over && !Net.play) store.set('save', saveGame()); }
}
function events() {
  for (const e of W.ev) {
    addFx(e); const vis = e.x === undefined || isVis(e.x, e.y);
    if (e.t === 'shot' && vis) snd(e.k === 'arty' ? e.su ? 'artysu' : 'artyus' : e.k, e.x, e.y); else if (e.t === 'hit' && vis) snd(['bullet', 'tower', 'flak', 'aagun'].includes(e.w) ? 'spark' : e.big ? 'hitbig' : 'hit', e.x, e.y); else if (e.t === 'die' && vis && !e.quiet) snd(e.b ? 'collapse' : UNITS[e.k].cat === 'inf' ? 'cry' : 'boom', e.x, e.y, Math.random() * 99 | 0);
    if (e.t === 'weld' && vis) snd('weld', e.x, e.y); if (['shovel', 'dug', 'undig'].includes(e.t) && vis) snd(e.t, e.x, e.y); if (e.t === 'jump' && vis) { snd('chute', e.x, e.y); if (foe(ME, e.o)) herald('raid', '', true); } if (e.t === 'dropready' && e.o === ME) { herald('drop', 'انقر الصورة الدائرية ثم المكان'); snd('ready'); } if (e.t === 'dropgo' && e.o === ME) { herald('dropgo'); snd('props'); }
    if (e.t === 'taken') { if (e.o === ME) { snd('cap'); herald(e.k === 'oil' ? 'oil' : 'taken', bname(e.k, G.players[ME].fac)); } else if (e.old === ME) { snd('alert'); herald(e.k === 'oil' ? 'oillost' : 'stolen', '', true); } refresh(true); } if (e.t === 'taking' && e.o === ME) { snd('alert'); herald('taking', bname(e.k, G.players[ME].fac), true); }
    if (e.t === 'bridge') { if (vis) snd(e.down ? 'collapse' : 'mended', e.x, e.y); if (W.seen[cellOf(e.x, e.y)]) herald(e.down ? 'brdown' : 'brup'); } if (e.t === 'tick' && vis) snd('tick', e.x, e.y); if (e.t === 'fuse' && vis) snd('fuse', e.x, e.y); if (e.t === 'mended' && vis) snd('mended', e.x, e.y); if (e.t === 'deploy' && vis) snd('deploy', e.x, e.y); if (e.t === 'hqlost' && e.o === ME) herald('hqlost', '', true); if (e.t === 'unload' && e.o === ME) snd('door');
    if (e.t === 'plate' && vis) snd('plate', e.x, e.y); if (e.t === 'smoke' && vis) snd('smoke', e.x, e.y); if (e.t === 'ore' && e.o === ME) snd('coin', e.x, e.y); if (e.t === 'enter' && vis) snd('door', e.x, e.y);
    if (e.t === 'yell' && vis) { const L = CRY[e.why], s = L[Math.random() * L.length | 0]; if (e.o === ME) { if (R.says.length < 4) R.says.push({ id: e.id, x: e.x, y: e.y, s, l: 2.2 }); if (!Snd.shout(e.why, e.x, e.y, e.id, G.players[e.o].fac === 'su', L.indexOf(s))) snd('yell', e.x, e.y, e.id); } else if (!Snd.shout(e.why, e.x, e.y, e.id, G.players[e.o].fac === 'su')) snd('yell', e.x, e.y, e.id); }
    if (e.t === 'power' && e.o === ME) { if (e.low) { snd('powerdown'); herald('low', `البناء والإنتاج بسرعة ${Math.round(pace(G.players[ME]) * 100)}%، والمضادات متوقفة`, true); } else { snd('powerup'); herald('power'); } }
    if (e.t === 'built' && e.o === ME && e.k === 'fob') { herald('fob', 'ابنِ حولها الآن'); snd('ready'); refresh(true); } else if (e.t === 'built' && e.o === ME) { snd('ready'); const F = FACTIONS[G.players[ME].fac], nw = Object.keys(UNITS).filter(u => UNITS[u].fac === G.players[ME].fac && UNITS[u].tech === e.k); nw.length && hasB(ME, 'factory') ? herald('tech', nw.map(u => F.units[u]).join('، ')) : herald('built', bname(e.k, G.players[ME].fac)); refresh(true); }
    if (e.t === 'rank' && e.o === ME) { snd('rank', e.x, e.y); if (e.r === 3) Snd.announce('elite'), toast('ثلاث نجوم: ' + (FACTIONS[G.players[ME].fac].units[e.k] || BNAMES[e.k]) + (UNITS[e.k]?.cat === 'inf' ? '، تتعافى تلقائيًا' : '، إصلاح تلقائي'), '#ffd65a'); }
    if (e.t === 'bomb' && vis) snd('bomb', e.x, e.y);
    if (e.t === 'enter' && e.o === ME && ui.sel.includes(e.u)) ui.sel = ui.sel.filter(i => i !== e.u);
    if (e.t === 'made' && e.o === ME) { herald('made', FACTIONS[G.players[ME].fac].units[e.k]); snd('unit'); if (UNITS[e.k].plane) snd('jet'); }
    if (e.t === 'cap') { if (e.o === ME) { snd('cap'); herald('point'); } else if (e.old === ME) { snd('alert'); herald('lost'); } }
    if (e.t === 'alert' && e.o === ME) { const k = e.k === 'miner' ? 'miner' : e.b ? 'base' : 'army'; if (performance.now() >= (Snd.cool[k] || 0)) { if (k !== 'army') snd('alert'); herald(k, k === 'base' ? bname(e.k, G.players[ME].fac) : '', k !== 'army'); } }
    if (e.t === 'out' && foe(ME, e.o)) herald('out', G.players[e.o].name || FACTIONS[G.players[e.o].fac].name); else if (e.t === 'out' && Net.play && !G.over) { snd('lose'); toast(e.o === ME ? 'سقط مقرك. تتابع بقية المعركة متفرجًا' : `سقط مقر حليفك ${G.players[e.o].name}`); }
  }
  W.ev.length = 0; if (G.over) end();
}
function sheet(h) { if (h !== null) { $('sheet').className = ''; $('sheet').innerHTML = h; } $('veil').hidden = false; $('veil').scrollTop = 0; if (h !== null) $('sheet').querySelector('button')?.focus(); $('sheet').onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a === 'go') pause(false); if (a === 'look') { $('veil').hidden = true; $('bReport').hidden = false; } if (a === 'again') { const m = G.opt.map; if (m.startsWith('rnd:')) { opt.map = 'rnd'; opt.seed = +m.slice(4); } else opt.map = m; begin(); } if (a === 'menu') quit(); if (a === 'hold') { pause(false); Net.toggleHold(true); } if (a === 'free') Net.toggleHold(false); if (a === 'without') Net.without(); if (a === 'room') { running = false; Net.back(); $('game').hidden = true; $('menu').hidden = false; ME = 0; paintMenu(); hero(); $('friends').scrollIntoView({ block: 'center' }); } }; }
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function end() {
  const net = Net.play, w = won(), s = G.players[ME].stats; if (!net) store.set('save', null); if (w || net) W.vis.fill(1), W.seen.fill(1); snd(w ? 'win' : 'lose'); herald(w ? 'win' : 'lose', '', !w); const mine = G, champ = net && !w ? G.players.filter(p => p.team === G.win).map(p => p.name || 'الكمبيوتر') : [];
  setTimeout(() => { if (!running || G !== mine || !G.over) return; const line = w ? 'لم يبق على الخريطة مقر لأي خصم.' : net ? champ.length ? `الفائز: ${champ.map(Net.tidy).join(' و')}` : 'سقطت كل المقرات.' : 'سقط مقرك، ولم تبق لك قاعدة على الخريطة.';
    Report.show($('sheet'), { win: w, net, line, buttons: `${net && Net.play ? '<button class="main" data-a="room">العودة إلى الغرفة</button>' : net ? '' : '<button class="main" data-a="again">معركة جديدة</button>'}<button data-a="look">شاهد الخريطة</button><button data-a="menu">القائمة</button>` }); sheet(null); }, 1600);
}
function pause(v) { if (G.over || Net.play && Net.hold) return; paused = v; if (v && Net.play) sheet(`<h2>المعركة مستمرة</h2><p>صديقك ما زال يلعب. لتستريحا معًا أوقف المعركة للجميع.</p><div class="row"><button class="main" data-a="go">متابعة</button><button data-a="hold">إيقاف للجميع</button><button data-a="menu">انسحاب</button></div>`); else if (v) { store.set('save', saveGame()); sheet(`<h2>استراحة</h2><div id="keys">${KEYS.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div><div class="row"><button class="main" data-a="go">متابعة</button><button data-a="again">إعادة المعركة</button><button data-a="menu">حفظ والخروج</button></div>`); } else { $('veil').hidden = true; last = performance.now(); R.cv.focus({ preventScroll: true }); } }

// ---------- أوامري ----------
// ضد الكمبيوتر تُنفَّذ فورًا، ومع الأصدقاء تُرسل لتُنفَّذ على كل الأجهزة معًا
const act = c => { if (!Net.play) return exec(ME, c); const no = check(ME, c); if (!no) Net.send(c); return no; };
const order = (ids, k, x = 0, y = 0, id = 0) => act({ a: 'ord', ids, k, x, y, id });

// ---------- لوحة الأوامر ----------
// شاشة واسعة: لوحة جانبية فيها الموارد أيضًا. شاشة صغيرة: لوحة سفلية
const side = matchMedia('(min-width:901px) and (min-height:540px)'), layout = () => { $('game').classList.toggle('side', side.matches); const q = ['cash', 'power', 'pop'].map($); side.matches ? $('hud').append(...q) : $('top').prepend(...q); if (running) resize(); }; side.addEventListener('change', layout);
$('cash').insertAdjacentHTML('afterbegin', glyph('coin')); layout();
const TABS = [['bld', 'المباني'], ['inf', 'المشاة'], ['veh', 'المركبات'], ['tnk', 'الدبابات'], ['air', 'الطيران']];
const WHY = { no: 'لا يمكن تنفيذ هذا الآن', lock: 'المبنى المطلوب غير متوفر', money: 'الموارد لا تكفي', cap: 'بلغت سعة الجيش، ابنِ مستودعًا', full: 'قائمة الإنتاج ممتلئة', busy: 'يمكن بناء مبنيين فقط في وقت واحد', pads: 'كل قاعدة جوية تتسع لـ4 طائرات', place: 'لا يمكن البناء هنا، اختر أرضًا خالية قرب قاعدتك' };
// الدبابات الخاصة تبقى مخفية حتى يُبنى ما يفتحها
const tabList = () => ui.tab === 'bld' ? Object.keys(BLDS).filter(k => k !== 'hq' && k !== 'house' && !BLDS[k].hidden) : Object.keys(UNITS).filter(k => (UNITS[k].tab || UNITS[k].cat) === ui.tab && (!UNITS[k].fac || !lockOf(ME, k)));
function buildTabs() {
  $('tabs').innerHTML = TABS.map(([k, t]) => `<button role="tab" data-k="${k}" aria-selected="${k === ui.tab}">${glyph(k)}<span>${t}</span></button>`).join(''); const p = G.players[ME], F = FACTIONS[p.fac];
  const list = tabList(); ui.sig = list.join();
  $('cards').replaceChildren(...list.map(k => { const b = el(`<button data-k="${k}" title="${DESC[k]}"><b>${BLDS[k] ? bname(k, p.fac) : F.units[k]}</b><small></small><s>${glyph('lock')}</s>${BLDS[k] && (BLDS[k].use || BLDS[k].sup) ? `<i class="pw${BLDS[k].sup ? ' up' : ''}">${BLDS[k].sup ? '+' + BLDS[k].sup : BLDS[k].use}</i>` : ''}<u></u><em hidden></em></button>`); b.prepend(icon(k, p.fac, p.col)); return b; })); $('cards').scrollTop = 0;
  if (ui.tab === 'tnk') { const rest = Object.keys(UNITS).filter(k => UNITS[k].tab === 'tnk' && UNITS[k].fac === p.fac && lockOf(ME, k)); if (rest.length) $('cards').append(el(`<p class="hint">${rest.length === 1 ? 'دبابة أخرى تظهر' : rest.length === 2 ? 'دبابتان أخريان تظهران' : rest.length + ' دبابات أخرى تظهر'} بعد بناء ${[...new Set(rest.map(k => BNAMES[UNITS[k].tech]))].join(' و')}</p>`)); }
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { ui.tab = b.dataset.k; ui.place = null; buildTabs(); refresh(true); snd('click'); } };
const press = k => {
  const lock = lockOf(ME, k); if (lock) { snd('no'); toast('يتطلب: ' + BNAMES[lock]); return; }
  if (BLDS[k]) { if (ui.place === k) ui.place = null; else if (G.players[ME].money < BLDS[k].cost) { snd('no'); toast(WHY.money); Snd.announce('poor'); return; } else { ui.place = k; const m = toWorld(R.w / 2, R.h / 2); aim(m); } snd('click'); }
  else { const r = act({ a: 'que', k }); if (r) { snd('no'); toast(r === 'cap' && G.players[ME].cap >= CAP.max ? `بلغت الحد الأقصى للجيش، ${CAP.max} وحدة` : WHY[r] || ''); if (r === 'money') Snd.announce('poor'); } else snd('click'); } refresh(true);
};
$('cards').onclick = e => { const b = e.target.closest('button'); if (b) press(b.dataset.k); };
$('cards').oncontextmenu = e => { e.preventDefault(); const b = e.target.closest('button'); if (b && UNITS[b.dataset.k] && !act({ a: 'deq', k: b.dataset.k })) { snd('click'); refresh(true); } };
$('cmd').innerHTML = [['army', 'كل الجيش'], ['dig', 'تمترس'], ['move', 'انسحاب'], ['stop', 'توقف'], ['fix', 'إصلاح الكل'], ['sell', 'بيع مبنى'], ['clear', 'إلغاء'], ['box', 'تحديد باللمس'], ['home', 'المقر']].map(([k, t]) => `<button data-k="${k}" title="${t}">${glyph(k)}<span>${t}</span></button>`).join('');
$('cmd').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) cmd(k); };
function cmd(k) { if (k === 'army') ui.sel = G.units.filter(u => u.o === ME && u.hp > 0 && (UNITS[u.k].dmg && !UNITS[u.k].plane || u.k === 'repair')).map(u => u.id); if (k === 'amove' || k === 'move' || k === 'sell') ui.mode = ui.mode === k ? null : k; if (k === 'dig') { if (!FACTIONS[G.players[ME].fac].dig) { toast('التمترس ميزة الرماة الأمريكيين'); return; } const L = ui.sel.filter(i => { const u = get(i); return u && !isB(u) && canDig(u); }); if (!L.length) { snd('no'); toast('التمترس لفرق الرماة فقط، حدد فرقة رماة أولًا'); return; } order(L, 'dig'); } if (k === 'stop') order(ui.sel, 'stop'); if (k === 'fix') return fixAll(); if (k === 'clear') { ui.sel = []; ui.place = null; ui.mode = null; ui.dropW = null; } if (k === 'box') touchBox = !touchBox; if (k === 'home') home(); snd('click'); refresh(true); }
function fixOne(b) { if (!b.rep && G.players[ME].money < 1) { snd('no'); toast(WHY.money); return; } const on = !b.rep; act({ a: 'rep', ids: [b.id], on }); snd('fix'); if (on) toast(`إصلاح ${BNAMES[b.k]}، التكلفة ${fixCost(b)}`, '#ffd65a'); refresh(true); }
function fixAll() { // ضغطة تبدأ إصلاح كل المتضرر، وثانية توقفه
  const all = G.blds.filter(damaged), idle = all.filter(b => !b.rep); if (!all.length) { toast('كل مبانيك سليمة'); snd('click'); return; }
  if (idle.length) { act({ a: 'rep', ids: idle.map(b => b.id), on: true }); toast(`إصلاح ${all.length === 1 ? 'مبنى واحد' : all.length === 2 ? 'مبنيين' : all.length < 11 ? all.length + ' مبانٍ' : all.length + ' مبنى'}، التكلفة ${all.reduce((s, b) => s + fixCost(b), 0)}`, '#ffd65a'); } else { act({ a: 'rep', ids: all.map(b => b.id), on: false }); toast('توقف الإصلاح'); } snd('fix'); refresh(true);
}
let infoKey = '';
function refresh(force) {
  const p = G.players[ME]; if (tabList().join() !== ui.sig) buildTabs(); $('money').textContent = Math.floor(p.money); $('rate').textContent = `+${Math.round(p.rate + (p.gavg || 0))} في الثانية`; { const w = $('power'); w.classList.toggle('low', !!p.low); w.firstElementChild.textContent = p.low ? `${p.use} من ${p.sup}، السرعة ${Math.round(pace(p) * 100)}%` : `الطاقة ${p.use} من ${p.sup}`; w.lastElementChild.firstElementChild.style.width = Math.min(100, p.use / (p.sup || 1) * 100) + '%'; w.title = p.low ? 'عجز في الطاقة: البناء والإنتاج أبطأ. ابنِ محطة طاقة' : 'المستهلك من المتاح'; } { const mx = p.cap >= CAP.max; $('pop').textContent = `الجيش ${p.pop} من ${p.cap}${mx ? '، الحد الأقصى' : ''}`; $('pop').title = mx ? 'بلغت الحد الأقصى، والمستودعات الإضافية تزيد الدخل فقط' : `كل مستودع إمداد يضيف ${CAP.depot} وحدات، والحد الأقصى ${CAP.max}`; } $('clock').textContent = mmss(G.time);
  const nf = G.players.filter(q => foe(ME, q.i) && q.alive).length; { const tag = (q, t) => `<i class="${q.alive ? '' : 'out'}" style="background:${q.col}" title="${FACTIONS[q.fac].name}"></i><span class="${q.alive ? '' : 'out'}">${t}</span>`, nm = q => q.name ? Net.tidy(q.name) : FACTIONS[q.fac].short, O = G.players.filter(q => q.i !== ME), pal = O.filter(q => !foe(ME, q.i)); $('foesBar').innerHTML = (pal.length ? '<span>معك</span>' + pal.map(q => tag(q, nm(q))).join('') : '') + `<span>${nf === 1 ? 'خصم واحد' : nf === 2 ? 'خصمان' : nf + ' خصوم'}</span>` + O.filter(q => foe(ME, q.i)).map(q => tag(q, nm(q))).join(''); }
  for (const b of $('cards').querySelectorAll('button')) { const k = b.dataset.k, lk = lockOf(ME, k), c = BLDS[k] ? BLDS[k].cost : costOf(p, k), sec = Math.round(timeOf(p, k) / pace(p)); b.title = `${DESC[k]}. المدة ${sec} ثانية`; b.className = lk ? 'lock' : p.money < c ? 'poor' : ''; if (ui.place === k) b.classList.add('on'); b.querySelector('small').textContent = lk ? BNAMES[lk] : c; b.setAttribute('aria-label', `${b.querySelector('b').textContent}، ${lk ? 'يتطلب ' + BNAMES[lk] : c}`); let pr = 0, n = 0; if (UNITS[k]) { const q = p.q[UNITS[k].cat]; n = q.filter(i => i.k === k).length; if (q[0]?.k === k) pr = q[0].t; } else { const w = G.blds.filter(x => x.o === ME && x.k === k && x.done < 1); n = w.length; if (n) pr = w[0].done; } { const u = b.querySelector('u'), v = Math.round(pr * 100); u.hidden = !n; if (u.dataset.v !== '' + v) { u.dataset.v = v; u.style.setProperty('--p', v + '%'); u.textContent = v + '%'; } } const em = b.querySelector('em'); em.hidden = !n; em.textContent = n; }
  for (const b of $('cmd').children) b.classList.toggle('on', b.dataset.k === ui.mode || b.dataset.k === 'fix' && G.blds.some(x => x.o === ME && x.rep) || b.dataset.k === 'box' && touchBox);
  { const D = $('dial'); D.hidden = p.fac !== 'us'; if (!D.hidden) { drawDial($('dialC'), p); D.classList.toggle('on', ui.mode === 'drop'); D.style.bottom = (side.matches ? 0 : $('console').offsetHeight) + 14 + 'px'; } } if (G.units.some(u => u.k === 'airship' && foe(ME, u.o) && isVis(u.x, u.y))) herald('ship', 'جهّز الدفاع الجوي', true);
  { const b = $('cmd').querySelector('[data-k=dig]'), L = ui.sel.map(get).filter(u => u && !isB(u) && canDig(u)), t = L.length && L.every(u => u.dig > 0) ? 'فك التمترس' : 'تمترس'; b.hidden = !FACTIONS[p.fac].dig; b.style.opacity = L.length ? '' : .45; if (b.title !== t) { b.title = t; b.querySelector('span').textContent = t; } } $('cmd').querySelector('[data-k=box]').hidden = !matchMedia('(any-pointer:coarse)').matches; hoverAt();
  const s = ui.sel.map(get).filter(Boolean), F = FACTIONS[p.fac]; let h = '', key = s.map(e => e.id + (e.rep ? 'r' : '') + (e.pri ? 'p' : '') + (e.rally ? 'l' : '') + (e.done < 1 ? 'b' + Math.round(pace(p) * 100) : '') + (isB(e) ? 'm' + makersOf(ME, e.k).length + (makerOf(ME, e.k) === e) + ui.mode : '') + (e.rank || '') + (e.dig >= 1 ? 'd' : '') + (e.in ? 'h' + e.in.map(m => m.rank).join('') : '')).join();
  $('info').classList.toggle('tall', s.length > 1 || !!s[0] && isB(s[0]));
  if (!s.length) h = `<h3>${F.name}</h3><p>${ui.place ? 'اختر موقعًا قرب مبانيك.' : 'اختر وحدة أو مبنى لإصدار الأوامر.'}</p>`;
  else if (s.length === 1) { const e = s[0], b = isB(e), d = def(e); h = `<h3>${b ? e.k === 'house' ? HNAME[e.st || 0] : bname(e.k, p.fac) : F.units[e.k]}${e.rank ? ` ${RANK.name[e.rank]}` : ''}</h3><div class="hp"><i style="width:${e.hp / e.max * 100}%"></i></div>${b ? '' : `<p>${e.rank >= 3 ? (d.cat === 'inf' ? 'تتعافى تلقائيًا. ' : 'إصلاح تلقائي. ') : ''}${DESC[e.k]}</p>`}` + (b && e.done < 1 ? `<p>قيد البناء${p.low && e.k !== 'power' ? `، والعجز في الطاقة يبطئه إلى ${Math.round(pace(p) * 100)}%` : ''}</p>` : '') + (b ? `<div class="row">${PROD.includes(e.k) && e.done >= 1 ? `<button data-a="rally" class="${ui.mode === 'rally' ? 'on' : ''}">${e.rally ? 'انقل العلم' : 'نقطة التجمع'} (G)</button>${e.rally ? '<button data-a="unrally">أزل العلم</button>' : ''}${makersOf(ME, e.k).length > 1 ? makerOf(ME, e.k) === e ? '<button class="on" disabled>★ المبنى المنتج</button>' : '<button data-a="prime">أنتِج من هنا</button>' : ''}` : ''}<button data-a="rep">${e.rep ? 'أوقف الإصلاح' : 'إصلاح'} <span id="rc"></span></button>${e.k === 'house' ? '<button data-a="out">إخراج الجنود (U)</button>' : canSell(e) ? `<button data-a="sell">بيع بـ${sellPrice(e)}</button>` : ''}</div>${e.in ? `<p>الفرق ${e.in.length} من ${e.room}: ${e.in.map(m => F.units[m.k] + (m.rank ? ' ' + RANK.name[m.rank] : '')).join('، ')}</p>` : ''}<p>${e.rank >= 3 ? 'إصلاح تلقائي. ' : ''}${DESC[e.k]}${d.sup ? `، ينتج ${d.sup} طاقة` : d.use ? `، يستهلك ${d.use} طاقة` : ''}</p>` : `${e.in ? `<p>${e.in.length ? `الركاب ${loadOf(e)} من ${e.room}: ` + e.in.map(m => F.units[m.k]).join('، ') : 'فارغة، تتسع لـ' + e.room}</p>${e.in.length ? '<div class="row"><button data-a="out">إنزال هنا (U)</button></div>' : ''}` : ''}${d.deploy ? '<div class="row"><button data-a="deploy">انشر القاعدة هنا (U)</button></div>' : ''}<p>${e.dig >= 1 ? 'خلف متراس: نصف الضرر ومدى أبعد. ' : ''}<span id="ld"></span>القوة ${Math.ceil(e.hp)}${d.dmg ? `، الضرر ${d.dmg}، المدى ${d.range}` : ''}</p>`); }
  else { const n = {}; for (const e of s) n[e.k] = (n[e.k] || 0) + 1; h = `<h3>${s.length} ${s.length < 11 ? 'وحدات' : 'وحدة'}</h3><div class="row">${Object.entries(n).map(([k, v]) => `<button data-t="${k}">${F.units[k]} ${v}</button>`).join('')}</div>`; key += h; }
  if (force || key !== infoKey || !s.length || s.length > 1 && key !== infoKey) { if (force || key + ui.place !== refresh.k) { $('info').innerHTML = h; const e = s.length === 1 && s[0]; if (e && e.k !== 'house') { const q = icon(e.k, p.fac, e.k === 'oil' ? p.col : p.col); q.className = 'por'; $('info').prepend(q); } } infoKey = key; refresh.k = key + ui.place; } else if (s.length === 1) $('info').querySelector('.hp i').style.width = s[0].hp / s[0].max * 100 + '%';
  const rc = $('rc'); if (rc && s[0]) rc.textContent = fixCost(s[0]) || '';
  const ld = $('ld'), e0 = s[0]; if (ld && e0) ld.textContent = e0.k === 'miner' ? `الحمولة ${Math.round(e0.load || 0)} من ${UNITS.miner.cap}. ` : UNITS[e0.k]?.plane ? `الذخيرة ${Math.floor(e0.ammo ?? 0)} من ${UNITS[e0.k].ammo}. ` : '';
}
$('info').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = get(ui.sel[0]); if (b.dataset.t) ui.sel = ui.sel.filter(i => get(i)?.k === b.dataset.t); else if (s && b.dataset.a === 'rep') { if (s.rep || s.hp < s.max) fixOne(s); else toast('المبنى سليم'); return; } else if (s && b.dataset.a === 'rally') { setRally(); return; } else if (s && b.dataset.a === 'prime') { act({ a: 'prime', id: s.id }); toast(`الوحدات الجديدة تخرج من هذا المبنى`, G.players[ME].col); } else if (s && b.dataset.a === 'unrally') act({ a: 'rally', id: s.id, off: 1 }); else if (s && b.dataset.a === 'out') unload(s); else if (s && b.dataset.a === 'deploy') tryDeploy(s); else if (s && b.dataset.a === 'sell') sellIt(s); snd('click'); refresh(true); };

// ---------- الإدخال ----------
const cv = $('cv'), ptr = new Map(); let down = null, pinch = null, lastTap = { t: 0, id: 0 };
const aim = w => { if (!ui.place) return; const d = BLDS[ui.place]; ui.ptx = Math.round(w.x / TILE - d.w / 2); ui.pty = Math.round(w.y / TILE - d.h / 2); };
function pick(w, mineOnly) { if (ISO) return pickIso(w, mineOnly); let best = null, bd = 1e9; for (const u of G.units) { if (u.hp <= 0 || u.o === ME && (UNITS[u.k].cargo || u.para > 0) || (u.o !== ME && (mineOnly || !isVis(u.x, u.y)))) continue; const y = UNITS[u.k].cat === 'air' && !u.land ? u.y - liftOf(u) : u.y, d = Math.hypot(u.x - w.x, y - w.y); if (d < UNITS[u.k].r + (UNITS[u.k].cat === 'inf' ? 13 : 9) / R.cam.z && d < bd) { bd = d; best = u; } } if (best) return best; return G.blds.find(b => (b.o === ME || known(ME, b) && !mineOnly) && w.x >= b.tx * TILE && w.y >= b.ty * TILE - 10 && w.x <= (b.tx + b.w) * TILE && w.y <= (b.ty + b.h) * TILE) || null; }
function tryPlace(w) { aim(w); const r = act({ a: 'put', k: ui.place, x: ui.ptx, y: ui.pty }); if (r) { snd('no'); toast(WHY[r] || ''); } else { snd('place'); ui.place = null; } refresh(true); }
const setRally = () => { const b = get(ui.sel[0]); if (!b || !isB(b) || b.o !== ME || !PROD.includes(b.k)) { snd('no'); toast('اختر ثكنة أو مصنعًا أولًا'); return; } ui.mode = ui.mode === 'rally' ? null : 'rally'; snd('click'); if (ui.mode) toast('انقر المكان الذي تتجمع فيه الوحدات الجديدة'); hoverAt(); refresh(true); };
const PROD = ['barracks', 'smelter', 'factory', 'helipad', 'expand'];
const padAt = w => { for (let i = 0; i < W.bridges.length; i++) for (let k = 0; k < 2; k++) { const e = W.bridges[i].ends[k]; if (W.seen[cellOf(e.x, e.y)] && Math.abs(e.x - w.x) < 23 && Math.abs(e.y - w.y) < 23) return i * 2 + k; } return -1; };
const padFor = (p, us) => us.filter(u => u.k === (G.bridges[p >> 1].down ? 'eng' : 'sapper'));
const padTip = p => { snd('no'); toast(G.bridges[p >> 1].down ? 'الجسر مهدّم: حدد مهندسًا ثم انقر المربع لإصلاحه' : `لتفجير الجسر حدد ${FACTIONS[G.players[ME].fac].units.sapper} ثم انقر المربع`); };
const reply = (us, atk) => { const u = us[Math.random() * us.length | 0], d = UNITS[u.k]; if (d.cat === 'inf' && Snd.shout(atk ? 'atk' : 'ack', undefined, undefined, u.id, G.players[ME].fac === 'su')) return; snd(d.cat === 'inf' ? atk ? 'ackatk' : 'ack' : d.plane ? 'jet' : u.k === 'airship' ? 'balloon' : d.cat === 'air' ? 'rotor' : 'engine', undefined, undefined, u.id); };
const canSell = b => b && isB(b) && b.o === ME && b.done >= 1 && !['hq', 'house', 'oil'].includes(b.k), sellPrice = b => Math.round(BLDS[b.k].cost * .5);
function sellIt(b) { const v = sellPrice(b), n = bname(b.k, G.players[ME].fac); if (act({ a: 'sell', id: b.id })) { snd('no'); toast('لا يمكن بيع آخر قاعدة لديك'); return; } snd('coin'); toast(`بيع ${n} بمبلغ ${v}`, '#ffd65a'); ui.sel = []; }
function sellAt(w) { const b = pick(w, true); if (canSell(b)) { sellIt(b); ui.mode = null; } else { snd('no'); toast('انقر أحد مبانيك لبيعه، ما عدا المقر والبيوت ومحطات النفط'); } refresh(true); }
const badgeAt = w0 => { const w = ISO ? pvo(w0) : w0; return (ui.bl || []).find(b => Math.hypot(b.x - w.x, b.y - w.y) < b.r + 4 / R.cam.z); };
function useBadge(b) { const t = get(b.id); if (!t) return; if (b.k === 'out') { unload(t); refresh(true); return; } const us = ui.sel.map(get).filter(e => e && !isB(e) && e !== t); if (b.k === 'take') takeIt(us, t); else { const L = us.filter(u => fits(u.k, t)); order(L.map(u => u.id), 'enter', 0, 0, t.id); reply(L); } R.pings.push({ x: t.x, y: t.y, l: .5, c: '#ffffff' }); refresh(true); }
function takeIt(us, t) { const e = us.filter(u => u.k === 'eng').sort((a, b) => dist(a, t) - dist(b, t))[0]; if (!e) return false; order([e.id], 'take', 0, 0, t.id); reply([e]); R.pings.push({ x: t.x, y: t.y, l: .5, c: '#ffd65a' }); return e; }
function unload(s) { const h = s.k === 'hauler'; if (act({ a: 'out', id: s.id }) || h) return; snd('door'); if (isB(s)) ui.sel = []; }
function tryDeploy(s) { if (!act({ a: 'dep', id: s.id })) { ui.sel = []; } else { snd('no'); toast('تحتاج أرضًا منبسطة خالية 3×3، بعيدة قليلًا عن نقاط الإمداد والمعادن'); } }
function launch(w) { const p = G.players[ME]; if (!act({ a: 'drop', x: w.x, y: w.y })) { ui.mode = null; ui.dropW = null; R.pings.push({ x: w.x, y: w.y, l: .7, c: '#ffd65a' }); } else snd('no'); refresh(true); }
function dial() { // زر المظليين
  const p = G.players[ME]; if (ui.mode === 'drop') { ui.mode = null; ui.dropW = null; snd('click'); return; }
  if (!p.dropT) { snd('no'); toast('الإنزال المظلي يتطلب محطة رادار وقاعدة جوية'); } else if (!(p.drop >= 1)) { snd('no'); toast(p.low ? 'الطاقة منخفضة، والعداد متوقف' : `المظليون يحتاجون ${Math.ceil((1 - (p.drop || 0)) * p.dropT)} ثانية`); } else { ui.mode = 'drop'; ui.place = null; snd('click'); toast('اختر منطقة الإنزال على الأرض أو الخريطة المصغرة', '#ffd65a'); }
}
// النقر بعيدًا عن العدو أثناء الاشتباك انسحاب: تتحرك القوة فورًا وهي ترد بالنار، ولا تقف لتقاتل
function falling(us, w) {
  const L = us.filter(u => UNITS[u.k].cat !== 'air'); if (!L.length || !L.some(u => u.tg && get(u.tg) || G.time - u.hitAt < 4)) return false; const cx = L.reduce((s, u) => s + u.x, 0) / L.length, cy = L.reduce((s, u) => s + u.y, 0) / L.length; let ex = 0, ey = 0, n = 0;
  for (const e of [...G.units, ...G.blds]) { if (e.hp <= 0 || !foe(ME, e.o) || !def(e).dmg || !sees(ME, e)) continue; const d = Math.hypot(e.x - cx, e.y - cy); if (d > 13 * TILE) continue; const q = 1 / (60 + d); ex += e.x * q; ey += e.y * q; n += q; }
  if (!n) return false; ex = ex / n - cx; ey = ey / n - cy; const mx = w.x - cx, my = w.y - cy, m = Math.hypot(mx, my), e = Math.hypot(ex, ey) || 1; return m > 2 * TILE && (mx * ex + my * ey) / (m * e) < .1;
}
function command(w, type) {
  if (type === 'drop') return launch(w);
  if (type === 'rally') { const b = get(ui.sel[0]); ui.mode = null; if (b && isB(b) && b.o === ME && PROD.includes(b.k)) { act({ a: 'rally', id: b.id, x: w.x, y: w.y }); R.pings.push({ x: w.x, y: w.y, l: .7, c: G.players[ME].col }); snd('rally'); toast(`ثُبّت علم التجمع لـ${bname(b.k, G.players[ME].fac)}`, G.players[ME].col); } refresh(true); return; }
  if (type === 'sell') return sellAt(w);
  { const p = padAt(w), us = ui.sel.map(get).filter(e => e && !isB(e)); if (p >= 0 && us.length) { const L = padFor(p, us); if (L.length) { const e = W.bridges[p >> 1].ends[p & 1]; order([L[0].id], 'bridge', 0, 0, p); R.pings.push({ x: e.x, y: e.y, l: .5, c: '#ffd65a' }); reply(L); ui.mode = null; return; } if (us.some(u => u.k === 'eng' || u.k === 'sapper')) return padTip(p); } }
  const us = ui.sel.map(get).filter(e => e && !isB(e)), t = pick(w);
  if (!us.length) return;
  { const o = !(t && foe(ME, t.o)) && oreHit(w), M = o ? us.filter(u => u.k === 'miner') : []; if (M.length) { const X = (o.x + .5) * TILE, Y = (o.y + .5) * TILE, rest = us.filter(u => u.k !== 'miner'); order(M.map(u => u.id), 'move', X, Y); if (rest.length) order(rest.map(u => u.id), type, w.x, w.y); R.pings.push({ x: X, y: Y, l: .6, c: ORE[o.k].col }); snd('pick', X, Y); reply(M); toast(`إلى تعدين ${o.k === 'gold' ? 'الذهب' : o.k === 'gem' ? 'الجواهر' : 'الألماس'}`, ORE[o.k].col); ui.mode = null; return; } }
  const ids = us.map(u => u.id), foot = us.filter(u => UNITS[u.k].cat === 'inf').map(u => u.id);
  const en1 = us.some(u => u.k === 'eng'), all1 = us.every(u => u.k === 'eng');
  if (t && isB(t) && t.o !== ME && t.k !== 'house' && (en1 || t.k === 'oil' && t.o < 0)) {
    if (canTake(ME, t)) { if (!en1) { snd('no'); toast('محطة النفط يشغّلها مهندس'); } else { const e = takeIt(us, t), rest = us.filter(u => u !== e && u.k !== 'eng').map(u => u.id); if (rest.length) foe(ME, t.o) ? order(rest, 'amove', t.x, (t.ty + t.h + 2) * TILE) : order(rest, 'amove', t.x, (t.ty + t.h + 1) * TILE); } ui.mode = null; return; }
    if (all1) { snd('no'); toast(isBase(t) ? 'المقر لا يمكن الاستيلاء عليه' : 'أضعف المبنى إلى أقل من نصف قوته أولًا، ثم أرسل المهندس'); ui.mode = null; return; }
  }
  const can = t && !foe(ME, t.o) && (t.in || isB(t) && t.hp < t.max) ? us.filter(u => u !== t && boards(u.k, t)) : [];
  if (can.length) { let L = can.filter(u => fits(u.k, t)); if (isB(t) && !t.in) L = L.slice(0, 1); if (!L.length) { snd('no'); toast(isB(t) ? 'البيت ممتلئ' : 'لا مكان كافٍ فيها'); } else { order(L.map(u => u.id), 'enter', 0, 0, t.id); R.pings.push({ x: t.x, y: t.y, l: .5, c: '#ffffff' }); reply(L); } const rest = ids.filter(i => i !== t.id && !can.some(u => u.id === i)); if (rest.length) order(rest, 'amove', t.x, isB(t) ? (t.ty + t.h + 1) * TILE : t.y); }
  else if (cantAir(us, t)) { snd('no'); toast(AIRMSG(us)); } else if (t && foe(ME, t.o)) { order(ids, 'atk', 0, 0, t.id); R.pings.push({ x: t.x, y: t.y, l: .5, c: '#ff6a50' }); reply(us, true); } else { if (type === 'amove' && falling(us, w)) type = 'move'; order(ids, type, w.x, w.y); R.pings.push({ x: w.x, y: w.y, l: .5, c: type === 'amove' ? '#ffb457' : '#a5f0a0' }); reply(us); } ui.mode = null;
}
function select(w, add) { const e = pick(w, true); const now = performance.now(); if (e && !isB(e) && lastTap.id === e.id && !add && now - lastTap.t < 350) { const a = toWorld(0, 0), b = toWorld(R.w, R.h); ui.sel = G.units.filter(u => u.o === ME && u.k === e.k && (ISO ? inBox(u, 0, 0, R.w, R.h) : u.x > a.x && u.y > a.y && u.x < b.x && u.y < b.y)).map(u => u.id); } else if (!e) { if (!add) ui.sel = []; } else if (add && !isB(e)) ui.sel = ui.sel.includes(e.id) ? ui.sel.filter(i => i !== e.id) : [...ui.sel.filter(i => !isB(get(i))), e.id]; else ui.sel = [e.id]; lastTap = { t: now, id: e?.id || 0 }; if (e) { snd('click'); const c = { barracks: 'inf', smelter: 'veh', expand: 'veh', fob: 'bld', factory: 'tnk', helipad: 'air', airfield: 'air', hq: 'bld' }[e.k]; if (c && c !== ui.tab) { ui.tab = c; buildTabs(); } } refresh(true); }
// المؤشر: أحمر فوق العدو، وشكل مناسب لكل أمر
const cur = (col, d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="#10181c" stroke-width="6"/><path d="${d}" stroke="${col}" stroke-width="3"/></svg>`)}") 16 16, crosshair`;
const CUR = { foe: cur('#ff3b2a', 'M16 3v7M16 22v7M3 16h7M22 16h7M7 16a9 9 0 1 0 18 0a9 9 0 1 0-18 0'), go: cur('#a5f0a0', 'M8 12l8-7 8 7M8 22l8-7 8 7'), own: cur('#ffffff', 'M5 11V5h6M21 5h6v6M27 21v6h-6M11 27H5v-6'), door: cur('#ffffff', 'M9 27V6h14v21M5 27h22M18 17h1'), sell: cur('#ffd65a', 'M16 5a11 11 0 1 0 .1 0M19 12c-1-2-6-2-6 1s6 2 6 5-5 3-6 1M16 9v14'), fix: cur('#ffd65a', 'M6 26L17 15M24 5a6 6 0 1 0 3 8l-5 1-3-3 1-5'), mine: cur('#ffd65a', 'M6 27L19 12M9 7c8-3 16 2 18 13'), dock: cur('#ffd65a', 'M16 4v13M10 12l6 6 6-6M5 20v7h22v-7'), cant: cur('#c9d2d4', 'M16 5a11 11 0 1 0 .1 0M8.500 8.500l15 15'), flag: cur('#ffffff', 'M16 16V3M16 4l10 4-10 4'), no: 'default' };
const AIRMSG = us => us.every(u => !UNITS[u.k].dmg) ? 'هذه الوحدات بلا سلاح' : `لا تصيب الطيران. استخدم فريق دفاع جوي أو بطارية${G.players[ME].fac === 'us' ? ' أو دبابة الصواريخ الموجهة' : ' أو دبابة المدافع الرشاشة'}`, cantAir = (us, t) => t && !isB(t) && flies(t) && foe(ME, t.o) && us.length && !us.some(u => canHit(u, t));
const oreHit = w => { const x = w.x / TILE - .5, y = w.y / TILE - .5; let b = null, d = .95; for (const o of G.gold) { if (o.a < 12 || !W.seen[o.y * W.n + o.x]) continue; const q = Math.hypot(o.x - x, o.y - y); if (q < d) { d = q; b = o; } } return b; };
const fixPick = w => ui.place ? null : G.blds.find(b => { if (!(b.o === ME && (b.rep || damaged(b)))) return false; const p = fixAt(b), q = ISO ? pvo(w) : w; return Math.hypot(p.x - q.x, p.y - q.y) < p.r + 4 / R.cam.z; });
let mouse = null, curNow = '';
function hoverAt() {
  if (!mouse || !running) { ui.hover = 0; ui.mineAt = null; return; } const w = toWorld(mouse.x, mouse.y), t = pick(w), us = ui.sel.map(get).filter(e => e && !isB(e)); ui.hover = t && !ui.place && !ui.box ? t.id : 0;
  const bg = !ui.mode && badgeAt(w); ui.badge = bg ? bg.id + bg.k : 0;
  const pd = t ? -1 : padAt(w); ui.pad = pd;
  const fx = fixPick(w); ui.fix = fx ? fx.id : 0;
  ui.dropW = ui.mode === 'drop' ? w : null;
  const aim3 = ui.mode === 'rally'; ui.aimW = aim3 ? w : null;
  const mn = !ui.mode && !ui.place && !bg && us.some(u => u.k === 'miner'), og = mn && !(t && foe(ME, t.o)) ? oreHit(w) : null; ui.mineAt = og && !ui.box ? og : null;
  const k = bg ? 'door' : og ? 'mine' : mn && t && isB(t) && t.k === 'smelter' && t.o === ME ? 'dock' : ui.mode === 'sell' ? canSell(t) ? 'sell' : 'no' : aim3 ? 'flag' : ui.place ? 'own' : t && isB(t) && us.some(u => u.k === 'eng') && canTake(ME, t) ? 'door' : fx ? 'fix' : cantAir(us, t) ? 'cant' : t && foe(ME, t.o) ? 'foe' : pd >= 0 && us.length && padFor(pd, us).length ? G.bridges[pd >> 1].down ? 'fix' : 'foe' : t && !foe(ME, t.o) && us.some(u => u !== t && fits(u.k, t)) ? 'door' : t && t.k === 'house' && t.o !== ME ? us.length ? 'go' : 'no' : t && t.o === ME ? 'own' : us.length ? 'go' : 'no';
  if (k !== curNow) { curNow = k; cv.style.cursor = CUR[k]; }
}
function boxSelect(b, add) { const a = toWorld(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1)), z = toWorld(Math.max(b.x0, b.x1), Math.max(b.y0, b.y1)); const s0 = G.units.filter(u => u.o === ME && u.hp > 0 && !UNITS[u.k].cargo && !(u.para > 0) && (ISO ? inBox(u, Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.max(b.x0, b.x1), Math.max(b.y0, b.y1)) : u.x > a.x - 8 && u.y > a.y - 8 && u.x < z.x + 8 && u.y < z.y + 8)); const war = s0.filter(u => UNITS[u.k].dmg && !UNITS[u.k].plane), s = (war.length ? s0.filter(u => war.includes(u) || u.k === 'repair') : s0).map(u => u.id); ui.sel = add ? [...new Set([...ui.sel.filter(i => !isB(get(i))), ...s])] : s; if (s.length) snd('click'); refresh(true); }
const pos = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
cv.onpointerdown = e => {
  if (paused) return; e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch {} const p = pos(e); ptr.set(e.pointerId, p);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: R.cam.z }; ui.box = null; down = null; return; }
  const w = toWorld(p.x, p.y), touch = e.pointerType !== 'mouse';
  if (e.button === 2) { if (ui.place) { ui.place = null; refresh(true); } else if (ui.mode) { ui.mode = null; ui.dropW = null; } else ui.sel = []; refresh(true); return; }
  if (e.button === 1) { down = { pan: true, x: p.x, y: p.y }; return; }
  if (e.button === 0) down = { x: p.x, y: p.y, touch, pan: touch && !touchBox, moved: false, add: e.shiftKey };
};
cv.onpointermove = e => {
  const p = pos(e), old = ptr.get(e.pointerId); if (old) ptr.set(e.pointerId, p);
  if (e.pointerType === 'mouse') { const m = 14, dx = p.x < m ? -1 : p.x > R.w - m ? 1 : 0, dy = p.y < m ? -1 : 0; edge = dx || dy ? [dx, dy] : null; }
  if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()]; zoom(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
  if (e.pointerType === 'mouse') { mouse = p; hoverAt(); } aim(toWorld(p.x, p.y)); if (!down) return; if (Math.hypot(p.x - down.x, p.y - down.y) > (down.touch ? 9 : 5)) down.moved = true;
  if (down.pan) { if (old && (down.moved || !down.touch)) { R.cam.x -= (p.x - old.x) / R.cam.z; R.cam.y -= (p.y - old.y) / R.cam.z; clampCam(); } } else if (down.moved && !ui.place) ui.box = { x0: down.x, y0: down.y, x1: p.x, y1: p.y };
};
cv.onpointerup = cv.onpointercancel = e => {
  ptr.delete(e.pointerId); if (pinch) { if (ptr.size < 2) pinch = null; down = null; return; } const d = down, p = pos(e); down = null; if (!d || e.button === 2 || e.type === 'pointercancel') { ui.box = null; return; } const w = toWorld(p.x, p.y);
  if (ui.box) { boxSelect(ui.box, d.add); ui.box = null; if (d.touch) touchBox = false; refresh(true); return; } if (e.button === 1 || d.moved && d.pan) return;
  if (ui.place) return tryPlace(w); const bd = !ui.mode && badgeAt(w); if (bd) return useBadge(bd); const fx = ui.mode ? null : fixPick(w); if (fx) return fixOne(fx); if (ui.mode) { command(w, ui.mode); refresh(true); return; }
  // نقرة يسرى: تحديد إن كانت على وحداتي، وإلا فهي أمر للوحدات المحددة
  const us = ui.sel.map(get).filter(e => e && !isB(e)), t = pick(w), foot = us.some(u => UNITS[u.k].cat === 'inf');
  if (!us.length && !t && padAt(w) >= 0) return padTip(padAt(w));
  if (us.length && !d.add && (!t || t.o !== ME || !ui.sel.includes(t.id) && us.some(u => fits(u.k, t)) || t.k === 'smelter' && us.every(u => u.k === 'miner'))) { command(w, 'amove'); refresh(true); return; }
  select(w, d.add);
};
cv.onpointerleave = () => { edge = null; mouse = null; ui.hover = 0; ui.aimW = null; }; cv.oncontextmenu = e => e.preventDefault();
function zoom(z, sx, sy) { let w = toWorld(sx, sy); if (ISO) w = pvo(w); R.cam.z = clamp(z, .45, 2.6); store.set('zoom', R.cam.z); R.cam.x = w.x - sx / R.cam.z; R.cam.y = w.y - sy / R.cam.z; clampCam(); }
cv.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e); zoom(R.cam.z * Math.exp(-e.deltaY * .0014), p.x, p.y); }, { passive: false });
const mini = $('mini'), mAt = e => { const b = mini.getBoundingClientRect(); const X = (e.clientX - b.left) / b.width, Y = (e.clientY - b.top) / b.height; return ISO ? miniIso(X, Y) : { x: X * W.size, y: Y * W.size }; };
mini.onpointerdown = e => { e.preventDefault(); const w = mAt(e); if (e.button === 2) return command(w, 'amove'); if (ui.mode) return command(w, ui.mode); mini.setPointerCapture(e.pointerId); look(w.x, w.y); }; mini.onpointermove = e => { if (e.buttons & 1 && !ui.mode) { const w = mAt(e); look(w.x, w.y); } }; mini.oncontextmenu = e => e.preventDefault();
addEventListener('keydown', e => {
  if (!running || e.altKey) return; const c = e.code; if (c === 'KeyP' || c === 'Escape' && (paused || !ui.place && !ui.mode && !ui.sel.length)) { pause(!paused); return; } if (paused || G.over) return;
  if (c.startsWith('Arrow')) { keys.add(c); e.preventDefault(); return; } const n = c.startsWith('Digit') ? c[5] : null;
  if (n) { e.preventDefault(); if (e.ctrlKey || e.metaKey) { groups[n] = ui.sel.filter(i => !isB(get(i))); toast(`حُفظت المجموعة ${n}`); } else if (groups[n]?.some(get)) { const g = groups[n].filter(get); if (ui.sel.join() === g.join()) { const u = get(g[0]); look(u.x, u.y); } ui.sel = g; snd('click'); refresh(true); } return; }
  if (e.ctrlKey || e.metaKey) return; if (c === 'KeyA') cmd('amove'); else if (c === 'Equal' || c === 'NumpadAdd') zoomBy(1.2); else if (c === 'Minus' || c === 'NumpadSubtract') zoomBy(1 / 1.2); else if (c === 'KeyV') swapView(); else if (c === 'KeyT' && G.players[ME].fac === 'us') dial(); else if (c === 'KeyU') { for (const u of ui.sel.map(get)) if (u && UNITS[u.k]) { if (UNITS[u.k].deploy) tryDeploy(u); else if (u.in && u.in.length) unload(u); } else if (u && u.in && u.in.length) unload(u); refresh(true); } else if (c === 'KeyX') cmd('sell'); else if (c === 'KeyF') cmd('fix'); else if (c === 'KeyR') cmd('move'); else if (c === 'KeyD') cmd('dig'); else if (c === 'KeyS') cmd('stop'); else if (c === 'KeyE') cmd('army'); else if (c === 'KeyG') setRally(); else if (c === 'Escape') cmd('clear'); else if (c === 'Space' && !e.target.closest('button')) { e.preventDefault(); home(); }
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); edge = null; });
document.addEventListener('visibilitychange', () => { if (!document.hidden && Net.sigs) Net.sigs.kick(); if (document.hidden && running && !paused && !G.over && !Net.play) pause(true); });
const cvRO = new ResizeObserver(() => { if (running) { resize(); clampCam(); } }); cvRO.observe(cv);
const zoomBy = f => { zoom(R.cam.z * f, R.w / 2, R.h / 2); }; $('bIn').onclick = () => zoomBy(1.2); $('bOut').onclick = () => zoomBy(1 / 1.2);
const swapView = () => { const w = toWorld(R.w / 2, R.h / 2); isoMode(!ISO); store.set('iso', ISO ? 1 : 0); initRender(); look(w.x, w.y); hoverAt(); snd('click'); }; $('bView').onclick = swapView; $('bPause').onclick = () => pause(true); $('bReport').onclick = () => { $('bReport').hidden = true; $('veil').hidden = false; }; $('bSpeed').onclick = () => { speed = { 1: 1.5, 1.5: 2, 2: 1 }[speed]; $('bSpeed').textContent = '×' + speed; };
{ const v = store.get('sound'); Snd.mode = v === false ? 0 : typeof v === 'number' ? v : 2; } // القيم القديمة true/false ما زالت مقبولة
const paintSound = () => { $('bSound').textContent = ['صامت', 'بلا كلام', 'الصوت يعمل'][Snd.mode]; }; $('bSound').onclick = () => { Snd.mode = (Snd.mode + 2) % 3; store.set('sound', Snd.mode); paintSound(); if (Snd.mode) wake(); if (Snd.mode < 2) try { speechSynthesis.cancel(); } catch {} }; paintSound();
$('dial').onclick = dial;
// صوت ليلى: تسجيلات إن وُجدت، ثم نطق المنصة بأربعة أصوات، ثم صوت نسائي في المتصفح، وإلا فالنص
const TTSV = [['airy', 'هوائي'], ['glassy', 'صافٍ'], ['buttery', 'دافئ'], ['rounded', 'عميق']];
Snd.ttsVoice = store.get('ttsVoice') || '';
const paintVoices = () => { for (const b of $('voices').children) b.setAttribute('aria-checked', b.dataset.v === Snd.ttsVoice); };
$('voices').innerHTML = TTSV.map(([v, t]) => `<button type="button" role="radio" data-v="${v}">${t}</button>`).join('');
$('voices').onclick = e => { const b = e.target.closest('button'); if (!b) return; wake(); const off = Snd.ttsVoice === b.dataset.v; Snd.ttsVoice = off ? '' : b.dataset.v; store.set('ttsVoice', Snd.ttsVoice); paintVoices(); if (off) { try { Snd.tts.stop(); } catch {} $('voiceNote').textContent = 'أوقفت صوت ليلى. تبقى عباراتها مكتوبة.'; return; } if (Snd.mode < 2) { Snd.mode = 2; store.set('sound', 2); paintSound(); } Snd.cool.hello = Snd.ttsAt = 0; $('voiceNote').textContent = 'اختر الصوت الأنسب، وانقره ثانية لإيقافه.'; Snd.announce('hello', true); };
if (window.claude && window.claude.use) window.claude.use('tts').then(t => { if (!t || Object.keys(CLIPS).length) return; Snd.tts = t; $('voices').hidden = false; $('bVoice').hidden = true; $('voiceNote').textContent = 'جرّب الأصوات الأربعة واختر صوت ليلى.'; paintVoices(); }).catch(() => {});
$('bVoice').onclick = () => { wake(); Snd.cool.hello = 0; if (Snd.mode < 2) { Snd.mode = 2; store.set('sound', 2); paintSound(); } Snd.announce('hello', true); const rec = Object.keys(CLIPS).length, v = rec ? null : Snd.lady(); $('voiceNote').textContent = rec ? 'صوت ليلى مسجل داخل اللعبة.' : v ? 'الصوت: ' + v.name : 'لا يوجد صوت نسائي عربي في هذا المتصفح، فستظهر عبارات ليلى مكتوبة مع نغمة. متصفح Edge فيه أصوات مناسبة.'; };
$('start').onclick = () => { wake(); Net.host && Net.state === 'lobby' ? Net.start() : begin(); }; $('resume').onclick = () => { wake(); const s = store.get('save'); if (s) begin(s); };
const invite = () => { const m = location.hash.match(/room=(\w{6})/i); if (!m || inClaude || Net.state !== 'off' || running) return; paintRoom.code = m[1].toUpperCase(); paintRoom.inv = true; roomNote = ''; paintMenu(); setTimeout(() => { if (innerWidth < 700) $('friends').scrollIntoView({ block: 'end' }); else (opt.name ? $('room').querySelector('[data-a=join]') : $('rName'))?.focus({ preventScroll: true }); }, 300); };
addEventListener('hashchange', invite); invite(); if (!paintRoom.inv) reopen();
{ let T; globalThis.artReady = () => { clearTimeout(T); T = setTimeout(() => { treeFac = ''; paintTree(); if (running) refresh(true); }, 60); }; } // رسوم محسّنة وصلت: أعد رسم الأزرار والدليل
paintMenu(); if (document.fonts) document.fonts.ready.then(hero);
// عند نشر نسخة جديدة أثناء اللعب تعود المعركة إلى مكانها
const hot = window.claude?.hot; hot?.snapshot?.(() => running && !G.over && !Net.play ? { save: saveGame() } : {}); const boot = d => { if (d?.save) begin(d.save); }; hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.frostline = { ui, look, begin, get speed() { return speed; } };
}