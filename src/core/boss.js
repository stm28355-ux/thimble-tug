import { stepFoe } from './foes.js';
export function bossStart(w, e, a) { e.ax1 = a.x1; e.ax2 = a.x2; e.floor = a.floor; }
export function stepBoss(w, e) { e.t++; }
