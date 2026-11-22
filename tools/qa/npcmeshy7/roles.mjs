import fs from 'node:fs';
import path from 'node:path';
export async function captureRoles(pg,tier,out,only){
  const shots=[];
  await pg.evaluate(()=>{
    const h=__hp,T=h.THREE;
    window.shotCamera=(position,yaw,distance=3.3,focus=.86)=>{
      const p=new T.Vector3().fromArray(position);
      const eye=p.clone().add(new T.Vector3(Math.sin(yaw)*distance,1.34,Math.cos(yaw)*distance));
      if(!h.interior?.active)h.teleport(eye.x+Math.sin(yaw)*2,eye.z+Math.cos(yaw)*2,yaw,0,.1);
      const c=new T.PerspectiveCamera(43,h.camera.aspect,.08,6000);
      c.position.copy(eye);c.lookAt(p.x,p.y+focus,p.z);c.updateMatrixWorld(true);
      h._aerialCam=c;h.camera.position.copy(c.position);h.camera.quaternion.copy(c.quaternion);h.camera.updateMatrixWorld(true);return c;
    };
    window.roleNodes=(kind)=>{
      let group,actor;
      const fromRoot=(r,n)=>r?.getObjectByName(n);
      if(kind==='tea'||kind==='cafe'||kind==='court'){
        const site=kind==='tea'?'opera-tea':kind==='cafe'?'tambac-tea':'shuttle-opera';
        group=fromRoot(h.scene,'life_'+site);actor=fromRoot(group,'cast:'+({tea:'P9',cafe:'P10',court:'P13'}[kind]));
      }else if(kind==='kite'){group=fromRoot(h.scene,'resident:P12');actor=fromRoot(group,'cast:P12');}
      else if(kind==='fish'||kind==='dock'){
        const site=kind==='fish'?'fish-stall':'pier';
        const row=h.npc4.actors.find(a=>a.castSite===site&&(kind!=='fish'||a===h.npc4.actors.filter(b=>b.castSite===site)[1]));
        return row?{point:[row.x,row.y,row.z],yaw:row.yaw,actor:row.model?.visible?row.model:null}:null;
      }else if(kind==='guard'){group=fromRoot(h.scene,'nq_teacher:nq_t04');actor=fromRoot(group,'cast:P15:guard');}
      else if(kind==='teacher'){group=fromRoot(window.castRoom??h.scene,'nq_teacher:nq_t02');actor=fromRoot(group,'cast:P15');}
      else if(kind==='shop'){window.castRoom?.traverse(o=>{if(o.userData.shopkeeper)group=o;});actor=fromRoot(group,'cast:P15');}
      if(!group)return null;
      const target=actor??group,pos=target.getWorldPosition(new T.Vector3()),forward=new T.Vector3(0,0,1).applyQuaternion(target.getWorldQuaternion(new T.Quaternion()));
      // Use the seated holder's floor as the frame origin.
      if(kind==='tea'||kind==='cafe'){pos.y=group.getWorldPosition(new T.Vector3()).y;}
      if(!actor&&['tea','cafe','court'].includes(kind)){
        const seat=kind==='court'?'resident:P13':kind==='tea'?'resident:P9':'resident:P10',r=group.getObjectByName(seat);
        if(r){const wp=r.getWorldPosition(new T.Vector3());pos.x=wp.x;pos.z=wp.z;forward.set(0,0,1).applyQuaternion(r.getWorldQuaternion(new T.Quaternion()));}
      }
      return {point:pos.toArray(),yaw:Math.atan2(forward.x,forward.z),actor};
    };
  });
  for(const kind of only??(tier===3?['tea','cafe','fish','kite','court','dock','guard','teacher','shop']:['fish','kite'])){
    try{
      if(kind==='guard'||kind==='teacher'){await pg.waitForFunction(()=>__hp.nq,null,{timeout:60000});await pg.evaluate(()=>__hp.nq.ready);}
      if(kind==='teacher'||kind==='shop'){
        await pg.evaluate(async kind=>{
          const h=__hp;h._aerialCam=null;window.castRoom=null;window.castPortrait=null;
          const previous=h.renderer.render;
          window.restoreRoomHook=()=>{h.renderer.render=previous;};
          h.renderer.render=function(s,c,...rest){
            if(s.isScene&&s!==h.scene&&(s.getObjectByName(kind==='shop'?'resident:P15':'nq_teacher:nq_t02'))){
              window.castRoom=s;if(window.castPortrait)c=window.castPortrait;
            }
            return previous.call(this,s,c,...rest);
          };
          if(kind==='teacher'){await h.nq.qa.enter('nq_truyen_thong');}
          else{const places=h.interior.places;const p=places.find(x=>x.kind==='shop')??places.find(x=>x.kind==='mall');if(!p)throw Error('Shop entrance unavailable');h.teleport(p.x,p.z);await h.interior.enter(p);}
        },kind);
      }else{
        await pg.waitForFunction(kind=>window.roleNodes(kind),kind,{timeout:45000});
        await pg.evaluate(kind=>{const s=roleNodes(kind);shotCamera(s.point,s.yaw+.26,kind==='fish'?5.1:3.1,kind==='tea'||kind==='cafe'?.68:.83);},kind);
      }
      await pg.waitForFunction(kind=>{const a=window.roleNodes(kind)?.actor;return a&&a.getObjectByProperty('isSkinnedMesh',true);},kind,{timeout:60000});
      const info=await pg.evaluate(kind=>{
        const s=roleNodes(kind),h=__hp;
        const yaw=kind==='dock'?-1.22:kind==='fish'?.18:kind==='court'?-.25:kind==='kite'?.48:kind==='shop'?-.52:s.yaw+.20;
        const c=shotCamera(s.point,yaw,kind==='dock'?5.4:kind==='fish'?4.6:kind==='kite'?4.4:kind==='shop'?3.5:3.05,['tea','cafe','fish'].includes(kind)?.64:kind==='kite'?1.32:.86);
        if(kind==='teacher'||kind==='shop')window.castPortrait=c;
        let triangles=0,mesh='';s.actor.traverse(o=>{if(o.isSkinnedMesh){triangles+=(o.geometry.index?.count??0)/3;mesh=o.name;}});
        return {kind,point:s.point,yaw,triangles,mesh,role:s.actor.name,cell:h.nq?.state?.().cell??null,place:h.interior.snapshot?.place?.id??null};
      },kind);
      if(kind==='kite'){
        const floor=await pg.evaluate(()=>{
          const h=__hp,T=h.THREE,{point,actor}=roleNodes('kite'),[x,y,z]=point;
          const ray=new T.Raycaster(new T.Vector3(x+.18,y+.65,z-.13),new T.Vector3(0,-1,0),0,1.3);
          const candidates=[];h.scene.traverseVisible(o=>{if(o.isMesh&&!o.isSkinnedMesh)candidates.push(o);});
          const hits=ray.intersectObjects(candidates,false).filter(hit=>{
            for(let n=hit.object;n;n=n.parent)if(!n.visible||n===actor||n.isSkinnedMesh)return false;
            return true;
          });
          const box=new T.Box3().setFromObject(actor,true);
          return {point,min:box.min.toArray(),max:box.max.toArray(),hits:hits.slice(0,12).map(hit=>[hit.object.name,hit.point.y,hit.face?.normal.y])};
        });
        fs.writeFileSync(path.join(out,'field-t'+tier+'.json'),JSON.stringify(floor,null,2));
      }
      await pg.waitForTimeout(800);
      const file='t'+tier+'-'+kind+'.jpg';await pg.screenshot({path:path.join(out,file),type:'jpeg',quality:92,timeout:60000});
      shots.push({...info,file});console.log('shot',tier,kind,info.role);
    }catch(e){shots.push({kind,error:e.message});console.error('shot-error',tier,kind,e.message);}
    finally{
      if(kind==='teacher'||kind==='shop')await pg.evaluate(async kind=>{window.restoreRoomHook?.();window.restoreRoomHook=null;window.castRoom=null;window.castPortrait=null;__hp._aerialCam=null;if(kind==='teacher'&&__hp.nq?.state().indoor)await __hp.nq.qa.leave();else if(kind==='shop'&&__hp.interior.active)await __hp.interior.leave();},kind);
      if(!only)fs.writeFileSync(path.join(out,'shots-t'+tier+'.json'),JSON.stringify(shots,null,2));
    }
  }
  const missing=shots.filter(s=>s.error);
  if(missing.length)throw Error('Failed role captures: '+missing.map(s=>s.kind).join(', '));
  return shots;
}

export async function sampleCrossing(pg,tier,out){
  const distances=tier===3?[40,54,58,61,54,47]:[30,44,48,51,44,37];
  const results=[];
  await pg.evaluate(()=>{
    window.castCrossingState=()=>{
      const h=__hp,a=h.npc4.actors.filter(a=>a.castSite==='fish-stall')[1],far=h.scene.getObjectByName('npc4_impostor');
      const m=new h.THREE.Matrix4(),p=new h.THREE.Vector3();let atlas=null;
      for(let i=0;i<far.count;i++){
        far.getMatrixAt(i,m);p.setFromMatrixPosition(m);
        if(Math.hypot(p.x-a.x,p.z-a.z)<.05){
          const cell=far.geometry.getAttribute('aNpcAtlasCell');
          atlas={cell:[cell.getX(i),cell.getY(i)],coverage:far.geometry.getAttribute('aNpcAtlasAlpha').getX(i)};break;
        }
      }
      return {actual:a.camDist,lod:a.lod,mesh:a.model?.visible?a.meshWeight:0,atlas};
    };
  });
  for(const distance of distances){
    const frames=await pg.evaluate(async distance=>{
      const s=window.roleNodes('fish');window.shotCamera(s.point,.18,distance,.64);
      const rows=[],start=performance.now();
      for(let i=0;i<10;i++){await new Promise(requestAnimationFrame);const v=window.castCrossingState();rows.push([performance.now()-start,v.mesh,v.atlas?.coverage??0]);}
      return rows;
    },distance);
    await pg.waitForTimeout(350);
    results.push({requested:distance,...await pg.evaluate(()=>window.castCrossingState()),frames});
  }
  fs.writeFileSync(path.join(out,'lod-t'+tier+'.json'),JSON.stringify(results,null,2)+'\n');
  const outward=results[3],inward=results.at(-1);
  if(outward.lod!=='far'||outward.atlas?.cell[1]!==13||inward.lod!=='mid')throw Error('Unexpected P11 band or atlas identity');
  for(const sample of [outward,inward]){
    if(!sample.frames.some(([,mesh,atlas])=>mesh>0&&mesh<1&&atlas>0&&atlas<1))throw Error('Missing transition overlap');
    if(sample.frames.some(([,mesh,atlas])=>Math.abs(mesh+atlas-1)>.001))throw Error('Incomplete transition coverage');
  }
  return results;
}

export async function checkMarketStalls(page){
  return page.evaluate(async()=>{
    const {createChosatScene}=await import('/js/interior/special/chosat.js');
    const {V2_CLOCK_EPOCH_MS,GAME_DAY_S}=await import('/js/shared/v2/clock.js');
    const {castResidency}=await import('/js/cast/skin.js');
    const refs=()=>castResidency().filter(s=>s.url.endsWith('/npc4_P11_l0_f0.glb')).reduce((n,s)=>n+s.refs,0);
    const view=createChosatScene({tier:__hp.tier,cell:'chosat_1A',now:V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3});
    try{
      const cell=view.current.group,batch=cell.getObjectByName('d3:b:matte'),initial=batch.count;
      const sellers=view.stats().npcSellers,deadline=performance.now()+45000;
      let skins=0;
      while(performance.now()<deadline){
        const root=cell.getObjectByName('shop-residents');
        if(root?.visible){
          skins=root.children.filter(person=>person.getObjectByProperty('isSkinnedMesh',true)).length;
          if(skins===sellers)break;
        }
        await new Promise(requestAnimationFrame);
      }
      const removedBoxes=initial-batch.count,liveRefs=refs();
      view.dispose();
      const releasedRefs=liveRefs-refs();
      if(!sellers||skins!==sellers||removedBoxes!==3*sellers||releasedRefs!==sellers)throw Error('Market sellers failed '+JSON.stringify({sellers,skins,removedBoxes,releasedRefs}));
      return {sellers,skins,removedBoxes,releasedRefs};
    }finally{view.dispose();}
  });
}
