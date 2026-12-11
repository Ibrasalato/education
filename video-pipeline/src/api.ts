// Client for the Classti render-worker endpoints (api/LearnRender). Auth: X-Learn-Render-Secret header, no user token.
import { ensureOk, withRetry } from './media';

export interface RenderJob {
  videoId: string;
  lessonId: string;
  dialect: string;
  script: unknown;
}

export interface CompletePayload {
  videoUrl: string;
  posterUrl: string;
  captionsUrl: string;
  durationSeconds: number;
}

/**
 * Classti responses are `{ data, isSuccess, message }`, and the result middleware may wrap that again
 * (`{ value: { data: ... }, status: ... }`). Peels `value` / `data` layers until the payload.
 */
export function unwrapEnvelope<T = unknown>(body: unknown): T | null {
  let cur: unknown = body;
  for (let depth = 0; depth < 4; depth++) {
    if (cur === null || cur === undefined) return null;
    if (typeof cur !== 'object' || Array.isArray(cur)) return cur as T;
    const o = cur as Record<string, unknown>;
    if (o.isSuccess === false || o.IsSuccess === false) {
      throw new Error(`API error: ${String(o.message ?? o.Message ?? 'request failed')}`);
    }
    if ('value' in o && ('status' in o || 'isSuccess' in o || Object.keys(o).length <= 4)) cur = o.value;
    else if ('Value' in o) cur = o.Value;
    else if ('data' in o) cur = o.data;
    else if ('Data' in o) cur = o.Data;
    else return cur as T;
  }
  return cur as T;
}

/** The script may arrive as an object or as the JSON string stored in the database. */
export function parseJobScript(script: unknown): unknown {
  if (typeof script === 'string') return JSON.parse(script);
  return script;
}

export class LearnRenderApi {
  constructor(
    private readonly baseUrl = (process.env.LEARN_API_URL ?? '').replace(/\/+$/, ''),
    private readonly secret = process.env.LEARN_RENDER_SECRET ?? '',
  ) {
    if (!this.baseUrl) throw new Error('LEARN_API_URL is not set (e.g. https://api.classti.com)');
    if (!this.secret) throw new Error('LEARN_RENDER_SECRET is not set');
  }

  private async post<T>(path: string, body?: unknown): Promise<T | null> {
    return withRetry(`POST ${path}`, async () => {
      const res = await fetch(`${this.baseUrl}/api/LearnRender/${path}`, {
        method: 'POST',
        headers: { 'X-Learn-Render-Secret': this.secret, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body ?? {}),
      });
      await ensureOk(res, `LearnRender ${path}`);
      const text = await res.text();
      return text ? unwrapEnvelope<T>(JSON.parse(text)) : null;
    });
  }

  /** Next ScriptReady video (the API moves it to Rendering), or null when the queue is empty. */
  async claim(): Promise<RenderJob | null> {
    const job = await this.post<RenderJob>('claim');
    if (!job || !job.videoId) return null;
    return { ...job, script: parseJobScript(job.script) };
  }

  async complete(videoId: string, payload: CompletePayload): Promise<void> {
    await this.post(`${encodeURIComponent(videoId)}/complete`, payload);
  }

  async fail(videoId: string, error: string): Promise<void> {
    await this.post(`${encodeURIComponent(videoId)}/fail`, { error: error.slice(0, 1000) });
  }
}
