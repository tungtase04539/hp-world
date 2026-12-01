await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const ROOT=process.env.LTSTADEXT_ROOT||fileURLToPath(new URL('../',import.meta.url));
const load=f=>import(pathToFileURL(ROOT+'/'+f));
const {default:stadium}=await load('js/lm/svd_lachtray.js');
const {makeCtx,TARGETS}=await load('js/lm/index.js');
const {groundHeightNoDeck}=await load('js/terrain.js');
const {partVertices,bounds}=await import('../tools/qa/ltstadext/audit.mjs');

function subject(){
  const s=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:{lmMasses:[],facadeMats:[]},LAND_H:2,groundHeightNoDeck},null);
  s.info=stadium.build(s.k);return s;
}
function mesh(s,id){
  const p=s.info.exterior.parts.find(p=>p.id===id);
  assert.ok(p,'required production part '+id);
  const vertices=partVertices(s.pend.builders[0],p),T=s.k.THREE,g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3));
  const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));m.updateMatrixWorld(true);
  return {vertices,mesh:m,dispose(){g.dispose();m.material.dispose();}};
}
function closed(vertices,label){
  const edges=new Map(),key=p=>p.map(n=>Math.round(n*1e5)).join(',');
  for(let i=0;i<vertices.length;i+=3)for(let j=0;j<3;j++){
    const pair=[key(vertices[i+j]),key(vertices[i+(j+1)%3])].sort().join('/');edges.set(pair,(edges.get(pair)||0)+1);
  }
  assert.ok([...edges.values()].every(n=>n===2),label+' must have exactly two physical triangles at every edge');
}
async function art(){
  const s=subject(),{k}=s,T=k.THREE,slabs=mesh(s,'facade.floorLines');
  try{
    const box=bounds(slabs.vertices);
    assert.ok(box.size[2]>1,'floor bands require real front-to-wall returns');
    closed(slabs.vertices,'storey slabs');
    const LT=(t,o)=>[478+.7586*t+.6518*o,624+.6518*t-.7586*o];
    for(const h of [5.6,9.1,12.6]){
      const [x,z]=LT(170,85),ray=new T.Raycaster(new T.Vector3(x,h-1,z),new T.Vector3(0,1,0),0,1.5);
      const hits=ray.intersectObject(slabs.mesh);
      assert.ok(hits.length&&Math.abs(hits[0].point.y-h)<.01,'an upward view must hit the actual underside of every storey');
    }
  }finally{slabs.dispose();}
  const soffit=mesh(s,'facade.soffit');
  try{closed(soffit.vertices,'curved soffit');assert.ok(bounds(soffit.vertices).size[1]>.6,'physical curved return');}
  finally{soffit.dispose();}
  for(const part of s.info.exterior.parts.filter(p=>p.id.startsWith('facade.V.'))){
    const box=bounds(partVertices(s.pend.builders[0],part));
    assert.ok(box.max[1]<=16.251,'support cap must not form a spike above its roof attachment');
  }
  const published=s.pend.builders[0].flush(new T.Group(),'review');
  assert.equal(published.tris,k.hi?14715:3409);assert.equal(published.meshes.length,5);
  for(const m of published.meshes)m.geometry.dispose();
  console.log('LTSTADEXTG2F_ART '+JSON.stringify({tier:k.tier,tris:published.tris,closedSlabs:true,closedSoffit:true}));
}

async function lamps(){
  const s=subject(),T=s.k.THREE;
  for(let i=0;i<2;i++){
    const lamp=mesh(s,'plaza.lamp.'+i),[t,o,h]=[i?178:165,i?68:39,5.8];
    try{
      const pole=lamp.vertices.filter(p=>p[1]<=2+h-.15);
      const head=[];for(let j=0;j<lamp.vertices.length;j+=3)if(lamp.vertices.slice(j,j+3).every(p=>p[1]>2+h-.15))head.push(...lamp.vertices.slice(j,j+3));
      assert.ok(head.length>=24,'lamp head is a closed volume');
      closed(head,'lamp housing');assert.ok(bounds(head).size[1]>=.27,'a physical head encloses the pole end');
      const c=new T.Vector3(478+.7586*t+.6518*o,4,624+.6518*t-.7586*o);
      for(let angle=0;angle<180;angle+=5){
        const a=angle*Math.PI/180,screen=p=>p[0]*Math.cos(a)+p[2]*Math.sin(a),xs=pole.map(screen);
        assert.ok(Math.max(...xs)-Math.min(...xs)>=.12,'pole stays >= .12 m wide at azimuth '+angle);
        const direction=new T.Vector3(Math.sin(a),0,-Math.cos(a)),origin=c.clone().addScaledVector(direction,-2);
        assert.ok(new T.Raycaster(origin,direction,0,4).intersectObject(lamp.mesh).length,'pole remains a physical visible face edge-on at '+angle);
      }
    }finally{lamp.dispose();}
  }
  const built=s.pend.builders[0].flush(new T.Group(),'review');assert.equal(built.tris,s.k.hi?14715:3409);
  for(const m of built.meshes)m.geometry.dispose();
  console.log('LTSTADEXTG2F_LAMPS '+JSON.stringify({tier:s.k.tier,azimuthsPerLamp:36,minimumWidth:.12}));
}

async function photoGeometry(){
  const s=subject(),T=s.k.THREE,parapet=mesh(s,'terrace.parapet');
  try{
    closed(parapet.vertices,'concrete terrace parapet');
    assert.ok(bounds(parapet.vertices).size[1]>3,'V6 has a concrete stair cheek beneath its handrail');
    const {makeDeckIndex}=await load('js/bridges.js'),decks=makeDeckIndex([]);
    for(const t of s.pend.terraces)decks.addTerrace(t);
    for(const [x,y,z]of parapet.vertices.filter(p=>p[1]===2.8||p[1]===5))assert.ok(Math.abs(decks.yAt(x,z,y)-y)<1e-6,'parapet lower corners touch frozen terrace treads');
  }finally{parapet.dispose();}
  const {readFileSync}=await import('node:fs'),survey=JSON.parse(readFileSync(new URL('./fixtures/ltstadext/survey.json',import.meta.url)));
  const v=survey.g2Calibration.views.find(v=>v.id==='V1'),camera=new T.PerspectiveCamera(v.fov,4/3,.1,16000);
  camera.position.fromArray(v.eye);camera.lookAt(...v.target);camera.rotateZ(v.roll||0);camera.updateMatrixWorld(true);
  const {checkGateSignRatio}=await import('../tools/qa/ltstadext/run.mjs'),ratio=checkGateSignRatio(s,camera);
  assert.ok(ratio.ratio>=.47,'V1 enlarged official sign has a larger projected span');
  console.log('LTSTADEXTG2F_PHOTO_GEOMETRY '+JSON.stringify({tier:s.k.tier,gateRatio:ratio.ratio,closedParapet:true}));
}

async function night(){
  const s=subject(),T=s.k.THREE,B=s.pend.builders[0],shell=mesh(s,'facade.soffit');
  try{
    const strip=s.info.exterior.parts.find(p=>p.id==='facade.V.0').ranges.filter(r=>r.key.startsWith('stadium_rail|'));
    const points=partVertices(B,{id:'underside emission',ranges:strip});assert.ok(points.length>=6);
    for(const [x,y,z]of points){
      const hits=new T.Raycaster(new T.Vector3(x,y-.1,z),new T.Vector3(0,1,0),0,1).intersectObject(shell.mesh);
      assert.ok(hits.length,'the light strip is attached to a physical soffit');
      const gap=hits[0].point.y-y;
      assert.ok(gap>=.0029&&gap<=.0031,'the strip is 3 mm below the underside, not hidden inside it: '+gap);
    }
    const rail=B.custom.get('stadium_rail').m;assert.equal(rail.emissiveIntensity,.6);
    for(const m of s.k.world.facadeMats)m.emissiveIntensity=.95;
    assert.equal(rail.emissiveIntensity,.6,'fixed modest output survives the world facade-clock update');
  }finally{shell.dispose();}
  console.log('LTSTADEXTG2F_NIGHT '+JSON.stringify({tier:s.k.tier,emissiveIntensity:.6,undersideGap:.003}));
}

if(process.argv.includes('--art'))await art();
else if(process.argv.includes('--lamps'))await lamps();
else if(process.argv.includes('--photo-geometry'))await photoGeometry();
else if(process.argv.includes('--night'))await night();
else for(const tier of [1,3])for(const [flag,name]of [['--art','closed facade slabs, curved soffit and capped V supports'],['--lamps','lamp visibility at every azimuth and closed housing'],['--photo-geometry','concrete parapet tread contact and enlarged V1 sign'],['--night','lit strip remains on the visible curved underside at fixed modest emission']])test('LTSTADEXTG2F T'+tier+' '+name,()=>{
  const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),flag],{cwd:new URL('../',import.meta.url),env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:2<<20});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
});
