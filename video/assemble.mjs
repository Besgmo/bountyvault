// Joins the recorded scenes with their narration into video/BountyVault-demo.mp4:
// 1920x1080, the app above, a caption band below.
//   node video/assemble.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const build = join(here, 'build');
const { scenes } = JSON.parse(readFileSync(join(here, 'script.json'), 'utf8'));
const LEAD = 0.35; // seconds before the voice starts in each scene
/** Title and end cards: the band takes their violet and carries no caption (the card says it). */
const CARDS = new Set(['01-title', '11-end']);

const seconds = (stamp) => { const [h, m, s] = stamp.replace(',', '.').split(':').map(Number); return h * 3600 + m * 60 + s; };
const ass = (t) => `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}`;

/** The narration's sentences, each placed no earlier than the action it describes (cues.json). */
function sentences(id, dir) {
  const cues = existsSync(join(dir, 'cues.json')) ? JSON.parse(readFileSync(join(dir, 'cues.json'), 'utf8')) : {};
  const blocks = readFileSync(join(build, 'voice', `${id}.srt`), 'utf8').replace(/\r/g, '').trim().split('\n\n');
  let free = 0;
  return blocks.map((block, i) => {
    const [, times, ...text] = block.split('\n');
    const [from, to] = times.split(' --> ').map(seconds);
    const last = i === blocks.length - 1;
    const long = (last ? probe(join(build, 'voice', `${id}.mp3`)) : to) - from;
    const at = Math.max(free, i === 0 ? LEAD + from : 0, cues[i + 1] ?? 0);
    free = at + long;
    return { from, to: from + long, at, shown: to - from, text: text.join(' '), last };
  });
}

function captions(said, total) {
  const lines = said.map(({ at, shown, text }) => `Dialogue: 0,${ass(at)},${ass(at + shown)},Line,,0,0,0,,${text}`);
  lines.push(`Dialogue: 0,${ass(0)},${ass(total)},Label,,0,0,0,,Local test chain · test GNOT`);
  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Line,Segoe UI,34,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,2,300,40,24,1
Style: Label,Segoe UI,22,&H00FFB8D9,&H00FFB8D9,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,1,32,0,31,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${lines.join('\n')}
`;
}

const run = (args, cwd) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { cwd, stdio: 'inherit' });
const probe = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString());

const out = join(build, 'parts');
mkdirSync(out, { recursive: true });
const parts = [];
for (const { id } of scenes) {
  const dir = join(build, 'scenes', id);
  if (!existsSync(join(dir, 'frames.txt'))) throw new Error(`Scene ${id} is not recorded.`);
  const recorded = [...readFileSync(join(dir, 'frames.txt'), 'utf8').matchAll(/^duration ([\d.]+)/gm)].reduce((sum, m) => sum + Number(m[1]), 0);
  const said = sentences(id, dir);
  const end = said.at(-1).at + said.at(-1).to - said.at(-1).from;
  const total = Math.max(recorded, end + 0.5);
  const card = CARDS.has(id);
  const hold = total > recorded ? `,tpad=stop_mode=clone:stop_duration=${(total - recorded + 0.1).toFixed(3)}` : '';
  const picture = `[0:v]fps=30${hold},scale=1920:992:flags=lanczos,pad=1920:1080:0:0:color=${card ? '0xa866ff' : '0x23002c'}${card ? '' : ',ass=captions.ass'},format=yuv420p[v]`;
  if (!card) writeFileSync(join(dir, 'captions.ass'), captions(said, total));
  // The voice first, as its own track of exactly the scene's length: an endless pad inside the
  // picture's filter graph makes ffmpeg buffer without end.
  const track = join(dir, 'voice.wav');
  const voice = [
    `[0:a]aresample=48000,asplit=${said.length}${said.map((_, i) => `[s${i}]`).join('')}`,
    ...said.map((s, i) => `[s${i}]atrim=start=${s.from}${s.last ? '' : `:end=${s.to}`},asetpts=PTS-STARTPTS,adelay=${Math.round(s.at * 1000)}:all=1[p${i}]`),
    `${said.map((_, i) => `[p${i}]`).join('')}amix=inputs=${said.length}:normalize=0:dropout_transition=0,apad=whole_dur=${total.toFixed(3)},atrim=end=${total.toFixed(3)}[a]`,
  ].join(';');
  run(['-i', join(build, 'voice', `${id}.mp3`), '-filter_complex', voice, '-map', '[a]', '-ac', '2', track], dir);
  const part = join(out, `${id}.mp4`);
  run(['-f', 'concat', '-safe', '0', '-i', 'frames.txt', '-i', 'voice.wav', '-filter_complex', picture,
    '-map', '[v]', '-map', '1:a', '-t', total.toFixed(3), '-r', '30',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-c:a', 'aac', '-b:a', '192k', part], dir);
  parts.push(part);
  console.log(id, probe(part).toFixed(1));
}
const list = join(out, 'all.txt');
writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));
const film = join(here, 'BountyVault-demo.mp4');
// one loudness for the whole film; the picture is copied as it is
run(['-f', 'concat', '-safe', '0', '-i', list, '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', film]);
console.log('film', probe(film).toFixed(1), 's', film);
