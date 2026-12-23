// 音。弦をはじく音（ピチカート）を計算で作り、縫う・引くを音のつながりで聞かせる。
// 効果音（volume）と流れる音（bgm）は音量を分ける。狙っている間は、流れる音だけがこもる。
let ctx = null; let master = null; let back = null; let low = null;
let set = { volume: 0.5, bgm: 0.4, mute: false };
const buf = {};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];

export function setAudio(o) {
  set = { ...set, ...o };
  if (master) master.gain.value = set.mute ? 0 : set.volume * 0.9;
  if (back) back.gain.value = set.mute ? 0 : set.bgm * 0.55;
}
function pluckBuf(f, bright, dur) { // カープラス・ストロング：短い雑音を弦の長さで回す
  const sr = ctx.sampleRate; const n = Math.floor(sr * dur); const b = ctx.createBuffer(1, n, sr); const d = b.getChannelData(0);
  const N = Math.max(2, Math.round(sr / f)); const q = new Float32Array(N); let s = 12345;
  let lp = 0; for (let i = 0; i < N; i++) { s = (s * 16807) % 2147483647; const v = (s / 2147483647) * 2 - 1; lp += (v - lp) * bright; q[i] = lp; }
  let k = 0; let prev = 0;
  for (let i = 0; i < n; i++) { const v = q[k]; const y = (v + prev) * 0.4982; prev = v; q[k] = y; d[i] = v * (1 - i / n); k = (k + 1) % N; }
  return b;
}
function noiseBuf() { const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0); let s = 99; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } return b; }

export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ctx.destination);
    master = ctx.createGain(); master.connect(comp);
    back = ctx.createGain(); low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 16000; back.connect(low); low.connect(comp);
    buf.hi = pluckBuf(hz(72), 0.75, 0.9); buf.mid = pluckBuf(hz(57), 0.6, 1.2); buf.lo = pluckBuf(hz(40), 0.45, 1.4); buf.n = noiseBuf();
    setAudio(set);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export const muffle = (on) => { if (low) low.frequency.setTargetAtTime(on ? 620 : 16000, ctx.currentTime, 0.05); };

export function pluck(m, at = 0, vol = 0.5, out = master, len = 1) {
  const [b, r] = m >= 64 ? [buf.hi, 72] : m >= 49 ? [buf.mid, 57] : [buf.lo, 40];
  const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = 2 ** ((m - r) / 12);
  const g = ctx.createGain(); const t = ctx.currentTime + at; g.gain.setValueAtTime(vol, t); if (len < 1) g.gain.setTargetAtTime(0.0001, t + 0.05, 0.05 * len);
  s.connect(g); g.connect(out); s.start(t); s.stop(t + 1.5);
}
function noise(at, dur, vol, f0, f1, q = 1, type = 'bandpass', out = master) {
  const s = ctx.createBufferSource(); s.buffer = buf.n; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; const g = ctx.createGain(); const t = ctx.currentTime + at;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, (at * 7.3 + f0 * 0.001) % 0.8); s.stop(t + dur + 0.02);
}
function osc(type, f0, f1, at, dur, vol, out = master) {
  const o = ctx.createOscillator(); const g = ctx.createGain(); const t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
const bell = (m, at, vol) => { osc('sine', hz(m), hz(m), at, 0.9, vol); osc('sine', hz(m) * 2.76, hz(m) * 2.76, at, 0.4, vol * 0.4); };

let key = 60; // いまの場所の主音（縫う音は、流れる音と同じ調）
const S = {
  jump: () => { noise(0, 0.09, 0.34, 500, 1500); pluck(key + 7, 0, 0.24, master, 0.4); },
  land: (n) => { const v = Math.min(1, 0.2 + n / 1100); noise(0, 0.08, 0.7 * v, 380, 130, 0.7); osc('sine', 130, 62, 0, 0.09, 0.22 * v); },
  step: () => noise(0, 0.035, 0.045, 900, 500, 1.2),
  aim: () => { osc('sine', 1500, 2300, 0, 0.07, 0.1); },
  dash: () => { noise(0, 0.17, 0.95, 900, 4200, 1.1); osc('sine', 2600, 3400, 0, 0.13, 0.08); osc('triangle', 240, 620, 0, 0.1, 0.12); },
  stitch: (n) => { pluck(key + 12 + SCALE[Math.min(12, n - 1)], 0, 0.75); pluck(key + SCALE[Math.min(12, n - 1)], 0.012, 0.3); noise(0, 0.03, 0.16, 5000, 3000, 2); },
  full: () => { pluck(key - 1, 0, 0.4, master, 0.4); pluck(key - 2, 0.05, 0.4, master, 0.4); },
  empty: () => { noise(0, 0.06, 0.4, 700, 400); },
  pull: (n) => { for (let i = 0; i < n; i++) pluck(key + 12 + SCALE[Math.min(12, i)], i * 0.028, 0.42); noise(0, 0.24, 0.34, 500, 5200, 1.1); osc('triangle', 160, 620, 0, 0.21, 0.12); },
  impact: (n) => { osc('sine', 150, 42, 0, 0.32, 0.75); noise(0, 0.14, 0.5, 2400, 240, 0.7); for (let i = 0; i < Math.min(7, n + 1); i++) { pluck(key + SCALE[Math.min(12, i * 2)], 0.02 + i * 0.018, 0.5); } if (n >= 5) bell(key + 24, 0.06, 0.12); },
  pop: () => { osc('sine', 420, 900, 0, 0.07, 0.16); noise(0, 0.1, 0.12, 1800, 700); },
  hurt: () => { pluck(key + 3, 0, 0.6); pluck(key - 3, 0.07, 0.6); noise(0, 0.14, 0.3, 700, 180); },
  die: () => { [7, 3, 0, -5].forEach((d, i) => pluck(key + d, i * 0.13, 0.6)); },
  cut: () => { noise(0, 0.04, 0.5, 6000, 7000, 3); noise(0.07, 0.05, 0.6, 7500, 5200, 3); pluck(key + 1, 0.08, 0.4, master, 0.5); },
  snap: () => { pluck(key + 25, 0, 0.5, master, 0.3); noise(0, 0.05, 0.3, 3000, 1500); },
  tell: () => { osc('square', 880, 880, 0, 0.06, 0.15); osc('square', 1175, 1175, 0.07, 0.08, 0.15); },
  lunge: () => noise(0, 0.14, 0.8, 700, 2600, 1.2),
  thud: () => { osc('sine', 120, 50, 0, 0.16, 0.5); noise(0, 0.06, 0.2, 900, 300); },
  press: () => { osc('sine', 95, 36, 0, 0.3, 0.8); noise(0.02, 0.45, 0.28, 5000, 2200, 0.6, 'highpass'); },
  ring: () => { bell(84, 0, 0.3); bell(88, 0.05, 0.22); bell(91, 0.1, 0.18); },
  close: () => { for (let i = 0; i < 12; i++) noise(i * 0.034, 0.024, 0.7, 2500 + i * 260, 3000 + i * 260, 3); [0, 4, 7, 12, 16].forEach((d, i) => pluck(key + 12 + d, 0.42 + i * 0.06, 0.6)); },
  cp: () => [0, 7, 12, 16].forEach((d, i) => pluck(key + 12 + d, i * 0.07, 0.5)),
  heal: () => [12, 16, 19, 24].forEach((d, i) => bell(key + d, i * 0.05, 0.08)),
  wap: () => { [0, 4, 7, 12, 7, 12, 16, 19].forEach((d, i) => pluck(key + 12 + d, i * 0.085, 0.6)); bell(key + 36, 0.7, 0.15); },
  arena: () => { osc('sine', 110, 55, 0, 0.3, 0.6); [0, 3, 6].forEach((d, i) => pluck(key - 12 + d, 0.05 + i * 0.1, 0.7)); },
  clear: () => [0, 4, 7, 12, 16, 19, 24].forEach((d, i) => pluck(key + 12 + d, i * 0.07, 0.6)),
  boss: () => { osc('sine', 80, 38, 0, 0.8, 0.8); [0, 1, 6, 7].forEach((d, i) => pluck(key - 12 + d, i * 0.14, 0.8)); },
  bounce: () => { osc('sine', 180, 520, 0, 0.18, 0.35); pluck(key + 12, 0, 0.3); },
  fling: () => { osc('triangle', 300, 1100, 0, 0.16, 0.14); noise(0, 0.22, 0.2, 800, 3400); },
  snag: (n) => pluck(key + 24 + SCALE[Math.min(12, n)], 0, 0.45),
  menu: () => pluck(key + 12, 0, 0.35),
};
const lastAt = {};
export function play(k, n = 0) {
  if (!ctx || set.mute || ctx.state !== 'running' || !S[k]) return;
  const t = performance.now(); if (t - (lastAt[k] ?? -99) < 28) return; lastAt[k] = t;
  S[k](n);
}

// ---- 流れる音：場所ごとの和音をピチカートで刻む ----
const SONG = {
  a1: { key: 60, bpm: 104, ch: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], pat: '0.12.1.2', bass: 'x...x...', mel: [16, 14, 12, null, 14, 16, 19, null, 21, 19, 16, 14, 12, null, null, null] },
  a2: { key: 57, bpm: 96, ch: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], pat: '01.21.0.', bass: 'x..x..x.', mel: [12, null, 15, 14, 12, null, 10, null, 7, null, 10, 12, 15, null, null, null] },
  a3: { key: 62, bpm: 88, ch: [[0, 4, 7], [4, 7, 11], [9, 12, 16], [5, 9, 12]], pat: '0121012.', bass: 'x.....x.', mel: [19, null, 16, null, 14, 16, null, 12, null, null, 11, 12, 14, null, null, null] },
  a4: { key: 58, bpm: 116, ch: [[0, 3, 7], [5, 8, 12], [7, 10, 14], [3, 7, 10]], pat: '0.2.1.21', bass: 'x.x.x.x.', mel: [12, 12, null, 15, 14, null, 12, null, 10, 10, null, 14, 12, null, null, null] },
  a5: { key: 56, bpm: 124, ch: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 11, 14]], pat: '01210121', bass: 'x..xx..x', mel: [12, null, 11, 12, 15, null, 14, null, 12, 8, null, 7, 8, null, 11, null] },
};
let song = null; let next = 0; let beat = 0; let hot = 0;
export function music(id, heat = 0) { hot = heat; if (song?.id !== id && SONG[id]) { song = { id, ...SONG[id] }; key = song.key; beat = 0; if (ctx) next = ctx.currentTime + 0.12; } }
export function musicTick() {
  if (!ctx || !song || ctx.state !== 'running' || set.mute || set.bgm <= 0) { if (ctx) next = ctx.currentTime + 0.1; return; }
  const bpm = song.bpm * (hot === 2 ? 1.16 : hot === 1 ? 1.06 : 1); const st = 60 / bpm / 2;
  if (next < ctx.currentTime - 0.5) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.18) {
    const at = next - ctx.currentTime; const i = beat % 8; const bar = Math.floor(beat / 8); const c = song.ch[bar % 4]; const part = Math.floor(bar / 4) % 4; const k = song.key;
    const p = song.pat[i]; if (p !== '.') pluck(k + c[p], at, 0.2 + (i % 4 === 0 ? 0.08 : 0), back, 0.8);
    if (song.bass[i] === 'x') pluck(k - 24 + c[0], at, 0.55, back);
    if (part !== 0 || hot) { const m = song.mel[(beat % 16)]; if (m != null && (part !== 2 || hot === 2)) pluck(k + 12 + m - (part === 3 ? 12 : 0), at, 0.24, back); }
    // ミシンの刻み
    if (hot || part >= 1) { noise(at, 0.022, i % 2 ? 0.05 : 0.09, 5200, 4200, 2, 'bandpass', back); if (hot && i % 4 === 2) noise(at, 0.07, 0.17, 1500, 500, 0.8, 'bandpass', back); if (hot === 2 && i % 4 === 0) osc('sine', 120, 45, at, 0.15, 0.5, back); }
    beat++; next += st;
  }
}
