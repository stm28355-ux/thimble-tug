// 1つの場面で、ボットの案と点を並べる。node tools/dbg.mjs x y [cp]
import { theMap } from '../src/core/map.js';
import { newWorld, tick, IDLE, cloneWorld } from '../src/core/world.js';
import { Bot } from '../src/core/bot.js';
const [x, y] = process.argv.slice(2).map(Number);
const w = newWorld(theMap(), { at: { x, y } }); w.quiet = true;
for (let i = 0; i < 60; i++) tick(w, IDLE);
const b = new Bot(w, { skill: 'good' });
const g = b.goal(w); const f = b.field(w, g);
console.log('goal', g.t, g.x, g.y, 'at', w.p.x, w.p.y, 'field', f.at(w.p.x, w.p.y));
for (const o of b.options(w, g, f)) {
  const q = cloneWorld(w, 760); const v = b.score(w, o, g, f);
  let t = 0; for (; t < 200; t++) tick(q, { ...IDLE, ...(t < 74 ? o.f(t) : { x: 1 }) });
  console.log(o.n, o.a ?? '', 'v', v.toFixed(0), 'end', q.p.x.toFixed(0), q.p.y.toFixed(0), q.p.ground, 'hurt', q.stat.hurt, 'fall', q.stat.fall);
}
