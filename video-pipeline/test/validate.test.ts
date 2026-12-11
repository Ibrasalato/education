import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ScriptValidationError, validateScript } from '../src/validate';

for (const file of ['eg-sec1-math-quadratic.json', 'sa-sec1-math-quadratic.json']) {
  test(`sample ${file} is valid`, () => {
    const s = validateScript(JSON.parse(readFileSync(new URL(`../samples/${file}`, import.meta.url), 'utf8')));
    assert.ok(s.scenes.length >= 9 && s.scenes.length <= 12);
  });
}

test('reports every problem at once', () => {
  try {
    validateScript({
      version: 2,
      dialect: 'Klingon',
      scenes: [
        { type: 'quiz', narration: 'n', question: 'q', options: ['a'], correctIndex: 3 },
        { type: 'graph', narration: 'n', heading: 'h', fn: 'alert(1)', xRange: [3, 1] },
        { type: 'video', narration: 'n' },
      ],
    });
    assert.fail('should throw');
  } catch (e) {
    assert.ok(e instanceof ScriptValidationError);
    const all = e.problems.join('\n');
    for (const bit of ['version', 'lessonTitle', 'dialect', 'options', 'correctIndex', '"fn"', 'xRange', 'unknown type'])
      assert.ok(all.includes(bit), `missing: ${bit}\n${all}`);
  }
});
