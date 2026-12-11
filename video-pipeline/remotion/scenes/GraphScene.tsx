import React, { useMemo } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { parseExpression, sampleFunction } from '../../src/expr';
import type { GraphScene as G } from '../../src/types';
import { enter, progress, riseStyle } from '../anim';
import { MathTex, RichText } from '../components/RichText';
import { Card, Heading, SceneBody, narrationWindow, type SceneProps } from './common';

const W = 1040;
const H = 600;
const PAD = 56;

function niceStep(range: number, target = 8): number {
  const raw = range / target;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  return (m >= 5 ? 10 : m >= 2 ? 5 : m >= 1 ? 2 : 1) * p;
}

function quantile(sorted: number[], q: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
}

/** "x^2 - 5*x + 6" → "y = x^{2} - 5x + 6" (display only). */
export function fnToTex(fn: string): string {
  return (
    'y = ' +
    fn
      .replace(/\*\*/g, '^')
      .replace(/(\d)\s*\*\s*([a-z(])/gi, '$1$2')
      .replace(/\*/g, ' \\cdot ')
      .replace(/\^(\d+(\.\d+)?)/g, '^{$1}')
      .replace(/sqrt\(([^()]*)\)/g, '\\sqrt{$1}')
      .replace(/\bpi\b/g, '\\pi')
  );
}

const fmt = (n: number) => String(Math.round(n * 100) / 100);

export const GraphScene: React.FC<SceneProps<G>> = ({ scene, timing, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [x0, x1] = scene.xRange;
  const pts = scene.points ?? [];

  const geo = useMemo(() => {
    const f = parseExpression(scene.fn);
    const segs = sampleFunction(f, x0, x1, 300);
    const ys = segs.flat().map((p) => p.y).concat(pts.map((p) => p[1]), [0]).sort((a, b) => a - b);
    let y0 = quantile(ys, 0.02);
    let y1 = quantile(ys, 0.98);
    if (y1 - y0 < 1e-6) {
      y0 -= 1;
      y1 += 1;
    }
    const pad = (y1 - y0) * 0.12;
    y0 -= pad;
    y1 += pad;
    const sx = (x: number) => PAD + ((x - x0) / (x1 - x0)) * (W - 2 * PAD);
    const sy = (y: number) => H - PAD - ((y - y0) / (y1 - y0)) * (H - 2 * PAD);
    let length = 0;
    const paths = segs.map((seg) => {
      let d = '';
      seg.forEach((p, i) => {
        const X = sx(p.x);
        const Y = sy(p.y);
        if (i > 0) {
          const q = seg[i - 1];
          length += Math.hypot(X - sx(q.x), Y - sy(q.y));
        }
        d += `${i === 0 ? 'M' : 'L'}${X.toFixed(1)},${Y.toFixed(1)}`;
      });
      return d;
    });
    const xStep = niceStep(x1 - x0, 10);
    const yStep = niceStep(y1 - y0, 7);
    const xTicks: number[] = [];
    for (let v = Math.ceil(x0 / xStep) * xStep; v <= x1 + 1e-9; v += xStep) xTicks.push(Math.round(v * 1e6) / 1e6);
    const yTicks: number[] = [];
    for (let v = Math.ceil(y0 / yStep) * yStep; v <= y1 + 1e-9; v += yStep) yTicks.push(Math.round(v * 1e6) / 1e6);
    return { paths, length: Math.max(1, length), sx, sy, xTicks, yTicks, y0, y1 };
  }, [scene.fn, x0, x1, pts]);

  const { start, end } = narrationWindow(timing, fps);
  const drawStart = start + 8;
  const drawEnd = drawStart + Math.min(Math.round(3 * fps), Math.round((end - start) * 0.5));
  const draw = progress(frame, drawStart, drawEnd);
  const pointAt = (i: number) => drawEnd + Math.round(fps * 0.6) * (i + 1);

  const axisX = geo.y0 <= 0 && geo.y1 >= 0 ? geo.sy(0) : null;
  const axisY = x0 <= 0 && x1 >= 0 ? geo.sx(0) : null;

  return (
    <SceneBody theme={theme}>
      <div style={{ display: 'flex', gap: 48, height: '100%', alignItems: 'stretch' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <Heading theme={theme} text={<RichText text={scene.heading} />} />
          <Card theme={theme} style={{ alignSelf: 'flex-start', padding: '18px 30px', ...riseStyle(frame, fps, 10) }}>
            <MathTex tex={fnToTex(scene.fn)} size={50} color={theme.primary} />
          </Card>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 30 }}>
            {pts.map((p, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 38, ...riseStyle(frame, fps, pointAt(i)) }}>
                <div style={{ width: 22, height: 22, borderRadius: 11, background: theme.accent }} />
                <MathTex tex={`(${fmt(p[0])},\\ ${fmt(p[1])})`} size={40} color={theme.ink} />
              </div>
            ))}
          </div>
        </div>
        <Card theme={theme} style={{ flex: `0 0 ${W}px`, padding: 0, overflow: 'hidden', alignSelf: 'center', ...riseStyle(frame, fps, 4) }}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', direction: 'ltr' }}>
            <defs>
              <clipPath id="plot">
                <rect x={PAD} y={PAD} width={W - 2 * PAD} height={H - 2 * PAD} />
              </clipPath>
            </defs>
            {geo.xTicks.map((v) => (
              <line key={`gx${v}`} x1={geo.sx(v)} x2={geo.sx(v)} y1={PAD} y2={H - PAD} stroke={theme.border} strokeWidth={1.5} />
            ))}
            {geo.yTicks.map((v) => (
              <line key={`gy${v}`} x1={PAD} x2={W - PAD} y1={geo.sy(v)} y2={geo.sy(v)} stroke={theme.border} strokeWidth={1.5} />
            ))}
            {axisX !== null ? <line x1={PAD} x2={W - PAD} y1={axisX} y2={axisX} stroke={theme.ink} strokeWidth={3} /> : null}
            {axisY !== null ? <line x1={axisY} x2={axisY} y1={PAD} y2={H - PAD} stroke={theme.ink} strokeWidth={3} /> : null}
            {geo.xTicks.map((v) =>
              v === 0 ? null : (
                <text
                  key={`tx${v}`}
                  x={geo.sx(v)}
                  y={Math.min(H - PAD + 34, (axisX ?? H - PAD) + 34)}
                  fontSize={24}
                  textAnchor="middle"
                  fill={theme.muted}
                  fontFamily={theme.font}
                  stroke="#fff"
                  strokeWidth={6}
                  paintOrder="stroke"
                >
                  {fmt(v)}
                </text>
              ),
            )}
            {geo.yTicks.map((v) =>
              v === 0 ? null : (
                <text
                  key={`ty${v}`}
                  x={Math.max(PAD - 10, (axisY ?? PAD) - 12)}
                  y={geo.sy(v) + 8}
                  fontSize={24}
                  textAnchor="end"
                  fill={theme.muted}
                  fontFamily={theme.font}
                  stroke="#fff"
                  strokeWidth={6}
                  paintOrder="stroke"
                >
                  {fmt(v)}
                </text>
              ),
            )}
            <g clipPath="url(#plot)">
              {geo.paths.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke={theme.primary}
                  strokeWidth={7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - draw}
                />
              ))}
            </g>
            {pts.map((p, i) => {
              const s = enter(frame, fps, pointAt(i));
              const X = geo.sx(p[0]);
              const Y = geo.sy(p[1]);
              return (
                <g key={i} opacity={s}>
                  <circle cx={X} cy={Y} r={26 * s} fill={theme.accent} opacity={0.25} />
                  <circle cx={X} cy={Y} r={12 * s} fill={theme.accent} stroke="#fff" strokeWidth={4} />
                </g>
              );
            })}
          </svg>
        </Card>
      </div>
    </SceneBody>
  );
};
