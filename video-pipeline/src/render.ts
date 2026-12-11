import { existsSync } from 'node:fs';
import { cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { computeTimings, toWebVtt, totalFrames, type NarrationInfo } from './timeline';
import type { TtsProvider } from './tts';
import type { LessonProps, LessonScript } from './types';
import { validateScript } from './validate';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY = path.join(ROOT, 'remotion', 'index.ts');

export interface RenderOptions {
  script: unknown;
  outDir: string;
  tts: TtsProvider;
  fps?: number;
  /** Output scale: 1 = 1920x1080, 2/3 = 1280x720 (faster previews). */
  scale?: number;
  showSubtitles?: boolean;
  brand?: string;
  /** Parallel narration requests to the TTS provider. */
  ttsConcurrency?: number;
  onProgress?: (stage: string, progress: number) => void;
}

export interface RenderResult {
  videoPath: string;
  posterPath: string;
  captionsPath: string;
  durationSeconds: number;
  width: number;
  height: number;
  scenes: number;
  ttsProvider: string;
}

/** Chrome for Remotion: BROWSER_EXECUTABLE, else a preinstalled headless shell if present, else Remotion's own download. */
export function resolveBrowserExecutable(): string | undefined {
  if (process.env.BROWSER_EXECUTABLE) return process.env.BROWSER_EXECUTABLE;
  const candidates = [
    '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell',
    '/opt/pw-browsers/headless_shell_as_downloaded/chrome-headless-shell',
  ];
  return candidates.find((c) => existsSync(c));
}

let bundlePromise: Promise<string> | null = null;

/** Bundles the Remotion project once per process; renders drop their audio into <bundle>/public/<renderId>/. */
export function getBundle(): Promise<string> {
  bundlePromise ??= bundle({ entryPoint: ENTRY, publicDir: path.join(ROOT, 'public') }).catch((e) => {
    bundlePromise = null;
    throw e;
  });
  return bundlePromise;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

export async function renderLesson(opts: RenderOptions): Promise<RenderResult> {
  const script: LessonScript = validateScript(opts.script);
  const fps = opts.fps ?? 30;
  const scale = opts.scale ?? 1;
  const progress = opts.onProgress ?? (() => {});
  await mkdir(opts.outDir, { recursive: true });

  const serveUrl = await getBundle();
  const renderId = `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const publicSub = path.join(serveUrl, 'public', renderId);
  const tmpAudio = path.join(os.tmpdir(), `classti-learn-${renderId}`);
  await mkdir(publicSub, { recursive: true });
  await mkdir(tmpAudio, { recursive: true });

  try {
    // 1. Narration audio, one file per scene.
    progress('narration', 0);
    let done = 0;
    const narration: NarrationInfo[] = await mapLimit(script.scenes, opts.ttsConcurrency ?? 3, async (scene, i) => {
      const file = `scene-${String(i + 1).padStart(2, '0')}.mp3`;
      const res = await opts.tts.synthesize(scene.narration, script.dialect, path.join(tmpAudio, file));
      if (res.file) await cp(res.file, path.join(publicSub, file));
      progress('narration', ++done / script.scenes.length);
      return { seconds: res.seconds, audio: res.file ? `${renderId}/${file}` : undefined };
    });

    // 2. Timeline + captions.
    const timings = computeTimings(script, narration, fps);
    const inputProps: LessonProps = {
      script,
      timings,
      fps,
      width: 1920,
      height: 1080,
      showSubtitles: opts.showSubtitles ?? true,
      brand: opts.brand ?? (script.direction === 'ltr' || script.dialect === 'English' ? 'Classti Academy' : 'أكاديمية كلاستي'),
    };
    const captionsPath = path.join(opts.outDir, 'captions.vtt');
    await writeFile(captionsPath, toWebVtt(timings, fps), 'utf8');

    // 3. Video + poster.
    const browserExecutable = resolveBrowserExecutable();
    const browser = await openBrowser('chrome', { browserExecutable: browserExecutable ?? null });
    try {
      const composition = await selectComposition({ serveUrl, id: 'Lesson', inputProps, puppeteerInstance: browser });
      const videoPath = path.join(opts.outDir, 'lesson.mp4');
      await renderMedia({
        composition,
        serveUrl,
        codec: 'h264',
        outputLocation: videoPath,
        inputProps,
        scale,
        crf: 20,
        pixelFormat: 'yuv420p',
        audioCodec: 'aac',
        puppeteerInstance: browser,
        onProgress: ({ progress: p }) => progress('render', p),
      });
      // Poster: the title scene once its animation settled (or 2 s in).
      const posterPath = path.join(opts.outDir, 'poster.png');
      const posterFrame = Math.min(totalFrames(timings) - 1, Math.round(fps * 2.2));
      await renderStill({ composition, serveUrl, output: posterPath, inputProps, frame: posterFrame, scale, puppeteerInstance: browser });

      const frames = totalFrames(timings);
      await stat(videoPath);
      progress('done', 1);
      return {
        videoPath,
        posterPath,
        captionsPath,
        durationSeconds: Math.round((frames / fps) * 100) / 100,
        width: Math.round(1920 * scale),
        height: Math.round(1080 * scale),
        scenes: script.scenes.length,
        ttsProvider: opts.tts.name,
      };
    } finally {
      await browser.close({ silent: true });
    }
  } finally {
    await rm(publicSub, { recursive: true, force: true });
    await rm(tmpAudio, { recursive: true, force: true });
  }
}
