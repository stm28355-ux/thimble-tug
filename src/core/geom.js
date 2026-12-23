// 地形：多角形のふちの線と、体の丸の当たり。マス目を使わない（坂・丸い丘・動く床が同じ計算で動く）。
// 多角形は画面で時計回り（上のふちが左→右）。線の外向きは (dy, -dx)。
export const CELL = 128;

export function segsOf(pts, mat, extra = {}) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    const l = Math.hypot(x2 - x1, y2 - y1);
    if (l < 0.01) continue;
    out.push({ x1, y1, x2, y2, l, tx: (x2 - x1) / l, ty: (y2 - y1) / l, nx: (y2 - y1) / l, ny: -(x2 - x1) / l, mat, ...extra });
  }
  return out;
}

export function boxOf(pts) {
  let a = Infinity; let b = Infinity; let c = -Infinity; let d = -Infinity;
  for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  return [a, b, c, d];
}

export function buildGrid(segs) {
  const grid = new Map();
  segs.forEach((s, i) => {
    const x0 = Math.floor((Math.min(s.x1, s.x2) - 40) / CELL); const x1 = Math.floor((Math.max(s.x1, s.x2) + 40) / CELL);
    const y0 = Math.floor((Math.min(s.y1, s.y2) - 40) / CELL); const y1 = Math.floor((Math.max(s.y1, s.y2) + 40) / CELL);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * 4096 + x;
      let a = grid.get(k);
      if (!a) grid.set(k, a = []);
      a.push(i);
    }
  });
  return grid;
}

// 丸 (x,y,r) と線 s の重なり。重なっていれば C に押し出す量 pen と向き (nx,ny) を入れて true
const C = { pen: 0, nx: 0, ny: 0, seg: null };
function hitSeg(s, x, y, r, o) {
  const rx = x - s.x1; const ry = y - s.y1;
  const side = rx * s.nx + ry * s.ny;
  if (side >= r || side < -r * 1.6) return false;
  const along = rx * s.tx + ry * s.ty;
  if (s.one) { // 下から抜けられる布の床：上から乗った時だけ
    if (along < -2 || along > s.l + 2) return false;
    if (o.drop > 0 || o.vy < -1 || s.ny > -0.4) return false;
    const py = o.py ?? y;
    const lineY = s.y1 + ((s.y2 - s.y1) * along) / s.l;
    if (py + r > lineY + 7) return false;
    C.pen = r - side; C.nx = s.nx; C.ny = s.ny;
    return true;
  }
  if (along >= 0 && along <= s.l) { C.pen = r - side; C.nx = s.nx; C.ny = s.ny; return true; }
  if (side < 0) return false;
  const ex = along < 0 ? s.x1 : s.x2; const ey = along < 0 ? s.y1 : s.y2;
  const dx = x - ex; const dy = y - ey;
  const d = Math.hypot(dx, dy);
  if (d >= r || d < 0.001) return false;
  C.pen = r - d; C.nx = dx / d; C.ny = dy / d;
  return true;
}

export const GROUND_NY = -0.55; // これより上向きなら立てる（約57度まで）

// 丸を地形から押し出す。返すのは最後に触れた地面・壁・天井
export function resolve(map, movers, o, out) {
  out.ground = null; out.gx = 0; out.gy = -1; out.wall = 0; out.ceil = false; out.mover = null; out.hits = 0;
  const r = o.r;
  for (let it = 0; it < 4; it++) {
    let best = 0; let bs = null; let bnx = 0; let bny = 0; let bm = null;
    const cell = map.grid.get(Math.floor(o.y / CELL) * 4096 + Math.floor(o.x / CELL));
    if (cell) for (const i of cell) {
      const s = map.segs[i];
      if (hitSeg(s, o.x, o.y, r, o) && C.pen > best) { best = C.pen; bs = s; bnx = C.nx; bny = C.ny; bm = null; }
    }
    for (const m of movers) {
      if (m.off) continue;
      const x = o.x - m.ox; const y = o.y - m.oy;
      if (x < m.box[0] - r || x > m.box[2] + r || y < m.box[1] - r || y > m.box[3] + r) continue;
      for (const s of m.def.segs) if (hitSeg(s, x, y, r, o) && C.pen > best) { best = C.pen; bs = s; bnx = C.nx; bny = C.ny; bm = m; }
    }
    if (best <= 0.001) break;
    out.hits++;
    if (bny < GROUND_NY) { // 地面は真上へ押す（坂で立っていて滑らない）
      o.y -= best / -bny;
      out.ground = bs; out.gx = bnx; out.gy = bny; out.mover = bm;
      const into = o.vx * bnx + o.vy * bny;
      if (into < 0) out.land = Math.max(out.land ?? 0, -into);
    } else {
      o.x += bnx * (best + 0.01); o.y += bny * (best + 0.01);
      if (Math.abs(bnx) > 0.7) out.wall = -Math.sign(bnx);
      if (bny > 0.5) out.ceil = true;
      const into = o.vx * bnx + o.vy * bny;
      if (into < 0) { o.vx -= bnx * into; o.vy -= bny * into; }
      out.wallSeg = bs;
    }
  }
  return out;
}

// 点から点への間に地形があるか（狙い・敵の見通し）
export function blocked(map, movers, x1, y1, x2, y2) {
  const dx = x2 - x1; const dy = y2 - y1;
  const cross = (s, ox, oy) => {
    if (s.one) return false;
    const ex = s.x2 - s.x1; const ey = s.y2 - s.y1;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) return false;
    const ax = s.x1 + ox - x1; const ay = s.y1 + oy - y1;
    const t = (ax * ey - ay * ex) / den; const u = (ax * dy - ay * dx) / den;
    return t > 0 && t < 1 && u >= 0 && u <= 1;
  };
  const n = Math.ceil(Math.hypot(dx, dy) / CELL) + 1;
  let last = -1;
  for (let i = 0; i <= n; i++) {
    const k = Math.floor((y1 + (dy * i) / n) / CELL) * 4096 + Math.floor((x1 + (dx * i) / n) / CELL);
    if (k === last) continue;
    last = k;
    const cell = map.grid.get(k);
    if (cell) for (const j of cell) if (cross(map.segs[j], 0, 0)) return true;
  }
  for (const m of movers) if (!m.off) for (const s of m.def.segs) if (cross(s, m.ox, m.oy)) return true;
  return false;
}

// 真下の地面までの距離（なければ max）
export function dropTo(map, movers, x, y, max = 400) {
  let best = max;
  const look = (s, ox, oy) => {
    if (s.ny > GROUND_NY) return;
    const a = Math.min(s.x1, s.x2) + ox; const b = Math.max(s.x1, s.x2) + ox;
    if (x < a || x > b) return;
    const yy = s.y1 + oy + ((s.y2 - s.y1) * (x - ox - s.x1)) / (s.x2 - s.x1);
    if (yy >= y - 2 && yy - y < best) best = yy - y;
  };
  const cx = Math.floor(x / CELL);
  for (let cy = Math.floor(y / CELL); cy <= Math.floor((y + max) / CELL); cy++) {
    const cell = map.grid.get(cy * 4096 + cx);
    if (cell) for (const j of cell) look(map.segs[j], 0, 0);
  }
  for (const m of movers) if (!m.off) for (const s of m.def.segs) look(s, m.ox, m.oy);
  return best;
}

export function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1; const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2)) : 0;
  return Math.hypot(px - x1 - dx * t, py - y1 - dy * t);
}
