// コントローラーと矢印キーだけで、題名・窓・終わりを全部通す確かめ。コントローラーは偽物（navigator.getGamepads を差し替える）。
// node tools/check-pad.mjs [写真の出力フォルダ]（合わなければ終わりの番号が 1）
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';

const server = await serve(5393); const conn = await launch({ headless: true, port: 9393, userDataDir: join(tmpdir(), `pd-${Date.now()}`) }); const out = process.argv[2];
const errors = []; const bad = []; const ok = (name, v, more = '') => { console.log(`${v ? '○' : '×'} ${name}${v ? '' : `  ${more}`}`); if (!v) bad.push(name); };
const B = { A: 0, B: 1, X: 2, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' }); const p = await attach(conn, targetId);
  await p.send('Runtime.enable'); await p.send('Page.enable'); await p.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  conn.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description); });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [window.__pad];' });
  const ev = (s) => p.evaluate(s, { gesture: true });
  const open = async (q) => { await p.send('Page.navigate', { url: `http://localhost:5393/${q}` }); await sleep(150); for (let i = 0; i < 80 && !(await ev('window.__ready === true').catch(() => false)); i++) await sleep(100); };
  const set = (b, v) => ev(`__pad.buttons[${B[b]}].pressed = ${v}`); const hit = async (b, ms = 70, after = 260) => { await set(b, true); await sleep(ms); await set(b, false); await sleep(after); };
  const stick = async (i, v, ms) => { await ev(`__pad.axes[${i}] = ${v}`); await sleep(ms); await ev(`__pad.axes[${i}] = 0`); await sleep(80); };
  const key = async (code, vk) => { await p.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key: code, windowsVirtualKeyCode: vk }); if (code === 'Enter') await p.send('Input.dispatchKeyEvent', { type: 'char', text: '\r', key: 'Enter' }); await sleep(50); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code, windowsVirtualKeyCode: vk }); await sleep(120); };
  const until = async (s, ms = 4000) => { for (let t = 0; t < ms; t += 80) { if (await ev(s)) return true; await sleep(80); } return false; };
  const dlg = () => ev('document.body.dataset.dialog ?? ""'); const mode = () => ev('document.body.dataset.screen'); const cur = () => ev('document.querySelector("[data-pad]")?.textContent ?? document.querySelector("[data-pad]")?.dataset.k ?? ""'); const curK = () => ev('document.querySelector("[data-pad]")?.dataset.k ?? ""');
  const shot = async (n) => { if (!out) return; const { data } = await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(join(out, `${n}.jpg`), Buffer.from(data, 'base64')); };
  const S = (k) => ev(`(JSON.parse(localStorage.getItem("thimble-tug-settings") || "{}"))[${JSON.stringify(k)}]`); const W = (s) => ev(`(() => { const w = __w(); return ${s}; })()`);

  await open('?test=start'); await sleep(300);
  await hit('DOWN'); ok('題名：下で選べる', (await cur()).length > 0, await cur()); for (let i = 0; i < 4 && (await cur()) !== '遊び方'; i++) await hit('DOWN'); ok('題名：遊び方へ動く', (await cur()) === '遊び方', await cur()); await shot('title');
  await hit('A'); ok('A で遊び方が開く', (await dlg()).includes('遊び方')); const t0 = await ev('document.querySelector(".dlg").scrollTop'); await stick(3, 1, 500); const t1 = await ev('document.querySelector(".dlg").scrollTop'); ok('右スティックで流れる', t1 > t0 + 100, `${t0}→${t1}`); await hit('DOWN'); ok('十字キーでも流れる', (await ev('document.querySelector(".dlg").scrollTop')) > t1); await hit('B'); ok('B で閉じて、題名のまま', !(await dlg()) && (await mode()) === 'title');
  for (let i = 0; i < 5 && (await cur()) !== '設定'; i++) await hit('DOWN'); await hit('A'); ok('設定が開く', (await dlg()) === '設定', await dlg());
  ok('始めは一番上のつまみ', (await curK()) === 'volume', await curK()); await hit('LEFT'); const v0 = await S('volume'); await hit('LEFT'); const v1 = await S('volume'); ok('左でつまみが下がる', v1 < v0, `${v0}→${v1}`); await hit('RIGHT'); ok('右で上がる', (await S('volume')) > v1); await shot('settings');
  await hit('DOWN'); ok('下で音楽へ', (await curK()) === 'bgm', await curK()); await hit('DOWN'); const m0 = await S('mute'); await hit('A'); ok('A で印が付く', !!(await S('mute')) !== !!m0, `${m0}→${await S('mute')}`); await hit('A');
  await hit('DOWN'); await hit('RIGHT'); ok('針の飛び方を右へ', (await cur()) === '押すとすぐ飛ぶ', await cur()); await hit('A'); ok('A で変わる', (await S('now')) === true); await hit('LEFT'); await hit('A'); ok('戻せる', (await S('now')) === false);
  await hit('DOWN'); ok('画面のゆれへ', (await curK()) === 'shake', await curK()); await hit('DOWN'); ok('書き出すへ', (await cur()) === '書き出す', await cur()); await hit('START'); ok('START でも閉じる', !(await dlg()) && (await mode()) === 'title');
  for (let i = 0; i < 5 && (await cur()) !== 'はじめる'; i++) await hit('UP'); await set('A', true); ok('A で始まる', await until('document.body.dataset.screen === "play"')); await sleep(400); ok('押したままの A で、勝手に跳ばない', (await W('w.p.ground')) && !(await W('w.last?.j')), await W('[w.p.ground, w.last?.j]')); await set('A', false); await sleep(120);
  const y0 = await W('w.p.y'); await set('A', true); await sleep(200); ok('押し直すと跳ぶ', (await W('w.p.y')) < y0 - 20); await set('A', false); await sleep(700); const x0 = await W('w.p.x'); await stick(0, 1, 500); ok('スティックで歩く', (await W('w.p.x')) > x0 + 80);
  await hit('START'); ok('START でひとやすみ', (await dlg()) === 'ひとやすみ'); ok('つづけるが選ばれている', (await cur()) === 'つづける', await cur()); await shot('pause'); const r0 = await W('w.real'); await sleep(200); ok('時間は止まる', (await W('w.real')) === r0);
  await hit('RIGHT'); ok('右で遊び方へ', (await cur()) === '遊び方', await cur()); await hit('RIGHT'); await hit('A'); ok('ひとやすみ → 設定', (await dlg()) === '設定', await dlg()); await hit('B'); ok('B で遊びへ戻る', !(await dlg()) && (await mode()) === 'play'); const p0 = await W('w.stat.pull'); await sleep(200); ok('閉じた B で、糸を引かない', (await W('w.stat.pull')) === p0 && (await W('w.real')) > r0);
  await hit('START'); await hit('START'); ok('START で開いて、START で閉じる', !(await dlg())); await hit('START'); for (let i = 0; i < 4 && (await cur()) !== '題名へ'; i++) await hit('RIGHT'); await hit('A'); ok('題名へ戻る', (await mode()) === 'title'); await sleep(250); ok('つづきからが選ばれている', (await cur()).startsWith('つづきから'), await cur());
  await hit('DOWN'); ok('はじめからへ', (await cur()) === 'はじめから', await cur()); await hit('A'); ok('はじめからは1回では消えない', (await mode()) === 'title'); ok('選んだまま', (await cur()).startsWith('もう一度'), await cur()); await hit('A'); ok('2回目で始まる', await until('document.body.dataset.screen === "play"'));
  await ev('(() => { const w = __w(); w.flags.bosses = ["mothq"]; })()'); await hit('START'); for (let i = 0; i < 4 && (await cur()) !== '題名へ'; i++) await hit('RIGHT'); await hit('A'); await sleep(250); for (let i = 0; i < 5 && !(await cur()).startsWith('虫干し'); i++) await hit('DOWN'); await hit('A'); ok('虫干しを選んで始まる', await until('!!__w().arcade && document.body.dataset.screen === "play"'));
  await ev('__w().arcade.left = 60'); const spam = (async () => { for (let i = 0; i < 24; i++) await hit('B', 40, 60); })(); ok('虫干しの結果が出る', await until('(document.body.dataset.dialog ?? "").includes("虫干し")', 6000)); await sleep(350); ok('B を連打していても、結果がすぐ消えない', (await dlg()).includes('虫干し')); await spam;
  if (!(await dlg())) { await sleep(200); } else { await sleep(500); await hit('A'); ok('A でもう一度', await until('!!__w().arcade && !document.body.dataset.dialog')); }
  // 矢印キーと Enter だけ
  await ev('localStorage.clear()'); await open('?test=start'); await ev('navigator.getGamepads = () => []'); await sleep(250); await key('ArrowDown', 40); for (let i = 0; i < 4 && (await cur()) !== '設定'; i++) await key('ArrowDown', 40); ok('矢印キーで題名の札を選べる', (await cur()) === '設定', await cur()); await key('Enter', 13); ok('Enter で開く', (await dlg()) === '設定', await dlg()); await sleep(250);
  await key('ArrowDown', 40); const k0 = await curK(); await key('ArrowDown', 40); ok('窓の中も矢印で動く', k0 !== (await curK()), k0); await key('Escape', 27); ok('Esc で閉じる', !(await dlg()));
  for (let i = 0; i < 4 && (await cur()) !== 'はじめる'; i++) await key('ArrowUp', 38); await key('Enter', 13); ok('Enter で始まる', await until('document.body.dataset.screen === "play"'));
  ok(`エラー 0（${errors.length}）`, !errors.length); if (errors.length) console.log(errors.slice(0, 5).join('\n'));
} finally { await conn.close(); server.close(); }
process.exitCode = bad.length ? 1 : 0;
