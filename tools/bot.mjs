// 通しのボットを何回か回し、遊びの区切りごとの手数を出す。--mono <ファイル> で単調さの記録も書く。
// node tools/bot.mjs [--seeds 10] [--mono <scratchpad>/mono.json]
// 単調さは：node ~/.claude/skills/game-build/道具/単調さ.mjs <scratchpad>/mono.json
import { writeFileSync } from 'node:fs';
import { playThrough } from '../src/core/bot.js';
import { SEGMENT } from '../src/core/game.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const seeds = Number(arg('--seeds', 10));
const mono = arg('--mono', null);

const runs = Array.from({ length: seeds }, (_, i) => playThrough(i + 1));
const most = runs.reduce((a, r) => (r.segs.length > a.length ? r.segs : a), []); // 終わりの早い回もあるので、一番長い回に合わせる
const segs = most.map((g, i) => ({ name: g.name, turns: runs.reduce((a, r) => a + (r.segs[i]?.turns ?? 0), 0) / seeds, actions: {} }));
for (const r of runs) r.segs.forEach((g, i) => { for (const [k, v] of Object.entries(g.actions)) segs[i].actions[k] = (segs[i].actions[k] ?? 0) + v; });
console.log(`通し ${seeds} 回：終わりまで ${runs.filter((r) => r.over).length} 回、平均 ${(runs.reduce((a, r) => a + r.turns, 0) / seeds).toFixed(1)} 手`);
for (const g of segs) console.log(`  ${g.name}  ${g.turns.toFixed(1)} 手  ${Object.entries(g.actions).map(([k, v]) => `${k} ${v}`).join('・')}`);
if (mono) {
  writeFileSync(mono, JSON.stringify({ game: 'Thimble Tug', unit: SEGMENT, segments: segs.map(({ name, actions }) => ({ name, actions })) }, null, 1));
  console.log(`単調さの記録：${mono}`);
}
