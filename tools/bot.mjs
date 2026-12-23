// 通しのボット。node tools/bot.mjs [--skill good|mid|low] [--seeds 3] [--cp 0] [--until 番号] [--max 秒] [--v]
// 糸巻き（やり直しの所）ごとに、かかった時間・痛かった回数・落ちた回数・やられた回数を出す
import { theMap } from '../src/core/map.js';
import { newWorld, tick, FLAGS0 } from '../src/core/world.js';
import { Bot, SKILL } from '../src/core/bot.js';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const skill = arg('--skill', 'mid'); const seeds = Number(arg('--seeds', 2)); const cp = Number(arg('--cp', 0));
const map = theMap();
const until = Number(arg('--until', map.cps.length)); const max = Number(arg('--max', 900));
export function flagsAt(map, cp) { // その糸巻きから始めた時の、済んだ物
  const f = FLAGS0(); f.cp = cp;
  const x = map.cps[cp].x;
  f.tears = map.tears.filter((t) => t.x < x).map((t) => t.id);
  f.arenas = map.arenas.filter((a) => a.x2 < x).map((a) => a.id);
  f.bosses = map.arenas.filter((a) => a.x2 < x && a.boss).map((a) => a.boss);
  return f;
}
for (let s = 1; s <= seeds; s++) {
  const w = newWorld(map, { seed: s, flags: flagsAt(map, cp) });
  w.quiet = true;
  const b = new Bot(w, { skill, seed: s });
  const out = []; let last = { t: 0, ...w.stat }; let at = w.flags.cp; let lt = 0; const t0 = Date.now();
  let ar = null;
  while (w.real < max * 120) {
    tick(w, b.input(w));
    if (w.arena && !ar) ar = { id: w.arena.def.id, t: w.real, h: w.stat.hurt, d: w.stat.death, p: w.stat.pull }; else if (!w.arena && ar) { out.push(`   囲い ${ar.id}: ${((w.real - ar.t) / 120).toFixed(0)}秒 痛${w.stat.hurt - ar.h} 引${w.stat.pull - ar.p} ${w.stat.death > ar.d ? 'やられた' : '勝ち'}`); ar = null; }
    if (args.includes('--v') && w.real % 60 === 0) console.log((w.real / 120).toFixed(1), Math.round(w.p.x), Math.round(w.p.y), b.why, 'hp', w.p.hp, 'thr', w.thread.length, w.arena ? `arena ${w.arena.n}` : '');
    if (w.flags.cp !== at || w.flags.end) {
      out.push(`${at}→${w.flags.end ? '終' : w.flags.cp}: ${((w.real - lt) / 120).toFixed(0)}秒 痛${w.stat.hurt - last.hurt} 落${w.stat.fall - last.fall} 倒${w.stat.death - last.death}`);
      last = { ...w.stat }; lt = w.real; at = w.flags.cp;
      if (at >= until || w.flags.end) break;
    }
  }
  if (w.real >= max * 120) out.push(`止まった所 x=${Math.round(w.p.x)} y=${Math.round(w.p.y)} 目当て ${JSON.stringify(b.goal(w)).slice(0, 90)} arena=${w.arena?.n} 痛${w.stat.hurt - last.hurt} 落${w.stat.fall - last.fall} 倒${w.stat.death - last.death}`);
  if (!args.includes('--c')) b.count = {};
  console.log(`[${SKILL[skill].name} 種${s}] ${(w.real / 120).toFixed(0)}秒 最大${w.stat.best} 縫${w.stat.stitch} 引${w.stat.pull}（計算 ${((Date.now() - t0) / 1000).toFixed(0)}秒）\n  ${out.join('\n  ')}${args.includes('--c') ? '\n  ' + JSON.stringify(b.count) : ''}`);
}
