// 画面：カメラと、世界を描く順番。
import { drawBack } from './back.js';
import { Land } from './land.js';
import { Hero } from './hero.js';
import { drawEnt, shadowAt } from './cast.js';
import { bossMarks } from './bosses.js';
import { Fx } from './fx.js';
import { signArt } from './signs.js';
import { xstitch, button, pat, cv, FONT, patch, ellipse, stitchLine } from './fabric.js';
import { RED, INK } from './theme.js';
import { F } from '../core/feel.js';
import { K, WAPPEN } from '../core/kinds.js';
import { byId, planPull, maxStitch } from '../core/thread.js';
import { aimAt } from '../core/player.js';
import { dropTo } from '../core/geom.js';
import { play, muffle, music } from './audio.js';
import { buzz } from './input.js';

const TAU = Math.PI * 2; const lerp = (a, b, t) => a + (b - a) * t;
export class View {
  constructor(canvas, map) { this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.map = map; this.land = new Land(map); this.reset(); this.shakeOn = true; this.dev = 'mouse'; this.resize(); }
  setMap(map) { if (this.map === map) return; this.lands ??= new Map([[this.map, this.land]]); this.map = map; this.land = this.lands.get(map) ?? new Land(map); this.lands.set(map, this.land); this.land.setScale(this.base * this.dpr); }
  reset() { this.hero = new Hero(); this.fx = new Fx(); this.cam = null; this.zoom = 1; this.time = 0; this.area = null; this.banner = null; this.slow = 0; this.wapT = null; this.hpT = 0; this.bossHp = 0; }
  resize() {
    const d = Math.min(2, devicePixelRatio || 1) * (this.q ?? 1); const w = innerWidth; const h = innerHeight; this.dpr = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
    this.base = Math.min(h / 720, w / 620); if (w / h > 1.95) this.base = Math.max(this.base, w / 1500); this.land.setScale(this.base * d); this.W = w / this.base; this.H = h / this.base;
  }
  toScreen(x, y) { const s = this.base * this.zoom; return [(x - this.cam.x) * s, (y - this.cam.y) * s]; }

  // 起きた事を、音・効果・ゆれにする
  events(w) {
    const fx = this.fx;
    for (const e of w.ev) {
      switch (e.k) {
        case 'jump': play('jump'); for (let i = 0; i < 5; i++) fx.add({ x: e.x + (Math.random() - 0.5) * 18, y: e.y, vx: (Math.random() - 0.5) * 130, vy: -20 - Math.random() * 50, r: 4, life: 0.35, g: 60 }); break;
        case 'land': play('land', e.v); if (e.v > 260) for (let i = 0; i < 7; i++) fx.add({ x: e.x + (Math.random() - 0.5) * 24, y: e.y, vx: (Math.random() - 0.5) * 240, vy: -Math.random() * 60, r: 4.5, life: 0.4, g: 40 }); break;
        case 'aim': play('aim'); break;
        case 'dash': play('dash'); for (let i = 0; i < 8; i++) fx.add({ x: e.x, y: e.y, vx: -e.dx * (100 + Math.random() * 260) + (Math.random() - 0.5) * 120, vy: -e.dy * (100 + Math.random() * 260) + (Math.random() - 0.5) * 120, r: 4, life: 0.4, g: 0 }); fx.kick += 5; break;
        case 'stitch': play('stitch', e.n); fx.burst(e.x, e.y, 7, 230, { k: 'x', cs: [RED, '#ffd34d', '#fff6df'], r: 5, life: 0.5, g: 200 }); fx.wave(e.x, e.y, 46, '#fff6df'); buzz(0.25, 40); break;
        case 'full': play('full'); fx.word(e.x, e.y - 34, 'もう通せない', '#ffd34d', 1.9); break;
        case 'empty': play('empty'); break;
        case 'pull': play('pull', e.n); fx.kick += 10; break;
        case 'snag': play('snag', e.n); fx.burst(e.x, e.y, 5, 200, { k: 'x', cs: ['#ffd34d'], r: 4, life: 0.4 }); break;
        case 'impact': if (e.P > 2) { const q = Math.min(1, Math.log10(e.P + 1) / 3.2); play('impact', e.n); this.shakeBy(7 + q * 22); fx.burst(e.x, e.y, 12 + Math.round(q * 24), 330 + q * 330, { r: 7 }); fx.burst(e.x, e.y, 8 + Math.round(q * 16), 420, { k: 'x', cs: [RED, '#ffd34d', '#fff6df'], r: 6, g: 300 }); fx.wave(e.x, e.y, 80 + q * 130, '#ffd34d'); if (e.foes !== 0) fx.num(e.x, e.y - 40, e.P, true, `${e.n}針×重さ${e.W}${e.mult > 1 ? `×${e.mult}` : ''}`); fx.flash = 0.35 * q; buzz(0.4 + q * 0.6, 120 + q * 160); } break;
        case 'dmg': if (e.P && !e.near) fx.num(e.x + (Math.random() - 0.5) * 20, e.y - 6, e.P, false); break;
        case 'pop': play('pop'); fx.burst(e.x, e.y, 9 + Math.round(e.r / 4), 260, { r: e.r * 0.36 }); fx.burst(e.x, e.y, 5, 300, { k: 'str', cs: [RED, '#5d9e57', '#f0c850', '#6db1b5'], r: 8 }); break;
        case 'hurt': play('hurt'); this.shakeBy(16); fx.burst(e.x, e.y, 12, 280); this.hpT = 1; buzz(0.9, 180); break;
        case 'die': play('die'); fx.burst(e.x, e.y, 26, 360); break;
        case 'fall': play('hurt'); this.hpT = 1; break;
        case 'back': case 'respawn': fx.burst(e.x, e.y, 12, 160); if (e.k === 'respawn') this.cam = null; break;
        case 'cut': case 'snap': case 'loose': play(e.k === 'cut' ? 'cut' : 'snap'); fx.cuts.push({ x: e.x, y: e.y, t: 0 }); fx.burst(e.x, e.y, 8, 200, { k: 'str', cs: [RED], r: 8 }); if (e.k !== 'loose') fx.word(e.x, e.y - 20, e.k === 'cut' ? '切られた' : '遠すぎた', '#fff6df', 2); break;
        case 'tell': play('tell'); break;
        case 'lunge': case 'thud': play(e.k); if (e.k === 'thud') this.shakeBy(5); break;
        case 'press': play('press'); this.shakeBy(9); for (let i = 0; i < 12; i++) fx.add({ x: e.x + (Math.random() - 0.5) * 120, y: e.y, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 100, r: 8, life: 0.6, g: -60 }); break;
        case 'ring': play('ring'); break;
        case 'wave': fx.wave(e.x, e.y, e.R, '#fff1b8'); break;
        case 'close': play('close'); this.shakeBy(6); fx.word(e.x, e.y - 60, '縫えた！', '#ffd34d', 3); fx.burst(e.x, e.y, 20, 380, { k: 'x', cs: [RED, '#ffd34d', '#fff6df'], r: 6 }); break;
        case 'cp': play('cp'); fx.burst(e.x, e.y - 60, 14, 260, { k: 'str', cs: [RED, '#ffd34d'], r: 8 }); break;
        case 'heal': play('heal'); fx.word(e.x, e.y - 50, '綿がもどった', '#fff6df', 2); this.hpT = 1; break;
        case 'wap': play('wap'); this.wapT = { k: e.kind, t: 0 }; fx.burst(e.x, e.y, 26, 360, { k: 'x', cs: ['#ffd34d', RED, '#6db1b5'], r: 6 }); break;
        case 'arena': play(e.boss ? 'boss' : 'arena'); this.shakeBy(8); if (e.boss) this.say(K[e.boss].name, '#ffd34d', 2.6); break;
        case 'clear': play('clear'); this.say(e.boss ? '縫いとめた！' : '縫いおわり', '#fff6df', 2); break;
        case 'born': fx.burst(e.x, e.y, 9, 170, { r: 6 }); break;
        case 'bounce': play('bounce'); break;
        case 'fling': play('fling'); fx.kick += 8; break;
        case 'snip': play('cut'); break;
        case 'puff': fx.burst(e.x, e.y, 3, 80, { r: 3, life: 0.3 }); break;
        case 'rip': play('cut'); this.shakeBy(14); fx.word(e.x, e.y - 50, '裂けた！', '#ff9a7a', 2.6); fx.burst(e.x, e.y, 14, 320, { k: 'str', cs: ['#d5efcf', '#2b7566', RED], r: 9 }); break;
        case 'tear': play('cut'); fx.burst(e.x, e.y, 9, 200, { k: 'str', cs: [RED, '#fff6df'], r: 8 }); break;
        case 'rush': play('arena'); this.say('虫の大群', '#ffd34d', 1.8); break;
        case 'timeup': play('clear'); this.say('そこまで', '#fff6df', 1.6); break;
        case 'daze': play('snap'); for (let i = 0; i < 3; i++) fx.wave(e.x, e.y + 30, 90 + i * 60, '#fff6df'); break;
        default:
      }
    }
    w.ev.length = 0;
  }
  say(s, c, dur) { this.banner = { s, c, t: 0, dur }; }
  shakeBy(n) { this.fx.shake = Math.min(26, Math.max(this.fx.shake, n)); }

  update(w, dt, still = false) { // dt は本当の秒
    this.time += dt; const p = w.p; const wd = dt * w.rate; const k = Math.min(1, w.acc);
    const x = lerp(p.px, p.x, k); const y = lerp(p.py, p.y, k); this.px = x; this.py = y;
    this.hero.update(p, Math.min(0.03, wd), x, y);
    if (p.dash || p.reel) { if (this.lx != null && Math.hypot(x - this.lx, y - this.ly) < 200) this.fx.ghost.push({ x0: this.lx, y0: this.ly, x1: x, y1: y, t: 0, c: p.reel ? '#ffd34d' : '#fff6df' }); }
    if (p.ground && Math.abs(p.vx) > 200) { this.stepT = (this.stepT ?? 0) + Math.abs(p.vx) * wd; if (this.stepT > 74) { this.stepT = 0; play('step'); this.fx.add({ x: x - p.face * 8, y: y + 15, vx: -p.face * 50, vy: -30, r: 3, life: 0.3, g: 0 }); } }
    this.lx = x; this.ly = y;
    this.fx.update(Math.max(dt * 0.35, wd));
    // カメラ
    const boss = w.arena?.boss && w.arena.def; const want = w.arena ? (w.arena.def.zoom ?? (boss ? 0.86 : 0.93)) : p.reel ? 0.94 : 1;
    this.zoom += (want - this.zoom) * Math.min(1, dt * 2.6);
    const W = this.W / this.zoom; const H = this.H / this.zoom; const narrow = this.W < 800;
    let tx = x + p.face * (narrow ? 40 : 88) + Math.max(-150, Math.min(150, p.vx * 0.16)) - W / 2; let ty = y - H * (this.H > 900 ? 0.5 : 0.6);
    if (still) { tx = x - (narrow ? 0.5 : 0.4) * W; ty = y - H * (narrow ? 0.45 : 0.68); }
    if (w.arena) { const a = w.arena.def; if (a.x2 - a.x1 < W) tx = (a.x1 + a.x2 - W) / 2; else tx = Math.max(a.x1 - 40, Math.min(a.x2 + 40 - W, tx)); ty = Math.min(ty, a.floor + 130 - H); if (!narrow) ty = Math.max(ty, a.floor + 130 - H - 220); }
    if (!this.cam || Math.hypot(tx - this.cam.x, ty - this.cam.y) > 1500) this.cam = { x: tx, y: ty, vx: 0, vy: 0, fy: y };
    const c = this.cam;
    // 跳んでいる間は、縦は大きく外れた時だけ追う
    if (p.ground || w.arena) c.fy = y; else if (y - c.fy > 90) c.fy = y - 90; else if (c.fy - y > 150) c.fy = y + 150;
    const gy = w.arena ? ty : ty + (c.fy - y);
    const sp = (pos, vel, to, wn) => { const a = (to - pos) * wn * wn - vel * 2 * wn; const v = vel + a * dt; return [pos + v * dt, v]; };
    [c.x, c.vx] = sp(c.x, c.vx, tx, w.arena ? 5 : 6.4); [c.y, c.vy] = sp(c.y, c.vy, gy, p.ground ? 6 : 7.5);
    if (!still) c.x = Math.max(this.map.x1 ?? 380, c.x);
    this.slow += ((p.aim > 0 ? 1 : 0) - this.slow) * Math.min(1, dt * 16);
    if ((p.aim > 0) !== this.muf) { this.muf = p.aim > 0; muffle(this.muf); }
    if (!still) { const a = this.map.areas.find((q) => p.x < q.x2) ?? this.map.areas.at(-1); if (a.id !== this.area) { const first = this.area === null; this.area = a.id; if (!first || p.x < a.x1 + 700) this.say(a.name, '#fff6df', 2.6); } music(a.id, w.arena ? (w.arena.def.boss ? 2 : 1) : 0); }
    if (this.banner) { this.banner.t += dt; if (this.banner.t > this.banner.dur) this.banner = null; }
    if (this.wapT) { this.wapT.t += dt; if (this.wapT.t > 4.2) this.wapT = null; }
    this.hpT = Math.max(0, this.hpT - dt * 1.5);
  }

  draw(w, inp, { hud = true, signs = true } = {}) {
    const g = this.g; const p = w.p; const c = this.cam; const k = Math.min(1, w.acc); const s = this.base * this.dpr; const z = this.zoom;
    g.setTransform(s, 0, 0, s, 0, 0); g.imageSmoothingQuality = 'medium';
    let sx = 0; let sy = 0; if (this.shakeOn && this.fx.shake > 0.2) { sx = (Math.random() - 0.5) * this.fx.shake; sy = (Math.random() - 0.5) * this.fx.shake; }
    drawBack(g, this.map, c.x + sx * 0.4, c.y + sy * 0.4, this.W, this.H, this.time);
    const x0 = c.x + sx; const y0 = c.y + sy; const W = this.W / z; const H = this.H / z;
    g.setTransform(s * z, 0, 0, s * z, -x0 * s * z, -y0 * s * z);
    // 案内
    if (signs) for (const q of this.map.signs) if (q.x > x0 - 160 && q.x < x0 + W + 160) { const a = signArt(q.id, this.dev); g.save(); g.translate(q.x, q.y); g.rotate(Math.sin(this.time * 0.9 + q.x) * 0.012); g.drawImage(a, -a.w / 2, -92, a.w, a.h); g.restore(); }
    const FRONT = { lift: 1, press: 1, crumble: 1 };
    for (const m of w.movers) if (!m.off && !FRONT[m.def.kind] && this.near(m, x0, W)) this.land.mover(g, m);
    this.land.draw(g, x0, y0, x0 + W, y0 + H);
    for (const m of w.movers) if (FRONT[m.def.kind] && !m.off && this.near(m, x0, W)) { g.save(); if (m.shake) g.translate(Math.sin(this.time * 80) * 3, 0); if (m.def.kind === 'crumble' && m.oy > 0) g.globalAlpha = Math.max(0, 1 - m.oy / 400); if (m.def.kind === 'press') { g.fillStyle = '#6f7686'; g.fillRect((m.def.box[0] + m.def.box[2]) / 2 - 12, m.def.box[1] - 700, 24, 704 + m.oy); } this.land.mover(g, m); g.restore(); }
    this.places(g, w, x0, W); this.winds(g, w, x0, W);
    // 影
    const gd = dropTo(w.map, w.movers, this.px, this.py, 300); if (!p.dead) shadowAt(g, this.px, this.py, gd, 17);
    const pos = (e) => (e.px == null ? [e.x, e.y] : [lerp(e.px, e.x, k), lerp(e.py, e.y, k)]);
    const vis = w.ents.filter((e) => e.x > x0 - 220 && e.x < x0 + W + 220 && e.y > y0 - 260 && e.y < y0 + H + 260);
    for (const e of vis) if (e.foe && !e.dead && !e.hide) shadowAt(g, e.x, e.y, dropTo(w.map, w.movers, e.x, e.y, 260), e.r);
    for (const e of vis) if (e.fixed || e.prop) drawEnt(g, w, e, ...pos(e), this.time);
    for (const e of vis) if (e.boss || e.part) drawEnt(g, w, e, ...pos(e), this.time);
    this.thread(g, w, pos);
    for (const e of vis) if (!(e.fixed || e.prop || e.boss || e.part)) drawEnt(g, w, e, ...pos(e), this.time);
    bossMarks(g, w, this.time);
    this.marks(g, w, pos);
    let aim = null; if (p.aim > 0 && inp) { aim = aimAt(w, inp); this.aimLine(g, w, aim); }
    this.hero.draw(g, w, this.px, this.py, aim);
    this.pips(g, w);
    this.fx.draw(g);
    if (this.slow > 0.02) { g.setTransform(s, 0, 0, s, 0, 0); const [hx, hy] = this.toScreen(this.px, this.py); const q = g.createRadialGradient(hx / this.base, hy / this.base, 200, hx / this.base, hy / this.base, 760); q.addColorStop(0, 'rgba(58,34,70,0)'); q.addColorStop(1, `rgba(58,34,70,${0.5 * this.slow})`); g.fillStyle = q; g.fillRect(0, 0, this.W, this.H); }
    g.setTransform(s, 0, 0, s, 0, 0);
    if (this.fx.flash > 0) { g.fillStyle = `rgba(255,248,225,${this.fx.flash})`; g.fillRect(0, 0, this.W, this.H); }
    if (hud) this.hud(g, w);
  }
  near(m, x0, W) { return m.def.box[2] + m.ox > x0 - 60 && m.def.box[0] + m.ox < x0 + W + 60; }

  places(g, w, x0, W) {
    this.map.cps.forEach((c, i) => { // 糸巻き：触ると糸が巻かれる
      if (!i || c.x < x0 - 80 || c.x > x0 + W + 80) return; const on = w.flags.cp >= i; const t = this.time;
      g.save(); g.translate(c.x, c.y + 4); g.fillStyle = INK; g.fillRect(-30, -14, 60, 16); g.fillRect(-30, -96, 60, 16); g.fillStyle = '#c99763'; g.fillRect(-27, -11.5, 54, 11); g.fillRect(-27, -93, 54, 11); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-27, -93, 54, 3);
      g.fillStyle = INK; g.fillRect(-20, -80, 40, 66); g.fillStyle = on ? RED : '#e9dcc0'; g.fillRect(-17.5, -80, 35, 66); for (let q = 0; q < 11; q++) { g.fillStyle = q % 2 ? 'rgba(255,255,255,.2)' : 'rgba(40,10,20,.18)'; g.fillRect(-17.5, -80 + q * 6 + (on ? (t * 8) % 6 : 0), 35, 3); }
      if (on) { g.strokeStyle = RED; g.lineWidth = 3; g.beginPath(); g.moveTo(17, -60); g.quadraticCurveTo(34 + Math.sin(t * 2) * 4, -40, 26, 0); g.stroke(); } g.restore();
    });
    for (const q of this.map.waps) { if (w.flags.waps.includes(q.id) || q.x < x0 - 80 || q.x > x0 + W + 80) continue; const y = q.y + Math.sin(this.time * 2.4) * 6; g.save(); g.translate(q.x, y); g.globalAlpha = 0.5; for (let i = 0; i < 10; i++) { g.rotate(TAU / 10); g.fillStyle = '#fff3c0'; g.fillRect(34 + Math.sin(this.time * 4 + i) * 4, -1.5, 14, 3); } g.restore(); wappen(g, q.k, q.x, y, 26); }
  }
  winds(g, w, x0, W) {
    for (const z of this.map.winds) { if (z.x2 < x0 - 40 || z.x1 > x0 + W + 40) continue; const on = !z.per || (w.t + (z.ph || 0)) % z.per < z.on; const soon = z.per && !on && z.per - ((w.t + (z.ph || 0)) % z.per) < 60;
      g.save(); const n = on ? 16 : soon ? 5 : 0; for (let i = 0; i < n; i++) { const k = (this.time * (on ? 0.9 : 0.4) + i * 0.618) % 1; const x = z.x1 + ((i * 0.381) % 1) * (z.x2 - z.x1) + Math.sin(k * 6 + i) * 8; const y = on ? z.y2 - k * (z.y2 - z.y1) : z.y2 - k * 40; g.globalAlpha = (on ? 0.62 : 0.4) * Math.sin(k * Math.PI); g.fillStyle = '#fff'; const r = 10 + k * 16; g.beginPath(); g.arc(x, y, r, 0, TAU); g.arc(x + r * 0.8, y + 4, r * 0.7, 0, TAU); g.fill(); } g.restore(); }
  }

  curve(g, a, b, sag) { const mx = (a[0] + b[0]) / 2; const my = (a[1] + b[1]) / 2 + sag; g.moveTo(a[0], a[1]); g.quadraticCurveTo(mx, my, b[0], b[1]); }
  thread(g, w, pos) {
    const p = w.p; const pts = []; for (const id of w.thread) { const e = byId(w, id); if (e) pts.push(pos(e)); }
    let far = 0; if (pts.length) { const l = pts.at(-1); far = Math.hypot(l[0] - this.px, l[1] - this.py); pts.push([this.px + p.face * 6, this.py - 2]); }
    if (w.pull) { const h = byId(w, w.pull.heavy); const c = w.pull.me || !h ? [this.px, this.py] : pos(h); for (const it of w.pull.items) { const e = byId(w, it.id); if (e) pts.push(c, pos(e), c); } pts.push([this.px, this.py]); }
    if (p.reel) { const e = byId(w, p.reel.id); if (e) pts.push(pos(e), [this.px, this.py]); }
    if (pts.length < 2) return;
    const tight = w.pull || p.reel; const warn = far > F.warn && Math.floor(this.time * 10) % 2;
    const path = () => { g.beginPath(); for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); this.curve(g, pts[i - 1], pts[i], tight ? 0 : Math.max(0, 34 - d * 0.07) + Math.sin(this.time * 5 + i) * 3); } };
    g.save(); g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 7; path(); g.stroke(); g.strokeStyle = warn ? '#ffd34d' : RED; g.lineWidth = 4.4; path(); g.stroke(); g.setLineDash([5, 5]); g.strokeStyle = 'rgba(255,215,190,.75)'; g.lineWidth = 1.6; path(); g.stroke(); g.restore();
  }
  marks(g, w, pos) { // 縫った印と、引いた時の見込み
    const seen = {}; w.thread.forEach((id, i) => { const e = byId(w, id); if (!e) return; const [x, y] = pos(e); const n = (seen[id] = (seen[id] ?? 0) + 1); const ox = (n - 1) * 16 - (n > 1 ? 8 : 0); g.lineCap = 'round'; for (const [c, lw] of [[INK, 8], [RED, 4.6]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x - 7 + ox, y - 7); g.lineTo(x + 7 + ox, y + 7); g.moveTo(x + 7 + ox, y - 7); g.lineTo(x - 7 + ox, y + 7); g.stroke(); } if (i < 0) g.fill(); });
    const pl = w.pull ? null : planPull(w); if (!pl) return;
    if (pl.mode === 'heavy') { const [hx, hy] = pos(pl.heavy); const r = pl.heavy.r + 15 + Math.sin(this.time * 6) * 3; g.save(); g.translate(hx, hy); g.rotate(this.time); g.setLineDash([12, 9]); g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.strokeStyle = '#ffd34d'; g.lineWidth = 4; g.stroke(); g.restore(); if (!pl.heavy.fixed || pl.items.length) { const c = xstitch(String(pl.P), '#ffd34d', 4.6, { outline: INK }); g.globalAlpha = 0.95; g.drawImage(c, hx - c.lw / 2, hy - r - 8 - c.lh, c.lw, c.lh); g.globalAlpha = 1; }
      for (const e of pl.items) { const [x, y] = pos(e); const a = Math.atan2(hy - y, hx - x); const d = e.r + 12 + ((this.time * 40) % 12); g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); g.rotate(a); g.fillStyle = INK; g.beginPath(); g.moveTo(-7, -9); g.lineTo(9, 0); g.lineTo(-7, 9); g.fill(); g.fillStyle = '#ffd34d'; g.beginPath(); g.moveTo(-4, -5); g.lineTo(5, 0); g.lineTo(-4, 5); g.fill(); g.restore(); } }
  }
  aimLine(g, w, a) {
    const x = this.px; const y = this.py; const L = a.len; const p = w.p; g.save(); g.lineCap = 'round'; g.setLineDash([3, 13]); g.lineDashOffset = -this.time * 60; for (const [c, lw] of [[INK, 9], ['#fff6df', 5.4]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x + a.dx * 52, y + a.dy * 52); g.lineTo(x + a.dx * L, y + a.dy * L); g.stroke(); } g.setLineDash([]);
    if (a.target) { const t = a.target; const r = t.r + 9 - Math.sin(this.time * 12) * 2; g.translate(t.x, t.y); g.rotate(0.78); for (const [c, lw] of [[INK, 8], ['#fff', 4.4]]) { g.strokeStyle = c; g.lineWidth = lw; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, r, i * TAU / 4 + 0.35, i * TAU / 4 + 1.2); g.stroke(); } } g.rotate(-0.78); g.translate(-t.x, -t.y); }
    const k = 1 - p.aim / F.aimMax; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.arc(x, y, 38, -TAU / 4, -TAU / 4 + TAU * k); g.stroke(); g.strokeStyle = '#ffd34d'; g.lineWidth = 4.4; g.stroke(); g.restore();
  }
  pips(g, w) { // 通せる数：頭の上に×の印
    const n = w.thread.length; if (!n && !w.p.aim) return; const m = maxStitch(w); const x = this.px - (m - 1) * 7; const y = this.py - 72;
    for (let i = 0; i < m; i++) { const on = i < n; g.lineCap = 'round'; for (const [c, lw] of [[INK, 6.4], [on ? RED : '#e9dcc0', 3.2]]) { g.strokeStyle = c; g.lineWidth = lw; g.globalAlpha = on ? 1 : 0.75; g.beginPath(); g.moveTo(x + i * 14 - 3.4, y - 3.4); g.lineTo(x + i * 14 + 3.4, y + 3.4); g.moveTo(x + i * 14 + 3.4, y - 3.4); g.lineTo(x + i * 14 - 3.4, y + 3.4); g.stroke(); } } g.globalAlpha = 1;
  }

  hud(g, w) {
    const p = w.p; const X = 30; const Y = 34;
    for (let i = 0; i < p.maxHp; i++) { const on = i < p.hp; const last = i === p.hp - 1 && p.hp <= 2; const b = (this.hpT > 0 ? Math.sin(this.time * 30) * 3 * this.hpT : 0) + (last ? Math.sin(this.time * 7) * 2 : 0); cotton(g, X + i * 33, Y + b, on); }
    const n = Object.entries(w.up).filter(([k, v]) => v && k !== 'thread' && k !== 'cotton'); n.forEach(([k], i) => wappen(g, k, X - 2 + i * 36, Y + 38, 14));
    // ボスの体力：巻尺が縮んでいく
    const b = w.arena?.boss && byId(w, w.arena.boss); if (b && !b.dead) { const k = b.hp / b.mhp; this.bossHp += (k - this.bossHp) * 0.08; const L = Math.min(620, this.W - 120); const x = (this.W - L) / 2; const y = this.H - 46; g.fillStyle = INK; g.fillRect(x - 3, y - 3, L + 6, 24); g.fillStyle = '#6b5a4a'; g.fillRect(x, y, L, 18); g.fillStyle = '#fff'; g.fillRect(x, y, L * Math.max(k, this.bossHp), 18); g.fillStyle = '#f6d23f'; g.fillRect(x, y, L * k, 18); g.fillStyle = INK; for (let i = 8; i < L * k; i += 8) g.fillRect(x + i, y, 1.3, i % 40 === 0 ? 12 : 6); g.fillStyle = INK; g.beginPath(); g.roundRect(x - 34, y - 12, 40, 40, 11); g.fill(); g.fillStyle = '#e2574a'; g.beginPath(); g.roundRect(x - 31.5, y - 9.5, 35, 35, 9); g.fill(); button(g, x - 14, y + 8, 10, '#fff1d0', { sh: 0, holes: 2 }); g.font = `bold 20px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = INK; g.strokeText(K[b.k].name, x + 14, y - 12); g.fillStyle = '#fff6df'; g.fillText(K[b.k].name, x + 14, y - 12); } else this.bossHp = 0;
    if (w.arcade) { const a = w.arcade; const s = Math.max(0, Math.ceil(a.left / 120)); const t = xstitch(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, s <= 10 ? '#ff8a6a' : '#fff6df', 4.6, { outline: INK }); const nar = this.W < 700; g.drawImage(t, nar ? 16 : this.W * 0.44 - t.lw / 2, nar ? 64 : 18, t.lw, t.lh); const c = xstitch(String(w.score).replace(/\B(?=(\d{3})+$)/g, ','), '#ffd34d', 4.4, { outline: INK }); g.drawImage(c, nar ? 16 : this.W - c.lw - 84, nar ? 112 : 20, c.lw, c.lh); }
    if (this.banner) { const q = this.banner; const c = xstitch(q.s, q.c, Math.min(3.6, (this.W - 60) / (q.s.length * 20)), { outline: INK, px: 20 }); const a = Math.min(1, q.t * 4, (q.dur - q.t) * 3); g.globalAlpha = a; g.drawImage(c, (this.W - c.lw) / 2, 92 - (1 - Math.min(1, q.t * 4)) * 26, c.lw, c.lh); g.globalAlpha = 1; }
    if (this.wapT) { const q = this.wapT; const a = Math.min(1, q.t * 5, (4.2 - q.t) * 3); const d = WAPPEN[q.k]; g.save(); g.globalAlpha = a; g.translate(this.W / 2, this.H - 120); g.font = `bold 17px ${FONT}`; const L = Math.min(this.W - 40, Math.max(g.measureText(d.text).width, 160) + 120); patch(g, [[-L / 2, -36], [L / 2, -36], [L / 2, 36], [-L / 2, 36]], pat(g, 'felt', '#fff6e2'), { thread: RED, inn: 6, sw: 2.4, sh: 5 }); wappen(g, q.k, -L / 2 + 46, 0, 24); g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `bold 20px ${FONT}`; g.fillText(d.name, -L / 2 + 84, -13); g.font = `15px ${FONT}`; g.fillText(d.text, -L / 2 + 84, 13, L - 100); g.restore(); }
  }
}

let cot = null;
function cotton(g, x, y, on) {
  if (!cot) { cot = cv(80, 80); const q = cot.getContext('2d'); q.scale(2, 2); q.translate(20, 20); q.fillStyle = INK; for (const [a, b, r] of [[-5, 1, 9], [5, 1, 9], [0, -5, 9], [0, 5, 8]]) { q.beginPath(); q.arc(a, b, r + 2.2, 0, TAU); q.fill(); } q.fillStyle = '#fffaf0'; for (const [a, b, r] of [[-5, 1, 9], [5, 1, 9], [0, -5, 9], [0, 5, 8]]) { q.beginPath(); q.arc(a, b, r, 0, TAU); q.fill(); } q.strokeStyle = '#d9c6b0'; q.lineWidth = 1.5; q.beginPath(); q.arc(-3, -1, 5, 0.4, 2.2); q.stroke(); q.beginPath(); q.arc(5, 3, 4, -0.4, 1.6); q.stroke(); }
  if (on) g.drawImage(cot, x - 20, y - 20, 40, 40); else { g.save(); g.setLineDash([4, 4]); g.strokeStyle = 'rgba(58,34,48,.55)'; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, 11, 0, TAU); g.stroke(); g.restore(); }
}

const WC = { thread: '#e0402f', cotton: '#f7efe0', bell: '#f2bf3a', glide: '#6db1b5', double: '#d9596a', magnet: '#8a6bb0', echo: '#5d9e57', far: '#e8893a' };
const wc = new Map();
export function wappen(g, k, x, y, r) {
  const key = `${k}${r}`; let c = wc.get(key);
  if (!c) { const S = 3; const R = r + 6; c = cv(R * 2 * S, R * 2 * S); const q = c.getContext('2d'); q.__s = S; q.scale(S, S); q.translate(R, R); const u = r / 26;
    patch(q, ellipse(0, 0, r, r, 24), pat(q, 'felt', WC[k]), { edge: '#00000055', thread: k === 'cotton' ? RED : '#fff6df', inn: 4.4 * u, sw: 2.6 * u, on: 5 * u, off: 4 * u, sh: 3 * u, blur: 4 }); q.scale(u, u); q.lineCap = 'round'; q.lineJoin = 'round'; q.strokeStyle = INK; q.fillStyle = INK; q.lineWidth = 3.4;
    if (k === 'thread') { q.fillStyle = '#fff6df'; q.fillRect(-9, -11, 18, 4); q.fillRect(-9, 7, 18, 4); q.fillStyle = '#ffd34d'; q.fillRect(-6, -7, 12, 14); q.strokeStyle = '#b58b22'; q.lineWidth = 1.4; for (let i = -5; i < 7; i += 3) { q.beginPath(); q.moveTo(-6, i); q.lineTo(6, i + 1); q.stroke(); } } else if (k === 'cotton') { q.fillStyle = '#fff'; q.strokeStyle = INK; q.lineWidth = 2; for (const p of [0, 1]) { for (const [a, b, d] of [[-5, 1, 7], [5, 1, 7], [0, -5, 7], [0, 4, 7]]) { q.beginPath(); q.arc(a, b, d + (p ? 0 : 1.4), 0, TAU); q.fillStyle = p ? '#fff' : INK; q.fill(); } } } else if (k === 'bell') { q.beginPath(); q.arc(0, 0, 10, 0, TAU); q.stroke(); q.beginPath(); q.moveTo(0, 2); q.lineTo(0, 10); q.moveTo(-10, -1); q.lineTo(10, -1); q.stroke(); } else if (k === 'glide') { q.fillStyle = '#fff6df'; q.beginPath(); q.arc(0, 1, 13, Math.PI, 0); q.closePath(); q.fill(); q.stroke(); q.beginPath(); q.moveTo(0, 1); q.lineTo(0, 13); q.stroke(); } else if (k === 'double') { for (const d of [-6, 6]) { q.beginPath(); q.moveTo(d - 5, -6); q.lineTo(d + 5, 6); q.moveTo(d + 5, -6); q.lineTo(d - 5, 6); q.stroke(); } } else if (k === 'magnet') { q.lineWidth = 8; q.beginPath(); q.arc(0, -1, 8, Math.PI, 0, true); q.lineTo(8, -9); q.moveTo(-8, -1); q.lineTo(-8, -9); q.stroke(); q.strokeStyle = '#fff6df'; q.lineWidth = 5; q.beginPath(); q.moveTo(-8, -10); q.lineTo(-8, -7); q.moveTo(8, -10); q.lineTo(8, -7); q.stroke(); } else if (k === 'echo') { q.setLineDash([5, 5]); q.beginPath(); q.moveTo(-13, 6); q.quadraticCurveTo(0, -16, 13, 6); q.stroke(); q.setLineDash([]); q.beginPath(); q.arc(-13, 7, 3, 0, TAU); q.arc(13, 7, 3, 0, TAU); q.fill(); } else { q.beginPath(); q.moveTo(-13, 0); q.lineTo(11, 0); q.moveTo(4, -7); q.lineTo(12, 0); q.lineTo(4, 7); q.stroke(); }
    c.R = R; wc.set(key, c); }
  g.drawImage(c, x - c.R, y - c.R, c.R * 2, c.R * 2);
}
export { stitchLine };
