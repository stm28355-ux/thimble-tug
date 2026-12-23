// 見せる物の総点検（手順22）。遊ぶ人に見せる物が、その時点で使える物だけか・余分がないかを調べる。
// 問題の一覧を返す。test/audit.test.js が「空であること」を見張る。中身を作るときに項目を足す。
import { ACTS } from './game.js';

export function auditShown() {
  const out = [];
  const names = new Set();
  for (const [id, a] of Object.entries(ACTS)) {
    if (!a.name) out.push(`${id}：名前がない`);
    if (names.has(a.name)) out.push(`${a.name}：同じ名前が2つある`);
    names.add(a.name);
    if (a.gain[0] > a.gain[1]) out.push(`${a.name}：幅が逆`);
  }
  return out;
}
