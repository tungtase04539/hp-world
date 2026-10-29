// Exact baseline runtime comes from git archive a4824d3a, outside all worktrees.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {leanServer} from './lean_hud_server.mjs';

const out=path.resolve(process.env.LEAN_OUT||'C:/Users/Admin/hp-world-work/lean-hud-out');
const base=path.join(out,'baseline-a4824d3a');
const port=Number(process.env.LEAN_COMPARE_PORT||17850);
const servers=[await leanServer(base,port),await leanServer(process.cwd(),port+1)];
const perfOnly=process.argv.includes('--perf-only');
const report=perfOnly&&fs.existsSync(path.join(out,'compare.json'))?JSON.parse(fs.readFileSync(path.join(out,'compare.json'),'utf8')):{baseline:'a4824d3ae53180a0688bb73e2857a1d890eeda48',pc:[],counts:[],perf:[]};
if(perfOnly){report.perf=[];delete report.status;delete report.failure;}
const save=()=>fs.writeFileSync(path.join(out,'compare.json'),JSON.stringify(report,null,2));
let g;
const cpu=()=>os.cpus().reduce((s,c)=>({idle:s.idle+c.times.idle,total:s.total+Object.values(c.times).reduce((a,b)=>a+b,0)}),{idle:0,total:0});
const open=async(variant,mobile,viewport,perf=false,keepCoach=false)=>{
  const game=await openGame({port:variant==='before'?port:port+1,mobile,viewport,deviceScaleFactor:3,quality:perf?null:'lite',seed:314159,extra:'&time=12&timefreeze=1&weather=clear',blockServiceWorkers:true,
    chromeArgs:perf?['--disable-gpu-vsync','--disable-frame-rate-limit']:[],beforeNavigate:async p=>{
      if(mobile){const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setDeviceMetricsOverride',{...viewport,deviceScaleFactor:3,mobile:true});}
    }});
  assert.ok(game.hpReadyMs,game.errors.join('\n'));
  await game.pg.evaluate(()=>document.fonts.ready);
  await game.pg.evaluate(keepCoach=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();if(!keepCoach)document.querySelector('[data-coach="resident.later"]')?.click();},keepCoach);
  await game.pg.waitForTimeout(1800);return game;
};
async function layout(p){return p.evaluate(()=>{
  const selectors=['#hud-left','#hud-top','#hud-map','#hud-right','#hud-bottom','#hud-objective','.hud-identity','.u3-pc-location','#clock','.u3-pc-weather','.u3-pc-money','.u3-pc-quickbar','#phoneLauncher','#minimap'];
  const result={};for(const selector of selectors){const n=document.querySelector(selector);if(!n)continue;const r=n.getBoundingClientRect(),s=getComputedStyle(n);result[selector]={x:r.x,y:r.y,w:r.width,h:r.height,display:s.display,position:s.position,padding:s.padding,gap:s.gap,font:s.font,bg:s.backgroundColor,color:s.color,border:s.border,borderRadius:s.borderRadius,opacity:s.opacity,transform:s.transform};}return result;
});}
async function themeSettled(p,theme){
  await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');document.dispatchEvent(new Event('hp:hud-wake'));},theme);
  await p.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
  await p.evaluate(async()=>{
    // The game clock updates on a frame; a wall-clock delay can finish while
    // its 600ms surface transition is still running on a busy QA machine.
    getComputedStyle(document.querySelector('.u3-pc-location')).backgroundColor;
    await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
}
async function count(p){return p.evaluate(()=>{
  const nodes=[...new Set(document.querySelectorAll('#hud button,#hud canvas,#touchControls button,#phoneLauncher'))].filter(n=>n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!n.closest('[hidden],.hidden,[inert]')).filter(n=>n.id!=='minimap'||!document.querySelector('#hud-map > button')?.checkVisibility());
  return {count:nodes.length,ids:nodes.map(n=>n.id||n.className)};
});}
try{
 if(!process.argv.includes('--perf-only')){
  for(const viewport of [{width:1280,height:720},{width:1920,height:1080}]){
   const pair={viewport};report.pc.push(pair);
   for(const variant of ['before','after']){
    g=await open(variant,false,viewport);pair[variant]={};
    for(const theme of ['day','night']){
      await themeSettled(g.pg,theme);
      pair[variant][theme]=await layout(g.pg);await g.pg.screenshot({path:path.join(out,`pc-${viewport.width}-${variant}-${theme}.png`)});
    }
    pair[variant].errors=g.errors;assert.deepEqual(g.errors,[]);await g.close();g=null;save();
   }
   assert.deepEqual(pair.after,pair.before,'PC computed layout must remain identical at '+viewport.width);
  }
  for(const variant of ['before','after']){
    g=await open(variant,true,{width:390,height:844},false,true);const row={variant,states:[]};report.counts.push(row);
    row.states.push({label:'tutorial',mounted:false,idle:false,...await count(g.pg)});
    for(const theme of ['day','night']){
      await themeSettled(g.pg,theme);
      await g.pg.screenshot({path:path.join(out,`touch-${variant}-tutorial-${theme}.png`)});
      if(variant==='after'){
        const hints=await g.pg.locator('#coach-overlay .coach-tip:visible,#resident-coach:visible').evaluateAll(ns=>ns.map(n=>({x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y,right:n.getBoundingClientRect().right,height:n.getBoundingClientRect().height})));
        assert.ok(hints.length,'fresh tutorial has a visible one-line hint');assert.ok(hints.every(h=>h.x>=12&&h.right<=378&&h.y>=60&&h.height<=44),JSON.stringify(hints));row.hints=hints;
      }
    }
    await g.pg.evaluate(()=>document.querySelector('[data-coach="resident.later"]')?.click());
    for(const mounted of [false,true]){
      if(mounted){await g.pg.evaluate(()=>document.getElementById('btnMoto').click());await g.pg.waitForTimeout(300);if(!await g.pg.evaluate(()=>!!__hp.pState.mounted))await g.pg.locator('#btnRideT').tap();await g.pg.waitForFunction(()=>!!__hp.pState.mounted);}
      for(const idle of [false,true]){
        await g.pg.evaluate(()=>document.dispatchEvent(new Event('hp:hud-wake')));await g.pg.waitForTimeout(idle?6500:200);
        row.states.push({label:mounted?'riding':'walking',mounted,idle,...await count(g.pg)});save();
      }
    }
    await g.pg.locator(variant==='before'?'#ctxBtn':'#btnRideT').tap();await g.pg.waitForFunction(()=>!__hp.pState.mounted);await g.pg.waitForTimeout(350);
    for(const idle of [false,true]){
      await g.pg.evaluate(()=>document.dispatchEvent(new Event('hp:hud-wake')));await g.pg.waitForTimeout(idle?6500:200);
      row.states.push({label:'near-vehicle',mounted:false,idle,...await count(g.pg)});save();
    }
    await g.pg.evaluate(async()=>{const m=await import('/js/map2/index.js'),{LM}=await import('/js/mapdata.js');m.setDestination({x:LM.market[0],z:LM.market[1],label:'Chợ Sắt'});});
    for(const idle of [false,true]){
      await g.pg.evaluate(()=>document.dispatchEvent(new Event('hp:hud-wake')));await g.pg.waitForTimeout(idle?6500:200);
      row.states.push({label:'quest-route',mounted:false,idle,...await count(g.pg)});save();
    }
    await g.close();g=null;
  }
 }
 if(!process.argv.includes('--pc-only')){
  for(let pair=1;pair<=2;pair++)for(const variant of ['before','after']){
    const row={pair,variant,cpu:[]};report.perf.push(row);save();
    const a=cpu();await new Promise(r=>setTimeout(r,1000));const b=cpu();row.cpu.push(100*(1-(b.idle-a.idle)/(b.total-a.total)));
    g=await open(variant,true,{width:390,height:844},true);row.tier=g.tier;row.gpu=g.gpu;
    await g.pg.waitForTimeout(5000);
    row.sample=await g.pg.evaluate(async()=>{
      const {on}=await import('/js/gamehooks.js');
      return new Promise((resolve,reject)=>{
        const frames=[];let last=null;
        const timeout=setTimeout(()=>{off();reject(Error('180 actual game frames timed out'));},30000);
        const off=on('frame',()=>{
          const now=performance.now();if(last!==null)frames.push(now-last);last=now;
          if(frames.length<180)return;
          off();clearTimeout(timeout);
          const sorted=[...frames].sort((a,b)=>a-b),mean=frames.reduce((a,b)=>a+b,0)/frames.length;
          resolve({method:'actual game frame hook, after frame-cap scheduling',frames:frames.length,fps:1000/mean,p95:sorted[Math.ceil(sorted.length*.95)-1],meanMs:mean});
        });
      });
    });
    row.errors=g.errors;assert.deepEqual(g.errors,[]);await g.close();g=null;save();console.log(JSON.stringify(row));
  }
 }
 report.status='passed';
}catch(e){report.failure=e.stack;throw e;}
finally{save();await g?.close();for(const s of servers)await new Promise(r=>s.close(r));}
