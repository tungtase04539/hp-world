await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {SITE}=await import('../js/nq/site.js');
const {NQ_PLAN}=await import('../js/lm/thptnq_plan.js');
const {createYardDecor}=await import('../js/nq/yard/decor.js');
const {createThcsTribute}=await import('../js/schools/thcsnq_tribute.js').catch(error=>{
  if(error.code==='ERR_MODULE_NOT_FOUND'&&error.message.includes('js/schools/thcsnq_tribute.js'))return {};
  throw error;
});
const {createDecorLayer}=await import('../js/schools/decor.js');
const {contentTable}=await import('../js/shared/ui_text.js');
const {createTributeFace}=await import('../js/nq/tex/banner.js');
const {schoolSnapshot,featurePositions}=await import('../tools/qa/thcsnq2.mjs');
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const canvas=()=>document.createElement('canvas');
const bounds=points=>({lo:[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))),hi:[0,1,2].map(i=>Math.max(...points.map(p=>p[i])))});
function actualPanels(mesh){
  const pos=mesh.geometry.attributes.position,result=[];let offset=0;
  for(const p of mesh.userData.tributePanels){
    const a=p.spot.yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a),points=[];
    for(let i=offset;i<offset+6;i++){
      const x=pos.getX(i)-p.spot.x,z=pos.getZ(i)-p.spot.z;
      points.push([x*c-z*s,pos.getY(i)-p.spot.y,x*s+z*c]);
    }
    result.push({...p,...bounds(points)});
    offset+=p.variant?24:6;
    if(p.variant==='thcs-b-top'&&pos.count>144)offset+=48;
  }
  return result;
}
test('NQTRIBUTE1 THPT real quads clear the stage, two pier pairs, arch and school name boards',()=>{
  const api=createYardDecor({tier:3,site:SITE,canvas,lang:'vi'});api.update(true);
  try{
    const stage=api.group.getObjectByName('nq_tribute_stage'),gates=api.group.getObjectByName('nq_tribute_gates');assert.ok(stage&&gates);
    const st=actualPanels(stage)[0];assert.ok(Math.abs(st.hi[0]-st.lo[0]-6)<.0001);assert.ok(Math.abs(st.hi[1]-st.lo[1]-3)<.0001);
    const solid=api.group.getObjectByName('nq_yard_solids').geometry.attributes.position;
    const angle=st.spot.yaw*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),frame=[];
    // The eight permanent photo-frame boxes precede the stage backing/frame.
    for(const index of [9,10,11]){
      const points=Array.from({length:36},(_,j)=>{
        const i=index*36+j,x=solid.getX(i)-st.spot.x,z=solid.getZ(i)-st.spot.z;
        return [x*c-z*s,solid.getY(i)-st.spot.y,x*s+z*c];
      });frame.push(bounds(points));
    }
    assert.ok(frame[0].hi[0]<=st.lo[0]+.0001&&frame[1].lo[0]>=st.hi[0]-.0001,'gold posts expose the full artwork width');
    assert.ok(frame[2].lo[1]>=st.hi[1]-.0001,'upper frame never covers the face');
    const panelRows=actualPanels(gates);assert.equal(panelRows.length,5);
    const main=NQ_PLAN.elements.G1,side=NQ_PLAN.elements.G2;
    // These elevations are extracted from the actual permanent sign quad/card.
    const mainBottom=Number(source('js/lm/thptnq_campus.js').match(/B\.quad\(\[7\.5,([\d.]+),-\.525\]/)[1]);
    const sideBottom=Number(source('js/lm/thptnq_detail.js').match(/streetGate\.L\/2,([\d.]+),5\.4/)[1]);
    const sideDepth=Number(source('js/lm/thptnq_campus.js').match(/portal\(8\.54,g2\.eave,\{[^}]+\},([\d.]+)\)/)[1]);
    for(const p of panelRows){
      const eps=.0001;
      if(p.variant==='main-top'){
        assert.ok(p.hi[1]<mainBottom&&p.lo[1]>main.archCrown&&p.lo[1]>=2.4);
        assert.ok(p.lo[0]>=-main.passage/2&&p.hi[0]<=main.passage/2);
      }else if(p.variant.startsWith('main-')){
        const centre=Math.sign(p.centre[0])*(main.passage+main.pierWidth)/2;
        assert.ok(p.lo[0]>=centre-main.pierWidth/2-eps&&p.hi[0]<=centre+main.pierWidth/2+eps);
        assert.ok(p.lo[1]>.66&&p.hi[1]<3.02);assert.ok(p.lo[2]>.585);
      }else{
        assert.ok(p.hi[1]<sideBottom);assert.ok(Math.abs(p.centre[0])-p.size[0]/2>side.passage/2);
        assert.ok(Math.abs(p.centre[0])+p.size[0]/2<(side.frame.u1-side.frame.u0)/2);
        assert.ok(p.lo[2]>=sideDepth+.025,'side cloth clears the actual portal face, not only its narrower collider');
      }
      assert.equal(p.spot.y,SITE.groundY,'gate mounts use pavement, without the yard prop lift');
    }
    assert.deepEqual(api.colliders().map(p=>p.kind),['photo_frame','stall_a','stall_b','board']);
    api.update(false);assert.equal(stage.visible,false);assert.equal(gates.visible,false);assert.deepEqual(api.colliders().map(p=>p.kind),['photo_frame']);
  }finally{api.dispose();}
});
test('NQTRIBUTE1 THCS quads fit actual indexed piers and beams, including gate B with its centre support',async()=>{
  assert.equal(typeof createThcsTribute,'function','both THCS gates need the dedicated tribute layer');
  const a=await schoolSnapshot(),before=JSON.stringify([a.pend.solids,a.pend.colliders]);
  const api=createThcsTribute({tier:3,gates:a.info.gates,groundY:a.k.F.y0,createCanvas:canvas,now:()=>Date.parse('2026-11-19T10:00:00+07:00')});
  try{
    const mesh=api.group.children[0],panels=actualPanels(mesh);assert.equal(panels.length,6);assert.equal(api.group.visible,true);
    for(const p of panels){
      const gate=p.variant.startsWith('thcs-a')?'g1':'g2',offset=gate==='g1'?0:-15.5;
      const sign=bounds(featurePositions(a,a.info.features.find(f=>f.kind===gate+'-sign')));
      assert.ok(p.hi[1]<sign.lo[1]);
      if(p.variant.endsWith('top')){
        assert.ok(p.lo[1]>=2.4);
        const x=gate==='g1'?2.9:4.65;
        const pierAt=dx=>{
          const vertices=featurePositions(a,a.info.features.find(f=>f.kind===gate+'-pier'&&Math.abs(f.x-(offset+dx))<.01)),slice=[];
          // Measure the shaft at banner height; the wider cap is above the cloth.
          for(let i=0;i<vertices.length;i+=3){
            const triangle=vertices.slice(i,i+3),ys=triangle.map(v=>v[1]);
            if(Math.min(...ys)<=p.centre[1]&&Math.max(...ys)>=p.centre[1])slice.push(...triangle);
          }
          return bounds(slice);
        };
        const left=pierAt(-x),right=pierAt(x);
        assert.ok(p.lo[0]+offset>=left.lo[0]&&p.hi[0]+offset<=right.hi[0],'banner ends stay between real outer pier edges');
        if(gate==='g2'){
          assert.ok(p.lo[1]>=3.6);assert.ok(p.hi[1]<4.48);
          assert.ok(p.lo[0]+offset>left.hi[0]&&p.hi[0]+offset<right.lo[0],'gate B suspends within the opening');
          const centre=a.info.features.find(f=>f.kind==='g2-pier'&&Math.abs(f.x-(-15.5+1.35))<.01);
          if(centre)assert.ok(p.lo[2]>bounds(featurePositions(a,centre)).hi[2], 'front of the existing central pier; beam suspension also works after NQTAIL1 removes it');
        }else assert.ok(p.lo[1]>=4.49&&p.hi[1]<=5.33);
      }else{
        const pier=a.info.features.find(f=>f.kind===gate+'-pier'&&Math.abs(f.x-(offset+p.centre[0]))<.01);assert.ok(pier);
        const box=bounds(featurePositions(a,pier));
        assert.ok(p.lo[0]+offset>=box.lo[0]-.001&&p.hi[0]+offset<=box.hi[0]+.001);
        assert.ok(p.lo[1]>box.lo[1]&&p.hi[1]<box.hi[1]);
      }
    }
    assert.equal(JSON.stringify([a.pend.solids,a.pend.colliders]),before,'event dressing adds no collisions');
  }finally{api.dispose();}
});
test('NQTRIBUTE1 same calendar/flag, locale repaint, bounded textures and lifecycle at tiers 1 and 3',async()=>{
  assert.equal(typeof createThcsTribute,'function','THCS tribute must share the event calendar');
  const gates=[{id:'G1',center:[0,0],yaw:0},{id:'G2',center:[15.5,0],yaw:0}];
  for(const tier of [1,3]){
    let time=Date.parse('2026-11-12T23:59:59+07:00');
    const doc={documentElement:{lang:'vi'},addEventListener(){},removeEventListener(){}};
    const thcs=createThcsTribute({tier,gates,groundY:2,createCanvas:canvas,doc,now:()=>time});
    const yard=createYardDecor({tier,site:SITE,canvas,lang:'vi'});yard.update(true);
    try{
      assert.equal(thcs.group.visible,false);time+=120000;thcs.tick();assert.equal(thcs.group.visible,true);
      const map=thcs.group.children[0].material.map,version=map.version;doc.documentElement.lang='en';thcs.tick();assert.ok(map.version>version);assert.equal(thcs.group.children[0].material.map,map);
      const en=map.version;doc.documentElement.lang='vi';thcs.tick();assert.ok(map.version>en);
      const faces=['nq_tribute_stage','nq_tribute_gates'].map(n=>yard.group.getObjectByName(n));
      const bytes=faces.reduce((n,f)=>n+f.material.map.image.width*f.material.map.image.height*4,0);
      assert.ok(bytes<=(tier===1?1.4:6.2)*1048576);assert.ok(thcs.stats().textureBytes<=(tier===1?.65:2.6)*1048576);
      assert.equal(faces.length,2);assert.equal(thcs.stats().calls,1);assert.ok(faces.every(f=>!f.material.map.generateMipmaps));
      thcs.setOn(false);assert.equal(thcs.group.visible,false);thcs.setOn(true);
      time=Date.parse('2026-11-22T00:00:01+07:00');thcs.tick();assert.equal(thcs.group.visible,false);
    }finally{yard.dispose();thcs.dispose();thcs.dispose();}
    const off=createThcsTribute({tier,gates,groundY:2,createCanvas:canvas,search:'?nq2011=0',now:()=>Date.parse('2026-11-19')});
    assert.equal(off.group.visible,false);off.dispose();
  }
  const listeners=new Set(),fonts={load(){throw Error('missing font');},addEventListener:(_,fn)=>listeners.add(fn),removeEventListener:(_,fn)=>listeners.delete(fn)};
  const face=createTributeFace({name:'test',tier:1,panels:[{spot:{x:0,y:0,z:0,yaw:0},centre:[0,2,0],size:[6,3]}],createCanvas:canvas,fontSet:fonts});
  await new Promise(r=>setImmediate(r));const version=face.texture.version;for(const repaint of listeners)repaint();assert.ok(face.texture.version>version);
  face.setState('en',true);assert.equal(face.mesh.material.emissiveIntensity,.45);face.setState('vi',false);assert.equal(face.mesh.material.emissiveIntensity,.55);
  face.dispose();assert.equal(listeners.size,0);
});
test('NQTRIBUTE1 generic school decoration suppresses only the two-campus owners',()=>{
  const table=contentTable(JSON.parse(source('content/schools/decor.json')),'content/schools/decor.json');
  const api=createDecorLayer({tier:1,table,createCanvas:canvas});
  const row=id=>({id,x:0,z:0,w:5,th:0});
  api.setGates(['thptnq','thcsnq','thcstp','other','thcsnq-neighbor'].map(row));
  assert.equal(api.stats().instances,3);api.dispose();
});
