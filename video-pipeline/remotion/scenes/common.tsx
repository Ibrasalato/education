import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { NARRATION_DELAY } from '../../src/timeline';
import type { Scene, SceneTiming } from '../../src/types';
import { enter, riseStyle } from '../anim';
import type { Labels, Theme } from '../theme';

export interface SceneProps<S extends Scene = Scene> {
  scene: S;
  timing: SceneTiming;
  theme: Theme;
  labels: Labels;
}

/** Content box: below the top chrome, above the subtitle band. */
export const CONTENT_TOP = 150;
export const CONTENT_BOTTOM = 215;
export const CONTENT_X = 130;

/** Frames where the narration of this scene is spoken (relative to the scene start). */
export function narrationWindow(timing: SceneTiming, fps: number): { start: number; end: number } {
  const start = Math.round(NARRATION_DELAY * fps);
  return { start, end: start + Math.max(1, Math.round(timing.narrationSeconds * fps)) };
}

/** Evenly spaced reveal frames for `count` items across the narration (first item shows right away). */
export function revealFrames(count: number, timing: SceneTiming, fps: number, endShare = 0.82): number[] {
  const { start, end } = narrationWindow(timing, fps);
  const span = (end - start) * endShare;
  return Array.from({ length: count }, (_, i) => Math.round(start + (count <= 1 ? 0 : (span * i) / count)));
}

export const SceneBody: React.FC<{ theme: Theme; children: React.ReactNode; style?: React.CSSProperties }> = ({
  theme,
  children,
  style,
}) => (
  <AbsoluteFill
    style={{
      top: CONTENT_TOP,
      bottom: CONTENT_BOTTOM,
      left: CONTENT_X,
      right: CONTENT_X,
      width: 'auto',
      height: 'auto',
      direction: theme.rtl ? 'rtl' : 'ltr',
      fontFamily: theme.font,
      color: theme.ink,
      display: 'flex',
      flexDirection: 'column',
      ...style,
    }}
  >
    {children}
  </AbsoluteFill>
);

export const Heading: React.FC<{ theme: Theme; text: React.ReactNode; kicker?: string; start?: number }> = ({
  theme,
  text,
  kicker,
  start = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bar = enter(frame, fps, start + 4, 22);
  return (
    <div style={{ marginBottom: 34, ...riseStyle(frame, fps, start) }}>
      {kicker ? (
        <div style={{ fontSize: 30, fontWeight: 600, color: theme.primary, marginBottom: 8, letterSpacing: theme.rtl ? 0 : 1 }}>
          {kicker}
        </div>
      ) : null}
      <div style={{ fontSize: 62, fontWeight: 700, lineHeight: 1.25 }}>{text}</div>
      <div
        style={{
          marginTop: 16,
          height: 8,
          width: 150 * bar,
          borderRadius: 8,
          background: `linear-gradient(${theme.rtl ? 270 : 90}deg, ${theme.primary}, ${theme.accent})`,
        }}
      />
    </div>
  );
};

export const Card: React.FC<{
  theme: Theme;
  children: React.ReactNode;
  style?: React.CSSProperties;
  accent?: string;
}> = ({ theme, children, style, accent }) => (
  <div
    style={{
      background: theme.surface,
      borderRadius: 28,
      border: `2px solid ${theme.border}`,
      boxShadow: '0 18px 40px -18px rgba(15, 23, 42, 0.22)',
      padding: '26px 36px',
      [theme.rtl ? 'borderRight' : 'borderLeft']: accent ? `10px solid ${accent}` : undefined,
      ...style,
    }}
  >
    {children}
  </div>
);

export const NumberBadge: React.FC<{ theme: Theme; n: React.ReactNode; color?: string; size?: number }> = ({
  theme,
  n,
  color,
  size = 64,
}) => (
  <div
    style={{
      flex: `0 0 ${size}px`,
      width: size,
      height: size,
      borderRadius: size / 2,
      background: color ?? theme.primary,
      color: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: size * 0.48,
      fontWeight: 700,
    }}
  >
    {n}
  </div>
);

/** Western digits for English, Arabic-Indic for Arabic UI. */
export function localDigits(n: number, theme: Theme): string {
  return theme.rtl ? n.toLocaleString('ar-EG') : String(n);
}
