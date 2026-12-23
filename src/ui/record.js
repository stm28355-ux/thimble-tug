// 遊んだ記録：押し方を短く残す。同じ入力なら同じ結果になるので、tools/replay.mjs で遊びを丸ごと組み立て直せる。
import { TEST } from './test.js';
const KEY = 'thimble-tug-runs'; const MAX = 900000;
let runs = []; let cur = null; let prev = ''; let size = 0;
try { runs = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { runs = []; }
export function startRun(w, version, mode = 'story') { cur = { v: version, mode, seed: w.seed, flags: structuredClone(w.flags), up: { ...w.up }, hp: w.p.hp, at: Date.now(), rec: [] }; prev = ''; runs.push(cur); while (runs.length > 12) runs.shift(); size = 0; }
export function recTick(i) { // i は tick に渡した押し方そのもの
  if (!cur || size > MAX) return;
  const k = `${i.x},${i.y},${i.a},${i.j}${i.d}${i.p}${i.now ? 1 : 0}`;
  if (k === prev) cur.rec[cur.rec.length - 2]++; else { cur.rec.push(1, k); prev = k; size += k.length + 5; }
}
export function keepRuns(w) { if (cur && w) cur.end = { real: w.real, x: w.p.x, y: w.p.y, cp: w.flags.cp, score: w.score }; if (TEST && !globalThis.__keep) return; for (let n = 0; n < 6; n++) { try { localStorage.setItem(KEY, JSON.stringify(runs)); return; } catch { if (runs.length > 1) runs.shift(); else return; } } }
export const allRuns = () => runs;
