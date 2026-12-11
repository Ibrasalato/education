import React from 'react';
import { Composition } from 'remotion';
import sample from '../samples/eg-sec1-math-quadratic.json';
import { computeTimings, estimateSpeechSeconds, totalFrames } from '../src/timeline';
import type { LessonProps, LessonScript } from '../src/types';
import { Lesson } from './Lesson';
import './fonts';

const FPS = 30;
const sampleScript = sample as unknown as LessonScript;

/** Studio preview defaults: the Egyptian sample with estimated (silent) timings. */
const defaultProps: LessonProps = {
  script: sampleScript,
  timings: computeTimings(
    sampleScript,
    sampleScript.scenes.map((s) => ({ seconds: estimateSpeechSeconds(s.narration) })),
    FPS,
  ),
  fps: FPS,
  width: 1920,
  height: 1080,
  showSubtitles: true,
  brand: 'Classti Academy',
};

export const Root: React.FC = () => (
  <Composition
    id="Lesson"
    component={Lesson}
    fps={FPS}
    width={1920}
    height={1080}
    durationInFrames={totalFrames(defaultProps.timings)}
    defaultProps={defaultProps}
    calculateMetadata={({ props }) => ({
      durationInFrames: totalFrames(props.timings),
      fps: props.fps,
      width: props.width,
      height: props.height,
    })}
  />
);
