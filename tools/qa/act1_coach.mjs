import path from 'node:path';
import {cli,OUT,game,frames,shot,save,health} from './act1_common.mjs';
const revision=cli.get('revision','final'),runs=[],output=path.join(OUT,'evidence',revision+'-coach.json');
function measure(){
  const pill=document.querySelector('#coach-overlay .coach-tip'),box=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};},visible=n=>n&&n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&n.getBoundingClientRect().width>0;
  const selectors=['#hud-top','.u3-pc-money','#hud-objective','#hud-map','#joystick','#touchControls button'],p=box(pill),targets=[];
  for(const selector of selectors)for(const n of document.querySelectorAll(selector))if(visible(n)){const r=box(n),dx=Math.max(0,p.x-r.right,r.x-p.right),dy=Math.max(0,p.y-r.bottom,r.y-p.bottom),overlap=Math.min(p.right,r.right)>Math.max(p.x,r.x)&&Math.min(p.bottom,r.bottom)>Math.max(p.y,r.y);targets.push({selector,id:n.id,...r,gap:Math.hypot(dx,dy),overlap});}
  const copy=pill.querySelector('.coach-copy'),style=getComputedStyle(copy),close=pill.querySelector('button');
  return {ms:performance.now(),pill:p,targets,overlaps:targets.filter(t=>t.overlap).length,near:targets.filter(t=>t.gap<8-1e-4).length,minGap:Math.min(...targets.map(t=>t.gap)),font:style.fontSize,lineHeight:style.lineHeight,lines:copy.getBoundingClientRect().height/parseFloat(style.lineHeight),close:box(close),idle:document.getElementById('hud').classList.contains('lean-idle')};
}
for(const profile of cli.get('profiles','portrait,landscape,pc').split(','))for(const hour of [10,21]){
  let g;
  try{
    g=await game(profile,hour);const page=g.pg,cdp=await g.ctx.newCDPSession(page);
    await page.evaluate(()=>{__hp.resident.coach.setEnabled(true);__hp.resident.practice('walk');});await frames(page,10);
    const row={profile,hour,...health(g),cases:[],transitions:[]};runs.push(row);
    if(profile==='portrait'){
      await page.waitForTimeout(7000);row.cases.push({name:'idle',...await page.evaluate(measure),shot:await shot(g,`${revision}-coach-${profile}-${hour}-idle`)});
      for(const motion of ['walk','run']){
        await page.evaluate(motion=>__hp.resident.practice(motion),motion);await frames(page,3);
        const r=await page.locator('#joystick').boundingBox(),origin={x:r.x+r.width/2,y:r.y+r.height/2},dy=motion==='run'?60:28;
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...origin}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:origin.x,y:origin.y-dy}]});await page.waitForTimeout(600);
        row.cases.push({name:motion,...await page.evaluate(measure),input:await page.evaluate(()=>({forward:__hp.input?.forward??__act1Game.input.forward,run:__act1Game.input.run})),shot:await shot(g,`${revision}-coach-${profile}-${hour}-${motion}`)});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(7000);
      }
      for(const reduced of [false,true]){
        await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});await page.evaluate(()=>__hp.resident.practice('walk'));await page.waitForTimeout(7000);
        await page.evaluate(fn=>{window.__act1Rects=[];window.__act1Measure=(0,eval)('('+fn+')');window.__act1Stop=false;function frame(){window.__act1Rects.push(window.__act1Measure());if(!window.__act1Stop)requestAnimationFrame(frame);}requestAnimationFrame(frame);},measure.toString());
        const r=await page.locator('#joystick').boundingBox(),o={x:r.x+r.width/2,y:r.y+r.height/2};
        for(let i=0;i<2;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...o}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:o.x,y:o.y-25}]});await page.waitForTimeout(700);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(6500);}
        const trace=await page.evaluate(()=>{window.__act1Stop=true;return window.__act1Rects.map(r=>({pill:r.pill,overlaps:r.overlaps,minGap:r.minGap,near:r.near,idle:r.idle}));});row.transitions.push({reduced,trace,changes:trace.filter((r,i)=>i&&Math.abs(r.pill.y-trace[i-1].pill.y)>.01).length,maxStep:Math.max(...trace.slice(1).map((r,i)=>Math.abs(r.pill.y-trace[i].pill.y))),overlaps:trace.filter(r=>r.overlaps).length});
      }
      await page.evaluate(async()=>{__hp.resident.coach.clear();const m=await import('/js/phone/activities.js');m.openActivity('thu-vui',{leisure:'fish',commerce:true});});await frames(page,15);
      row.fish=await page.evaluate(()=>{const side=document.querySelector('.hobby-fish-grid>.hobby-sidebar'),bag=side?.querySelector('.hobby-bag');const box=n=>n?{width:n.getBoundingClientRect().width,y:n.getBoundingClientRect().y}:null;return {reached:!!bag,sidebar:box(side),bag:box(bag),direction:side?getComputedStyle(side).flexDirection:null};});row.fish.shot=await shot(g,`${revision}-fish-bag-${hour}`);
    }else row.cases.push({name:'unaffected',...await page.evaluate(measure),shot:await shot(g,`${revision}-coach-${profile}-${hour}`)});
    row.errors=g.errors;row.httpErrors=g.failedResponses;save(output,{revision,runs});console.log(JSON.stringify({profile,hour,cases:row.cases.map(c=>({name:c.name,pill:c.pill,overlaps:c.overlaps,minGap:c.minGap,lines:c.lines})),transitions:row.transitions.map(({trace,...r})=>r),fish:row.fish,errors:g.errors,httpErrors:g.failedResponses}));
  }finally{if(g)await g.close();save(output,{revision,runs});}
}
