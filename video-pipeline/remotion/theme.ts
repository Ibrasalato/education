import type { LessonScript } from '../src/types';

export interface Theme {
  primary: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  danger: string;
  ink: string;
  muted: string;
  surface: string;
  background: string;
  border: string;
  font: string;
  rtl: boolean;
}

/** Mixes a #rrggbb colour with white (amount 0..1 of the colour kept). */
export function tint(hex: string, keep: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(c * keep + 255 * (1 - keep)));
  return `rgb(${ch.join(',')})`;
}

const safeColor = (c: string | undefined, fallback: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : fallback);

export function makeTheme(script: LessonScript): Theme {
  const primary = safeColor(script.theme?.primary, '#4F46E5');
  const accent = safeColor(script.theme?.accent, '#F59E0B');
  return {
    primary,
    primarySoft: tint(primary, 0.1),
    accent,
    accentSoft: tint(accent, 0.14),
    success: '#059669',
    successSoft: '#D1FAE5',
    danger: '#DC2626',
    ink: '#0F172A',
    muted: '#475569',
    surface: '#FFFFFF',
    background: '#F5F7FB',
    border: '#E2E8F0',
    font: '"Readex Pro", "Noto Sans Arabic", system-ui, sans-serif',
    rtl: (script.direction ?? (script.dialect === 'English' ? 'ltr' : 'rtl')) === 'rtl',
  };
}

export interface Labels {
  objectives: string;
  example: string;
  answer: string;
  quiz: string;
  think: string;
  correct: string;
  summary: string;
  wellDone: string;
  step: string;
  brand: string;
  optionLetters: string[];
}

export function labelsFor(theme: Theme): Labels {
  return theme.rtl
    ? {
        objectives: 'أهداف الحصة',
        example: 'مثال محلول',
        answer: 'الإجابة',
        quiz: 'اختبر نفسك',
        think: 'فكّر قبل ما نكشف الإجابة',
        correct: 'الإجابة الصحيحة',
        summary: 'ملخص الحصة',
        wellDone: 'أحسنت! أكمل التمارين لتثبيت الفهم',
        step: 'خطوة',
        brand: 'أكاديمية كلاستي',
        optionLetters: ['أ', 'ب', 'ج', 'د'],
      }
    : {
        objectives: 'Lesson objectives',
        example: 'Worked example',
        answer: 'Answer',
        quiz: 'Check yourself',
        think: 'Think before we reveal the answer',
        correct: 'Correct answer',
        summary: 'Lesson summary',
        wellDone: 'Well done! Practise to lock it in',
        step: 'Step',
        brand: 'Classti Academy',
        optionLetters: ['A', 'B', 'C', 'D'],
      };
}
