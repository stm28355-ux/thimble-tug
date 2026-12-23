// 遊びの形と画面の顔を決めないまま先へ進むのを止める（手順4）。0.1.x の間は見ない。
// 前は土台の配置がそのまま残り、3本続けて同じ見た目・同じ形になった（2026-12-22）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSION } from '../src/version.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
export const early = (v) => /^0\.[01]\./.test(v);

// 見つかった抜けを返す（空ならよい）
export function missing(plan, html) {
  const out = [];
  const part = (name) => plan.split(/^## /m).find((x) => x.startsWith(name)) ?? '';
  const form = part('遊びの形');
  for (const k of ['形', 'なぜこの形か', '直前の2本の形']) if (!new RegExp(`^- ${k}：[ \\t]*\\S`, 'm').test(form)) out.push(`遊びの形：「${k}」が空`);
  const rows = part('画面の顔').split('\n').filter((l) => /^\|/.test(l)).slice(2).map((l) => l.split('|').slice(1, -1).map((x) => x.trim()));
  if (rows.length < 8) out.push('画面の顔：項目が足りない');
  for (const [k, v, d] of rows) if (!v || !d) out.push(`画面の顔：「${k}」が空`);
  if (/data-face="(none)?"/.test(html)) out.push('index.html の data-face が none のまま（仮の画面）');
  return out;
}

test('遊びの形と画面の顔が決まっている（0.2.0 から）', { skip: early(VERSION) && '0.1.x' }, () => {
  assert.deepEqual(missing(read('docs/plan.md'), read('index.html')), []);
});

test('抜けの見つけ方：空なら見つけ、埋まっていれば通す', () => {
  const keys = Array.from({ length: 8 }, (_, i) => `項目${i}`);
  const make = (v) => `## 遊びの形\n\n- 形：${v}\n- なぜこの形か：${v}\n- 直前の2本の形：${v}\n\n## 画面の顔\n\n| 項目 | このゲーム | 違う所 |\n|---|---|---|\n${keys.map((k) => `| ${k} | ${v} | ${v} |`).join('\n')}\n\n## 次\n`;
  assert.equal(missing(make(''), '<body data-face="none">').length, 3 + 8 + 1);
  assert.deepEqual(missing(make('あ'), '<body data-face="からくり箱">'), []);
  assert.equal(early('0.1.9'), true);
  assert.equal(early('0.2.0'), false);
  assert.equal(early('1.0.0'), false);
});
