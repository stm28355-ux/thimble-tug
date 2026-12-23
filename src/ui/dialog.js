// 窓（ダイアログ）の動き。開く・閉じるは、この2つの関数だけを通す（手順13）。
// ×・Esc・窓の外・ボタン、どれで閉じても onClose が1回だけ走る（続きが飛ばない）。
// 形は入っていない。setDialogFace でゲームの形（紙・札・巻物・吹き出し・画面の端から出る板 など）を渡す。
// 何でも窓にしない：選ぶ・区切り・結果は、盤の上やその場で見せられないかを先に考える（窓だけだと、どのゲームも同じに見える）。
let current = null;

// 形：HTML を返す関数。中身を入れる所に data-dlg="body"、ボタンを並べる所に data-dlg="foot"、閉じるボタンに data-act="close"
let face = ({ title }) => `<h2>${title}</h2><button data-act="close">閉じる</button><div data-dlg="body"></div><div data-dlg="foot"></div>`;
export const setDialogFace = (fn) => { face = fn; };

export function openDialog({ title, kind = '', body, buttons = [], onClose } = {}) {
  closeDialog('replace');
  const wrap = document.createElement('div');
  wrap.className = 'dlg-back';
  wrap.innerHTML = `<section class="dlg" data-kind="${kind}" role="dialog" aria-label="${title}">${face({ title, kind, buttons })}</section>`;
  const bodyEl = wrap.querySelector('[data-dlg=body]');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body) body(bodyEl);
  const foot = wrap.querySelector('[data-dlg=foot]');
  for (const b of buttons) {
    const el = document.createElement('button');
    if (b.main) el.dataset.main = '';
    el.textContent = b.label;
    el.dataset.act = b.act || 'dlg-btn';
    el.addEventListener('click', () => { b.onClick?.(); if (b.close !== false) closeDialog(b.act || 'button'); });
    foot.append(el);
  }
  wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) closeDialog('outside'); });
  wrap.querySelector('[data-act=close]')?.addEventListener('click', () => closeDialog('x'));
  document.getElementById('dialog-root').append(wrap);
  document.body.dataset.dialog = title; // 操作の記録（playlog.js）が、どの窓の中の操作かを知るため
  current = { wrap, onClose, bodyEl };
  return bodyEl;
}

export function closeDialog(reason = 'close') {
  if (!current) return;
  const { wrap, onClose } = current;
  current = null;
  wrap.remove();
  delete document.body.dataset.dialog;
  onClose?.(reason);
}

export const dialogOpen = () => !!current;

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) { e.stopPropagation(); closeDialog('esc'); } }); // 止めないと、同じ Esc で「ひとやすみ」がまた開く
