// 心臓部の見本。決まりは純粋な関数：state を書き換えず、新しい state を返す。乱数は種から（rng.js）。
// 画面・ボット・テスト・お手本が、同じ関数を使う。中身を作るときは、この見本を消して書き換える。
// 数（得点・値段）は表に1回だけ書き、画面・用語集・テストは表から作る（書き写すと食い違う）。
// 遊びの形（試合・周回・1日ずつ・終わりなし・章 など）は、わざと入れていない。docs/plan.md の「遊びの形」から作る。
import { rand } from './rng.js';

export const SAVE_VERSION = 1;

export const ACTS = {
  push: { name: '押す', gain: [1, 1] },
  shake: { name: '振る', gain: [0, 3] },
};

// 遊びの区切り（試合・周・日・地域・時間など）。記録の区切りの時間と、単調さの測りに使う。見本は20手ごと
export const SEGMENT = '区切り';
export const segmentOf = (s) => Math.floor(s.turns / 20);

// 終わりのある形なら、終わったかをここで返す。終わりのない形なら false のまま
export const isOver = () => false;

export function newGame(seed = 1) {
  return { v: SAVE_VERSION, seed, pts: 0, turns: 0, last: null, stats: { acts: 0, best: 0 } };
}

export const canAct = (s, a) => !isOver(s) && !!ACTS[a];

export function act(s, a) {
  if (!canAct(s, a)) return s;
  const [r, seed] = rand(s.seed);
  const [lo, hi] = ACTS[a].gain;
  const gain = lo + Math.floor(r * (hi - lo + 1));
  return { ...s, seed, pts: s.pts + gain, turns: s.turns + 1, last: { a, gain }, stats: { acts: s.stats.acts + 1, best: Math.max(s.stats.best, gain) } };
}

// 「今やること」：次にすること（と残りの数）を1行で。どこにどう出すかは、画面の顔で決める
export const nextTask = () => ({ text: '（次にすることを1行で）', left: 0 });
