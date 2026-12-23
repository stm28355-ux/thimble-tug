import { Kit } from './mapkit.js';
import { a1 } from './maps/a1.js';

let made = null;
export function theMap() {
  if (made) return made;
  const k = new Kit();
  a1(k, 400);
  return made = k.done();
}
