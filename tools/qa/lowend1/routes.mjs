// Geometry and input come from the running packaged game. Keep the camera proof outside the timed windows.
import path from 'node:path';
export async function runRoutes(page, dir, receipt, checkpoint, reference) {
  receipt.setup = await page.evaluate(async () => {
    const h = __hp, {setJoystick} = await import('/js/input.js');
    const terrace = id => h.world.decks.terraces.find(t => t.id === id);
    const point = (t, u, d) => ({x:t.frame.ox + u*Math.cos(t.frame.th) + d*Math.sin(t.frame.th),
      z:t.frame.oz - u*Math.sin(t.frame.th) + d*Math.cos(t.frame.th)});
    const veranda=terrace('D7_veranda_0'), stair=terrace('D6_stair_lower');
    const strip=(t,start,end,across)=>[point(t,...across(start)),point(t,...across(end))];
    const walks={
      veranda:strip(veranda,15,22,u=>[u,1.05]),
      stair:strip(stair,-.5,7.2,d=>[(stair.u0+stair.u1)/2,d]),
    };
    // Dijkstra over the game's directed vehicle graph, with the signed one-way constraint.
    const {nodes,edges}=h.traffic.graph;
    const near=(x,z)=>nodes.reduce((best,p,i)=>p.out.length&&Math.hypot(p.x-x,p.z-z)<best.d?
      {d:Math.hypot(p.x-x,p.z-z),i}:best,{d:Infinity,i:-1}).i;
    const origin=near(-10.7,75.6),target=near(947.5,1154.9);
    const todo=new Set([origin]), dist=new Map([[origin,0]]), from=new Map();
    while(todo.size){
      const at=[...todo].reduce((a,b)=>dist.get(a)<=dist.get(b)?a:b);
      todo.delete(at);if(at===target)break;
      for(const id of nodes[at].out){
        const e=edges[id>>1], reverse=id%2;
        if(e.oneway && ((e.oneway===1)!==(reverse===0)))continue;
        const next=reverse?e.a:e.b, cost=dist.get(at)+e.L;
        if(cost>=(dist.get(next)??Infinity))continue;
        from.set(next,{at,id});dist.set(next,cost);todo.add(next);
      }
    }
    const route=[];
    for(let at=target;at!==origin;){const prev=from.get(at);if(!prev)throw Error('no road route');route.unshift(prev.id);at=prev.at;}
    const {edgePoint}=await import('/js/roadgraph.js'),routeM=dist.get(target);
    function ridePoint(m) {
      let left=m;
      for(const id of route){
        const e=edges[id>>1];
        if(left<=e.L || id===route.at(-1)){
          const p={};edgePoint(e,id%2,Math.min(left,e.L),p);return p;
        }
        left-=e.L;
      }
    }
    const bike=h.vehicles.find(v=>v.type==='motorbike');
    const placeWalk=name=>{
      const [a,b]=walks[name],yaw=Math.atan2(a.x-b.x,a.z-b.z);
      h.teleport(a.x,a.z,yaw,.12,3);h.pState.pos.y=2.08;h.pState.vy=0;
      setJoystick(0,.8);
    };
    const placeBike=m=>{const p=ridePoint(m);bike.pos.set(p.x,2.11,p.z);bike.heading=Math.atan2(p.tx,p.tz);bike.vel=12;};
    window.lowendRun={h,bike,walks,placeWalk,placeBike,ridePoint,routeM,setJoystick};
    const state=h.nq.state();
    return {event:{active:state.decorOn,phase:state.phase,day:state.day,crowd:state.crowd?.count},spawn:h.pState.pos.toArray(),
      walks,routeM,roadEdges:route.length,roadStart:ridePoint(0),roadEnd:ridePoint(routeM)};
  });
  if(!receipt.setup.event.active || Math.abs(receipt.setup.spawn[0]+233.2)>.5)throw Error('yard/event missing');
  const walking=name=>name==='stair'||name==='veranda';
  receipt.routes={};
  for(const [name,count] of [['yard',48],['veranda',48],['stair',48],['ride',96],['night',48]]){
    receipt.routes[name]=await page.evaluate(({name,count})=>new Promise((resolve,reject)=>{
      const {h,bike,walks,placeWalk,placeBike,ridePoint,routeM,setJoystick}=lowendRun;
      const start=performance.now(),rows=[],offAt=performance.now()+150000;
      let prev=start,at=0;
      if(walks[name])placeWalk(name);
      if(name==='ride'){
        const p=ridePoint(0);h.teleport(p.x,p.z,Math.atan2(-p.tx,-p.tz),.16,7);
        h.mount(bike);placeBike(0);setJoystick(0,1);
      }
      if(name==='night')h.setTime(21/24);
      const first=h.pState.pos.toArray();
      const off=h.hooks.on('rendered',()=>{
        try {
          const now=performance.now(),info=h.renderer.info,mem=h.memdiag.meter;
          rows.push([now-prev,info.render.calls,info.render.triangles,info.memory.textures,info.memory.geometries,
            mem.tex,mem.geo,performance.memory.usedJSHeapSize,h.renderer.getPixelRatio(),h.pState.pos.x,h.pState.pos.y,h.pState.pos.z]);
          prev=now;at++;
          if(at>=count || now>offAt){
            off();setJoystick(0,0);const end=h.pState.pos.toArray();
            if(now>offAt)return reject(Error('route timeout '+name));
            performance.measure('LOWEND1-'+name,{start,end:now});
            resolve({start,endMs:now,first,end,hours:h.dayNight.hours,mounted:h.vehicle()?.type??null,rows});return;
          }
          if(name==='ride')placeBike(routeM*at/(count-1));
          if(walks[name]){
            const dest=walks[name][1],p=h.pState.pos;
            if(Math.hypot(p.x-dest.x,p.z-dest.z)<.21)setJoystick(0,0);
          }
        } catch(e){off();reject(e);}
      });
    }),{name,count});
    const {first,end}=receipt.routes[name];
    if(walking(name) && Math.hypot(end[0]-first[0],end[2]-first[2])<.8)throw Error(name+' walk did not advance');
    if(name==='stair' && end[1]-first[1]<.15)throw Error('D6 stair did not rise');
    if(name==='ride' && Math.hypot(end[0]-receipt.setup.roadEnd.x,end[2]-receipt.setup.roadEnd.z)>5)throw Error('motorbike did not arrive');
    await checkpoint(name);
  }
  if(receipt.run==='1'){
    receipt.cameras={};
    for(const [name,eye,look,hour] of [
      ['yard',[-230,4.4,282],[-264,8,288],13],
      ['arcade',[-245,3.7,258],[-264,4,263],13],
      ['clock-stair',[-265.2,3.7,290],[-273,6.5,291.7],13],
      ['night',[938,5,1143],[956,4,1166],21]]){
      receipt.cameras[name]=await page.evaluate(async({eye,look,hour,projection})=>{
        const h=__hp;h.teleport(eye[0],eye[2],0,.15,4);h.setTime(hour/24);
        const cam=h.camera.clone();cam.position.set(...eye);cam.lookAt(...look);cam.updateMatrixWorld(true);
        // Vehicle FOV settles over several frames. Use the baseline lens for each still.
        if (projection) {
          cam.projectionMatrix.fromArray(projection);
          cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
        } else {
          cam.fov=60; cam.zoom=1; cam.updateProjectionMatrix();
        }
        h._aerialCam=cam;
        await new Promise(r=>{let n=0;const off=h.hooks.on('rendered',()=>{if(++n===8){off();r();}});});
        return {matrix:cam.matrixWorld.toArray(),projection:cam.projectionMatrix.toArray(),hour:h.dayNight.hours,tier:h.tier,gpu:h.gpu};
      },{eye,look,hour,projection:reference?.[name]?.projection});
      await page.screenshot({path:path.join(dir,name+'.jpg'),type:'jpeg',quality:89,scale:'css',timeout:60000});
    }
  }
}

// Additional ordinary-speed check. Change heading and throttle only after mounting.
// Every metre between the two roads goes through the game's vehicle integrator.
export async function nativeRide(page, checkpoint) {
  // This optional drive comes after all timed routes. Keep progress if Chromium disconnects.
  await page.exposeFunction('lowendNativeProgress', checkpoint);
  return page.evaluate(()=>new Promise((resolve,reject)=>{
    const {h,bike,ridePoint,routeM,setJoystick}=lowendRun;
    const points=Array.from({length:Math.ceil(routeM)+1},(_,i)=>ridePoint(Math.min(i,routeM)));
    const offsetPoint=(i,offset)=>({x:points[i].x-points[i].tz*offset,z:points[i].z+points[i].tx*offset});
    const start=offsetPoint(0,1.6),direction=points[0],rows=[];
    h._aerialCam=null;h.setTime(13/24);
    h.teleport(start.x,start.z,Math.atan2(-direction.tx,-direction.tz),.16,7);
    bike.pos.set(start.x,2.11,start.z);bike.heading=Math.atan2(direction.tx,direction.tz);bike.vel=0;
    h.mount(bike);setJoystick(0,1);
    let index=0,lastProgress=performance.now(),last=lastProgress;
    let lane=1.6,lastPlan=-Infinity;
    const began=last;
    let lastReport=began;
    // The centreline can be occupied by a traffic queue. Choose a clear line
    // through the next few metres, then leave all movement and contact to the bike.
    function free(x,y,z) {
      if(!h.world.isFree(x,z,.9))return false;
      const point={x,y,z};
      h.traffic.pushOut(point,.9);
      h.world.decks?.pushOutBelow(point,.9);
      h.world.landmarkCollision?.pushOut(point,.9);
      return Math.hypot(x-point.x,z-point.z)<.025;
    }
    function chooseLane(x,y,z,stalled) {
      const lanes=stalled>1600 ? [0,-2.5,2.5,-5,5,-7,7] : [lane,1.6,0,-1.6,3.4,-3.4,5.2,-5.2];
      for(const offset of lanes){
        const target=offsetPoint(Math.min(index+6,points.length-1),offset);
        const clear=[.2,.45,.7,1].every(t=>free(x+(target.x-x)*t,y,z+(target.z-z)*t));
        if(clear)return offset;
      }
      return Math.floor(stalled/1500)%2 ? -5 : 5;
    }
    const off=h.hooks.on('rendered',()=>{
      try {
        const now=performance.now(),{x,y,z}=bike.pos,stalled=now-lastProgress;
        let nearest=index,best=Infinity;
        for(let i=index;i<=Math.min(index+10,points.length-1);i++){
          const d=Math.hypot(x-points[i].x,z-points[i].z);
          if(d<best){nearest=i;best=d;}
        }
        if(nearest>index){index=nearest;lastProgress=now;}
        rows.push([now-last,x,y,z,bike.vel,index,h.renderer.info.render.calls,h.renderer.info.render.triangles]);last=now;
        if(now-lastReport>=5000){
          lastReport=now;
          const mem=h.memdiag.meter;
          window.lowendNativeProgress({index,elapsedMs:now-began,end:[x,y,z],frames:rows.length,
            heapBytes:performance.memory.usedJSHeapSize,textureBytes:mem.tex,geometryBytes:mem.geo}).catch(()=>{});
        }
        const arrived=index>=points.length-3;
        if(arrived || stalled>25000 || now-began>1200000){
          off();setJoystick(0,0);
          resolve({arrived,reason:arrived?'arrived':stalled>25000?'blocked':'time limit',routeM,index,
            elapsedMs:now-began,start,end:[x,y,z],tier:h.tier,gpu:h.gpu,rows});return;
        }
        if(now-lastPlan>=260){lane=chooseLane(x,y,z,stalled);lastPlan=now;}
        const aim=offsetPoint(Math.min(index+(stalled>1600?2:5),points.length-1),lane);
        bike.heading=Math.atan2(aim.x-x,aim.z-z);
      }catch(error){off();setJoystick(0,0);reject(error);}
    });
  }));
}
