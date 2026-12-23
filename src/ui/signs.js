// 背景に掛かった刺しゅう枠の案内（絵と短い言葉）。操作する物に合わせて言葉を変える
import { cv, pat, patch, ellipse, FONT, dark } from './fabric.js';
import { INK, RED } from './theme.js';
const TAU = Math.PI * 2;
const KEYS = {
  mouse: { move: 'A・D で歩く', jump: 'Space で跳ぶ', dash: '左クリックで狙う・離すと飛ぶ', pull: '右クリックで引く' },
  keys: { move: '← → で歩く', jump: 'Z で跳ぶ', dash: 'X を押して狙う・離すと飛ぶ', pull: 'C で引く' },
  pad: { move: 'スティックで歩く', jump: 'A で跳ぶ', dash: 'X を押して狙う・離すと飛ぶ', pull: 'B で引く' },
  touch: { move: '左をなぞって歩く', jump: '右を押すと跳ぶ', dash: '右を引っぱって離すと飛ぶ', pull: '糸玉を押すと引く' },
};
export const wordFor = (id, dev) => KEYS[dev]?.[id] ?? { stitch: '飛んで、敵をすり抜けて縫う', lace: '穴をぜんぶ縫ってから、引く', weight: '引くと、軽い物が重い物へ飛ぶ', boss: '重りも、いっしょに縫う', swing: '動かないボタンなら、自分が飛ぶ', sling: '離れてから引くほど、遠くへ飛ぶ', beetle: 'かたい虫は、重りに使える', snip: '糸を切る鳥が来る。先に縫うか、すぐ引くか', bell: '鈴は、まわりの敵にも響く', bounce: 'クッションは、よく跳ねる', wind: '蒸気に乗る', press: 'ふるえたら、落ちてくる', popo: 'ポプリを入れると、威力が倍', hedge: '針山も、糸に入れると倍', last: 'ぜんぶ、縫い直す' }[id] ?? '';

const line = (g, pts, c = RED, w = 5) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(40,20,20,.25)'; g.lineWidth = w; g.setLineDash([9, 7]); const p = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }; g.translate(1, 2); p(); g.translate(-1, -2); g.strokeStyle = c; p(); g.setLineDash([]); };
const head = (g, x, y, a, c = RED, s = 11) => { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = c; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-s, -s * 0.8); g.lineTo(0, 0); g.lineTo(-s, s * 0.8); g.stroke(); g.restore(); };
const kid = (g, x, y, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#e9ad3c'; g.beginPath(); g.moveTo(-8, 16); g.lineTo(-5, 0); g.lineTo(5, 0); g.lineTo(8, 16); g.fill(); g.fillStyle = '#fbe0c2'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(0, -8, 9, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#c3cad6'; g.beginPath(); g.moveTo(-9, -12); g.lineTo(-7, -24); g.lineTo(7, -24); g.lineTo(9, -12); g.closePath(); g.fill(); g.stroke(); g.restore(); };
const bug = (g, x, y) => { g.fillStyle = '#d9b06a'; g.strokeStyle = INK; g.lineWidth = 2; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 8, y - 6, 9, 6, s * 0.6, 0, TAU); g.fill(); g.stroke(); } g.fillStyle = '#fff1cc'; g.beginPath(); g.ellipse(x, y, 6, 8, 0, 0, TAU); g.fill(); g.stroke(); };
const iron = (g, x, y) => { g.fillStyle = '#59607a'; g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 9, y - 13); g.lineTo(x + 9, y - 13); g.lineTo(x + 17, y + 13); g.lineTo(x - 17, y + 13); g.closePath(); g.fill(); g.stroke(); };
const btn = (g, x, y) => { g.fillStyle = '#f0b03f'; g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, 14, 0, TAU); g.fill(); g.stroke(); g.fillStyle = INK; for (const [a, b] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) { g.beginPath(); g.arc(x + a, y + b, 1.8, 0, TAU); g.fill(); } };
const PIC = {
  move: (g) => { kid(g, 0, 6, 1.3); line(g, [[-30, 14], [-52, 14]]); head(g, -54, 14, Math.PI); line(g, [[30, 14], [52, 14]]); head(g, 54, 14, 0); },
  jump: (g) => { const p = []; for (let i = 0; i <= 12; i++) p.push([-44 + i * 7.2, 30 - Math.sin((i / 12) * Math.PI) * 58]); line(g, p); head(g, 44, 30, 1.2); kid(g, 0, -14, 1); },
  dash: (g) => { kid(g, -40, 6, 1.1); line(g, [[-20, 0], [34, -16]]); head(g, 40, -18, -0.28); },
  stitch: (g) => { line(g, [[-54, 14], [-20, 4], [18, -8], [56, -22]]); bug(g, -18, 4); bug(g, 20, -10); head(g, 58, -23, -0.34); },
  pull: (g) => { line(g, [[-46, -18], [-14, 0]]); line(g, [[46, -18], [14, 0]]); bug(g, -50, -20); bug(g, 50, -20); g.fillStyle = '#ffd34d'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; const r = i % 2 ? 11 : 24; g.lineTo(Math.cos(a) * r, 6 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); },
  lace: (g) => { g.fillStyle = '#7fae76'; g.fillRect(-62, 24, 30, 30); g.fillRect(32, 24, 30, 30); line(g, [[-50, 8], [-26, -26], [0, 12], [26, -26], [50, 8]]); for (const [x, y] of [[-26, -26], [0, 12], [26, -26]]) { g.fillStyle = '#e8c15a'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); } },
  weight: (g) => { iron(g, 0, 4); line(g, [[-52, -26], [-22, -6]]); head(g, -20, -4, 0.6); line(g, [[52, -26], [22, -6]]); head(g, 20, -4, Math.PI - 0.6); bug(g, -56, -28); bug(g, 56, -28); },
  swing: (g) => { btn(g, 34, -24); kid(g, -38, 20, 1.1); line(g, [[-22, 8], [16, -16]]); head(g, 20, -18, -0.55); },
  sling: (g) => { btn(g, 0, -10); kid(g, -52, 14, 0.9); line(g, [[-36, 4], [-14, -4]]); line(g, [[14, -16], [56, -34]]); head(g, 60, -36, -0.4); },
  beetle: (g) => { g.fillStyle = '#2f8f86'; g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 8, 20, 0, TAU); g.fill(); g.stroke(); line(g, [[-54, -26], [-24, -4]]); head(g, -21, -2, 0.6); bug(g, -56, -28); bug(g, 52, -28); line(g, [[48, -22], [24, -4]]); head(g, 21, -2, Math.PI - 0.6); },
};
PIC.boss = PIC.weight; PIC.last = PIC.lace;
const icon = { snip: ['#3b9aa8', '✂'], bell: ['#f2bf3a', '鈴'], bounce: ['#f3a6a0', '跳'], wind: ['#dfe6ee', '蒸'], press: ['#aeb4c2', '落'], popo: ['#b39adf', '倍'], hedge: ['#e0503f', '針'] };
const made = new Map();
export function signArt(id, dev) {
  const k = `${id}|${dev}`; let c = made.get(k); if (c) return c;
  const S = 2; const W = 250; const H = 236; c = cv(W * S, H * S); const g = c.getContext('2d'); g.scale(S, S); g.translate(W / 2, 92); g.__s = S;
  // 枠
  g.save(); g.shadowColor = 'rgba(50,25,25,.45)'; g.shadowBlur = 8; g.shadowOffsetY = 8; g.fillStyle = '#c08a52'; g.beginPath(); g.arc(0, 0, 80, 0, TAU); g.fill(); g.restore();
  g.fillStyle = '#8f5f34'; g.beginPath(); g.roundRect(-9, -92, 18, 16, 3); g.fill(); g.fillStyle = '#e8c15a'; g.beginPath(); g.arc(0, -86, 5, 0, TAU); g.fill();
  g.strokeStyle = '#dcae78'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 77, 0, TAU); g.stroke();
  g.fillStyle = pat(g, 'linen', '#fbf3e0', '#fff', 160); g.beginPath(); g.arc(0, 0, 70, 0, TAU); g.fill(); g.strokeStyle = 'rgba(70,40,20,.35)'; g.lineWidth = 3; g.stroke();
  if (PIC[id]) PIC[id](g); else if (icon[id]) { patch(g, ellipse(0, 0, 38, 38), pat(g, 'felt', icon[id][0]), { thread: '#fff6df', inn: 7 }); g.fillStyle = INK; g.font = `bold 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(icon[id][1], 0, 2); }
  // 言葉の札
  const s = wordFor(id, dev); g.font = `bold 16px ${FONT}`; const half = s.length > 13 ? Math.ceil(s.length / 2) : s.length; let cutAt = s.search(/[。・、]/) + 1; if (s.length <= 13) cutAt = s.length; else if (cutAt < 4 || cutAt > s.length - 3) cutAt = half;
  const ls = [s.slice(0, cutAt), s.slice(cutAt)].filter(Boolean).map((q) => q.replace(/[・、]$/, '')); const w = Math.max(...ls.map((q) => g.measureText(q).width)) + 28; const h = 12 + ls.length * 22;
  patch(g, [[-w / 2, 74], [w / 2, 74], [w / 2, 74 + h], [-w / 2, 74 + h]], pat(g, 'felt', '#fff6e2'), { thread: RED, inn: 4, sw: 1.8, on: 6, off: 5, sh: 3 });
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; ls.forEach((q, i) => g.fillText(q, 0, 74 + 17 + i * 22));
  c.w = W; c.h = H; made.set(k, c); return c;
}
export { dark };
