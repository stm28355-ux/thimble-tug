// 人のつもりのボット。画面に見えている物から「次の約1秒」をいくつか頭の中で試し、一番よさそうな動きを選ぶ。
// 人らしさ：決めてから指が動くまでの遅れ（lag）・押す時のずれ（jit）・狙いのずれ（aim）・うっかり（slip）。
import { F } from './feel.js';
import { cloneWorld, tick, IDLE } from './world.js';
import { byId, planPull, threadCount, canStitch, maxStitch } from './thread.js';
import { dropTo, blocked } from './geom.js';
import { rand } from './rng.js';

export const SKILL = {
  // lag・jit は 1/120秒の数、aim は度
  good: { name: '慣れた人', lag: 20, jit: 3, aim: 3, slip: 0.02, miss: 0.03, every: 14, hold: 14 },
  mid: { name: 'ふつうの人', lag: 28, jit: 6, aim: 7, slip: 0.07, miss: 0.12, every: 20, hold: 30 },
  low: { name: '苦手な人', lag: 40, jit: 11, aim: 12, slip: 0.16, miss: 0.26, every: 30, hold: 55 },
};

const C = 32;
// 目当てまでの道のり（空いている所をたどった長さ）
export class Field {
  constructor(map, gx, gy, back = 3000, ahead = 1200) {
    this.x0 = Math.floor((gx - back) / C); this.x1 = Math.floor((gx + ahead) / C);
    this.y0 = Math.floor((gy - 1500) / C); this.y1 = Math.floor((gy + 1100) / C);
    const W = this.W = this.x1 - this.x0 + 1; const H = this.H = this.y1 - this.y0 + 1;
    const solid = new Uint8Array(W * H);
    for (const q of map.polys) {
      if (q.kind === 'ribbon') continue;
      const [a, b, c, d] = q.box;
      const i0 = Math.max(0, Math.floor(a / C) - this.x0); const i1 = Math.min(W - 1, Math.floor(c / C) - this.x0);
      const j0 = Math.max(0, Math.floor(b / C) - this.y0); const j1 = Math.min(H - 1, Math.floor(d / C) - this.y0);
      for (let j = j0; j <= j1; j++) {
        const y = (j + this.y0 + 0.5) * C;
        const xs = [];
        for (let k = 0; k < q.pts.length; k++) {
          const [x1, y1] = q.pts[k]; const [x2, y2] = q.pts[(k + 1) % q.pts.length];
          if ((y1 <= y) !== (y2 <= y)) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
        }
        xs.sort((m, n) => m - n);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(i0, Math.floor(xs[k] / C) - this.x0); i <= i1; i++) { const x = (i + this.x0 + 0.5) * C; if (x > xs[k + 1]) break; if (x >= xs[k]) solid[j * W + i] = 1; }
      }
    }
    // 地面から離れるほど、通るのに手間がかかる
    const cost = new Float32Array(W * H);
    for (let i = 0; i < W; i++) { let h = 14; for (let j = H - 1; j >= 0; j--) { if (solid[j * W + i]) { h = 0; cost[j * W + i] = 0; } else { h++; cost[j * W + i] = h <= 5 ? 1 : h <= 10 ? 1.5 : 2.2; } } }
    for (const q of map.polys) if (q.kind === 'ribbon') for (let x = q.box[0]; x <= q.box[2]; x += C) { const i = Math.floor(x / C) - this.x0; const j = Math.floor(q.box[1] / C) - this.y0; for (let m = 1; m < 6; m++) if (i >= 0 && i < W && j - m >= 0 && j - m < H && cost[(j - m) * W + i]) cost[(j - m) * W + i] = 1; }
    const D = this.D = new Float64Array(W * H).fill(1e9);
    const gi = Math.floor(gx / C) - this.x0; const gj = Math.floor(gy / C) - this.y0;
    const heap = [[0, gj * W + gi]];
    D[gj * W + gi] = 0;
    const up = (i) => { while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const down = () => { let i = 0; for (;;) { let m = i; const l = 2 * i + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } };
    while (heap.length) {
      const [d, c] = heap[0];
      const lastH = heap.pop(); if (heap.length) { heap[0] = lastH; down(); }
      if (d > D[c]) continue;
      const i = c % W; const j = (c / W) | 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if (!a && !b) continue;
        const x = i + a; const y = j + b;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const k = y * W + x;
        if (!cost[k] || (a && b && (!cost[j * W + x] || !cost[y * W + i]))) continue;
        const nd = d + (a && b ? 1.414 : 1) * C * cost[k];
        if (nd < D[k]) { D[k] = nd; heap.push([nd, k]); up(heap.length - 1); }
      }
    }
  }

  at(x, y) {
    let best = 1e9;
    const i = Math.floor(x / C) - this.x0; const j = Math.floor(y / C) - this.y0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const m = i + a; const n = j + b;
      if (m < 0 || n < 0 || m >= this.W || n >= this.H) continue;
      const d = this.D[n * this.W + m];
      if (d < 1e8) { const v = d + Math.hypot((m + this.x0 + 0.5) * C - x, (n + this.y0 + 0.5) * C - y); if (v < best) best = v; }
    }
    return best;
  }
}

const angOf = (dx, dy) => ((Math.round((Math.atan2(dy, dx) / (Math.PI * 2)) * 256) % 256) + 256) % 256;

export class Bot {
  constructor(w, { skill = 'mid', seed = 1, to = null } = {}) {
    this.k = typeof skill === 'string' ? SKILL[skill] : skill;
    this.rng = { seed: seed * 7919 + 13 };
    this.to = to; this.fields = new Map(); this.queue = []; this.goals = this.route(w.map); this.next = 0; this.why = '';
    this.count = {};
  }

  route(map) { // 左から右へ：破れ目・囲い・糸巻き・場所の終わり
    const g = [];
    for (const t of map.tears) if (!t.pre) g.push({ x: Math.min(...t.eyelets.map((id) => map.spawns.find((s) => s.id === id).x)), t: 'tear', q: t });
    for (const a of map.arenas) g.push({ x: a.x1 + 130, y: a.floor - 30, t: 'arena', q: a });
    map.cps.forEach((c, i) => { if (i) g.push({ x: c.x, y: c.y - 30, t: 'cp', i }); });
    for (const v of map.stops ?? []) g.push({ x: v.x, y: v.y, t: 'stop', id: v.id });
    g.sort((a, b) => a.x - b.x);
    return g;
  }

  goal(w) {
    const p = w.p;
    if (w.arena || w.arcade) return { t: 'fight', x: p.x, y: p.y };
    for (const g of this.goals) {
      if (g.t === 'tear' && (w.flags.tears.includes(g.q.id) || (g.q.kind === 'bridge' && !w.thread.length && p.x > g.q.x + g.q.w / 2 + 40) || (g.q.kind === 'bridge' && p.x > g.q.x + g.q.w / 2 + 120))) continue; // 閉じずに渡りきったら、戻らない
      if (g.t === 'arena' && w.flags.arenas.includes(g.q.id)) continue;
      if (g.t === 'cp' && w.flags.cp >= g.i) continue;
      if (g.t === 'stop' && (this.passed ??= new Set()).has(g.id)) continue;
      if (g.t === 'stop' && Math.hypot(p.x - g.x, p.y - g.y) < 90) { this.passed.add(g.id); continue; }
      if (g.t === 'tear') {
        const id = g.q.eyelets.find((e) => !threadCount(w, e));
        if (!id) return { t: 'closeit', x: p.x, y: p.y };
        const e = w.map.spawns.find((s) => s.id === id);
        return { t: 'tear', x: e.x, y: e.y, id };
      }
      return g;
    }
    return { t: 'end', x: w.map.areas.at(-1).x2 - 60, y: p.y };
  }

  field(w, g) {
    const key = `${Math.round(g.x)},${Math.round(g.y)}`;
    let f = this.fields.get(key);
    if (!f) { f = new Field(w.map, g.x, g.y); this.fields.set(key, f); if (this.fields.size > 12) this.fields.delete(this.fields.keys().next().value); }
    return f;
  }

  // いろいろな動きの案。どれも (何刻み目か) → 押し方
  options(w, g, f) {
    const p = w.p; const o = [];
    const here = f ? f.at(p.x, p.y) : 0;
    let dir = 0;
    if (f) dir = f.at(p.x + 46, p.y) <= f.at(p.x - 46, p.y) ? 1 : -1;
    if (!f) { // 戦い：まだ縫っていない一番近い敵の方
      let nd = 1e9;
      for (const e of w.ents) if (e.foe && !e.dead && !e.hide && !threadCount(w, e.id)) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < nd) { nd = d; dir = Math.sign(e.x - p.x) || 1; } }
      dir ||= 1;
    }
    const h = this.k.hold;
    o.push({ n: '走る', f: () => ({ x: dir }) }, { n: '戻る', f: () => ({ x: -dir || -1 }) }, { n: '待つ', f: () => ({}) });
    if (p.ground || p.coy > 0) {
      for (const x of [dir || 1, 0, -dir || -1]) o.push({ n: '跳ぶ', f: (t) => ({ x, j: t < 46 ? 1 : 0 }) });
      o.push({ n: '小さく跳ぶ', f: (t) => ({ x: dir, j: t < 9 ? 1 : 0 }) });
    }
    const dash = (a, wait, x, jump) => ({ n: jump ? '跳んで飛ぶ' : '飛ぶ', a, f: (t) => ({ x, j: jump && t < wait ? 1 : 0, a, d: t >= wait && t < wait + h ? 1 : 0 }) });
    const as = new Set();
    for (const e of w.ents) {
      if (!(e.foe || e.prop || e.fixed) || !canStitch(w, e) || threadCount(w, e.id) || (this.style && g.t !== 'tear' && this.no(w, e)) || (e.tear && (w.flags.tears.includes(e.tear) || g.t !== 'tear'))) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < 330 && as.size < 7) as.add(angOf(e.x + e.vx * 0.05 - p.x, e.y + e.vy * 0.05 - p.y));
    }
    if (p.dashes > 0 || p.ground || p.dash) {
      for (const a of as) o.push(dash(a, 0, 0, false));
      if (g.t !== 'fight') for (const a of dir >= 0 ? [0, 240, 224, 192] : [128, 144, 160, 192]) o.push(dash(a, 0, dir, false));
      else for (const a of [0, 128, 224, 160]) o.push(dash(a, 0, 0, false));
    }
    if (p.ground) for (const wt of [26, 48]) for (const a of g.t === 'fight' ? as : dir >= 0 ? [...as, 0, 236] : [...as, 128, 148]) o.push(dash(a, wt, dir, true));
    if (w.thread.length) o.push({ n: '引く', f: (t) => ({ p: t < 6 ? 1 : 0, x: 0 }) });
    // 続けて縫って引く（人が「これとこれ」と決めて動く形）
    if (g.t === 'tear') {
      const rest = g.set.filter((id) => !threadCount(w, id));
      if (rest.length) o.push(this.chain(rest, dir, 0), this.chain(rest, dir, 24), this.chain(rest, dir, 44));
    } else {
      const c = w.ents.filter((e) => (e.foe || e.prop || (g.t === 'fight' && e.fixed && !e.tear)) && !(this.style && this.no(w, e)) && !e.part && canStitch(w, e) && !threadCount(w, e.id) && Math.hypot(e.x - p.x, e.y - p.y) < (g.t === 'fight' ? 420 : 330))
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, 4);
      const room = (this.style === 'one' ? 1 : maxStitch(w)) - w.thread.length;
      if (room > 0) for (const a of c) {
        o.push(this.chain([a.id], dir, 0), this.chain([a.id], dir, 26));
        if (room > 1) for (const b of c) if (b !== a) { o.push(this.chain([a.id, b.id], dir, p.ground && a.y < p.y - 90 ? 22 : 0)); if (room > 2) for (const d of c) if (d !== a && d !== b) o.push(this.chain([a.id, b.id, d.id], dir, 0)); }
      }
      if (g.t !== 'fight') for (const e of w.ents) if (e.k === 'button' && !threadCount(w, e.id) && Math.hypot(e.x - p.x, e.y - p.y) < 420) { for (const wt of [0, 24, 44]) o.push(this.chain([e.id], dir, wt)); for (const D of [230, 430]) o.push(this.sling(e.id, dir, D)); }
      if (g.t !== 'fight') { const hops = w.ents.filter((e) => (e.k === 'button' || (e.foe && e.fly && !e.boss)) && canStitch(w, e) && !threadCount(w, e.id) && (e.x - p.x) * dir > -40 && (e.x - p.x) * dir < 1000 && Math.abs(e.y - p.y) < 420).sort((a, b) => (a.x - b.x) * dir).slice(0, 4).map((e) => e.id); for (const n of [1, 2, 3]) if (hops.length >= n) o.push(this.hop(hops.slice(0, n), dir, 0), this.hop(hops.slice(0, n), dir, 24)); }
    }
    this.here = here;
    return o;
  }

  // 空中の物を次々にすり抜けて、向こう岸へ渡る（引かない）
  hop(ids, dir, jump) {
    const c = this.chain(ids, dir, jump); let n = 0; const h = this.k.hold;
    return { n: '次々に飛ぶ', T: c.T + h + 60, reset: () => { c.reset(); n = 0; }, f: (t, w) => {
      if (ids.some((id) => byId(w, id) && !threadCount(w, id)) && n === 0) return c.f(t, w);
      n++; const a = dir > 0 ? 240 : 144; if (w.p.dash && n < 40) return { a, x: dir }; return n < 26 + h ? { a, d: n > 14 ? 1 : 0, x: dir } : { a, x: dir };
    } };
  }

  // 飾りボタンに糸を通し、後ろへ離れてから引いて、遠くへ飛ぶ
  sling(id, dir, D) {
    const c = this.chain([id], dir, 0); let st = 0; let n = 0;
    return { n: `離れて引く`, T: 420, reset: () => { c.reset(); st = 0; n = 0; }, f: (t, w) => {
      const p = w.p; const e = byId(w, id); if (!e) return { x: dir };
      if (st === 0) { if (!threadCount(w, id)) return c.f(t, w); st = 1; }
      if (st === 1) { if (p.ground && (e.x - p.x) * dir >= D) st = 2; else return { x: -dir }; }
      return n++ < 6 ? { p: 1 } : { x: dir };
    } };
  }

  // 1つの振り方だけで通れるかを見るための縛り：one＝1匹縫ったらすぐ引く、foes＝重りや鈴などの物を使わない
  no(w, e) { return this.style === 'one' ? w.thread.length > 0 : this.style === 'foes' ? !e.foe : false; }

  // ids を順に縫って、最後に引く。頭の中の世界を見ながら押す
  chain(ids, dir, jump) {
    const h = this.k.hold; let ph = 0; let i = 0; let a = 0;
    const reset = () => { ph = 0; i = 0; };
    return { n: `縫って引く${ids.length}`, reset, T: 90 + ids.length * (h + 34) + jump, f: (t, w) => {
      const p = w.p;
      if (t < jump) return { x: dir, j: 1 };
      while (i < ids.length && (threadCount(w, ids[i]) || !byId(w, ids[i]))) { i++; ph = 0; }
      if (i >= ids.length) { if (w.thread.length && !p.dash) return { p: ph++ % 12 < 6 ? 1 : 0, a: -1 }; return { x: dir }; }
      const e = byId(w, ids[i]);
      const j = p.jheld ? 1 : 0;
      if (ph > 0) { if (ph < h) { ph++; return { a, d: 1, j }; } ph = -26; return { a, d: 0, j }; }
      if (ph < 0) { ph++; return { a, j }; }
      if (p.dash || p.dashes < 1) return { x: p.ground ? Math.sign(e.x - p.x) : 0, j };
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > F.reach + e.r) return { x: Math.sign(e.x - p.x), j: p.ground && t % 40 > 10 ? 1 : j };
      a = angOf(e.x + e.vx * 0.05 - p.x, e.y + e.vy * 0.05 - p.y); ph = 1;
      return { a, d: 1, j };
    } };
  }

  // 頭の中の世界：ボスがいつ・何をするかは、合図が出るまで知らない。敵や飛び物を見落とすこともある
  seen(w) {
    for (const e of w.ents) if (e.boss && e.st === 0 && !(e.daze > 0)) e.stT = 999; else if (e.boss && e.daze > 0) e.daze = 999;
    w.ents = w.ents.filter((e) => e.boss || e.part || e.fixed || e.prop || w.thread.includes(e.id) || e.pulled || rand(this.rng) >= this.k.miss);
    w.seed = Math.floor(rand(this.rng) * 1e9);
    return w;
  }

  // 1つの案を頭の中で試して、点を付ける
  score(w0, opt, g, f) {
    const w = cloneWorld(w0, g.t === 'tear' ? 1300 : 900);
    const s0 = w0.stat;
    const foe0 = this.foeHp(w0);
    const T = opt.T ?? 150; opt.reset?.();
    let t = 0; let extra = 0;
    const dirAt = () => (f ? (f.at(w.p.x + 46, w.p.y) <= f.at(w.p.x - 46, w.p.y) ? 1 : -1) : 0);
    let run = 0;
    for (; t < T + 170; t++) {
      let q;
      if (t < (opt.T ? T - 40 : 60 + this.k.hold)) q = opt.f(t, w); else { if (t % 12 === 0) run = opt.n === '待つ' || g.t === 'fight' ? 0 : dirAt(); q = { x: run }; }
      tick(w, { ...IDLE, ...q });
      if (w.p.dead || w.stat.fall > s0.fall) break;
      if (t >= T && (w.p.ground || extra++ > 150)) break;
    }
    let v = 0;
    v -= (w.stat.hurt - s0.hurt) * (g.t === 'fight' ? 330 : 260);
    v -= (w.stat.fall - s0.fall) * 900;
    if (w.p.dead) v -= 1500;
    if (!w.p.ground && dropTo(w.map, w.movers, w.p.x, w.p.y, 900) >= 900) v -= 420;
    if (g.t === 'fight') {
      const foe1 = this.foeHp(w);
      if (w.stat.pull > s0.pull && (w.stat.dmg - s0.dmg) < foe1.max * 0.12 && w.stat.kill === s0.kill) v -= 40; // ほとんど効かない引き方は、もったいないと思う
      v += (w.stat.dmg - s0.dmg) * foe0.k + (w.stat.kill - s0.kill) * 130;
      const pl = planPull(w);
      if (pl) v += this.keen * Math.min(260, 24 * pl.n + (pl.items.length || pl.mode === 'kick' ? Math.min(1.1, pl.P / Math.max(1, foe1.max)) * 90 : 0));
      // 縫う相手へ近づいておく
      let near = 1e9; for (const e of w.ents) if (e.foe && !e.dead && !e.shot && !threadCount(w, e.id)) near = Math.min(near, Math.hypot(e.x - w.p.x, e.y - w.p.y));
      if (near < 1e8) v -= Math.max(0, near - 210) * 0.8;
    } else {
      const d = f.at(w.p.x, w.p.y);
      v += Math.min(900, this.here - Math.min(d, 1e5));
      if (g.t === 'tear') { v += (w.thread.filter((id) => g.set?.includes(id)).length - w0.thread.filter((id) => g.set?.includes(id)).length) * 340; }
      v += (w.flags.tears.length - w0.flags.tears.length) * 900;
      v += (w.stat.kill - s0.kill) * 40;
      const th = w.thread.length - w0.thread.length; if (th > 0 && g.t !== 'tear') v += 12 * th;
    }
    if (opt.n === '待つ') v -= 6;
    return v;
  }

  foeHp(w) { let sum = 0; let n = 0; let max = 0; for (const e of w.ents) if (e.foe && !e.part && !e.dead && Math.abs(e.x - w.p.x) < 900) { sum += e.hp; n++; max = Math.max(max, e.boss ? Math.min(e.hp, e.mhp * 0.1) : e.hp); } return { sum, n, max, k: 260 / Math.max(6, max) }; }

  decide(w) {
    const g = this.goal(w);
    if (g.t === 'closeit') return { n: '引く', f: (t) => ({ p: t < 6 ? 1 : 0 }) };
    if (g.t === 'tear') g.set = this.goals.find((q) => q.t === 'tear' && q.q.eyelets.includes(g.id)).q.eyelets;
    // 破れ目を縫う前に、糸に余計な物が通っていたら引いて空ける
    if (g.t === 'tear' && w.thread.length && w.thread.length + g.set.filter((id) => !threadCount(w, id)).length > maxStitch(w)) return { n: '引く', f: (t) => ({ p: t < 6 ? 1 : 0 }) };
    const f = g.t === 'fight' ? null : this.field(w, g);
    // 同じ針目のまま長く持っていると、早く引きたくなる
    const key = `${w.thread.length}|${w.stat.kill}`;
    if (key !== this.heldKey) { this.heldKey = key; this.heldT = w.real; }
    const held = (w.real - this.heldT) / 120;
    this.keen = w.thread.length ? Math.max(-0.6, 1 - held / 3) : 1;
    let best = null; let bv = -1e18; let second = null;
    for (const o of this.options(w, g, f)) {
      const v = this.score(w, o, g, f) + rand(this.rng) * 4;
      if (v > bv) { second = best; best = o; bv = v; }
    }
    if (second && rand(this.rng) < this.k.slip + (held > 8 ? 0.4 : 0)) best = second;
    this.why = `${g.t}:${best.n}`;
    this.count[best.n] = (this.count[best.n] || 0) + 1;
    return best;
  }

  input(w) {
    const k = this.k;
    if (!this.queue.length || (this.queue.length <= k.lag && !this.pending)) {
      // 今から lag 刻み先までは、もう決めた押し方のまま。その先を決める
      const q = cloneWorld(w, 1400);
      for (const inp of this.queue) tick(q, inp);
      const o = this.decide(this.seen(q));
      const isDash = /飛ぶ|縫って/.test(o.n);
      const len = o.T ? Math.min(o.T, k.hold + 40 + (o.T > 200 ? 30 : 0)) : isDash ? k.hold + (o.n === '跳んで飛ぶ' ? 48 : 0) + 16 : o.n.includes('跳ぶ') ? 40 : k.every;
      const jit = Math.round((rand(this.rng) - 0.5) * 2 * k.jit);
      const da = Math.round(((rand(this.rng) + rand(this.rng) - 1) * k.aim * 256) / 360);
      const last = this.queue.at(-1) ?? IDLE;
      o.reset?.();
      for (let t = 0; t < len; t++) {
        const s = { ...IDLE, ...o.f(Math.max(0, t - Math.max(0, jit)), q) };
        if (t < Math.max(0, jit) && !isDash) { s.x = last.x; s.j = 0; s.p = 0; }
        if (s.a >= 0) s.a = (s.a + da + 256) % 256;
        tick(q, s);
        this.queue.push(s);
      }
    }
    return this.queue.shift();
  }
}
