// Evidence helpers use the installed world and its production input interface.
export async function fullWorldRays(page,reference=null){
  return page.evaluate(async reference=>{
    const hp=__hp,T=await import('/lib/three.module.js'),{SITE}=await import('/js/nq/site.js');
    const L=reference??hp.world.lmProc.layout.thptnq.layout,target=new T.Vector3(L.clock.point[0],2+L.clock.centre,L.clock.point[1]);
    const gate=new T.Vector2(...(reference?.gate.point??[SITE.gate.x,SITE.gate.z])),toward=new T.Vector2(target.x-gate.x,target.z-gate.y).normalize();
    const points=[gate,...(reference?.gate.pedestrian??SITE.gateWalkways.map(w=>[w.x,w.z])).map(p=>new T.Vector2(...p))].map(p=>p.addScaledVector(toward,2));
    const tested=[],objects=[],hidden=[];hp.scene.updateMatrixWorld(true);
    hp.scene.traverse(o=>{if(!o.geometry||!o.isMesh)return;let visible=true;for(let p=o;p;p=p.parent)if(!p.visible)visible=false;
      const row={name:o.name||o.type,uuid:o.uuid,instances:o.count??1,triangles:(o.geometry.index?.count??o.geometry.attributes.position.count)/3};
      if(o.name==='sky_dome'){hidden.push({...row,reason:'background dome follows camera; shader renders it at infinity'});return;}
      if(visible){tested.push(row);objects.push(o);}else hidden.push(row);
    });
    const rays=points.map((p,i)=>{const eye=new T.Vector3(p.x,3.65,p.y),ray=new T.Raycaster(eye,target.clone().sub(eye).normalize(),.01,eye.distanceTo(target)-.15);
      const hits=ray.intersectObjects(objects,false).map(h=>({name:h.object.name,uuid:h.object.uuid,instance:h.instanceId,distance:h.distance,point:h.point.toArray()}));
      return {id:['passage','north_arch','south_arch'][i],eye:eye.toArray(),target:target.toArray(),hits};
    });
    return {tier:hp.tier,gpu:hp.gpu,tested,hidden,rays};
  },reference);
}

export async function frameMeasure(page){
  return page.evaluate(async()=>{
    const hp=__hp,r=hp.renderer,counter=window.__nqcDraw;
    const frames=await new Promise(resolve=>{const rows=[];let last=counter.calls,names={...counter.byName},at=performance.now();const tick=t=>{const byName=Object.fromEntries(Object.entries(counter.byName).map(([k,v])=>[k,v-(names[k]||0)]).filter(([,v])=>v));rows.push({calls:counter.calls-last,ms:t-at,byName});last=counter.calls;names={...counter.byName};at=t;if(rows.length<32)requestAnimationFrame(tick);else resolve(rows.slice(2));};requestAnimationFrame(tick);});
    const textures=new Set();let bytes=0;hp.scene.traverse(o=>{for(const mat of Array.isArray(o.material)?o.material:o.material?[o.material]:[])for(const v of Object.values(mat))if(v?.isTexture&&!textures.has(v)){textures.add(v);bytes+=(v.image?.width||0)*(v.image?.height||0)*4*(v.generateMipmaps?4/3:1);}});
    const med=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
    return {tier:hp.tier,gpu:hp.gpu,calls:med(frames.map(f=>f.calls)),frameMs:med(frames.map(f=>f.ms)),textureBytes:bytes,frames,method:'renderBufferDirect counter delta across all passes'};
  });
}

export async function walkRoutes(page,routes){
  const reports=[];
  for(const [id,route]of Object.entries(routes)){
    const row=await page.evaluate(async({id,route})=>{
      const hp=__hp,{setJoystick}=await import('/js/input.js');hp._aerialCam=null;
      hp.teleport(route[0][0],route[0][1],0,.15,3);hp.pState.pos.y=2.08;hp.pState.vy=0;
      let index=1,last=performance.now(),lastProgress=last,lastDistance=Infinity;const samples=[];
      return new Promise(resolve=>{
        const finish=(error)=>{setJoystick(0,0);resolve({id,error,elapsedMs:performance.now()-last,samples,end:hp.pState.pos.toArray(),waypoints:route.length,reached:index});};
        const tick=t=>{
          const p=hp.pState.pos,q=route[index],dx=q[0]-p.x,dz=q[1]-p.z,d=Math.hypot(dx,dz);
          if(samples.length===0||t-samples.at(-1).t>=100)samples.push({t:t-last,x:p.x,y:p.y,z:p.z});
          if(d<.18){index++;lastDistance=Infinity;lastProgress=t;if(index===route.length){finish(null);return;}}
          else {if(d<lastDistance-.025){lastProgress=t;lastDistance=d;}if(t-lastProgress>3500||t-last>120000){finish('blocked live input');return;}}
          const next=route[index],vx=next[0]-p.x,vz=next[1]-p.z,m=Math.hypot(vx,vz);setJoystick(vx/m,-vz/m);requestAnimationFrame(tick);
        };requestAnimationFrame(tick);
      });
    },{id,route});reports.push(row);
  }return reports;
}

export async function negativeCrossings(page,reference){
  return page.evaluate(async E=>{
    const hp=__hp,{setJoystick}=await import('/js/input.js'),add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),unit=a=>mul(a,1/Math.hypot(...a)),mid=P=>P.reduce((a,p)=>add(a,mul(p,1/P.length)),[0,0]);
    const n=unit(sub(E.C1.point,E.G1.point)),rows=[{id:'closed_central_leaves',from:add(E.G1.point,mul(n,-1.4)),to:add(E.G1.point,mul(n,1.4))}];
    for(const id of ['D2','B1']){const P=E[id].poly,c=mid(P),edge=mid([P[0],P[1]]),out=unit(sub(edge,c));rows.push({id,from:add(edge,mul(out,1)),to:add(edge,mul(out,-1))});}
    {const P=E.P1.poly,edge=add(P[1],mul(sub(P[2],P[1]),.92)),out=unit(sub(mid([P[1],P[2]]),mid(P)));rows.push({id:'P1_edge_planter',from:add(edge,mul(out,3)),to:add(edge,mul(out,-.65))});}
    hp._aerialCam=null;const results=[];
    for(const row of rows){hp.teleport(...row.from,0,.15,3);hp.pState.pos.y=2.08;hp.pState.vy=0;const start=performance.now(),d=unit(sub(row.to,row.from));setJoystick(d[0],-d[1]);await new Promise(r=>setTimeout(r,1800));setJoystick(0,0);const p=hp.pState.pos;results.push({...row,end:p.toArray(),distanceToTarget:Math.hypot(p.x-row.to[0],p.z-row.to[1]),ms:performance.now()-start});}
    return {tier:hp.tier,gpu:hp.gpu,results};
  },reference);
}

// First-person camera follows production movement; only the initial spawn is set.
// ffmpeg is optional, so retain a 2 fps JPEG strip when it is unavailable.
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
  for(let i=0;i<54;i++){
    const wait=started+i*500-Date.now();if(wait>0)await page.waitForTimeout(wait);
    const name=String(i).padStart(3,'0')+'.jpg';await page.screenshot({path:path.join(dir,name),type:'jpeg',quality:84});frames.push({file:name,atMs:Date.now()-started});
  }
  const result=await page.evaluate(async()=>{const {setJoystick}=await import('/js/input.js');setJoystick(0,0);return {tier:__hp.tier,gpu:__hp.gpu,...window.__nqcWalk,end:__hp.pState.pos.toArray()};});
  fs.writeFileSync(path.join(dir,'walk.json'),JSON.stringify({format:'2 fps JPEG strip',eyeHeight:1.65,frames,...result},null,2)+'\n');
  const html='<!doctype html><meta charset="utf-8"><title>B2 Đi bộ</title><style>body{margin:0;background:#172a27;color:white;font:18px sans-serif}img{width:100%;max-width:1280px}p{margin:12px}</style><p>B2 • Từ vòm phía nam tới bục chào cờ • 2 ảnh/giây • 13:30</p><img id="f" src="000.jpg"><script>let i=0;setInterval(()=>{document.querySelector("#f").src=String(i++%54).padStart(3,"0")+".jpg"},500)</script>';
  fs.writeFileSync(path.join(dir,'index.html'),html);return result;
}
