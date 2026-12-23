// 押して通す確かめ（手順13）。本物のブラウザ（画面なし）で、本物のキーとマウスで、始める・遊ぶ・閉じる道を全部通す。
// 最後に、遊んだ記録を心臓部で組み立て直して、画面と同じ終わりになるかを見る。node tools/check.mjs（合わなければ終わりの番号が 1）
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { replay } from './replay.mjs';

const server = await serve(5392);
const conn = await launch({ headless: true, port: 9392, userDataDir: join(tmpdir(), `pc-${Date.now()}`) });
const errors = []; const bad = []; const ok = (name, v, more = '') => { console.log(`${v ? '○' : '×'} ${name}${v ? '' : `  ${more}`}`); if (!v) bad.push(name); };
const VK = { Space: 32, Escape: 27, Enter: 13, ArrowRight: 39, ArrowLeft: 37, ArrowUp: 38 }; const KEY = { Space: ' ', KeyD: 'd', KeyA: 'a', KeyX: 'x', KeyC: 'c', KeyZ: 'z' };
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' }); const p = await attach(conn, targetId);
  await p.send('Runtime.enable'); await p.send('Page.enable'); await p.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  conn.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value).join(' ')); });
  const ev = (s) => p.evaluate(s, { gesture: true });
  const open = async (q) => { await p.send('Page.navigate', { url: `http://localhost:5392/${q}` }); await sleep(150); for (let i = 0; i < 80 && !(await ev('window.__ready === true').catch(() => false)); i++) await sleep(100); await ev('window.__keep = true'); };
  const key = (type, code) => p.send('Input.dispatchKeyEvent', { type, code, key: KEY[code] ?? code, windowsVirtualKeyCode: VK[code] ?? code.charCodeAt(3) });
  const tap = async (code, ms = 60) => { await key('keyDown', code); await sleep(ms); await key('keyUp', code); };
  const mouse = (type, x, y, button = 'none') => p.send('Input.dispatchMouseEvent', { type, x, y, button, buttons: button === 'left' ? 1 : button === 'right' ? 2 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
  const press = async (x, y, button = 'left', ms = 60) => { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, button); await sleep(ms); await mouse('mouseReleased', x, y, button); };
  const at = (sel, text) => ev(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((q) => !${JSON.stringify(text ?? '')} || q.textContent.includes(${JSON.stringify(text ?? '')})); if (!e) return null; const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const h = document.elementFromPoint(x, y); return h === e || e.contains(h) ? [x, y] : null; })()`);
  const click = async (sel, text) => { const q = await at(sel, text); if (!q) { ok(`押せる：${sel} ${text ?? ''}`, false, '見えない・何かの下にある'); return; } await press(...q); await sleep(120); };
  const until = async (s, ms = 4000) => { for (let t = 0; t < ms; t += 80) { if (await ev(s)) return true; await sleep(80); } return false; };
  const mode = () => ev('document.body.dataset.screen'); const dlg = () => ev('document.body.dataset.dialog ?? ""'); const W = (s) => ev(`(() => { const w = __w(); return ${s}; })()`);

  await open('?test=start');
  ok('題名が出て、「はじめる」が1つ', (await mode()) === 'title' && (await ev('[...document.querySelectorAll("#tags .tag")].map((e) => e.textContent).join()')) === 'はじめる,遊び方,設定', await ev('document.querySelector("#tags").textContent'));
  await click('.tag', '遊び方'); ok('題名から遊び方が開く', (await dlg()).includes('遊び方')); await mouse('mousePressed', 5, 5, 'left'); await mouse('mouseReleased', 5, 5, 'left'); await sleep(80); ok('窓の外で閉じて、題名のまま', !(await dlg()) && (await mode()) === 'title');
  await click('.tag', '設定'); await click('[data-now="1"]'); ok('設定が保存される', (await ev('JSON.parse(localStorage.getItem("thimble-tug-settings")).now')) === true); await click('[data-now="0"]'); await tap('Escape'); ok('Esc で閉じて、題名のまま', !(await dlg()) && (await mode()) === 'title');
  await click('.tag', 'はじめる'); ok('枠の中へ入って、遊べる', await until('document.body.dataset.screen === "play"'));
  const x0 = await W('w.p.x'); await key('keyDown', 'KeyD'); await sleep(700); const y0 = await W('w.p.y'); await key('keyDown', 'Space'); await sleep(200); const y1 = await W('w.p.y'); await key('keyUp', 'Space'); await sleep(500); await key('keyUp', 'KeyD'); const x1 = await W('w.p.x');
  ok('D で歩く', x1 > x0 + 250, `${x0}→${x1}`); ok('Space で跳ぶ', y1 < y0 - 40, `${y0}→${y1}`);
  await sleep(300); const d0 = await W('w.stat.dash'); await mouse('mouseMoved', 1000, 200); await mouse('mousePressed', 1000, 200, 'left'); await sleep(200); ok('押している間、時間がゆっくりになる', (await W('w.rate')) < 0.3, await W('w.rate')); await mouse('mouseReleased', 1000, 200, 'left'); await sleep(120); ok('離すと飛ぶ', (await W('w.stat.dash')) === d0 + 1); await sleep(700);
  await tap('Escape'); await tap('Escape'); await sleep(100); ok('Esc で開いて、もう一度 Esc で閉じる', !(await dlg())); await tap('Escape'); ok('Esc でひとやすみ', (await dlg()) === 'ひとやすみ'); const r0 = await W('w.real'); await sleep(300); ok('その間、時間は止まる', (await W('w.real')) === r0);
  await click('.dlg button', '設定'); ok('ひとやすみ → 設定', (await dlg()) === '設定'); await click('.dlg [data-act=close]'); await sleep(200); ok('× で閉じると、そのまま続く', !(await dlg()) && (await W('w.real')) > r0);
  await click('#menu'); await click('.dlg button', '遊び方'); ok('ひとやすみ → 遊び方', (await dlg()).includes('遊び方')); await tap('Escape'); await sleep(150); ok('閉じると続く', !(await dlg()) && (await W('w.real')) > r0);
  // 縫って引く：1匹を目の前に置いて、本物のマウスで
  await ev('(() => { const w = __w(); w.p.x = 700; w.p.y = -40; w.p.vx = 0; })()'); await sleep(700);
  await ev('(() => { const w = __w(); w.god = true; w.ents = w.ents.filter((e) => !e.foe).concat([[150, -10], [230, -10]].map(([dx, dy], i) => { const s = structuredClone(w.ents.find((e) => e.foe)); return Object.assign(s, { id: "c" + i, x: w.p.x + dx, y: w.p.y + dy, vx: 0, vy: 0, stun: 9999, range: 0, dead: false }); })); })()');
  const [sx, sy] = await ev('(() => { const w = __w(); return __view.toScreen(w.p.x + 230, w.p.y - 10); })()'); await press(sx, sy, 'left', 80); await sleep(350); const th = await W('w.thread.length'); ok('飛んだ道の敵に糸が通る', th >= 2, JSON.stringify([sx, sy, await W('[w.p.x, w.p.y, w.p.ground, w.stat, w.ents.filter((e) => e.foe).map((e) => [e.k, e.x, e.y, e.dead, e.stun])]')])); await press(600, 300, 'right'); await sleep(500); ok('右クリックで引く', (await W('w.stat.pull')) === 1 && (await W('w.thread.length')) === 0);
  // 記録と保存
  await click('#menu'); await click('.dlg button', '題名へ'); ok('題名へ戻ると、続きのボタンが出る', (await mode()) === 'title' && !!(await at('.tag', 'つづきから')));
  await click('.tag', 'はじめから'); ok('「はじめから」は1回では消えない', (await mode()) === 'title'); await click('.tag', 'もう一度押すと'); ok('2回目で始まる', await until('document.body.dataset.screen === "play"'));
  const runs = await ev('JSON.parse(localStorage.getItem("thimble-tug-runs") || "[]")'); ok('遊んだ記録が残る', runs.length >= 1 && runs[0].rec.length > 10, runs.length);
  await ev('(() => { const w = __w(); const c = __map.cps[1]; w.god = false; w.p.x = c.x - 10; w.p.y = c.y - 30; })()'); await until('__w().flags.cp === 1'); await sleep(200); await open('?test'); ok('読み込み直すと、続きから', !!(await at('.tag', 'つづきから'))); await tap('Enter'); await until('document.body.dataset.screen === "play"'); ok('Enter で続き。糸巻きの所から', (await W('w.flags.cp')) === 1);
  // やられる → 戻る
  await ev('__w().p.hp = 1; __w().p.inv = 0; __w().p.y = 99999'); await sleep(300); await ev('__w().p.hp <= 0 || (__w().p.dead = 30, __w().p.hp = 0)'); ok('やられても、糸巻きから続く', await until('__w().stat.death === 1 && __w().p.hp === __w().p.maxHp'));
  // 終わり → 虫干し → もう一度 → 題名
  await ev('(() => { const w = __w(); const a = __map.arenas.at(-1); w.flags.arenas = __map.arenas.slice(0, -1).map((q) => q.id); w.flags.bosses = ["a", "b", "c"]; w.god = true; w.p.x = a.x1 + 300; w.p.y = a.floor - 30; })()'); ok('最後の囲いが閉まる', await until('!!__w().arena', 3000)); await until('__w().ents.some((e) => e.boss)', 4000); await ev('__w().ents.find((e) => e.boss).dead = true'); ok('倒すと、終わりの窓が出る', await until('(document.body.dataset.dialog ?? "").includes("縫い直した")', 9000), await dlg()); await sleep(400);
  await click('.dlg [data-act=close]'); ok('閉じても遊べる', !(await dlg()) && (await mode()) === 'play'); await sleep(200); await click('#menu'); await click('.dlg button', '題名へ'); await click('.tag', '虫干し'); await until('document.body.dataset.screen === "play"'); await ev('__w().arcade.left = 150'); ok('虫干しは、時間で終わる', await until('(document.body.dataset.dialog ?? "").includes("虫干し")', 6000)); await click('.dlg button', 'もう一度'); ok('もう一度', await until('document.body.dataset.screen === "play" && __w().arcade.left > 20000')); await tap('Escape'); await click('.dlg button', '題名へ'); ok('虫干しの後も、本編の続きが残る', !!(await at('.tag', 'つづきから')) && (await ev('JSON.parse(localStorage.getItem("thimble-tug-test")).flags.end')) === true);
  // 記録を組み立て直す（手を加えていない、本物の押し方だけの回）
  await ev('localStorage.removeItem("thimble-tug-runs")'); await open('?test'); await ev('window.__tag = 1'); await click('.tag', 'はじめから'); await click('.tag', 'もう一度押すと'); await until('document.body.dataset.screen === "play"');
  await key('keyDown', 'KeyD'); for (let i = 0; i < 5; i++) { await tap('Space', 90); await press(1100, 250 + i * 60, 'left', 90); await sleep(260); await press(900, 300, 'right', 50); await sleep(120); } await key('keyUp', 'KeyD'); await click('#menu'); await click('.dlg button', '題名へ');
  const rr = (await ev('JSON.parse(localStorage.getItem("thimble-tug-runs") || "[]")')).at(-1); const q = replay(rr).w; ok('記録から、同じ終わりを組み立て直せる', rr.end.real === q.real && Math.abs(rr.end.x - q.p.x) < 0.01, `${JSON.stringify(rr.end)} / ${q.real},${q.p.x}`);
  // 指：歩く・飛ぶ・引く
  await p.send('Emulation.setDeviceMetricsOverride', { width: 812, height: 375, deviceScaleFactor: 2, mobile: true }); await p.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await open('?test=start');
  const finger = (type, id, x, y) => p.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id }] }); const poke = async (x, y) => { await finger('touchStart', 1, x, y); await sleep(50); await finger('touchEnd', 1); await sleep(150); };
  await poke(...(await at('.tag', '遊び方'))); ok('指で遊び方が開き、指の押し方が出る', (await ev('document.querySelector(".dlg")?.innerText ?? ""')).includes('糸玉')); await poke(...(await at('.dlg [data-act=close]'))); await poke(...(await at('.tag', 'はじめる'))); await until('document.body.dataset.screen === "play"'); await sleep(300);
  const tx = await W('w.p.x'); await finger('touchStart', 1, 120, 250); await finger('touchMove', 1, 180, 250); await sleep(700); await finger('touchEnd', 1); ok('左をなぞって歩く', (await W('w.p.x')) > tx + 100); await sleep(200);
  const td = await W('w.stat.dash'); await finger('touchStart', 1, 560, 200); await finger('touchMove', 1, 600, 180); await finger('touchMove', 1, 640, 160); await sleep(150); await finger('touchEnd', 1); await sleep(200); ok('右を引っぱって離すと飛ぶ', (await W('w.stat.dash')) === td + 1); await sleep(600);
  const ty = await W('w.p.y'); await finger('touchStart', 1, 560, 150); await sleep(60); await finger('touchEnd', 1); await sleep(90); ok('右を短く押すと跳ぶ', (await W('w.p.y')) < ty - 15, `${ty}→${await W('w.p.y')}`);
  ok(`エラー 0（${errors.length}）`, !errors.length); if (errors.length) console.log(errors.slice(0, 5).join('\n'));
} finally { await conn.close(); server.close(); }
process.exitCode = bad.length ? 1 : 0;
