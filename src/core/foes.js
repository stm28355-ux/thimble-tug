// 敵と物の動き。どの敵も、痛い動きの前に必ず合図（st=1 の間）を出す。
import { F, DT } from './feel.js';
import { resolve, dropTo, distToSeg } from './geom.js';
import { hurtPlayer } from './player.js';
import { ev, byId, cutThread, threadCount } from './thread.js';
import { rand } from './rng.js';
import { K } from './kinds.js';

const O = {};
const go = (e, st, t) => { e.st = st; e.stT = t; };

export function touch(w, e, r = e.r * 0.78) {
  const p = w.p;
  if (Math.hypot(e.x - p.x, e.y - p.y) < r + F.hurtR) hurtPlayer(w, e.x, e.k);
}

function walk(w, e, v) { // 地面を歩く。壁と崖で向きを変える
  e.vy = Math.min(900, e.vy + 2600 * DT);
  if (e.ground) {
    e.vx = v;
    if (v && dropTo(w.map, w.movers, e.x + Math.sign(v) * (e.r + 6), e.y, e.r + 70) >= e.r + 70) { e.dir = -Math.sign(v); e.vx = 0; }
  }
  e.x += e.vx * DT; e.y += e.vy * DT;
  if (e.ground && e.vy >= 0) e.y += 4;
  resolve(w.map, w.movers, e, O);
  if (O.ground) { e.ground = true; e.vy = 0; } else e.ground = false;
  if (O.wall) e.dir = -O.wall;
  if (e.y > w.map.voidY) { e.dead = true; }
}

const drift = (e, tx, ty, v, a) => {
  const dx = tx - e.x; const dy = ty - e.y; const l = Math.hypot(dx, dy) || 1;
  const s = Math.min(1, l / 40);
  e.vx += ((dx / l) * v * s - e.vx) * a; e.vy += ((dy / l) * v * s - e.vy) * a;
};

export function stepFoe(w, e) {
  const p = w.p;
  e.t++;
  if (e.fixed) { if (e.k === 'pulley') { const a = (w.t + e.ph) / e.per * Math.PI * 2; e.x = e.hx + Math.sin(a) * e.dx; e.y = e.hy + Math.sin(a) * e.dy; } return; } // 滑車：線の上を行き来する
  if (e.gone > 0) { e.gone--; if (e.gone === 0) { e.x = e.hx; e.y = e.hy; e.stun = 0; ev(w, 'born', { x: e.x, y: e.y, r: e.r }); } return; }
  if (e.pulled) return;
  if (e.prop) { // つるした物：糸でゆれる
    if (e.sway > 0) e.sway = Math.max(0, e.sway - 0.012);
    e.x = e.hx + Math.sin(e.t * 0.013 + e.hx) * (3 + e.sway * 26); e.y = e.hy + Math.abs(Math.sin(e.t * 0.013 + e.hx)) * -1.5;
    return;
  }
  if (e.shot) {
    e.vy += (e.g || 0) * DT; e.x += e.vx * DT; e.y += e.vy * DT;
    if (e.n > 0 && --e.n <= 0) e.dead = true;
    if (e.t > 60 && dropTo(w.map, w.movers, e.x, e.y, 14) < 12) { e.dead = true; ev(w, 'puff', { x: e.x, y: e.y }); }
    if (e.y > w.map.voidY) e.dead = true;
    touch(w, e, e.r);
    return;
  }
  if (e.part) return; // 胴はボスが動かす
  if (e.stun > 0) {
    e.stun--;
    if (e.fly) { e.vx *= 0.96; e.vy *= 0.96; e.x += e.vx * DT; e.y += e.vy * DT; resolve(w.map, w.movers, e, O); } else walk(w, e, e.ground ? 0 : e.vx);
    return;
  }
  const tied = threadCount(w, e.id) > 0;
  const slow = tied ? 0.4 : 1;
  const dx = p.x - e.x; const dy = p.y - e.y; const d = Math.hypot(dx, dy);
  if (e.stT > 0) e.stT--;

  switch (e.k) {
    case 'dust': { // 転がる。近いと寄ってくる
      const near = Math.abs(dx) < 330 && Math.abs(dy) < 120 && !p.dead;
      if (near && e.ground && e.t % 40 === 0) e.dir = Math.sign(dx) || 1;
      else if (!near && Math.abs(e.x - e.hx) > e.range) e.dir = Math.sign(e.hx - e.x);
      walk(w, e, e.dir * (near ? 120 : 60) * slow);
      touch(w, e);
      break;
    }
    case 'moth': { // ふわふわ飛ぶ
      const near = d < 460 && !p.dead;
      const a = e.t * 0.02 + e.hx;
      if (near) drift(e, p.x + Math.cos(a) * 70, p.y - 40 + Math.sin(a * 1.7) * 60, 105 * slow, 0.02);
      else drift(e, e.hx + Math.cos(a) * 60, e.hy + Math.sin(a * 1.7) * 30, 70 * slow, 0.03);
      e.dir = Math.sign(e.vx) || 1;
      e.x += e.vx * DT; e.y += e.vy * DT;
      resolve(w.map, w.movers, e, O);
      touch(w, e);
      break;
    }
    case 'pin': { // 歩く → 合図 → 突く
      if (e.st === 0) {
        if (Math.abs(e.x - e.hx) > e.range) e.dir = Math.sign(e.hx - e.x);
        walk(w, e, e.dir * 48 * slow);
        if (!tied && Math.abs(dx) < 260 && Math.abs(dy) < 70 && e.stT === 0 && e.ground) { e.dir = Math.sign(dx) || 1; go(e, 1, 66); ev(w, 'tell', { x: e.x, y: e.y - e.r, id: e.id }); }
      } else if (e.st === 1) { walk(w, e, 0); if (tied) go(e, 0, 60); else if (e.stT === 0) { go(e, 2, 30); ev(w, 'lunge', { x: e.x, y: e.y }); } } else { walk(w, e, e.dir * 620 * (e.stT / 30)); if (e.stT === 0) go(e, 0, 130); }
      touch(w, e);
      if (Math.hypot(e.x - p.x, e.y - e.r - 12 - p.y) < 10 + F.hurtR) hurtPlayer(w, e.x, 'pin');
      if (e.st) if (Math.hypot(e.x + e.dir * 30 - p.x, e.y - p.y) < 10 + F.hurtR) hurtPlayer(w, e.x, 'pin');
      break;
    }
    case 'beetle': { // 重い。ゆっくり歩き、近いとのしのし突進
      if (e.st === 0) {
        if (Math.abs(e.x - e.hx) > e.range) e.dir = Math.sign(e.hx - e.x);
        walk(w, e, e.dir * 42 * slow);
        if (!tied && Math.abs(dx) < 300 && Math.abs(dy) < 80 && e.stT === 0 && e.ground) { e.dir = Math.sign(dx) || 1; go(e, 1, 84); ev(w, 'tell', { x: e.x, y: e.y - e.r, id: e.id }); }
      } else if (e.st === 1) { walk(w, e, 0); if (tied) go(e, 0, 80); else if (e.stT === 0) go(e, 2, 110); } else { const was = e.dir; walk(w, e, e.dir * 235 * slow); if (e.stT === 0 || e.dir !== was) go(e, 0, 170); }
      touch(w, e);
      break;
    }
    case 'hedge': { // 針山：いつも触ると痛い。ときどき丸まって転がる
      if (e.st === 0) {
        if (Math.abs(e.x - e.hx) > e.range) e.dir = Math.sign(e.hx - e.x);
        walk(w, e, e.dir * 36 * slow);
        if (!tied && Math.abs(dx) < 380 && Math.abs(dy) < 110 && e.stT === 0 && e.ground) { e.dir = Math.sign(dx) || 1; go(e, 1, 78); ev(w, 'tell', { x: e.x, y: e.y - e.r, id: e.id }); }
      } else if (e.st === 1) { walk(w, e, 0); if (tied) go(e, 0, 90); else if (e.stT === 0) { go(e, 2, 150); e.vy = -430; e.ground = false; } } else { walk(w, e, e.dir * 300 * slow); if (!e.ground) e.vx = e.dir * 230; if (e.stT === 0) go(e, 0, 200); }
      touch(w, e, e.r);
      break;
    }
    case 'snip': { // 糸を見つけると切りに来る。縫われている間は切れない
      let tx = p.x - Math.sign(dx || 1) * 210; let ty = p.y - 150; let v = 150;
      let near = 1e9;
      if (w.thread.length && !tied && d < 720 && !w.pull) {
        const pts = w.thread.map((id) => byId(w, id)).filter(Boolean);
        pts.push(p);
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1]; const b = pts[i];
          const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
          const u = Math.max(0.1, Math.min(0.9, ((e.x - a.x) * (b.x - a.x) + (e.y - a.y) * (b.y - a.y)) / l2));
          const cx = a.x + (b.x - a.x) * u; const cy = a.y + (b.y - a.y) * u;
          const q = Math.hypot(cx - e.x, cy - e.y);
          if (q < near) { near = q; tx = cx; ty = cy; }
        }
        v = 185;
      } else if (d > 700) { tx = e.hx; ty = e.hy; v = 100; }
      if (e.st === 0 && near < 74 && e.stT === 0) { go(e, 1, 42); ev(w, 'tell', { x: e.x, y: e.y - e.r, id: e.id }); }
      if (e.st === 1) { v = 60; if (tied) go(e, 0, 60); else if (e.stT === 0) { if (near < 96) cutThread(w, tx, ty); ev(w, 'snip', { x: e.x, y: e.y }); go(e, 0, 200); } }
      drift(e, tx, ty + (near > 1e8 ? Math.sin(e.t * 0.03) * 26 : 0), v * slow, 0.035);
      e.dir = Math.sign(near < 1e8 ? tx - e.x : dx) || 1;
      e.x += e.vx * DT; e.y += e.vy * DT;
      resolve(w.map, w.movers, e, O);
      touch(w, e);
      break;
    }
    case 'tape': { // 巻尺：合図 → 横へ長く伸びる → 縮む。n は伸びた長さ
      walk(w, e, 0);
      if (e.st === 0) { if (e.n > 0) e.n = Math.max(0, e.n - 9); if (!tied && e.stT === 0 && Math.abs(dx) < 430 && Math.abs(dy) < 90) { e.dir = Math.sign(dx) || 1; go(e, 1, 80); ev(w, 'tell', { x: e.x, y: e.y - e.r, id: e.id }); } } else if (e.st === 1) { if (tied) go(e, 0, 100); else if (e.stT === 0) { go(e, 2, 70); ev(w, 'lunge', { x: e.x, y: e.y }); } } else { e.n = Math.min(330, e.n + 15); if (e.stT === 0) go(e, 0, 170); }
      if (e.n > 20 && distToSeg(p.x, p.y, e.x, e.y + 4, e.x + e.dir * (e.n + e.r), e.y + 4) < 9 + F.hurtR) hurtPlayer(w, e.x, 'tape');
      touch(w, e);
      break;
    }
    case 'ripper': { // 上から狙って突っ込み、地面に刺さる
      if (e.st === 0) {
        const near = d < 560 && !p.dead;
        drift(e, near ? p.x - Math.sign(dx || 1) * 190 : e.hx, near ? p.y - 210 : e.hy + Math.sin(e.t * 0.03) * 20, 170 * slow, 0.03);
        e.x += e.vx * DT; e.y += e.vy * DT;
        resolve(w.map, w.movers, e, O);
        e.dir = Math.sign(dx) || 1; e.ang = Math.atan2(dy, dx);
        if (near && !tied && e.stT === 0 && d < 380 && dy > 60) { go(e, 1, 78); ev(w, 'tell', { x: e.x, y: e.y - e.r, id: e.id }); }
      } else if (e.st === 1) {
        if (e.stT > 24) e.ang = Math.atan2(dy, dx);
        if (tied) go(e, 0, 80); else if (e.stT === 0) { go(e, 2, 110); e.vx = Math.cos(e.ang) * 780; e.vy = Math.sin(e.ang) * 780; ev(w, 'lunge', { x: e.x, y: e.y }); }
      } else if (e.st === 2) {
        e.x += e.vx * DT; e.y += e.vy * DT;
        resolve(w.map, w.movers, e, O);
        if (O.hits) { go(e, 3, 150); e.vx = 0; e.vy = 0; ev(w, 'thud', { x: e.x, y: e.y }); } else if (e.stT === 0) go(e, 0, 120);
      } else if (e.stT === 0) go(e, 0, 140);
      if (e.st !== 3) touch(w, e);
      break;
    }
    default:
  }
}

export function shoot(w, x, y, vx, vy, { g = 0, life = 300, r = 9, look = 'dot' } = {}) {
  if (w.ents.length > 400) return null;
  const e = { id: `s${++w.nid}`, k: 'shot', x, y, hx: x, hy: y, vx, vy, r, w: 0, hp: 1, mhp: 1, foe: 0, prop: 0, fixed: 0, boss: 0, part: 0, shot: 1, fly: 1, lv: 0, t: 0, st: 0, stT: 0, dir: 1, range: 0, stun: 0, gone: 0, flash: 0, sway: 0, pulled: false, dead: false, n: life, g, look };
  w.ents.push(e);
  return e;
}
export { rand, K };
