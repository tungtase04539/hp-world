export {fullWorldRays,frameMeasure,walkRoutes} from '../qa/nqcampus/live_evidence.mjs';
export async function negativeCrossings(page,reference){
  return page.evaluate(async E=>{
    const hp=__hp,{setJoystick}=await import('/js/input.js'),add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),unit=a=>mul(a,1/Math.hypot(...a)),mid=P=>P.reduce((a,p)=>add(a,mul(p,1/P.length)),[0,0]);
    const angle=E.G1.facing_deg*Math.PI/180,t=[Math.cos(angle),Math.sin(angle)],n=[-t[1],t[0]],rows=[];
    for(const u of [-4.9,4.9,-7.9,7.9]){const p=add(E.G1.point,mul(t,u));rows.push({id:'G1_wall_'+u,from:add(p,mul(n,-1.2)),to:add(p,mul(n,1.2))});}
    for(const id of ['G1a','G1b']){const p=mid(E[id].poly);rows.push({id,from:add(p,mul(n,-3)),to:p});}
    for(const id of ['D2','B1']){const P=E[id].poly,c=mid(P),edge=mid([P[0],P[1]]),out=unit(sub(edge,c));rows.push({id,from:add(edge,mul(out,1)),to:add(edge,mul(out,-1))});}
    {const P=E.P1.poly,edge=add(P[1],mul(sub(P[2],P[1]),.92)),out=unit(sub(mid([P[1],P[2]]),mid(P)));rows.push({id:'P1_edge_planter',from:add(edge,mul(out,3)),to:add(edge,mul(out,-.65))});}
    hp._aerialCam=null;const results=[];
    for(const row of rows){hp.teleport(...row.from,0,.15,3);hp.pState.pos.y=2.08;hp.pState.vy=0;const start=performance.now(),d=unit(sub(row.to,row.from));setJoystick(d[0],-d[1]);await new Promise(r=>setTimeout(r,1800));setJoystick(0,0);const p=hp.pState.pos;results.push({...row,end:p.toArray(),distanceToTarget:Math.hypot(p.x-row.to[0],p.z-row.to[1]),ms:performance.now()-start});}
    return {tier:hp.tier,gpu:hp.gpu,results};
  },reference);
}

// First-person camera follows production movement; only the initial spawn is set.
// ffmpeg is optional, so retain a 15 fps JPEG strip when it is unavailable.
export async function walkStrip(page,E,route){
  const {default:fs}=await import('node:fs'),{default:path}=await import('node:path');
  const dir=path.join(E,'owner/B2_di_bo');fs.mkdirSync(dir,{recursive:true});
  await page.setViewportSize({width:1280,height:720});
  await page.evaluate(async route=>{
    const hp=__hp,T=await import('/lib/three.module.js'),{setJoystick}=await import('/js/input.js');
    hp.teleport(...route[0],0,.1,3);hp.pState.pos.y=2.08;hp.pState.vy=0;
    const camera=new T.PerspectiveCamera(65,16/9,.08,16000);hp._aerialCam=camera;
    const state=window.__nqcWalk={index:1,start:performance.now(),samples:[],done:false},speed=.84;
    const tick=t=>{const p=hp.pState.pos;let q=route[state.index],dx=q[0]-p.x,dz=q[1]-p.z,d=Math.hypot(dx,dz);
      if(d<.16&&state.index<route.length-1){state.index++;q=route[state.index];dx=q[0]-p.x;dz=q[1]-p.z;d=Math.hypot(dx,dz);}
      if(state.index===route.length-1&&d<.18){state.done=true;setJoystick(0,0);}else setJoystick(dx/d*speed,-dz/d*speed);
      camera.position.set(p.x,p.y+1.65,p.z);camera.lookAt(p.x+dx/(d||1),p.y+1.65,p.z+dz/(d||1));camera.updateMatrixWorld(true);
      if(!state.samples.length||t-state.start-state.samples.at(-1).t>=100)state.samples.push({t:t-state.start,x:p.x,y:p.y,z:p.z,index:state.index});
      if(t-state.start<28000)requestAnimationFrame(tick);else{setJoystick(0,0);state.stopped=true;}
    };requestAnimationFrame(tick);
  },route);
  const started=Date.now(),frames=[];
  for(let i=0;i<391;i++){
    const wait=started+i*1000/15-Date.now();if(wait>0)await page.waitForTimeout(wait);
    const name=String(i).padStart(4,'0')+'.jpg';await page.screenshot({path:path.join(dir,name),type:'jpeg',quality:85});frames.push({file:name,atMs:Date.now()-started});
  }
  const result=await page.evaluate(async()=>{const {setJoystick}=await import('/js/input.js');setJoystick(0,0);return {tier:__hp.tier,gpu:__hp.gpu,...window.__nqcWalk,end:__hp.pState.pos.toArray()};});
  fs.writeFileSync(path.join(dir,'walk.json'),JSON.stringify({format:'15 fps JPEG strip',eyeHeight:1.65,frames,...result},null,2)+'\n');
  const html='<!doctype html><meta charset="utf-8"><title>B2 Đi bộ</title><style>body{margin:0;background:#172a27;color:white;font:18px sans-serif}img{width:100%;max-width:1280px}p{margin:12px}</style><p>B2 • Qua cổng giữa mở tới bục chào cờ • 15 ảnh/giây • 13:30</p><img id="f" src="0000.jpg"><script>let i=0;setInterval(()=>{document.querySelector("#f").src=String(i++%391).padStart(4,"0")+".jpg"},1000/15)</script>';
  fs.writeFileSync(path.join(dir,'index.html'),html);return result;
}
