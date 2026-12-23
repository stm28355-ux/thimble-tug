// 布の見た目：織り目・フェルト・縫い目・クロスステッチの字。全部その場で描いて、絵として取っておく。
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
let sd = 7;
const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
export const seed = (n) => { sd = (n * 7919 + 13) % 2147483647 || 1; };
export { rnd };

export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const mix = (a, b, t) => { const p = hex(a); const q = hex(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
export const dark = (c, t = 0.25) => mix(c, '#2a1a24', t);
export const light = (c, t = 0.25) => mix(c, '#fff8ea', t);

// 毛羽（フェルトの細かい繊維）を重ねる
function fuzz(g, w, h, n, a = 0.08) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w; const y = rnd() * h; const l = 3 + rnd() * 8; const r = rnd() * 6.28;
    g.strokeStyle = rnd() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(40,20,30,${a})`;
    g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(r) * l, y + Math.sin(r) * l, x + Math.cos(r + 0.8) * l * 1.5, y + Math.sin(r + 0.8) * l * 1.5); g.stroke();
  }
}

const TILES = {
  linen(g, S, a) { // 生成りの麻
    g.fillStyle = a; g.fillRect(0, 0, S, S);
    for (let i = 0; i < S; i += 2) { g.fillStyle = `rgba(120,90,50,${0.03 + rnd() * 0.05})`; g.fillRect(0, i, S, 1); g.fillStyle = `rgba(255,255,255,${0.05 + rnd() * 0.09})`; g.fillRect(i, 0, 1, S); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(110,80,40,${rnd() * 0.08})`; const v = rnd() < 0.5; g.fillRect(rnd() * S, rnd() * S, v ? 1 : 14 + rnd() * 26, v ? 14 + rnd() * 26 : 1); }
  },
  felt(g, S, a) { g.fillStyle = a; g.fillRect(0, 0, S, S); fuzz(g, S, S, 520, 0.09); },
  gingham(g, S, a, b) { // 格子
    const c = S / 4;
    g.fillStyle = b; g.fillRect(0, 0, S, S);
    g.globalAlpha = 0.55; g.fillStyle = a;
    for (let i = 0; i < 4; i += 2) { g.fillRect(i * c, 0, c, S); g.fillRect(0, i * c, S, c); }
    g.globalAlpha = 1;
    for (let i = 0; i < S; i += 2) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, i, S, 1); g.fillStyle = 'rgba(60,20,20,.05)'; g.fillRect(i, 0, 1, S); }
    fuzz(g, S, S, 120, 0.05);
  },
  denim(g, S, a, b) { // あや織り
    g.fillStyle = a; g.fillRect(0, 0, S, S);
    g.strokeStyle = b; g.lineWidth = 1;
    for (let i = -S; i < S; i += 4) { g.globalAlpha = 0.22; g.beginPath(); g.moveTo(i, S); g.lineTo(i + S, 0); g.stroke(); g.beginPath(); g.moveTo(i + S, S); g.lineTo(i + 2 * S, 0); g.stroke(); }
    g.globalAlpha = 1;
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.18})`; g.fillRect(rnd() * S, rnd() * S, 1, 2 + rnd() * 5); }
  },
  knit(g, S, a, b) { // メリヤス編み
    g.fillStyle = dark(a, 0.28); g.fillRect(0, 0, S, S);
    const w = S / 8; const h = S / 8;
    for (let y = -1; y < 9; y++) for (let x = 0; x < 8; x++) {
      const c = (Math.floor(y + 8) % 8 === 3 || Math.floor(y + 8) % 8 === 4) ? b : a;
      for (const s of [-1, 1]) {
        g.save(); g.translate((x + 0.5) * w + s * w * 0.24, (y + 0.5) * h); g.rotate(s * -0.5);
        g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, w * 0.23, h * 0.62, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(-w * 0.06, -h * 0.1, w * 0.07, h * 0.4, 0, 0, 7); g.fill();
        g.restore();
      }
    }
  },
  dots(g, S, a, b) { // 水玉
    g.fillStyle = a; g.fillRect(0, 0, S, S); fuzz(g, S, S, 200, 0.06);
    g.fillStyle = b;
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { g.beginPath(); g.arc(x * S, y * S, S * 0.1, 0, 7); g.fill(); }
  },
  stripe(g, S, a, b) {
    g.fillStyle = a; g.fillRect(0, 0, S, S); g.fillStyle = b; g.globalAlpha = 0.8;
    for (let i = 0; i < 4; i++) g.fillRect((i * S) / 4, 0, S / 9, S);
    g.globalAlpha = 1;
    for (let i = 0; i < S; i += 2) { g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, i, S, 1); }
  },
  flower(g, S, a, b) { // 小花
    g.fillStyle = a; g.fillRect(0, 0, S, S); fuzz(g, S, S, 180, 0.06);
    for (const [x, y, r] of [[0.22, 0.25, 0.08], [0.7, 0.12, 0.06], [0.55, 0.6, 0.09], [0.12, 0.78, 0.06], [0.86, 0.85, 0.07]]) {
      g.fillStyle = b; for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.28 + x * 9; g.beginPath(); g.arc(x * S + Math.cos(t) * r * S * 0.62, y * S + Math.sin(t) * r * S * 0.62, r * S * 0.46, 0, 7); g.fill(); }
      g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(x * S, y * S, r * S * 0.34, 0, 7); g.fill();
    }
  },
  mat(g, S, a, b) { // 裁断マット
    g.fillStyle = a; g.fillRect(0, 0, S, S); g.strokeStyle = b;
    for (let i = 0; i <= 8; i++) { g.globalAlpha = i % 4 ? 0.25 : 0.65; g.lineWidth = i % 4 ? 1 : 2; const p = (i * S) / 8; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.moveTo(0, p); g.lineTo(S, p); g.stroke(); }
    g.globalAlpha = 1; fuzz(g, S, S, 90, 0.04);
  },
  steel(g, S, a, b) {
    const q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, light(a, 0.5)); q.addColorStop(0.5, a); q.addColorStop(1, b);
    g.fillStyle = q; g.fillRect(0, 0, S, S);
    for (let i = 0; i < S; i += 1) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.08})`; g.fillRect(0, i, S, 1); }
  },
};
const made = new Map();
export function tile(kind, a = '#ffffff', b = '#cccccc', S = 128) {
  const k = `${kind}|${a}|${b}|${S}`;
  let c = made.get(k);
  if (!c) { c = cv(S, S); seed(kind.length * 31 + S); TILES[kind](c.getContext('2d'), S, a, b); made.set(k, c); }
  return c;
}
export const pat = (g, ...a) => g.createPattern(tile(...a), 'repeat');

// 縫い目（点線）。線の上に、糸の丸みと影をつける
export function stitchLine(g, pts, color, { w = 3, on = 11, off = 7, close = false, shadow = true } = {}) {
  const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([on, off + w * 0.6]);
  if (shadow) { g.strokeStyle = 'rgba(40,20,20,.32)'; g.lineWidth = w; g.translate(0.8, 1.6); path(); g.stroke(); g.translate(-0.8, -1.6); }
  g.strokeStyle = color; g.lineWidth = w; path(); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = w * 0.35; g.translate(-0.3, -w * 0.22); path(); g.stroke();
  g.restore();
}

// 多角形を内側へ少し縮めた線（縫い目を通す所）
export function inset(pts, d) {
  const n = pts.length; const out = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[(i + n - 1) % n]; const [bx, by] = pts[i]; const [cx, cy] = pts[(i + 1) % n];
    let x1 = bx - ax; let y1 = by - ay; let l = Math.hypot(x1, y1) || 1; x1 /= l; y1 /= l;
    let x2 = cx - bx; let y2 = cy - by; l = Math.hypot(x2, y2) || 1; x2 /= l; y2 /= l;
    let nx = -(y1 + y2); let ny = x1 + x2; l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const c = Math.max(0.45, nx * -y1 + ny * x1);
    out.push([bx + (nx * d) / c, by + (ny * d) / c]);
  }
  return out;
}

// フェルトの一片：影 → 地 → ふちの明暗 → 縫い目
export function patch(g, pts, fill, { edge = '#00000033', thread = '#fff6df', inn = 7, sw = 2.6, sh = 5, on = 9, off = 6, blur = 6, stitch = true, hi = true } = {}) {
  const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  if (sh) { g.save(); g.shadowColor = 'rgba(50,25,25,.42)'; g.shadowBlur = blur; g.shadowOffsetX = sh * 0.4 * (g.__s || 1); g.shadowOffsetY = sh * (g.__s || 1); g.fillStyle = fill; path(); g.fill(); g.restore(); } else { g.fillStyle = fill; path(); g.fill(); }
  g.save(); path(); g.clip();
  g.lineJoin = 'round';
  g.strokeStyle = edge; g.lineWidth = 5; path(); g.stroke();
  if (hi) { g.translate(0, 2.4); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2.2; path(); g.stroke(); }
  g.restore();
  if (stitch) stitchLine(g, inset(pts, inn), thread, { w: sw, on, off, close: true });
}

export const ellipse = (cx, cy, rx, ry, n = 28, rot = 0) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; const x = Math.cos(t) * rx; const y = Math.sin(t) * ry; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]; });

// 4つ穴（2つ穴）のボタン
export function button(g, x, y, r, col, { holes = 4, thread = '#fff6df', rot = 0.6, sh = 3 } = {}) {
  g.save(); g.translate(x, y);
  g.save(); g.shadowColor = 'rgba(50,25,25,.5)'; g.shadowBlur = 4; g.shadowOffsetY = sh; g.fillStyle = dark(col, 0.2); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore();
  const q = g.createLinearGradient(-r, -r, r, r); q.addColorStop(0, light(col, 0.45)); q.addColorStop(0.5, col); q.addColorStop(1, dark(col, 0.3));
  g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  const q2 = g.createLinearGradient(-r, -r, r, r); q2.addColorStop(0, dark(col, 0.25)); q2.addColorStop(1, light(col, 0.35));
  g.fillStyle = q2; g.beginPath(); g.arc(0, 0, r * 0.74, 0, 7); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(0, 0, r * 0.68, 0, 7); g.fill();
  g.rotate(rot);
  const h = r * 0.26; const pts = holes === 4 ? [[-h, -h], [h, -h], [h, h], [-h, h]] : [[-h, 0], [h, 0]];
  g.fillStyle = 'rgba(30,15,20,.75)'; for (const [a, b] of pts) { g.beginPath(); g.arc(a, b, r * 0.12, 0, 7); g.fill(); }
  g.strokeStyle = thread; g.lineWidth = r * 0.12; g.lineCap = 'round';
  if (holes === 4) { g.beginPath(); g.moveTo(-h, -h); g.lineTo(h, h); g.moveTo(h, -h); g.lineTo(-h, h); g.stroke(); } else { g.beginPath(); g.moveTo(-h, 0); g.lineTo(h, 0); g.stroke(); }
  g.restore();
}

// ---- クロスステッチの字 ----
const DIG = { ':': '00000001000010000000001000010000000', 0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100110010001000011111', 3: '11111000100010000010000011000101110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100', '×': '00000100010101000100010101000100000', '+': '00000001000010011111001000010000000', '-': '00000000000000011111000000000000000', ',': '00000000000000000000001100010001000', '.': '00000000000000000000000000110001100', '!': '00100001000010000100001000000000100' };
const FONT = '"UD Digi Kyokasho N-B","UD デジタル 教科書体 N-B","BIZ UDPGothic","Hiragino Maru Gothic ProN","Yu Gothic UI",sans-serif';
export { FONT };
const xcache = new Map();
function cells(str, px) {
  if ([...str].every((c) => DIG[c])) {
    const out = []; let ox = 0;
    for (const c of str) { for (let i = 0; i < 35; i++) if (DIG[c][i] === '1') out.push([ox + (i % 5), Math.floor(i / 5)]); ox += c === ',' || c === '.' || c === '!' || c === ':' ? 4 : 6; }
    return { out, w: ox - 1, h: 7 };
  }
  const c = cv(px * str.length + 8, px * 1.4); const g = c.getContext('2d', { willReadFrequently: true });
  g.font = `bold ${px}px ${FONT}`; g.textBaseline = 'middle'; g.fillText(str, 2, px * 0.7);
  const wd = Math.ceil(g.measureText(str).width) + 4; const d = g.getImageData(0, 0, Math.min(wd, c.width), c.height).data; const out = [];
  let x0 = 1e9; let y0 = 1e9; let x1 = 0; let y1 = 0; const W = Math.min(wd, c.width);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 118) { out.push([x, y]); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { out: out.map(([x, y]) => [x - x0, y - y0]), w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
// 字を×の縫い目で描いた絵を返す。cell は1目の大きさ、px は字を何目の高さで作るか
export function xstitch(str, color, cell = 4, { px = 18, outline = null } = {}) {
  const k = `${str}|${color}|${cell}|${px}|${outline}`;
  let c = xcache.get(k);
  if (c) return c;
  const { out, w, h } = cells(str, px);
  const S = 2; const m = 3;
  c = cv((w * cell + m * 2) * S, (h * cell + m * 2) * S);
  const g = c.getContext('2d'); g.scale(S, S); g.translate(m, m); g.lineCap = 'round';
  const X = (dx, dy, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (const [x, y] of out) { const a = x * cell + dx; const b = y * cell + dy; g.moveTo(a + cell * 0.12, b + cell * 0.12); g.lineTo(a + cell * 0.88, b + cell * 0.88); g.moveTo(a + cell * 0.88, b + cell * 0.12); g.lineTo(a + cell * 0.12, b + cell * 0.88); } g.stroke(); };
  if (outline) X(0, 0, outline, cell * 1.25);
  X(0.5, 1, 'rgba(30,10,20,.35)', cell * 0.42);
  X(0, 0, color, cell * 0.44);
  c.lw = c.width / S; c.lh = c.height / S;
  if (xcache.size > 400) xcache.clear();
  xcache.set(k, c);
  return c;
}
