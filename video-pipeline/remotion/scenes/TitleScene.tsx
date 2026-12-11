import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { LessonScript, TitleScene as T } from '../../src/types';
import { enter, riseStyle } from '../anim';
import type { SceneProps } from './common';

export const TitleScene: React.FC<SceneProps<T> & { script: LessonScript }> = ({ scene, theme, labels, script }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = enter(frame, fps, 6, 26);
  const drift = interpolate(frame, [0, 300], [0, 40], { extrapolateRight: 'clamp' });
  const chips = [script.subject, script.grade].filter(Boolean) as string[];
  return (
    <AbsoluteFill style={{ fontFamily: theme.font, direction: theme.rtl ? 'rtl' : 'ltr', overflow: 'hidden' }}>
      {/* decorative shapes */}
      <div
        style={{
          position: 'absolute',
          width: 780,
          height: 780,
          borderRadius: 390,
          background: `radial-gradient(circle at 30% 30%, ${theme.primary}, transparent 70%)`,
          opacity: 0.16,
          top: -200 + drift,
          [theme.rtl ? 'left' : 'right']: -160,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 520,
          height: 520,
          borderRadius: 260,
          background: `radial-gradient(circle at 50% 50%, ${theme.accent}, transparent 70%)`,
          opacity: 0.18,
          bottom: -180 - drift,
          [theme.rtl ? 'left' : 'right']: 360,
        }}
      />
      <AbsoluteFill
        style={{
          padding: '0 170px',
          justifyContent: 'center',
          alignItems: theme.rtl ? 'flex-end' : 'flex-start',
          textAlign: theme.rtl ? 'right' : 'left',
          paddingBottom: 90,
        }}
      >
        <div style={{ display: 'flex', gap: 18, marginBottom: 40, ...riseStyle(frame, fps, 0) }}>
          {chips.map((c) => (
            <div
              key={c}
              style={{
                padding: '12px 30px',
                borderRadius: 40,
                background: theme.primarySoft,
                color: theme.primary,
                fontSize: 32,
                fontWeight: 600,
              }}
            >
              {c}
            </div>
          ))}
        </div>
        <div
          style={{
            fontSize: 104,
            fontWeight: 700,
            lineHeight: 1.22,
            color: theme.ink,
            maxWidth: 1500,
            opacity: pop,
            transform: `scale(${0.94 + 0.06 * pop})`,
            transformOrigin: theme.rtl ? 'right center' : 'left center',
          }}
        >
          {scene.title}
        </div>
        {scene.subtitle ? (
          <div style={{ fontSize: 46, color: theme.muted, marginTop: 30, maxWidth: 1400, ...riseStyle(frame, fps, 16) }}>
            {scene.subtitle}
          </div>
        ) : null}
        <div
          style={{
            marginTop: 56,
            height: 12,
            width: 340 * enter(frame, fps, 22, 30),
            borderRadius: 12,
            background: `linear-gradient(${theme.rtl ? 270 : 90}deg, ${theme.primary}, ${theme.accent})`,
          }}
        />
        <div style={{ marginTop: 30, fontSize: 30, color: theme.muted, fontWeight: 600, ...riseStyle(frame, fps, 30) }}>
          {labels.brand}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
