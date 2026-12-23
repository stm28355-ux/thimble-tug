// 世界の状態と、1刻みの進め方。乱数は種つき、時刻は刻みの数だけ。同じ入力なら必ず同じ結果になる。
import { F, HZ } from './feel.js';
import { K, LV } from './kinds.js';
import { readInput, stepPlayer, fallOut, hurtPlayer } from './player.js';
import { stepPull, ev, byId, cutThread, maxStitch } from './thread.js';
import { stepFoe } from './foes.js';
import { stepDry } from './dry.js';
import { stepBoss, bossStart, closePre } from './boss.js';

export const IDLE = Object.freeze({ x: 0, y: 0, a: -1, j: 0, d: 0, p: 0 });
export const BASE_HP = 5;

export function makeEnt(w, s) {
  const k = K[s.k];
  const hp = s.hp ?? Math.round((k.hp || 0) * (k.boss ? 1 : LV[s.lv || 0]));
  return { id: s.id ?? `n${++w.nid}`, k: s.k, x: s.x, y: s.y, hx: s.x, hy: s.y, vx: 0, vy: 0, r: k.r, w: k.w, hp, mhp: hp,
    foe: k.foe || 0, prop: k.prop || 0, fixed: k.fixed || 0, boss: k.boss || 0, part: k.part || 0, shot: k.shot || 0, fly: k.fly || 0,
    lv: s.lv || 0, t: s.t ?? 0, st: 0, stT: 0, dir: s.dir ?? -1, range: s.range ?? 160, stun: 0, gone: 0, flash: 0, sway: 0,
    pulled: false, dead: false, ground: false, tear: s.tear, wave: s.wave, owner: s.owner, n: s.n ?? 0, ...(s.k === 'pulley' ? { dx: s.dx ?? 200, dy: s.dy ?? 0, per: s.per ?? 420, ph: s.ph ?? 0 } : {}) };
}

export const FLAGS0 = () => ({ tears: [], arenas: [], waps: [], cp: 0, bosses: [], end: false });

export function newWorld(map, { seed = 1, flags = FLAGS0(), up = null, at = null, hp = null } = {}) {
  const w = {
    map, seed, t: 0, real: 0, rate: 1, acc: 0, stop: 0, slowT: 0, slowR: 1, fullT: 0, nid: 0,
    flags: { ...FLAGS0(), ...structuredClone(flags) }, up: {}, thread: [], pull: null, ents: [], movers: [], arena: null, score: 0,
    last: IDLE, ev: [], quiet: false, god: false, camx: 0,
    stat: { stitch: 0, pull: 0, kill: 0, hurt: 0, fall: 0, dash: 0, tear: 0, best: 0, bestN: 0, bestKill: 0, death: 0, dmg: 0 },
  };
  for (const id of w.flags.waps) { const q = map.waps.find((x) => x.id === id); if (q) w.up[q.k] = (w.up[q.k] || 0) + 1; }
  if (up) for (const k in up) w.up[k] = up[k];
  w.up.thread = (w.up.thread || 0) + w.flags.bosses.length;
  const c = at ?? map.cps[w.flags.cp] ?? map.cps[0];
  const maxHp = BASE_HP + (w.up.cotton || 0);
  w.p = { x: c.x, y: c.y - F.r - 2, px: c.x, py: c.y, vx: 0, vy: 0, r: F.r, face: 1, ground: false, gx: 0, gy: -1, gone: false, on: null, carryX: 0, carryY: 0, mat: '',
    coy: 0, jbuf: 0, jheld: false, jumping: false, dbuf: 0, pbuf: 0, dashes: 1, dash: null, aim: 0, reel: null, hover: 0, gliding: false,
    inv: 0, hurt: 0, hp: hp ?? maxHp, maxHp, dead: 0, sx: c.x, sy: c.y - F.r - 2, drop: 0 };
  map.movers.forEach((def, i) => {
    const m = { i, def, box: def.box, ox: def.from[0], oy: def.from[1], vx: 0, vy: 0, go: 0, k: 0, off: false };
    if (def.tear && w.flags.tears.includes(def.tear)) { m.k = 1; m.go = 1; m.ox = def.to[0]; m.oy = def.to[1]; }
    w.movers.push(m);
  });
  closePre(w);
  spawnAll(w);
  return w;
}

export function spawnAll(w) {
  w.ents = w.map.spawns.map((s) => makeEnt(w, s));
}

// 世界を写す（ボットが先を試すため）。地図は写さず、動く物だけ
export function cloneWorld(w, R = 1500) {
  const o = { ...w, ev: [], quiet: true, log: null };
  o.flags = { ...w.flags, tears: w.flags.tears.slice(), arenas: w.flags.arenas.slice(), waps: w.flags.waps.slice(), bosses: w.flags.bosses.slice() };
  o.thread = w.thread.slice();
  o.p = { ...w.p, dash: w.p.dash && { ...w.p.dash }, reel: w.p.reel && { ...w.p.reel } };
  o.pull = w.pull && { ...w.pull, items: w.pull.items.map((q) => ({ ...q })) };
  const px = w.p.x;
  o.ents = [];
  for (const e of w.ents) if ((e.x > px - R && e.x < px + R) || e.boss || w.thread.includes(e.id)) o.ents.push({ ...e });
  o.movers = w.movers.map((m) => ({ ...m }));
  o.stat = { ...w.stat };
  o.arena = w.arena && { ...w.arena };
  o.up = w.up;
  if (w.arcade) o.arcade = { ...w.arcade, left: 0 };
  return o;
}

// 本当の時間の1刻み（1/120秒）。狙っている間・ぶつかった時は、世界の時間だけがゆっくりになる
export function tick(w, inp) {
  w.real++;
  readInput(w, inp);
  let goal = 1;
  if (w.stop > 0) { w.stop--; w.rate = 0; return; }
  if (w.arcade) stepDry(w);
  if (w.p.aim > 0) goal = F.aimRate;
  else if (w.slowT > 0) { w.slowT--; goal = w.slowR; }
  w.rate = goal < w.rate ? goal : Math.min(goal, w.rate + 0.12);
  w.acc += w.rate;
  if (w.fullT > 0) w.fullT--;
  while (w.acc >= 1) { w.acc -= 1; step(w); if (w.stop > 0) { w.acc = 0; break; } }
}

export function step(w) {
  w.t++;
  const p = w.p;
  if (p.dead > 0) { p.dead--; if (p.dead === 0) respawn(w); }
  stepMovers(w);
  stepPlayer(w);
  if (w.arena) p.x = Math.max(w.arena.def.x1 + 58, Math.min(w.arena.def.x2 - 58, p.x)); // 囲いの外へ出さない（落ちて戻る時も）
  stepPull(w);
  for (let i = 0; i < w.ents.length; i++) {
    const e = w.ents[i];
    if (e.dead) continue;
    e.px = e.x; e.py = e.y;
    if (!e.boss && !e.part && (Math.abs(e.x - p.x) > 1300 || Math.abs(e.y - p.y) > 1100) && !w.thread.includes(e.id)) continue;
    if (e.flash > 0) e.flash--; if (e.born > 0) e.born--;
    if (e.boss) { if (e.hitT > 0) e.hitT--; stepBoss(w, e); } else stepFoe(w, e);
  }
  if (w.t % 60 === 0) w.ents = w.ents.filter((e) => !e.dead);
  // 糸：遠すぎると切れる
  if (w.thread.length) {
    const e = byId(w, w.thread[w.thread.length - 1]);
    if (!e || e.dead) w.thread = w.thread.filter((id) => { const q = byId(w, id); return q && !q.dead; });
    else if (Math.hypot(e.x - p.x, e.y - p.y) > F.snap) cutThread(w, (e.x + p.x) / 2, (e.y + p.y) / 2, 'snap');
  }
  if (!p.dead) {
    if (p.y > voidAt(w.map, p.x)) fallOut(w);
    stepPlaces(w);
  }
}

export function voidAt(map, x) {
  for (const v of map.voids) if (x >= v.x1 && x < v.x2) return v.y;
  return map.voidY;
}

function stepMovers(w) {
  for (const m of w.movers) {
    const d = m.def; const ox = m.ox; const oy = m.oy;
    if (d.per) { // 行ったり来たりする床
      const k = 0.5 - 0.5 * Math.cos((((w.t + (d.ph || 0)) % d.per) / d.per) * Math.PI * 2);
      m.ox = d.from[0] + (d.to[0] - d.from[0]) * k; m.oy = d.from[1] + (d.to[1] - d.from[1]) * k;
    } else if (d.press) { // 落ちてくるアイロン：待つ → ふるえる → 落ちる → 上がる
      const q = d.press; const t = (w.t + (d.ph || 0)) % q.per;
      let k = 0;
      if (t < q.wait) k = 0; else if (t < q.wait + q.fall) k = ((t - q.wait) / q.fall) ** 2; else if (t < q.wait + q.fall + q.stay) k = 1; else k = Math.max(0, 1 - (t - q.wait - q.fall - q.stay) / q.rise);
      m.shake = t > q.wait - 66 && t < q.wait;
      if (t === q.wait + q.fall && Math.abs(w.p.x - (d.box[0] + d.box[2]) / 2) < 900) ev(w, 'press', { x: (d.box[0] + d.box[2]) / 2 + m.ox, y: d.box[3] + d.to[1] });
      m.ox = d.from[0] + (d.to[0] - d.from[0]) * k; m.oy = d.from[1] + (d.to[1] - d.from[1]) * k;
    } else if (d.crumble) { // 乗ると切れて落ち、しばらくして戻る
      if (m.ct > 0) { m.ct++; m.shake = m.ct < 62; if (m.ct >= 62) m.oy = Math.min(900, ((m.ct - 62) ** 2) * 0.09); if (m.ct === 62) ev(w, 'tear', { x: (d.box[0] + d.box[2]) / 2, y: d.box[1] }); m.off = m.ct > 110; if (m.ct > 330) { m.ct = 0; m.oy = 0; m.off = false; m.shake = false; } } else if (w.p.on === m.i && w.p.ground) m.ct = 1;
    } else if (m.go !== m.k) {
      m.k = m.go > m.k ? Math.min(m.go, m.k + 1 / (d.dur || 70)) : Math.max(m.go, m.k - 1 / (d.dur || 70));
      const k = m.k * m.k * (3 - 2 * m.k);
      m.ox = d.from[0] + (d.to[0] - d.from[0]) * k; m.oy = d.from[1] + (d.to[1] - d.from[1]) * k;
    }
    if (d.kind === 'patch') m.off = m.k === 0; // 開いた破れ目の布は、しまっておく
    m.vx = m.ox - ox; m.vy = m.oy - oy;
  }
}

function respawn(w) {
  w.stat.death++;
  const p = w.p;
  const c = w.arcade ? w.arcade.at : w.map.cps[w.flags.cp];
  Object.assign(p, { x: c.x, y: c.y - F.r - 2, vx: 0, vy: 0, hp: p.maxHp, inv: F.inv, hurt: 0, ground: false, dash: null, reel: null, aim: 0, sx: c.x, sy: c.y - F.r - 2, dashes: 1, on: null });
  p.px = p.x; p.py = p.y;
  w.thread = []; w.pull = null;
  if (w.arena) { gates(w, w.arena.def, 0); w.arena = null; }
  closePre(w);
  spawnAll(w);
  ev(w, 'respawn', { x: p.x, y: p.y });
}

const gates = (w, a, on) => { for (const i of a.gates) w.movers[i].go = on; };

// 場所の仕掛け：糸巻き（やり直しの所）・ワッペン・囲いの戦い
function stepPlaces(w) {
  const p = w.p;
  w.map.cps.forEach((c, i) => {
    if (i > w.flags.cp && !w.arena && Math.abs(p.x - c.x) < 46 && p.y < c.y + 20 && p.y > c.y - 170) {
      w.flags.cp = i;
      if (p.hp < p.maxHp) p.hp = p.maxHp;
      ev(w, 'cp', { x: c.x, y: c.y, i });
    }
  });
  for (const q of w.map.waps) {
    if (w.flags.waps.includes(q.id) || Math.hypot(q.x - p.x, q.y - p.y) > 44) continue;
    w.flags.waps.push(q.id);
    w.up[q.k] = (w.up[q.k] || 0) + 1;
    if (q.k === 'cotton') { p.maxHp++; p.hp = p.maxHp; }
    ev(w, 'wap', { x: q.x, y: q.y, kind: q.k });
  }
  const a = w.arena;
  if (!a) {
    for (const d of w.map.arenas) {
      if (w.flags.arenas.includes(d.id) || p.x < d.x1 + 90 || p.x > d.x2 - 90 || p.y < d.y1 || p.y > d.y2) continue;
      w.arena = { def: d, n: -1, wait: 80 };
      gates(w, d, 1);
      for (const e of w.ents) if (e.foe && !e.dead && e.x > d.x1 - 700 && e.x < d.x2 + 700) { e.dead = true; ev(w, 'pop', { x: e.x, y: e.y, kind: e.k, r: e.r }); } // 前からいた敵は消える
      ev(w, 'arena', { id: d.id, boss: d.boss });
      break;
    }
    return;
  }
  if (a.wait > 0) { a.wait--; if (a.wait === 0) nextWave(w); return; }
  const left = a.boss ? w.ents.some((e) => e.boss && !e.dead) : w.ents.some((e) => e.wave === a.def.id && !e.dead);
  if (left) return;
  if (a.n + 1 < a.def.waves.length) { a.wait = 70; return; }
  w.flags.arenas.push(a.def.id);
  gates(w, a.def, 0);
  if (a.def.boss) {
    w.flags.bosses.push(a.def.boss);
    w.up.thread = (w.up.thread || 0) + 1;
    for (const e of w.ents) if (e.wave === a.def.id || e.shot || e.part) { if (!e.dead) { e.dead = true; ev(w, 'pop', { x: e.x, y: e.y, kind: e.k, r: e.r }); } }
    closePre(w);
    if (a.def.last) w.flags.end = true;
  }
  ev(w, 'clear', { id: a.def.id, boss: a.def.boss, last: a.def.last });
  w.arena = null;
}

function nextWave(w) {
  const a = w.arena;
  a.n++;
  for (const s of a.def.waves[a.n]) {
    const e = makeEnt(w, { ...s, lv: s.lv ?? a.def.lv, wave: a.def.id });
    e.born = 40; e.stun = 40;
    w.ents.push(e);
    ev(w, 'born', { x: e.x, y: e.y, r: e.r });
    if (e.boss) { a.boss = e.id; bossStart(w, e, a.def); }
  }
}

export { hurtPlayer, maxStitch };
export const secs = (n) => n / HZ;
