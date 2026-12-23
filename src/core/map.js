import { Kit } from './mapkit.js';
import { a1 } from './maps/a1.js';
import { a2 } from './maps/a2.js';
import { a3 } from './maps/a3.js';
import { a4 } from './maps/a4.js';
import { a5 } from './maps/a5.js';

let made = null;
export function theMap() {
  if (made) return made;
  const k = new Kit();
  let x = 400;
  for (const f of [a1, a2, a3, a4, a5]) { f(k, x); x = k.areas.at(-1).x2; }
  k.box(x - k.x0, -4200, 300, 3800); // 世界の右の端
  return made = k.done();
}
