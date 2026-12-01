// NQCOLLIDE7: natural steering through trusted browser key/touch/mouse events.
import path from 'node:path';
import {centrePath,NATURAL_STAIRS,blockers} from './collision_natural_stairs.mjs';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const randomOf=seed=>{let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};};
const pose=()=>{const h=window.__hp,p=h.pState.pos;return {x:p.x,y:p.y,z:p.z,yaw:h.camYaw(),input:{forward:h.input.forward,right:h.input.right,run:h.input.run},rescues:window.__nqNaturalRescues};};

export async function observeRescues(page) {
  await page.evaluate(()=>{
    if(window.__nqNaturalRescues!==undefined)return;
    window.__nqNaturalRescues=0;const c=window.__hp.world.landmarkCollision;if(typeof c?.rescue!=='function')return;const original=c.rescue;
    c.rescue=(...args)=>{const moved=original(...args);if(moved)window.__nqNaturalRescues++;return moved;};
  });
}

export async function captureRepros(page,{out}) {
  await observeRescues(page);const rows=[];
  for(const [id,x,y,z,keys] of [
    // Full-precision attached poses: rounding by a centimetre can put the body inside a neighbouring solid.
    ['S9_shell',-209.36137590782698,4.925416666666667,310.1150033081538,['KeyS','KeyD']],
    ['S2_shell',-259.9881139890591,4.943333333333333,254.66948774624694,['KeyW','KeyA']],
    ['S9_edge',-207.36,3.73,310.35,['KeyS']],
  ]){
    const before=await page.evaluate(pose);
    await page.evaluate(p=>{const h=window.__hp;h.teleport(p.x,p.z,0,.25,4);h.pState.pos.y=p.y;h.pState.vy=0;}, {x,y,z});
    await page.waitForTimeout(250);const start=await page.evaluate(pose);
    await page.screenshot({path:path.join(out,id+'-before.png')});
    for(const k of keys)await page.keyboard.down(k);
    await page.waitForTimeout(2000);
    for(const k of keys)await page.keyboard.up(k);
    const end=await page.evaluate(pose);
    await page.screenshot({path:path.join(out,id+'-after.png')});
    rows.push({id,placed:{x,y,z},start,end,keys,seconds:2,placementRescues:start.rescues-before.rescues,walkingRescues:end.rescues-start.rescues,distance:Math.hypot(end.x-start.x,end.z-start.z),heightChange:end.y-start.y});
  }
  return rows;
}

// NQCOLLIDE8: legal starting poses and real held keys, with the refused guard at each sample.
export async function captureEdgeRepros(page,{ctx,out}) {
  await observeRescues(page);const rows=[];
  for(const [id,start,keys,dir] of [
    ['S9_edge',{x:-207.36,y:3.734166666666667,z:310.35},['KeyS'],{x:0,z:1}],
    ['S9_turn',{x:-207.45180451232704,y:4.237083333333333,z:311.2485642437256},['KeyD'],{x:1,z:0}],
    ['S8_turn',{x:-222.28829541595962,y:4.237083333333333,z:245.7482726088679},['KeyA'],{x:-1,z:0}],
  ]){
    const pre=await page.evaluate(pose);
    await page.evaluate(p=>{const h=window.__hp;h.teleport(p.x,p.z,0,.25,4);h.pState.pos.y=p.y;h.pState.vy=0;},start);
    await page.waitForTimeout(200);const initial=await page.evaluate(pose),samples=[];
    await page.screenshot({path:path.join(out,id+'-before.png')});
    for(const key of keys)await page.keyboard.down(key);
    try{for(let i=0;i<40;i++){
      const q=await page.evaluate(pose);samples.push({...q,blockers:blockers(ctx,ctx.world.landmarkCollision,q,dir)});await page.waitForTimeout(50);
    }}finally{for(const key of keys)await page.keyboard.up(key);}
    const end=await page.evaluate(pose);await page.screenshot({path:path.join(out,id+'-after.png')});
    rows.push({id,start:initial,end,keys,dir,samples,placementRescues:initial.rescues-pre.rescues,rescues:end.rescues-initial.rescues,distance:Math.hypot(end.x-initial.x,end.z-initial.z)});
  }
  return rows;
}

export async function captureParapets(page,{samples,out}) {
  await observeRescues(page);const rows=[];
  for(const q of samples){
    await page.evaluate(q=>{const h=window.__hp;h.teleport(q.start.x,q.start.z,Math.atan2(q.direction.x,q.direction.z),.25,4);h.pState.pos.y=q.start.y;h.pState.vy=0;},q);
    await page.waitForTimeout(250);const start=await page.evaluate(pose);
    await page.keyboard.down('KeyW');await page.waitForTimeout(3000);await page.keyboard.up('KeyW');
    const end=await page.evaluate(pose),outward=(end.x-start.x)*q.wall.n[0]+(end.z-start.z)*q.wall.n[1];
    const row={id:q.id,start,end,seconds:3,outward,rescues:end.rescues-start.rescues,pass:outward<1.6&&Math.abs(end.y-start.y)<.1&&end.rescues===start.rescues};
    rows.push(row);await page.screenshot({path:path.join(out,'parapet-'+q.id+'.png')});
  }
  return {rows,pass:rows.length===2&&rows.every(r=>r.pass)};
}

function smallStairPath(ctx,id,dir) {
  const t=ctx.b.pend.terraces.find(t=>t.id===id),u=(t.u0+t.u1)/2,c=Math.cos(t.frame.th),s=Math.sin(t.frame.th);
  const at=(d,y)=>({x:t.frame.ox+u*c+d*s,z:t.frame.oz-u*s+d*c,y});
  let points=[at(t.rows[0].d0-.5,2.08),...t.rows.map(r=>at((r.d0+r.d1)/2,r.y)),at(t.rows.at(-1).d1+.5,t.rows.at(-1).y)];
  if(dir==='down')points=points.reverse();
  const length=points.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-points[i].x,p.z-points[i].z),0),a=points[0],b=points.at(-1);
  return {points,length,at:v=>{const f=Math.max(0,Math.min(1,v/length));return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f};},project:p=>Math.max(0,Math.min(length,((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/length))};
}

export async function captureNatural(page,{ctx,out,phone=false,seeds=10,save=()=>{}}) {
  await observeRescues(page);
  const cdp=phone?await page.context().newCDPSession(page):null,rows=[];
  const viewport=page.viewportSize(),cx=viewport.width*.75,cy=viewport.height*.55,joy={x:viewport.width*.23,y:viewport.height*.55};
  const held=new Set();let touching=false;
  async function input(forward,right){
    if(phone){
      const m=Math.hypot(forward,right)||1,x=joy.x+right/m*50,y=joy.y-forward/m*50;
      if(!touching){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:joy.x,y:joy.y,id:1}]});touching=true;}
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]});
    }else{
      const next=new Set([...(forward>0?['KeyW']:forward<0?['KeyS']:[]),...(right>0?['KeyD']:right<0?['KeyA']:[])]);
      for(const key of held)if(!next.has(key)){await page.keyboard.up(key);held.delete(key);}
      for(const key of next)if(!held.has(key)){await page.keyboard.down(key);held.add(key);}
    }
  }
  async function release(){
    for(const key of held)await page.keyboard.up(key);held.clear();
    if(touching){await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});touching=false;}
  }
  try{
    for(const stair of [...NATURAL_STAIRS,'S1','S6','S7'])for(const dir of ['up','down'])for(const camera of ['fixed','follow'])for(let seed=1;seed<=(NATURAL_STAIRS.includes(stair)?seeds:1);seed++){
      const route=NATURAL_STAIRS.includes(stair)?centrePath(ctx,stair,dir):smallStairPath(ctx,stair,dir);
      const random=randomOf(seed*2654435761+stair.charCodeAt(1)*97+(dir==='up'?1:2)+(camera==='fixed'?0:7)),look=1.5+random(),start=route.points[0],goal=route.points.at(-1);
      let yaw=camera==='follow'?Math.atan2(start.x-route.at(look).x,start.z-route.at(look).z):0,wobble=0,lastWobble=-1,tapUntil=-1,tapKey=0,nextTap=1+random(),progress=0;
      const pre=await page.evaluate(pose);
      await page.evaluate(p=>{const h=window.__hp;h.teleport(p.x,p.z,p.yaw,.25,4);h.pState.pos.y=p.y;h.pState.vy=0;}, {...start,yaw});
      await page.waitForTimeout(150);const initial=await page.evaluate(pose),started=Date.now();
      const row={stair,dir,camera,seed,phone,placed:start,start:initial,reached:false,stalls:[],maxStall:0,placementRescues:initial.rescues-pre.rescues,samples:[]};
      let anchor={...initial,t:0,seen:false},lastTime=0;
      while(Date.now()-started<30000){
        const p=await page.evaluate(pose),time=(Date.now()-started)/1000,dt=Math.min(.2,time-lastTime);lastTime=time;
        progress=route.project(p,progress);row.samples.push({...p,time,progress});
        if(progress>=route.length-.35||(Math.hypot(p.x-goal.x,p.z-goal.z)<.5&&Math.abs(p.y-goal.y)<.3)){row.reached=true;break;}
        if(Math.hypot(p.x-anchor.x,p.z-anchor.z)>.08||Math.abs(p.y-anchor.y)>.05)anchor={...p,t:time,seen:false};
        else{row.maxStall=Math.max(row.maxStall,time-anchor.t);if(time-anchor.t>1&&!anchor.seen){anchor.seen=true;row.stalls.push({...p,time});}}
        const q=route.at(progress+look),length=Math.hypot(q.x-p.x,q.z-p.z)||1,dx=(q.x-p.x)/length,dz=(q.z-p.z)/length;
        if(camera==='follow'){
          const tick=Math.floor(time*2);if(tick!==lastWobble){wobble=(random()-.5)*.5;lastWobble=tick;}
          yaw+=wrap(Math.atan2(-dx,-dz)+wobble-yaw)*(1-Math.exp(-5*dt));
          const delta=wrap(yaw-p.yaw);
          await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx-delta/.0052,cy);await page.mouse.up();
        }
        const actualYaw=camera==='fixed'?0:yaw,fx=-Math.sin(actualYaw),fz=-Math.cos(actualYaw),a=Math.round(Math.atan2(dx*-fz+dz*fx,dx*fx+dz*fz)/(Math.PI/4));
        let forward=Math.round(Math.cos(a*Math.PI/4)),right=Math.round(Math.sin(a*Math.PI/4));
        if(time>=nextTap){tapUntil=time+.3+random()*.3;tapKey=random()<.5?-1:1;nextTap=time+1+random();}
        if(time<tapUntil){if(forward===0&&right!==0)forward=tapKey;else right=tapKey;}
        await input(forward,right);await page.waitForTimeout(35);
      }
      await release();row.end=await page.evaluate(pose);row.seconds=(Date.now()-started)/1000;row.rescues=row.end.rescues-initial.rescues;
      row.pass=row.reached&&row.maxStall<=1&&row.rescues===0;
      rows.push(row);save({rows});
      console.log('NQCOLLIDE7_NATIVE_ROUTE '+JSON.stringify({stair,dir,camera,seed,phone,reached:row.reached,seconds:row.seconds,maxStall:row.maxStall,rescues:row.rescues}));
      if(seed===1)await page.screenshot({path:path.join(out,`natural-${stair}-${dir}-${camera}.png`)});
    }
  }finally{await release();await cdp?.detach();}
  return {rows,pass:rows.every(r=>r.pass)};
}
