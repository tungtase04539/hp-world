// Each image uses the live scene, production resolution/AA and the normal post chain.
import fs from 'node:fs';
import path from 'node:path';
export async function stills(page,dir,desktop,only) {
  await page.waitForFunction(()=>__hp.world.placeSigns?.audit.length===29);
  await page.evaluate(()=>Promise.all([document.fonts.ready,__hp.world.placeSigns.ready]));
  const cameras=await page.evaluate(async({geometryViews,desktop})=>{
    const h=__hp,L=h.world.lmProc.layout.thptnq.layout,C=L.clock;
    const gate=L.gate.point;
    const direction=(a,b)=>{const dx=a[0]-b[0],dz=a[1]-b[1],d=Math.hypot(dx,dz);return [dx/d,dz/d];};
    const [nx,nz]=direction(gate,C.point);
    const sign=h.world.placeSigns.audit.find(s=>s.id==='opera'),[sx,sz]=sign.position,[fx,fz]=sign.normal;
    const terrace=h.world.decks.terraces.find(t=>t.id==='D7_veranda_0').frame;
    const veranda=(u,d,y)=>[terrace.ox+u*Math.cos(terrace.th)+d*Math.sin(terrace.th),y,
      terrace.oz-u*Math.sin(terrace.th)+d*Math.cos(terrace.th)];
    // First paired street lamp on the Tam Bac embankment, surveyed from the
    // packaged globe mesh before static batching (arm centre and street tangent).
    const mx=-1156.0524,mz=369.0833,tx=.9953,tz=-.09697;
    const {lakeSD}=await import('/js/terrain.js');
    const land=lakeSD(mx-tz*2,mz+tx*2)>lakeSD(mx+tz*2,mz-tx*2)?1:-1;
    const extra=[];
    if(geometryViews){
      // Select an actual replaced paver near the theatre. Look over its joint
      // toward the kerb so order, normals and texture coordinates contribute.
      const strip=h.scene.getObjectByName('centralstrip_paving'),p=strip.geometry.attributes.position;
      let dist=Infinity,point;
      for(let i=0;i+2<p.count;i+=3){
        const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
        const score=(x-12)**2+(z-60)**2;
        if(score<dist){dist=score;point=[x,p.getY(i),z];}
      }
      const [x,y,z]=point;
      extra.push(['paving',[x+2.9,y+2.2,z+3.1],[x,y+.35,z],13],
        ['sign',[sx+fx*3.5,sign.y+2.1,sz+fz*3.5],[sx,sign.y+1.65,sz],13]);
    }
    // The higher view is on the gate approach, clear of passing street traffic.
    const gateDistance=desktop?13:8,gateHeight=desktop?4.05:6.4;
    return [
      ...extra,
      ['gate',[gate[0]+nx*gateDistance,gateHeight,gate[1]+nz*gateDistance],[gate[0],4.4,gate[1]],13],
      ['clock',[C.point[0]+nx*22,4.8,C.point[1]+nz*22],[C.point[0],2+C.centre-2,C.point[1]],13],
      ['yard',[-230,4.4,282],[-264,8,288],13],
      ['veranda',veranda(21,1.05,3.58),veranda(10,.68,3.65),13],
      ['centre',[sx+fx*5+fz*1.1,4.5,sz+fz*5-fx*1.1],[sx,4.4,sz],13],
      ['night',[mx+tx*6-tz*land*1.5,4.05,mz+tz*6+tx*land*1.5],[mx-tx*2,4.85,mz-tz*2],21],
    ];
  },{geometryViews:!!only?.some(id=>id==='paving'||id==='sign'),desktop});
  const results={};
  for(const [id,eye,look,hour] of cameras){
    if(only ? !only.includes(id) : desktop&&!['gate','centre','night'].includes(id))continue;
    await page.evaluate(({eye,look,hour})=>{
      const h=__hp;
      h.teleport(eye[0],eye[2],0,.15,4);
      h.setTime(hour/24);
      const c=h.camera.clone();
      c.position.set(...eye);c.lookAt(...look);c.fov=60;c.zoom=1;c.updateProjectionMatrix();c.updateMatrixWorld(true);
      h._aerialCam=c;
    },{eye,look,hour});
    const photo=await page.evaluate(async({eye,look,hour,desktop})=>{
      const h=__hp,r=h.renderer,c=h._aerialCam,frame=()=>new Promise(resolve=>{const off=h.hooks.on('rendered',()=>{off();resolve(performance.now());});});
      for(let i=0;i<28;i++)await frame();
      const {assetsBusy}=await import('/js/assets.js'), deadline=performance.now()+60000;
      while(assetsBusy() && performance.now()<deadline)await frame();
      await document.fonts.ready;
      const times=[];
      for(let i=0;i<33;i++)times.push(await frame());
      const intervals=times.slice(1).map((t,i)=>t-times[i]);
      const {WEATHER_SURFACE_U}=await import('/js/weather.js');
      const now=performance.now.bind(performance);
      try{
        if(desktop)Object.defineProperty(performance,'now',{configurable:true,value:()=>123456});
        h.setTime(hour/24);
        h.dayNight.update(100,h.pState.pos,c);h.dayNight.bakeEnv();h.world.updateDynMatrices();
        if(desktop)WEATHER_SURFACE_U.time.value=0;
        const render=()=>{r.shadowMap.needsUpdate=true;if(h.post.composer){h.post.scenePass.camera=c;h.post.composer.render(0);}else r.render(h.scene,c);};
        render();render();
        const png=r.domElement.toDataURL('image/png').split(',')[1];
        const tex=h.memdiag?.meter.tex ?? null;
        return {png,eye,look,hour,tier:h.tier,gpu:h.gpu,tex,intervals,pixelRatio:r.getPixelRatio(),
          size:[r.domElement.width,r.domElement.height],matrix:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray(),
          placeSigns:h.world.placeSigns.audit.length,event:h.nq.state().phase};
      }finally{if(desktop)Object.defineProperty(performance,'now',{configurable:true,value:now});}
    },{eye,look,hour,desktop});
    const {png,...meta}=photo;fs.writeFileSync(path.join(dir,id+'.png'),Buffer.from(png,'base64'));
    results[id]=meta;
  }
  return results;
}
