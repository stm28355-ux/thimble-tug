// 遊び方と用語集（手順10）：項目を選ぶと、図と短い説明が出る。どこからでも開けて、閉じると元の画面。
// 押しても一覧を作り直さず、勝手にスクロールしない（印を付け替えるだけ）。
// 並べ方は入っていない（ここは仮）。画面の顔に合わせて作る：図鑑の札・本の見開き・盤の上の物を直に押す など。
import { GLOSSARY } from './glossary-data.js';
import { openDialog } from './dialog.js';

export const items = () => GLOSSARY.flatMap((g) => g.items);

export function openGlossary(first = 'cycle', onClose) {
  const body = (el) => {
    el.innerHTML = `<p>${items().map((it) => `<button data-act="gl:${it.id}" data-gl="${it.id}">${it.name}</button>`).join(' ')}</p><div data-gl-view></div>`;
    const view = el.querySelector('[data-gl-view]');
    const show = (id) => {
      const it = items().find((x) => x.id === id) ?? items()[0];
      view.innerHTML = `${it.fig()}<h3>${it.name}</h3>${it.text.map((t) => `<p>${t}</p>`).join('')}`;
      for (const b of el.querySelectorAll('[data-gl]')) b.toggleAttribute('aria-current', b.dataset.gl === it.id);
    };
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-gl]'); if (b) show(b.dataset.gl); });
    show(first);
  };
  return openDialog({ title: '遊び方と用語集', kind: 'glossary', body, onClose });
}
