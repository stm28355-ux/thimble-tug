// 布見本帳（遊び方と、敵・物・ワッペンの説明）。どこからでも開ける
import { openDialog } from './dialog.js';
import { drawEnt } from './cast.js';
import { wappen } from './view.js';
import { signArt } from './signs.js';
import { K, WAPPEN } from '../core/kinds.js';

export const NOTES = {
  dust: '転がって寄ってくる。', moth: 'ふわふわ飛んで近づく。空中で縫える。', pin: '頭の針は、上から触ると痛い。ふるえたら前へ突く。', beetle: 'かたくて重い。残しておくと、ほかの敵をぶつける重りになる。',
  hedge: '触ると痛い。糸に入れると、引いた威力が2倍。', snip: '糸を見つけると切りに来る。縫ってしまえば切れない。', tape: 'ふるえたら、横へ長く伸びる。', ripper: '上から狙って突っ込む。よけると、地面に刺さって動けない。',
  weight: '引くと、縫った敵がここへ飛んでくる。', bell: 'いっしょに引くと、まわりの敵にも半分の威力が届く。', popo: 'いっしょに引くと、威力が2倍。しばらくすると戻る。', button: '動かない。これだけを縫って引くと、自分が飛んでいく。', pulley: '線の上を行き来する。引いた時にいる所へ、縫った敵が集まる。', eyelet: 'ぜんぶ縫って引くと、破れ目が閉じる。',
  mothq: '仲間を呼び、急降下する。つるした文鎮といっしょに縫うと効く。', zipper: '壁の穴から出て横切る。長い胴は、どこでも縫える。', iron: 'とても重い。ほかの物が、みんなこれへ飛んでいく。真上から落ちてくる。', shears: '糸も床も切る。床が裂けたら、穴を縫って閉じる。',
};
const show = (k) => { const r = K[k].r; const c = document.createElement('canvas'); c.width = c.height = 156; const g = c.getContext('2d'); const s = Math.min(1.5, 62 / (r * 1.6)) * 1.15; g.translate(78, 84); g.scale(s, s); try { drawEnt(g, { flags: { tears: [] }, thread: [] }, { k, x: 0, y: 0, hx: 0, hy: -40, r, dir: 1, t: 20, st: 0, stT: 0, hp: 1, mhp: 1, n: 0, stun: 0, foe: K[k].foe, prop: K[k].prop, fixed: K[k].fixed, boss: K[k].boss, gone: 0, flash: 0, book: true }, 0, 0, 0.3); } catch { /* 絵がまだない */ } return c; };

export function openBook(dev, onClose) {
  openDialog({ title: '遊び方と布見本', kind: 'book', onClose, body: (el) => {
    el.innerHTML = `<div class="book" data-how></div>${dev === 'touch' ? '<div class="keys one"><b>歩く</b><span>左側をなぞる</span><b>跳ぶ</b><span>右側を短く押す。長く押すと高い</span><b>針で飛ぶ</b><span>右側を引っぱって、離す</span><b>引く</b><span>右下の糸玉を押す</span></div><!--' : ''}<div class="keys"><b></b><b>マウス</b><b>キーボードだけ</b><b>コントローラー</b>
      <b>歩く</b><span>A・D</span><span>← →</span><span>スティック</span><b>跳ぶ</b><span>Space</span><span>Z・Space</span><span>A</span><b>針で飛ぶ</b><span>左クリック。押す間は狙う</span><span>X。矢印で向き</span><span>X・R2</span><b>引く</b><span>右クリック・E</span><span>C</span><span>B・L2</span><b>ひとやすみ</b><span>Esc</span><span>Esc</span><span>START</span></div>${dev === 'touch' ? '-->' : ''}
      <h3>引いた威力 ＝ 針の数 × 重さの合計</h3><p style="font-size:15px;margin:0 0 6px">引くと、軽い物がいちばん重い物へ飛ぶ。飛んでいく途中で触れた敵も巻き込む。3匹まとめて倒すと、綿が1つ戻る。</p>
      <h3>敵</h3><div class="book" data-b="foe"></div><h3>物</h3><div class="book" data-b="prop"></div><h3>大きな敵</h3><div class="book" data-b="boss"></div><h3>ワッペン</h3><div class="book" data-b="wap"></div>`;
    for (const id of ['dash', 'stitch', 'pull', 'lace']) { const a = signArt(id, dev); const c = document.createElement('canvas'); c.width = a.width; c.height = a.height; c.getContext('2d').drawImage(a, 0, 0); c.style.cssText = 'width:215px;height:203px;justify-self:center'; el.querySelector('[data-how]').append(c); }
    for (const [k, v] of Object.entries(K)) { if (v.shot || v.part || !NOTES[k]) continue; const d = document.createElement('div'); d.className = 'sw'; d.append(show(k)); const t = document.createElement('div'); t.innerHTML = `<b>${v.name}</b><i>${v.fixed ? '動かない' : `重さ ${v.w}`}</i><p>${NOTES[k]}</p>`; d.append(t); el.querySelector(`[data-b=${v.boss ? 'boss' : v.foe ? 'foe' : 'prop'}]`).append(d); }
    for (const [k, v] of Object.entries(WAPPEN)) { const d = document.createElement('div'); d.className = 'sw'; const c = document.createElement('canvas'); c.width = c.height = 156; const g = c.getContext('2d'); g.scale(2, 2); wappen(g, k, 39, 39, 26); d.append(c); const t = document.createElement('div'); t.innerHTML = `<b>${v.name}</b><p>${v.text}</p>`; d.append(t); el.querySelector('[data-b=wap]').append(d); }
  } });
}
