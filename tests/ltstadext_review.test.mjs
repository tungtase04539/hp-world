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
  assert.equal(published.tris,k.hi?14899:3577);assert.equal(published.meshes.length,5);
  for(const m of published.meshes)m.geometry.dispose();
  console.log('LTSTADEXTG2F_ART '+JSON.stringify({tier:k.tier,tris:published.tris,closedSlabs:true,closedSoffit:true}));
}

if(process.argv.includes('--art'))await art();
else for(const tier of [1,3])test('LTSTADEXTG2F T'+tier+' closed facade slabs, curved soffit and capped V supports',()=>{
  const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--art'],{cwd:new URL('../',import.meta.url),env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:2<<20});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
});
