import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MIN_SCENE_SECONDS,
  QUIZ_REVEAL_SECONDS,
  QUIZ_THINK_SECONDS,
  buildCues,
  computeTimings,
  splitIntoCueTexts,
  toWebVtt,
  totalFrames,
} from '../src/timeline';
import type { LessonScript } from '../src/types';

const script: LessonScript = {
  version: 1,
  lessonTitle: 't',
  dialect: 'Egyptian',
  scenes: [
    { type: 'title', title: 'T', narration: 'أهلاً.' },
    { type: 'explain', heading: 'H', bullets: ['b'], narration: 'جملة أولى. جملة ثانية؟' },
    { type: 'quiz', question: 'q', options: ['a', 'b'], correctIndex: 1, narration: 'سؤال' },
  ],
};

test('scenes are contiguous, at least the minimum length, quiz adds think + reveal time', () => {
  const t = computeTimings(script, [{ seconds: 1 }, { seconds: 10 }, { seconds: 2 }], 30);
  assert.equal(t[0].startFrame, 0);
  assert.equal(t[0].durationInFrames, MIN_SCENE_SECONDS * 30);
  assert.equal(t[1].startFrame, t[0].durationInFrames);
  assert.equal(t[2].startFrame, t[1].startFrame + t[1].durationInFrames);
  assert.ok(t[2].durationInFrames >= (2 + QUIZ_THINK_SECONDS + QUIZ_REVEAL_SECONDS) * 30);
  assert.equal(t[2].thinkSeconds, QUIZ_THINK_SECONDS);
  assert.equal(totalFrames(t), t[2].startFrame + t[2].durationInFrames);
});

test('cues cover the narration in order', () => {
  const cues = buildCues('جملة أولى. جملة ثانية أطول قليلاً؟', 6, 0.4);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].start, 0.4);
  assert.ok(Math.abs(cues[1].end - 6.4) < 0.01);
  assert.ok(cues[0].end <= cues[1].start + 1e-9);
});

test('long sentences are split into readable cues', () => {
  const long = Array.from({ length: 30 }, (_, i) => `كلمة${i}`).join(' ');
  const parts = splitIntoCueTexts(long);
  assert.ok(parts.length >= 3);
  assert.ok(parts.every((p) => p.split(' ').length <= 14));
  assert.equal(parts.join(' '), long);
});

test('WebVTT output', () => {
  const t = computeTimings(script, [{ seconds: 1 }, { seconds: 3 }, { seconds: 1 }], 30);
  const vtt = toWebVtt(t, 30);
  assert.ok(vtt.startsWith('WEBVTT\n'));
  assert.match(vtt, /00:00:04\.400 --> /); // scene 2 starts at 4 s, narration after 0.4 s
  assert.ok(vtt.includes('جملة أولى.'));
});
