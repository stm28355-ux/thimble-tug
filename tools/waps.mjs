// 脇道のワッペンに、人のつもりのボットが取りに行けるか。node tools/waps.mjs [id,id] [種の数]
import { theMap } from '../src/core/map.js';
import { newWorld, tick } from '../src/core/world.js';
import { Bot } from '../src/core/bot.js';
import { flagsAt } from './legs.mjs';
const map = theMap(); const only = process.argv[2]?.split(','); const seeds = Number(process.argv[3] ?? 3);
for (const q of map.waps) { if (only && !only.includes(q.id)) continue; const out = [];
  let cp = 0; map.cps.forEach((c, i) => { if (c.x < q.x - 100) cp = i; });
  for (let s = 1; s <= seeds; s++) { const f = flagsAt(map, cp); f.arenas = map.arenas.filter((a) => a.x1 < q.x + 200).map((a) => a.id); f.tears = map.tears.filter((t) => t.x < q.x + 200).map((t) => t.id); const w = newWorld(map, { seed: s, flags: f }); w.quiet = true; const b = new Bot(w, { skill: 'mid', seed: s }); b.goals = [{ x: q.x, y: q.y, t: 'wap' }]; while (w.real < 60 * 120 && !w.flags.waps.includes(q.id)) tick(w, b.input(w)); out.push(`${w.flags.waps.includes(q.id) ? '○' : '✕'}${(w.real / 120).toFixed(0)}秒 痛${w.stat.hurt} 落${w.stat.fall}${w.flags.waps.includes(q.id) ? '' : `(${Math.round(w.p.x - q.x)},${Math.round(w.p.y - q.y)})`}`); }
  console.log(q.id, q.k, `糸巻き${cp}から`, out.join(' ')); }
