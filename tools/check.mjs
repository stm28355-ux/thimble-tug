// 押して通す確かめ（手順13）。本物のブラウザ（画面なし）で、始める道・閉じる道を押して通し、エラーがないかを見る。
// 見本：行動を押す → 用語集を開いて選び、窓の外で閉じる → 設定を開いて Esc で閉じる → 読み込み直して続きから → 消すボタンは2回押し。
// 中身に合わせて書き換える（×・Esc・窓の外・「もう一度」・最初の案内の文の通りに押す、を全部）。
// node tools/check.mjs（合わない所があれば終わりの番号が 1）
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const server = await serve(5392);
const conn = await launch({ headless: true, port: 9392, userDataDir: join(tmpdir(), `pc-${Date.now()}`) });
const errors = [];
const bad = [];
const ok = (name, v) => { console.log(`${v ? '○' : '×'} ${name}`); if (!v) bad.push(name); };
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' });
  const p = await attach(conn, targetId);
  await p.send('Runtime.enable');
  conn.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value).join(' '));
  });
  const open = async (q) => {
    await p.send('Page.navigate', { url: `http://localhost:5392/${q}` });
    await sleep(100);
    for (let i = 0; i < 50 && !(await p.evaluate('window.__ready === true').catch(() => false)); i++) await sleep(100);
  };
  const click = (sel) => p.evaluate(`document.querySelector('${sel}').click()`, { gesture: true });
  const has = (sel) => p.evaluate(`!!document.querySelector('${sel}')`);
  const saved = () => p.evaluate('JSON.parse(localStorage.getItem("thimble-tug-test") || "null")?.turns ?? 0');

  await open('?test=start');
  for (let i = 0; i < 3; i++) await click('[data-act="act:push"]');
  ok('押した分が保存される', (await saved()) === 3);
  await click('[data-act=help]');
  await click('[data-gl=shake]');
  ok('用語集で選べる', (await p.evaluate('document.querySelector("[data-gl-view] h3").textContent')) === '振る');
  await p.evaluate('document.querySelector(".dlg-back").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))');
  ok('窓の外で閉じる', !(await has('.dlg')));
  await click('[data-act=settings]');
  await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(100);
  ok('Esc で閉じる', !(await has('.dlg')));
  await open('?test');
  await click('[data-act="act:push"]');
  ok('読み込み直すと続きから', (await saved()) === 4);
  await click('[data-act=settings]');
  await click('[data-act=reset]');
  ok('消すボタンは1回では効かない', (await saved()) === 4);
  await click('[data-act=reset]');
  ok('2回目で消える', (await saved()) === 0 && !(await has('.dlg')));
  ok(`エラー 0（${errors.length}）`, !errors.length);
  if (errors.length) console.log(errors.join('\n'));
} finally { await conn.close(); server.close(); }
process.exitCode = bad.length ? 1 : 0;
