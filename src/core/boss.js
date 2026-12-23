// ボスの動き。どの攻撃も、合図（st=1）を見せてから出す。大きな一引きを当てると、ふらついて攻撃が止まる。
import { DT } from './feel.js';
import { ev, cutThread, byId } from './thread.js';
import { hurtPlayer } from './player.js';
import { touch, shoot } from './foes.js';
import { rand } from './rng.js';
import { makeEnt } from './world.js';
import { K, LV } from './kinds.js';

const go = (e, st, t) => { e.st = st; e.stT = t; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const drift = (e, tx, ty, v, a) => { const dx = tx - e.x; const dy = ty - e.y; const l = Math.hypot(dx, dy) || 1; const s = Math.min(1, l / 60); e.vx += ((dx / l) * v * s - e.vx) * a; e.vy += ((dy / l) * v * s - e.vy) * a; e.x += e.vx * DT; e.y += e.vy * DT; };
const tell = (w, e, t) => { go(e, 1, t); ev(w, 'tell', { x: e.x, y: e.y - e.r, id: e.id, boss: 1 }); };
const mates = (w, e) => { let n = 0; for (const o of w.ents) if (o.foe && !o.dead && !o.boss && !o.part && o.wave === e.wave) n++; return n; };

function call(w, e, k, x, y, o = {}) { // 仲間を呼ぶ
  const q = makeEnt(w, { k, x, y: y - (K[k].walk ? K[k].r + 2 : 0), lv: e.lv, wave: e.wave, ...o });
  q.born = 40; q.stun = 40; q.range = 900; w.ents.push(q); ev(w, 'born', { x: q.x, y: q.y, r: q.r }); return q;
}

export function bossStart(w, e, a) {
  e.ax1 = a.x1 + 40; e.ax2 = a.x2 - 40; e.floor = a.floor; e.lv = a.lv ?? 0; e.seq = 0; e.atk = ''; e.daze = 0;
  go(e, 0, 110);
  if (e.k === 'zipper') for (let i = 0; i < 7; i++) { const s = makeEnt(w, { k: 'zipseg', x: e.x + 40 * (i + 1), y: e.y, wave: e.wave, owner: e.id, n: i }); s.hp = s.mhp = 1; w.ents.push(s); }
}

export function stepBoss(w, e) {
  e.t++;
  if (e.nosew > 0) e.nosew--;
  if (e.pulled) return;
  if (e.daze > 0) { e.daze--; e.vx *= 0.94; e.vy *= 0.94; if (e.k !== 'zipper') { const y = e.k === 'mothq' ? e.floor - 150 : e.floor - e.r; e.y += (y - e.y) * 0.03; } if (e.daze === 0) { go(e, 0, 24); e.nosew = 70; } if (e.k === 'zipper') body(w, e); return; }
  if (e.stT > 0) e.stT--;
  STEP[e.k](w, e, e.hp < e.mhp * 0.5);
  e.x = clamp(e.x, e.ax1 - 900, e.ax2 + 900);
}
// 大きな一引きが当たった（thread.js から）。ふらついた後、しばらくは糸を振りほどいて縫えない。すぐ次の攻撃が来る
export function bossHit(w, e, P) {
  if (e.hp > e.mhp / 2 && e.hp - P <= e.mhp / 2 && w.p.hp < w.p.maxHp) { w.p.hp++; ev(w, 'heal', { x: w.p.x, y: w.p.y }); } // 半分まで減らすと、綿がこぼれて1つ戻る
  if (P >= e.mhp * 0.06) { e.daze = 56; e.nosew = 200; w.thread = w.thread.filter((id) => id !== e.id && byId(w, id)?.owner !== e.id); e.st = 0; e.stT = 0; e.hide = 0; ev(w, 'daze', { x: e.x, y: e.y - e.r }); }
}

const STEP = {
  // 女王ガ：急降下・鱗粉・仲間を呼ぶ
  mothq(w, e, rage) {
    const p = w.p; const mid = (e.ax1 + e.ax2) / 2;
    if (e.st === 0) {
      const side = e.x < p.x ? -1 : 1;
      drift(e, clamp(p.x + side * 260, e.ax1 + 70, e.ax2 - 70), e.floor - 250 + Math.sin(e.t * 0.03) * 34, 230, 0.03);
      e.dir = Math.sign(p.x - e.x) || 1;
      if (e.stT === 0) { e.atk = ['dive', 'call', 'scale', 'dive'][e.seq++ % 4]; tell(w, e, rage ? 58 : 70); }
    } else if (e.st === 1) {
      drift(e, e.x, e.y - 20, 60, 0.05);
      if (e.stT === 0) {
        if (e.atk === 'dive') { go(e, 2, 120); e.x0 = e.x; e.y0 = e.y; e.tx = clamp(p.x, e.ax1 + 60, e.ax2 - 60); ev(w, 'lunge', { x: e.x, y: e.y }); } else if (e.atk === 'scale') { go(e, 3, 170); e.x0 = e.x; e.tx = e.x < mid ? e.ax2 - 80 : e.ax1 + 80; } else { const n = Math.min(rage ? 3 : 2, 5 - mates(w, e)); for (let i = 0; i < n; i++) call(w, e, i === 1 ? 'dust' : 'moth', clamp(e.x + (i - 1) * 130, e.ax1 + 60, e.ax2 - 60), i === 1 ? e.floor - 4 : e.floor - 220); go(e, 0, 110); }
      }
    } else if (e.st === 2) {
      const k = 1 - e.stT / 120; const x1 = clamp(2 * e.tx - e.x0, e.ax1 + 60, e.ax2 - 60);
      const nx = k < 0.5 ? e.x0 + (e.tx - e.x0) * (k * 2) : e.tx + (x1 - e.tx) * (k * 2 - 1); const ny = e.y0 + (e.floor - 52 - e.y0) * (4 * k * (1 - k)) ** 1.4;
      e.vx = (nx - e.x) / DT; e.vy = (ny - e.y) / DT; e.x = nx; e.y = ny; if (Math.abs(e.vx) > 30) e.dir = Math.sign(e.vx);
      if (e.stT === 0) { e.vx *= 0.2; e.vy *= 0.2; go(e, 0, rage ? 70 : 130); }
    } else { // 鱗粉をまく
      const k = 1 - e.stT / 170; const nx = e.x0 + (e.tx - e.x0) * (k * k * (3 - 2 * k)); e.vx = (nx - e.x) / DT; e.x = nx; e.y += (e.floor - 330 - e.y) * 0.04; e.dir = Math.sign(e.tx - e.x0) || 1;
      if (e.stT % (rage ? 14 : 18) === 0) shoot(w, e.x, e.y + 30, (rand(w) - 0.5) * 60, 40, { g: 150, life: 330, r: 9, look: 'scale' });
      if (e.stT === 0) { e.vx *= 0.1; go(e, 0, rage ? 80 : 130); }
    }
    touch(w, e, e.r * 0.72);
  },

  // ジッパーヘビ：壁の穴から出て、横切る。まん中でとぐろを巻いてから、噛みつく
  zipper(w, e, rage) {
    const p = w.p; const mid = (e.ax1 + e.ax2) / 2; const L = e.ax1 - 380; const R = e.ax2 + 380;
    if (e.st === 0) { // 外で待つ。穴が開いて合図
      e.hide = 1; e.vx = 0; e.vy = 0;
      if (e.stT === 0) { e.seq++; e.side = e.seq % 2 ? 1 : -1; e.lane = [e.floor - 66, e.floor - 210, e.floor - 330, e.floor - 130][Math.floor(rand(w) * 4)]; if (e.seq % 3 === 0) e.lane = e.floor - 250; e.x = e.side > 0 ? R : L; e.y = e.lane; e.hx = e.x; for (const s of w.ents) if (s.owner === e.id) { s.x = e.x + e.side * 40 * (s.n + 1); s.y = e.y; } e.atk = e.seq % 3 === 0 ? 'coil' : 'pass'; tell(w, e, rage ? 60 : 78); }
    } else if (e.st === 1) { if (e.stT === 0) { e.hide = 0; go(e, e.atk === 'coil' ? 3 : 2, 900); ev(w, 'lunge', { x: e.side > 0 ? e.ax2 : e.ax1, y: e.y }); } } else if (e.st === 2) { // 横切る
      const v = rage ? 400 : 330; e.x -= e.side * v * DT; e.y = e.lane + Math.sin((e.x - e.hx) * 0.011) * 46; e.dir = -e.side; e.ang = Math.atan2(Math.cos((e.x - e.hx) * 0.011) * 46 * 0.011 * -e.side * v, -e.side * v);
      if (e.side > 0 ? e.x < L : e.x > R) go(e, 0, rage ? 30 : 60);
    } else if (e.st === 3) { // まん中へ
      const v = 330; e.x -= e.side * v * DT; e.y = e.lane + Math.sin(e.t * 0.05) * 20; e.dir = -e.side; e.ang = e.side > 0 ? Math.PI : 0;
      if (e.side > 0 ? e.x < mid + 110 : e.x > mid - 110) { go(e, 4, rage ? 170 : 220); e.a0 = e.side > 0 ? 0 : Math.PI; }
    } else if (e.st === 4) { // とぐろ（縫う好機）
      e.a0 -= e.side * 2.7 * DT; e.x = mid + Math.cos(e.a0) * 110; e.y = e.floor - 220 + Math.sin(e.a0) * 92; e.ang = e.a0 - e.side * Math.PI / 2; e.dir = Math.cos(e.ang) < 0 ? -1 : 1;
      if (e.stT === 0) { go(e, 5, 62); ev(w, 'tell', { x: e.x, y: e.y - e.r, id: e.id, boss: 1 }); }
    } else if (e.st === 5) { // 口を開けて合図
      e.ang = Math.atan2(p.y - e.y, p.x - e.x); e.dir = p.x < e.x ? -1 : 1; e.y -= 0.5;
      if (e.stT === 0) { go(e, 6, 74); e.vx = Math.cos(e.ang) * 640; e.vy = Math.sin(e.ang) * 640; ev(w, 'lunge', { x: e.x, y: e.y }); }
    } else if (e.st === 6) { e.x += e.vx * DT; e.y += e.vy * DT; if (e.y > e.floor - 40) { e.y = e.floor - 40; e.vy *= -0.4; } e.ang = Math.atan2(e.vy, e.vx); if (e.stT === 0) { e.side = e.vx > 0 ? -1 : 1; e.lane = clamp(e.y, e.floor - 330, e.floor - 90); e.hx = e.x; go(e, 2, 900); } }
    body(w, e);
    if (!e.hide) touch(w, e, e.r * 0.72);
  },

  // アイロンガメ：一番重い。何でもこれに向かって飛ぶ。落ちる・滑る・蒸気
  iron(w, e, rage) {
    const p = w.p; const fy = e.floor - e.r;
    if (e.st === 0) {
      drift(e, clamp(p.x, e.ax1 + 80, e.ax2 - 80), e.floor - 340, 330, 0.05); e.dir = Math.sign(p.x - e.x) || 1; e.tilt = 0;
      if (e.stT === 0) { if (mates(w, e) < 2) { const s = p.x < (e.ax1 + e.ax2) / 2 ? e.ax2 - 90 : e.ax1 + 90; call(w, e, e.seq % 2 ? 'dust' : 'hedge', s, e.floor - 220); if (e.seq % 3 !== 1) call(w, e, 'dust', s + (s > p.x ? -90 : 90), e.floor - 200); } e.seq++; e.left = rage ? 2 : 1; e.atk = 'drop'; tell(w, e, 52); }
    } else if (e.st === 1) {
      if (e.atk === 'drop') { e.x += clamp(p.x - e.x, -1.4, 1.4) * (e.stT > 16 ? 1 : 0); e.x = clamp(e.x, e.ax1 + 80, e.ax2 - 80); if (e.stT === 0) { go(e, 2, 200); e.vy = 500; } } else { e.vx = 0; e.tilt = -0.12; if (e.stT === 0) { go(e, 4, 150); ev(w, 'lunge', { x: e.x, y: e.y }); } }
    } else if (e.st === 2) { // 落ちる
      e.vy = Math.min(1700, e.vy + 9000 * DT); e.y += e.vy * DT; e.vx = 0;
      if (Math.abs(p.x - e.x) < e.r * 1.05 && p.y > e.y - 20 && p.y < e.y + e.r + 30) hurtPlayer(w, e.x, 'iron');
      if (e.y >= fy) { e.y = fy; e.vy = 0; ev(w, 'press', { x: e.x, y: e.floor }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) shoot(w, e.x + s * (e.r + i * 26), e.floor - 18, s * (330 + i * 20), 0, { life: 92 - i * 8, r: 15, look: 'steam' }); if (--e.left > 0) { go(e, 5, 34); } else go(e, 3, rage ? 96 : 130); }
    } else if (e.st === 3) { // 地面で休む（縫う好機）→ 滑る
      if (e.stT === 0) { e.atk = 'slide'; e.dir = Math.sign(p.x - e.x) || 1; tell(w, e, 58); }
    } else if (e.st === 4) { // 滑る
      e.tilt = 0; e.vx = e.dir * (rage ? 620 : 520) * Math.min(1, (150 - e.stT) / 20); e.x += e.vx * DT;
      if (e.stT % 13 === 0) shoot(w, e.x - e.dir * 50, e.floor - 20, -e.dir * 30, -70, { life: 80, r: 14, look: 'steam' });
      if (e.x < e.ax1 + 74 || e.x > e.ax2 - 74 || e.stT === 0) { e.x = clamp(e.x, e.ax1 + 74, e.ax2 - 74); e.vx = 0; go(e, 0, rage ? 90 : 130); ev(w, 'thud', { x: e.x, y: e.y }); }
      if (Math.abs(p.x - e.x) < e.r + 8 && p.y > e.y - e.r * 0.5) hurtPlayer(w, e.x, 'iron');
    } else { e.y -= 7.5; e.x += clamp(p.x - e.x, -4.6, 4.6); if (e.stT === 0) { e.atk = 'drop'; tell(w, e, 34); } }
  },

  // 裁ちばさみ：糸を切る横の一線・床を裂く突き刺し・まち針
  shears(w, e, rage) {
    const p = w.p; const mid = (e.ax1 + e.ax2) / 2;
    if (e.st === 0) {
      const side = p.x < mid ? 1 : -1; drift(e, mid + side * (e.ax2 - e.ax1) * 0.3, e.floor - 300 + Math.sin(e.t * 0.03) * 26, 330, 0.035); e.dir = Math.sign(p.x - e.x) || 1; e.ang = e.dir > 0 ? 0.35 : Math.PI - 0.35;
      if (e.stT === 0) {
        if (mates(w, e) < 2 && e.seq % 2 === 0) { const ks = ['hedge', 'beetle', 'dust', 'snip', 'moth']; for (let i = 0; i < 2; i++) call(w, e, ks[Math.floor(rand(w) * 5)], clamp(e.x + (i ? -130 : 0) * side, e.ax1 + 70, e.ax2 - 70), e.floor - 210); }
        e.atk = ['cut', 'stab', 'pins', 'stab'][e.seq++ % 4]; if (e.atk === 'cut') { e.cy = clamp(p.y, e.floor - 330, e.floor - 30); e.side = e.x > mid ? 1 : -1; } tell(w, e, e.atk === 'cut' ? (rage ? 78 : 96) : 66);
      }
    } else if (e.st === 1) {
      if (e.atk === 'cut') { const tx = e.side > 0 ? e.ax2 - 50 : e.ax1 + 50; e.x += (tx - e.x) * 0.08; e.y += (e.cy - e.y) * 0.1; e.ang = e.side > 0 ? Math.PI : 0; e.dir = -e.side; if (e.stT === 0) { go(e, 2, 90); ev(w, 'lunge', { x: e.x, y: e.y }); } } else if (e.atk === 'stab') { e.x += clamp(p.x - e.x, -5, 5) * (e.stT > 14 ? 1 : 0); e.y += (e.floor - 330 - e.y) * 0.08; e.ang = Math.PI / 2; if (e.stT === 0) { go(e, 3, 120); e.vy = 600; } } else { e.x += (mid - e.x) * 0.06; e.y += (e.floor - 250 - e.y) * 0.06; if (e.stT === 0) go(e, 5, 130); }
    } else if (e.st === 2) { // 横に切る
      const x0 = e.x; e.x -= e.side * 2100 * DT; e.vx = -e.side * 2100;
      for (let i = 0; i < w.thread.length; i++) { const a = byId(w, w.thread[i]); const b = i + 1 < w.thread.length ? byId(w, w.thread[i + 1]) : p; if (!a || (a.y - e.cy) * (b.y - e.cy) > 0) continue; const x = a.x + ((b.x - a.x) * (e.cy - a.y)) / (b.y - a.y || 1); if ((x - x0) * (x - e.x) <= 0) { cutThread(w, x, e.cy); break; } }
      touch(w, e, e.r * 0.8);
      if (e.x < e.ax1 + 50 || e.x > e.ax2 - 50) { e.x = clamp(e.x, e.ax1 + 50, e.ax2 - 50); e.vx = 0; ev(w, 'snip', { x: e.x, y: e.y }); if (rage && e.left !== 1) { e.left = 1; e.side = -e.side; e.cy = clamp(p.y, e.floor - 330, e.floor - 30); e.atk = 'cut'; tell(w, e, 60); } else { e.left = 0; go(e, 0, 130); } }
    } else if (e.st === 3) { // 突き刺す
      e.vy = Math.min(1700, e.vy + 9000 * DT); e.y += e.vy * DT; touch(w, e, e.r * 0.72);
      if (e.y >= e.floor - 42) { e.y = e.floor - 42; e.vy = 0; go(e, 4, rage ? 110 : 150); rip(w, e); ev(w, 'thud', { x: e.x, y: e.floor }); }
    } else if (e.st === 4) { if (e.stT === 0) go(e, 0, rage ? 70 : 120); } else { // 回って、まち針を飛ばす
      e.ang += 0.12; if (e.stT % (rage ? 40 : 56) === 0) { const a0 = rand(w) * 6.28; for (let i = 0; i < 8; i++) { const a = a0 + (i / 8) * Math.PI * 2; shoot(w, e.x, e.y, Math.cos(a) * 250, Math.sin(a) * 250, { life: 300, r: 8, look: 'pin' }); } ev(w, 'snip', { x: e.x, y: e.y }); }
      touch(w, e, e.r * 0.72); if (e.stT === 0) go(e, 0, 130);
    }
  },
};

function rip(w, e) { // 刺さった所の布が裂ける。穴を縫って引けば、また閉じる
  for (const t of w.map.tears) if (t.pre && w.flags.tears.includes(t.id) && Math.abs(t.x - e.x) < t.w / 2 + 20) { w.flags.tears = w.flags.tears.filter((q) => q !== t.id); for (const i of t.movers) w.movers[i].go = 0; ev(w, 'rip', { x: t.x, y: t.y }); }
}
export function closePre(w) { for (const t of w.map.tears) if (t.pre) { if (!w.flags.tears.includes(t.id)) w.flags.tears.push(t.id); for (const i of t.movers) { const m = w.movers[i]; m.go = 1; m.k = 1; m.ox = m.def.to[0]; m.oy = m.def.to[1]; } } }

function body(w, e) { // 胴：前の節を、同じ間でついて行く
  const s = w.ents.filter((q) => q.owner === e.id && !q.dead).sort((a, b) => a.n - b.n); let a = e;
  for (const q of s) {
    q.t++; q.hide = e.hide || (e.st === 2 && (q.x < e.ax1 - 60 || q.x > e.ax2 + 60)) ? 1 : 0;
    if (!q.pulled) { const dx = q.x - a.x; const dy = q.y - a.y; const l = Math.hypot(dx, dy) || 1; const D = a === e ? 46 : 40; const nx = a.x + (dx / l) * D; const ny = a.y + (dy / l) * D; const k = l > 90 ? 0.12 : 1; q.x += (nx - q.x) * k; q.y += (ny - q.y) * k; q.ang = Math.atan2(a.y - q.y, a.x - q.x); if (!q.hide && e.daze === 0) touch(w, q, q.r * 0.5); }
    a = q;
  }
}
export { LV };
