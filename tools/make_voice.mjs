// يولّد عبارات المذيعة ليلى بـ ElevenLabs على جهازك. التشغيل من مجلد اللعبة: node tools/make_voice.mjs
// المفتاح يُكتب هنا وقت التشغيل ولا يُحفظ ولا يُطبع. (أو ضعه مسبقًا في متغير البيئة ELEVENLABS_API_KEY)
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'voice'), API = process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io', all = process.argv.includes('--all');
const tty = !!process.stdin.isTTY, rl = createInterface({ input: process.stdin, output: process.stdout, terminal: tty }); let hide = false; const write = rl._writeToOutput; if (tty) rl._writeToOutput = s => { if (!hide || /[\r\n]/.test(s)) write.call(rl, s); };
const buf = [], wait = []; rl.on('line', l => wait.length ? wait.shift()(l) : buf.push(l)); const ask = (q, secret) => new Promise(r => { process.stdout.write(q); hide = !!secret; const f = l => { hide = false; if (secret) process.stdout.write('\n'); r(l.trim()); }; buf.length ? f(buf.shift()) : wait.push(f); });
const die = m => { console.error('\n' + m); process.exit(1); };
if (typeof fetch !== 'function') die('تحتاج Node 18 أو أحدث: https://nodejs.org');
const src = await readFile(path.join(root, 'js/sound.js'), 'utf8'), body = src.slice(src.indexOf('const LINES = {'), src.indexOf('};', src.indexOf('const LINES = {')));
const lines = [...body.matchAll(/(\w+): \['([^']+)'/g)].map(m => [m[1], m[2]]); if (!lines.length) die('لم أجد العبارات في js/sound.js');
const key = process.env.ELEVENLABS_API_KEY || await ask('ألصق مفتاح ElevenLabs ثم Enter (لن يظهر على الشاشة): ', true); if (!key) die('لا يوجد مفتاح.');
const call = async (url, opt = {}) => { let r; try { r = await fetch(API + url, { ...opt, headers: { 'xi-api-key': key, 'Content-Type': 'application/json', ...(opt.headers || {}) } }); } catch (e) { die('تعذر الاتصال بـ ElevenLabs: ' + e.message); } if (!r.ok) { const t = (await r.text()).slice(0, 300); die(r.status === 401 ? 'المفتاح غير صحيح أو بلا صلاحية. تأكد أن له صلاحيتي Voices وText to Speech.\n' + t : r.status === 429 ? 'تجاوزت الحد المسموح، انتظر قليلًا ثم أعد التشغيل وسيكمل الناقص.\n' + t : `خطأ ${r.status} من ElevenLabs:\n${t}`); } return r; };
let id = process.env.ELEVENLABS_VOICE_ID;
if (!id) { const { voices = [] } = await (await call('/v1/voices')).json(), f = voices.filter(v => (v.labels || {}).gender === 'female'), L = (f.length ? f : voices).slice(0, 25); if (!L.length) die('لا توجد أصوات في حسابك. أضف صوتًا نسائيًا عربيًا من Voice Library في الموقع.'); console.log('\nالأصوات النسائية في حسابك:'); L.forEach((v, i) => console.log(`  ${i + 1}. ${v.name}${v.labels && v.labels.accent ? ' (' + v.labels.accent + ')' : ''}`)); const n = parseInt(await ask('\nاكتب رقم الصوت (Enter للأول): '), 10); id = (L[n - 1] || L[0]).voice_id; }
await mkdir(out, { recursive: true }); console.log(`\nعدد العبارات ${lines.length}، ومجموع الأحرف ${lines.reduce((s, l) => s + l[1].length, 0)}\n`);
const clips = {}; for (const [k, text] of lines) {
  const file = path.join(out, k + '.mp3'), has = await access(file).then(() => true, () => false);
  if (!has || all) { const r = await call(`/v1/text-to-speech/${encodeURIComponent(id)}?output_format=mp3_44100_128`, { method: 'POST', headers: { Accept: 'audio/mpeg' }, body: JSON.stringify({ text: text + '.', model_id: 'eleven_multilingual_v2', voice_settings: { stability: .5, similarity_boost: .8, style: .25 } }) }); await writeFile(file, Buffer.from(await r.arrayBuffer())); }
  clips[k] = k + '.mp3'; console.log(`  ${has && !all ? 'موجود' : 'تم   '}  ${text}`); await writeFile(path.join(out, 'clips.js'), '// كتبته الأداة tools/make_voice.mjs\nObject.assign(CLIPS, ' + JSON.stringify(clips, null, 2) + ');\n');
}
console.log('\nانتهى. افتح index.html وستسمع ليلى بصوتها الجديد.'); process.exit(0);
