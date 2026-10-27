import fs from 'node:fs';
import path from 'node:path';
import {APPROACH_RADII,FINAL_WAYPOINT_TOLERANCE,assertQuestArrival} from './optional_touch_geometry.mjs';
import {SAVE_REMINDER_SELECTOR} from './tour_overlay_policy.mjs';
const preparedPages=new WeakSet();

// Read-only navigation, actual Chrome touch controls and normal server STATE.
// This replaces the older feature runner's accepted-position fixture.
export async function walkTouchTo(page,point,out){
 if(!preparedPages.has(page)){
  await page.addLocatorHandler(page.locator(SAVE_REMINDER_SELECTOR),()=>page.locator('.pc-save button').nth(1).tap());
  await page.addLocatorHandler(page.locator('#demoFeedbackDialog[open]'),()=>page.evaluate(()=>document.getElementById('demoFeedbackDialog')?.close()));
  preparedPages.add(page);
 }
 await page.route('**/tools/qa/tour_navigation.mjs',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(new URL('./tour_navigation.mjs',import.meta.url),'utf8')}));
 const dismiss=async()=>{
  await page.evaluate(async saveSelector=>{
   (await import('/js/phone/registry.js')).closePhone();
   const visible=e=>e&&!e.hidden&&e.getClientRects().length;
   if(visible(document.getElementById('rotateHint')))document.getElementById('rotateDismiss')?.click();
   const later=[...document.querySelectorAll('#resident-coach [data-coach="resident.later"]')].find(visible);later?.click();
   const feedback=document.getElementById('demoFeedbackDialog');if(feedback?.open)feedback.close();
   const save=document.querySelector(saveSelector);if(visible(save))save.querySelectorAll('button')[1]?.click();
  },SAVE_REMINDER_SELECTOR);
 };
 await dismiss();
 const origin=await page.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
 const goal=await page.evaluate(({point,radii})=>{
  const free=(x,z)=>{if(__hp.gh(x,z)<.4||__hp.footprints.blocked(x,z))return false;const q={x,z};__hp.world.resolveCollisions(q,.65);return Math.hypot(q.x-x,q.z-z)<.1;};
  for(const radius of radii)for(let i=0;i<16;i++){const a=i*Math.PI/8,x=point.x+Math.cos(a)*radius,z=point.z+Math.sin(a)*radius;if(free(x,z))return {x,z};}
  throw Error('No free feature approach '+JSON.stringify(point));
 },{point,radii:APPROACH_RADII});
 const row={started:new Date().toISOString(),origin,target:point,goal,input:'touch',replans:0};
 console.log('Real feature touch walk',JSON.stringify({origin,target:point,goal}));
 const log=path.join(out,'real-feature-walks.jsonl');
 for(let attempt=0;attempt<=6;attempt++){
  const route=await page.evaluate(async goal=>{
   const route=(await import('/js/map2/index.js')).previewRoute(goal)?.points;
   const direct=Math.hypot(goal.x-__hp.pState.pos.x,goal.z-__hp.pState.pos.z)<120;
   return (await import('/tools/qa/tour_navigation.mjs')).planWalkingRoute(direct?[goal]:[...(route||[]).map(v=>({x:v[0],z:v[1]})),goal],__hp);
  },goal);
  let blocked=false;
  for(const target of route){
   let last=Infinity,stuck=0;
   for(let n=0;n<1800;n++){
    await dismiss();
    const v=await page.evaluate(t=>({dx:t.x-__hp.pState.pos.x,dz:t.z-__hp.pState.pos.z,y:__hp.camYaw()}),target);
    const d=Math.hypot(v.dx,v.dz);
    if(n%50===0){
     fs.writeFileSync(path.join(out,'real-feature-active.json'),JSON.stringify({...row,attempt,waypoint:target,distance:d,pose:{x:target.x-v.dx,z:target.z-v.dz},observed:new Date().toISOString()},null,2));
     console.log('touch waypoint',JSON.stringify({target,distance:d.toFixed(2),attempt}));
    }
    if(d<(target===route.at(-1)?FINAL_WAYPOINT_TOLERANCE:.4))break;
    stuck=Math.abs(last-d)<.04?stuck+1:0;last=d;
    if(stuck>32||n===1799){blocked=true;break;}
    const forward=-Math.sin(v.y)*v.dx-Math.cos(v.y)*v.dz,right=Math.cos(v.y)*v.dx-Math.sin(v.y)*v.dz,m=Math.max(Math.abs(forward),Math.abs(right));
    const cdp=await page.context().newCDPSession(page),o={x:95,y:page.viewportSize().height-90};
    try{
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...o}]});
     await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:o.x+right/m*60,y:o.y-forward/m*60}]});
     await page.waitForTimeout(d<5?70:160);
    }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
   }
   if(blocked)break;
  }
  if(!blocked){
   await page.waitForTimeout(1600);
   row.arrival=await page.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
   row.distance=assertQuestArrival(point,row.arrival);row.replans=attempt;row.finished=new Date().toISOString();
   fs.appendFileSync(log,JSON.stringify(row)+'\n');return row;
  }
 }
 throw Error('Actual feature touch route blocked '+JSON.stringify(row));
}
