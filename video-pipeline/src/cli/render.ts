import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { renderLesson } from '../render';
import { createTts } from '../tts';
import { loadDotEnv, parseArgs } from './args';

loadDotEnv();

const USAGE = `Usage: npm run render -- --script <lesson.json> [--out out/] [--scale 1|0.6667] [--tts silent|azure|elevenlabs]
                          [--fps 30] [--no-subtitles]`;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || typeof args.script !== 'string') {
    console.log(USAGE);
    process.exit(args.help ? 0 : 1);
  }
  const outDir = path.resolve(typeof args.out === 'string' ? args.out : 'out');
  const script = JSON.parse(await readFile(path.resolve(args.script), 'utf8'));
  const tts = createTts(typeof args.tts === 'string' ? args.tts : undefined);
  const scale = typeof args.scale === 'string' ? Number(args.scale) : 1;
  if (!(scale > 0 && scale <= 2)) throw new Error('--scale must be between 0 and 2');

  console.log(`Rendering "${script.lessonTitle}" with TTS=${tts.name} → ${outDir}`);
  const started = Date.now();
  let lastPct = -1;
  const result = await renderLesson({
    script,
    outDir,
    tts,
    scale,
    fps: typeof args.fps === 'string' ? Number(args.fps) : 30,
    showSubtitles: !args['no-subtitles'],
    onProgress: (stage, p) => {
      const pct = Math.floor(p * 100);
      if (stage !== 'render' || pct >= lastPct + 10 || pct === 100) {
        lastPct = stage === 'render' ? pct : lastPct;
        console.log(`  ${stage}: ${pct}%`);
      }
    },
  });
  const size = (await stat(result.videoPath)).size;
  console.log(
    JSON.stringify({ ...result, sizeMB: Math.round((size / 1048576) * 10) / 10, seconds: Math.round((Date.now() - started) / 1000) }, null, 2),
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
