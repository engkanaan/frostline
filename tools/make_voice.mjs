// يولّد صوت ليلى وأصوات الجنود بـ ElevenLabs على جهازك. في ويندوز: نقرة مزدوجة على make_voice.bat
// أو من مجلد اللعبة: node tools/make_voice.mjs     (--all يعيد توليد كل شيء)
// المفتاح يُكتب وقت التشغيل ولا يُحفظ ولا يُطبع. (أو ضعه في متغير البيئة ELEVENLABS_API_KEY)
import { readFile, writeFile, mkdir, access, rm } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'voice'), API = process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io', all = process.argv.includes('--all');
const tty = !!process.stdin.isTTY, rl = createInterface({ input: process.stdin, output: process.stdout, terminal: tty }); let hide = false; const write = rl._writeToOutput; if (tty) rl._writeToOutput = s => { if (!hide || /[\r\n]/.test(s)) write.call(rl, s); };
const buf = [], wait = []; rl.on('line', l => wait.length ? wait.shift()(l) : buf.push(l)); rl.on('close', () => { while (wait.length) wait.shift()(''); });
const ask = (q, secret) => new Promise(r => { process.stdout.write(q); hide = !!secret; const f = l => { hide = false; if (secret) process.stdout.write('\n'); r(l.trim()); }; buf.length ? f(buf.shift()) : wait.push(f); });
const die = m => { console.error('\n' + m); process.exit(1); };
const src = await readFile(path.join(root, 'js/sound.js'), 'utf8'), cut = n => { const i = src.indexOf(`const ${n} = {`); return src.slice(i, src.indexOf('};', i)); };
const lady = [...cut('LINES').matchAll(/(\w+): \['([^']+)'/g)].map(m => [m[1], m[2]]), men = []; for (const n of ['ACK', 'CRY']) for (const m of cut(n).matchAll(/(\w+): \[([^\]]+)\]/g)) [...m[2].matchAll(/'([^']+)'/g)].forEach((t, i) => men.push([m[1] + '_' + i, t[1]]));
if (!lady.length || !men.length) die('لم أجد العبارات في js/sound.js');
const key = process.env.ELEVENLABS_API_KEY || await ask('ألصق مفتاح ElevenLabs ثم Enter (لن يظهر على الشاشة): ', true); if (!key) die('لا يوجد مفتاح.');
async function call(url, opt = {}, soft) {
  let r; try { r = await fetch(API + url, { ...opt, headers: { 'xi-api-key': key, 'Content-Type': 'application/json' } }); } catch (e) { die('تعذر الاتصال بـ ElevenLabs: ' + e.message); }
  if (r.ok) return r; const t = (await r.text()).slice(0, 300); if (soft && r.status !== 401 && r.status !== 429) return null;
  die(r.status === 401 ? 'المفتاح غير صحيح أو بلا صلاحية. تأكد أن له صلاحيتي Voices وText to Speech.\n' + t : r.status === 429 ? 'تجاوزت الحد المسموح. انتظر قليلًا ثم أعد التشغيل وسيكمل الناقص.\n' + t : `خطأ ${r.status} من ElevenLabs. قد يحتاج هذا الصوت اشتراكًا مدفوعًا:\n${t}`);
}
const speak = async (id, text, file, shout, soft) => { const r = await call(`/v1/text-to-speech/${encodeURIComponent(id)}?output_format=mp3_44100_128`, { method: 'POST', body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', voice_settings: shout ? { stability: .28, similarity_boost: .8, style: .75 } : { stability: .5, similarity_boost: .8, style: .25 } }) }, soft); if (!r) return false; await writeFile(file, Buffer.from(await r.arrayBuffer())); return true; };
const has = f => access(f).then(() => true, () => false); await mkdir(out, { recursive: true });
const { voices = [] } = await (await call('/v1/voices')).json(); if (!voices.length) die('لا توجد أصوات في حسابك.');
const sex = v => (v.labels || {}).gender, ar = v => [v.name, ...Object.values(v.labels || {})].some(x => /arab|^ar(-|$)/i.test(String(x))) ? 1 : 0, rank = L => L.sort((a, b) => ar(b) - ar(a)), W = rank(voices.filter(v => sex(v) === 'female')), M = rank(voices.filter(v => sex(v) === 'male'));
// 1) عينات من ثلاثة أصوات نسائية، والعربية أولًا
console.log('\nأصنع لك عينات من أنسب الأصوات النسائية...'); const tries = []; for (const v of (W.length ? W : voices)) { if (tries.length === 3) break; const f = path.join(out, `try_${tries.length + 1}.mp3`); if (await speak(v.voice_id, 'أنا ليلى، غرفة العمليات جاهزة. المباني تتعرض للهجوم!', f, false, true)) { tries.push(v); console.log(`  ${tries.length}. ${v.name}   ←   voice/try_${tries.length}.mp3`); } } if (!tries.length) die('لم يقبل حسابك أي صوت عبر المفتاح. أصوات المكتبة العامة تحتاج اشتراكًا مدفوعًا.');
const n = parseInt(await ask('\nافتح مجلد voice واسمع العينات، ثم اكتب رقم صوت ليلى (Enter للأول): '), 10), pick = tries[n - 1] || tries[0];
const wantMen = !/^(لا|n|no)$/i.test(await ask('أولّد أيضًا أصوات الجنود للجيشين؟ (Enter = نعم، اكتب لا للتخطي): '));
// 2) التوليد؛ إعادة التشغيل تكمل الناقص
const clips = {}, jobs = lady.map(([k, t]) => [k, t + '.', pick.voice_id, false]); if (wantMen) { const m = M.length ? M : voices; for (const [f, v] of [['us', m[0]], ['su', m[1] || m[0]]]) for (const [k, t] of men) jobs.push([`${f}_${k}`, t, v.voice_id, true]); }
const same = path.join(out, 'voice_id.txt'), old = await readFile(same, 'utf8').catch(() => ''), fresh = all || old !== pick.voice_id; await writeFile(same, pick.voice_id);
console.log(`\nعدد العبارات ${jobs.length}، ومجموع الأحرف ${jobs.reduce((s, j) => s + j[1].length, 0)}\n`);
for (const [k, text, id, shout] of jobs) { const file = path.join(out, k + '.mp3'), ok = await has(file) && !(shout ? all : fresh); if (!ok) await speak(id, text, file, shout); clips[k] = k + '.mp3'; console.log(`  ${ok ? 'موجود' : 'تم   '}  ${text}`); await writeFile(path.join(out, 'clips.js'), '// كتبته الأداة tools/make_voice.mjs\nObject.assign(CLIPS, ' + JSON.stringify(clips, null, 2) + ');\n'); }
for (let i = 1; i < 4; i++) await rm(path.join(out, `try_${i}.mp3`), { force: true }); console.log('\nانتهى. افتح index.html وستسمع ليلى والجنود بأصواتهم الجديدة.'); process.exit(0);
