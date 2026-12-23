// 手触りを数で測る。平らな地面の小さな試し場で、決めた押し方をして、動きの大きさと時間を出す。
// 人が触らずに作るので、「気持ちよい動きの目安」と比べて、外れたらテストで止める。
import { Kit } from './mapkit.js';
import { newWorld, tick, IDLE } from './world.js';
import { F } from './feel.js';

export function lab() {
  const k = new Kit();
  k.area('a1', '試し場', 'gingham', 0, 6000, 0, 900);
  k.box(-200, -1200, 200, 2000);
  k.cp(600, 0);
  k.ground([[0, 0, 1], [3000, 0, 1]]);
  k.put('button', 1500, -180); // e1
  k.foe('dust', 2300, 0); k.foe('dust', 2500, 0); k.put('weight', 2400, -200);
  return k.done();
}
const go = (x = 600) => { const w = newWorld(lab(), { at: { x, y: 0 } }); w.quiet = true; for (let i = 0; i < 60; i++) tick(w, IDLE); return w; };
const ms = (n) => Math.round((n / 120) * 1000);

export function measure() {
  const o = {};
  { // 走る
    const w = go(); let n = 0; while (w.p.vx < F.run * 0.9) { tick(w, { ...IDLE, x: 1 }); n++; } o.runUp = ms(n);
    for (let i = 0; i < 60; i++) tick(w, { ...IDLE, x: 1 }); o.run = Math.round(w.p.vx);
    const x = w.p.x; n = 0; while (Math.abs(w.p.vx) > 5) { tick(w, IDLE); n++; } o.stop = ms(n); o.slide = Math.round(w.p.x - x);
    for (let i = 0; i < 60; i++) tick(w, { ...IDLE, x: 1 }); n = 0; while (w.p.vx > -F.run * 0.9) { tick(w, { ...IDLE, x: -1 }); n++; } o.turn = ms(n);
  }
  const jump = (hold) => { const w = go(); const y = w.p.y; let top = y; let n = 0; let up = 0; do { tick(w, { ...IDLE, j: n < hold ? 1 : 0 }); n++; if (w.p.y < top) { top = w.p.y; up = n; } } while (!w.p.ground || n < 4); return { h: Math.round(y - top), up: ms(up), down: ms(n - up), all: ms(n) }; };
  { const a = jump(60); const b = jump(6); o.jumpH = a.h; o.jumpUp = a.up; o.jumpDown = a.down; o.hopH = b.h; o.airTime = a.all; }
  { const w = go(); let n = 0; const y = w.p.y; while (w.p.y > y - 1) { tick(w, { ...IDLE, j: 1 }); n++; } o.jumpDelay = ms(n - 1); } // 押してから体が動くまで
  { const w = go(); const x = w.p.x; let n = 0; while (w.p.x === x) { tick(w, { ...IDLE, x: 1 }); n++; } o.runDelay = ms(n - 1); }
  { // 足場を出た後に跳べる長さ
    let best = 0; for (let late = 0; late < 40; late++) { const w = go(2900); let off = -1; let ok = false; for (let i = 0; i < 200; i++) { if (off < 0 && !w.p.ground) off = i; const j = off >= 0 && i >= off + late ? 1 : 0; tick(w, { ...IDLE, x: 1, j }); if (w.p.jumping) ok = true; } if (ok) best = late + 1; } o.coyote = ms(best);
    // 着く前に押しても跳べる長さ
    let early = 0; const land = (() => { const w = go(); let n = 0; do { tick(w, { ...IDLE, j: n < 60 ? 1 : 0 }); n++; } while (!w.p.ground || n < 4); return n; })();
    for (let e = 1; e < 40; e++) { const w = go(); let two = false; for (let i = 0; i < land + 30; i++) { const j = i < 60 ? 1 : i >= land - e ? 1 : 0; tick(w, { ...IDLE, j }); if (i > land && !w.p.ground && w.p.vy < -100) two = true; } if (two) early = e; } o.buffer = ms(early);
  }
  { // 針で飛ぶ（まっすぐ右、当てる物なし）
    const w = go(); const x = w.p.x; let n = 0; for (; n < 10; n++) tick(w, { ...IDLE, a: 0, d: 1 }); let k = 0; let t = 0; while (t < 400) { tick(w, { ...IDLE, a: 0 }); t++; if (w.p.dash) k = t; if (!w.p.dash && Math.abs(w.p.vx) < 5) break; } o.dashT = ms(k); o.dashX = Math.round(w.p.x - x);
    const q = go(); const y0 = q.p.y; for (let i = 0; i < 10; i++) tick(q, { ...IDLE, a: 192, d: 1 }); let top = y0; for (let i = 0; i < 200; i++) { tick(q, { ...IDLE, a: 192 }); top = Math.min(top, q.p.y); } o.dashUp = Math.round(y0 - top);
    const r = go(); const x0 = r.p.x; for (let i = 0; i < 40; i++) tick(r, { ...IDLE, x: 1, a: 0, d: 1 }); o.aimDrift = Math.round(r.p.x - x0); // 狙っている間に流れる長さ
  }
  { // 引く
    const w = go(2360); w.god = true; const d = w.ents.filter((e) => e.k === 'dust'); const h = w.ents.find((e) => e.k === 'weight'); w.thread = [d[0].id, d[1].id, h.id]; let n = 0; while (w.stat.pull === 0 || w.pull) { tick(w, { ...IDLE, p: 1 }); n++; if (n > 200) break; } o.pullT = ms(n);
    const q = go(1290); q.thread = [q.ents.find((e) => e.k === 'button').id]; let far = 0; for (let i = 0; i < 300; i++) { tick(q, { ...IDLE, x: 1, p: i < 6 ? 1 : 0 }); if (!q.p.ground) far = Math.max(far, q.p.x); } o.swingX = Math.round(far - 1290);
  }
  return o;
}

// 目安：[下, 上, 何の数か]。体の高さは約 62px
export const RANGE = {
  runDelay: [0, 9, '歩くを押してから動くまで（ミリ秒）'], jumpDelay: [0, 9, '跳ぶを押してから浮くまで（ミリ秒）'],
  runUp: [50, 130, '走りの9割の速さまで（ミリ秒）'], run: [320, 400, '走る速さ（px/秒）'], stop: [40, 120, '止まるまで（ミリ秒）'], slide: [5, 30, '止まるまでに滑る長さ（px）'], turn: [60, 160, '逆向きに走り出すまで（ミリ秒）'],
  jumpH: [105, 150, '跳ぶ高さ（px）'], hopH: [30, 85, 'ちょんと押した時の高さ（px）'], jumpUp: [300, 420, 'てっぺんまで（ミリ秒）'], jumpDown: [230, 360, 'てっぺんから着くまで（ミリ秒）'], airTime: [560, 760, '空中にいる長さ（ミリ秒）'],
  coyote: [80, 130, '足場を出た後でも跳べる長さ（ミリ秒）'], buffer: [100, 160, '着く前に押しても跳べる長さ（ミリ秒）'],
  dashT: [110, 180, '針で飛ぶ長さ（ミリ秒）'], dashX: [260, 420, '針で飛んで止まるまで（px）'], dashUp: [235, 340, '真上へ飛んだ高さ（px）'], aimDrift: [0, 45, '狙っている間に流れる長さ（px）'],
  pullT: [180, 420, '引いてから集まるまで（ミリ秒）'], swingX: [430, 900, '飾りボタンへ飛んで着くまでの横の長さ（px）'],
};
