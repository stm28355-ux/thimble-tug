import test from 'node:test';
import assert from 'node:assert/strict';
import { measure, RANGE } from '../src/core/feel-measure.js';

test('手触りの数が、目安の中にある', () => {
  const m = measure();
  for (const k in RANGE) { const [a, b, s] = RANGE[k]; assert.ok(m[k] >= a && m[k] <= b, `${s}: ${m[k]}（目安 ${a}〜${b}）`); }
});
