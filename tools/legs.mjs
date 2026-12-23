// 糸巻きから糸巻きまでを区切りにして、3つの腕前のボットを並べて走らせ、表にする。
// node tools/legs.mjs [--seeds 3] [--from 0] [--to 19] [--skills good,mid,low] [--max 150] [--json 出力]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { theMap } from '../src/core/map.js';
import { newWorld, tick, FLAGS0 } from '../src/core/world.js';
import { Bot } from '../src/core/bot.js';

export function flagsAt(map, cp) {
  const f = FLAGS0(); f.cp = cp; const x = map.cps[cp].x;
  f.tears = map.tears.filter((t) => t.x < x).map((t) => t.id); f.arenas = map.arenas.filter((a) => a.x2 < x).map((a) => a.id); f.bosses = map.arenas.filter((a) => a.x2 < x && a.boss).map((a) => a.boss);
  return f;
}
export function leg(map, { cp, skill, seed, max, up, opt }) {
  const w = newWorld(map, { seed, flags: flagsAt(map, cp), up }); w.quiet = true;
  const b = new Bot(w, { skill, seed }); if (opt) Object.assign(b, opt); const by = []; let ar = null;
  w.log = [];
  while (w.real < max * 120 && w.flags.cp === cp && !w.flags.end) {
    tick(w, b.input(w));
    if (w.arena && !ar) ar = { id: w.arena.def.id, t: w.real, h: w.stat.hurt, d: w.stat.death }; else if (!w.arena && ar) { by.push({ id: ar.id, sec: (w.real - ar.t) / 120, hurt: w.stat.hurt - ar.h, win: w.stat.death === ar.d }); ar = null; }
  }
  return { cp, skill, seed, done: w.flags.cp !== cp || w.flags.end, sec: w.real / 120, hurt: w.stat.hurt, fall: w.stat.fall, death: w.stat.death, x: Math.round(w.p.x), y: Math.round(w.p.y), best: w.stat.best, bestN: w.stat.bestN, stitch: w.stat.stitch, pull: w.stat.pull, by, log: w.log, count: b.count };
}
if (!isMainThread && workerData?.legs) { const map = theMap(); parentPort.on('message', (j) => parentPort.postMessage(leg(map, j))); } else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const map = theMap(); const jobs = []; const skills = arg('--skills', 'good,mid,low').split(','); const to = Number(arg('--to', map.cps.length - 1));
  for (let cp = Number(arg('--from', 0)); cp <= to; cp++) if (!args.includes('--fights') || map.arenas.some((r) => r.x1 > map.cps[cp].x && r.x1 < (map.cps[cp + 1]?.x ?? 1e9))) for (const skill of skills) for (let seed = 1; seed <= Number(arg('--seeds', 3)); seed++) jobs.push({ cp, skill, seed, max: Number(arg('--max', 150)), opt: arg('--style') ? { style: arg('--style') } : null });
  const out = []; const t0 = Date.now(); const n = Math.max(2, Math.min(8, cpus().length - 2)); const q = jobs.sort((a, b) => (map.arenas.some((r) => r.boss && r.x1 > map.cps[b.cp].x && r.x1 < (map.cps[b.cp + 1]?.x ?? 1e9)) ? 1 : 0) - (map.arenas.some((r) => r.boss && r.x1 > map.cps[a.cp].x && r.x1 < (map.cps[a.cp + 1]?.x ?? 1e9)) ? 1 : 0));
  await Promise.all([...Array(n)].map(() => new Promise((res) => { const wk = new Worker(fileURLToPath(import.meta.url), { workerData: { legs: 1 } }); const next = () => { const j = q.shift(); if (!j) { wk.terminate(); res(); return; } wk.postMessage(j); }; wk.on('message', (r) => { out.push(r); next(); }); wk.on('error', (e) => { console.log('エラー', e.message); res(); }); next(); })));
  const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length); const f1 = (x) => x.toFixed(1);
  for (let cp = Number(arg('--from', 0)); cp <= to; cp++) {
    const a = map.areas.find((r) => map.cps[cp].x < r.x2);
    console.log(`${String(cp).padStart(2)} ${a.id} ${skills.map((s) => { const r = out.filter((o) => o.cp === cp && o.skill === s); const bad = r.filter((o) => !o.done); return `${s} ${avg(r.map((o) => o.sec)).toFixed(0).padStart(3)}秒 痛${f1(avg(r.map((o) => o.hurt)))} 落${f1(avg(r.map((o) => o.fall)))} 倒${f1(avg(r.map((o) => o.death)))}${bad.length ? ` ✕${bad.length}(${bad.map((o) => `${o.x},${o.y}`).join(' ')})` : ''}`; }).join(' | ')}`);
  }
  for (const s of skills) { const r = out.filter((o) => o.skill === s); const k = Number(arg('--seeds', 3)); console.log(`${s} 合計 ${(r.reduce((x, o) => x + o.sec, 0) / k / 60).toFixed(1)}分 痛${f1(r.reduce((x, o) => x + o.hurt, 0) / k)} 落${f1(r.reduce((x, o) => x + o.fall, 0) / k)} 倒${f1(r.reduce((x, o) => x + o.death, 0) / k)}`); }
  for (const id of map.arenas.map((x) => x.id)) console.log(`  ${id} ${skills.map((s) => { const r = out.filter((o) => o.skill === s).flatMap((o) => o.by.filter((b) => b.id === id)); return `${s} ${avg(r.map((b) => b.sec)).toFixed(0)}秒 痛${f1(avg(r.map((b) => b.hurt)))} 勝${r.filter((b) => b.win).length}/${r.length}`; }).join(' | ')}`);
  if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(out)); console.log(`（計算 ${((Date.now() - t0) / 1000).toFixed(0)}秒・${n}並び）`);
}
