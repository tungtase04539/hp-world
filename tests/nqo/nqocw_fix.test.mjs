await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const url=new URL('../../tools/char/nqo/winter_skin.mjs',import.meta.url);
const skin=await import(url.href).catch(error=>{if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===url.href)return{};throw error;});
test('NQOCWF repairs winter cloth using a fixed source population',()=>{
  assert.equal(typeof skin.smoothWinterSkin,'function','winter-only skin correction must be provided');
  assert.equal(typeof skin.jacketStretch,'function','independent before/after stretch audit required');
});
test('NQOCWF removes thigh leakage from the same hem vertices while preserving the bind pose and clips',async()=>{
  assert.equal(typeof skin.smoothWinterSkin,'function','winter skin repair required');
  const {bundleModel}=await import('../fixtures/nqoc/synthetic.mjs'),{prepareSkin,posedVertices}=await import('../../tools/npc4_skin_check.mjs'),g=bundleModel(32),p=g.json.meshes[0].primitives[0],names=g.json.skins[0].joints.map(i=>g.json.nodes[i].name),positions=[],ji=[],jw=[],indices=[];
  for(let y=0;y<2;y++)for(let x=0;x<4;x++){positions.push(-.045+x*.03,1.15+y*.08,0);ji.push(names.indexOf('Hips'),names.indexOf('LeftUpLeg'),0,0);const leak=.05+x*.12;jw.push(1-leak,leak,0,0);}
  positions.push(0,0,0,0,2,0);for(let i=0;i<2;i++){ji.push(names.indexOf('Head'),0,0,0);jw.push(1,0,0,0);}
  for(let x=0;x<3;x++)indices.push(x,x+1,x+4,x+1,x+5,x+4);
  p.attributes.POSITION=skin.appendAccessor(g,positions,'VEC3');p.attributes.TEXCOORD_0=skin.appendAccessor(g,new Float32Array(20),'VEC2');p.attributes.JOINTS_0=skin.appendAccessor(g,ji,'VEC4',5123);p.attributes.WEIGHTS_0=skin.appendAccessor(g,jw,'VEC4');p.indices=skin.appendAccessor(g,indices,'SCALAR',5123);
  const clip=g.json.animations.find(c=>c.name==='Sit');clip.samplers=[{input:skin.appendAccessor(g,[0,1],'SCALAR'),output:skin.appendAccessor(g,[0,0,0,1,0,0,Math.SQRT1_2,Math.SQRT1_2],'VEC4'),interpolation:'LINEAR'}];clip.channels=[{sampler:0,target:{node:g.json.skins[0].joints[names.indexOf('LeftUpLeg')],path:'rotation'}}];
  const sourceBytes=Buffer.from(g.bin),sourceAnimations=structuredClone(g.json.animations),fixed=skin.smoothWinterSkin(g),before=await prepareSkin(g),after=await prepareSkin(fixed.glb),a=posedVertices(before,before.animations.find(c=>c.name==='Sit'),1),b=posedVertices(after,after.animations.find(c=>c.name==='Sit'),1),rest=posedVertices(after);
  const maxStretch=posed=>Math.max(...indices.map((v,i)=>{const other=indices[Math.floor(i/3)*3+(i+1)%3],d=points=>Math.hypot(...[0,1,2].map(k=>points[v*3+k]-points[other*3+k]));return d(posed)/d(positions);}));
  assert.ok(maxStretch(a)>2,'fixture has a real animated cloth tear');assert.ok(maxStretch(b)<1.00001,'the same source edges no longer stretch');
  assert.equal(fixed.selection.hem.reduce((s,v)=>s+v,0),8);assert.ok(rest.every((v,i)=>Math.abs(v-positions[i])<1e-6));assert.deepEqual(fixed.glb.json.animations,sourceAnimations);assert.deepEqual(g.bin,sourceBytes);
});
const atlasUrl=new URL('../../tools/char/nqo/winter_atlas.mjs',import.meta.url);
const atlas=await import(atlasUrl.href).catch(error=>{if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===atlasUrl.href)return{};throw error;});
const need=name=>{assert.equal(typeof atlas[name],'function',name+' must exist');return atlas[name];};
test('NQOCWF gutters copy each chart own edge colour and trim a contaminated bright fringe',async()=>{
  const width=128,height=96,n=width*height,source=Buffer.alloc(n*4),labels=new Int32Array(n),dark=new Uint8Array(n);
  for(let y=12;y<84;y++)for(let x=12;x<116;x++){
    const i=y*width+x;if(x<48){labels[i]=1;dark[i]=1;source.set([18,24,40,255],i*4);if(x===12||x===47)source.set([250,250,250,255],i*4);}
    if(x>=80){labels[i]=2;source.set([244,245,242,255],i*4);}
  }
  const result=need('ownIslandGutters')(source,width,height,labels,{radius:12,trim:2});
  assert.deepEqual([...result.rgba.subarray((40*width+12)*4,(40*width+12)*4+3)],[18,24,40]);
  assert.deepEqual([...result.rgba.subarray((40*width+79)*4,(40*width+79)*4+3)],[244,245,242]);
  assert.deepEqual([...result.rgba.subarray((40*width+48)*4,(40*width+48)*4+3)],[18,24,40]);
  assert.deepEqual(source.subarray((40*width+12)*4,(40*width+12)*4+3),Buffer.from([250,250,250]),'input is unchanged');
  const {getSharp}=await import('../../tools/npc4_lite_rebuild.mjs'),jpeg=await need('encodeWinterBase')(result.rgba,width,height),decoded=await getSharp()(jpeg).ensureAlpha().raw().toBuffer();
  assert.equal(need('brightPixelGate')(decoded,dark).pass,true,'JPEG navy does not inherit the white neighbour');
  const {codecLogoIsolation}=await import('../../tools/char/nqo/winter_badge.mjs'),anatomy={island:Uint8Array.from(labels,v=>Number(v>0)),left:new Float32Array(n).fill(1),chest:new Float32Array(n),z:new Float32Array(n)},footprint=new Uint8Array(n);
  assert.equal((await codecLogoIsolation(jpeg,jpeg,anatomy,footprint)).changedOutsideFootprint,0);
  const contaminated=Buffer.from(result.rgba);contaminated.set([240,240,240,255],(40*width+20)*4);
  const isolation=await codecLogoIsolation(jpeg,await atlas.encodeWinterBase(contaminated,width,height),anatomy,footprint);assert.equal(isolation.pass,false);assert.ok(isolation.changedOutsideFootprint>0);assert.ok(isolation.changedLeftSleeve>0,'actual decoded differences are counted, including codec spread');
  assert.throws(()=>atlas.ownIslandGutters(source,width,height,labels,{radius:7}),/bounds/);
});
test('NQOCWF encoded stripe measurement rejects a three-texel edge shift',()=>{
  const width=128,height=96,n=width*height,a={width,height,heightM:1,island:new Uint8Array(n).fill(1),skin:new Float32Array(n),y:new Float32Array(n).fill(.65)},make=shift=>{
    const rgba=Buffer.alloc(n*4);for(let i=0;i<n;i++)rgba.set(i%width<64+shift?[31,42,85,255]:[244,245,242,255],i*4);return rgba;
  };
  assert.equal(need('stripeGate')(make(0),make(2),a).pass,true);
  const bad=atlas.stripeGate(make(0),make(3),a);assert.equal(bad.edgeMaxPx,3);assert.equal(bad.pass,false);
});
test('NQOCWF dark-source interior median keeps the original lightness clamp and reports an unreachable colour',()=>{
  const source=Buffer.alloc(64*64*4),mask=new Uint8Array(64*64).fill(1);for(let i=0;i<mask.length;i++)source.set([6,12,28,255],i*4);
  const result=need('winterShiftRegion')(source,{name:'jacket-navy',mask,target:[31,42,85]},'P7',64,64);
  assert.deepEqual(result.lightnessClamp,[.75,1.35]);assert.equal(result.lightnessRatio,1.35);assert.ok(result.unclampedLightnessRatio>1.35);assert.ok(result.median.some((v,k)=>Math.abs(v-[31,42,85][k])>6),'gate stays red for a source beyond the approved clamp');
});
test('NQOCWF bright fringe uses the same source texel colour without touching white neighbours',()=>{
  const width=64,height=64,n=width*height,source=Buffer.alloc(n*4),edited=Buffer.alloc(n*4),labels=new Int32Array(n).fill(1),mask=new Uint8Array(n).fill(1);
  for(let i=0;i<n;i++){source.set([6,12,28,255],i*4);edited.set([8,25,66,255],i*4);}edited.set([244,245,242,255],(32*width)*4);
  source.set([244,245,242,255],(32*width+63)*4);edited.set([244,245,242,255],(32*width+63)*4);mask[32*width+63]=0;
  const result=need('restoreWinterDarkFringe')(source,edited,[{name:'jacket-navy',mask,target:[31,42,85]}],{width,height},labels,'P7');
  assert.equal(result.report.pixels,1);assert.ok(result.rgba[(32*width)*4+2]<100);assert.deepEqual(result.rgba.subarray((32*width+63)*4,(32*width+64)*4),edited.subarray((32*width+63)*4,(32*width+64)*4));
});
