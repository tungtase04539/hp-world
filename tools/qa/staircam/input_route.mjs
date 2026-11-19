// STAIRCAM1: real keyboard on PC, native CDP joystick touch on phone.
// Only the first pose is placed; all subsequent travel uses production input.
let serial=0;
export async function stairInputRoute(page,route,{timeoutMs=120000,tolerance=.18,phone=false}={}){
  const cdp=phone?await page.context().newCDPSession(page):null,binding='__stairTouchSteer'+(++serial),v=page.viewportSize(),joy={x:v.width*.23,y:v.height*.55};
  if(phone)await page.exposeFunction(binding,async({forward,right})=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:joy.x+50*right,y:joy.y-50*forward,id:1}]});
  });
  const first=route.points[0],next=route.points[1];
  await page.evaluate(({first,next})=>{const h=window.__hp;h.teleport(first.x,first.z,Math.atan2(first.x-next.x,first.z-next.z),.25,4);h.pState.pos.y=first.y;h.pState.vy=0;}, {first,next});
  await page.waitForTimeout(500);
  if(phone)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...joy,id:1}]});else await page.keyboard.down('KeyW');
  try{return await page.evaluate(async({route,timeoutMs,tolerance,phone,binding})=>{
    const h=window.__hp,started=performance.now(),samples=[],points=route.points;let index=1,last=started,best=Infinity;
    return new Promise(resolve=>{
      function done(reason){resolve({id:route.id,start:points[0],end:{x:h.pState.pos.x,y:h.pState.pos.y,z:h.pState.pos.z},waypoints:points.length,reached:index,pass:index===points.length,reason,seconds:(performance.now()-started)/1000,frames:samples.length,samples});}
      async function frame(){
       try{
        const now=performance.now(),p=h.pState.pos,target=points[index],dist=Math.hypot(p.x-target.x,p.z-target.z);
        samples.push({x:p.x,y:p.y,z:p.z,input:h.input.forward});
        if(dist<tolerance&&Math.abs(p.y-target.y)<.3){index++;last=now;best=Infinity;if(index===points.length)return done('complete');}
        else if(dist<best-.04){best=dist;last=now;}
        if(now-started>timeoutMs||now-last>12000)return done('stalled');
        const q=points[index],yaw=Math.atan2(p.x-q.x,p.z-q.z),delta=Math.atan2(Math.sin(yaw-h.camYaw()),Math.cos(yaw-h.camYaw()));
        // Use the production pointer-drag listener to turn; KeyW remains a real
        // Playwright keyboard event and no player coordinate is changed here.
        if(phone){const dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz),s=Math.sin(h.camYaw()),c=Math.cos(h.camYaw()),scale=Math.min(1,len/.15)/len;await window[binding]({forward:(-s*dx-c*dz)*scale,right:(c*dx-s*dz)*scale});}
        else {
        const event={pointerId:73,pointerType:'mouse',button:0,buttons:1,clientX:640,clientY:350,bubbles:true};
        h.renderer.domElement.dispatchEvent(new PointerEvent('pointerdown',event));
        window.dispatchEvent(new PointerEvent('pointermove',{...event,clientX:640-delta/.0052}));
        window.dispatchEvent(new PointerEvent('pointerup',{...event,buttons:0}));
        }
        requestAnimationFrame(frame);
       }catch(e){done('error: '+e.message);}
      }requestAnimationFrame(frame);
    });
  },{route,timeoutMs,tolerance,phone,binding});}finally{if(phone){await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}else await page.keyboard.up('KeyW');}
}
