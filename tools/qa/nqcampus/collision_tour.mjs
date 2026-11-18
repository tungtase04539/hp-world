// NQCOLLIDE3: native keyboard routes. Pose placement is permitted only at each
// route's start; page steering changes camera heading, never player position.
import {stairRoutes,pointStatus} from './collision_audit.mjs';
import {buildNav,zoneOf} from './cam_audit.mjs';
export function compactRoute(points){
  return points.filter((p,i)=>{
    if(!i||i===points.length-1)return true;
    const a=points[i-1],b=points[i+1],dx=p.x-a.x,dz=p.z-a.z,ex=b.x-p.x,ez=b.z-p.z;
    return Math.abs(dx*ez-dz*ex)>1e-7||dx*ex+dz*ez<=0||Math.abs((p.y-a.y)-(b.y-p.y))>.01;
  });
}
export function nativeRoutes(prepared){
  const {ctx,playerBlocked}=prepared,nav=buildNav(ctx,{boundaryApron:1,radius:.6,start:ctx.SITE.gate,playerBlocked});
  const pointsTo=n=>{const rows=[];for(let q=n;q;q=q.from?nav.nodes.get(q.from):null)rows.push(q);return rows.reverse();};
  const nearest=(point,predicate)=>nav.list.filter(predicate).sort((a,b)=>Math.hypot(a.x-point.x,a.z-point.z)-Math.hypot(b.x-point.x,b.z-point.z))[0];
  const atCentre=id=>{const P=ctx.E[id].poly;return P.reduce((a,p)=>({x:a.x+p[0]/P.length,z:a.z+p[1]/P.length}),{x:0,z:0});};
  const j=pointsTo(nearest(atCentre('J1'),n=>zoneOf(ctx,n.x,n.z,n.y)==='J1_deck')),d=pointsTo(nearest(atCentre('D6'),n=>zoneOf(ctx,n.x,n.z,n.y)==='D6_upper_floor'));
  let shared=0;while(j[shared]?.k===d[shared]?.k&&shared<Math.min(j.length,d.length))shared++;
  const jd=compactRoute(j.slice(shared-1).reverse().concat(d.slice(shared))).map(({x,y,z})=>({x,y,z}));
  const shed=ctx.E.N1.poly,mid=t=>({x:shed[0][0]+(shed[1][0]-shed[0][0])*t+(shed[3][0]-shed[0][0])*.5,z:shed[0][1]+(shed[1][1]-shed[0][1])*t+(shed[3][1]-shed[0][1])*.5,y:2.08});
  const west=compactRoute(pointsTo(nearest({x:-286.45,z:256},n=>Math.abs(n.y-2.08)<.01))).map(({x,y,z})=>({x,y,z}));
  return {nav,boundary:{id:'west_boundary_lane',points:west},routes:[...stairRoutes(ctx),{id:'J1_to_D6',points:jd},{id:'D6_to_J1',points:jd.slice().reverse()},{id:'bike_shed',points:[mid(.15),mid(.85)]}]};
}
export async function keyboardRoute(page,route,{timeoutMs=120000,tolerance=.18}={}){
  const first=route.points[0],next=route.points[1];
  await page.evaluate(({first,next})=>{const h=window.__hp;h.teleport(first.x,first.z,Math.atan2(first.x-next.x,first.z-next.z),.25,4);h.pState.pos.y=first.y;h.pState.vy=0;}, {first,next});
  await page.waitForTimeout(500);
  await page.keyboard.down('KeyW');
  try{return await page.evaluate(async({route,timeoutMs,tolerance})=>{
    const h=window.__hp,started=performance.now(),samples=[],points=route.points;let index=1,last=started,best=Infinity;
    return new Promise(resolve=>{
      function done(reason){resolve({id:route.id,start:points[0],end:{x:h.pState.pos.x,y:h.pState.pos.y,z:h.pState.pos.z},waypoints:points.length,reached:index,pass:index===points.length,reason,seconds:(performance.now()-started)/1000,frames:samples.length,samples});}
      function frame(){
       try{
        const now=performance.now(),p=h.pState.pos,target=points[index],dist=Math.hypot(p.x-target.x,p.z-target.z);
        samples.push({x:p.x,y:p.y,z:p.z,input:h.input.forward});
        if(dist<tolerance&&Math.abs(p.y-target.y)<.3){index++;last=now;best=Infinity;if(index===points.length)return done('complete');}
        else if(dist<best-.04){best=dist;last=now;}
        if(now-started>timeoutMs||now-last>12000)return done('stalled');
        const q=points[index],yaw=Math.atan2(p.x-q.x,p.z-q.z),delta=Math.atan2(Math.sin(yaw-h.camYaw()),Math.cos(yaw-h.camYaw()));
        // Use the production pointer-drag listener to turn; KeyW remains a real
        // Playwright keyboard event and no player coordinate is changed here.
        const event={pointerId:73,pointerType:'mouse',button:0,buttons:1,clientX:640,clientY:350,bubbles:true};
        h.renderer.domElement.dispatchEvent(new PointerEvent('pointerdown',event));
        window.dispatchEvent(new PointerEvent('pointermove',{...event,clientX:640-delta/.0052}));
        window.dispatchEvent(new PointerEvent('pointerup',{...event,buttons:0}));
        requestAnimationFrame(frame);
       }catch(e){done('error: '+e.message);}
      }requestAnimationFrame(frame);
    });
  },{route,timeoutMs,tolerance});}finally{await page.keyboard.up('KeyW');}
}
export function routeEndpoint(prepared,nav,row){return pointStatus(prepared.ctx,nav,row.end,prepared.playerBlocked);}
