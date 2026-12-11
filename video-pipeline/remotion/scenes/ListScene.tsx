import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import type { ObjectivesScene, SummaryScene } from '../../src/types';
import { enter, riseStyle } from '../anim';
import { RichText } from '../components/RichText';
import { Card, Heading, NumberBadge, SceneBody, localDigits, revealFrames, type SceneProps } from './common';

const Check: React.FC<{ color: string; p: number }> = ({ color, p }) => (
  <svg width="64" height="64" viewBox="0 0 64 64" style={{ flex: '0 0 64px' }}>
    <circle cx="32" cy="32" r="30" fill={color} opacity={0.12 + 0.88 * p} />
    <path
      d="M19 33 L28 42 L46 23"
      fill="none"
      stroke="#fff"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray="44"
      strokeDashoffset={44 * (1 - p)}
    />
  </svg>
);

/** Objectives (numbered) and summary (checklist + closing line). */
export const ListScene: React.FC<SceneProps<ObjectivesScene | SummaryScene>> = ({ scene, timing, theme, labels }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isSummary = scene.type === 'summary';
  const reveal = revealFrames(scene.items.length, timing, fps);
  const big = scene.items.length <= 3;
  const closing = isSummary ? reveal[reveal.length - 1] + Math.round(fps * 1.2) : 0;
  return (
    <SceneBody theme={theme}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 40 }}>
        <Heading theme={theme} text={isSummary ? labels.summary : labels.objectives} />
        {isSummary ? (
          <div
            style={{
              marginTop: 14,
              padding: '16px 40px',
              borderRadius: 50,
              background: `linear-gradient(${theme.rtl ? 270 : 90}deg, ${theme.primary}, ${theme.accent})`,
              color: '#fff',
              fontSize: 36,
              fontWeight: 700,
              boxShadow: '0 16px 36px -16px rgba(79, 70, 229, 0.6)',
              ...riseStyle(frame, fps, closing),
            }}
          >
            {labels.wellDone}
          </div>
        ) : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: big ? 26 : 18 }}>
        {scene.items.map((item, i) => {
          const p = enter(frame, fps, reveal[i]);
          return (
            <Card
              key={i}
              theme={theme}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 28,
                padding: big ? '26px 34px' : '18px 30px',
                ...riseStyle(frame, fps, reveal[i]),
              }}
            >
              {isSummary ? (
                <Check color={theme.success} p={enter(frame, fps, reveal[i] + 6)} />
              ) : (
                <NumberBadge theme={theme} n={localDigits(i + 1, theme)} size={big ? 66 : 58} />
              )}
              <div style={{ fontSize: big ? 44 : 38, lineHeight: 1.45, opacity: 0.4 + 0.6 * p }}>
                <RichText text={item} />
              </div>
            </Card>
          );
        })}
      </div>
    </SceneBody>
  );
};
