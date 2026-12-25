// يولّد صوت ليلى وأصوات الجنود بـ ElevenLabs على جهازك، من صفحة عربية في المتصفح.
// في ويندوز: نقرة مزدوجة على make_voice.bat      أو: node tools/make_voice.mjs
// المفتاح يُلصق في الصفحة ويبقى في ذاكرة الأداة وهي تعمل فقط: لا يُحفظ في ملف ولا يُطبع. رسائل النافذة إنجليزية لأن cmd لا يعرض العربية جيدًا.
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), out = path.join(root, 'voice'), API = process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io', token = randomBytes(12).toString('hex');

// ---------- العبارات من js/sound.js ----------
const src = await readFile(path.join(root, 'js/sound.js'), 'utf8'), cut = n => { const i = src.indexOf(`const ${n} = {`); return i < 0 ? '' : src.slice(i, src.indexOf('};', i)); };
const jobs = [...cut('LINES').matchAll(/(\w+): \['([^']+)'/g)].map(m => ({ k: m[1], text: m[2], who: 'lady' }));
for (const who of ['us', 'su']) for (const n of ['ACK', 'CRY']) for (const m of cut(n).matchAll(/(\w+): \[([^\]]+)\]/g)) [...m[2].matchAll(/'([^']+)'/g)].forEach((t, i) => jobs.push({ k: `${who}_${m[1]}_${i}`, text: t[1], who }));
if (jobs.length < 20) { console.error('Could not read the lines from js/sound.js. Extract the full game folder and try again.'); process.exit(1); }

// ---------- سجل ما وُلّد: اسم العبارة ← معرّف الصوت ----------
await mkdir(out, { recursive: true });
const log = path.join(out, 'made.json'), has = f => access(f).then(() => true, () => false), made = JSON.parse(await readFile(log, 'utf8').catch(() => '{}'));
for (const k of Object.keys(made)) if (!jobs.some(j => j.k === k) || !await has(path.join(out, k + '.mp3'))) delete made[k];
const record = async () => { await writeFile(log, JSON.stringify(made, null, 1)); await writeFile(path.join(out, 'clips.js'), '// كتبته الأداة tools/make_voice.mjs\nObject.assign(CLIPS, ' + JSON.stringify(Object.fromEntries(Object.keys(made).map(k => [k, k + '.mp3'])), null, 1) + ');\n'); };
if (Object.keys(made).length) await record(); // يعيد القائمة إن استُبدل clips.js بنسخة فارغة عند تحديث اللعبة

// ---------- ElevenLabs ----------
let key = process.env.ELEVENLABS_API_KEY || ''; const clean = k => String(k || '').replace(/[\s"'\u200e\u200f\ufeff]/g, '');
class Bad extends Error { constructor(m, code) { super(m); this.code = code; } }
async function call(url, opt = {}) {
  let r; try { r = await fetch(API + url, { ...opt, headers: { 'xi-api-key': key, 'Content-Type': 'application/json' } }); } catch { throw new Bad('تعذر الاتصال بـ ElevenLabs. تأكد من الإنترنت ثم أعد المحاولة.', 'net'); }
  if (r.ok) return r; const t = await r.text(); let d = t; try { const j = JSON.parse(t).detail; d = j?.message || j?.status || (typeof j === 'string' ? j : t); } catch { } d = String(d).slice(0, 220);
  if (/quota/i.test(t)) throw new Bad('انتهى رصيد الأحرف في حسابك. ما وُلّد محفوظ، ويمكنك الإكمال حين يتجدد الرصيد.', 'quota');
  if (r.status === 401 || r.status === 403) throw new Bad('المفتاح غير صحيح، أو تنقصه صلاحية. يحتاج صلاحيتين: قراءة Voices وتوليد Text to Speech. رد ElevenLabs: ' + d, 'key');
  if (r.status === 429) throw new Bad('الطلبات كثيرة الآن. انتظر دقيقة ثم أكمل.', 'busy');
  if (r.status === 402) throw new Bad('هذا الصوت يحتاج اشتراكًا مدفوعًا في ElevenLabs. اختر صوتًا آخر.', 'paid');
  throw new Bad(`رفض ElevenLabs الطلب (${r.status}): ${d}`, 'other');
}
const speak = async (id, text, shout) => Buffer.from(await (await call(`/v1/text-to-speech/${encodeURIComponent(id)}?output_format=mp3_44100_128`, { method: 'POST', body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', voice_settings: shout ? { stability: .28, similarity_boost: .8, style: .75 } : { stability: .5, similarity_boost: .8, style: .25 } }) })).arrayBuffer());

// ---------- الصفحة المحلية ----------
const body = q => new Promise((ok, no) => { let b = ''; q.on('data', d => { b += d; if (b.length > 1e5) q.destroy(); }); q.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { no(e); } }); q.on('error', no); });
const api = {
  async state() { return { jobs, made, key: !!key }; },
  async voices(d) {
    const k = clean(d.key); if (k) key = k; if (!key) throw new Bad('ألصق المفتاح في المربع أولًا.', 'key'); if (!/^[\x21-\x7e]+$/.test(key)) { key = ''; throw new Bad('المفتاح فيه حروف غير صالحة. انسخه من جديد من موقع ElevenLabs.', 'key'); }
    const { voices = [] } = await (await call('/v1/voices')).json(), ar = v => [v.name, v.description, ...Object.values(v.labels || {})].some(x => /arab|^ar(-|$)/i.test(String(x || '')));
    if (!voices.length) throw new Bad('لا توجد أصوات في حسابك. أضف صوتًا من موقع ElevenLabs ثم أعد المحاولة.', 'none');
    return { voices: voices.map(v => ({ id: v.voice_id, name: v.name, sex: v.labels?.gender || '', ar: ar(v), note: [v.labels?.accent, v.labels?.age, v.labels?.descriptive || v.labels?.description].filter(Boolean).join('، ') })).sort((a, b) => b.ar - a.ar) };
  },
  // أصوات نسائية عربية من مكتبة ElevenLabs العامة. سماع العينة لا يستهلك رصيدًا
  async library(d) {
    const { voices = [], has_more } = await (await call(`/v1/shared-voices?gender=female&language=ar&sort=cloned_by_count&page_size=20&page=${Math.max(0, d.page | 0)}`)).json(), url = u => /^https:\/\//.test(u || '') ? u : '';
    return { more: !!has_more, voices: voices.map(v => ({ owner: v.public_owner_id, id: v.voice_id, name: v.name, free: v.free_users_allowed !== false, note: [v.accent, v.age, v.descriptive].filter(Boolean).join('، '), preview: url((v.verified_languages || []).find(l => /^ar/i.test(l.language || '') && l.preview_url)?.preview_url) || url(v.preview_url) })) };
  },
  async add(d) {
    try { const j = await (await call(`/v1/voices/add/${encodeURIComponent(d.owner)}/${encodeURIComponent(d.id)}`, { method: 'POST', body: JSON.stringify({ new_name: String(d.name).slice(0, 80) }) })).json(); return { id: j.voice_id || String(d.id) }; }
    catch (e) { if (e.code === 'key') throw new Bad('المفتاح لا يملك صلاحية إضافة الأصوات. من موقع ElevenLabs اجعل صلاحية Voices في المفتاح Write، أو أضف الصوت من صفحة Voice Library ثم اضغط «اعرض الأصوات».', 'key'); throw e; }
  },
  async sample(d) { return speak(String(d.id), d.who === 'lady' ? 'أنا ليلى، المباني تتعرض للهجوم!' : 'احتموا! نحتاج إسنادًا!', d.who !== 'lady'); },
  async make(d) { const j = jobs.find(j => j.k === d.k); if (!j) throw new Bad('عبارة غير معروفة', 'other'); await writeFile(path.join(out, j.k + '.mp3'), await speak(String(d.id), j.who === 'lady' ? j.text + '.' : j.text, j.who !== 'lady')); made[j.k] = String(d.id); await record(); return { ok: 1 }; },
};
const server = http.createServer(async (q, r) => {
  const send = (c, t, b) => { r.writeHead(c, { 'Content-Type': t, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }); r.end(b); }, port = server.address().port, u = new URL(q.url, 'http://x');
  try {
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(q.headers.host)) return send(403, 'text/plain', 'no');
    if (q.method === 'GET' && u.pathname === '/' + token) return send(200, 'text/html; charset=utf-8', (await readFile(path.join(here, 'voice.html'), 'utf8')).replace('__TOKEN__', token));
    const f = u.pathname.match(/^\/voice\/(\w+)\.mp3$/); if (q.method === 'GET' && f && jobs.some(j => j.k === f[1])) return send(200, 'audio/mpeg', await readFile(path.join(out, f[1] + '.mp3')));
    const m = u.pathname.match(/^\/api\/(\w+)$/); if (q.method !== 'POST' || !m || !Object.hasOwn(api, m[1]) || q.headers['x-token'] !== token) return send(404, 'text/plain', 'no');
    const a = await api[m[1]](await body(q)); Buffer.isBuffer(a) ? send(200, 'audio/mpeg', a) : send(200, 'application/json', JSON.stringify(a));
  } catch (e) { send(e instanceof Bad ? 400 : 500, 'application/json', JSON.stringify({ error: e instanceof Bad ? e.message : 'خطأ في الأداة: ' + e.message, code: e.code })); }
});
server.listen(+process.env.PORT || 0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/${token}`;
  console.log('\n  Frostline voice maker is running.\n\n  A page should open in your browser. If it does not, open this address:\n\n  ' + url + '\n\n  Keep this window open while you work. Close it when you finish.\n');
  if (process.env.NO_OPEN) return; const [c, a] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  const p = spawn(c, a, { stdio: 'ignore', detached: true }); p.on('error', () => { }); p.unref();
});
