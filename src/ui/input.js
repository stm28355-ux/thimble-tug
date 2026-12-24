// 操作：キーボードとマウス・キーボードだけ・コントローラー・指。どれも同じ形（x, y, a, j, d, p）に直す。
import { F } from '../core/feel.js';
const down = new Set(); let mouse = { x: 0, y: 0, l: false, r: false, used: false };
const tap = { j: 0, d: 0, p: 0 }; // 1コマより短い押しを落とさない
export const state = { device: globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'mouse', now: false, enabled: true };
const JUMP = ['Space', 'KeyW', 'KeyZ']; const DASH = ['KeyX', 'KeyJ', 'ShiftLeft', 'ShiftRight']; const PULL = ['KeyC', 'KeyK', 'KeyE'];
const on = (l) => l.some((k) => down.has(k));
export const listeners = { any: null };

export function startInput(cv) {
  addEventListener('keydown', (e) => {
    if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && state.enabled) e.preventDefault(); return; }
    if (!state.enabled) return;
    down.add(e.code);
    if (JUMP.includes(e.code)) tap.j = 1; if (DASH.includes(e.code)) { tap.d = 1; state.device = 'keys'; } if (PULL.includes(e.code)) tap.p = 1;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) || (e.code === 'Tab' && document.body.dataset.screen !== 'title')) e.preventDefault();
    listeners.any?.(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  const clear = () => { down.clear(); mouse.l = mouse.r = false; touch.clear(); };
  addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  addEventListener('contextmenu', (e) => { if (state.enabled) e.preventDefault(); });
  cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return moveTouch(e); mouse.x = e.clientX; mouse.y = e.clientY; });
  cv.addEventListener('pointerdown', (e) => {
    if (!state.enabled) return;
    if (e.pointerType === 'touch') { state.device = 'touch'; startTouch(e); listeners.any?.('touch'); return; }
    mouse.x = e.clientX; mouse.y = e.clientY; state.device = 'mouse';
    if (e.button === 0) { mouse.l = true; tap.d = 1; } if (e.button === 2) { mouse.r = true; tap.p = 1; }
    listeners.any?.('mouse');
  });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') return endTouch(e); if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
  addEventListener('pointercancel', (e) => { endTouch(e); mouse.l = mouse.r = false; });
}

// 指：左半分は動かす棒。右半分は、短く押すと跳ぶ、引っぱって離すとその向きへ飛ぶ。右上の糸玉で引く
export const touch = new Map();
const side = (e) => (e.clientX < innerWidth * 0.42 ? 'move' : Math.hypot(e.clientX - (innerWidth - 62), e.clientY - (innerHeight - 170)) < 46 ? 'pull' : 'act');
function startTouch(e) { const t = { k: side(e), x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now() }; touch.set(e.pointerId, t); if (t.k === 'pull') tap.p = 1; }
function moveTouch(e) { const t = touch.get(e.pointerId); if (t) { t.x = e.clientX; t.y = e.clientY; if (t.k === 'act' && Math.hypot(t.x - t.x0, t.y - t.y0) > 24) t.aim = true; } }
function endTouch(e) { const t = touch.get(e.pointerId); if (!t) return; touch.delete(e.pointerId); if (t.k === 'act' && !t.aim) tap.j = 12; else if (t.k === 'act') t.done = true; }

let pad = null;
export const padWas = new Set(); export const padHeld = new Set(); // 前のコマで押していたボタン・窓で押したまま離していないボタン（padmenu.js と分け合う）
export const getPad = () => [...(navigator.getGamepads?.() ?? [])].find((q) => q && q.connected);
const Q = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 4) / 4;
// px, py：画面の中の主人公の場所
export function readPad(px, py) {
  const o = { x: 0, y: 0, a: -1, j: 0, d: 0, p: 0, now: state.now ? 1 : 0 };
  if (!state.enabled) return o;
  o.x = (down.has('ArrowRight') || down.has('KeyD') ? 1 : 0) - (down.has('ArrowLeft') || down.has('KeyA') ? 1 : 0);
  o.y = (down.has('ArrowDown') || down.has('KeyS') ? 1 : 0) - (down.has('ArrowUp') || (down.has('KeyW') && state.device === 'keys') ? 1 : 0);
  o.j = on(JUMP) || tap.j ? 1 : 0; o.d = on(DASH) || mouse.l || tap.d ? 1 : 0; o.p = on(PULL) || mouse.r || tap.p ? 1 : 0;
  if (state.device === 'mouse') { const a = Math.atan2(mouse.y - py, mouse.x - px); o.a = ((Math.round((a / (Math.PI * 2)) * 256) % 256) + 256) % 256; }
  for (const t of touch.values()) {
    if (t.k === 'move') { const dx = t.x - t.x0; const dy = t.y - t.y0; if (Math.hypot(dx, dy) > 10) { o.x = Q(dx / 34); o.y = Q(dy / 40); } } else if (t.k === 'act' && t.aim) { o.d = 1; o.a = ((Math.round((Math.atan2(t.y - t.y0, t.x - t.x0) / (Math.PI * 2)) * 256) % 256) + 256) % 256; lastA = o.a; } else if (t.k === 'act' && performance.now() - t.t > 110) o.j = 1; else if (t.k === 'pull') o.p = 1;
  }
  if (state.device === 'touch' && o.a < 0 && lastA >= 0) o.a = lastA;
  const g = getPad();
  if (g) {
    for (const i of padHeld) if (!g.buttons[i]?.pressed) padHeld.delete(i);
    const b = (i) => g.buttons[i]?.pressed && !padHeld.has(i); const ax = g.axes[0] || 0; const ay = g.axes[1] || 0; const rx = g.axes[2] || 0; const ry = g.axes[3] || 0;
    const used = Math.hypot(ax, ay) > 0.35 || g.buttons.some((q) => q.pressed); if (used) state.device = 'pad';
    if (state.device === 'pad') {
      if (Math.hypot(ax, ay) > 0.3) { o.x = Math.abs(ax) > 0.25 ? Q(ax) : 0; o.y = Math.abs(ay) > 0.35 ? Q(ay) : 0; }
      if (b(14)) o.x = -1; if (b(15)) o.x = 1; if (b(12)) o.y = -1; if (b(13)) o.y = 1;
      o.j = b(0) || o.j ? 1 : 0; o.d = b(2) || b(7) || b(5) || o.d ? 1 : 0; o.p = b(1) || b(3) || b(6) || b(4) || o.p ? 1 : 0;
      const v = Math.hypot(rx, ry) > 0.45 ? [rx, ry] : Math.hypot(ax, ay) > 0.4 ? [ax, ay] : null;
      if (v) o.a = ((Math.round((Math.atan2(v[1], v[0]) / (Math.PI * 2)) * 256) % 256) + 256) % 256;
      const st = b(9) && !padWas.has(9); const wk = b(0) && !padWas.has(0); padWas.clear(); g.buttons.forEach((q, i) => { if (q.pressed) padWas.add(i); });
      if (st) listeners.any?.('Escape'); if (wk) listeners.any?.('pad');
    }
    pad = g;
  }
  return o;
}
let lastA = -1;
export const endFrame = () => { tap.d = tap.p = 0; if (tap.j > 0) tap.j = tap.j > 1 ? tap.j - 1 : 0; };
export const mousePos = () => mouse;
export const buzz = (s, l) => { if (state.device === 'pad') pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: l, strongMagnitude: s, weakMagnitude: s * 0.6 }).catch?.(() => {}); };
export { F };
