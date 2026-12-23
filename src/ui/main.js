// 画面の入口。心臓部（core）の関数を呼び、描く。押した時の処理と描く処理を分ける。
// render は仮の画面（見た目なし）。docs/plan.md の「画面の顔」を決めてから、一から書く。前のゲームの main.js・style.css を写さない。
import * as G from '../core/game.js';
import { VERSION } from '../version.js';
import { TEST, SCENE, SCENES, scene, now, loop } from './test.js';
import { load, save, wipe, loadSettings, saveSettings, loadRecords, saveRecords, addCount, setMax, exportText, importText } from './store.js';
import { wake, play, setAudio } from './audio.js';
import { openDialog, closeDialog } from './dialog.js';
import { openGlossary } from './glossary.js';
import { num, gain } from './format.js';
import { startPlaylog, exportPlaylog } from './playlog.js';

let s = load() ?? G.newGame(Date.now() % 100000);
let rec = loadRecords();
const settings = loadSettings();
setAudio(settings);
let lapStart = now();

// ---- 確かめの場面（?test=名前）。tools/shots.mjs が全部を4つの大きさで撮る ----
// start（始まり）と play（遊んでいる所）は必ず残す（道具/顔を並べる.mjs が、直前のゲームと並べるのに使う）
scene('start', '始まり', () => { s = G.newGame(1); });
scene('play', '遊んでいる所', () => { s = { ...G.newGame(1), pts: 18, turns: 12 }; });
scene('long', '一番長くなる記録（はみ出しの確かめ）', () => {
  s = { ...G.newGame(1), pts: 99999, turns: 9999, last: { a: 'shake', gain: 9999 } };
  rec = { counts: { push: 9999, shake: 9999 }, max: { gain: 9999 }, playSec: 5000, laps: [4999, 4999, 4999] };
});
scene('help', '遊び方と用語集', () => () => openGlossary('shake'));
scene('settings', '設定', () => () => openSettings());

// ---- 描く（仮） ----
const $app = document.getElementById('app');
function render() {
  document.body.dataset.screen = 'play'; // 操作の記録が画面の名前に使う。画面ごとに変える
  $app.innerHTML = `<p>仮の画面（見た目はまだない）</p>
    <p>今やること：${G.nextTask(s).text}</p>
    <p>${num(s.pts)} 点 ${s.last ? `${G.ACTS[s.last.a].name} ${gain(s.last.gain)}` : ''}</p>
    <p>${Object.entries(G.ACTS).map(([id, a]) => `<button data-act="act:${id}" ${G.canAct(s, id) ? '' : 'disabled'}>${a.name}</button>`).join(' ')}</p>
    <p><button data-act="help">遊び方</button> <button data-act="settings">設定</button></p>`;
}

// ---- 押した時 ----
function persist() { save(s); saveRecords(rec); }

function doAct(id) {
  const before = s;
  s = G.act(s, id);
  if (s === before) return;
  addCount(rec, id);
  setMax(rec, 'gain', s.last.gain);
  play('ok');
  if (G.segmentOf(s) !== G.segmentOf(before)) {
    rec.laps.push(Math.round((now() - lapStart) / 1000));
    lapStart = now();
  }
  persist();
  render();
}

function openSettings() {
  openDialog({
    title: '設定',
    kind: 'settings',
    body: (el) => {
      el.innerHTML = `
        <label><span>効果音の大きさ</span><input type="range" min="0" max="1" step="0.05" value="${settings.volume}" data-act="volume"></label>
        <label><span>流れる音の大きさ</span><input type="range" min="0" max="1" step="0.05" value="${settings.bgm}" data-act="bgm"></label>
        <label><span>音を切る</span><input type="checkbox" ${settings.mute ? 'checked' : ''} data-act="mute"></label>
        <div><span>保存</span><button data-act="export">書き出す</button><button data-act="import">読み込む</button></div>
        <textarea data-io rows="3" placeholder="書き出した文字列"></textarea>
        <div><span>操作の記録</span><button data-act="playlog">書き出す</button></div>
        <div><span>初めから</span><button data-act="reset">消して始める</button></div>
        <p>版 ${VERSION}</p>`;
      const io = el.querySelector('[data-io]');
      el.querySelector('[data-act=volume]').addEventListener('input', (e) => { settings.volume = Number(e.target.value); setAudio(settings); saveSettings(settings); });
      el.querySelector('[data-act=bgm]').addEventListener('input', (e) => { settings.bgm = Number(e.target.value); setAudio(settings); saveSettings(settings); });
      el.querySelector('[data-act=mute]').addEventListener('change', (e) => { settings.mute = e.target.checked; setAudio(settings); saveSettings(settings); });
      el.querySelector('[data-act=export]').addEventListener('click', () => { io.value = exportText(s); io.select(); });
      el.querySelector('[data-act=import]').addEventListener('click', () => {
        try { s = importText(io.value); persist(); render(); closeDialog('import'); } catch (err) { io.value = ''; io.placeholder = err.message; }
      });
      el.querySelector('[data-act=playlog]').addEventListener('click', exportPlaylog);
      const reset = el.querySelector('[data-act=reset]');
      let armed = -1e9; // 初めを 0 にすると、読み込んでから3秒以内は1回で効いてしまう（Tiltbox Knight 1.0.1）
      reset.addEventListener('click', () => {
        if (performance.now() - armed > 3000) { armed = performance.now(); reset.textContent = 'もう一度押すと消える'; return; }
        wipe(); s = G.newGame(Date.now() % 100000); persist(); render(); closeDialog('reset');
      });
    },
  });
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  wake();
  const a = el.dataset.act;
  if (a.startsWith('act:')) doAct(a.slice(4));
  else if (a === 'help') openGlossary();
  else if (a === 'settings') openSettings();
});

// ---- 始める ----
let after = null;
if (TEST && SCENES[SCENE]) after = SCENES[SCENE].setup() ?? null;
render();
after?.();
if (!TEST) startPlaylog();
window.__scenes = Object.entries(SCENES).map(([name, v]) => ({ name, note: v.note }));
window.__ready = true;

let saveIn = 5000;
loop((dt) => {
  if (document.hidden) return;
  rec.playSec += dt / 1000;
  saveIn -= dt;
  if (saveIn <= 0) { saveIn = 5000; if (!TEST) saveRecords(rec); }
});
