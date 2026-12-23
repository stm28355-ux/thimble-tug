// 遠くの景色。場所ごとに3枚の丘と空を描いておき、ずらして重ねる。
import { cv, pat, patch, stitchLine, ellipse, button, seed, rnd, light, dark, tile } from './fabric.js';
import { THEME } from './theme.js';

const W = 2048; const H = 960;
const made = new Map();
function hills(id, n) {
  const key = `${id}${n}`;
  if (made.has(key)) return made.get(key);
  const t = THEME[id]; const f = [t.far, t.mid, t.near][n];
  const c = cv(W, H); const g = c.getContext('2d'); seed(id.charCodeAt(1) * 10 + n);
  const base = [450, 550, 660][n]; const amp = [90, 80, 60][n]; const ph = rnd() * 6; const k = [2, 3, 5][n];
  const y = (x) => base + Math.sin((x / W) * Math.PI * 2 * k + ph) * amp * 0.6 + Math.sin((x / W) * Math.PI * 2 * (k + 2) + ph * 2) * amp * 0.4;
  const top = []; for (let x = -40; x <= W + 40; x += 16) top.push([x, y(x)]);
  // 丘の後ろに立つ物
  const obj = (x, o) => { for (const q of [x, x - W, x + W]) if (q > -260 && q < W + 260) { g.save(); g.translate(q, y((x + W) % W) + 14); o(); g.restore(); } };
  for (let i = 0; i < [5, 7, 9][n]; i++) { const x = rnd() * W; const s = 0.7 + rnd() * 0.7; const a = rnd(); const col = [t.trim, t.land[1], '#f0c850', light(t.trim, 0.4)][i % 4]; obj(x, () => { g.scale(s, s); thing(g, id, n, a, light(col, [0.5, 0.3, 0.12][n])); }); }
  patch(g, [...top, [W + 40, H + 60], [-40, H + 60]], pat(g, ...f), { edge: dark(f[1], 0.12), thread: light(f[1], 0.65), inn: 13, sw: 3, on: 14, off: 10, sh: 7, blur: 14 });
  // 丘の上の、縫い付けた小さな布
  for (let i = 0; i < [3, 5, 6][n]; i++) { const x = 90 + rnd() * (W - 180); const yy = y(x) + 70 + rnd() * 120; const r = 26 + rnd() * 26; patch(g, [[x - r, yy - r * 0.8], [x + r, yy - r], [x + r * 0.9, yy + r], [x - r * 1.1, yy + r * 0.8]], pat(g, ['dots', 'stripe', 'flower', 'gingham'][i % 4], light(f[1], 0.25), light(t.trim, 0.45), 64), { sh: 2, blur: 3, thread: '#fff8ea', inn: 5, sw: 2, on: 6, off: 5 }); }
  if (n < 2) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = [0.4, 0.2][n]; g.fillStyle = t.sky[0]; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  made.set(key, c);
  return c;
}

function thing(g, id, n, a, col) {
  if (id === 'a1') { // 木：フェルトの丸
    patch(g, [[-8, 0], [-6, -80], [6, -80], [8, 0]], '#a9784f', { stitch: false, sh: 3 });
    if (a < 0.5) patch(g, ellipse(0, -110, 48, 54), pat(g, 'felt', col), { thread: '#fff8ea', inn: 8 }); else for (let i = 0; i < 3; i++) patch(g, [[-50 + i * 11, -50 - i * 34], [0, -120 - i * 34], [50 - i * 11, -50 - i * 34]], pat(g, 'felt', col), { thread: '#fff8ea', inn: 8 });
  } else if (id === 'a2') { // 大きな糸巻きの塔
    const h = 150 + a * 120; g.fillStyle = '#c99763'; g.fillRect(-46, -14, 92, 20); g.fillStyle = col; g.fillRect(-34, -h, 68, h - 12);
    for (let i = 0; i < h / 6; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.2)' : 'rgba(60,20,20,.1)'; g.fillRect(-34, -h + i * 6, 68, 3); }
    g.fillStyle = '#d9ab78'; g.fillRect(-46, -h - 16, 92, 18);
  } else if (id === 'a3') { // 毛糸玉の木
    const h = 90 + a * 90; const r = 44 + a * 16; patch(g, [[-9, 0], [-7, -h], [7, -h], [9, 0]], '#9a6b4b', { stitch: false, sh: 3 });
    g.save(); g.shadowColor = 'rgba(40,20,20,.35)'; g.shadowBlur = 8; g.shadowOffsetY = 5; g.fillStyle = col; g.beginPath(); g.arc(0, -h - r * 0.6, r, 0, 7); g.fill(); g.restore();
    g.strokeStyle = dark(col, 0.16); g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(0, -h - r * 0.6, r, i * r * 0.17 + 3, 0.7, 0, 7); g.stroke(); if (i % 2) { g.beginPath(); g.ellipse(0, -h - r * 0.6, i * r * 0.17 + 3, r, 0.3, 0, 7); g.stroke(); } }
  } else if (id === 'a4') { // 干したシャツ・アイロンの山
    if (a < 0.5) { patch(g, [[-60, -150], [-26, -166], [26, -166], [60, -150], [48, -112], [32, -122], [32, -40], [-32, -40], [-32, -122], [-48, -112]], pat(g, 'stripe', light(col, 0.4), col, 48), { thread: '#fff8ea', inn: 6 }); for (const x of [-92, 92]) { patch(g, [[x - 6, 6], [x - 5, -186], [x + 5, -186], [x + 6, 6]], '#b98553', { stitch: false, sh: 3 }); g.fillStyle = '#d8a56b'; g.beginPath(); g.arc(x, -190, 9, 0, 7); g.fill(); } g.lineCap = 'round'; for (const [c, w] of [['rgba(70,40,30,.35)', 5], ['#f3e6cf', 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-92, -182); g.quadraticCurveTo(0, -150, 92, -182); g.stroke(); } for (const x of [-26, 26]) { g.fillStyle = '#d8483a'; g.beginPath(); g.roundRect(x - 4, -178, 8, 22, 3); g.fill(); } } else patch(g, [[-70, 0], [-66, -40], [-10, -110], [30, -110], [70, 0]], pat(g, 'steel', light(col, 0.4), col), { stitch: false });
  } else { // 型紙と待ち針・巻いた反物
    const h = 120 + a * 110; if (a < 0.5) { patch(g, [[-40, 0], [-52, -h], [20, -h - 20], [46, -h * 0.4], [40, 0]], '#f4ead2', { thread: '#c96f5a', inn: 9 }); } else { patch(g, [[-28, 0], [-28, -h], [28, -h], [28, 0]], pat(g, 'stripe', light(col, 0.3), col, 48), { thread: '#fff8ea' }); patch(g, ellipse(0, -h, 28, 10), light(col, 0.5), { stitch: false, sh: 0 }); }
  }
}

let clouds = null;
function cloudSet() {
  if (clouds) return clouds;
  seed(77);
  return clouds = [0, 1, 2].map((i) => { const w = 260; const c = cv(w, 130); const g = c.getContext('2d'); g.shadowColor = 'rgba(90,60,40,.3)'; g.shadowBlur = 7; g.shadowOffsetY = 5; g.fillStyle = '#fffaf0'; g.beginPath(); for (const [x, y, r] of [[70, 74, 30], [110, 56, 38 + i * 4], [152, 64, 34], [188, 78, 24]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.rect(70, 74, 118, 28); g.fill(); g.shadowColor = 'transparent'; stitchLine(g, ellipse(130, 74, 68, 26), '#e6d6bb', { w: 2.2, on: 8, off: 7, close: true, shadow: false }); for (let k = 0; k < 90; k++) { g.strokeStyle = 'rgba(190,170,140,.25)'; g.beginPath(); const x = 50 + rnd() * 160; const y = 40 + rnd() * 60; g.moveTo(x, y); g.lineTo(x + rnd() * 8, y + rnd() * 5); g.stroke(); } return c; });
}

let skyC = new Map();
function sky(id) {
  if (skyC.has(id)) return skyC.get(id);
  const t = THEME[id]; const c = cv(640, 720); const g = c.getContext('2d');
  g.fillStyle = g.createPattern(tile('linen', t.sky[0], '#fff', 160), 'repeat'); g.fillRect(0, 0, 640, 720);
  const q = g.createLinearGradient(0, 100, 0, 720); q.addColorStop(0, `${t.sky[1]}00`); q.addColorStop(1, t.sky[1]); g.globalAlpha = 0.85; g.fillStyle = q; g.fillRect(0, 0, 640, 720);
  skyC.set(id, c); return c;
}

function drawArea(g, id, camx, camy, w, h, time) {
  const t = THEME[id]; const s = sky(id);
  for (let x = 0; x < w; x += 638) g.drawImage(s, x, 0, 640, h);
  // 刺しゅうの太陽
  const sx = w * 0.76 - camx * 0.008 % 200; const sy = 120 - camy * 0.02;
  g.save(); g.translate(sx, sy); g.rotate(time * 0.03);
  for (let i = 0; i < 18; i++) { g.rotate((Math.PI * 2) / 18); g.strokeStyle = t.sun; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(i % 2 ? 62 : 58, 0); g.lineTo(i % 2 ? 78 : 92, 0); g.stroke(); }
  g.restore();
  cloudSet().forEach((c, i) => { for (let k = 0; k < 2; k++) { const x = ((((i * 460 + k * 1300 - camx * (0.05 + i * 0.02) + time * (5 + i * 2)) % 2600) + 2600) % 2600) - 280; g.drawImage(c, x, 50 + i * 74 - camy * 0.04 + k * 30); } });
  button(g, sx, sy, 46, t.sun, { thread: dark(t.sun, 0.5), rot: time * 0.03 }); // 雲より手前に。半分隠れると、穴が目に見える（物に顔は付けない）
  [0.12, 0.25, 0.42].forEach((p, n) => {
    const c = hills(id, n); const ox = ((-camx * p) % W + W) % W; const y = h - H + [60, 90, 150][n] - camy * p * 0.42;
    for (let x = ox - W; x < w; x += W) g.drawImage(c, Math.round(x), y);
  });
}

// 場所の境目は、行く先の景色を重ねて変える
export function drawBack(g, map, camx, camy, w, h, time) {
  const mid = camx + w / 2; const as = map.areas;
  let i = as.findIndex((a) => mid < a.x2); if (i < 0) i = as.length - 1;
  const cy = camy + h * 0.62;
  const a = as[i]; const R = 420;
  drawArea(g, a.id, camx, cy, w, h, time);
  const near = as[i + 1] && a.x2 - mid < R ? [as[i + 1], 0.5 - (a.x2 - mid) / (2 * R)] : i > 0 && mid - a.x1 < R ? [as[i - 1], 0.5 - (mid - a.x1) / (2 * R)] : null;
  if (near) { g.save(); g.globalAlpha = near[1]; drawArea(g, near[0].id, camx, cy, w, h, time); g.restore(); }
}
