// 画面の入口。題名（刺しゅう枠）→ 世界 → 設定・見本帳・記録。計算は core、描くのは view。
import * as G from '../core/game.js';
import { VERSION } from '../version.js';
import { TEST, SCENE, SCENES, scene, loop } from './test.js';
import { load, save, wipe, loadSettings, saveSettings, loadRecords, saveRecords, setMax } from './store.js';
import { wake, play, setAudio, musicTick, music } from './audio.js';
import { openDialog, closeDialog, dialogOpen, setDialogFace } from './dialog.js';
import { View } from './view.js';
import { menuTick } from './padmenu.js';
import { startInput, readPad, endFrame, state as pad, listeners, touch } from './input.js';
import { openBook } from './book.js';
import { startPlaylog, exportPlaylog, note } from './playlog.js';
import { startRun, recTick, keepRuns } from './record.js';
import { pat, xstitch, button, stitchLine, ellipse, patch } from './fabric.js';
import { INK, RED } from './theme.js';

const map = G.theMap(); const cv = document.getElementById('cv');
const settings = { now: false, shake: true, ...loadSettings() }; const rec = loadRecords();
rec.sum ??= {}; rec.laps = Array.isArray(rec.laps) ? {} : rec.laps ?? {};
setAudio(settings); pad.now = settings.now;
const view = new View(cv, map); view.shakeOn = settings.shake;
let w = G.newWorld(map, { seed: 7 }); let mode = 'title'; let hoop = 0; let opening = false; let paused = false; let inp = { ...G.IDLE }; let acc = 0; let lapT = 0; let endT = 0;
setDialogFace(({ title }) => `<h2><span>${title}</span><button class="x" data-act="close">とじる</button></h2><div data-dlg="body"></div><div data-dlg="foot"></div>`);

const setMode = (m) => { mode = m; document.body.dataset.screen = m; };
const saved = () => load();
function begin(kind) { // 始める・続き・虫干し・終わりから、の入口はここだけ
  wake(); play('clear'); paused = false; pad.enabled = true; endT = 0;
  const s = saved(); const flags = kind === 'new' || kind === 'dry' ? undefined : s?.flags;
  const seed = (Date.now() % 99991) + 1; const kinds = Object.fromEntries(map.waps.map((q) => [q.id, q.k]));
  w = kind === 'dry' ? G.newDry({ ...(s?.flags ?? G.FLAGS0()), kinds }, seed) : G.newWorld(map, { seed, flags }); view.setMap(w.map);
  if (kind === 'new') { rec.laps = {}; lapT = 0; } else lapT = s?.lapT ?? 0;
  if (!TEST || window.__keep) startRun(w, VERSION, kind === 'dry' ? 'dry' : 'story'); note('盤', `始める:${kind}:${w.seed}:糸巻き${w.flags.cp}`);
  const was = view.cam; view.reset(); view.cam = null; if (kind === 'new' && was) view.update(w, 0.016, true); opening = true; setMode('opening'); acc = 0;
}
function persist() { if (w.arcade) { keepRuns(w); return; } save({ v: G.SAVE_VERSION, flags: w.flags, lapT }); saveRecords(rec); keepRuns(w); }
function bank() { // 記録：増えると嬉しい数だけ
  const s = w.stat; const d = w.banked ?? {}; for (const k of ['stitch', 'pull', 'kill', 'tear']) rec.sum[k] = (rec.sum[k] ?? 0) + s[k] - (d[k] ?? 0); w.banked = { ...s }; setMax(rec, 'best', s.best); setMax(rec, 'bestN', s.bestN); setMax(rec, 'bestKill', s.bestKill); if (w.arcade) setMax(rec, 'dry', w.score);
}

function tags() {
  const s = saved(); const el = document.getElementById('tags'); const c = s ? map.areas.find((a) => map.cps[s.flags.cp].x < a.x2)?.name : '';
  el.innerHTML = `${s ? `<button class="tag" data-main data-act="go:cont">つづきから<small>${s.flags.end ? 'ぜんぶ縫いおわった布' : c}</small></button>` : ''}<button class="tag" ${s ? '' : 'data-main'} data-act="go:new">${s ? 'はじめから' : 'はじめる'}</button>${s?.flags.bosses.length ? '<button class="tag" data-act="go:dry">虫干し<small>3分で点を競う</small></button>' : ''}<button class="tag" data-act="book">遊び方</button><button class="tag" data-act="settings">設定</button>`;
}
let armed = -1e9;
function act(a) {
  if (a === 'go:new' && saved() && performance.now() - armed > 3000) { armed = performance.now(); document.querySelector('[data-act="go:new"]').textContent = 'もう一度押すと、消して始める'; return; }
  if (a.startsWith('go:')) { begin(a.slice(3)); return; }
  if (a === 'book') openBook(pad.device, back); else if (a === 'settings') openSettings(back); else if (a === 'menu') openPause();
  play('menu'); pad.enabled = false; paused = true;
}
const back = () => { paused = false; pad.enabled = true; if (mode === 'title') tags(); };
document.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (!el || el.disabled || el.closest('.dlg') || el.dataset.act === 'close') return; wake(); act(el.dataset.act); el.blur?.(); });

function openPause() {
  if (dialogOpen()) return; let next = null;
  openDialog({ title: 'ひとやすみ', kind: 'pause', onClose: () => { if (next) next(); else back(); }, body: (el) => { el.innerHTML = stats(); }, buttons: [
    { label: 'つづける', main: true }, { label: '遊び方', onClick: () => { next = () => openBook(pad.device, () => { back(); }); } }, { label: '設定', onClick: () => { next = () => openSettings(() => { back(); }); } },
    { label: '題名へ', onClick: () => { next = toTitle; } }] });
}
const comma = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
const clock = (t) => `${Math.floor(t / 60)}分${String(Math.floor(t % 60)).padStart(2, '0')}秒`;
function stats() { bank(); const m = rec.max; const lap = map.areas.map((a) => (rec.laps[a.id] ? `<span>${a.name}</span><b>${clock(rec.laps[a.id])}</b>` : '')).join(''); return `<div class="stat"><span>いちばん大きい一引き</span><b>${comma(m.best ?? 0)}</b><span>いちばん多い針目</span><b>${m.bestN ?? 0} 針</b><span>一引きで倒した数</span><b>${m.bestKill ?? 0}</b><span>縫った数</span><b>${comma(rec.sum.stitch ?? 0)}</b><span>とじた破れ目</span><b>${rec.sum.tear ?? 0}</b>${m.dry ? `<span>虫干しの点</span><b>${comma(m.dry)}</b>` : ''}<span>ワッペン</span><b>${w.flags.waps.length} / ${map.waps.length}</b>${lap}</div>`; }
function toTitle() { persist(); w = G.newWorld(map, { seed: 7 }); view.setMap(map); view.reset(); hoop = 0; opening = false; paused = false; pad.enabled = true; setMode('title'); tags(); }

function openSettings(onClose) {
  openDialog({ title: '設定', kind: 'settings', onClose, body: (el) => {
    el.innerHTML = `<label class="row"><span>効果音</span><input type="range" min="0" max="1" step="0.05" value="${settings.volume}" data-k="volume"></label><label class="row"><span>音楽</span><input type="range" min="0" max="1" step="0.05" value="${settings.bgm}" data-k="bgm"></label><label class="row"><span>音を切る</span><input type="checkbox" ${settings.mute ? 'checked' : ''} data-k="mute"></label>
      <div class="row"><span>針の飛び方</span><div class="pick"><button class="pill" data-now="0" aria-pressed="${!settings.now}">離すと飛ぶ</button><button class="pill" data-now="1" aria-pressed="${!!settings.now}">押すとすぐ飛ぶ</button></div></div>
      <label class="row"><span>画面のゆれ</span><input type="checkbox" ${settings.shake ? 'checked' : ''} data-k="shake"></label><div class="row"><span>操作の記録</span><div class="pick"><button class="pill" data-act="playlog">書き出す</button></div></div><p style="margin:10px 0 0;font-size:14px">版 ${VERSION}</p>`;
    const put = () => { setAudio(settings); pad.now = settings.now; view.shakeOn = settings.shake; saveSettings(settings); };
    for (const i of el.querySelectorAll('input')) i.addEventListener('input', () => { settings[i.dataset.k] = i.type === 'range' ? Number(i.value) : i.checked; put(); if (i.type === 'range') play('stitch', 2); });
    for (const b of el.querySelectorAll('[data-now]')) b.addEventListener('click', () => { settings.now = b.dataset.now === '1'; for (const q of el.querySelectorAll('[data-now]')) q.setAttribute('aria-pressed', q === b); put(); });
    el.querySelector('[data-act=playlog]').addEventListener('click', () => { keepRuns(mode === 'title' ? null : w); exportPlaylog(); });
  } });
}
function openEnd() {
  setMode('play'); paused = true; pad.enabled = false; let next = null;
  const dry = w.arcade; if (!dry) w.flags.end = true; persist(); bank(); saveRecords(rec);
  openDialog({ title: dry ? `虫干し ${comma(w.score)} 点` : 'ぜんぶ、縫い直した', kind: 'end', onClose: () => { if (next) next(); else { paused = false; pad.enabled = true; if (dry) toTitle(); } }, body: (el) => { el.innerHTML = stats(); }, buttons: [
    dry ? { label: 'もう一度', main: true, onClick: () => { next = () => { paused = false; pad.enabled = true; begin('dry'); }; } } : { label: '虫干しへ', main: true, onClick: () => { next = () => { paused = false; pad.enabled = true; begin('dry'); }; } }, { label: '題名へ', onClick: () => { next = toTitle; } }] });
}

// 題名：机の布に開いた刺しゅう枠。始めると、枠の中へ近づく
function drawHoop(dt) {
  const g = view.g; const W = view.W; const H = view.H; const s = view.base * view.dpr; g.setTransform(s, 0, 0, s, 0, 0);
  const narrow = W < 800; const cx = narrow ? W / 2 : W * 0.4; const cy = narrow ? H * 0.36 : H * 0.5; const R0 = Math.min(narrow ? W * 0.44 : H * 0.43, 330); const k = opening ? hoop : 0; const R = R0 + (Math.hypot(W, H) * 1.05 - R0) * k * k * k;
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.moveTo(cx + R, cy); g.arc(cx, cy, R, 0, Math.PI * 2, true); g.fillStyle = pat(g, 'linen', '#e4cfa6', '#fff', 160); g.fill('evenodd'); g.restore();
  if (!opening || k < 0.6) { g.save(); g.globalAlpha = 1 - k * 1.6; // 机の上の物
    const items = [[W * 0.78, H * 0.17, 34, '#d9483a'], [W * 0.86, H * 0.27, 24, '#f0b03f'], [W * 0.72, H * 0.3, 18, '#6db1b5'], [W * 0.06, H * 0.88, 30, '#5d9e57'], [W * 0.13, H * 0.93, 19, '#8a6bb0']]; for (const [x, y, r, c] of items) button(g, x, y, r, c, { sh: 6 });
    deskThread(g, W, H); g.restore(); }
  g.save(); g.lineWidth = 26 + k * 30; g.shadowColor = 'rgba(50,25,20,.5)'; g.shadowBlur = 16; g.shadowOffsetY = 10; g.strokeStyle = '#b77f48'; g.beginPath(); g.arc(cx, cy, R + 12, 0, 7); g.stroke(); g.shadowColor = 'transparent'; g.lineWidth = 4; g.strokeStyle = '#dcae78'; g.beginPath(); g.arc(cx, cy, R + 19, 0, 7); g.stroke(); g.strokeStyle = '#7d5029'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.restore();
  g.fillStyle = '#8f5f34'; g.fillRect(cx - 22, cy - R - 48, 44, 30); g.fillStyle = '#e8c15a'; g.fillRect(cx - 34, cy - R - 40, 68, 10); g.beginPath(); g.arc(cx + 38, cy - R - 35, 11, 0, 7); g.fill();
  if (k < 0.5) { g.globalAlpha = 1 - k * 2; for (const [t, y, wd] of [['Thimble', -0.56, 1.36], ['Tug', -0.2, 0.6]]) { const w1 = xstitch(t, RED, 1, { px: 26, outline: '#fff8e6' }).lw - 6; const c = xstitch(t, RED, (R0 * wd) / w1, { px: 26, outline: '#fff8e6' }); g.drawImage(c, cx - c.lw / 2, cy + R0 * y - c.lh / 2, c.lw, c.lh); } g.globalAlpha = 1; }
  if (opening) { hoop = Math.min(1, hoop + dt / 0.95); if (hoop >= 1) { opening = false; hoop = 0; setMode('play'); } }
}

function deskThread(g, W, H) { // 机の上の、ほどけた赤い糸
  g.lineCap = 'round'; for (const [c, lw, dy] of [['rgba(60,30,30,.28)', 6, 4], ['#9c2a22', 5.5, 0], [RED, 3.6, -0.6]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(W * 0.7, H * 0.13 + dy); g.bezierCurveTo(W * 0.78, H * 0.02 + dy, W * 0.84, H * 0.4 + dy, W * 0.9, H * 0.2 + dy); g.bezierCurveTo(W * 0.94, H * 0.04 + dy, W * 1.0, H * 0.12 + dy, W * 0.95, H * 0.24 + dy); g.bezierCurveTo(W * 0.92, H * 0.34 + dy, W * 0.97, H * 0.42 + dy, W * 1.02, H * 0.38 + dy); g.stroke(); }
}
function touchUi(g) { // 指の人だけに見える糸玉
  if (pad.device !== 'touch') return; const s = view.base; g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); const x = innerWidth - 62; const y = innerHeight - 170; g.globalAlpha = 0.85; g.fillStyle = INK; g.beginPath(); g.arc(x, y, 38, 0, 7); g.fill(); g.fillStyle = w.thread.length ? RED : '#c9b79a'; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; for (const r of [10, 20, 30]) { g.beginPath(); g.ellipse(x, y, 32, r, 0.6, 0, 7); g.stroke(); }
  for (const t of touch.values()) if (t.k === 'move') { g.globalAlpha = 0.4; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(t.x0, t.y0, 40, 0, 7); g.stroke(); g.fillStyle = '#fff6df'; g.beginPath(); g.arc(t.x, t.y, 20, 0, 7); g.fill(); } g.globalAlpha = 1; if (s < 0) g.fill();
}

function simulate(dt) { // 本当の時間を1/120秒ずつ
  if (Math.abs(dt - 1 / 60) < 0.0022) dt = 1 / 60; else if (Math.abs(dt - 1 / 120) < 0.001) dt = 1 / 120;
  acc += Math.min(0.1, dt) * 120; let n = Math.floor(acc + 1e-6); acc -= n;
  const [sx, sy] = view.toScreen(w.p.x, w.p.y); const raw = readPad(sx, sy);
  while (n-- > 0) { const q = { ...raw, a: raw.d || w.last.d ? raw.a : -1 }; recTick(q); G.tick(w, q); lapT += 1 / 120; endFrame(); raw.j = raw.j && pad.device !== 'touch' ? raw.j : readPad(sx, sy).j; }
  inp = raw;
  for (const e of w.ev) { if (e.k === 'cp' || e.k === 'clear' || e.k === 'wap' || e.k === 'close') { note('盤', `${e.k}:${e.id ?? e.i ?? e.kind}`); setTimeout(persist, 0); } if (e.k === 'die' || e.k === 'fall') note('盤', `${e.k}:${Math.round(e.x)},${Math.round(e.y)}:${e.why ?? ''}`);
    if (e.k === 'clear' && e.boss) { const a = map.areas.find((q) => w.p.x < q.x2); rec.laps[a.id] = Math.min(rec.laps[a.id] ?? 1e9, Math.round(lapT)); lapT = 0; bank(); saveRecords(rec); } if (e.k === 'clear' && e.last) endT = 4; if (e.k === 'timeup') endT = 1.4; }
}

let heavy = 0; // 描くのが重いパソコンでは、絵の細かさを少しずつ下げる
function watchSpeed(ms) { if (ms > 200) return; heavy = ms > 24 ? heavy + 1 : Math.max(0, heavy - 0.5); if (heavy > 100 && (view.q ?? 1) > 0.55) { view.q = (view.q ?? 1) * 0.8; heavy = 0; view.resize(); } }
function frame(ms) {
  const dt = Math.min(0.1, ms / 1000);
  if (window.__manual) return; if (window.__freeze) { view.draw(w, { ...G.IDLE, ...window.__hold }); return; }
  const run = !paused && !dialogOpen() && (mode === 'play' || mode === 'opening');
  menuTick(ms);
  if (mode === 'title') { w.t++; view.update(w, dt, true); }
  if (run) { if (!TEST) watchSpeed(ms); if (mode === 'play') simulate(dt); view.events(w); view.update(w, dt); rec.playSec += dt; if (endT > 0) { endT -= dt; if (endT <= 0) openEnd(); } }
  view.dev = pad.device; document.body.dataset.dev = pad.device;
  if (view.cam) { view.draw(w, inp, { hud: mode === 'play', signs: mode !== 'title' && !(mode === 'opening' && hoop < 0.5) }); if (mode !== 'play') drawHoop(dt); else touchUi(view.g); }
  musicTick(); endFrame();
}
listeners.any = (c) => { if (c === 'Escape' && mode === 'play' && !dialogOpen()) act('menu'); else if (mode === 'title' && !dialogOpen() && (c === 'Enter' || c === 'Space' || c === 'KeyZ') && document.activeElement?.dataset?.act == null) act(saved() ? 'go:cont' : 'go:new'); else wake(); };
addEventListener('resize', () => view.resize());
addEventListener('beforeunload', () => { if (mode === 'play') { bank(); persist(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !dialogOpen() && !TEST) act('menu'); });

// ---- 確かめの場面 ----
const at = (x, y, o = {}) => { w = G.newWorld(map, { seed: 3, at: { x, y }, ...o }); view.reset(); view.update(w, 1 / 60); setMode('play'); };
const run = (n, f = () => ({})) => { for (let i = 0; i < n; i++) { G.tick(w, { ...G.IDLE, ...f(i) }); if (i % 2) { view.events(w); view.update(w, 1 / 60); } } };
scene('start', '題名', () => { localStorage.clear(); });
scene('play', '遊んでいる所（縫って、狙っている）', () => { at(6260, -30); w.god = true; run(200, () => ({ x: 0 })); w.stop = 0; const m = w.ents.filter((e) => e.wave && !e.dead); const wt = w.ents.filter((e) => e.k === 'weight').sort((a, b) => Math.abs(a.x - w.p.x) - Math.abs(b.x - w.p.x))[0]; m.forEach((e, i) => { e.x = w.p.x + [-190, 170, 250][i % 3]; e.y = w.p.y - [90, 40, 190][i % 3]; }); w.p.inv = 0; w.p.x -= 40; w.thread = [m[0].id, wt.id]; const a = Math.round(((Math.atan2(m[1].y - w.p.y, m[1].x - w.p.x) / Math.PI) * 128 + 256) % 256); window.__hold = { d: 1, a }; run(14, () => window.__hold); w.p.inv = 0; window.__freeze = true; });
scene('walk', '歩き始め', () => { at(700, -20); run(60, () => ({ x: 1 })); });
scene('book', '遊び方と布見本', () => { at(700, -20); return () => act('book'); });
scene('settings', '設定', () => { at(700, -20); return () => act('settings'); });
scene('pause', 'ひとやすみ', () => { at(700, -20); rec.max = { best: 999999, bestN: 12, bestKill: 24, dry: 9999999 }; rec.sum = { stitch: 99999, tear: 999 }; return () => act('menu'); });
scene('dry', '虫干し', () => { w = G.newDry({ ...G.FLAGS0(), bosses: ['a', 'b'], waps: [], kinds: {} }, 5); view.setMap(w.map); view.reset(); view.update(w, 1 / 60); setMode('play'); w.god = true; w.score = 1234567; run(900, (i) => ({ x: Math.sin(i / 90) })); w.god = false; });
map.areas.forEach((a, i) => { map.cps.forEach((c, j) => { if (c.x >= a.x1 && c.x < a.x2) scene(`cp${j}`, `${a.name}の糸巻き${j}`, () => { at(c.x, c.y); run(90); }); }); if (i < 0) at(0, 0); });
map.arenas.forEach((a) => scene(`fight-${a.id}`, `囲いの戦い ${a.id}`, () => { at(a.x1 + 200, a.floor - 10, { flags: { ...G.FLAGS0(), arenas: map.arenas.filter((q) => q.x1 < a.x1).map((q) => q.id), bosses: map.arenas.filter((q) => q.x1 < a.x1 && q.boss).map((q) => q.boss) } }); w.god = true; run(420, () => ({ x: w.p.x < (a.x1 + a.x2) / 2 - 150 ? 1 : 0 })); w.god = false; }));

startInput(cv); tags();
let after = null; if (TEST && SCENES[SCENE]) after = SCENES[SCENE].setup() ?? null; if (mode === 'title') { view.cam = null; view.update(w, 0.016, true); music('a1'); }
after?.(); if (!TEST) startPlaylog();
if (TEST) Object.assign(window, { __w: () => w, __view: view, __G: G, __at: at, __run: run, __map: map, __draw: (i = window.__hold) => { view.draw(w, i ? { ...G.IDLE, ...i } : null); }, __set: (q) => { w = q; } });
window.__scenes = Object.entries(SCENES).map(([name, v]) => ({ name, note: v.note })); window.__ready = true;
loop(frame); setInterval(() => { if (mode === 'play' && !TEST) persist(); }, 10000);
export { ellipse, patch };
