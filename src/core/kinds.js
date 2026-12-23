// 敵と物の表。w＝重さ（引くと、一番重い物へほかの物が飛ぶ）。
export const K = {
  dust: { name: 'ほこり玉', foe: 1, w: 1, hp: 2, r: 17, walk: 1 },
  moth: { name: '虫食いガ', foe: 1, w: 1, hp: 2, r: 17, fly: 1 },
  pin: { name: 'まち針兵', foe: 1, w: 2, hp: 5, r: 18, walk: 1 },
  beetle: { name: 'ボタン虫', foe: 1, w: 6, hp: 30, r: 27, walk: 1 },
  hedge: { name: '針山ハリネズミ', foe: 1, w: 3, hp: 12, r: 23, walk: 1, mult: 2 },
  snip: { name: 'はさみ鳥', foe: 1, w: 2, hp: 5, r: 19, fly: 1 },
  tape: { name: '巻尺ヘビ', foe: 1, w: 4, hp: 14, r: 24, walk: 1 },
  ripper: { name: 'リッパートンボ', foe: 1, w: 3, hp: 7, r: 18, fly: 1 },
  // 物
  weight: { name: '文鎮', prop: 1, w: 12, r: 26, back: 4 },
  bell: { name: '鈴', prop: 1, w: 2, r: 20, back: 5 },
  popo: { name: 'ポプリ袋', prop: 1, w: 1, r: 20, mult: 2, back: 7 },
  button: { name: '飾りボタン', fixed: 1, w: 5, r: 22 },
  pulley: { name: '滑車', fixed: 1, w: 8, r: 23 },
  eyelet: { name: '穴かがり', fixed: 1, w: 5, r: 17 },
  shot: { name: '飛び物', shot: 1, w: 0, r: 9 },
  // ボス（動きは boss.js）
  mothq: { name: '女王ガ', foe: 1, boss: 1, w: 9, hp: 520, r: 46, fly: 1, dup: 2 },
  zipper: { name: 'ジッパーヘビ', foe: 1, boss: 1, w: 9, hp: 1000, r: 34, fly: 1, dup: 1 },
  zipseg: { name: 'ジッパーの胴', foe: 1, part: 1, w: 3, r: 25, fly: 1 },
  iron: { name: 'アイロンガメ', foe: 1, boss: 1, w: 30, hp: 2400, r: 62, fly: 1, dup: 1 },
  shears: { name: '裁ちばさみ', foe: 1, boss: 1, w: 24, hp: 3400, r: 48, fly: 1, dup: 1 },
};
// 場所が進むほど布が丈夫になる（体力の倍率）
export const LV = [1, 2.2, 4.5, 8, 13];

export const WAPPEN = {
  thread: { name: '長い糸', text: '糸を通せる数が1つ増える' },
  cotton: { name: 'つめ綿', text: '綿が1つ増える' },
  bell: { name: '鈴のワッペン', text: '引いてぶつけた時、まわりの敵にも半分当たる' },
  glide: { name: '日傘のワッペン', text: '空中で跳ぶを押している間、ふんわり落ちる' },
  double: { name: '返し縫い', text: '同じ相手を、もう1回多く縫える' },
  magnet: { name: '磁石のワッペン', text: '引いた時、近くの敵を大きく巻き込む' },
  echo: { name: 'しつけ糸', text: '引いた後も、残った相手には糸が通ったまま' },
  far: { name: '遠引き', text: '遠くから飛んでくるほど、威力が増える' },
};
