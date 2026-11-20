await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {pathToFileURL}=await import('node:url');
const {buildTarget,targetRoot}=await import('../tools/qa/nqcampus/probe.mjs');
const material=await import(pathToFileURL(targetRoot()+'/js/lm/thptnq_campus_materials.js'));
test('night boundary is exactly 18:30 inclusive through 06:00 exclusive',()=>{
  assert.equal(typeof material.openingNight,'function');
  for(const [hour,closed]of [[0,true],[5.999,true],[6,false],[12,false],[18.499,false],[18.5,true],[23.99,true],[24,true]])assert.equal(material.openingNight(hour),closed,String(hour));
});
test('hydrated leaf attributes close, preserve event rooms and restore day bits without rebuilding',async()=>{
  const b=await buildTarget(),T=b.T,buf=b.buffers.get('nq_opening_frames|core'),source=b.pend.builders[0].custom.get('nq_opening_frames').m;
  assert.ok(source.userData.nqrooms2?.leaves,'base has no serializable closure descriptors');
  const textures=Object.fromEntries(['map','emissiveMap','roughnessMap'].map(key=>[key,source[key]]));
  for(const key of Object.keys(textures))source[key]=null;
  let json;try{json=JSON.parse(JSON.stringify(source.toJSON()));}finally{Object.assign(source,textures);}
  const m=Object.assign(new T.MaterialLoader().parse(json),textures),g=new T.BufferGeometry();
  for(const [name,key,size]of [['position','p',3],['normal','n',3],['uv','u',2]])g.setAttribute(name,new T.Float32BufferAttribute(buf[key],size));g.setIndex(buf.i);
  const mesh=new T.Mesh(g,m),before={p:g.attributes.position.array.slice(),n:g.attributes.normal.array.slice(),uv:g.attributes.uv.array.slice()};
  let hour=12,prior=0;mesh.onBeforeRender=()=>prior++;
  const state=material.installOpeningNight(mesh,()=>hour);assert.ok(state);assert.equal(state.state().changes,0);
  const count=g.index.count,materialCount=Object.keys(textures).length;
  hour=18.5;mesh.onBeforeRender({shadowMap:{needsUpdate:false}});assert.equal(prior,1);assert.equal(state.state().closed,true);
  assert.notDeepEqual(g.attributes.position.array,before.p);assert.notDeepEqual(g.attributes.uv.array,before.uv);
  for(const d of m.userData.nqrooms2.leaves){
    const vertices=[...new Set(d.ranges.flatMap(([s,c])=>Array.from(g.index.array.slice(s,s+c))))];
    for(const i of vertices){
      const x=g.attributes.position.getX(i),z=g.attributes.position.getZ(i);
      if(d.eventRoom)assert.deepEqual([x,g.attributes.position.getY(i),z],Array.from(before.p.slice(i*3,i*3+3)));
      else assert.ok(Math.abs((x-d.frame.a[0])*d.frame.n[0]+(z-d.frame.a[1])*d.frame.n[1]-d.z)<4e-5,'closed plane is inside the jamb');
    }
  }
  const version=g.attributes.position.version;for(let i=0;i<120;i++)state.update();
  assert.equal(g.attributes.position.version,version,'no repeated buffer updates while the state is stable');assert.equal(g.index.count,count);assert.equal(Object.keys(textures).length,materialCount);
  hour=6;state.update();assert.equal(state.state().closed,false);assert.equal(state.state().changes,2);
  assert.deepEqual(g.attributes.position.array,before.p);assert.deepEqual(g.attributes.normal.array,before.n);assert.deepEqual(g.attributes.uv.array,before.uv);
  assert.equal(material.installOpeningNight(mesh,()=>hour),null,'installation is idempotent');
  g.dispose();m.dispose();
});
