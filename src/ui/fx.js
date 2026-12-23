// 効果：綿・糸くず・刺しゅうの火花・数字・ゆれ
import { xstitch, light, FONT } from './fabric.js';
import { INK, RED } from './theme.js';
const TAU = Math.PI * 2;
export class Fx {
  constructor() { this.p = []; this.txt = []; this.ring = []; this.ghost = []; this.shake = 0; this.kick = 0; this.zoom = 0; this.flash = 0; this.cuts = []; }
  add(o) { if (this.p.length < 420) this.p.push({ vx: 0, vy: 0, g: 500, life: 0.6, t: 0, r: 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, k: 'cotton', c: '#fffaf0', drag: 1.5, ...o }); }
  burst(x, y, n, v, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; const s = v * (0.35 + Math.random() * 0.9); this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * 0.25, r: (o.r ?? 6) * (0.6 + Math.random() * 0.8), life: (o.life ?? 0.7) * (0.7 + Math.random() * 0.6), ...(o.k ? { k: o.k } : {}), ...(o.cs ? { c: o.cs[i % o.cs.length] } : {}), ...(o.g != null ? { g: o.g } : {}) }); } }
  num(x, y, P, big, sub) { this.txt.push({ x, y, s: String(P).replace(/\B(?=(\d{3})+$)/g, ','), t: 0, big, sub, vx: (Math.random() - 0.5) * 30 }); if (this.txt.length > 24) this.txt.shift(); }
  word(x, y, s, c = '#fff6df', cell = 2.4) { this.txt.push({ x, y, s, t: 0, word: c, cell, vx: 0 }); }
  wave(x, y, R, c) { this.ring.push({ x, y, R, t: 0, c }); }

  update(dt) {
    for (const q of this.p) { q.t += dt; q.vy += q.g * dt; const d = Math.exp(-q.drag * dt); q.vx *= d; q.vy *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; }
    this.p = this.p.filter((q) => q.t < q.life);
    for (const q of this.txt) { q.t += dt; q.x += q.vx * dt; q.y -= (q.t < 0.18 ? 190 : 26) * dt; } this.txt = this.txt.filter((q) => q.t < (q.big ? 1.5 : q.word ? 1.6 : 0.9));
    for (const q of this.ring) q.t += dt; this.ring = this.ring.filter((q) => q.t < 0.45);
    for (const q of this.ghost) q.t += dt; this.ghost = this.ghost.filter((q) => q.t < 0.22);
    for (const q of this.cuts) q.t += dt; this.cuts = this.cuts.filter((q) => q.t < 0.8);
    this.shake = Math.max(0, this.shake - dt * 46 - this.shake * dt * 3); this.kick *= Math.exp(-9 * dt); this.flash = Math.max(0, this.flash - dt * 5);
  }

  draw(g) {
    for (const q of this.ghost) { g.save(); g.globalAlpha = 0.32 * (1 - q.t / 0.22); g.strokeStyle = q.c; g.lineWidth = 20 * (1 - q.t / 0.3); g.lineCap = 'round'; g.beginPath(); g.moveTo(q.x0, q.y0); g.lineTo(q.x1, q.y1); g.stroke(); g.restore(); }
    for (const q of this.p) {
      const a = Math.min(1, (1 - q.t / q.life) * 2.2); g.globalAlpha = a;
      if (q.k === 'cotton') { g.fillStyle = 'rgba(150,120,110,.5)'; g.beginPath(); g.arc(q.x + 1, q.y + 2, q.r, 0, TAU); g.fill(); g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, q.r, 0, TAU); g.arc(q.x + q.r * 0.7, q.y - q.r * 0.2, q.r * 0.7, 0, TAU); g.fill(); } else if (q.k === 'x') { g.save(); g.translate(q.x, q.y); g.rotate(q.rot * 0.2); g.lineCap = 'round'; for (const [c, w] of [[INK, q.r * 0.75], [q.c, q.r * 0.42]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-q.r, -q.r); g.lineTo(q.r, q.r); g.moveTo(q.r, -q.r); g.lineTo(-q.r, q.r); g.stroke(); } g.restore(); } else if (q.k === 'str') { g.save(); g.translate(q.x, q.y); g.rotate(q.rot); g.strokeStyle = q.c; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-q.r, 0); g.quadraticCurveTo(0, -q.r, q.r, 0); g.stroke(); g.restore(); } else { g.save(); g.translate(q.x, q.y); g.rotate(q.rot); g.fillStyle = q.c; g.fillRect(-q.r * 0.7, -q.r * 0.5, q.r * 1.4, q.r); g.restore(); }
    }
    g.globalAlpha = 1;
    for (const q of this.ring) { const k = q.t / 0.45; const e = 1 - (1 - k) ** 3; g.save(); g.globalAlpha = 1 - k; g.strokeStyle = q.c; g.lineWidth = 9 * (1 - k) + 1; g.setLineDash([16, 11]); g.lineCap = 'round'; g.beginPath(); g.arc(q.x, q.y, q.R * e, 0, TAU); g.stroke(); g.restore(); }
    for (const q of this.cuts) { for (const s of [-1, 1]) { g.save(); g.globalAlpha = 1 - q.t / 0.8; g.translate(q.x, q.y + q.t * q.t * 240); g.rotate(s * (0.5 + q.t * 2)); g.strokeStyle = RED; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(s * 6, 0); g.quadraticCurveTo(s * 22, -9, s * 40, 3); g.stroke(); g.restore(); } }
    for (const q of this.txt) {
      if (q.word) { const c = xstitch(q.s, q.word, q.cell, { outline: INK, px: 16 }); g.globalAlpha = Math.min(1, (1.6 - q.t) * 3); g.drawImage(c, q.x - c.lw / 2, q.y - c.lh, c.lw, c.lh); g.globalAlpha = 1; continue; }
      const n = q.s.length; const cell = q.big ? Math.min(9, 4.6 + Math.log10(Math.max(1, Number(q.s.replace(/,/g, '')))) * 1.35) : 3.1; const c = xstitch(q.s, q.big ? '#ffd34d' : '#fff6df', cell, { outline: INK });
      const life = q.big ? 1.5 : 0.9; const k = q.t < 0.1 ? 0.5 + (q.t / 0.1) * 0.8 : 1.3 - Math.min(0.3, (q.t - 0.1) * 2.6); g.globalAlpha = Math.min(1, (life - q.t) * 4);
      g.save(); g.translate(q.x, q.y); g.scale(k, k); g.drawImage(c, -c.lw / 2, -c.lh / 2, c.lw, c.lh); if (q.sub) { g.font = `bold 15px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 5; g.strokeText(q.sub, 0, c.lh / 2 + 1); g.fillStyle = '#fff6df'; g.fillText(q.sub, 0, c.lh / 2 + 1); } g.restore(); g.globalAlpha = 1; if (n > 99) break;
    }
  }
}
export { light };
