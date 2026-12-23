// 連続写真：決めた入力をゲームに流し、何刻みかごとの画面を切り抜いて1枚に並べる（動きは1枚の写真では分からないため）。
// node tools/film.mjs <出力フォルダ> [動き,動き] 
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// 動き：at＝始める所、in(i)＝i刻み目の入力、from/step/n＝撮る刻み、w/h＝切り抜く広さ（世界の px）
export const FILMS = {
  run: { at: [700, -20], in: '(i)=>({x:i<70?1:i<90?-1:0})', from: 4, step: 8, n: 14, w: 300, h: 170 },
  jump: { at: [700, -20], in: '(i)=>({x:1,j:i>20&&i<62?1:0})', from: 18, step: 7, n: 14, w: 300, h: 260 },
  dash: { at: [3480, -60], setup: 'w.ents.filter(e=>e.k==="moth").slice(0,1).forEach(e=>{e.x=w.p.x+190;e.y=w.p.y-60;e.hx=e.x;e.hy=e.y})', in: '(i)=>({a:243,d:i>10&&i<34?1:0})', from: 8, step: 4, n: 18, w: 420, h: 240 },
  pull: { at: [6300, -30], setup: 'w.god=true;for(let i=0;i<200;i++)G.tick(w,{...G.IDLE});const m=w.ents.filter(e=>e.wave&&!e.dead);const t=w.ents.filter(e=>e.k==="weight").sort((a,b)=>Math.abs(a.x-w.p.x)-Math.abs(b.x-w.p.x))[0];m[0].x=t.x-220;m[0].y=t.y+100;m[1].x=t.x+230;m[1].y=t.y+60;w.p.x=t.x-60;w.p.y=t.floor??t.y+120;w.thread=[m[0].id,m[1].id,t.id]', in: '(i)=>({p:i>8&&i<14?1:0})', from: 6, step: 5, n: 18, w: 640, h: 380 },
  hurt: { at: [3000, -80], setup: 'const e=w.ents.find(q=>q.k==="dust");e.x=w.p.x+90;e.y=w.p.y', in: '()=>({x:1})', from: 6, step: 6, n: 14, w: 300, h: 200 },
};
const [out, which] = process.argv.slice(2);
if (out) {
  mkdirSync(out, { recursive: true });
  const port = 5700 + Math.floor(Math.random() * 200); const server = await serve(port);
  const conn = await launch({ headless: true, port: port + 4000, userDataDir: join(tmpdir(), `film-${port}`) });
  try {
    const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' }); const p = await attach(conn, targetId); await p.send('Runtime.enable'); await p.send('Page.enable');
    conn.on((m) => { if (m.method === 'Runtime.exceptionThrown') console.log('エラー', (m.params.exceptionDetails.exception?.description || '').slice(0, 400)); });
    await p.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await p.send('Page.navigate', { url: `http://localhost:${port}/?test=walk` });
    for (let i = 0; i < 80; i++) { await sleep(100); if (await p.evaluate('window.__ready===true').catch(() => false)) break; }
    const extra = await import('node:fs').then((f) => (f.existsSync(join(process.cwd(), 'tools/films.json')) ? JSON.parse(f.readFileSync('tools/films.json', 'utf8')) : {}));
    const all = { ...FILMS, ...extra };
    for (const k of which ? which.split(',') : Object.keys(all)) {
      const f = all[k];
      const size = JSON.parse(await p.evaluate(`(()=>{ window.__manual=true; const G=__G; __at(${f.at[0]},${f.at[1]},${JSON.stringify(f.o ?? {})}); const w=__w(); const v=__view; for(let i=0;i<40;i++)G.tick(w,{...G.IDLE}); ${f.setup ?? ''}; for(let i=0;i<30;i++)v.update(w,1/60);
        const inp=${f.in}; const cols=${f.cols ?? 6}; const n=${f.n}; const cw=${f.w}; const ch=${f.h}; const s=v.base; const c=document.createElement('canvas'); const z=${f.z ?? 1}; c.width=cols*(cw*z+4); c.height=Math.ceil(n/cols)*(ch*z+4); const g=c.getContext('2d'); g.fillStyle='#222'; g.fillRect(0,0,c.width,c.height); let k=0;
        for(let i=0;k<n;i++){ const q={...G.IDLE,...inp(i,w)}; G.tick(w,q); if(i%2){v.events(w);v.update(w,1/60);} if(i>=${f.from}&&(i-${f.from})%${f.step}===0){ v.draw(w,q,{hud:false}); const [x,y]=${f.follow === false ? 'v.toScreen(w.arena?(w.arena.def.x1+w.arena.def.x2)/2:v.px,(w.arena?w.arena.def.floor-170:v.py))' : `v.toScreen(v.px+${f.dx ?? 0},v.py+${f.dy ?? 0})`}; const r=s*v.zoom; const col=k%cols; const row=Math.floor(k/cols); g.drawImage(v.cv,x-cw*r/2,y-ch*r*0.6,cw*r,ch*r,col*(cw*z+4),row*(ch*z+4),cw*z,ch*z); g.fillStyle='#fff'; g.font='bold 13px sans-serif'; g.fillText(i+' '+(i/120).toFixed(2)+'s',col*(cw*z+4)+6,row*(ch*z+4)+16); k++; } }
        window.__film=c; return JSON.stringify([c.width,c.height]); })()`));
      const data = await p.evaluate(`__film.toDataURL('image/jpeg',.85).split(',')[1]`);
      writeFileSync(join(out, `film-${k}.jpg`), Buffer.from(data, 'base64')); console.log(k, size.join('×'));
    }
  } finally { await conn.close(); server.close(); }
  process.exit(0);
}
