// 指ぬき帽の子の動き。走る・跳ぶ・針で飛ぶ・引いて飛ぶ。
import { F, DT } from './feel.js';
import { resolve, dropTo, blocked } from './geom.js';
import { stitch, canStitch, threadCount, dupMax, byId, ev, startPull, impact, maxStitch, cutThread } from './thread.js';

const OUT = {};
const dirOf = (a) => [Math.cos(a), Math.sin(a)];

// 狙う向き。マウス（inp.a：0〜255 の角度）か、キーの8方向。近くの縫える物へ吸い付く
export function aimAt(w, inp) {
  const p = w.p;
  let dx; let dy; let lim;
  if (inp.a >= 0) { [dx, dy] = dirOf((inp.a / 256) * Math.PI * 2); lim = F.aimMouse; } else {
    dx = inp.x; dy = inp.y; lim = F.aimKeys;
    const l = Math.hypot(dx, dy);
    if (l < 0.3) { dx = p.face; dy = 0; } else { dx /= l; dy /= l; }
  }
  let best = null; let bs = 1e9;
  for (const e of w.ents) {
    if (!(e.foe || e.prop || e.fixed) || !canStitch(w, e) || threadCount(w, e.id) >= dupMax(w, e)) continue;
    if (e.tear && w.flags.tears.includes(e.tear)) continue;
    const ex = e.x - p.x; const ey = e.y - p.y;
    const d = Math.hypot(ex, ey);
    if (d > F.reach + e.r || d < e.r * 0.6 + 8) continue;
    const ang = (Math.acos(Math.max(-1, Math.min(1, (ex * dx + ey * dy) / d))) * 180) / Math.PI;
    const off = d * Math.sin((ang * Math.PI) / 180);
    if (ang > 80 || (ang > lim && off > e.r + 16)) continue;
    if (blocked(w.map, w.movers, p.x, p.y, e.x, e.y)) continue;
    const s = ang * 6 + d * 0.35;
    if (s < bs) { bs = s; best = e; }
  }
  if (best) {
    const d = Math.hypot(best.x - p.x, best.y - p.y);
    return { dx: (best.x - p.x) / d, dy: (best.y - p.y) / d, len: Math.max(F.dash, d + F.past), target: best };
  }
  return { dx, dy, len: F.dash, target: null };
}

function fire(w, inp) {
  const p = w.p;
  const a = aimAt(w, inp);
  p.aim = 0; p.dashes--;
  p.dash = { dx: a.dx, dy: a.dy, left: a.len, got: 0 };
  p.reel = null; p.ground = false; p.jumping = false; p.hover = 0;
  if (Math.abs(a.dx) > 0.1) p.face = Math.sign(a.dx);
  p.inv = Math.max(p.inv, 2);
  w.stat.dash++;
  ev(w, 'dash', { x: p.x, y: p.y, dx: a.dx, dy: a.dy });
}

// 本当の時間の刻みごとに呼ぶ（時間がゆっくりでも、押した事を落とさない）
export function readInput(w, inp) {
  const p = w.p; const q = w.last;
  if (inp.j && !q.j) p.jbuf = F.jbuf; else if (p.jbuf > 0) p.jbuf--;
  if (inp.d && !q.d) p.dbuf = F.dbuf; else if (p.dbuf > 0) p.dbuf--;
  if (inp.p && !q.p) p.pbuf = F.pbuf; else if (p.pbuf > 0) p.pbuf--;
  if (!inp.j) p.jheld = false; else if (!q.j) p.jheld = true;
  const free = !p.dead && p.hurt <= 0 && !p.dash;
  if (free && p.aim === 0 && p.dbuf > 0 && p.dashes > 0) {
    p.dbuf = 0; p.aim = 1;
    if (inp.now) fire(w, inp); else ev(w, 'aim', { x: p.x, y: p.y });
  } else if (p.aim > 0) {
    p.aim++;
    if (!free) p.aim = 0;
    else if (!inp.d || p.aim > F.aimMax) fire(w, inp);
  }
  if (p.pbuf > 0 && !p.dead && !w.pull && !p.reel && p.hurt <= 0) {
    if (w.thread.length) { p.pbuf = 0; p.aim = 0; if (p.dash) p.dash.left = 0; startPull(w); } else if (p.pbuf === F.pbuf) ev(w, 'empty', { x: p.x, y: p.y });
  }
  w.last = inp;
}

export function hurtPlayer(w, fromX, why = 'hit') {
  const p = w.p;
  if (p.inv > 0 || p.dash || p.reel || p.dead || w.god) return false;
  p.hp--;
  w.stat.hurt++;
  p.inv = F.inv; p.hurt = F.hurtT; p.aim = 0;
  p.vx = (p.x < fromX ? -1 : 1) * F.knockX; p.vy = -F.knockY; p.ground = false;
  w.stop = 9;
  ev(w, 'hurt', { x: p.x, y: p.y, hp: p.hp, why });
  if (p.hp <= 0) { p.dead = 130; cutThread(w, p.x, p.y, 'loose'); ev(w, 'die', { x: p.x, y: p.y, why }); }
  return true;
}

export function fallOut(w) { // 落ちた：綿が1つ減って、手前の足場へ
  const p = w.p;
  if (p.dead) return;
  w.stat.fall++;
  p.hp--;
  ev(w, 'fall', { x: p.x, y: p.y, hp: p.hp });
  cutThread(w, p.x, p.y, 'loose');
  p.dash = null; p.reel = null; p.aim = 0;
  if (p.hp <= 0) { p.dead = 130; ev(w, 'die', { x: p.x, y: p.y, why: 'fall' }); return; }
  p.x = p.sx; p.y = p.sy - 4; p.px = p.x; p.py = p.y; p.vx = 0; p.vy = 0; p.inv = F.inv; p.hurt = 24;
  ev(w, 'back', { x: p.x, y: p.y });
}

const toward = (v, to, d) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));

export function stepPlayer(w) {
  const p = w.p; const inp = w.last;
  p.px = p.x; p.py = p.y;
  if (p.inv > 0) p.inv--;
  if (p.drop > 0) p.drop--;
  if (p.dead) return;
  if (p.hurt > 0) p.hurt--;
  if (p.reel) return stepReel(w);
  if (p.dash) return stepDash(w);

  const mx = p.hurt > 0 ? 0 : inp.x;
  if (Math.abs(mx) > 0.2) p.face = Math.sign(mx);
  // 布の床から降りる
  if (p.ground && inp.y > 0.6 && p.jbuf > 0 && p.gone) { p.drop = 16; p.jbuf = 0; p.ground = false; p.coy = 0; }

  if (p.ground) {
    p.coy = F.coyote; p.dashes = 1;
    const tx = -p.gy; const ty = p.gx; // 地面にそった右向き
    let s = p.vx * tx + p.vy * ty;
    const goal = mx * F.run;
    s = toward(s, goal, (goal === 0 ? F.dec : s * goal < 0 ? F.turn : Math.abs(s) > Math.abs(goal) ? F.airDrag * 3 : F.acc) * DT);
    p.vx = s * tx; p.vy = s * ty;
  } else {
    if (p.coy > 0) p.coy--;
    const goal = mx * F.run;
    if (Math.abs(p.vx) > F.run && p.vx * goal > 0) p.vx = toward(p.vx, goal, F.airDrag * DT);
    else if (mx === 0) p.vx = toward(p.vx, 0, F.airDec * DT);
    else p.vx = toward(p.vx, goal, F.airAcc * DT);
  }
  // 跳ぶ
  if (p.jbuf > 0 && p.coy > 0 && p.hurt <= 0) {
    p.jbuf = 0; p.coy = 0; p.ground = false; p.jumping = true; p.hover = 0;
    p.vy = -F.jumpV + Math.min(0, p.carryY ?? 0);
    p.vx += p.carryX ?? 0;
    ev(w, 'jump', { x: p.x, y: p.y + p.r });
  }
  if (!p.ground) {
    let g = p.vy < 0 ? (p.jumping && !p.jheld && p.vy < -160 ? F.gCut : F.g) : F.gFall;
    if (p.jheld && Math.abs(p.vy) < F.apexV) g *= F.apexG;
    if (p.hover > 0) { p.hover--; g *= F.hoverG; }
    p.vy += g * DT;
    let cap = F.maxFall;
    if (w.up.glide && p.jheld && p.vy > 0) { cap = 130; p.gliding = true; } else p.gliding = false;
    for (const z of w.map.winds) {
      if (p.x < z.x1 || p.x > z.x2 || p.y < z.y1 || p.y > z.y2 || !windOn(w, z)) continue;
      p.vy = Math.max(z.v, p.vy - z.a * DT);
      p.jumping = false;
    }
    if (p.vy > cap) p.vy = cap;
  } else p.gliding = false;
  moveBody(w);
}

export const windOn = (w, z) => !z.per || ((w.t + (z.ph || 0)) % z.per) < z.on;

function moveBody(w) {
  const p = w.p;
  const was = p.ground;
  const vy0 = p.vy;
  if (p.on != null) { const m = w.movers[p.on]; if (m && !m.off && was) { p.x += m.vx; p.y += m.vy; } }
  p.x += p.vx * DT; p.y += p.vy * DT;
  const yb = p.y; const xb = p.x;
  if (was) p.y += 7;
  OUT.land = 0;
  resolve(w.map, w.movers, p, OUT);
  if (was && !OUT.ground) { // 縁から出た
    if (OUT.hits === 0) p.y = yb;
    p.ground = false; p.on = null; p.coy = F.coyote;
    return;
  }
  if (OUT.ground) {
    if (!was) {
      const v = Math.max(0, OUT.land || vy0);
      if (OUT.ground.fx === 'bounce' && v > 120) {
        p.vy = -(p.jheld ? 1130 : 900); p.dashes = 1; p.jumping = false; p.ground = false; p.coy = 0;
        ev(w, 'bounce', { x: p.x, y: p.y + p.r });
        return;
      }
      ev(w, 'land', { x: p.x, y: p.y + p.r, v, mat: OUT.ground.mat });
      p.jumping = false;
    }
    p.ground = true; p.gx = OUT.gx; p.gy = OUT.gy; p.gone = !!OUT.ground.one; p.mat = OUT.ground.mat;
    if (OUT.mover) { p.on = OUT.mover.i; p.carryX = OUT.mover.vx / DT; p.carryY = OUT.mover.vy / DT; } else { p.on = null; p.carryX = 0; p.carryY = 0; }
    const tx = -p.gy; const ty = p.gx; const s = p.vx * tx + p.vy * ty;
    p.vx = s * tx; p.vy = s * ty;
    if (OUT.ground.fx === 'spike') { spiked(w); return; }
    // 落ちた時に戻る所
    if (w.t % 12 === 0 && !OUT.mover && !p.gone && w.p.hurt <= 0) {
      if (dropTo(w.map, [], p.x - 46, p.y, 60) < 60 && dropTo(w.map, [], p.x + 46, p.y, 60) < 60) { p.sx = p.x; p.sy = p.y; }
    }
  } else {
    p.ground = false; p.on = null;
    if (OUT.wallSeg?.fx === 'spike') { spiked(w); return; }
    if (OUT.wall && w.last.x * OUT.wall > 0.3 && p.vy > -260) { // 縁の少し下：上へ乗せる
      const q = { x: p.x + OUT.wall * 10, y: p.y - F.ledge, r: p.r, vx: 0, vy: -1 };
      const o2 = resolve(w.map, w.movers, q, {});
      if (!o2.hits) { p.vy = Math.min(p.vy, -330); p.vx = OUT.wall * 60; }
    }
  }
  // 挟まれた
  if (OUT.ceil && OUT.ground) {
    for (const m of w.movers) { // はじに少し入っただけなら、外へ押し出す（痛くない）
      if (!m.def.press) continue; const l = m.def.box[0] + m.ox; const r = m.def.box[2] + m.ox;
      if (xb > l - p.r - 4 && xb < l + 20) { p.x = l - p.r - 1; p.vx = Math.min(p.vx, -120); return; } if (xb < r + p.r + 4 && xb > r - 20) { p.x = r + p.r + 1; p.vx = Math.max(p.vx, 120); return; }
    }
    if (hurtPlayer(w, p.x, 'crush')) fallBack(w);
  }
}
function fallBack(w) { const p = w.p; if (!p.dead) { p.x = p.sx; p.y = p.sy - 2; p.vx = 0; p.vy = 0; } }

function spiked(w) {
  const p = w.p;
  p.dash = null;
  if (hurtPlayer(w, p.x + p.face, 'spike')) { p.vy = -620; p.dashes = 1; } else if (!p.dead) { p.vy = -520; p.ground = false; p.dashes = 1; }
}

function touchStitch(w, x0, y0) {
  const p = w.p;
  const dx = p.x - x0; const dy = p.y - y0; const l = Math.hypot(dx, dy) || 1;
  for (const e of w.ents) {
    if (!(e.foe || e.prop || e.fixed) || !canStitch(w, e)) continue;
    if (Math.abs(e.x - p.x) > 90 || Math.abs(e.y - p.y) > 90) continue;
    if (e.tear && w.flags.tears.includes(e.tear)) continue;
    const t = Math.max(0, Math.min(l, ((e.x - x0) * dx + (e.y - y0) * dy) / l));
    if (Math.hypot(e.x - x0 - (dx * t) / l, e.y - y0 - (dy * t) / l) > e.r + 15) continue;
    if (p.dash.hit === e.id) continue;
    if (stitch(w, e)) {
      p.dash.hit = e.id; p.dash.got++; p.dashes = 1;
      p.dash.left = Math.min(p.dash.left, F.past + e.r * 0.5);
      w.slowT = 11; w.slowR = 0.3;
    } else if (threadCount(w, e.id)) p.dash.hit = e.id;
  }
}

function stepDash(w) {
  const p = w.p; const d = p.dash;
  const step = Math.min(d.left, F.dashV * DT);
  const x0 = p.x; const y0 = p.y;
  p.x += d.dx * step; p.y += d.dy * step; d.left -= step;
  p.vx = d.dx * F.dashV; p.vy = d.dy * F.dashV;
  p.inv = Math.max(p.inv, F.dashInv);
  OUT.land = 0;
  resolve(w.map, w.movers, p, OUT);
  touchStitch(w, x0, y0);
  if (!p.dash) return;
  let end = d.left <= 0;
  if (OUT.ground) { // 地面をかすめたら、地面にそって滑る
    const tx = -OUT.gy; const ty = OUT.gx; const s = d.dx * tx + d.dy * ty;
    if (OUT.ground.fx === 'spike') { p.dash = null; p.inv = 0; spiked(w); return; }
    if (Math.abs(s) < 0.45) end = true; else { d.dx = tx * Math.sign(s); d.dy = ty * Math.sign(s); }
  } else if (OUT.hits) {
    const moved = Math.hypot(p.x - x0, p.y - y0);
    if (moved < step * 0.5) end = true;
    if (OUT.wall && end) { // 縁の少し下に当たったら上へ
      const q = { x: p.x + OUT.wall * 12, y: p.y - F.ledge - 8, r: p.r, vx: 0, vy: -1 };
      if (!resolve(w.map, w.movers, q, {}).hits) { p.y -= F.ledge + 8; p.x += OUT.wall * 12; end = d.left <= 0; }
    }
  }
  if (!end) return;
  p.dash = null;
  const k = d.got ? F.keep * 0.8 : F.keep;
  p.vx = d.dx * F.dashV * k; p.vy = d.dy * F.dashV * (d.dy < 0 ? k * 0.68 : k * 0.6);
  p.hover = d.got ? F.stitchHover : F.hoverT;
  p.jumping = false;
  if (OUT.ground) { p.ground = true; p.gx = OUT.gx; p.gy = OUT.gy; p.vy = 0; p.gone = !!OUT.ground.one; p.on = OUT.mover ? OUT.mover.i : null; ev(w, 'land', { x: p.x, y: p.y + p.r, v: 200, mat: OUT.ground.mat }); }
}

function stepReel(w) { // 引いて、自分が飛ぶ
  const p = w.p; const q = p.reel;
  const e = byId(w, q.id);
  q.t++;
  if (e && !e.dead && q.hit) { const d = Math.hypot(e.x - p.x, e.y - p.y) || 1; q.dx = (e.x - p.x) / d; q.dy = (e.y - p.y) / d; q.left = d - e.r * 0.6; }
  const step = Math.min(q.left, q.v * DT);
  const x0 = p.x; const y0 = p.y;
  p.x += q.dx * step; p.y += q.dy * step; q.left -= step;
  p.inv = Math.max(p.inv, F.dashInv);
  p.vx = q.dx * q.v; p.vy = q.dy * q.v;
  if (Math.abs(q.dx) > 0.15) p.face = Math.sign(q.dx);
  resolve(w.map, w.movers, p, OUT);
  const stuck = OUT.hits && Math.hypot(p.x - x0, p.y - y0) < step * 0.45;
  if (q.left > 0.5 && !stuck && q.t < 160) return;
  p.reel = null; p.dashes = 1; p.hover = 10; p.jumping = false;
  if (stuck) { p.vx *= 0.3; p.vy *= 0.3; return; }
  if (q.hit && e && !e.dead) {
    const P = Math.round(q.hit.n * q.hit.W * q.hit.mult) + 2;
    impact(w, (e.x + p.x) / 2, (e.y + p.y) / 2, P, [e], { ...q.hit, heavy: e.id });
    p.vy = -640; p.vx = -q.dx * 160; p.inv = Math.max(p.inv, 40);
  } else {
    const lift = q.dy < -0.35 ? 1 : 0.9;
    p.vx = q.dx * q.v * lift; p.vy = Math.min(q.dy * q.v, q.dy < 0.3 ? -330 : 200);
    ev(w, 'fling', { x: p.x, y: p.y, v: q.v });
  }
}
