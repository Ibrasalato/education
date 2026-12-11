import katex from 'katex';
import React from 'react';

/** Renders TeX to HTML. Math is always laid out left-to-right, even inside Arabic text. */
export function texToHtml(tex: string, display = false): string {
  // Inline fractions are unreadably small on video: always typeset them at display size.
  tex = tex.replace(/\\frac(?![a-z])/g, '\\dfrac');
  return katex.renderToString(tex, { throwOnError: false, displayMode: display, output: 'html', strict: 'ignore' });
}

export const MathTex: React.FC<{ tex: string; size?: number; color?: string; display?: boolean }> = ({
  tex,
  size,
  color,
  display = false,
}) => (
  <span
    dir="ltr"
    style={{
      direction: 'ltr',
      unicodeBidi: 'isolate',
      display: 'inline-block',
      fontSize: size,
      color,
      lineHeight: 1.2,
    }}
    dangerouslySetInnerHTML={{ __html: texToHtml(tex, display) }}
  />
);

/** Text with inline math between $...$ (e.g. "الجذران هما $x=2$ و $x=3$"). */
export const RichText: React.FC<{ text: string; mathScale?: number }> = ({ text, mathScale = 1.05 }) => {
  const parts = text.split(/(\$[^$]+\$)/g).filter((p) => p.length > 0);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('$') && p.endsWith('$') && p.length > 2 ? (
          <span key={i} style={{ fontSize: `${mathScale}em`, margin: '0 0.12em' }}>
            <MathTex tex={p.slice(1, -1)} />
          </span>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  );
};
