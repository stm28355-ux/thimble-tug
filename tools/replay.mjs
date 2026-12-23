// 人の「操作の記録」から、遊びを丸ごと組み立て直して読む（同じ入力なら同じ結果になる）。
// node tools/replay.mjs <操作の記録.json> [--log]
// 出す物：区切り（糸巻き）ごとの時間・痛い目に遭った所と相手・落ちた所・やられた所・引き方の割合・一番の一引き・手が止まった所
import { readFileSync } from 'node:fs';
import { theMap } from '../src/core/map.js';
import { newWorld, tick } from '../src/core/world.js';
import { newDry } from '../src/core/dry.js';
import { K } from '../src/core/kinds.js';

export function replay(r, map = theMap()) {
  const w = r.mode === 'dry' ? newDry(null, r.seed, r.up) : newWorld(map, { seed: r.seed, flags: r.flags });
  w.log = []; const seen = []; let still = 0; let lx = 0; const legs = []; let cp = w.flags.cp; let t0 = 0;
  for (let i = 0; i < r.rec.length; i += 2) {
    const [q, bits] = [r.rec[i + 1].split(','), 0]; const f = q[3]; const inp = { x: +q[0], y: +q[1], a: +q[2], j: +f[0], d: +f[1], p: +f[2], now: +f[3] };
    for (let n = 0; n < r.rec[i] + bits; n++) {
      tick(w, inp); for (const e of w.ev) if (['hurt', 'fall', 'die', 'clear', 'wap', 'close', 'timeup'].includes(e.k)) seen.push({ t: w.real / 120, k: e.k, x: Math.round(e.x ?? w.p.x), y: Math.round(e.y ?? w.p.y), why: e.why ?? e.kind ?? e.id ?? '' }); w.ev.length = 0;
      if (Math.abs(w.p.x - lx) > 30) { if (still > 15 * 120) seen.push({ t: w.real / 120, k: `止まった${Math.round(still / 120)}秒`, x: Math.round(lx), y: Math.round(w.p.y), why: '' }); still = 0; lx = w.p.x; } else still++;
      if (w.flags.cp !== cp) { legs.push([cp, w.flags.cp, (w.real - t0) / 120]); cp = w.flags.cp; t0 = w.real; }
    }
  }
  return { w, seen, legs };
}
if (process.argv[1]?.endsWith('replay.mjs')) {
  const d = JSON.parse(readFileSync(process.argv[2], 'utf8')); const map = theMap(); const all = {}; const st = {};
  for (const [i, r] of (d.runs ?? []).entries()) {
    if (!r.rec.length) continue; const { w, seen, legs } = replay(r, map); const same = !r.end || (r.end.real === w.real && Math.abs(r.end.x - w.p.x) < 0.01 && r.end.score === w.score);
    console.log(`\n■ ${i + 1}本目 ${r.mode === 'dry' ? '虫干し' : '本編'} 版${r.v} ${(w.real / 7200).toFixed(1)}分 ${same ? '○ 本人の画面と同じ終わり' : '× 本人の画面とずれた（版が違う？）'}  縫う${w.stat.stitch} 引く${w.stat.pull} 倒す${w.stat.kill} 痛い${w.stat.hurt} 落ちる${w.stat.fall} やられる${w.stat.death} 一番の一引き${w.stat.best} 点${w.score}`);
    if (legs.length) console.log(`  糸巻きの間：${legs.map(([a, b, s]) => `${a}→${b} ${s.toFixed(0)}秒`).join('、')}`);
    const c = {}; for (const e of seen) if (['hurt', 'fall', 'die'].includes(e.k)) { const k = `${{ hurt: '痛い', fall: '落ちる', die: 'やられる' }[e.k]} x${Math.round(e.x / 200) * 200} ${K[e.why]?.name ?? e.why}`; c[k] = (c[k] || 0) + 1; }
    for (const [k, n] of Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`  ${n}回 ${k}`);
    for (const e of seen.filter((q) => q.k.startsWith('止'))) console.log(`  ${e.k} x${e.x}`);
    for (const l of w.log) if (l[0] === '引く') { const k = `${{ close: '破れ目', swing: '自分が飛ぶ', me: '手元へ', kick: '蹴り' }[l[1]] ?? `${K[l[2]].name}へ`}${l[3] ? `＋${l[3].split('+').map((q) => K[q].name)}` : ''}`; all[k] = (all[k] || 0) + 1; } else st[K[l[1]].name] = (st[K[l[1]].name] || 0) + 1;
    if (process.argv.includes('--log')) for (const e of seen) console.log(`   ${e.t.toFixed(1)}秒 ${e.k} ${e.x},${e.y} ${e.why}`);
  }
  const t = Object.values(all).reduce((a, b) => a + b, 0); const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  console.log(`\n引き方（${t}回）：${top(all).map(([k, n]) => `${k} ${Math.round((n / t) * 100)}%`).join('、')}\n縫った相手：${top(st).map(([k, n]) => `${k}${n}`).join(' ')}`);
}
