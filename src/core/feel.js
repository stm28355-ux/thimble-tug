// 手触りの数。ここだけで決める（単位は px・秒。1秒 = 120刻み）。
// 数の理由は docs/feel.md。変えたら `npm run feel` で測り直す。
export const HZ = 120;
export const DT = 1 / HZ;
const ms = (x) => Math.round((x * HZ) / 1000);

export const F = {
  r: 17, // 体の丸（地面・壁に当たる大きさ）
  hurtR: 11, // 敵に触れたことになる大きさ（体より小さい＝当たっていないのに痛い、をなくす）
  // 走る
  run: 350, acc: 3800, dec: 4800, turn: 7000,
  airAcc: 2700, airDec: 1000, airDrag: 420, // airDrag：走りより速い時に、勢いを少しずつ落とす量
  // 跳ぶ
  jumpV: 700, g: 1950, gFall: 2900, gCut: 5200, maxFall: 960, apexV: 95, apexG: 0.55,
  coyote: ms(110), // 足場から出た後も跳べる間
  jbuf: ms(130), // 早めに押した跳ぶを覚えておく間
  dbuf: ms(140), pbuf: ms(160),
  ledge: 26, // 縁の少し下に当たったら、上へ乗せてやる高さ
  // 針で飛ぶ
  dashV: 1650, dash: 235, reach: 310, past: 74, keep: 0.4,
  dashInv: ms(130), hoverT: ms(170), hoverG: 0.3, stitchHover: ms(260),
  aimRate: 0.13, aimMax: ms(1700), // 狙っている間の時間の速さ・一番長く狙える間（本当の時間）
  aimMouse: 17, aimKeys: 30, // 近い物へ吸い付く角度（度）
  // 縫う・引く
  maxStitch: 4, snap: 760, warn: 560,
  pullT: ms(210), sweep: 30, selfW: 3,
  reelMin: 640, reelMax: 1240, reelK: 1.35,
  // やられ
  inv: ms(1300), hurtT: ms(170), knockX: 330, knockY: 400,
};
