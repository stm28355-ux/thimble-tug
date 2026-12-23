// 地形の絵。640px 角ずつ、前もって描いておいて貼る。
import { cv, pat, patch, stitchLine, tile, button, ellipse, dark, light, seed, rnd } from './fabric.js';
import { THEME } from './theme.js';

const S = 640;
const themeAt = (map, x) => THEME[(map.areas.find((a) => x < a.x2) ?? map.areas.at(-1)).id];

// 上を向いたふちの続きを、線の組にする
function tops(pts, kind) {
  if (kind !== 'land' && kind !== 'isle') return [];
  const out = []; let run = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]; const b = pts[(i + 1) % pts.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (-(b[0] - a[0]) / l < -0.5) { if (!run) out.push(run = [a]); run.push(b); } else run = null;
  }
  return out;
}

function along(line, step) { // 線の上を同じ間隔でたどる
  const out = []; let rest = 0;
  for (let i = 1; i < line.length; i++) {
    const [x1, y1] = line[i - 1]; const [x2, y2] = line[i]; const l = Math.hypot(x2 - x1, y2 - y1);
    for (let d = rest; d < l; d += step) out.push([x1 + ((x2 - x1) * d) / l, y1 + ((y2 - y1) * d) / l, (x2 - x1) / l, (y2 - y1) / l]);
    rest = (step - ((l - rest) % step)) % step;
  }
  return out;
}

function trimOf(g, line, t) { // 草の代わりの、波形のフェルトのふち
  const p = along(line, 13);
  if (p.length < 3) return;
  const up = p.map(([x, y, tx, ty]) => [x + ty * 6, y - tx * 6]);
  up[0][0] -= 5; up.at(-1)[0] += 5;
  g.save();
  g.beginPath(); up.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  for (let i = p.length - 1; i > 0; i--) { const a = p[i]; const b = p[i - 1]; const d = 15; const mx = (a[0] + b[0]) / 2; const my = (a[1] + b[1]) / 2 + 26; if (i === p.length - 1) g.lineTo(a[0] + 5, a[1] + d); g.quadraticCurveTo(mx, my, b[0] - (i === 1 ? 5 : 0), b[1] + d); }
  g.closePath();
  g.shadowColor = 'rgba(40,20,20,.45)'; g.shadowBlur = 5; g.shadowOffsetY = 5; g.fillStyle = pat(g, 'felt', t.trim); g.fill();
  g.shadowColor = 'transparent'; g.strokeStyle = t.trim2; g.lineWidth = 1.2; g.stroke();
  g.restore();
  g.save(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.beginPath(); up.forEach(([x, y], i) => (i ? g.lineTo(x, y + 2) : g.moveTo(x, y + 2))); g.stroke(); g.restore();
  stitchLine(g, p.map(([x, y]) => [x, y + 5]), t.thread === '#7a3a55' ? '#fff6df' : t.thread, { w: 2.4, on: 7, off: 6 });
}

// 地面の上の飾り（当たりなし）
function deco(g, x, y, t, n) {
  const k = t.deco; g.save(); g.translate(x, y);
  const s = 0.8 + (n % 5) * 0.12; g.scale(s, s);
  if (k === 'flower') {
    const c = ['#e2574a', '#f0b03f', '#f7f0e0', '#c98bb9'][n % 4]; const h = 34 + (n % 3) * 14;
    g.strokeStyle = '#4c8a4a'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 4); g.quadraticCurveTo(6, -h * 0.5, 0, -h); g.stroke();
    patch(g, ellipse(9, -h * 0.4, 10, 5, 12, -0.5), '#5d9e57', { stitch: false, sh: 2, hi: false });
    if (n % 7 === 3) { button(g, 0, -h, 13, c); } else { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; patch(g, ellipse(Math.cos(a) * 9, -h + Math.sin(a) * 9, 7, 7, 12), c, { stitch: false, sh: 2, blur: 3, hi: false }); } button(g, 0, -h, 6, '#f2c14e', { holes: 2 }); }
  } else if (k === 'spool') { // 糸巻き
    const c = ['#d9493a', '#f0c850', '#5d9e57', '#f2e6cf'][n % 4]; const h = 46 + (n % 3) * 22; const w = 26;
    g.fillStyle = '#b98553'; g.fillRect(-w * 0.75, -8, w * 1.5, 10); g.fillStyle = c; g.fillRect(-w * 0.55, -h, w * 1.1, h - 8);
    for (let i = 0; i < (h - 8) / 4; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.18)' : 'rgba(40,10,20,.16)'; g.fillRect(-w * 0.55, -h + i * 4, w * 1.1, 2); }
    g.fillStyle = '#cf9b66'; g.fillRect(-w * 0.75, -h - 9, w * 1.5, 10); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-w * 0.75, -h - 9, w * 1.5, 3);
  } else if (k === 'yarn') { // 毛糸玉の木
    const c = ['#d9596a', '#f0c850', '#f2e6cf', '#8a6bb0'][n % 4]; const h = 30 + (n % 4) * 26; const r = 20;
    g.strokeStyle = '#8a5a3c'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 4); g.lineTo(0, -h); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#6d4229'; for (let i = 0; i < h; i += 7) { g.beginPath(); g.moveTo(-3, -i); g.lineTo(3, -i - 4); g.stroke(); }
    g.save(); g.shadowColor = 'rgba(40,20,20,.4)'; g.shadowBlur = 5; g.shadowOffsetY = 4; g.fillStyle = c; g.beginPath(); g.arc(0, -h - r * 0.7, r, 0, 7); g.fill(); g.restore();
    g.strokeStyle = dark(c, 0.25); g.lineWidth = 1.6; for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(0, -h - r * 0.7, r, Math.abs(i) * 5 + 2, 0.6, 0, 7); g.stroke(); g.beginPath(); g.ellipse(0, -h - r * 0.7, Math.abs(i) * 5 + 2, r, 0.4, 0, 7); g.stroke(); }
  } else if (k === 'steam') { // クリップ
    const c = ['#e2574a', '#f0c850', '#fff6df', '#6db1b5'][n % 4]; g.rotate(((n % 5) - 2) * 0.1);
    for (const q of [-1, 1]) patch(g, [[q * 3, 4], [q * 11, -10], [q * 7, -46], [q * 2, -46]], c, { stitch: false, sh: 3 }); g.strokeStyle = '#8b8f98'; g.lineWidth = 4; g.beginPath(); g.moveTo(-9, -24); g.lineTo(9, -24); g.stroke();
  } else { // 布の切れ端と型紙の旗
    const c = ['#e2574a', '#f0c850', '#fff6df', '#6db1b5'][n % 4]; g.strokeStyle = '#a9adb5'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -56); g.stroke();
    patch(g, [[1, -56], [34, -46], [1, -34]], c, { stitch: true, sh: 3, inn: 4, sw: 1.5, on: 4, off: 3 }); g.fillStyle = '#ef6a5a'; g.beginPath(); g.arc(0, -58, 5, 0, 7); g.fill();
  }
  g.restore();
}

export class Land {
  constructor(map) {
    this.map = map; this.scale = 1.5; this.chunks = new Map();
    this.decos = []; seed(5);
    for (const q of map.polys) {
      if (q.kind !== 'land' && q.kind !== 'isle') continue;
      for (const line of tops(q.pts, q.kind)) { if (line.at(-1)[0] - line[0][0] < 150) continue; let n = 0; for (const [x, y] of along(line, 118)) { n++; if (rnd() < 0.42) continue; this.decos.push({ x: x + rnd() * 60, y: y + 2, n: Math.floor(rnd() * 97), end: line.at(-1)[0], beg: line[0][0] }); } }
    }
    this.decos = this.decos.filter((d) => d.x > d.beg + 26 && d.x < d.end - 26);
  }

  setScale(s) { const q = Math.min(2, Math.max(0.6, s)); if (Math.abs(q - this.scale) > 0.01) { this.scale = q; this.chunks.clear(); this.mov = null; } }

  make(cx, cy) {
    const s = this.scale; const x0 = cx * S; const y0 = cy * S; const M = 40;
    const list = this.map.polys.filter((q) => q.box[2] > x0 - M && q.box[0] < x0 + S + M && q.box[3] > y0 - M - 20 && q.box[1] < y0 + S + M + 20);
    const ds = this.decos.filter((d) => d.x > x0 - 60 && d.x < x0 + S + 60 && d.y > y0 - 20 && d.y < y0 + S + 130);
    if (!list.length && !ds.length) return { empty: true };
    const c = cv(S * s, S * s); const g = c.getContext('2d');
    g.__s = s; g.scale(s, s); g.translate(-x0, -y0);
    for (const d of ds) deco(g, d.x, d.y, themeAt(this.map, d.x), d.n);
    for (const q of list) drawPoly(g, q, themeAt(this.map, (q.box[0] + q.box[2]) / 2));
    return { c };
  }

  draw(g, x0, y0, x1, y1, budget = 2) {
    const a0 = Math.floor(x0 / S); const a1 = Math.floor(x1 / S); const b0 = Math.floor(y0 / S); const b1 = Math.floor(y1 / S);
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const k = this.get(a, b); if (k.c) g.drawImage(k.c, a * S, b * S, S + 0.4, S + 0.4); }
    // これから見える所を、少しずつ先に描いておく
    for (const [a, b] of [[a1 + 1, b0], [a1 + 1, b1], [a0 - 1, b0], [a0 - 1, b1], [a0, b0 - 1], [a1, b0 - 1], [a0, b1 + 1], [a1, b1 + 1]]) { if (budget <= 0) break; if (!this.chunks.has(`${a},${b}`)) { this.get(a, b); budget--; } }
  }

  get(a, b) {
    const key = `${a},${b}`;
    let k = this.chunks.get(key);
    if (!k) k = this.make(a, b); else this.chunks.delete(key);
    this.chunks.set(key, k);
    if (this.chunks.size > 44) this.chunks.delete(this.chunks.keys().next().value);
    return k;
  }

  // 動く床・幕・橋
  mover(g, m) {
    this.mov ??= new Map();
    const d = m.def; const M = 26; const s = this.scale;
    let c = this.mov.get(d);
    if (!c) {
      c = cv((d.box[2] - d.box[0] + M * 2) * s, (d.box[3] - d.box[1] + M * 2) * s);
      const q = c.getContext('2d'); q.__s = s; q.scale(s, s); q.translate(M - d.box[0], M - d.box[1]);
      drawMover(q, d, themeAt(this.map, (d.box[0] + d.box[2]) / 2));
      this.mov.set(d, c);
    }
    g.drawImage(c, d.box[0] - M + m.ox, d.box[1] - M + m.oy, c.width / s, c.height / s);
  }
}

function drawPoly(g, q, t) {
  if (q.kind === 'ribbon') { // 薄い布のリボン
    const n = q.pts.length; const low = q.pts.slice().reverse().map(([x, y]) => [x, y + 15]);
    patch(g, [[q.pts[0][0] - 6, q.pts[0][1] - 6], ...q.pts.slice(1, n - 1), [q.pts[n - 1][0] + 6, q.pts[n - 1][1] - 6], ...low], pat(g, 'stripe', light(t.trim, 0.15), light(t.trim, 0.55), 64), { sh: 5, thread: '#fff6df', inn: 4, sw: 2, on: 7, off: 6, edge: dark(t.trim, 0.3) });
    for (const e of [0, n - 1]) button(g, q.pts[e][0], q.pts[e][1] + 2, 9, t.land[1]);
    return;
  }
  if (q.kind === 'spike') { // まち針の束
    const [x0, y0, x1] = q.box; seed(Math.round(x0));
    g.fillStyle = '#7c4b3f'; g.fillRect(x0, y0 + 12, x1 - x0, 14);
    for (let x = x0 + 5; x < x1; x += 11) { const h = 26 + rnd() * 14; const lean = (rnd() - 0.5) * 9; g.strokeStyle = '#6d727c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y0 + 18); g.lineTo(x + lean, y0 + 18 - h); g.stroke(); g.strokeStyle = '#e8edf2'; g.lineWidth = 1.3; g.stroke(); }
    return;
  }
  if (q.kind === 'cushion') { // はずむクッション
    const [x0, y0, x1, y1] = q.box; const w = x1 - x0; const pts = [];
    for (let i = 0; i <= 14; i++) pts.push([x0 + (w * i) / 14, y0 + 4 - Math.sin((i / 14) * Math.PI) * 9]);
    for (let i = 14; i >= 0; i--) pts.push([x0 + (w * i) / 14, y1 + Math.sin((i / 14) * Math.PI) * 5]);
    patch(g, pts, pat(g, 'flower', '#f3a6a0', '#fff6df', 96), { thread: '#fff6df', edge: '#b5525a' });
    button(g, (x0 + x1) / 2, y0 + 18, 10, '#f0c850');
    return;
  }
  patch(g, q.pts, pat(g, ...t.land), { edge: t.edge, thread: t.thread, inn: 15, sw: 3.2, on: 13, off: 9, sh: 8, blur: 12 });
  for (const line of tops(q.pts, q.kind)) trimOf(g, line, t);
}

function drawMover(g, d, t) {
  const [x0, y0, x1, y1] = d.box; const w = x1 - x0; const h = y1 - y0;
  if (d.kind === 'patch') patch(g, d.pts, pat(g, 'flower', '#f4e3bd', t.trim, 96), { edge: dark(t.trim, 0.3), thread: '#e0402f', inn: 8, sw: 3 });
  else if (d.kind === 'gate') { // 立ち上がるフェルトの壁
    patch(g, d.pts, pat(g, 'stripe', '#b63a3a', '#8f2a30', 64), { edge: '#5d1a22', thread: '#f0c850', inn: 8 });
    for (let y = y0 + 40; y < y1; y += 74) button(g, (x0 + x1) / 2, y, 10, '#f0c850');
  } else if (d.kind === 'flap') { // 破れた幕
    patch(g, d.pts, pat(g, 'dots', '#6b4f7a', '#a486b5', 72), { edge: '#38264a', thread: '#f6e6c8', inn: 8 });
    seed(9); g.strokeStyle = '#2a1a30'; g.lineWidth = 5; g.beginPath(); let y = y0 + 16; g.moveTo((x0 + x1) / 2, y); while (y < y1 - 16) { y += 16; g.lineTo((x0 + x1) / 2 + (rnd() - 0.5) * 18, y); } g.stroke();
  } else if (d.kind === 'press') { // アイロン台のプレス
    g.save(); g.shadowColor = 'rgba(40,20,30,.5)'; g.shadowBlur = 8; g.shadowOffsetY = 6; g.fillStyle = pat(g, 'steel', '#aeb4c2', '#6f7686', 128); g.beginPath(); g.roundRect(x0, y1 - 60, w, 60, [10, 10, 22, 22]); g.fill(); g.restore();
    patch(g, [[x0 + 12, y0], [x1 - 12, y0], [x1 - 12, y1 - 54], [x0 + 12, y1 - 54]], pat(g, 'felt', '#d9596a'), { edge: '#8f2f45', thread: '#fff6df' });
    for (let x = x0 + 22; x < x1 - 10; x += 26) { g.fillStyle = '#4c5160'; g.beginPath(); g.arc(x, y1 - 14, 4, 0, 7); g.fill(); }
  } else if (d.kind === 'crumble') { // 切り取り線の入った、落ちる布
    patch(g, [[x0, y0], [x1, y0], [x1 - 3, y1], [x0 + 3, y1]], pat(g, 'felt', '#f0e2c0'), { edge: '#8d6b3c', stitch: false, sh: 4 }); g.strokeStyle = '#d8483a'; g.lineWidth = 3; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(x0 + 8, y0 + 8); g.lineTo(x1 - 8, y0 + 8); g.stroke(); g.setLineDash([]); for (const x of [x0 + 8, x1 - 8]) { g.strokeStyle = '#6d727c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y0 + 12); g.lineTo(x, y0 - 10); g.stroke(); g.fillStyle = '#3a2230'; g.beginPath(); g.arc(x, y0 - 11, 6, 0, 7); g.fill(); g.fillStyle = '#ef6a5a'; g.beginPath(); g.arc(x, y0 - 11, 4.2, 0, 7); g.fill(); }
  } else { // 動く床：巻いた布
    patch(g, [[x0, y0], [x1, y0], [x1 + 4, y0 + h / 2], [x1, y1], [x0, y1], [x0 - 4, y0 + h / 2]], pat(g, 'stripe', '#f0c850', '#e39a45', 48), { edge: '#8d5b1c', thread: '#fff6df', inn: 6, sw: 2.2 });
    button(g, x0 + 14, y0 + h / 2, 8, '#d9493a'); button(g, x1 - 14, y0 + h / 2, 8, '#d9493a');
  }
}
export { tile, light };
