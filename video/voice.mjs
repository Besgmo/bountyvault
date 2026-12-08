// Narration for the demo video: one mp3 and one subtitle file per scene, spoken by a free
// Microsoft neural voice (edge-tts). The script text is sent to Microsoft's speech service.
//   node video/voice.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'build', 'voice');
// edge-tts from EDGE_TTS, from the work folder's own environment, or from PATH
const own = join(homedir(), 'bountyvault-work', 'tts-venv', 'Scripts', 'edge-tts.exe');
const tts = process.env.EDGE_TTS || (existsSync(own) ? own : 'edge-tts');
const { voice, rate, scenes } = JSON.parse(readFileSync(join(here, 'script.json'), 'utf8'));
mkdirSync(out, { recursive: true });

let total = 0;
for (const scene of scenes) {
  const media = join(out, `${scene.id}.mp3`);
  const srt = join(out, `${scene.id}.srt`);
  const stamp = join(out, `${scene.id}.txt`);
  const wanted = `${voice} ${rate}
${scene.text}`;
  // The free service sometimes drops a request: keep what is already spoken and retry the rest.
  if (!(existsSync(media) && existsSync(stamp) && readFileSync(stamp, 'utf8') === wanted)) {
    for (let attempt = 1; ; attempt += 1) {
      try {
        execFileSync(tts, ['--voice', voice, `--rate=${rate}`, '--text', scene.text, '--write-media', media, '--write-subtitles', srt], { stdio: 'pipe' });
        break;
      } catch (error) {
        if (attempt === 5) throw error;
        await new Promise((done) => setTimeout(done, attempt * 4000));
      }
    }
    writeFileSync(stamp, wanted);
  }
  const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', media]).toString());
  total += seconds;
  console.log(scene.id, seconds.toFixed(1));
}
console.log('narration total', total.toFixed(1), 's');
