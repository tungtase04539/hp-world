import fs from 'node:fs';
import { openGame } from './launch.mjs';
const out=process.env.LIFE_CAPTURE_OUT||'phaseD/ld/evidence';fs.mkdirSync(out,{recursive:true});
const quality=process.argv[2]||'full';
const g=await openGame({port:Number(process.env.LIFE_CAPTURE_PORT||10050),quality,viewport:{width:1280,height:800},seed:42,extra:'&time=6&timefreeze=1',captureNetwork:true,beforeNavigate:async page=>page.addInitScript(()=>{
  // Install before the solo reducer captures Date.now; keep RAF/performance native.
  const NativeDate=Date,offset=NativeDate.parse('2026-10-25T06:00:00+07:00')-NativeDate.now();
  globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}};
})});
const results={quality,tier:g.tier,gpu:g.gpu,activities:[]};
try{
  if(!g.hpReadyMs)throw Error(g.errors.join('\n'));
  await g.cleanUI();
  for(const [kind,id]of [['cafe','opera-tea'],['chess','chess-opera'],['exercise','exercise-lake'],['shuttle','shuttle-opera']]){
    const result=await g.pg.evaluate(async({id,kind})=>{
      const h=__hp,point=h.life.points.find(p=>p.id===id);h.setTime(kind==='exercise'?6/24:9/24);h.teleport(point.x-1.5,point.z+2,.2,0,6);
      await new Promise(r=>setTimeout(r,300));
      const r=kind==='cafe'?{ok:true}:await h.life.command(point,'join');if(!r?.ok)throw Error('join '+JSON.stringify(r));
      if(kind==='chess'){const move=await h.life.command(point,'move',{from:54,to:45});if(!move.ok||move.game.ply!==2)throw Error('NPC chess '+JSON.stringify(move));}
      h.life.open(id);return {point,joined:r.ok};
    },{id,kind});
    await g.pg.waitForTimeout(500);
    if(kind==='cafe'){
      await g.pg.getByRole('button',{name:'Ngồi cùng bàn',exact:true}).click();
      await g.pg.waitForFunction(()=>__hp.pState.sit===true,null,{timeout:5000});
      await g.pg.evaluate(async id=>{const point=__hp.life.points.find(p=>p.id===id),drink=await __hp.life.command(point,'drink',{item:'tea'});if(!drink.ok)throw Error(JSON.stringify(drink));},id);
      const before=await g.pg.evaluate(id=>__hp.life.states.get(id).balance,id);
      const choice=g.pg.locator('.act-life-drink:not(:disabled)').first(),action=await choice.getAttribute('data-action');
      const price=await g.pg.evaluate(async action=>(await import('/js/shared/life.js')).DRINKS.find(d=>'drink-'+d.id===action).price,action);
      await choice.click();
      if(await g.pg.evaluate(id=>__hp.life.states.get(id).balance,id)!==before)throw Error('drink selection spent money');
      await g.pg.locator('[data-action=order]').click();
      await g.pg.waitForFunction(({id,before,price})=>__hp.life.states.get(id)?.balance===before-price,{id,before,price},{timeout:5000});
      result.ui='seated and ordered through activity overlay';
    }else if(kind==='chess'){
      await g.pg.locator('.xq-piece[data-square="56"]').click();await g.pg.locator('.xq-spot[data-square="47"]').click();
      await g.pg.waitForFunction(id=>__hp.life.states.get(id)?.game?.ply===4,id,{timeout:5000});
      const colors=await g.pg.evaluate(()=>{
        const red=getComputedStyle(document.querySelector('.xq-disc[data-side=red]')).color,black=getComputedStyle(document.querySelector('.xq-disc[data-side=black]')).color;
        const probe=document.createElement('span');document.body.append(probe);probe.style.color='var(--chess-red)';const expectedRed=getComputedStyle(probe).color;probe.style.color='var(--chess-black)';const expectedBlack=getComputedStyle(probe).color;probe.remove();return {red,black,expectedRed,expectedBlack};
      });
      if(colors.red!==colors.expectedRed||colors.black!==colors.expectedBlack||colors.red===colors.black)throw Error('chess token colours '+JSON.stringify(colors));
      result.colors=colors;
      result.ui='piece and destination clicks, NPC replied';
    }else if(kind==='exercise'){
      await g.pg.locator('[data-coach="life.exercise.join"]').click();
      let hit=false;
      for(let attempt=0;attempt<4&&!hit;attempt++){
        const remaining=await g.pg.evaluate(id=>1000-((Date.now()-__hp.life.states.get(id).progress.exercise.start)%1000),id);
        await g.pg.waitForTimeout(Math.max(10,remaining-80));await g.pg.getByRole('button',{name:/^Bấm nhịp/}).click();await g.pg.waitForTimeout(100);
        hit=await g.pg.evaluate(id=>(__hp.life.states.get(id)?.progress.exercise.hits||0)>=1,id);
      }
      if(!hit)throw Error('overlay exercise taps missed all four windows');
      result.ui='exercise joined and on-beat overlay tap counted';
    }else if(kind==='shuttle'){
      let hit=false;
      for(let attempt=0;attempt<4&&!hit;attempt++){
        const f=await g.pg.evaluate(id=>__hp.life.states.get(id)?.flight,id);
        if(f?.to!==0){await g.pg.waitForTimeout(1000);continue;}
        const delay=await g.pg.evaluate(at=>at+1600-Date.now(),f.at);if(delay>0)await g.pg.waitForTimeout(delay);
        await g.pg.getByRole('button',{name:'Đá cầu',exact:true}).click();await g.pg.waitForTimeout(150);
        hit=await g.pg.evaluate(id=>(__hp.life.states.get(id)?.hits||0)>0,id);
      }
      if(!hit)throw Error('overlay shuttle kick did not count');result.ui='timed overlay kick counted';
    }
    await g.pg.screenshot({path:`${out}/${quality}-${kind}.png`});
    await g.pg.evaluate(async()=>{(await import('./js/ui3/activity-overlay.js')).closeActivity();});
    const perf=process.env.HPW_FUNCTIONAL_ONLY==='1'?undefined:await g.pg.evaluate(async()=>{
      const times=[];await new Promise(resolve=>{let previous=performance.now();const frame=t=>{times.push(t-previous);previous=t;if(times.length<120)requestAnimationFrame(frame);else resolve();};requestAnimationFrame(frame);});times.sort((a,b)=>a-b);
      return {tier:__hp.tier,gpu:__hp.gpu,p50:times[60],p95:times[114]};
    });
    results.activities.push({kind,...result,perf});
    await g.pg.evaluate(id=>__hp.life.open(id),id);
    if(kind==='chess'){
      await g.pg.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();await g.pg.getByRole('button',{name:'Bỏ ván, rời bàn',exact:true}).click();
    }else{await g.pg.locator('.act-life-details summary').click();await g.pg.getByRole('button',{name:/, rời hoạt động$/}).click();}
    await g.pg.waitForFunction(()=>!__hp.pState.sit,null,{timeout:5000});
    await g.pg.evaluate(async()=>{(await import('./js/ui3/activity-overlay.js')).closeActivity();});
  }
  results.networkModules=g.networkRequests.filter(u=>/\/js\/net\//.test(u));results.errors=g.errors;
  if(g.errors.length)throw Error(g.errors.join('\n'));
}catch(e){results.failure=e.stack;throw e;}finally{fs.writeFileSync(`${out}/${quality}.json`,JSON.stringify(results,null,2));await g.close();}
fs.writeFileSync(`${out}/quick_review.html`,`<!doctype html><meta charset="utf-8"><title>LD-LIFE1</title><style>body{background:#092a2e;color:#fff3db;font:16px sans-serif}main{display:grid;grid-template-columns:1fr 1fr}img{width:100%}</style><h1>LD-LIFE1 · các hoạt động</h1>${['full','lite'].filter(q=>fs.existsSync(`${out}/${q}.json`)).map(q=>`<h2>${q}</h2><main>${Object.entries({cafe:'Cà phê',chess:'Cờ tướng',exercise:'Thể dục sáng',shuttle:'Đá cầu'}).map(([k,label])=>`<figure><a href="${q}-${k}.png"><img src="${q}-${k}.png"></a><figcaption>${label}</figcaption></figure>`).join('')}</main>`).join('')}`);
