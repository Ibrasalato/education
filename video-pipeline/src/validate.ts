import type { LessonScript, Scene } from './types';
import { parseExpression } from './expr';

const DIALECTS = ['Egyptian', 'Saudi', 'Msa', 'English'];
const SCENE_TYPES = ['title', 'objectives', 'explain', 'steps', 'example', 'graph', 'quiz', 'summary'];

export class ScriptValidationError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid lesson script:\n - ${problems.join('\n - ')}`);
    this.name = 'ScriptValidationError';
  }
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isStrArray = (v: unknown, min = 1): v is string[] =>
  Array.isArray(v) && v.length >= min && v.every(isStr);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function checkSteps(steps: unknown, where: string, problems: string[]) {
  if (!Array.isArray(steps) || steps.length === 0) {
    problems.push(`${where}: "steps" must be a non-empty array`);
    return;
  }
  steps.forEach((s, i) => {
    if (!s || typeof s !== 'object' || !isStr((s as { math?: unknown }).math))
      problems.push(`${where}: steps[${i}].math is required`);
  });
}

function checkScene(scene: unknown, i: number, problems: string[]) {
  const where = `scenes[${i}]`;
  if (!scene || typeof scene !== 'object') {
    problems.push(`${where}: must be an object`);
    return;
  }
  const s = scene as Record<string, unknown>;
  if (!SCENE_TYPES.includes(s.type as string)) {
    problems.push(`${where}: unknown type "${String(s.type)}"`);
    return;
  }
  if (!isStr(s.narration)) problems.push(`${where}: "narration" is required`);
  switch (s.type as Scene['type']) {
    case 'title':
      if (!isStr(s.title)) problems.push(`${where}: "title" is required`);
      break;
    case 'objectives':
    case 'summary':
      if (!isStrArray(s.items)) problems.push(`${where}: "items" must be a non-empty string array`);
      else if (s.items.length > 6) problems.push(`${where}: at most 6 items fit on screen`);
      break;
    case 'explain':
      if (!isStr(s.heading)) problems.push(`${where}: "heading" is required`);
      if (!isStrArray(s.bullets)) problems.push(`${where}: "bullets" must be a non-empty string array`);
      else if (s.bullets.length > 5) problems.push(`${where}: at most 5 bullets fit on screen`);
      break;
    case 'steps':
      if (!isStr(s.heading)) problems.push(`${where}: "heading" is required`);
      checkSteps(s.steps, where, problems);
      if (Array.isArray(s.steps) && s.steps.length > 6) problems.push(`${where}: at most 6 steps fit on screen`);
      break;
    case 'example':
      if (!isStr(s.problem)) problems.push(`${where}: "problem" is required`);
      if (!isStr(s.answer)) problems.push(`${where}: "answer" is required`);
      checkSteps(s.steps, where, problems);
      if (Array.isArray(s.steps) && s.steps.length > 5) problems.push(`${where}: at most 5 steps fit on screen`);
      break;
    case 'graph': {
      if (!isStr(s.heading)) problems.push(`${where}: "heading" is required`);
      if (!isStr(s.fn)) problems.push(`${where}: "fn" is required`);
      else {
        try {
          parseExpression(s.fn);
        } catch (e) {
          problems.push(`${where}: "fn" cannot be parsed (${(e as Error).message})`);
        }
      }
      const r = s.xRange as unknown;
      if (!Array.isArray(r) || r.length !== 2 || !isNum(r[0]) || !isNum(r[1]) || r[0] >= r[1])
        problems.push(`${where}: "xRange" must be [min, max] with min < max`);
      if (s.points !== undefined) {
        const ok =
          Array.isArray(s.points) &&
          s.points.every((p) => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]));
        if (!ok) problems.push(`${where}: "points" must be [[x, y], ...]`);
      }
      break;
    }
    case 'quiz': {
      if (!isStr(s.question)) problems.push(`${where}: "question" is required`);
      if (!isStrArray(s.options, 2) || (s.options as string[]).length > 4)
        problems.push(`${where}: "options" must have 2-4 strings`);
      const n = Array.isArray(s.options) ? s.options.length : 0;
      if (!Number.isInteger(s.correctIndex) || (s.correctIndex as number) < 0 || (s.correctIndex as number) >= n)
        problems.push(`${where}: "correctIndex" must point at one of the options`);
      break;
    }
  }
}

/** Validates an untrusted script (from the API or a file) and returns it typed. Throws ScriptValidationError. */
export function validateScript(input: unknown): LessonScript {
  const problems: string[] = [];
  if (!input || typeof input !== 'object') throw new ScriptValidationError(['script must be a JSON object']);
  const s = input as Record<string, unknown>;
  if (s.version !== 1) problems.push('"version" must be 1');
  if (!isStr(s.lessonTitle)) problems.push('"lessonTitle" is required');
  if (!DIALECTS.includes(s.dialect as string)) problems.push(`"dialect" must be one of ${DIALECTS.join(', ')}`);
  if (s.country !== undefined && s.country !== 'EG' && s.country !== 'SA') problems.push('"country" must be EG or SA');
  if (s.direction !== undefined && s.direction !== 'rtl' && s.direction !== 'ltr')
    problems.push('"direction" must be rtl or ltr');
  if (!Array.isArray(s.scenes) || s.scenes.length === 0) problems.push('"scenes" must be a non-empty array');
  else {
    if (s.scenes.length > 20) problems.push('at most 20 scenes per video');
    s.scenes.forEach((scene, i) => checkScene(scene, i, problems));
  }
  if (problems.length) throw new ScriptValidationError(problems);
  return input as LessonScript;
}
