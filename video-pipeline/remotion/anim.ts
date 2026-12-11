import type React from 'react';
import { Easing, interpolate, spring } from 'remotion';

/** 0 → 1 entrance progress starting at `start` (frames), springy but not bouncy. */
export function enter(frame: number, fps: number, start = 0, durationInFrames = 18): number {
  return spring({ frame: frame - start, fps, config: { damping: 200, mass: 0.6 }, durationInFrames });
}

/** Fade + rise style for an element that enters at `start`. */
export function riseStyle(frame: number, fps: number, start = 0, distance = 28): React.CSSProperties {
  const p = enter(frame, fps, start);
  return { opacity: p, transform: `translateY(${(1 - p) * distance}px)` };
}

/** Linear 0 → 1 between two frames, clamped. */
export function progress(frame: number, from: number, to: number, ease = true): number {
  if (to <= from) return frame >= to ? 1 : 0;
  return interpolate(frame, [from, to], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: ease ? Easing.bezier(0.33, 1, 0.68, 1) : undefined,
  });
}
