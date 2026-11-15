// Evidence helpers use the installed world and its production input interface.
export async function fullWorldRays(page){
  return page.evaluate(async()=>{
    const hp=__hp,T=await import('/lib/three.module.js'),{SITE}=await import('/js/nq/site.js');
    const L=hp.world.lmProc.layout.thptnq.layout,target=new T.Vector3(L.clock.point[0],2+L.clock.centre,L.clock.point[1]);
    const gate=new T.Vector2(SITE.gate.x,SITE.gate.z),toward=new T.Vector2(target.x-gate.x,target.z-gate.y).normalize();
    const points=[gate,...SITE.gateWalkways.map(w=>new T.Vector2(w.x,w.z))].map(p=>p.addScaledVector(toward,2));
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
  });
}

export async function frameMeasure(page){
  return page.evaluate(async()=>{
    const hp=__hp,r=hp.renderer,counter=window.__nqcDraw;
    const frames=await new Promise(resolve=>{const rows=[];let last=counter.calls,at=performance.now();const tick=t=>{rows.push({calls:counter.calls-last,ms:t-at});last=counter.calls;at=t;if(rows.length<32)requestAnimationFrame(tick);else resolve(rows.slice(2));};requestAnimationFrame(tick);});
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
