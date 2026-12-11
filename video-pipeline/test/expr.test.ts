import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseExpression, sampleFunction } from '../src/expr';

const f = (src: string, x: number) => parseExpression(src)(x);

test('polynomials, precedence and unary minus', () => {
  assert.equal(f('x^2 - 5*x + 6', 2), 0);
  assert.equal(f('x^2 - 5*x + 6', 3), 0);
  assert.equal(f('-x^2', 3), -9); // -(x^2), not (-x)^2
  assert.equal(f('2^3^2', 0), 512); // right associative
  assert.equal(f('x**2', 4), 16);
});

test('implicit multiplication and functions', () => {
  assert.equal(f('2x^2 + 3x - 2', 0.5), 0);
  assert.equal(f('3(x+1)', 1), 6);
  assert.equal(f('x(x-1)', 3), 6);
  assert.equal(f('sqrt(x) + abs(-2)', 9), 5);
  assert.ok(Math.abs(f('sin(pi/2)', 0) - 1) < 1e-12);
});

test('rejects anything that is not math', () => {
  for (const bad of ['process.exit()', 'x; 1', 'constructor', 'y + 1', '', '(x', 'sqrt x', '1 +'])
    assert.throws(() => parseExpression(bad), Error, bad);
});

test('sampling splits at non-finite values', () => {
  const segs = sampleFunction(parseExpression('1/x'), -1, 1, 4);
  assert.equal(segs.length, 2);
});
