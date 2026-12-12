// Makes one MP3 per «**NN.mp3**» paragraph of voiceover-voweled.md with ElevenLabs.
// Runs only in the narration workflow; the key comes from the ELEVENLABS_API_KEY secret.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const SPEAKER = 'caR1ean8HmDCDRjILJ9o'; // Ahmad Al-Nuaimi
const MODEL = 'eleven_v4';
const key = process.env.ELEVENLABS_API_KEY;
if (!key) { console.log('ELEVENLABS_API_KEY is not set yet: nothing made.'); process.exit(0); }

const [src = 'tools/narration/voiceover-voweled.md', out = 'narration-out'] = process.argv.slice(2);
const lines = readFileSync(src, 'utf8').split('\n');
const clips = [];
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/^\*\*(\d\d)\.mp3\*\*$/);
  if (m) clips.push({ name: m[1], text: lines[i + 1].trim() });
}
// only.txt (optional) lists the clips to remake, e.g. «06 09»; without it every clip is made.
let only = null;
try { only = readFileSync('tools/narration/only.txt', 'utf8').split(/\s+/).filter(Boolean); } catch {}
if (only?.length) clips.splice(0, clips.length, ...clips.filter((c) => only.includes(c.name)));
if (!clips.length) { console.error('no clips found'); process.exit(1); }
mkdirSync(out, { recursive: true });

let chars = 0;
for (const { name, text } of clips) {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${SPEAKER}/with-timestamps?output_format=mp3_44100_128`,
    { method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: MODEL }) });
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json())?.detail?.status ?? ''; } catch {}
    console.error(`${name}: elevenlabs_${res.status}_${detail}`);
    process.exit(1);
  }
  const body = await res.json();
  writeFileSync(`${out}/${name}.mp3`, Buffer.from(body.audio_base64, 'base64'));
  const a = body.alignment;
  writeFileSync(`${out}/${name}.timing.json`, JSON.stringify(a));
  const secs = a?.character_end_times_seconds?.at(-1) ?? 0;
  chars += text.length;
  console.log(`${name}.mp3  ${secs.toFixed(2)} s  ${text.length} chars`);
}
console.log(`done: ${clips.length} clips, ${chars} characters`);
