// 通しのボット（見本）。心臓部と同じ関数で遊ぶ。
// 区切りごとの「人がすること」を数え、単調さの物差し（game-build の 道具/単調さ.mjs）に渡せる形で返す。
import { ACTS, SEGMENT, act, canAct, isOver, newGame, segmentOf } from './game.js';

// 手の選び方（見本：見込みの大きい方）
export function choose(s) {
  const ok = Object.keys(ACTS).filter((a) => canAct(s, a));
  const worth = (a) => (ACTS[a].gain[0] + ACTS[a].gain[1]) / 2;
  return ok.sort((x, y) => worth(y) - worth(x))[0] ?? null;
}

// 終わりのある形なら終わりまで、終わりのない形なら maxTurns まで
export function playThrough(seed = 1, maxTurns = 100) {
  let s = newGame(seed);
  const segs = [];
  while (!isOver(s) && s.turns < maxTurns) {
    const a = choose(s);
    if (!a) break;
    const i = segmentOf(s);
    segs[i] ??= { name: `${SEGMENT}${i + 1}`, turns: 0, actions: {} };
    segs[i].turns++;
    segs[i].actions[ACTS[a].name] = (segs[i].actions[ACTS[a].name] ?? 0) + 1;
    s = act(s, a);
  }
  return { over: isOver(s), turns: s.turns, pts: s.pts, segs };
}
