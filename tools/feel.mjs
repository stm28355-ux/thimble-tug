// 手触りの物差し。node tools/feel.mjs
import { measure, RANGE } from '../src/core/feel-measure.js';
const m = measure();
for (const k in RANGE) { const [a, b, s] = RANGE[k]; const v = m[k]; console.log(`${v >= a && v <= b ? '○' : '×'} ${String(v).padStart(5)}  目安 ${a}〜${b}  ${s}`); }
