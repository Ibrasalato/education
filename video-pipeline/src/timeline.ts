import type { CaptionCue, LessonScript, SceneTiming } from './types';

/** Seconds of silence before a scene's narration starts (lets the scene animate in). */
export const NARRATION_DELAY = 0.4;
/** Seconds held after the narration ends. */
export const SCENE_TAIL = 0.8;
export const MIN_SCENE_SECONDS = 4;
/** Quiz: time the student gets to think, then the time the answer stays revealed. */
export const QUIZ_THINK_SECONDS = 5;
export const QUIZ_REVEAL_SECONDS = 5;
/** Arabic speech rate used when there is no audio (words per second). */
export const SILENT_WORDS_PER_SECOND = 2.4;

const MAX_WORDS_PER_CUE = 12;

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function estimateSpeechSeconds(text: string, wordsPerSecond = SILENT_WORDS_PER_SECOND): number {
  return Math.max(1, countWords(text) / wordsPerSecond);
}

/** Splits narration into subtitle-sized chunks: sentences first, then commas, then word windows. */
export function splitIntoCueTexts(narration: string): string[] {
  const sentences = narration
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?؟…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const sentence of sentences) {
    if (countWords(sentence) <= MAX_WORDS_PER_CUE) {
      out.push(sentence);
      continue;
    }
    const parts = sentence.split(/(?<=[،,؛;:])\s+/).filter(Boolean);
    let buf: string[] = [];
    const flush = () => {
      if (buf.length) out.push(buf.join(' '));
      buf = [];
    };
    for (const part of parts) {
      const words = part.split(' ');
      if (words.length > MAX_WORDS_PER_CUE) {
        flush();
        for (let i = 0; i < words.length; i += MAX_WORDS_PER_CUE) {
          const chunk = words.slice(i, i + MAX_WORDS_PER_CUE);
          // Avoid a dangling one- or two-word last cue: merge it into the previous one.
          if (chunk.length <= 2 && out.length && i > 0) out[out.length - 1] += ' ' + chunk.join(' ');
          else out.push(chunk.join(' '));
        }
      } else if (buf.length && countWords(buf.join(' ')) + words.length > MAX_WORDS_PER_CUE) {
        flush();
        buf.push(part);
      } else buf.push(part);
    }
    flush();
  }
  return out;
}

/** Spreads cues over `seconds` in proportion to their length (characters track speech time better than words). */
export function buildCues(narration: string, seconds: number, offset = 0): CaptionCue[] {
  const texts = splitIntoCueTexts(narration);
  const weights = texts.map((t) => t.replace(/\s/g, '').length + 4);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let t = offset;
  return texts.map((text, i) => {
    const d = (seconds * weights[i]) / total;
    const cue = { start: round3(t), end: round3(t + d), text };
    t += d;
    return cue;
  });
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export interface NarrationInfo {
  seconds: number;
  /** Audio file name in the public dir, when the TTS provider produced audio. */
  audio?: string;
}

/** Computes every scene's frame range from its narration length. */
export function computeTimings(script: LessonScript, narration: NarrationInfo[], fps: number): SceneTiming[] {
  if (narration.length !== script.scenes.length) throw new Error('one narration entry per scene is required');
  let start = 0;
  return script.scenes.map((scene, i) => {
    const n = narration[i];
    let seconds = Math.max(MIN_SCENE_SECONDS, NARRATION_DELAY + n.seconds + SCENE_TAIL);
    let thinkSeconds: number | undefined;
    if (scene.type === 'quiz') {
      thinkSeconds = QUIZ_THINK_SECONDS;
      seconds = NARRATION_DELAY + n.seconds + 0.3 + QUIZ_THINK_SECONDS + QUIZ_REVEAL_SECONDS;
    }
    const durationInFrames = Math.ceil(seconds * fps);
    const timing: SceneTiming = {
      startFrame: start,
      durationInFrames,
      narrationSeconds: round3(n.seconds),
      thinkSeconds,
      audio: n.audio,
      cues: buildCues(scene.narration, n.seconds, NARRATION_DELAY),
    };
    start += durationInFrames;
    return timing;
  });
}

export function totalFrames(timings: SceneTiming[]): number {
  const last = timings[timings.length - 1];
  return last ? last.startFrame + last.durationInFrames : 1;
}

function vttTime(seconds: number): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const r = ms % 1000;
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${p(h)}:${p(m)}:${p(s)}.${p(r, 3)}`;
}

/** WebVTT for the whole video (absolute times). */
export function toWebVtt(timings: SceneTiming[], fps: number): string {
  const lines = ['WEBVTT', ''];
  let n = 1;
  for (const t of timings) {
    const base = t.startFrame / fps;
    for (const cue of t.cues) {
      lines.push(String(n++), `${vttTime(base + cue.start)} --> ${vttTime(base + cue.end)}`, cue.text, '');
    }
  }
  return lines.join('\n');
}
