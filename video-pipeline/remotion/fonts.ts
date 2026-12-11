// Bundled fonts (no network at render time): Readex Pro (Arabic + Latin) and KaTeX's math fonts.
import '@fontsource/readex-pro/arabic-400.css';
import '@fontsource/readex-pro/arabic-600.css';
import '@fontsource/readex-pro/arabic-700.css';
import '@fontsource/readex-pro/latin-400.css';
import '@fontsource/readex-pro/latin-600.css';
import '@fontsource/readex-pro/latin-700.css';
import 'katex/dist/katex.min.css';

/** Font faces that must be ready before a frame is captured. */
export const FONT_PROBES = [
  '400 40px "Readex Pro"',
  '600 40px "Readex Pro"',
  '700 40px "Readex Pro"',
  '400 40px KaTeX_Main',
  'italic 400 40px KaTeX_Math',
  '400 40px KaTeX_Size1',
  '400 40px KaTeX_Size2',
];
