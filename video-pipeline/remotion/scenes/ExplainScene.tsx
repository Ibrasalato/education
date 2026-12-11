import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import type { ExplainScene as T } from '../../src/types';
import { enter, riseStyle } from '../anim';
import { RichText } from '../components/RichText';
import { Card, Heading, SceneBody, revealFrames, type SceneProps } from './common';

export const ExplainScene: React.FC<SceneProps<T>> = ({ scene, timing, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const count = scene.bullets.length + (scene.highlight ? 1 : 0);
  const reveal = revealFrames(count, timing, fps);
  const dense = scene.bullets.length >= 4 || !!scene.highlight;
  return (
    <SceneBody theme={theme}>
      <Heading theme={theme} text={<RichText text={scene.heading} />} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: dense ? 18 : 26 }}>
        {scene.bullets.map((b, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 24, ...riseStyle(frame, fps, reveal[i]) }}>
            <div
              style={{
                flex: '0 0 22px',
                height: 22,
                marginTop: dense ? 20 : 24,
                borderRadius: 6,
                transform: `rotate(45deg) scale(${enter(frame, fps, reveal[i] + 4)})`,
                background: i % 2 === 0 ? theme.primary : theme.accent,
              }}
            />
            <div style={{ fontSize: dense ? 42 : 46, lineHeight: 1.5 }}>
              <RichText text={b} />
            </div>
          </div>
        ))}
      </div>
      {scene.highlight ? (
        <Card
          theme={theme}
          accent={theme.accent}
          style={{
            marginTop: 48,
            background: theme.accentSoft,
            borderColor: 'transparent',
            fontSize: 42,
            fontWeight: 600,
            lineHeight: 1.5,
            ...riseStyle(frame, fps, reveal[reveal.length - 1]),
          }}
        >
          <RichText text={scene.highlight} />
        </Card>
      ) : null}
    </SceneBody>
  );
};
