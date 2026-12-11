// Render worker: claims ScriptReady videos from Classti, renders them, uploads the files and reports back.
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { LearnRenderApi } from '../api';
import { renderLesson } from '../render';
import { createStorage, videoKeyPrefix } from '../storage';
import { createTts } from '../tts';
import { loadDotEnv, parseArgs } from './args';

loadDotEnv();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const once = !!args.once;
  const idleMs = Number(process.env.WORKER_IDLE_SECONDS || 30) * 1000;
  const api = new LearnRenderApi();
  const storage = createStorage();
  const tts = createTts();
  console.log(`Classti Learn render worker: TTS=${tts.name}, storage=${storage.name}${once ? ' (one job)' : ''}`);

  let stopping = false;
  for (const sig of ['SIGINT', 'SIGTERM'] as const)
    process.on(sig, () => {
      console.log(`${sig}: finishing the current job, then exiting`);
      stopping = true;
    });

  while (!stopping) {
    let job;
    try {
      job = await api.claim();
    } catch (e) {
      console.error('claim failed:', (e as Error).message);
      if (once) process.exit(1);
      await sleep(idleMs);
      continue;
    }
    if (!job) {
      if (once) {
        console.log('queue is empty');
        return;
      }
      await sleep(idleMs);
      continue;
    }

    const work = await mkdtemp(path.join(os.tmpdir(), 'classti-render-'));
    const started = Date.now();
    console.log(`→ video ${job.videoId} (lesson ${job.lessonId}, ${job.dialect})`);
    try {
      const result = await renderLesson({ script: job.script, outDir: work, tts });
      const prefix = videoKeyPrefix(job.lessonId, job.videoId);
      const [videoUrl, posterUrl, captionsUrl] = await Promise.all([
        storage.put(result.videoPath, `${prefix}/lesson.mp4`, 'video/mp4'),
        storage.put(result.posterPath, `${prefix}/poster.png`, 'image/png'),
        storage.put(result.captionsPath, `${prefix}/captions.vtt`, 'text/vtt; charset=utf-8'),
      ]);
      await api.complete(job.videoId, { videoUrl, posterUrl, captionsUrl, durationSeconds: Math.round(result.durationSeconds) });
      console.log(`✓ video ${job.videoId}: ${result.durationSeconds}s in ${Math.round((Date.now() - started) / 1000)}s`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`✗ video ${job.videoId}: ${msg}`);
      await api.fail(job.videoId, msg).catch((err) => console.error('could not report the failure:', err.message));
    } finally {
      await rm(work, { recursive: true, force: true });
    }
    if (once) return;
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
