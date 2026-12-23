import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, act, canAct, segmentOf } from '../src/core/game.js';
import { playThrough } from '../src/core/bot.js';

test('act は state を書き換えず、新しい state を返す', () => {
  const s = newGame(1);
  const copy = JSON.stringify(s);
  const t = act(s, 'push');
  assert.equal(JSON.stringify(s), copy);
  assert.notEqual(s, t);
});

test('同じ種なら同じ結果（乱数は種から）', () => {
  assert.deepEqual(playThrough(7), playThrough(7));
});

test('ない行動はできない（state はそのまま）', () => {
  const s = newGame(1);
  assert.equal(canAct(s, 'none'), false);
  assert.equal(act(s, 'none'), s);
});

test('通しのボットが止まらずに進み、区切りごとに数えられる', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const r = playThrough(seed, 100);
    assert.ok(r.over || r.turns === 100, `種 ${seed}`);
    assert.equal(r.segs.reduce((a, g) => a + g.turns, 0), r.turns);
  }
  assert.equal(segmentOf(newGame(1)), 0);
});
