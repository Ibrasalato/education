import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { NARRATION_DELAY } from '../src/timeline';
import type { LessonProps, Scene, SceneTiming } from '../src/types';
import { Chrome, Subtitles } from './components/Chrome';
import { FONT_PROBES } from './fonts';
import { ExplainScene } from './scenes/ExplainScene';
import { GraphScene } from './scenes/GraphScene';
import { ListScene } from './scenes/ListScene';
import { QuizScene } from './scenes/QuizScene';
import { ExampleSceneView, StepsScene } from './scenes/StepsScene';
import { TitleScene } from './scenes/TitleScene';
import { labelsFor, makeTheme, type Labels, type Theme } from './theme';

const FADE = 10;

const SceneShell: React.FC<{ timing: SceneTiming; children: React.ReactNode }> = ({ timing, children }) => {
  const frame = useCurrentFrame();
  const d = timing.durationInFrames;
  const opacity = interpolate(frame, [0, FADE, d - FADE, d], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const y = interpolate(frame, [0, FADE], [16, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ opacity, transform: `translateY(${y}px)` }}>{children}</AbsoluteFill>;
};

function renderScene(scene: Scene, timing: SceneTiming, theme: Theme, labels: Labels, props: LessonProps) {
  const common = { timing, theme, labels };
  switch (scene.type) {
    case 'title':
      return <TitleScene scene={scene} {...common} script={props.script} />;
    case 'objectives':
    case 'summary':
      return <ListScene scene={scene} {...common} />;
    case 'explain':
      return <ExplainScene scene={scene} {...common} />;
    case 'steps':
      return <StepsScene scene={scene} {...common} />;
    case 'example':
      return <ExampleSceneView scene={scene} {...common} label={labels.example} answerLabel={labels.answer} />;
    case 'graph':
      return <GraphScene scene={scene} {...common} />;
    case 'quiz':
      return <QuizScene scene={scene} {...common} />;
  }
}

function useFontsReady() {
  const [handle] = useState(() => delayRender('Loading fonts'));
  useEffect(() => {
    Promise.all(FONT_PROBES.map((f) => document.fonts.load(f, 'عربي abc 123')))
      .then(() => document.fonts.ready)
      .catch((e) => console.warn('font load failed', e))
      .finally(() => continueRender(handle));
  }, [handle]);
}

export const Lesson: React.FC<LessonProps> = (props) => {
  useFontsReady();
  const { script, timings, fps } = props;
  const theme = makeTheme(script);
  const labels = labelsFor(theme);
  const delay = Math.round(NARRATION_DELAY * fps);
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(1200px 700px at ${theme.rtl ? '85%' : '15%'} 0%, ${theme.primarySoft}, transparent 60%), ${theme.background}`,
      }}
    >
      {script.scenes.map((scene, i) => {
        const t = timings[i];
        return (
          <Sequence key={i} from={t.startFrame} durationInFrames={t.durationInFrames} name={`${i + 1}. ${scene.type}`}>
            <SceneShell timing={t}>{renderScene(scene, t, theme, labels, props)}</SceneShell>
            {t.audio ? (
              <Sequence from={delay} layout="none">
                <Audio src={staticFile(t.audio)} />
              </Sequence>
            ) : null}
          </Sequence>
        );
      })}
      <Chrome script={script} timings={timings} theme={theme} labels={labels} brand={props.brand} />
      {props.showSubtitles ? <Subtitles timings={timings} fps={fps} theme={theme} /> : null}
    </AbsoluteFill>
  );
};
