import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { ExampleScene, MathStep, StepsScene as S } from '../../src/types';
import { enter, riseStyle } from '../anim';
import { MathTex, RichText } from '../components/RichText';
import { Card, Heading, NumberBadge, SceneBody, localDigits, revealFrames, type SceneProps } from './common';
import type { Theme } from '../theme';

const StepRows: React.FC<{ steps: MathStep[]; reveal: number[]; theme: Theme; compact?: boolean }> = ({
  steps,
  reveal,
  theme,
  compact,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const n = steps.length;
  const mathSize = compact ? (n <= 3 ? 44 : 38) : n <= 3 ? 56 : n === 4 ? 50 : 44;
  const noteSize = compact ? 32 : n <= 4 ? 36 : 32;
  const current = reveal.reduce((acc, f, i) => (frame >= f ? i : acc), 0);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 10 : n <= 4 ? 18 : 12, flexShrink: 0 }}>
      {steps.map((s, i) => {
        const active = i === current;
        const shown = enter(frame, fps, reveal[i]);
        const glow = interpolate(frame - reveal[i], [0, 10, 40], [0, 1, active ? 1 : 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 26,
              padding: compact ? '4px 22px' : '12px 28px',
              borderRadius: 22,
              background: theme.surface,
              border: `2px solid ${active ? theme.primary : theme.border}`,
              boxShadow: `0 10px 30px -16px rgba(79, 70, 229, ${0.15 + 0.45 * glow})`,
              ...riseStyle(frame, fps, reveal[i], 22),
            }}
          >
            <NumberBadge theme={theme} n={localDigits(i + 1, theme)} size={compact ? 48 : 56} color={active ? theme.primary : theme.muted} />
            <div style={{ flex: '0 0 auto', minWidth: 420, display: 'flex', justifyContent: 'center' }}>
              <MathTex tex={s.math} size={mathSize} color={theme.ink} />
            </div>
            {s.note ? (
              <div style={{ flex: 1, fontSize: noteSize, color: theme.muted, lineHeight: 1.4, opacity: shown }}>
                <RichText text={s.note} />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

export const StepsScene: React.FC<SceneProps<S>> = ({ scene, timing, theme }) => {
  const { fps } = useVideoConfig();
  const reveal = revealFrames(scene.steps.length, timing, fps, 0.85);
  return (
    <SceneBody theme={theme}>
      <Heading theme={theme} text={<RichText text={scene.heading} />} />
      <StepRows steps={scene.steps} reveal={reveal} theme={theme} />
    </SceneBody>
  );
};

export const ExampleSceneView: React.FC<SceneProps<ExampleScene> & { label: string; answerLabel: string }> = ({
  scene,
  timing,
  theme,
  label,
  answerLabel,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // problem first, then each step, then the answer
  const reveal = revealFrames(scene.steps.length + 2, timing, fps, 0.9);
  const answerAt = reveal[reveal.length - 1];
  const pulse = enter(frame, fps, answerAt + 6, 20);
  return (
    <SceneBody theme={theme}>
      <Card
        theme={theme}
        accent={theme.primary}
        style={{ display: 'flex', alignItems: 'center', gap: 28, marginBottom: 16, padding: '14px 30px', flexShrink: 0, ...riseStyle(frame, fps, 0) }}
      >
        <div
          style={{
            flex: '0 0 auto',
            padding: '10px 26px',
            borderRadius: 30,
            background: theme.primarySoft,
            color: theme.primary,
            fontSize: 30,
            fontWeight: 700,
          }}
        >
          {label}
        </div>
        <div style={{ fontSize: 42, fontWeight: 600, lineHeight: 1.45 }}>
          <RichText text={scene.problem} />
        </div>
      </Card>
      <StepRows steps={scene.steps} reveal={reveal.slice(1, -1)} theme={theme} compact />
      <div
        style={{
          marginTop: 'auto',
          flexShrink: 0,
          alignSelf: 'center',
          display: 'flex',
          alignItems: 'center',
          gap: 22,
          padding: '8px 40px',
          borderRadius: 26,
          background: theme.successSoft,
          border: `3px solid ${theme.success}`,
          color: theme.success,
          fontSize: 42,
          fontWeight: 700,
          transform: `scale(${0.9 + 0.1 * pulse})`,
          opacity: enter(frame, fps, answerAt),
        }}
      >
        <span>{answerLabel}:</span>
        <span style={{ color: theme.ink }}>
          <RichText text={scene.answer} />
        </span>
      </div>
    </SceneBody>
  );
};
