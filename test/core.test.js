// 心臓部：同じ入力なら同じ結果・縫う引くの決まり・破れ目・囲い・大きな敵・やり直し
import test from 'node:test';
import assert from 'node:assert/strict';
import { theMap } from '../src/core/map.js';
import { newWorld, tick, cloneWorld, makeEnt, FLAGS0, IDLE } from '../src/core/world.js';
import { newDry, DRY } from '../src/core/dry.js';
import { planPull, startPull, stitch, maxStitch } from '../src/core/thread.js';
import { Bot } from '../src/core/bot.js';
import { K } from '../src/core/kinds.js';
import { leg } from '../tools/legs.mjs';

const map = theMap();
const run = (w, n, f = () => IDLE) => { for (let i = 0; i < n; i++) tick(w, { ...IDLE, ...f(i) }); return w; };
const sum = (w) => JSON.stringify([w.p.x, w.p.y, w.p.hp, w.flags, w.stat, w.thread, w.ents.map((e) => [e.id, e.x, e.y, e.hp])]);
const lab = (list, o = {}) => { // 平らな所に、決めた物だけを置く
  const w = newWorld(map, { seed: 1, at: { x: 700, y: -20 }, ...o }); run(w, 60); w.ents = list.map(([k, dx, dy, q]) => Object.assign(makeEnt(w, { k, x: w.p.x + dx, y: w.p.y + dy }), { stun: 9999, range: 0 }, q)); w.god = true; return w;
};

test('同じ入力なら、同じ結果になる（遊んだ記録を組み立て直せる）', () => {
  const a = newWorld(map, { seed: 5 }); const b = new Bot(a, { skill: 'mid', seed: 5 }); const rec = [];
  for (let i = 0; i < 1800; i++) { const q = { ...IDLE, ...b.input(a) }; rec.push(q); tick(a, q); }
  const c = newWorld(map, { seed: 5 }); for (const q of rec) tick(c, q);
  assert.equal(sum(c), sum(a)); assert.ok(a.p.x > 1500, `30秒で進んだ x=${a.p.x}`);
});

test('頭の中で先を試しても、本物の世界は変わらない。先の見込みは本物と同じ', () => {
  const a = newWorld(map, { seed: 2, at: map.cps[4] }); run(a, 100); const was = sum(a); const c = cloneWorld(a, 1e9); const f = (i) => ({ x: 1, j: i % 70 < 20 ? 1 : 0, d: i % 90 === 40 ? 1 : 0, a: 240 });
  run(c, 240, f); assert.equal(sum(a), was); run(a, 240, f); assert.equal(a.p.x, c.p.x); assert.equal(a.p.y, c.p.y);
});

test('引く前の見込みと、引いた本当の威力が同じ（いろいろな組）', () => {
  const sets = [['dust', 'dust', 'weight'], ['moth', 'moth', 'moth'], ['dust', 'beetle'], ['moth', 'dust', 'popo', 'weight'], ['dust', 'hedge', 'moth', 'weight'], ['dust', 'moth', 'button'], ['dust', 'popo', 'hedge', 'beetle'], ['moth', 'moth', 'bell', 'weight'], ['dust', 'moth', 'pulley']];
  for (const s of sets) {
    const w = lab(s.map((k, i) => [k, [-260, 260, -60, 120][i], [-190, -230, -330, -420][i]])); for (const e of w.ents) stitch(w, e); const q = planPull(w); startPull(w); run(w, 40);
    const e = w.ev.find((x) => x.k === 'impact'); assert.ok(e, `${s} で当たらない`); assert.equal(e.P, q.P, `${s}`); assert.equal(e.P, s.length * s.reduce((a, k) => a + K[k].w, 0) * s.reduce((a, k) => a * (K[k].mult ?? 1), 1) + 2);
  }
});

test('飛んでいく途中で触れた敵を巻き込み、威力が上がる', () => {
  const w = lab([['dust', -300, -200], ['weight', 300, -200], ['moth', 0, -200]]); stitch(w, w.ents[0]); stitch(w, w.ents[1]); const p = planPull(w).P; startPull(w); run(w, 40); const e = w.ev.find((x) => x.k === 'impact'); assert.ok(e.P > p); assert.equal(e.n, 3);
});

test('動かない物だけなら自分が飛ぶ。軽い1匹なら手元へ、重い1匹なら蹴りに行く', () => {
  for (const [k, mode] of [['button', 'swing'], ['dust', 'me'], ['beetle', 'kick']]) { const w = lab([[k, 220, -200]]); stitch(w, w.ents[0]); assert.equal(planPull(w).mode, mode, k); const y = w.p.y; startPull(w); run(w, 60); if (mode !== 'me') assert.ok(Math.min(w.p.y, w.p.py) < y - 20, `${k} で動かない`); }
});

test('針目の上限を越えて縫えず、縫いすぎても壊れない', () => {
  const w = lab(Array.from({ length: 14 }, (_, i) => ['dust', i * 30 - 200, -200])); let n = 0; for (const e of w.ents) if (stitch(w, e)) n++; assert.equal(n, maxStitch(w)); assert.ok(startPull(w)); run(w, 200); assert.equal(w.thread.length, 0);
});

test('破れ目：穴をぜんぶ縫って引くと閉じ、足りないと閉じない', () => {
  for (const t of map.tears.filter((q) => !q.pre)) {
    for (const full of [true, false]) {
      const w = newWorld(map, { seed: 1, at: { x: t.x, y: t.y - 300 } }); w.god = true; w.up.thread = 12; const es = t.eyelets.map((id) => w.ents.find((e) => e.id === id)); assert.ok(es.every(Boolean), t.id);
      for (const e of full ? es : es.slice(1)) stitch(w, e); startPull(w); assert.equal(w.flags.tears.includes(t.id), full, `${t.id} ${full}`); if (full) { run(w, 260); for (const i of t.movers) assert.equal(w.movers[i].k, 1); }
    }
    assert.ok(t.eyelets.length <= 7 + [...map.arenas].filter((a) => a.boss && a.x2 < t.x).length, `${t.id} の穴が、その時の針目より多い`);
  }
});

test('囲いは全部倒すと開き、やられたら糸巻きからで、囲いも元に戻る', () => {
  const a = map.arenas.find((q) => !q.boss); const w = newWorld(map, { seed: 1, at: { x: a.x1 + 300, y: a.floor - 20 } }); w.god = true; run(w, 200); assert.ok(w.arena); assert.equal(w.movers[a.gates[0]].go, 1);
  for (let i = 0; i < 3000 && w.arena; i++) { for (const e of w.ents) if (e.wave) e.dead = true; tick(w, IDLE); } assert.ok(w.flags.arenas.includes(a.id)); assert.equal(w.movers[a.gates[0]].go, 0);
  const v = newWorld(map, { seed: 1, at: { x: a.x1 + 300, y: a.floor - 20 } }); run(v, 200); assert.ok(v.arena); v.p.hp = 0; v.p.dead = 20; run(v, 60); assert.equal(v.arena, null); assert.equal(v.movers[a.gates[0]].go, 0); assert.equal(v.p.hp, v.p.maxHp); assert.ok(Math.abs(v.p.x - map.cps[0].x) < 5);
});

test('落ちたら、少し前の足場へ戻る。どの場所の穴でも世界の外へ行かない', () => {
  for (const v of map.voids) { const c = map.cps.find((q) => q.x > v.x1); const w = newWorld(map, { seed: 1, at: c }); run(w, 60); const hp = w.p.hp; w.p.inv = 0; w.p.y = v.y + 5; w.p.ground = false; run(w, 150); assert.ok(w.p.y < v.y && Math.abs(w.p.x - c.x) < 700, `${v.x1}: ${w.p.x},${w.p.y}`); assert.ok(w.p.hp <= hp); }
});

test('どの大きな敵も、苦手な人のつもりのボットが、やられても続ければ倒せる', () => {
  for (const id of ['b1', 'b2']) { const a = map.arenas.find((q) => q.id === id); let cp = 0; map.cps.forEach((c, i) => { if (c.x < a.x1) cp = i; }); const r = leg(map, { cp, skill: 'mid', seed: 1, max: 200 }); assert.ok(r.by.some((b) => b.id === id && b.win), id); assert.ok(r.sec > 12, `${id} が早すぎる ${r.sec}`); }
});

test('虫干し：時間で終わり、点は減らない。種と入力が同じなら点も同じ', () => {
  const go = () => { const w = newDry({ ...FLAGS0(), waps: ['w1'], kinds: { w1: 'cotton' } }, 9); assert.equal(w.p.maxHp, 6); w.arcade.left = 40 * 120; const b = new Bot(w, { skill: 'mid', seed: 1 }); let was = 0; while (w.arcade.left > 0) { tick(w, b.input(w)); assert.ok(w.score >= was); was = w.score; } assert.equal(w.ev.filter((e) => e.k === 'timeup').length, 1); run(w, 200); assert.equal(w.ev.filter((e) => e.k === 'timeup').length, 1); return w.score; };
  assert.equal(go(), go()); assert.equal(DRY.sec, 180);
});
