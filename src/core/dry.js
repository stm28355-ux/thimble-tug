// 虫干し：3分で点を競う。物干し台に、虫が次々に来る。点は「一引きの威力 × 一引きで倒した数」
import { Kit } from './mapkit.js';
import { newWorld, makeEnt, FLAGS0 } from './world.js';
import { ev } from './thread.js';
import { rand } from './rng.js';
import { K } from './kinds.js';

export const DRY = { sec: 180, rush: 40 };
let made = null;
export function dryMap() {
  if (made) return made;
  const k = new Kit();
  k.area('a3', '虫干し', 'knit', 400, 2360, 0, 700);
  k.box(-300, -1500, 340, 2300).box(2320, -1500, 340, 2300);
  k.cp(1180, -10);
  k.ground([[0, -120], [260, -120], [560, -30], [900, 0], [1450, 0], [1800, -40], [2080, -130], [2360, -130]]);
  k.one(470, -230, 190).one(1690, -230, 190).one(1070, -290, 220);
  k.put('weight', 760, -300).put('weight', 1600, -300).put('bell', 330, -370).put('bell', 2030, -370).put('popo', 1180, -470).put('button', 1180, -170);
  k.x1 = 400;
  return made = k.done();
}

export function newDry(flags, seed, upIs = null) { // いま持っているワッペンと針目のまま挑む
  const map = dryMap(); const up = {};
  for (const id of flags?.waps ?? []) { const q = flags.kinds?.[id]; if (q) up[q] = (up[q] || 0) + 1; }
  up.thread = (flags?.bosses ?? []).length;
  const w = newWorld(map, { seed, flags: FLAGS0(), up: upIs ?? up });
  w.arcade = { left: DRY.sec * 120, at: map.cps[0], wait: 60, rush: 0 };
  return w;
}

const SET = [ // 時間が進むほど、手ごわい虫が混ざる
  ['dust', 'dust', 'moth', 'moth', 'pin'],
  ['dust', 'moth', 'moth', 'pin', 'beetle', 'dust'],
  ['dust', 'moth', 'pin', 'beetle', 'snip', 'hedge'],
  ['dust', 'moth', 'tape', 'hedge', 'snip', 'ripper', 'dust'],
  ['dust', 'moth', 'beetle', 'hedge', 'snip', 'ripper', 'tape', 'moth'],
];

export function stepDry(w) { // 本当の時間の1刻みごと
  const a = w.arcade; if (a.left <= 0) return;
  a.left--;
  const sec = DRY.sec - a.left / 120; const ph = Math.min(4, Math.floor(sec / 36));
  if (a.left === 0) { ev(w, 'timeup', {}); return; }
  if (w.p.dead) return;
  if (--a.wait > 0) return;
  let n = 0; for (const e of w.ents) if (e.foe && !e.dead) n++;
  const rush = Math.floor(sec / DRY.rush);
  if (rush > a.rush) { // 虫の大群
    a.rush = rush; a.wait = 200; const side = rand(w) < 0.5 ? 0 : 1; ev(w, 'rush', {});
    for (let i = 0; i < 8; i++) add(w, i % 2 ? 'moth' : 'dust', side ? 2200 - i * 95 : 560 + i * 95, ph);
    return;
  }
  a.wait = 46;
  if (n >= 6 + ph) return;
  const s = SET[ph]; let x = 0; for (let i = 0; i < 6; i++) { x = 480 + rand(w) * 2200; if (Math.abs(x - w.p.x) > 240) break; }
  add(w, s[Math.floor(rand(w) * s.length)], x, ph);
}
function add(w, k, x, lv) {
  const e = makeEnt(w, { k, x, y: K[k].walk ? -420 : -230 - rand(w) * 150, lv }); e.born = 40; e.stun = 40; e.range = 700; w.ents.push(e); ev(w, 'born', { x: e.x, y: e.y, r: e.r });
}
