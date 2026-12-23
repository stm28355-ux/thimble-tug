// 音を数で測る（AI は耳で聞けないので）。効果音ごと・場所の音楽ごとの、一番大きい所（ピーク）と鳴っている大きさ（RMS）。node tools/sound.mjs
import { launch, attach, sleep } from './cdp.mjs'; import { serve } from './serve.mjs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const srv = await serve(5394); const conn = await launch({ headless: true, port: 9396, userDataDir: join(tmpdir(), `snd-${Date.now()}`), args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' }); const p = await attach(conn, targetId); await p.send('Page.enable');
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `const C=AudioNode.prototype.connect; AudioNode.prototype.connect=function(d,...a){ if(d instanceof AudioDestinationNode){ const an=this.context.createAnalyser(); an.fftSize=2048; C.call(this,an); window.__an=an; } return C.call(this,d,...a); };` });
  await p.send('Page.navigate', { url: 'http://localhost:5394/?test=start' }); for (let i = 0; i < 60 && !(await p.evaluate('window.__ready===true').catch(() => false)); i++) await sleep(100);
  const r = await p.evaluate(`(async()=>{ window.__manual=true; const A=await import('/src/ui/audio.js'); A.wake(); await new Promise(r=>setTimeout(r,300)); const out={}; const b=new Float32Array(2048);
    const listen=async(ms,f)=>{ let pk=0,s=0,n=0; const t=performance.now(); while(performance.now()-t<ms){ f?.(); __an.getFloatTimeDomainData(b); let q=0; for(const v of b){ pk=Math.max(pk,Math.abs(v)); q+=v*v; } s+=q/2048; n++; await new Promise(r=>setTimeout(r,16)); } return [+pk.toFixed(3), +Math.sqrt(s/n).toFixed(3)]; };
    A.setAudio({volume:.5,bgm:0}); for(const k of ${JSON.stringify(process.argv[2]?.split(',') ?? ['jump', 'land', 'aim', 'dash', 'stitch', 'pull', 'snag', 'impact', 'pop', 'hurt', 'die', 'cut', 'snap', 'press', 'ring', 'close', 'cp', 'heal', 'wap', 'arena', 'boss', 'clear', 'bounce', 'fling', 'menu', 'tell', 'thud', 'lunge', 'full', 'empty'])}){ A.play(k, k==='land'?600:6); out['音 '+k]=await listen(260); await new Promise(r=>setTimeout(r,120)); }
    A.setAudio({volume:0,bgm:.4}); for(const id of ['a1','a2','a3','a4','a5','boss']){ A.music(id,0); await new Promise(r=>setTimeout(r,200)); out['曲 '+id]=await listen(2600,()=>A.musicTick()); }
    return out; })()`);
  for (const [k, [pk, rms]] of Object.entries(r)) console.log(`${pk > 0.98 ? '×割れる' : pk < 0.01 ? '×聞こえない' : '○'} ${k.padEnd(10)} ピーク${pk} 大きさ${rms}`);
} finally { await conn.close(); srv.close(); }
