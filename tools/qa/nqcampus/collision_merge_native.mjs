// NQCOLLIDE4: observations in the running game; movement and actions remain live.
import path from 'node:path';

export async function captureMergeChecks(page,{samples,actPoint,out,save}) {
  const result={};
  const progress=()=>save(result);
  await page.evaluate(()=>{
    const collision=window.__hp.world.landmarkCollision,original=collision.rescue;
    window.__nqCollisionProbe={rescues:0,restore:()=>{collision.rescue=original;}};
    collision.rescue=(...args)=>{const yes=original(...args);if(yes)window.__nqCollisionProbe.rescues++;return yes;};
  });
  try{
    await page.waitForFunction(()=>window.__hp.world.placeSigns?.audit?.some(r=>r.id==='thptnq'),null,{timeout:120000});
    result.signs=await page.evaluate(async()=>{
      const h=window.__hp,{pushFromSignPosts}=await import('/js/lm/place_signs.js'),collision=h.world.landmarkCollision;
      const signs=h.world.placeSigns,index=signs.audit.findIndex(q=>q.id==='thptnq'),row=signs.audit[index];
      const m=new h.THREE.Matrix4();signs.mesh.updateMatrixWorld(true);signs.mesh.getMatrixAt(index,m);m.premultiply(signs.mesh.matrixWorld);
      function scan(geometry,matrix,indices){
        const vertices=geometry.getAttribute('position'),index=geometry.index,failed=[];let count=0;
        const at=i=>new h.THREE.Vector3().fromBufferAttribute(vertices,index?index.getX(i):i).applyMatrix4(matrix);
        for(const i of indices){
          const a=at(i),b=at(i+1),c=at(i+2),n=Math.max(1,Math.ceil(Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))/.1));
          for(let u=0;u<=n;u++)for(let v=0;v<=n-u;v++){
            const p=a.clone().multiplyScalar(1-(u+v)/n).addScaledVector(b,u/n).addScaledVector(c,v/n);count++;
            const hits=collision.hits(p,0);if(hits.length&&failed.length<20)failed.push({x:p.x,y:p.y,z:p.z,solids:hits.map(q=>q.id)});
          }
        }
        return {samples:count,failed,pass:failed.length===0};
      }
      const landmark=scan(signs.mesh.geometry,m,Array.from({length:(signs.mesh.geometry.index?.count??signs.mesh.geometry.attributes.position.count)/3},(_,i)=>i*3));
      const mesh=h.scene.getObjectByName('nq_door_signs');mesh.updateMatrixWorld(true);
      // Each door contributes plaque, leaf and mat; measure the plaque itself.
      const plaques=scan(mesh.geometry,mesh.matrixWorld,[0,3,18,21]);
      const points=h.world.decks.terraces.flatMap(t=>t.playerSafePoints??[]),failed=[];
      for(const p of points){const q={...p};pushFromSignPosts(q,signs.audit,.45);if(Math.hypot(q.x-p.x,q.z-p.z)>1e-7)failed.push({start:p,end:q});}
      return {landmark:{id:row.id,position:row.position,y:row.y,...landmark},plaques,safePoints:{count:points.length,failed},pass:landmark.pass&&plaques.pass&&points.length===597&&failed.length===0};
    });progress();

    result.acts={point:actPoint,rows:[],pass:false};
    for(const [phase,clock] of [['flag',0],['show',9*60000]]){
      await page.evaluate(({point,clock})=>{
        window.__nqCollisionClock=clock;const h=window.__hp,p=point.start;
        h.teleport(p.x,p.z,point.cameraYaw,.25,4);h.pState.pos.y=p.y;h.pState.vy=0;
      },{point:actPoint,clock});
      await page.waitForFunction(phase=>window.__hp.nq.state().phase===phase,phase,{timeout:10000});
      const before=await page.evaluate(()=>({rescues:window.__nqCollisionProbe.rescues,claps:window.__hp.nq.state().yardActs.claps}));
      await page.keyboard.press('KeyN');
      const measurement=page.evaluate(async({phase,before})=>{
        const h=window.__hp,ids=new Set();let frames=0;
        await new Promise(resolve=>{function tick(){ids.add(h.player.emoteId?.());if(++frames===200)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});
        const state=h.nq.state().yardActs,end={x:h.pState.pos.x,y:h.pState.pos.y,z:h.pState.pos.z},rescues=window.__nqCollisionProbe.rescues-before.rescues;
        return {phase,frames,ids:[...ids],state,end,rescues,saluteBit:h.pState.nqSalute,pass:rescues===0&&(phase==='flag'?state.saluting&&h.pState.nqSalute&&ids.has(-1):state.claps===before.claps+1&&ids.has(3))};
      },{phase,before});
      await page.waitForTimeout(700);await page.screenshot({path:path.join(out,'wall-'+phase+'.png'),timeout:30000});
      result.acts.rows.push(await measurement);progress();
    }
    result.acts.pass=result.acts.rows.every(q=>q.pass);

    result.idle={rows:[],pass:false};
    for(const q of samples){
      const row=await page.evaluate(async q=>{
        const h=window.__hp,p=q.start;h.teleport(p.x,p.z,0,.25,4);h.pState.pos.y=p.y;h.pState.vy=0;
        const before=window.__nqCollisionProbe.rescues;let frames=0,maxDrift=0;
        await new Promise(resolve=>{function tick(){maxDrift=Math.max(maxDrift,Math.hypot(h.pState.pos.x-p.x,h.pState.pos.y-p.y,h.pState.pos.z-p.z));if(++frames===200)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});
        const end={x:h.pState.pos.x,y:h.pState.pos.y,z:h.pState.pos.z},rescues=window.__nqCollisionProbe.rescues-before;
        return {...q,frames,end,maxDrift,rescues,pass:rescues===0&&maxDrift<.01};
      },q);
      result.idle.rows.push(row);progress();
    }
    result.idle.pass=result.idle.rows.length===80&&result.idle.rows.every(q=>q.pass);

    result.exits=[];
    for(const id of ['L1','L2']){
      const start=await page.evaluate(async id=>{
        const {SITE}=await import('/js/nq/site.js'),a=SITE.doors[id],yaw=a.yaw*Math.PI/180,p={x:a.x+Math.sin(yaw)*.7,z:a.z+Math.cos(yaw)*.7,y:id==='L2'?6.13:2.08};
        const h=window.__hp;h.teleport(p.x,p.z,yaw,.25,4);h.pState.pos.y=p.y;h.pState.vy=0;return p;
      },id);
      await page.waitForTimeout(600);await page.keyboard.press('KeyE');
      await page.waitForFunction(()=>window.__hp.nq.state().indoor,null,{timeout:12000});
      const before=await page.evaluate(()=>window.__nqCollisionProbe.rescues);
      await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__hp.nq.state().indoor,null,{timeout:12000});
      const row=await page.evaluate(async({id,start,before})=>{
        const h=window.__hp,landing={x:h.pState.pos.x,y:h.pState.pos.y,z:h.pState.pos.z};
        const landingLegal=!h.world.landmarkCollision.hits(landing,.45).length&&Math.abs(landing.y-start.y)<.1;
        let frames=0;await new Promise(resolve=>{function tick(){if(++frames===200)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});
        const end={x:h.pState.pos.x,y:h.pState.pos.y,z:h.pState.pos.z},rescues=window.__nqCollisionProbe.rescues-before;
        // Live actors may push a legal ground-floor exit during the observation.
        // Certify landing and final legality, floor preservation and no rescue.
        return {id,start,landing,landingLegal,end,frames,rescues,pass:landingLegal&&rescues===0&&!h.world.landmarkCollision.hits(end,.45).length&&Math.abs(end.y-start.y)<.1};
      },{id,start,before});result.exits.push(row);progress();
    }
    return result;
  }finally{await page.evaluate(()=>{window.__nqCollisionProbe.restore();delete window.__nqCollisionProbe;});}
}
