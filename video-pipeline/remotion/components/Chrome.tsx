import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import type { LessonScript, SceneTiming } from '../../src/types';
import type { Labels, Theme } from '../theme';
import { RichText } from './RichText';
import { localDigits } from '../scenes/common';

/** Top bar (lesson title, scene counter, brand) and the segmented progress bar. */
export const Chrome: React.FC<{
  script: LessonScript;
  timings: SceneTiming[];
  theme: Theme;
  labels: Labels;
  brand: string;
}> = ({ script, timings, theme, labels, brand }) => {
  const frame = useCurrentFrame();
  const idx = Math.max(0, timings.findIndex((t) => frame >= t.startFrame && frame < t.startFrame + t.durationInFrames));
  // The title scene is full-bleed: the bar fades in as the second scene starts.
  const firstEnd = timings[0]?.durationInFrames ?? 0;
  const barOpacity =
    script.scenes[0]?.type === 'title'
      ? interpolate(frame, [firstEnd - 10, firstEnd + 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : 1;
  return (
    <AbsoluteFill style={{ fontFamily: theme.font, direction: theme.rtl ? 'rtl' : 'ltr', pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 104,
          display: 'flex',
          alignItems: 'center',
          padding: '0 70px',
          gap: 24,
          opacity: barOpacity,
          borderBottom: `2px solid ${theme.border}`,
          background: 'rgba(255,255,255,0.85)',
        }}
      >
        <div
          style={{
            width: 54,
            height: 54,
            borderRadius: 16,
            background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
            color: '#fff',
            fontSize: 30,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {theme.rtl ? 'ك' : 'C'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 30, fontWeight: 700, color: theme.ink, lineHeight: 1.3 }}>{script.lessonTitle}</div>
          <div style={{ fontSize: 22, color: theme.muted }}>
            {[script.subject, script.grade].filter(Boolean).join(' · ')}
          </div>
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ fontSize: 26, color: theme.muted, fontWeight: 600 }}>
          {localDigits(idx + 1, theme)} / {localDigits(timings.length, theme)}
        </div>
        <div
          style={{
            padding: '8px 22px',
            borderRadius: 24,
            background: theme.primarySoft,
            color: theme.primary,
            fontSize: 24,
            fontWeight: 700,
          }}
        >
          {brand || labels.brand}
        </div>
      </div>
      {/* progress: one segment per scene */}
      <div style={{ position: 'absolute', left: 70, right: 70, bottom: 26, height: 10, display: 'flex', gap: 8 }}>
        {timings.map((t, i) => {
          const p = interpolate(frame, [t.startFrame, t.startFrame + t.durationInFrames], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <div
              key={i}
              style={{ flex: t.durationInFrames, height: 10, borderRadius: 6, background: theme.border, overflow: 'hidden' }}
            >
              <div
                style={{
                  width: `${p * 100}%`,
                  height: '100%',
                  borderRadius: 6,
                  background: `linear-gradient(${theme.rtl ? 270 : 90}deg, ${theme.primary}, ${theme.accent})`,
                  marginInlineStart: 0,
                }}
              />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Burned-in subtitle of the cue being spoken. */
export const Subtitles: React.FC<{ timings: SceneTiming[]; fps: number; theme: Theme }> = ({ timings, fps, theme }) => {
  const frame = useCurrentFrame();
  const t = timings.find((s) => frame >= s.startFrame && frame < s.startFrame + s.durationInFrames);
  if (!t) return null;
  const local = (frame - t.startFrame) / fps;
  const cue = t.cues.find((c) => local >= c.start && local < c.end);
  if (!cue) return null;
  const fadeIn = Math.min(1, (local - cue.start) / 0.18);
  const fadeOut = Math.min(1, (cue.end - local) / 0.18);
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 62, pointerEvents: 'none' }}>
      <div
        style={{
          maxWidth: 1560,
          padding: '14px 40px',
          borderRadius: 22,
          background: 'rgba(15, 23, 42, 0.86)',
          color: '#fff',
          fontFamily: theme.font,
          direction: theme.rtl ? 'rtl' : 'ltr',
          fontSize: 38,
          lineHeight: 1.5,
          textAlign: 'center',
          opacity: Math.max(0, Math.min(fadeIn, fadeOut)),
        }}
      >
        <RichText text={cue.text} />
      </div>
    </AbsoluteFill>
  );
};
