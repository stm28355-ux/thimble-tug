// 敵と物の絵。フェルトの部品を先に描いておき、動かして重ねる。
import { cv, pat, patch, ellipse, button, stitchLine, dark, light, seed, rnd } from './fabric.js';
import { INK, RED } from './theme.js';

const TAU = Math.PI * 2; const Q = 2.4;
const cache = new Map();
function spr(key, w, h, fn) { // まん中が (0,0) の絵
  let c = cache.get(key);
  if (!c) { c = cv(w * Q, h * Q); const g = c.getContext('2d'); g.__s = Q; g.scale(Q, Q); g.translate(w / 2, h / 2); fn(g); c.w = w; c.h = h; cache.set(key, c); }
  return c;
}
const put = (g, c, x = 0, y = 0) => g.drawImage(c, x - c.w / 2, y - c.h / 2, c.w, c.h);
const eye = (g, x, y, r = 3, look = 0) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r * 1.5, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(x + look, y, r, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + look + r * 0.3, y - r * 0.35, r * 0.34, 0, TAU); g.fill(); };
const brow = (g, x, y, d) => { g.strokeStyle = INK; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 4, y - d); g.lineTo(x + 4, y + d); g.stroke(); };
const fluff = (g, r, col, n = 150) => { seed(n); g.save(); g.shadowColor = 'rgba(40,20,30,.4)'; g.shadowBlur = 4; g.shadowOffsetY = 4; g.fillStyle = dark(col, 0.12); g.beginPath(); g.arc(0, 0, r * 0.9, 0, TAU); g.fill(); g.restore(); g.lineCap = 'round'; for (let i = 0; i < n; i++) { const a = rnd() * TAU; const q = Math.sqrt(rnd()) * r; const l = 4 + rnd() * 6; g.strokeStyle = [col, light(col, 0.35), dark(col, 0.2)][i % 3]; g.lineWidth = 1 + rnd() * 1.6; g.beginPath(); g.moveTo(Math.cos(a) * q, Math.sin(a) * q); g.quadraticCurveTo(Math.cos(a + 0.3) * (q + l * 0.6), Math.sin(a + 0.3) * (q + l * 0.6), Math.cos(a + 0.7) * (q + l * 0.5), Math.sin(a + 0.7) * (q + l * 0.5)); g.stroke(); } };

export function shadowAt(g, x, y, d, r) { // 地面の影
  if (d > 260) return;
  g.save(); g.globalAlpha = 0.26 * (1 - d / 280); g.fillStyle = '#2a1420'; g.beginPath(); g.ellipse(x, y + d + 1, r * (1 - d / 500), 5, 0, 0, TAU); g.fill(); g.restore();
}

export function drawEnt(g, w, e, x, y, time) {
  if (e.gone > 0 || e.hide || e.dead) return;
  if (e.fixed || e.prop) return drawProp(g, w, e, x, y, time);
  const t = e.t; const tell = e.st === 1 && !e.boss;
  g.save(); g.translate(x, y);
  if (e.born > 0) { e.born--; const s = 1 - e.born / 40; g.scale(s, s); }
  if (tell) g.translate(Math.sin(time * 70) * 1.8, 0);
  if (e.stun > 0 || e.pulled) g.rotate(Math.sin(time * 30 + e.hx) * 0.16);
  const f = e.dir < 0 ? -1 : 1;
  (DRAW[e.k] ?? DRAW.shot)(g, e, t, f, time, w);
  g.restore();
  if (e.flash > 0) { g.save(); g.globalAlpha = Math.min(0.75, e.flash / 14); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#fff2d0'; g.beginPath(); g.arc(x, y, e.r * 1.1, 0, TAU); g.fill(); g.restore(); }
  if (tell) { g.save(); g.translate(x, y - e.r - 24 - Math.abs(Math.sin(time * 14)) * 4); g.fillStyle = INK; g.beginPath(); g.roundRect(-7, -15, 14, 28, 6); g.fill(); g.fillStyle = '#ffd34d'; g.beginPath(); g.roundRect(-3.4, -11, 6.8, 13, 3); g.fill(); g.beginPath(); g.arc(0, 7.4, 3.4, 0, TAU); g.fill(); g.restore(); }
  if (e.stun > 0 && !e.pulled && !e.born) for (let i = 0; i < 3; i++) { const a = time * 5 + (i * TAU) / 3; g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(x + Math.cos(a) * e.r, y - e.r - 8 + Math.sin(a) * 5, 3, 0, TAU); g.fill(); }
  if (e.hp < e.mhp && !e.boss && e.foe) { const W = Math.max(26, e.r * 1.6); g.fillStyle = INK; g.fillRect(x - W / 2 - 1.5, y - e.r - 13, W + 3, 7); g.fillStyle = RED; g.fillRect(x - W / 2, y - e.r - 11.5, (W * e.hp) / e.mhp, 4); }
}

const DRAW = {
  dust(g, e, t, f) {
    g.save(); g.rotate((e.x - e.hx) * 0.055); put(g, spr('dust', 60, 60, (q) => fluff(q, 18, '#a797bd'))); g.restore();
    g.scale(f, 1); eye(g, 1, -2, 3.2, 1); eye(g, 11, -2, 3.2, 1); brow(g, 1, -9, 2); brow(g, 11, -9, -2);
  },
  moth(g, e, t, f) {
    const a = Math.sin(t * 0.32); g.scale(f, 1); g.rotate(-0.12);
    const wing = (s) => { g.save(); g.scale(1, s); put(g, spr('mothw', 60, 60, (q) => { patch(q, [[0, 2], [-20, -20], [-26, -6], [-20, 6], [-8, 8]].map(([x, y]) => [x + 8, y + 6]), pat(q, 'felt', '#e6b96e'), { thread: '#fff6df', inn: 4, sw: 1.6, on: 4, off: 3, sh: 2 }); q.fillStyle = '#a8553f'; q.beginPath(); q.arc(-10, -4, 4.6, 0, TAU); q.fill(); q.fillStyle = '#fff1cc'; q.beginPath(); q.arc(-10, -4, 2, 0, TAU); q.fill(); }), -8, -10); g.restore(); };
    g.globalAlpha = 0.85; wing(0.5 - a * 0.65); g.globalAlpha = 1;
    put(g, spr('mothb', 50, 40, (q) => { patch(q, ellipse(0, 2, 15, 10), pat(q, 'felt', '#f3e2bd'), { stitch: false, sh: 3 }); for (const i of [-7, -1]) { q.strokeStyle = '#b98a55'; q.lineWidth = 3; q.beginPath(); q.moveTo(i, -6); q.quadraticCurveTo(i + 3, 2, i, 10); q.stroke(); } q.strokeStyle = INK; q.lineWidth = 2; q.lineCap = 'round'; q.beginPath(); q.moveTo(10, -6); q.quadraticCurveTo(14, -16, 20, -16); q.moveTo(7, -7); q.quadraticCurveTo(8, -17, 13, -18); q.stroke(); }));
    eye(g, 10, 0, 3, 0.8); wing(0.75 + a * 0.6);
  },
  pin(g, e, t, f) {
    g.scale(f, 1); const st = Math.sin(t * 0.18) * (e.st === 0 ? 1 : 0);
    g.fillStyle = INK; g.fillRect(-8 + st * 3, 8, 7, 11); g.fillRect(3 - st * 3, 8, 7, 11);
    put(g, spr('pinb', 50, 50, (q) => { patch(q, [[-12, 12], [-13, -4], [-6, -14], [7, -14], [13, -4], [12, 12]], pat(q, 'felt', '#3d5f94'), { thread: '#ffe9b8', inn: 4, sw: 1.7, on: 4, off: 3, sh: 3 }); q.fillStyle = '#fbe0c2'; q.beginPath(); q.ellipse(3, -3, 8.5, 6.5, 0, 0, TAU); q.fill(); }));
    eye(g, 1, -3, 2.4, 0.7); eye(g, 8, -3, 2.4, 0.7); brow(g, 1, -8, 1.6); brow(g, 8, -8, -1.6);
    g.save(); g.translate(2, -10); g.rotate(e.st === 2 ? 1.52 : e.st === 1 ? 0.9 + (66 - e.stT) * 0.009 : 0.05); if (e.st) g.translate(4, e.st === 2 ? -10 : -4);
    g.strokeStyle = INK; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 2); g.lineTo(0, -26); g.stroke(); g.strokeStyle = '#eef2f7'; g.lineWidth = 2.4; g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(0, 2, 7.4, 0, TAU); g.fill(); g.fillStyle = '#ef5d5d'; g.beginPath(); g.arc(0, 2, 5.6, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(-1.6, 0, 1.6, 0, TAU); g.fill(); g.restore();
  },
  beetle(g, e, t, f) {
    g.scale(f, 1); const s = Math.sin(t * (e.st === 2 ? 0.5 : 0.14));
    g.strokeStyle = INK; g.lineWidth = 5; g.lineCap = 'round'; for (const [i, q] of [[-14, s], [0, -s], [13, s]]) { g.beginPath(); g.moveTo(i, 12); g.lineTo(i + q * 4, 26); g.stroke(); }
    put(g, spr('beetleh', 40, 40, (q) => patch(q, ellipse(0, 0, 12, 11), pat(q, 'felt', '#5b4a7a'), { stitch: false, sh: 3 })), 22, 8);
    eye(g, 26, 5, 2.8, 0.8); brow(g, 25, -1, -1.8);
    g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.moveTo(24, -2); g.quadraticCurveTo(30, -12, 36, -10); g.stroke();
    put(g, spr('beetles', 74, 74, (q) => button(q, 0, 0, 27, '#2f8f86', { thread: '#ffe28a', sh: 4 })), -2, -3);
    if (e.st === 1) { g.fillStyle = 'rgba(255,255,255,.7)'; const k = (84 - e.stT) / 84; g.beginPath(); g.arc(-30 - k * 12, 22, 5 * k, 0, TAU); g.arc(-38 - k * 12, 16, 3.4 * k, 0, TAU); g.fill(); }
  },
  hedge(g, e, t, f) {
    const roll = e.st === 2; g.save(); if (roll) g.rotate(t * 0.16 * f); else g.scale(f, 1);
    put(g, spr('hedge', 90, 90, (q) => {
      const cs = ['#f0c850', '#6db1b5', '#fff6df', '#8a6bb0', '#5d9e57'];
      for (let i = 0; i < 15; i++) { const a = -Math.PI * 1.12 + (i / 14) * Math.PI * 1.24; const L = 33 + (i % 2) * 5; q.strokeStyle = INK; q.lineWidth = 3.6; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(a) * L, Math.sin(a) * L); q.stroke(); q.strokeStyle = '#eef2f7'; q.lineWidth = 1.7; q.stroke(); q.fillStyle = INK; q.beginPath(); q.arc(Math.cos(a) * L, Math.sin(a) * L, 4.8, 0, TAU); q.fill(); q.fillStyle = cs[i % 5]; q.beginPath(); q.arc(Math.cos(a) * L, Math.sin(a) * L, 3.4, 0, TAU); q.fill(); }
      patch(q, ellipse(0, 3, 24, 21), pat(q, 'felt', '#e0503f'), { stitch: false, sh: 4 }); q.strokeStyle = '#a92f2c'; q.lineWidth = 2; for (const r of [-0.9, -0.3, 0.3, 0.9]) { q.beginPath(); q.ellipse(0, 3, Math.abs(Math.sin(r)) * 22 + 2, 20, 0, r < 0 ? Math.PI * 0.5 : Math.PI * 1.5, r < 0 ? Math.PI * 1.5 : Math.PI * 2.5); q.stroke(); }
      patch(q, [[-10, -17], [-4, -10], [0, -19], [4, -10], [11, -16], [6, -6], [-6, -6]], '#4f9150', { stitch: false, sh: 1 });
    }));
    if (!roll) { g.fillStyle = '#ffe3cf'; g.beginPath(); g.ellipse(13, 7, 11, 9, 0, 0, TAU); g.fill(); eye(g, 10, 5, 2.6, 0.7); eye(g, 18, 5, 2.6, 0.7); g.fillStyle = INK; g.beginPath(); g.arc(23, 9, 2.6, 0, TAU); g.fill(); }
    g.restore();
  },
  snip(g, e, t, f) {
    g.scale(f, 1); const near = e.st === 1; const o = near ? 0.55 * Math.abs(Math.sin(t * 0.4)) + 0.1 : 0.2 + Math.sin(t * 0.1) * 0.06; const wv = Math.sin(t * 0.3);
    const blade = (s) => { g.save(); g.translate(6, 0); g.rotate(s * o); put(g, spr('blade', 70, 24, (q) => { q.translate(-30, 0); q.fillStyle = INK; q.beginPath(); q.moveTo(0, -5); q.lineTo(38, -1); q.lineTo(38, 1); q.lineTo(0, 5); q.fill(); q.fillStyle = '#dfe6ee'; q.beginPath(); q.moveTo(1, -3); q.lineTo(34, 0); q.lineTo(1, 3); q.fill(); }), 30, 0); g.restore(); };
    g.save(); g.scale(1, 0.4 + wv * 0.7); put(g, spr('snipw', 50, 50, (q) => patch(q, [[8, 10], [-20, -18], [-24, -4], [-16, 8]], pat(q, 'felt', '#2c7d8c'), { thread: '#d8f3f3', inn: 4, sw: 1.5, on: 4, off: 3, sh: 2 })), -8, -12); g.restore();
    blade(-1); blade(1);
    put(g, spr('snipb', 56, 50, (q) => { q.strokeStyle = INK; q.lineWidth = 8; for (const s of [-1, 1]) { q.beginPath(); q.ellipse(-16, s * 7, 7, 5.4, s * 0.5, 0, TAU); q.stroke(); } q.strokeStyle = '#f0b03f'; q.lineWidth = 4.4; for (const s of [-1, 1]) { q.beginPath(); q.ellipse(-16, s * 7, 7, 5.4, s * 0.5, 0, TAU); q.stroke(); } patch(q, ellipse(0, 0, 14, 12), pat(q, 'felt', '#3b9aa8'), { stitch: false, sh: 3 }); }));
    eye(g, 5, -3, 3.4, 1); brow(g, 5, -10, -2);
    g.save(); g.scale(1, 0.4 - wv * 0.7); put(g, cache.get('snipw'), -4, -12); g.restore();
  },
  tape(g, e, t, f) {
    g.scale(f, 1); const L = e.n;
    if (L > 0 || e.st === 1) { const len = e.r + L; g.fillStyle = INK; g.fillRect(6, 0, len, 13); g.fillStyle = '#f6d23f'; g.fillRect(6, 1.6, len, 9.6); g.fillStyle = INK; for (let i = 14; i < len; i += 8) g.fillRect(i, 1.6, 1.4, i % 32 < 8 ? 6 : 3.4); }
    const hx = 12 + e.r * 0.6 + L;
    put(g, spr('tapeh', 40, 34, (q) => { patch(q, [[-10, -8], [6, -9], [14, -2], [14, 5], [6, 9], [-10, 8]], pat(q, 'felt', '#e8893a'), { stitch: false, sh: 3 }); q.fillStyle = '#c9ced8'; q.fillRect(11, -6, 5, 13); }), hx, 5);
    eye(g, hx, 0, 2.8, 0.8); brow(g, hx, -7, -1.8);
    put(g, spr('tapeb', 70, 70, (q) => { q.save(); q.shadowColor = 'rgba(40,20,30,.45)'; q.shadowBlur = 4; q.shadowOffsetY = 4; q.fillStyle = INK; q.beginPath(); q.roundRect(-25, -25, 48, 48, 15); q.fill(); q.restore(); q.fillStyle = '#e2574a'; q.beginPath(); q.roundRect(-22.5, -22.5, 43, 43, 13); q.fill(); button(q, -1, -1, 14, '#fff1d0', { sh: 1, holes: 2 }); q.fillStyle = 'rgba(255,255,255,.35)'; q.beginPath(); q.roundRect(-19, -20, 32, 6, 3); q.fill(); }), -4, 0);
  },
  ripper(g, e, t, f) {
    const a = e.st === 0 ? (e.ang ?? 1) * 0.5 + (f < 0 ? Math.PI * 0.5 : 0) : (e.ang ?? 1.57); const wv = Math.sin(t * 0.4);
    g.rotate(a); if (Math.cos(a) < 0) g.scale(1, -1);
    if (e.st !== 3) for (const s of [1, -1]) { g.save(); g.scale(1, s * (0.5 + wv * 0.4)); put(g, spr('ripw', 50, 40, (q) => patch(q, [[10, 8], [-14, -14], [-20, -2], [-8, 8]], '#f3c6d3', { thread: '#fff', inn: 3.5, sw: 1.3, on: 3, off: 3, sh: 1 })), -6, -13); g.restore(); }
    put(g, spr('rip', 96, 40, (q) => { q.save(); q.shadowColor = 'rgba(40,20,30,.4)'; q.shadowBlur = 3; q.shadowOffsetY = 3; q.fillStyle = INK; q.beginPath(); q.roundRect(-34, -9, 42, 18, 8); q.fill(); q.restore(); q.fillStyle = '#8455a8'; q.beginPath(); q.roundRect(-32, -7, 38, 14, 6); q.fill(); q.strokeStyle = INK; q.lineWidth = 6; q.lineCap = 'round'; q.beginPath(); q.moveTo(8, 0); q.lineTo(20, 0); q.lineTo(38, -4); q.moveTo(20, 0); q.quadraticCurveTo(23, 9, 30, 9); q.stroke(); q.strokeStyle = '#e6ecf3'; q.lineWidth = 3; q.stroke(); q.fillStyle = '#ef5d5d'; q.beginPath(); q.arc(31, 9, 3.6, 0, TAU); q.fill(); }));
    eye(g, -4, -1, 3, 0.8); brow(g, -4, -8, -1.6);
  },
  shot(g, e, t) {
    if (e.look === 'scale') { g.rotate(t * 0.05); g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, 10, 6, 0, 0, TAU); g.fill(); g.fillStyle = '#f6d98a'; g.beginPath(); g.ellipse(0, 0, 7.6, 4, 0, 0, TAU); g.fill(); return; }
    if (e.look === 'steam') { g.globalAlpha = Math.min(0.8, e.n / 40); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, e.r * 1.25, 0, TAU); g.arc(e.r * 0.7, -4, e.r * 0.8, 0, TAU); g.fill(); g.strokeStyle = 'rgba(200,120,140,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, e.r * 1.25, 0, TAU); g.stroke(); return; }
    if (e.look === 'pin') { g.rotate(Math.atan2(e.vy, e.vx)); g.strokeStyle = INK; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0); g.stroke(); g.strokeStyle = '#eef2f7'; g.lineWidth = 2.4; g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(-18, 0, 7, 0, TAU); g.fill(); g.fillStyle = '#f0c850'; g.beginPath(); g.arc(-18, 0, 5, 0, TAU); g.fill(); return; }
    g.fillStyle = INK; g.beginPath(); g.arc(0, 0, e.r + 2, 0, TAU); g.fill(); g.fillStyle = '#ef6a5a'; g.beginPath(); g.arc(0, 0, e.r, 0, TAU); g.fill();
  },
  mothq(g, e, t, f) {
    const a = Math.sin(t * (e.st === 2 ? 0.45 : 0.16)); g.scale(f, 1); if (e.st === 1) g.translate(Math.sin(t * 1.3) * 3, 0);
    const wing = (s, al) => { g.save(); g.globalAlpha = al; g.scale(1, s); put(g, spr('mqw', 170, 170, (q) => {
      patch(q, [[62, 60], [30, -20], [-18, -66], [-60, -62], [-74, -30], [-58, 2], [-66, 26], [-44, 48], [0, 60]], pat(q, 'flower', '#c96a8b', '#ffe6d0', 72), { thread: '#fff6df', inn: 8, sw: 2.6, edge: '#7a2f50' });
      for (const [x, y, r] of [[-34, -30, 17], [-30, 26, 11]]) { q.fillStyle = '#7a2f50'; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); button(q, x, y, r * 0.75, '#f0c850'); }
    }), -40, -50); g.restore(); };
    wing(0.5 - a * 0.55, 0.9);
    put(g, spr('mqb', 130, 110, (q) => {
      patch(q, [[-52, 24], [-30, -6], [6, -16], [30, -6], [34, 14], [14, 30], [-20, 34]], pat(q, 'felt', '#f7e6c4'), { thread: '#d99a5b', inn: 7 });
      for (const i of [-34, -18, -2]) { q.strokeStyle = '#c98b52'; q.lineWidth = 5; q.beginPath(); q.moveTo(i, -2); q.quadraticCurveTo(i + 8, 14, i, 30); q.stroke(); }
      for (let i = 0; i < 9; i++) patch(q, ellipse(12 + Math.cos(i * 0.7) * 17, 4 + Math.sin(i * 0.7) * 15, 9, 7, 10, i), '#fffaf0', { stitch: false, sh: 1, hi: false });
      patch(q, ellipse(30, -10, 20, 18), pat(q, 'felt', '#fbefd6'), { stitch: false, sh: 3 });
      patch(q, [[18, -26], [14, -44], [24, -36], [31, -50], [38, -36], [48, -43], [43, -24]], '#f0c850', { stitch: false, sh: 2, edge: '#a87a1a' });
      q.strokeStyle = INK; q.lineWidth = 3; q.lineCap = 'round'; q.beginPath(); q.moveTo(42, -20); q.quadraticCurveTo(56, -34, 60, -24); q.stroke();
    }));
    eye(g, 30, -10, 4.2, 1); eye(g, 42, -10, 4, 1); g.strokeStyle = INK; g.lineWidth = 2; for (const q of [30, 42]) { g.beginPath(); g.moveTo(q + 4, -15); g.lineTo(q + 9, -18); g.stroke(); }
    g.beginPath(); g.moveTo(34, 0); g.quadraticCurveTo(38, 4, 42, 0); g.stroke();
    wing(0.85 + a * 0.5, 1);
  },
};
export function icon(g, k, x, y, s = 1) { // 説明や案内に置く、小さな絵
  g.save(); g.translate(x, y); g.scale(s, s); drawEnt(g, { flags: { tears: [] }, thread: [] }, { k, x: 0, y: 0, hx: 0, hy: 0, r: 20, dir: 1, t: 20, st: 0, stT: 0, hp: 1, mhp: 1, n: 0, stun: 0, gone: 0, flash: 0, book: true, prop: ['bell', 'popo', 'weight'].includes(k), fixed: k === 'button' || k === 'pulley', foe: 1 }, 0, 0, 0.3); g.restore();
}
export const setDraw = (o) => Object.assign(DRAW, o);

function drawProp(g, w, e, x, y, time) {
  const hang = (len) => { if (e.book) return; g.strokeStyle = 'rgba(40,20,30,.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(e.hx + 2, e.hy - len); g.lineTo(x + 2, y - e.r + 8); g.stroke(); g.strokeStyle = '#a9784f'; g.lineWidth = 3; g.beginPath(); g.moveTo(e.hx, e.hy - len); g.lineTo(x, y - e.r + 6); g.stroke(); };
  if (e.k === 'weight') { hang(700); g.save(); g.translate(x, y); g.rotate((e.hx - x) * -0.01); put(g, spr('weight', 80, 90, (q) => { q.strokeStyle = INK; q.lineWidth = 8; q.beginPath(); q.arc(0, -25, 8, 0, TAU); q.stroke(); q.strokeStyle = '#8f96a8'; q.lineWidth = 4; q.stroke(); q.save(); q.shadowColor = 'rgba(40,20,30,.5)'; q.shadowBlur = 5; q.shadowOffsetY = 5; q.fillStyle = INK; q.beginPath(); q.moveTo(-15, -20); q.lineTo(15, -20); q.lineTo(29, 24); q.quadraticCurveTo(0, 31, -29, 24); q.closePath(); q.fill(); q.restore(); const k = q.createLinearGradient(-26, 0, 26, 0); k.addColorStop(0, '#4c5268'); k.addColorStop(0.35, '#9aa3bb'); k.addColorStop(1, '#3d4257'); q.fillStyle = k; q.beginPath(); q.moveTo(-13, -17.4); q.lineTo(13, -17.4); q.lineTo(26, 22); q.quadraticCurveTo(0, 28, -26, 22); q.closePath(); q.fill(); q.fillStyle = '#ffe28a'; q.font = 'bold 21px Georgia,serif'; q.textAlign = 'center'; q.fillText('12', 0, 14); })); g.restore(); return; }
  if (e.k === 'bell') { hang(700); g.save(); g.translate(x, y); g.rotate(Math.sin(time * 2 + e.hx) * 0.12); put(g, spr('bell', 60, 60, (q) => { q.save(); q.shadowColor = 'rgba(40,20,30,.5)'; q.shadowBlur = 4; q.shadowOffsetY = 4; q.fillStyle = INK; q.beginPath(); q.arc(0, 0, 21, 0, TAU); q.fill(); q.restore(); const k = q.createRadialGradient(-7, -8, 2, 0, 0, 22); k.addColorStop(0, '#fff3b8'); k.addColorStop(0.5, '#f2bf3a'); k.addColorStop(1, '#a8741a'); q.fillStyle = k; q.beginPath(); q.arc(0, 0, 18.6, 0, TAU); q.fill(); q.strokeStyle = '#a8741a'; q.lineWidth = 3; q.beginPath(); q.moveTo(-18, 0); q.quadraticCurveTo(0, 6, 18, 0); q.stroke(); q.strokeStyle = INK; q.lineWidth = 3.4; q.lineCap = 'round'; q.beginPath(); q.moveTo(0, 6); q.lineTo(0, 16); q.stroke(); q.fillStyle = INK; q.beginPath(); q.arc(0, 7, 3.4, 0, TAU); q.fill(); })); g.restore(); return; }
  if (e.k === 'popo') { hang(700); g.save(); g.translate(x, y); const s = 1 + Math.sin(time * 3 + e.hx) * 0.04; g.scale(s, 2 - s); put(g, spr('popo', 64, 70, (q) => { patch(q, [[-8, -14], [8, -14], [20, 2], [18, 20], [0, 25], [-18, 20], [-20, 2]], pat(q, 'flower', '#b39adf', '#fff6df', 48), { thread: '#fff', inn: 5, sw: 1.8, on: 5, off: 4 }); patch(q, [[-13, -28], [0, -22], [13, -28], [8, -14], [-8, -14]], '#cdbaf0', { stitch: false, sh: 2 }); q.strokeStyle = '#e0503f'; q.lineWidth = 5; q.beginPath(); q.moveTo(-9, -14); q.lineTo(9, -14); q.stroke(); })); g.restore(); g.save(); g.globalAlpha = 0.6; for (let i = 0; i < 3; i++) { const k = (time * 0.4 + i / 3) % 1; g.fillStyle = '#e9d8ff'; g.beginPath(); g.arc(x + Math.sin(k * 6 + i * 2) * 14, y - 20 - k * 40, 3 * (1 - k), 0, TAU); g.fill(); } g.restore(); return; }
  if (e.k === 'button') { put(g, spr('button', 90, 90, (q) => { patch(q, ellipse(0, 0, 33, 33, 18), pat(q, 'felt', '#fff1d6'), { thread: '#d9483a', inn: 5, sw: 2, on: 6, off: 5 }); button(q, 0, 0, 22, '#f0b03f', { thread: '#d9483a' }); }), x, y); return; }
  if (e.k === 'pulley') { // 線の上を動く滑車
    if (!e.book && e.per) { g.lineCap = 'round'; for (const [c, lw] of [[INK, 7], ['#b98553', 3.4]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(e.hx - e.dx - 30 * (e.dx ? 1 : 0), e.hy - e.dy - 30 * (e.dy ? 1 : 0)); g.lineTo(e.hx + e.dx + 30 * (e.dx ? 1 : 0), e.hy + e.dy + 30 * (e.dy ? 1 : 0)); g.stroke(); } }
    g.save(); g.translate(x, y); g.rotate(((x - e.hx) + (y - e.hy)) * 0.035); put(g, spr('pulley', 80, 80, (q) => { q.save(); q.shadowColor = 'rgba(40,20,30,.5)'; q.shadowBlur = 5; q.shadowOffsetY = 5; q.fillStyle = INK; q.beginPath(); q.arc(0, 0, 27, 0, TAU); q.fill(); q.restore(); q.fillStyle = '#c08a52'; q.beginPath(); q.arc(0, 0, 24.6, 0, TAU); q.fill(); q.strokeStyle = '#8f5f34'; q.lineWidth = 4; q.beginPath(); q.arc(0, 0, 18, 0, TAU); q.stroke(); q.lineWidth = 5; for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; q.beginPath(); q.moveTo(Math.cos(a) * 17, Math.sin(a) * 17); q.lineTo(-Math.cos(a) * 17, -Math.sin(a) * 17); q.stroke(); } button(q, 0, 0, 9, '#d8483a', { sh: 1, holes: 2 }); q.strokeStyle = 'rgba(255,255,255,.4)'; q.lineWidth = 3; q.beginPath(); q.arc(0, 0, 22, 3.5, 5.2); q.stroke(); })); g.restore(); return; }
  if (e.k === 'eyelet') { const done = w.flags.tears.includes(e.tear); g.save(); g.translate(x, y); if (!done) { const s = 1 + Math.sin(time * 5) * 0.08; g.strokeStyle = 'rgba(224,64,47,.55)'; g.lineWidth = 3; g.setLineDash([5, 5]); g.beginPath(); g.arc(0, 0, 25 * s, 0, TAU); g.stroke(); g.setLineDash([]); } g.globalAlpha = done ? 0.35 : 1; put(g, spr('eyelet', 60, 60, (q) => { patch(q, ellipse(0, 0, 21, 21, 16), pat(q, 'felt', '#fff1d6'), { stitch: false, sh: 3 }); q.strokeStyle = INK; q.lineWidth = 11; q.beginPath(); q.arc(0, 0, 11, 0, TAU); q.stroke(); q.strokeStyle = '#e8c15a'; q.lineWidth = 7; q.stroke(); q.strokeStyle = 'rgba(255,255,255,.7)'; q.lineWidth = 2; q.beginPath(); q.arc(0, 0, 12, 3.6, 5.2); q.stroke(); q.fillStyle = '#4a2f38'; q.beginPath(); q.arc(0, 0, 7.4, 0, TAU); q.fill(); })); g.restore(); }
}
export { put, spr, eye, brow, fluff, stitchLine };
