// Design QA: renders one PNG per scene (at --at fraction of the scene, default 0.85) without encoding a video.
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import { getBundle, resolveBrowserExecutable } from '../render';
import { computeTimings, estimateSpeechSeconds } from '../timeline';
import type { LessonProps } from '../types';
import { validateScript } from '../validate';
import { loadDotEnv, parseArgs } from './args';

loadDotEnv();

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (typeof args.script !== 'string') throw new Error('Usage: npm run stills -- --script <lesson.json> [--out out/stills] [--at 0.85] [--scale 0.5]');
  const script = validateScript(JSON.parse(await readFile(path.resolve(args.script), 'utf8')));
  const outDir = path.resolve(typeof args.out === 'string' ? args.out : 'out/stills');
  const at = typeof args.at === 'string' ? Number(args.at) : 0.85;
  const scale = typeof args.scale === 'string' ? Number(args.scale) : 0.5;
  const only = typeof args.scene === 'string' ? args.scene.split(',').map(Number) : null;
  await mkdir(outDir, { recursive: true });
  const fps = 30;
  const timings = computeTimings(script, script.scenes.map((s) => ({ seconds: estimateSpeechSeconds(s.narration) })), fps);
  const inputProps: LessonProps = { script, timings, fps, width: 1920, height: 1080, showSubtitles: true, brand: 'أكاديمية كلاستي' };
  const serveUrl = await getBundle();
  const browser = await openBrowser('chrome', { browserExecutable: resolveBrowserExecutable() ?? null });
  try {
    const composition = await selectComposition({ serveUrl, id: 'Lesson', inputProps, puppeteerInstance: browser });
    for (let i = 0; i < timings.length; i++) {
      if (only && !only.includes(i + 1)) continue;
      const t = timings[i];
      const frame = t.startFrame + Math.min(t.durationInFrames - 12, Math.round(t.durationInFrames * at));
      const output = path.join(outDir, `scene-${String(i + 1).padStart(2, '0')}-${script.scenes[i].type}.png`);
      await renderStill({ composition, serveUrl, output, inputProps, frame, scale, puppeteerInstance: browser });
      console.log(output);
    }
  } finally {
    await browser.close({ silent: true });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
