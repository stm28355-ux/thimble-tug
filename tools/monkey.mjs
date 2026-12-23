// でたらめに押す人：糸巻きごとに、でたらめな押し方をしばらくした後、ふつうのボットがそこから次の糸巻きまで行けるかを見る（詰む所を探す）。
// node tools/monkey.mjs [--seeds 2] [--sec 40]
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { cpus } from 'node:os';
import { theMap } from '../src/core/map.js';
import { newWorld, tick } from '../src/core/world.js';
import { voidAt } from '../src/core/world.js';
import { Bot } from '../src/core/bot.js';
import { flagsAt } from './legs.mjs';
const map = theMap();
function one({ cp, seed, sec }) {
  const w = newWorld(map, { seed, flags: flagsAt(map, cp) }); w.quiet = true; let s = seed * 48271 + cp * 97 + 7; const r = () => (s = (s * 48271) % 2147483647) / 2147483647; const bad = []; let q = { x: 0, y: 0, a: 0, j: 0, d: 0, p: 0 };
  for (let i = 0; i < sec * 120; i++) {
    if (i % 14 === 0) q = { x: [1, 1, 1, 0, -1, -1][Math.floor(r() * 6)], y: [0, 0, 1, -1][Math.floor(r() * 4)], a: Math.floor(r() * 256), j: r() < 0.4 ? 1 : 0, d: r() < 0.3 ? 1 : 0, p: r() < 0.12 ? 1 : 0 };
    tick(w, q); const p = w.p; if (![p.x, p.y, p.vx, p.vy].every(Number.isFinite)) { bad.push('数がこわれた'); break; } if (p.y > voidAt(map, p.x) + 300 || p.x < map.areas[0].x1 - 900 || p.y < -6000) { bad.push(`世界の外 ${Math.round(p.x)},${Math.round(p.y)}`); break; }
  }
  const from = [Math.round(w.p.x), Math.round(w.p.y)]; const c0 = w.flags.cp; const t0 = w.real; const b = new Bot(w, { skill: 'good', seed }); if (!w.flags.end) while (w.real - t0 < 150 * 120 && w.flags.cp === c0 && !w.flags.end) tick(w, b.input(w));
  return { cp, seed, c0, from, ok: w.flags.cp > c0 || w.flags.end, sec: Math.round((w.real - t0) / 120), at: [Math.round(w.p.x), Math.round(w.p.y)], bad, death: w.stat.death, tears: w.flags.tears.length, arena: w.arena?.def.id };
}
if (!isMainThread) parentPort.on('message', (j) => parentPort.postMessage(one(j))); else {
  const args = process.argv.slice(2); const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) : d; }; const jobs = []; for (let cp = 0; cp < map.cps.length; cp++) for (let s = 1; s <= arg('--seeds', 2); s++) jobs.push({ cp, seed: s, sec: arg('--sec', 40) });
  const out = []; const total = jobs.length; await Promise.all([...Array(Math.max(2, Math.min(8, cpus().length - 2)))].map(() => new Promise((res) => { const k = new Worker(fileURLToPath(import.meta.url)); const next = () => { const j = jobs.shift(); if (!j) { k.terminate(); res(); } else k.postMessage(j); }; k.on('message', (r) => { out.push(r); next(); }); k.on('error', (e) => { console.log('× エラー', e.message); res(); }); next(); })));
  const ng = out.filter((r) => !r.ok || r.bad.length); console.log(`${total}回のうち、続けて次へ行けた ${total - ng.length}`); for (const r of ng) console.log('×', JSON.stringify(r)); process.exitCode = ng.length ? 1 : 0;
}
