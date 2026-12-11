import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Duration of an audio/video file in seconds, via ffprobe (must be on PATH, or set FFPROBE_PATH). */
export async function probeDuration(file: string): Promise<number> {
  const bin = process.env.FFPROBE_PATH || 'ffprobe';
  const { stdout } = await run(bin, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]);
  const seconds = Number(stdout.trim());
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error(`ffprobe could not read the duration of ${file}`);
  return seconds;
}

export async function withRetry<T>(label: string, fn: () => Promise<T>, attempts = 3): Promise<T> {
  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      const retryable = !(e instanceof NonRetryableError);
      if (!retryable || i === attempts) break;
      const wait = 1000 * 2 ** (i - 1);
      console.warn(`[${label}] attempt ${i} failed (${(e as Error).message}); retrying in ${wait} ms`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw last;
}

export class NonRetryableError extends Error {}

/** Throws a NonRetryableError for 4xx (except 408/429) and a plain Error otherwise. */
export async function ensureOk(res: Response, label: string): Promise<void> {
  if (res.ok) return;
  const body = (await res.text().catch(() => '')).slice(0, 300);
  const msg = `${label}: HTTP ${res.status} ${body}`;
  if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) throw new NonRetryableError(msg);
  throw new Error(msg);
}
