// Native player inputs precede the probe. Only the free camera moves. Keep
// distances from the player and from the inspection origin separately.
export const recordedSpawns = {
  church: {x:-148.7,z:-350.7999999999996},
  market: {x:-1180.335841737531,z:149.50710291948286},
};

export async function probeStoryNpcs(page, origin=null) {
  const camera=await page.evaluate(async origin=>{
    const h=window.__hp,g=window.__i1QAGame,p=g.pState.pos;
    if(g.npcs.npc80)await g.npcs.npc80.ready;
    const snap=g.npc80?.snapshot(),center=origin??{x:p.x,z:p.z};
    const distance=({x,z})=>Math.hypot(x-center.x,z-center.z);
    const nearby=(snap?.states??[]).map((s,i)=>({id:snap.records[i].id,...s,distance:distance(s)}))
      .filter(s=>s.ok!==false&&s.activity!=='sleep'&&s.distance<=150)
      .sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));
    const res=await fetch('/content/v2/npc80/anchors.json');
    if(!res.ok)throw Error('NPC_ANCHORS_UNAVAILABLE');
    const distances=Object.values((await res.json()).points).map(distance);
    const nearestAuthored=Math.min(...distances);
    const fallback=!nearby.length&&(nearestAuthored>150||!snap);
    const guidePoint=g.world.npcSpots.guide;
    let target=nearby[0];
    if(fallback){
      // The V2 guide keeps her identity across the migration, but commutes.
      // Aim at the actor while retaining the same authored 150 m probe in H and FLIP.
      const id=g.npc80?.resolveLegacy('guide')??'guide';
      const slot=snap?.records.findIndex(r=>r.id===id);
      const guide=snap?snap.states[slot]:g.npcs.find(n=>n.data.id===id)?.rig.group.position;
      if(guide&&Number.isFinite(guide.x)&&Number.isFinite(guide.z)&&guide.activity!=='sleep')
        target={id,x:guide.x,z:guide.z};
    }
    const before={player:p.toArray(),camera:h.camera.position.toArray()};
    if(target){
      const y=h.gh(target.x,target.z);
      if(fallback)h.camera.position.set(target.x+2,y+2.5,target.z);
      else h.camera.position.set(target.x+12,y+8,target.z+12);
      h.camera.lookAt(target.x,y+1.5,target.z);h.cine.free();
    }
    const {npcTime}=await import('/js/npc80/schedule.js');
    return {origin:center,before,canonical:npcTime(g),awakeCandidatesWithin150:nearby.length,
      nearestAuthored,authoredWithin150:distances.filter(d=>d<=150).length,
      target:target&&{id:target.id,x:target.x,z:target.z,distance:distance(target)},fallback,
      inspectionCenter:fallback&&guidePoint?{x:guidePoint[0],z:guidePoint[1]}:center,poolReady:snap?.status??'legacy'};
  },origin);
  const observe=({x,z})=>{
    const g=window.__i1QAGame,p=g.pState.pos;
    return g.npcs.map(n=>{
      const o=n.rig.group;let visible=true;
      for(let a=o;a;a=a.parent)visible&&=a.visible;
      return {id:n.npc80Record?.id??n.data.id,visible,position:o.position.toArray(),
        distance:Math.hypot(o.position.x-x,o.position.z-z),playerDistance:Math.hypot(o.position.x-p.x,o.position.z-p.z)};
    });
  };
  // The scheduler selects every 250 ms. Wait for a visible native rig in the
  // inspected radius, even if a rig was already visible at the previous camera.
  const start=Date.now();let all,visible;
  do{
    await page.waitForTimeout(300);all=await page.evaluate(observe,camera.inspectionCenter);
    visible=all.filter(n=>n.visible&&n.distance<=150&&(!camera.fallback||n.id===camera.target?.id));
  }while(camera.target&&!visible.length&&Date.now()-start<20000);
  const after=await page.evaluate(()=>({player:__hp.pState.pos.toArray(),camera:__hp.camera.position.toArray()}));
  const playerUnmoved=Math.hypot(after.player[0]-camera.before.player[0],after.player[2]-camera.before.player[2])<.01;
  const story={all,visibleWithin150:visible.length,visibleNearPlayer:all.filter(n=>n.visible&&n.playerDistance<=150).length,
    inspectionCenter:camera.inspectionCenter,playerUnmoved,pass:!!camera.target&&visible.length>0&&playerUnmoved};
  return {camera:{...camera,after},story};
}
