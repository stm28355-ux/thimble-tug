// 面を作る道具。人が読める形（なめらかな線・リボン・破れ目・囲い）で書き、当たりの線に直す。
import { segsOf, boxOf, buildGrid } from './geom.js';
import { K } from './kinds.js';

// 点をなめらかにつなぐ（3つ目が1の点は角）
export function smooth(pts, step = 34) {
  const out = [];
  let run = [];
  const flush = () => {
    if (run.length < 3) { out.push(...run.map((p) => [p[0], p[1]])); run = []; return; }
    for (let i = 0; i < run.length - 1; i++) {
      const p0 = run[Math.max(0, i - 1)]; const p1 = run[i]; const p2 = run[i + 1]; const p3 = run[Math.min(run.length - 1, i + 2)];
      const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
      for (let k = 0; k < n; k++) {
        const t = k / n; const t2 = t * t; const t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    out.push([run.at(-1)[0], run.at(-1)[1]]);
    run = [];
  };
  for (const p of pts) { run.push(p); if (p[2] && run.length > 1) { flush(); run = [p]; } }
  if (run.length > 1) flush();
  return out.filter((p, i) => !i || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 1);
}

export class Kit {
  constructor() {
    Object.assign(this, { polys: [], segs: [], movers: [], spawns: [], cps: [], signs: [], winds: [], arenas: [], waps: [], tears: [], areas: [], voids: [], decos: [], n: 0, mat: 'gingham', x0: 0, lv: 0 });
  }

  X(x) { return x + this.x0; }

  poly(pts, { mat = this.mat, fx, kind = 'land' } = {}) {
    const q = pts.map(([x, y]) => [this.X(x), y]);
    this.polys.push({ pts: q, mat, kind, fx, box: boxOf(q) });
    this.segs.push(...segsOf(q, mat, fx ? { fx } : {}));
    return this;
  }

  // 地面：上のふち（左→右）から、下の端まで
  ground(top, o = {}) {
    const t = smooth(top);
    const b = o.bottom ?? Math.max(...t.map((p) => p[1])) + 620;
    return this.poly([...t, [t.at(-1)[0], b], [t[0][0], b]], o);
  }

  box(x, y, w, h, o = {}) { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o); }

  // 浮いた島（丸みのある下側）
  isle(x, y, w, h = 60, o = {}) {
    return this.poly([[x, y], [x + w, y], [x + w - 10, y + h * 0.5], [x + w * 0.72, y + h], [x + w * 0.28, y + h], [x + 10, y + h * 0.5]], { ...o, kind: 'isle' });
  }

  // 下から抜けられる布のリボン
  one(x, y, w, { sag = 6, mat = this.mat } = {}) {
    const n = 4; const pts = [];
    for (let i = 0; i <= n; i++) pts.push([this.X(x + (w * i) / n), y + Math.sin((i / n) * Math.PI) * sag]);
    this.polys.push({ pts, mat, kind: 'ribbon', box: boxOf(pts) });
    this.segs.push(...segsOf(pts, mat, { one: 1 }).slice(0, n));
    return this;
  }

  spikes(x, y, w) { // まち針の束
    return this.poly([[x, y], [x + w, y], [x + w, y + 24], [x, y + 24]], { mat: 'pins', fx: 'spike', kind: 'spike' });
  }

  bounce(x, y, w) { return this.poly([[x, y], [x + w, y], [x + w, y + 40], [x, y + 40]], { mat: 'cushion', fx: 'bounce', kind: 'cushion' }); }

  mover(pts, from, to, o = {}) {
    const q = pts.map(([x, y]) => [this.X(x), y]);
    this.movers.push({ pts: q, segs: segsOf(q, o.mat ?? this.mat, o.fx ? { fx: o.fx } : {}), box: boxOf(q), from, to, mat: o.mat ?? this.mat, kind: 'lift', ...o });
    return this.movers.length - 1;
  }

  lift(x, y, w, to, per, o = {}) { this.mover([[x, y], [x + w, y], [x + w, y + 26], [x, y + 26]], [0, 0], to, { per, kind: 'lift', ...o }); return this; }

  press(x, y, w, h, drop, { per = 300, wait = 170, fall = 22, stay = 40, ph = 0 } = {}) {
    this.mover([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], [0, 0], [0, drop], { kind: 'press', mat: 'iron', ph, press: { per, wait, fall, stay, rise: per - wait - fall - stay } });
    return this;
  }

  // 乗ると、少しして切れて落ちる布
  crumble(x, y, w, o = {}) { this.mover([[x, y], [x + w, y], [x + w, y + 22], [x, y + 22]], [0, 0], [0, 900], { kind: 'crumble', crumble: 1, ...o }); return this; }

  foe(k, x, y, o = {}) { this.spawns.push({ id: `e${++this.n}`, k, x: this.X(x), y: y - (K[k].walk ? K[k].r + 2 : 0), lv: this.lv, ...o }); return this; }
  put(k, x, y, o = {}) { return this.foe(k, x, y, o); }
  cp(x, y) { this.cps.push({ x: this.X(x), y }); return this; }
  sign(id, x, y) { this.signs.push({ id, x: this.X(x), y }); return this; }
  wind(x, y1, w, y2, o = {}) { this.winds.push({ x1: this.X(x), x2: this.X(x + w), y1, y2, v: -430, a: 5200, ...o }); return this; }
  wap(id, k, x, y) { this.waps.push({ id, k, x: this.X(x), y }); return this; }

  eyes(id, list) {
    return list.map(([x, y], i) => { const eid = `${id}-${i}`; this.spawns.push({ id: eid, k: 'eyelet', x: this.X(x), y, tear: id, lv: 0 }); return eid; });
  }

  // 破れ目の橋：両側の下から布が伸びて、まん中で縫い合わさる
  bridge(id, x1, x2, y, eyes, { h = 46, y2 = y, pre = 0 } = {}) {
    const mid = (x1 + x2) / 2; const ym = (y + y2) / 2; const half = mid - x1 + 14;
    const a = this.mover([[x1 - 8, y], [mid, ym], [mid, ym + h], [x1 - 8, y + h]], [-half, 6], [0, 0], { kind: 'patch', tear: id, dur: 60 });
    const b = this.mover([[mid, ym], [x2 + 8, y2], [x2 + 8, y2 + h], [mid, ym + h]], [half, 6], [0, 0], { kind: 'patch', tear: id, dur: 60 });
    const eyelets = this.eyes(id, eyes);
    this.tears.push({ id, eyelets, movers: [a, b], x: this.X(mid), y: ym, w: x2 - x1, kind: 'bridge', pre });
    return this;
  }

  // 破れた幕：縫うと巻き上がって道が開く
  flap(id, x, y1, y2, eyes, { w = 54 } = {}) {
    const m = this.mover([[x, y1], [x + w, y1], [x + w, y2], [x, y2]], [0, 0], [0, -(y2 - y1) - 30], { kind: 'flap', tear: id, dur: 80 });
    const eyelets = this.eyes(id, eyes);
    this.tears.push({ id, eyelets, movers: [m], x: this.X(x + w / 2), y: (y1 + y2) / 2, w, kind: 'flap' });
    return this;
  }

  arena(id, x1, x2, floor, waves, o = {}) {
    const H = 560;
    const wall = (x) => this.mover([[x, floor - H], [x + 40, floor - H], [x + 40, floor + 40], [x, floor + 40]], [0, H + 70], [0, 0], { kind: 'gate', dur: 34 });
    const gates = [wall(x1), wall(x2 - 40)];
    this.arenas.push({ id, x1: this.X(x1), x2: this.X(x2), y1: floor - 900, y2: floor + 60, floor, gates, lv: this.lv, ...o,
      waves: waves.map((v) => v.map(([k, x, y, q]) => ({ k, x: this.X(x), y: y - (K[k].walk ? K[k].r + 2 : 0), ...q }))) });
    return this;
  }

  area(id, name, mat, x0, w, lv, voidY) {
    this.x0 = x0; this.mat = mat; this.lv = lv;
    this.areas.push({ id, name, mat, x1: x0, x2: x0 + w });
    this.voids.push({ x1: x0, x2: x0 + w, y: voidY });
    return this;
  }

  done() {
    const m = { ...this };
    m.grid = buildGrid(m.segs);
    m.voidY = Math.max(...m.voids.map((v) => v.y)) + 200;
    m.w = Math.max(...m.areas.map((a) => a.x2));
    return m;
  }
}
