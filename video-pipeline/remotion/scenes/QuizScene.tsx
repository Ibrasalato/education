import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { QuizScene as Q } from '../../src/types';
import { enter, riseStyle } from '../anim';
import { RichText } from '../components/RichText';
import { Card, SceneBody, localDigits, narrationWindow, type SceneProps } from './common';

export const QuizScene: React.FC<SceneProps<Q>> = ({ scene, timing, theme, labels }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { end } = narrationWindow(timing, fps);
  const thinkStart = end + Math.round(0.3 * fps);
  const thinkFrames = Math.round((timing.thinkSeconds ?? 5) * fps);
  const revealAt = thinkStart + thinkFrames;
  const revealed = frame >= revealAt;
  const r = enter(frame, fps, revealAt, 16);
  const thinking = frame >= thinkStart && !revealed;
  const remaining = Math.ceil((revealAt - frame) / fps);
  const ring = interpolate(frame, [thinkStart, revealAt], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const optionStart = (i: number) => Math.round(fps * 0.8) + i * Math.round(fps * 0.35);
  const twoCols = scene.options.every((o) => o.length <= 38);

  return (
    <SceneBody theme={theme}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, marginBottom: 22, ...riseStyle(frame, fps, 0) }}>
        <div
          style={{
            padding: '10px 28px',
            borderRadius: 30,
            background: theme.accentSoft,
            color: '#B45309',
            fontSize: 32,
            fontWeight: 700,
          }}
        >
          {labels.quiz}
        </div>
        <div style={{ flex: 1 }} />
        {/* countdown ring */}
        <div style={{ opacity: thinking ? 1 : 0, display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ fontSize: 30, color: theme.muted }}>{labels.think}</div>
          <svg width="96" height="96" viewBox="0 0 96 96">
            <circle cx="48" cy="48" r="40" stroke={theme.border} strokeWidth="9" fill="none" />
            <circle
              cx="48"
              cy="48"
              r="40"
              stroke={theme.accent}
              strokeWidth="9"
              fill="none"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - ring}
              transform="rotate(-90 48 48)"
            />
            <text x="48" y="60" textAnchor="middle" fontSize="36" fontWeight="700" fill={theme.ink} fontFamily={theme.font}>
              {localDigits(Math.max(0, remaining), theme)}
            </text>
          </svg>
        </div>
      </div>
      <div style={{ fontSize: 52, fontWeight: 700, lineHeight: 1.45, marginBottom: 30, ...riseStyle(frame, fps, 4) }}>
        <RichText text={scene.question} />
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: twoCols ? '1fr 1fr' : '1fr',
          gap: 20,
        }}
      >
        {scene.options.map((o, i) => {
          const correct = i === scene.correctIndex;
          const bg = revealed ? (correct ? theme.successSoft : '#F1F5F9') : theme.surface;
          const border = revealed ? (correct ? theme.success : theme.border) : theme.border;
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 22,
                padding: '18px 26px',
                borderRadius: 24,
                background: bg,
                border: `3px solid ${border}`,
                opacity: revealed && !correct ? 1 - 0.45 * r : 1,
                transform: revealed && correct ? `scale(${1 + 0.03 * r})` : undefined,
                boxShadow: '0 12px 30px -18px rgba(15,23,42,0.25)',
                ...riseStyle(frame, fps, optionStart(i), 20),
              }}
            >
              <div
                style={{
                  flex: '0 0 58px',
                  height: 58,
                  borderRadius: 16,
                  background: revealed && correct ? theme.success : theme.primarySoft,
                  color: revealed && correct ? '#fff' : theme.primary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 32,
                  fontWeight: 700,
                }}
              >
                {revealed && correct ? '✓' : labels.optionLetters[i]}
              </div>
              <div style={{ fontSize: 40, lineHeight: 1.4 }}>
                <RichText text={o} />
              </div>
            </div>
          );
        })}
      </div>
      {scene.explanation ? (
        <Card
          theme={theme}
          accent={theme.success}
          style={{
            marginTop: 'auto',
            fontSize: 36,
            lineHeight: 1.5,
            opacity: r,
            transform: `translateY(${(1 - r) * 30}px)`,
          }}
        >
          <span style={{ fontWeight: 700, color: theme.success }}>{labels.correct}: </span>
          <RichText text={scene.explanation} />
        </Card>
      ) : null}
    </SceneBody>
  );
};
