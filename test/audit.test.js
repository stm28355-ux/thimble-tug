// 見せる物の総点検：名前・説明・案内の絵・仕掛けのつながりに、抜けがないか
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { theMap } from '../src/core/map.js';
import { K, WAPPEN } from '../src/core/kinds.js';

const map = theMap(); const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const book = read('src/ui/book.js'); const signs = read('src/ui/signs.js'); const cast = read('src/ui/cast.js') + read('src/ui/bosses.js'); const view = read('src/ui/view.js');

test('敵・物・大きな敵に、名前と見本帳の説明と絵がある', () => {
  for (const [k, v] of Object.entries(K)) { if (v.part || v.shot) continue; assert.ok(v.name, k); assert.ok(new RegExp(`\\b${k}: '[^']{4,}`).test(book), `見本帳に ${k} がない`); assert.ok(new RegExp(`\\b${k}\\b`).test(cast), `絵に ${k} がない`); }
  for (const k in WAPPEN) assert.ok(WAPPEN[k].name && WAPPEN[k].text, k);
});
test('案内は、文と絵の両方がある', () => {
  for (const s of map.signs) { assert.ok(new RegExp(`\\b${s.id}: ['(]`).test(signs), `案内 ${s.id}`); assert.ok(new RegExp(`(\\b${s.id}: \\(g|PIC\\.${s.id} = )`).test(signs), `案内の絵 ${s.id}`); }
});
test('出てくる物は、全部どこかの場所にいる。初めて会う前に説明の看板がある', () => {
  const used = new Set([...map.spawns.map((s) => s.k), ...map.arenas.flatMap((a) => a.waves.flat().map((s) => s.k))]);
  for (const [k, v] of Object.entries(K)) if (!v.part && !v.shot) assert.ok(used.has(k), `${k} がどこにもいない`);
  for (const k of ['weight', 'bell', 'popo', 'hedge', 'snip', 'pulley']) { const at = Math.min(...map.spawns.filter((s) => s.k === k).map((s) => s.x), ...map.arenas.flatMap((a) => a.waves.flat().filter((s) => s.k === k).map(() => a.x1))); const s = map.signs.find((q) => q.id === k); assert.ok(s && s.x < at + 500, `${k}: 看板 ${s?.x}・物 ${at}`); }
});
test('ワッペンは5つの場所に散らばり、id が重ならない。画面に印がある', () => {
  assert.equal(new Set(map.waps.map((q) => q.id)).size, map.waps.length); for (const a of map.areas) assert.ok(map.waps.some((q) => q.x >= a.x1 && q.x < a.x2), a.name); for (const q of map.waps) assert.ok(WAPPEN[q.k] && view.includes(q.k), q.k);
});
test('糸巻きは右へ順に並び、敵や穴の上に置いていない', () => {
  map.cps.forEach((c, i) => { if (i) assert.ok(c.x > map.cps[i - 1].x); for (const s of map.spawns) if (K[s.k].foe) assert.ok(Math.hypot(s.x - c.x, s.y - c.y) > 200, `糸巻き${i} のそばに ${s.k}`); });
});
test('画面に、開発の言葉や、かっこの説明を出さない', () => {
  assert.ok(!/[ぁ-ん一-龠]（[^）]*）/.test(book.replace(/\/\/.*/g, '')), '見本帳に、かっこの説明');
  for (const [f, t] of [['book', book], ['signs', signs], ['main', read('src/ui/main.js').split('// ---- 確かめの場面')[0]]]) for (const m of t.matchAll(/'([^'\n]*[ぁ-ん][^'\n]*)'/g)) assert.doesNotMatch(m[1], /ボット|テスト|開発|（.*）/, `${f}: ${m[1]}`);
});
