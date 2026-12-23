// ボスの絵と、攻撃の合図の絵（ジッパーの穴・切り取り線・落ちてくる影）
import { setDraw, spr, put, eye, brow } from './cast.js';
import { pat, patch, ellipse, button, stitchLine } from './fabric.js';
import { INK, RED } from './theme.js';
const TAU = Math.PI * 2;

const teeth = (q, x0, x1, y, h, c = '#f0c850') => { for (let x = x0; x < x1; x += 8) { q.fillStyle = INK; q.fillRect(x - 1, y - h / 2 - 1.2, 6.4, h + 2.4); q.fillStyle = c; q.fillRect(x, y - h / 2, 4.4, h); q.fillStyle = 'rgba(255,255,255,.5)'; q.fillRect(x, y - h / 2, 4.4, 2); } };

setDraw({
  zipseg(g, e, t, f) {
    g.rotate(e.ang ?? 0); if (Math.cos(e.ang ?? 0) < 0) g.scale(1, -1);
    const tail = e.n === 6;
    put(g, spr(tail ? 'ztail' : `zseg${e.n % 2}`, 80, 80, (q) => {
      if (tail) { patch(q, [[24, -19], [6, -15], [-30, -4], [-34, 0], [-30, 4], [6, 15], [24, 19]], pat(q, 'denim', '#7a3f6b', '#d8a9cc'), { thread: '#ffd9a0', inn: 5, sw: 2, edge: '#40203a' }); teeth(q, -20, 22, 0, 8); return; }
      patch(q, [[-24, -21], [24, -21], [27, 0], [24, 21], [-24, 21], [-27, 0]], pat(q, 'denim', e.n % 2 ? '#8a4a78' : '#7a3f6b', '#d8a9cc'), { thread: '#ffd9a0', inn: 5, sw: 2.2, on: 6, off: 5, edge: '#40203a' });
      q.fillStyle = INK; q.fillRect(-27, -6, 54, 12); teeth(q, -25, 25, 0, 10);
    }));
  },
  zipper(g, e, t) {
    const a = e.ang ?? 0; g.rotate(a); if (Math.cos(a) < 0) g.scale(1, -1);
    const open = e.st === 5 || e.st === 6 ? 0.55 + Math.sin(t * 0.5) * 0.06 : e.st === 4 ? 0.12 : 0.18 + Math.sin(t * 0.12) * 0.08;
    for (const s of [-1, 1]) { g.save(); g.translate(-6, 0); g.rotate(s * open); g.scale(1, s); put(g, spr('zjaw', 130, 80, (q) => {
      q.save(); q.shadowColor = 'rgba(40,20,30,.45)'; q.shadowBlur = 5; q.shadowOffsetY = 4; q.fillStyle = INK; q.beginPath(); q.moveTo(-22, 2); q.lineTo(-20, 26); q.quadraticCurveTo(14, 36, 50, 9); q.lineTo(52, 2); q.closePath(); q.fill(); q.restore();
      const k = q.createLinearGradient(0, 0, 0, 34); k.addColorStop(0, '#f7e08c'); k.addColorStop(0.5, '#e0a93a'); k.addColorStop(1, '#a8741a'); q.fillStyle = k; q.beginPath(); q.moveTo(-19, 4); q.lineTo(-17, 24); q.quadraticCurveTo(14, 32, 46, 8); q.lineTo(47, 4); q.closePath(); q.fill();
      for (let x = 2; x < 44; x += 9) { q.fillStyle = INK; q.beginPath(); q.moveTo(x - 1, 5); q.lineTo(x + 3.5, -8); q.lineTo(x + 8, 5); q.fill(); q.fillStyle = '#fffbe9'; q.beginPath(); q.moveTo(x + 0.6, 4); q.lineTo(x + 3.5, -5); q.lineTo(x + 6.4, 4); q.fill(); }
    }), 4, 0); g.restore(); }
    put(g, spr('zhead', 80, 70, (q) => { patch(q, ellipse(-4, 0, 25, 23), pat(q, 'felt', '#e0a93a'), { thread: '#7a4a12', inn: 5, sw: 2 }); q.strokeStyle = INK; q.lineWidth = 9; q.beginPath(); q.arc(-26, 0, 9, 0, TAU); q.stroke(); q.strokeStyle = '#cdd4de'; q.lineWidth = 5; q.stroke(); }), -10, 0);
    eye(g, 0, -11, 5.4, 1.4); g.strokeStyle = INK; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-9, -21); g.lineTo(9, -16); g.stroke();
  },
  iron(g, e, t, f) {
    g.scale(f, 1); g.rotate((e.tilt ?? 0) + (e.st === 2 ? 0 : Math.sin(t * 0.05) * 0.02));
    if (e.st === 1) for (let i = 0; i < 4; i++) { const k = ((t * 0.03 + i / 4) % 1); g.globalAlpha = 0.7 * (1 - k); g.fillStyle = '#fff'; g.beginPath(); g.arc(-40 + i * 26, 62 + k * 26, 7 + k * 12, 0, TAU); g.fill(); } g.globalAlpha = 1;
    // 甲羅がアイロンのカメ：前から首、後ろからしっぽ
    const hid = e.st === 2 || (e.st === 1 && e.atk === 'drop' && e.stT < 14) ? 34 : 0; const ang = e.st === 1 || e.st === 4; const nod = Math.sin(t * 0.07) * 2 + (e.daze > 0 ? 8 : 0);
    put(g, spr('irontail', 60, 40, (q) => patch(q, [[20, -9], [-22, 2], [20, 10]], pat(q, 'felt', '#4f9a8c'), { stitch: false, sh: 3 })), -84 + hid * 0.5, 22);
    g.save(); g.translate(92 - hid, 14 + nod); put(g, spr('ironhead', 90, 80, (q) => { patch(q, [[-34, -8], [-6, -14], [-6, 16], [-34, 14]], pat(q, 'felt', '#4f9a8c'), { stitch: false, sh: 3 }); patch(q, ellipse(6, -4, 25, 22), pat(q, 'felt', '#63b3a3'), { thread: '#e6fff6', inn: 5, sw: 1.8, on: 5, off: 5, sh: 4 }); q.fillStyle = 'rgba(224,90,80,.45)'; q.beginPath(); q.ellipse(4, 6, 6, 4, 0, 0, TAU); q.fill(); }));
    eye(g, 9, -10, 5, 1.4); eye(g, 23, -9, 4.6, 1.4); g.strokeStyle = INK; g.lineWidth = 3.8; g.lineCap = 'round'; g.beginPath(); if (e.daze > 0) { g.moveTo(2, -22); g.lineTo(13, -20); g.moveTo(19, -19); g.lineTo(30, -16); } else { g.moveTo(1, -23); g.lineTo(14, ang ? -15 : -19); g.moveTo(31, ang ? -19 : -18); g.lineTo(21, -15); } g.stroke(); g.lineWidth = 3; g.beginPath(); if (ang) { g.moveTo(10, 9); g.quadraticCurveTo(18, 3, 26, 9); } else { g.moveTo(12, 6); g.lineTo(26, 6); } g.stroke(); g.restore();
    put(g, spr('iron', 230, 210, (q) => {
      // 取っ手
      q.lineCap = 'round'; q.lineJoin = 'round'; q.strokeStyle = INK; q.lineWidth = 27; q.beginPath(); q.moveTo(-46, -8); q.quadraticCurveTo(-52, -58, -14, -62); q.lineTo(26, -58); q.quadraticCurveTo(38, -54, 34, -40); q.stroke(); q.strokeStyle = '#8f5f34'; q.lineWidth = 20; q.stroke(); q.strokeStyle = '#c08a52'; q.lineWidth = 7; q.beginPath(); q.moveTo(-46, -30); q.quadraticCurveTo(-44, -62, -10, -65); q.lineTo(20, -62); q.stroke();
      // 体
      patch(q, [[-70, 34], [-66, -6], [-44, -24], [8, -26], [48, -6], [84, 34]], pat(q, 'felt', '#d8483a'), { edge: '#7a1f1c', thread: '#ffe9b8', inn: 8, sw: 3, on: 9, off: 7 });
      // 底の鉄
      q.save(); q.shadowColor = 'rgba(40,20,30,.5)'; q.shadowBlur = 6; q.shadowOffsetY = 6; q.fillStyle = INK; q.beginPath(); q.moveTo(-78, 34); q.lineTo(86, 34); q.quadraticCurveTo(104, 48, 108, 62); q.lineTo(-78, 62); q.closePath(); q.fill(); q.restore(); const k = q.createLinearGradient(0, 34, 0, 62); k.addColorStop(0, '#eef2f7'); k.addColorStop(0.5, '#a9b1c2'); k.addColorStop(1, '#6b7284'); q.fillStyle = k; q.beginPath(); q.moveTo(-75, 37); q.lineTo(84, 37); q.quadraticCurveTo(98, 48, 102, 59); q.lineTo(-75, 59); q.closePath(); q.fill();
      q.fillStyle = '#5b6274'; for (let x = -62; x < 84; x += 20) { q.beginPath(); q.arc(x, 51, 3, 0, TAU); q.fill(); }
      button(q, -48, 8, 11, '#f0c850', { sh: 1 }); q.fillStyle = INK; q.beginPath(); q.arc(-20, -44, 9, 0, TAU); q.fill(); q.fillStyle = '#6db1b5'; q.beginPath(); q.arc(-20, -44, 6.5, 0, TAU); q.fill();
    }), 0, 2);
  },
  shears(g, e, t) {
    const a = e.ang ?? 0; g.rotate(a); if (Math.cos(a) < 0) g.scale(1, -1);
    const o = e.st === 2 ? 0.04 + Math.abs(Math.sin(t * 0.7)) * 0.3 : e.st === 3 || e.st === 4 ? 0.05 : e.st === 1 ? 0.5 + Math.sin(t * 0.9) * 0.05 : 0.24 + Math.sin(t * 0.08) * 0.12;
    for (const s of [-1, 1]) { g.save(); g.rotate(s * o); g.scale(1, s); put(g, spr('shear', 290, 110, (q) => {
      q.translate(-14, 0); q.save(); q.shadowColor = 'rgba(40,20,30,.5)'; q.shadowBlur = 7; q.shadowOffsetY = 6;
      q.fillStyle = INK; q.beginPath(); q.moveTo(-16, -9); q.lineTo(40, -14); q.lineTo(142, -2); q.lineTo(144, 3); q.lineTo(-14, 11); q.closePath(); q.fill(); q.restore();
      const k = q.createLinearGradient(0, -14, 0, 10); k.addColorStop(0, '#8f98ab'); k.addColorStop(0.45, '#f7fafd'); k.addColorStop(1, '#aab3c4'); q.fillStyle = k; q.beginPath(); q.moveTo(-13, -6); q.lineTo(40, -10.6); q.lineTo(136, -0.6); q.lineTo(-12, 7.6); q.closePath(); q.fill();
      q.lineCap = 'round'; q.strokeStyle = INK; q.lineWidth = 21; q.beginPath(); q.moveTo(-12, 0); q.quadraticCurveTo(-34, 4, -44, 16); q.stroke(); q.beginPath(); q.ellipse(-78, 25, 32, 19, -0.22, 0, TAU); q.stroke(); q.strokeStyle = '#2b7566'; q.lineWidth = 14; q.beginPath(); q.moveTo(-12, 0); q.quadraticCurveTo(-34, 4, -44, 16); q.stroke(); q.beginPath(); q.ellipse(-78, 25, 32, 19, -0.22, 0, TAU); q.stroke(); q.strokeStyle = 'rgba(255,255,255,.35)'; q.lineWidth = 3.4; q.beginPath(); q.ellipse(-78, 23, 33, 20, -0.22, 3.6, 5.6); q.stroke();
    }), 14, 0); g.restore(); }
    put(g, spr('shpin', 70, 70, (q) => { patch(q, ellipse(0, 0, 25, 25), pat(q, 'felt', '#d8483a'), { thread: '#ffe9b8', inn: 5, sw: 2, edge: '#7a1f1c' }); button(q, 0, 0, 13, '#f0c850', { sh: 2 }); }));
  },
});

// 攻撃の合図。世界の座標で描く
export function bossMarks(g, w, time) {
  if (!w.arena) return; const e = w.ents.find((q) => q.boss && !q.dead); if (!e || !(e.st === 1)) return; const bl = 0.55 + Math.abs(Math.sin(time * 9)) * 0.45; g.save();
  if (e.k === 'zipper') { // 壁のジッパーが開く
    const x = e.side > 0 ? e.ax2 + 4 : e.ax1 - 4; const y = e.lane; const k = Math.min(1, (78 - e.stT) / 40); g.translate(x, y); g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, 10 + 24 * k, 78, 0, 0, TAU); g.fill(); g.fillStyle = '#5b2f52'; g.beginPath(); g.ellipse(0, 0, 4 + 22 * k, 70, 0, 0, TAU); g.fill(); for (const s of [-1, 1]) for (let i = -8; i <= 8; i++) { const q = Math.sqrt(1 - (i / 9) ** 2); g.fillStyle = INK; g.fillRect(s * (8 + 24 * k) * q - 5, i * 8.4 - 3, 10, 6.4); g.fillStyle = '#f0c850'; g.fillRect(s * (8 + 24 * k) * q - 3.6, i * 8.4 - 1.8, 7.2, 4); }
    g.globalAlpha = bl; const d = e.side > 0 ? -1 : 1; g.fillStyle = INK; g.beginPath(); g.moveTo(d * 96, 0); g.lineTo(d * 58, -24); g.lineTo(d * 58, 24); g.fill(); g.fillStyle = '#ffd34d'; g.beginPath(); g.moveTo(d * 89, 0); g.lineTo(d * 62, -17); g.lineTo(d * 62, 17); g.fill();
  } else if (e.k === 'shears' && e.atk === 'cut') { // 切り取り線
    g.globalAlpha = bl; g.lineCap = 'butt'; for (const [c, lw] of [[INK, 9], ['#ffd34d', 5]]) { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash([26, 14]); g.lineDashOffset = time * 90 * (e.side > 0 ? 1 : -1); g.beginPath(); g.moveTo(e.ax1, e.cy); g.lineTo(e.ax2, e.cy); g.stroke(); }
  } else if ((e.k === 'shears' && e.atk === 'stab') || (e.k === 'iron' && e.atk === 'drop')) { // 落ちてくる所
    const r = e.k === 'iron' ? 74 : 40; g.globalAlpha = bl * 0.9; g.translate(e.x, e.floor - 4); g.fillStyle = 'rgba(224,64,47,.4)'; g.beginPath(); g.ellipse(0, 0, r, 13, 0, 0, TAU); g.fill(); g.setLineDash([12, 8]); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.6; g.strokeStyle = '#ffd34d'; g.stroke();
  } else if (e.k === 'iron') { const d = e.dir; g.globalAlpha = bl; for (let i = 0; i < 3; i++) { const x = e.x + d * (110 + i * 44); const y = e.floor - 44; g.fillStyle = INK; g.beginPath(); g.moveTo(x + d * 26, y); g.lineTo(x - d * 6, y - 22); g.lineTo(x - d * 6, y + 22); g.fill(); g.fillStyle = '#ffd34d'; g.beginPath(); g.moveTo(x + d * 19, y); g.lineTo(x - d * 2, y - 14); g.lineTo(x - d * 2, y + 14); g.fill(); } }
  g.restore();
}
export { RED, stitchLine, brow };
