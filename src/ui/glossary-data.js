// 遊び方と用語集の中身（手順10）。図が先、文は3行まで。数は表から作る。
// 画面に依らない文字列だけなので、node のテストで中身を確かめられる（test/glossary.test.js）。
// 図は、ゲームの本物の絵か、画面の小さな見本を使う（丸を輪に並べた図を、前のゲームから使い回さない）。
import { ACTS } from '../core/game.js';
import { line, range } from './format.js';

const sample = () => '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="none" stroke="currentColor"/></svg>';

// 分類 → 項目。項目は { id, name, fig: () => HTML, text: [最大3行] }。先頭は遊びのひとまわり
export const GLOSSARY = [
  { cat: '遊び方', items: [{ id: 'cycle', name: 'ひとまわり', fig: sample, text: ['（遊びのひとまわりを、図と3行で）'] }] },
  { cat: '行動', items: Object.entries(ACTS).map(([id, a]) => ({ id, name: a.name, fig: sample, text: [line(a.name, `${range(a.gain[0], a.gain[1])} 点`)] })) },
];
