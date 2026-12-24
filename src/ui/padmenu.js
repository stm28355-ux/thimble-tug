// 窓と題名の札を、コントローラーと矢印キーで動かす。遊んでいる間は何もしない（そこは input.js の readPad）。
// 十字キー・左スティック：選ぶ（つまみの上では左右で動かす）／A：押す／B・START：窓を閉じる／右スティック：長い窓を流す
import { closeDialog, dialogOpen } from './dialog.js';
import { state, getPad, padWas, padHeld } from './input.js';

let cur = null; let where = null; let since = 0; let dir = ''; let nextT = 0; let keys = false;
const scope = () => (dialogOpen() ? document.querySelector('.dlg') : document.body.dataset.screen === 'title' ? document.getElementById('tags') : null);
const items = (s) => [...s.querySelectorAll('button, input')].filter((e) => !e.disabled && e.getClientRects().length);
const first = (l) => l.find((e) => e.dataset.main != null) ?? l.find((e) => e.dataset.act !== 'close') ?? l[0];

function mark(e) {
  if (cur === e && e?.dataset.pad === '') return; // 選び直していないのに画面を流さない
  cur?.removeAttribute('data-pad'); cur = e; if (!e) return;
  e.dataset.pad = ''; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' });
}

export function moveMenu(dx, dy) {
  const s = scope(); if (!s) return; const l = items(s); if (l.includes(document.activeElement)) mark(document.activeElement);
  if (!l.includes(cur)) { mark(first(l)); return; }
  if (cur.type === 'range' && dx) { if (dx > 0) cur.stepUp(); else cur.stepDown(); cur.dispatchEvent(new Event('input', { bubbles: true })); return; }
  const a = cur.getBoundingClientRect(); let best = null; let bv = 1e9;
  for (const e of l) {
    if (e === cur) continue; const b = e.getBoundingClientRect();
    const ahead = dx ? ((b.left + b.right) / 2 - (a.left + a.right) / 2) * dx : ((b.top + b.bottom) / 2 - (a.top + a.bottom) / 2) * dy; if (ahead < 6) continue;
    const side = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right); // 同じ列・同じ行なら 0
    if (dx && side > 0) continue; // 左右は、同じ行の中だけ
    const v = ahead + side * 2; if (v < bv) { bv = v; best = e; }
  }
  if (!best && dx) { const n = l[l.indexOf(cur) + dx]; if (n && n.parentNode === cur.parentNode) best = n; } // 段のはしでは、次の段へ
  if (best) mark(best); else if (dy) s.scrollBy({ top: dy * 160 });
}

export function menuTick(ms) {
  const s = scope(); if (s !== where) { mark(null); where = s; since = 0; keys = false; dir = ''; } if (!s) return; since += ms;
  const g = getPad(); if (g) {
    const [ax, ay, , ry] = [0, 1, 2, 3].map((i) => g.axes[i] || 0); const b = (i) => !!g.buttons[i]?.pressed; const hit = (i) => b(i) && !padWas.has(i);
    if (Math.hypot(ax, ay) > 0.5 || g.buttons.some((q) => q.pressed)) state.device = 'pad';
    const d = b(12) || ay < -0.6 ? 'u' : b(13) || ay > 0.6 ? 'd' : b(14) || ax < -0.6 ? 'l' : b(15) || ax > 0.6 ? 'r' : '';
    const now = performance.now(); if (d && (d !== dir || now >= nextT)) { nextT = now + (d !== dir ? 360 : 110); moveMenu(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0); } dir = d;
    if (Math.abs(ry) > 0.25) s.scrollTop += ry * ms * 0.9;
    const wait = s.dataset.kind === 'end' ? 800 : 200; // 引くボタンを連打している間に結果が出ても、すぐ閉じない
    const ok = hit(0); const no = dialogOpen() && (hit(1) || hit(9));
    padWas.clear(); g.buttons.forEach((q, i) => { if (q.pressed) { padWas.add(i); padHeld.add(i); } else padHeld.delete(i); }); // 窓で押したボタンは、離すまで遊びに効かせない
    if (since > wait) { if (no) closeDialog('pad'); else if (ok) { const l = items(s); (l.includes(cur) ? cur : first(l))?.click(); } }
  }
  if (scope() === s && (state.device === 'pad' || keys)) { const l = items(s); if (!l.includes(cur)) mark(first(l)); }
}

const ARROW = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keydown', (e) => {
  if (!scope()) return;
  if (ARROW[e.code]) { e.preventDefault(); e.stopPropagation(); keys = true; moveMenu(...ARROW[e.code]); } else if (e.code === 'Enter' && document.activeElement?.type === 'checkbox') document.activeElement.click();
}, true);
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && scope()) { keys = false; if (state.device === 'pad') state.device = 'mouse'; mark(null); } });
