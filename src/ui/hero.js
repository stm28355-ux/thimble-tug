// 指ぬき帽の子の絵と動き。伸び縮み・傾き・足の運び・マフラーで、動きの勢いを見せる。
import { INK, RED } from './theme.js';
import { dark, light } from './fabric.js';

const TAU = Math.PI * 2;
export class Hero {
  constructor() { this.run = 0; this.sq = 1; this.sv = 0; this.lean = 0; this.blink = 200; this.scarf = null; this.wasG = true; this.face = 1; this.roll = 0; }

  // 見た目だけの動き（dt は世界の時間の秒）
  update(p, dt, x, y) {
    if (this.wasG && !p.ground && p.vy < -200) this.sv += 6;
    if (!this.wasG && p.ground) this.sv -= 7;
    this.wasG = p.ground;
    this.sv += (1 - this.sq) * 420 * dt - this.sv * 16 * dt; this.sq += this.sv * dt * 3; this.sq = Math.max(0.62, Math.min(1.4, this.sq));
    const s = p.ground ? Math.hypot(p.vx, p.vy) * Math.sign(p.vx) : 0;
    this.run += Math.abs(s) * dt * 0.052;
    this.lean += ((p.ground ? p.vx / 350 * 0.16 : p.vx / 900 * 0.3) - this.lean) * Math.min(1, dt * 14);
    this.face += (p.face - this.face) * Math.min(1, dt * 24);
    if (--this.blink < 0) this.blink = 160 + ((this.run * 977) % 200);
    // マフラー：点を糸でつないで引きずる
    const ax = x - p.face * 5; const ay = y - 5;
    if (!this.scarf || Math.hypot(this.scarf[0].x - ax, this.scarf[0].y - ay) > 260) this.scarf = Array.from({ length: 8 }, (_, i) => ({ x: ax - i * 6 * p.face, y: ay, ox: ax, oy: ay }));
    const c = this.scarf; const n = Math.min(3, Math.max(1, Math.round(dt * 120)));
    for (let k = 0; k < n; k++) {
      c[0].x = ax; c[0].y = ay;
      for (let i = 1; i < c.length; i++) { const q = c[i]; const vx = (q.x - q.ox) * 0.9; const vy = (q.y - q.oy) * 0.9; q.ox = q.x; q.oy = q.y; q.x += vx - p.face * 0.12; q.y += vy + 0.11; }
      for (let it = 0; it < 3; it++) for (let i = 1; i < c.length; i++) { const a = c[i - 1]; const b = c[i]; const dx = b.x - a.x; const dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; const m = (d - 6) / d; if (i === 1) { b.x -= dx * m; b.y -= dy * m; } else { a.x += dx * m * 0.5; a.y += dy * m * 0.5; b.x -= dx * m * 0.5; b.y -= dy * m * 0.5; } }
    }
  }

  draw(g, w, x, y, aim) {
    const p = w.p; const t = w.t;
    // マフラー
    if (this.scarf) {
      const c = this.scarf; g.lineCap = 'round'; g.lineJoin = 'round';
      const line = () => { g.beginPath(); g.moveTo(c[0].x, c[0].y); for (let i = 1; i < c.length - 1; i++) g.quadraticCurveTo(c[i].x, c[i].y, (c[i].x + c[i + 1].x) / 2, (c[i].y + c[i + 1].y) / 2); };
      g.strokeStyle = dark(RED, 0.45); g.lineWidth = 11; line(); g.stroke(); g.strokeStyle = RED; g.lineWidth = 8; line(); g.stroke(); g.save(); g.setLineDash([4, 5]); g.strokeStyle = '#ffd9c0'; g.lineWidth = 1.6; line(); g.stroke(); g.restore();
    }
    if (p.inv > 0 && !p.dash && !p.reel && p.hurt <= 0 && Math.floor(w.real / 7) % 2 && !p.dead) return;
    g.save(); g.translate(x, y + 17);
    const dash = p.dash || p.reel; const f = this.face < 0 ? -1 : 1;
    let ang = p.dead ? Math.min(1.5, (130 - p.dead) * 0.05) : this.lean;
    let sx = 1 / this.sq; let sy = this.sq;
    if (dash) { const a = Math.atan2(dash.dy, dash.dx); g.translate(0, -17); g.rotate(a); if (Math.cos(a) < 0) g.scale(1, -1); g.scale(1.22, 0.84); g.rotate(0.35); g.translate(0, 17); ang = 0; sx = 1; sy = 1; } else { g.rotate(ang); g.scale(f * sx, sy); }
    const air = !p.ground && !dash;
    const st = Math.sin(this.run * TAU * 0.5); const moving = p.ground && Math.abs(p.vx) > 30;
    const bob = moving ? Math.abs(Math.cos(this.run * TAU * 0.5)) * 2.6 : p.ground ? Math.sin(t * 0.03) * 0.8 : 0;
    // 足
    const boot = (ox, oy, r) => { g.save(); g.translate(ox, oy); g.rotate(r); g.fillStyle = INK; g.beginPath(); g.roundRect(-6.5, -9, 14, 11, 4); g.fill(); g.fillStyle = '#7a4a34'; g.beginPath(); g.roundRect(-5, -7.6, 11, 8, 3); g.fill(); g.restore(); };
    if (dash) { boot(-15, -11, 0.7); boot(-12, -5, 0.9); } else if (air) { const u = Math.max(-1, Math.min(1, p.vy / 500)); boot(-7, -3 - u * 2, 0.35 + u * 0.2); boot(6, -6 + u * 4, -0.25 + u * 0.4); } else if (moving) { boot(-1 + st * 9, -Math.max(0, -Math.cos(this.run * TAU * 0.5)) * 6, st * 0.4); boot(1 - st * 9, -Math.max(0, Math.cos(this.run * TAU * 0.5)) * 6, -st * 0.4); } else { boot(-6, 0, 0); boot(5, 0, 0); }
    g.translate(0, -bob);
    // 背中の針
    if (!dash && !aim) { g.save(); g.translate(-5, -20); g.rotate(-2.15); this.needle(g, 34); g.restore(); }
    // 上着
    g.fillStyle = INK; g.beginPath(); g.moveTo(-11, -5); g.quadraticCurveTo(-11, -24, -4, -25); g.lineTo(5, -25); g.quadraticCurveTo(11, -23, 13, -5); g.closePath(); g.fill();
    g.fillStyle = '#e9ad3c'; g.beginPath(); g.moveTo(-9, -6.5); g.quadraticCurveTo(-9, -22, -3, -23); g.lineTo(4, -23); g.quadraticCurveTo(9, -21, 11, -6.5); g.closePath(); g.fill();
    g.strokeStyle = '#fff3d6'; g.lineWidth = 1.4; g.setLineDash([3, 2.6]); g.beginPath(); g.moveTo(-8, -9); g.lineTo(10, -9); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#d9483a'; g.beginPath(); g.arc(4, -15, 2.6, 0, TAU); g.fill();
    // 腕
    const arm = dash ? -0.2 : aim ? -0.5 : air ? -1.1 : moving ? st * 0.9 : 0.15;
    g.save(); g.translate(1, -20); g.rotate(arm); g.strokeStyle = INK; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(9, 7); g.stroke(); g.strokeStyle = '#d99a2b'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#f7d8b6'; g.beginPath(); g.arc(10, 8, 3.4, 0, TAU); g.fill(); g.restore();
    // 頭
    g.translate(1, -34); g.rotate(dash ? -0.2 : -this.lean * 0.5);
    g.fillStyle = '#8b4a35'; g.beginPath(); g.ellipse(-2, 2, 15, 13, 0, 0, TAU); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(1, 0, 14.4, 0, TAU); g.fill();
    g.fillStyle = '#fbe0c2'; g.beginPath(); g.arc(1, 0, 12.6, 0, TAU); g.fill();
    g.fillStyle = '#8b4a35'; g.beginPath(); g.moveTo(-12, 1); g.quadraticCurveTo(-13, -12, 1, -13); g.quadraticCurveTo(13, -12, 13, -4); g.quadraticCurveTo(6, -7, 2, -4); g.quadraticCurveTo(-3, -7, -7, 3); g.closePath(); g.fill();
    g.fillStyle = 'rgba(240,120,100,.55)'; g.beginPath(); g.ellipse(-3, 5, 3, 2, 0, 0, TAU); g.ellipse(10, 5, 2.4, 2, 0, 0, TAU); g.fill();
    g.fillStyle = INK; const bl = this.blink < 8 || p.hurt > 0 || p.dead;
    if (bl) { g.strokeStyle = INK; g.lineWidth = 1.8; g.beginPath(); if (p.hurt > 0 || p.dead) { g.moveTo(-2, -1); g.lineTo(2, 1.4); g.lineTo(-2, 3); g.moveTo(11, -1); g.lineTo(7, 1.4); g.lineTo(11, 3); } else { g.moveTo(-1, 1); g.lineTo(3, 1); g.moveTo(7, 1); g.lineTo(11, 1); } g.stroke(); } else for (const ex of [1, 8.4]) { g.beginPath(); g.ellipse(ex, 0.8, 2.1, aim ? 2.3 : 3.1, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + 0.7, -0.6, 0.9, 0, TAU); g.fill(); g.fillStyle = INK; }
    // 指ぬきの帽子
    g.translate(-1, -8); g.rotate(-0.12);
    g.fillStyle = INK; g.beginPath(); g.moveTo(-14.5, 3); g.lineTo(-11, -15); g.quadraticCurveTo(0, -23, 12, -15); g.lineTo(16, 3); g.quadraticCurveTo(0, 8, -14.5, 3); g.fill();
    const q = g.createLinearGradient(-13, 0, 14, 0); q.addColorStop(0, '#8f96a6'); q.addColorStop(0.35, '#f4f7fb'); q.addColorStop(0.7, '#b9c0cd'); q.addColorStop(1, '#7d8494');
    g.fillStyle = q; g.beginPath(); g.moveTo(-12.6, 1.6); g.lineTo(-9.6, -13.6); g.quadraticCurveTo(0, -20.6, 10.6, -13.6); g.lineTo(14, 1.6); g.quadraticCurveTo(0, 6, -12.6, 1.6); g.fill();
    g.fillStyle = 'rgba(60,60,85,.5)'; for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-7.6 + i * 4 + (r % 2) * 1.6, -12 + r * 4.3, 0.95, 0, TAU); g.fill(); }
    g.strokeStyle = '#e8b13c'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-12, 1); g.quadraticCurveTo(0, 5, 13.4, 1); g.stroke();
    g.restore();
    if (p.gliding) { g.save(); g.translate(x, y - 34); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 36, Math.PI, 0); g.fill(); ['#e2574a', '#fff6df', '#e2574a', '#fff6df'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 33.5, Math.PI + (i * Math.PI) / 4, Math.PI + ((i + 1) * Math.PI) / 4); g.fill(); }); g.strokeStyle = '#8b5a3c'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 26); g.stroke(); g.restore(); }
    if (dash) { g.save(); g.translate(x, y); g.rotate(Math.atan2(dash.dy, dash.dx)); g.translate(16, 0); this.needle(g, 46); g.restore(); } else if (aim) { g.save(); g.translate(x, y - 2); g.rotate(Math.atan2(aim.dy, aim.dx)); g.translate(14, 0); this.needle(g, 40); g.restore(); }
  }

  needle(g, L) {
    g.fillStyle = INK; g.beginPath(); g.moveTo(-2, -4); g.lineTo(L, 0); g.lineTo(-2, 4); g.quadraticCurveTo(-6, 0, -2, -4); g.fill();
    g.fillStyle = '#e9eef5'; g.beginPath(); g.moveTo(-1, -2.3); g.lineTo(L - 4, 0); g.lineTo(-1, 2.3); g.fill();
    g.fillStyle = INK; g.beginPath(); g.ellipse(3, 0, 3, 0.9, 0, 0, TAU); g.fill();
  }
}
export { light };
