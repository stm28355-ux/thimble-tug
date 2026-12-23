// 使われ方と単調さ。legs.mjs --json の記録から、場所ごとに「引き方」と「縫った相手」を数える。
// node tools/mono.mjs <legs.json> [単調さ.mjs に渡す json の出力]
import { readFileSync, writeFileSync } from 'node:fs';
import { theMap } from '../src/core/map.js';
import { K } from '../src/core/kinds.js';
const map = theMap(); const rows = JSON.parse(readFileSync(process.argv[2], 'utf8')).filter((r) => r.skill !== 'low');
const label = (l) => { const [, mode, heavy, mult] = l; const plus = mult ? `＋${mult.split('+').map((k) => K[k].name).join('・')}` : ''; return mode === 'close' ? '破れ目を閉じる' : mode === 'swing' ? '自分が飛ぶ' : mode === 'me' ? '1匹を手元へ' : mode === 'kick' ? `蹴りに行く` : `${K[heavy].fixed ? K[heavy].name : K[heavy].boss ? K[heavy].name : K[heavy].foe && K[heavy].w < 6 ? '軽い敵' : K[heavy].name}へ集める${plus}`; };
const segs = map.areas.map((a) => { const act = {}; const st = {}; let P = 0; let n = 0; for (const r of rows) { const x = map.cps[r.cp].x; if (x < a.x1 || x >= a.x2) continue; for (const l of r.log) if (l[0] === '引く') { const k = label(l); act[k] = (act[k] || 0) + 1; P = Math.max(P, l[5]); n++; } else st[K[l[1]].name] = (st[K[l[1]].name] || 0) + 1; } return { name: a.name, actions: act, st, P, n }; });
for (const s of segs) { const t = Object.values(s.actions).reduce((a, b) => a + b, 0); console.log(`${s.name}（引いた ${t}・最大 ${s.P}）\n   ${Object.entries(s.actions).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / t) * 100)}%`).join('、')}\n   縫った：${Object.entries(s.st).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}${v}`).join(' ')}`); }
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify({ game: 'Thimble Tug', unit: '場所', segments: segs.map((s) => ({ name: s.name, actions: s.actions })) }));
