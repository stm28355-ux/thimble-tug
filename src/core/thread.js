// 縫う・引く。決まりは1つ：引くと、軽い物が一番重い物へ飛ぶ。
import { F, DT } from './feel.js';
import { K } from './kinds.js';
import { distToSeg } from './geom.js';
import { bossHit } from './boss.js';

export const maxStitch = (w) => F.maxStitch + (w.up.thread || 0);
export const byId = (w, id) => w.ents.find((e) => e.id === id);
export const threadCount = (w, id) => { let n = 0; for (const q of w.thread) if (q === id) n++; return n; };
export const dupMax = (w, e) => (e.boss ? 1 + (K[e.k].dup || 0) : 1) + (e.foe && w.up.double ? 1 : 0);
export const canStitch = (w, e) => !e.dead && !e.shot && !e.pulled && !(e.gone > 0) && !e.hide && !(e.nosew > 0);

export function ev(w, k, o) { if (!w.quiet) w.ev.push({ k, ...o }); }

export function stitch(w, e) {
  if (threadCount(w, e.id) >= dupMax(w, e)) return false;
  if (w.thread.length >= maxStitch(w)) { if (w.fullT <= 0) { ev(w, 'full', { x: e.x, y: e.y }); w.fullT = 30; } return false; }
  w.thread.push(e.id);
  w.stat.stitch++;
  if (w.log) w.log.push(['縫う', e.k]);
  ev(w, 'stitch', { x: e.x, y: e.y, n: w.thread.length, kind: e.k });
  return true;
}

export function cutThread(w, x, y, why = 'cut') {
  if (!w.thread.length) return;
  ev(w, why, { x, y, ids: w.thread.slice() });
  w.thread = [];
}

// 引いた時に何が起きるかを、引く前に言う（画面の見込みとボットが使う。引く側も同じ関数を使う）
export function planPull(w) {
  if (!w.thread.length) return null;
  const ids = [...new Set(w.thread)];
  const es = ids.map((id) => byId(w, id)).filter((e) => e && !e.dead);
  if (!es.length) return null;
  const n = w.thread.length;
  let heavy = null;
  for (const e of es) if (!heavy || e.w >= heavy.w || e.fixed) if (!(heavy?.fixed && !e.fixed)) heavy = e;
  const tears = w.map.tears.filter((t) => !w.flags.tears.includes(t.id) && t.eyelets.every((id) => ids.includes(id)));
  const items = es.filter((e) => e !== heavy && !e.fixed);
  let mult = 1;
  let W = 0;
  for (const e of es) { W += e.w; if (K[e.k].mult) mult *= K[e.k].mult; }
  let mode = 'heavy';
  if (!items.length) mode = heavy.fixed ? (tears.length ? 'close' : 'swing') : heavy.w < F.selfW ? 'me' : 'kick';
  if (mode === 'kick') W = F.selfW;
  return { mode, n, W, mult, heavy, items, tears, P: n * W * mult + 2 };
}

const es2 = (w) => [...new Set(w.thread.map((id) => byId(w, id)?.k).filter((k) => ['popo', 'hedge', 'bell'].includes(k)))].sort();

export function startPull(w) {
  const p = w.p;
  const plan = planPull(w);
  if (!plan) { w.thread = []; ev(w, 'empty', { x: p.x, y: p.y }); return false; }
  const { mode, n, W, mult, heavy, items } = plan;
  for (const t of plan.tears) closeTear(w, t);
  w.stat.pull++;
  ev(w, 'pull', { x: p.x, y: p.y, n, mode, ids: w.thread.slice(), tx: heavy.x, ty: heavy.y });
  if (w.log) w.log.push(['引く', mode, heavy.k, es2(w).join('+'), n, plan.P]);
  const back = w.thread;
  w.thread = [];
  p.dashes = 1;
  if (mode === 'close') { p.vy = Math.min(p.vy, -260); return true; }
  if (mode === 'swing' || mode === 'kick') {
    const d = Math.hypot(heavy.x - p.x, heavy.y - p.y) || 1;
    const v = Math.max(F.reelMin, Math.min(F.reelMax, F.reelMin + (d - 150) * F.reelK));
    p.reel = { id: heavy.id, v, t: 0, hit: mode === 'kick' ? { n, W, mult } : null, dx: (heavy.x - p.x) / d, dy: (heavy.y - p.y) / d, left: d };
    p.dash = null; p.ground = false; p.hover = 0;
    return true;
  }
  const list = mode === 'me' ? [heavy] : items;
  w.pull = { t: 0, me: mode === 'me', heavy: heavy.id, n, W, mult, dist: 0, back,
    items: list.map((e) => { e.pulled = true; return { id: e.id, x: e.x, y: e.y }; }) };
  if (!p.ground) { p.vy = Math.min(p.vy, -330); p.hover = 20; }
  return true;
}

export function stepPull(w) {
  const q = w.pull;
  if (!q) return;
  q.t++;
  const p = w.p;
  const T = F.pullT;
  const k = Math.min(1, q.t / T);
  const e3 = k * k * (0.4 + 0.6 * k);
  const h = byId(w, q.heavy);
  if (!q.me && (!h || h.dead)) { for (const it of q.items) { const e = byId(w, it.id); if (e) e.pulled = false; } w.pull = null; return; }
  const tx = q.me ? p.x + p.face * 26 : h.x; const ty = q.me ? p.y - 4 : h.y;
  const rad = F.sweep * (w.up.magnet ? 2.6 : 1);
  for (const it of q.items) {
    const e = byId(w, it.id);
    if (!e) continue;
    const ox = e.x; const oy = e.y;
    e.x = it.x + (tx - it.x) * e3; e.y = it.y + (ty - it.y) * e3;
    q.dist += Math.hypot(e.x - ox, e.y - oy);
    e.vx = (e.x - ox) / DT; e.vy = (e.y - oy) / DT;
    // 飛んでいく途中で触れた敵を巻き込む
    for (const o of w.ents) {
      if (!o.foe || o.dead || o.pulled || o.boss || o.part || o.id === q.heavy || o.hide) continue;
      if (Math.abs(o.x - e.x) > 220 || Math.abs(o.y - e.y) > 220) continue;
      if (distToSeg(o.x, o.y, ox, oy, e.x, e.y) > rad + o.r * 0.6) continue;
      o.pulled = true;
      q.n++; q.W += o.w; if (K[o.k].mult) q.mult *= K[o.k].mult;
      q.items.push({ id: o.id, x: o.x - (tx - o.x) * e3 / Math.max(0.05, 1 - e3), y: o.y - (ty - o.y) * e3 / Math.max(0.05, 1 - e3) });
      ev(w, 'snag', { x: o.x, y: o.y, n: q.n });
    }
  }
  if (q.t < T) return;
  w.pull = null;
  const far = w.up.far ? 1 + q.dist / 700 : 1;
  const P = Math.round(q.n * q.W * q.mult * far) + 2;
  const hits = q.items.map((it) => byId(w, it.id)).filter(Boolean);
  if (h && !q.me) hits.push(h);
  impact(w, tx, ty, P, hits, q);
}

export function impact(w, x, y, P, hits, q) {
  w.stat.best = Math.max(w.stat.best, P);
  w.stat.bestN = Math.max(w.stat.bestN, q.n);
  w.stop = Math.min(16, 5 + Math.round(Math.log2(P + 1)));
  let kills = 0;
  let bells = w.up.bell ? 1 : 0;
  ev(w, 'impact', { x, y, P, n: q.n, W: q.W, mult: q.mult, foes: hits.filter((e) => e.foe).length });
  let i = 0;
  const tot = hits.length;
  for (const e of hits) {
    e.pulled = false;
    if (e.k === 'bell') { bells++; ev(w, 'ring', { x: e.x, y: e.y }); }
    if (e.prop) { if (e.id !== q.heavy || e.k !== 'weight') { e.gone = K[e.k].back * 120; } else e.sway = 1; continue; }
    if (e.fixed) continue;
    const a = tot > 1 ? (i++ / tot) * Math.PI * 2 : -Math.PI / 2;
    if (hurtFoe(w, e, P, true)) kills++;
    else if (!e.boss && !e.part) { e.stun = 100; if (e.id !== q.heavy) { e.vx = Math.cos(a) * 240; e.vy = -260 + Math.sin(a) * 80; } }
  }
  if (bells) {
    const R = 290 + 60 * bells;
    for (const o of w.ents) {
      if (!o.foe || o.dead || hits.includes(o) || o.hide || Math.hypot(o.x - x, o.y - y) > R + o.r) continue;
      if (hurtFoe(w, o, Math.ceil(P * 0.5 * bells))) kills++;
    }
    ev(w, 'wave', { x, y, R });
  }
  if (kills >= 3 && w.p.hp < w.p.maxHp) { w.p.hp++; ev(w, 'heal', { x: w.p.x, y: w.p.y }); }
  if (w.up.echo) for (const e of hits) if (!e.dead && !e.fixed && !(e.gone > 0) && w.thread.length < 2 && !w.thread.includes(e.id)) w.thread.push(e.id);
  w.score += P * Math.max(1, kills);
  if (kills > w.stat.bestKill) w.stat.bestKill = kills;
}

// 敵に威力を当てる。倒したら true
export function hurtFoe(w, e, P, near = false) {
  if (e.part) { const b = byId(w, e.owner); return b ? hurtFoe(w, b, P, near) : false; }
  if (e.shield > 0) { ev(w, 'dmg', { x: e.x, y: e.y - e.r, P: 0 }); return false; }
  if (e.boss) { if (e.hitT > 0 && e.hitP >= P) return false; P -= e.hitT > 0 ? e.hitP : 0; e.hitP = (e.hitT > 0 ? e.hitP : 0) + P; e.hitT = 14; }
  if (e.boss && P > 0) bossHit(w, e, P);
  w.stat.dmg += Math.min(P, e.hp);
  e.hp -= P;
  e.flash = 14;
  ev(w, 'dmg', { x: e.x, y: e.y - e.r, P, near });
  if (e.hp > 0) return false;
  e.hp = 0;
  e.dead = true;
  w.stat.kill++;
  ev(w, 'pop', { x: e.x, y: e.y, kind: e.k, r: e.r });
  return true;
}

export function closeTear(w, t) {
  w.flags.tears.push(t.id);
  w.stat.tear++;
  for (const i of t.movers) w.movers[i].go = 1;
  ev(w, 'close', { x: t.x, y: t.y, id: t.id });
}
