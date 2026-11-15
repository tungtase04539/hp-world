import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createClouds, cloudViewAt, coverageMask, matchFallbackStyle, windAt, xd6TextureBudget, cloudUniformGLSL } from '../js/gfx/sky/clouds.js';

const hash=data=>createHash('sha256').update(data).digest('hex');
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<=1e-12,`${actual} vs ${expected}`);
const lods=[0,.5,1,2.25,8];
const points=[[.371,.721],[.5/256,.5/256],[-.125,1.25]];
const fullLayers=(c,length=4)=>c.states.map((_,i)=>new Uint8Array(length).fill(20+i*23));
const transition=(state,from)=>({weather:{state,from,transitionStart:0,transitionEnd:60000,now:30000}});
const reference=()=>Uint8Array.from({length:16},(_,i)=>Math.round(255*(.70+.12*Math.sin(i%4*Math.PI/2)*Math.cos(Math.floor(i/4)*Math.PI/2))));
const subsetLayers=()=>[new Uint8Array(16).fill(10),reference()];
function partial(states=['overcast','clear']){
  const source={image:{width:4,height:4,depth:states.length},version:17};
  const rows=states.map(state=>({uid:'XD6/cloud_'+state,maps:{mask:{full:'f',lite:'l'}}}));
  return {source,c:createClouds({profile:'T0',seed:19,texManifest:{rows},textures:{loadArray:async()=>source}})};
}
function bytes(data){
  return data&&{ref:data,buffer:data.buffer,offset:data.byteOffset,length:data.length,byteLength:data.byteLength,copy:new Uint8Array(data)};
}
function textureSnapshot(texture){
  return {texture,image:texture.image,data:bytes(texture.image?.data),width:texture.image?.width,height:texture.image?.height,depth:texture.image?.depth,
    version:texture.version,sourceVersion:texture.source?.version,mipmaps:texture.mipmaps,
    levels:texture.mipmaps?.map(level=>({ref:level,width:level.width,height:level.height,data:bytes(level.data)}))};
}
function samples(c){
  return {raw:c.states.flatMap((_,layer)=>points.flatMap(([u,v])=>lods.map(lod=>c.raw(u,v,layer,lod)))),
    pair:points.flatMap(([u,v])=>lods.map(lod=>c.samplePair(u,v,lod)))};
}
function snapshot(c,readCPU=c.info().cpuReady){
  return {uniforms:c.uniforms,entries:Object.entries(c.uniforms).map(([key,wrapper])=>({key,wrapper,value:wrapper.value,components:wrapper.value?.toArray?.()})),
    textures:[...new Set(['gfx4a_cloudArray','gfx4a_decodeArray','gfx4a_cloudPair'].map(key=>c.uniforms[key].value))].map(textureSnapshot),
    info:c.info(),state:c.state(),cpu:readCPU?samples(c):null};
}
function sameBytes(data,before){
  if(!before){assert.equal(data,undefined);return;}
  assert.equal(data,before.ref);assert.equal(data.buffer,before.buffer);assert.equal(data.byteOffset,before.offset);
  assert.equal(data.length,before.length);assert.equal(data.byteLength,before.byteLength);assert.deepEqual(data,before.copy);
}
function unchanged(c,before){
  assert.equal(c.uniforms,before.uniforms);
  for(const {key,wrapper,value,components} of before.entries){
    assert.equal(c.uniforms[key],wrapper,key);assert.equal(wrapper.value,value,key);
    if(components)assert.deepEqual(value.toArray(),components,key);
  }
  for(const saved of before.textures){
    const texture=saved.texture;
    assert.equal(texture.image,saved.image);assert.equal(texture.version,saved.version);assert.equal(texture.source?.version,saved.sourceVersion);
    assert.equal(texture.image?.width,saved.width);assert.equal(texture.image?.height,saved.height);assert.equal(texture.image?.depth,saved.depth);
    sameBytes(texture.image?.data,saved.data);assert.equal(texture.mipmaps,saved.mipmaps);
    saved.levels?.forEach((level,i)=>{
      assert.equal(texture.mipmaps[i],level.ref);assert.equal(level.ref.width,level.width);assert.equal(level.ref.height,level.height);sameBytes(level.ref.data,level.data);
    });
  }
  assert.deepEqual(c.info(),before.info);assert.equal(c.state(),before.state);
  if(before.cpu)assert.deepEqual(samples(c),before.cpu);
}
function refused(c,layers,w=2,h=2){
  const before=snapshot(c);assert.throws(()=>c.setDecodedLayers(layers,w,h));unchanged(c,before);
}
function stableUniforms(c,before){
  for(const {key,wrapper,value} of before.entries){assert.equal(c.uniforms[key],wrapper);assert.equal(wrapper.value,value);}
}

test('NX289 truncated nine-state readback is refused before any mirror changes, then a full update succeeds',t=>{
  const c=createClouds({profile:'T0',seed:19});t.after(()=>c.dispose());
  c.update(transition('showers','clear'));
  refused(c,Array.from({length:c.states.length},()=>new Uint8Array(1)),2,2);
  const late=fullLayers(c);late[late.length-1]=new Uint8Array(3);refused(c,late);
  const before=snapshot(c);c.setDecodedLayers(fullLayers(c),2,2);stableUniforms(c,before);
  assert.equal(c.uniforms.gfx4a_cloudArray.value.version,before.textures[0].version+1);
  assert.equal(c.uniforms.gfx4a_cloudPair.value.version,before.textures.at(-1).version+1);
  c.states.forEach((_,i)=>lods.forEach(lod=>close(c.raw(.371,.721,i,lod),(20+i*23)/255)));
});

test('NX289 a late malformed layer cannot replace earlier valid layers or a cached pair',t=>{
  const c=createClouds({profile:'T0',seed:19}),control=createClouds({profile:'T0',seed:19});t.after(()=>{c.dispose();control.dispose();});
  c.setDecodedLayers(fullLayers(c),2,2);control.setDecodedLayers(fullLayers(control),2,2);
  const next=fullLayers(c).map(data=>new Uint8Array(data.length).fill(240));next[8]=new Uint8Array(3);
  refused(c,next);
  c.update(transition('humid','overcast'));control.update(transition('humid','overcast'));
  assert.deepEqual(samples(c),samples(control));assert.deepEqual(c.uniforms.gfx4a_cloudPair.value.image.data,control.uniforms.gfx4a_cloudPair.value.image.data);
});

test('NX289 dimensions must be positive integers with a safe pixel count',t=>{
  const c=createClouds({profile:'T0',seed:19});t.after(()=>c.dispose());c.setDecodedLayers(fullLayers(c),2,2);
  for(const [w,h] of [[0,2],[2,0],[-1,2],[2,-1],[2.5,2],[2,1.5],[NaN,2],[2,NaN],[Infinity,2],[2,Infinity],['2',2],[2,null],[Number.MAX_SAFE_INTEGER,2],[2**32,2**32]])refused(c,fullLayers(c),w,h);
});

test('NX289 all expected layers must be present and contain exactly one byte per pixel',t=>{
  const c=createClouds({profile:'T0',seed:19});t.after(()=>c.dispose());
  for(const layers of [null,undefined,[],fullLayers(c).slice(1),[...fullLayers(c),new Uint8Array(4)],new Array(9),{...fullLayers(c),length:9}])refused(c,layers);
  for(const bad of [undefined,null,[],[1,2,3,4],new Uint8Array(0),new Uint8Array(3),new Uint8Array(5),new Int8Array(4),new Uint16Array(4),new Float32Array(4),new DataView(new ArrayBuffer(4))]){
    const layers=fullLayers(c);layers[8]=bad;refused(c,layers);
  }
});

test('NX289 detached final byte views are refused without changing usable mirrors',t=>{
  const c=createClouds({profile:'T0',seed:19});t.after(()=>c.dispose());
  for(const Type of [Uint8Array,Uint8ClampedArray]){
    const layers=fullLayers(c),detached=new Type(4);structuredClone(detached.buffer,{transfer:[detached.buffer]});layers[8]=detached;refused(c,layers);
  }
});

test('NX289 typed subarrays and clamped bytes are copied without modifying or retaining caller buffers',t=>{
  const c=createClouds({profile:'T0',seed:19});t.after(()=>c.dispose());
  const layers=c.states.map((_,i)=>{
    const Type=i%2?Uint8ClampedArray:Uint8Array,buffer=new Type(8).fill(253);buffer.set([10+i,40+i,90+i,180+i],2);return buffer.subarray(2,6);
  }),originals=layers.map(data=>new Uint8Array(data.buffer.slice(0))),before=snapshot(c);
  Object.freeze(layers);c.setDecodedLayers(layers,2,2);stableUniforms(c,before);
  layers.forEach((data,i)=>{assert.deepEqual(new Uint8Array(data.buffer),originals[i]);close(c.raw(.25,.25,i),(10+i)/255);});
  const owned=snapshot(c);layers.forEach(data=>data.fill(0));unchanged(c,owned);
});

test('NX289 rectangular full updates preserve decoded bytes, bilinear samples and every pair mip',t=>{
  const c=createClouds({profile:'T0',seed:19});t.after(()=>c.dispose());
  const layers=c.states.map((_,i)=>Uint8Array.from({length:6},(_,j)=>(i*29+j*47)%256));
  c.update(transition('showers','clear'));c.setDecodedLayers(layers,2,3);
  assert.equal(hash(c.uniforms.gfx4a_cloudArray.value.image.data),'cdd392da05a5a8701c7f801ad51cce539c553d5ccce4e15f334138c8671d6292');
  assert.deepEqual(c.uniforms.gfx4a_cloudPair.value.mipmaps.map(m=>hash(m.data)),[
    '81c92d650fa5148cf50e55b478edf1555d06ddf8223ff66d7f676159d3e63f97','b121b0ae20d929706c7558b6b4620710fcbf64d4e9a0123d4c35670263a6757e',
    'caeca5ac03857c9a982d9466d0121ae0dd5b4ab5d3ca88835f5a9c0fb8d8414e','2ca9975067199b66d66673fa84bd396b669a05cd7c4be5381372d42bf6ee0f69',
    'c44d4ad52d3553a20bd24806badd33cfb411d28bf07ff43e842835cdd24bafd8','76b5ef60f0bbfe252a6e3dae85d3c9a2576b6f26dc6218b639955ef5ed0bdddd',
    'ea437242680ce7c1669cefc08b0868ee154d542fca3a96aac0e846f31d67067d','104dd6aa5fbe8ba1458ca2a5e4143b252ea06293a301ec8654212850f06969f9',
    'ccf7da2b7e01e3c7f185c5d1ea903a0f6db2486aab59e5ae37fb96a735a01847',
  ]);
  const expected=[
    [0.6572228392156865,0.657191811764706,0.6571607843137256,0.6592705882352943,0.4666666666666667],
    [0.6098980392156863,0.6104627450980393,0.6110274509803922,0.6129357176470589,0.4117647058823529],
    [0.7236235294117647,0.7241882352941176,0.7247529411764706,0.7266612078431373,0.5254901960784314],
    [0.5631051921568629,0.5630741647058826,0.5630431372549021,0.5651529411764706,0.5411764705882353],
  ];
  [0,1,2,8].forEach((layer,i)=>lods.forEach((lod,j)=>close(c.raw(.371,.721,layer,lod),expected[i][j])));
  lods.forEach(lod=>assert.deepEqual(c.samplePair(.371,.721,lod),{a:0,b:1,mask:.5}));
});

test('NX289 same-resolution and single-pixel updates retain exact bytes and texture identities',t=>{
  const c=createClouds({profile:'T0',seed:19});t.after(()=>c.dispose());
  const before=snapshot(c),layers=c.states.map((_,i)=>Uint8Array.from({length:256*256},(_,j)=>(i*31+j*7)%256));
  c.setDecodedLayers(layers,256,256);stableUniforms(c,before);
  const image=c.uniforms.gfx4a_cloudArray.value.image;assert.equal(image,before.textures[0].image);assert.equal(image.data,before.textures[0].data.ref);
  layers.forEach((data,i)=>assert.deepEqual(image.data.subarray(i*256*256,(i+1)*256*256),data));
  c.setDecodedLayers(fullLayers(c,1),1,1);c.states.forEach((_,i)=>lods.forEach(lod=>close(c.raw(.2,.3,i,lod),(20+i*23)/255)));
});

test('NX289 published-two-state updates keep STATES order, seeded gaps, style matching and ownership',async t=>{
  const {c,source}=partial(),control=createClouds({profile:'T0',seed:19});t.after(()=>{c.dispose();control.dispose();});
  const merged=c.uniforms.gfx4a_cloudArray.value;await c.ready;
  assert.equal(c.info().cpuReady,false);assert.equal(c.uniforms.gfx4a_decodeArray.value,source);assert.equal(c.uniforms.gfx4a_cloudArray.value,merged);
  refused(c,[new Uint8Array(16),new Uint8Array(15)],4,4);assert.throws(()=>c.raw(.2,.3),/awaits decoded layers/);
  refused(c,[],4,4);refused(c,[new Uint8Array(16)],4,4);refused(c,Array.from({length:3},()=>new Uint8Array(16)),4,4);
  c.update(transition('cold','overcast'));const before=snapshot(c);c.setDecodedLayers(subsetLayers(),4,4);stableUniforms(c,before);
  assert.equal(c.info().cpuReady,true);assert.deepEqual(c.info().fallback,{states:['cloudy','drizzle','showers','thunderstorm','fog','cold','humid']});assert.equal(source.version,17);
  // GFX2FIXbR deliberately replaced the speckled fallback envelope. These pins
  // come from that owner's merge; decoded authored bytes and samples stay exact.
  assert.equal(hash(merged.image.data),'c1107c1c2b1715123e8a87d4b2544d7ef455820bfac8171153bda5a464d6063e');
  assert.deepEqual(c.info().styleMatches.map(({state,reference,adjusted})=>[state,reference,adjusted]),[
    ['cloudy','clear',false],['drizzle','overcast',true],['showers','overcast',true],['thunderstorm','overcast',true],['fog','overcast',true],['cold','overcast',true],['humid','overcast',true],
  ]);
  for(const [u,v] of points)for(const lod of lods){close(c.raw(u,v,0,lod),10/255);close(c.raw(u,v,1,lod),control.raw(u,v,1,lod));}
  [0.6276071529411765,0.6275476078431372,0.627488062745098,0.6310274509803921,0.7058823529411765].forEach((expected,i)=>close(c.raw(.371,.721,2,lods[i]),expected));
  assert.deepEqual(c.uniforms.gfx4a_cloudPair.value.mipmaps.map(m=>hash(m.data)),[
    'a51ea9ba2f49e42276404aa02405ea200a61cbb7f092f1c71fdfb58496e8d4fb','dc58b75257b3bd43118796461aa768ec0b75c5361269c194bec8e2c45d1f2430',
    '119025ad646b0e50b7e3c7f016ef9cea386cea6372a6641c14ab8daf766c74f7','755366eeeaf2142fd791d36310620bf383d9a895f99f033a1ee951bbbb1b087b',
    '8e66f6addd6cbe36ca7a2def91b761cd92332b4cffb375def1773f7ab41d27fe','e60d2cd3b5c8a3d7f38261c995590de0eddd6a3feefdde84a675bddf9fbb9c69',
    'f437c8d644c1dd851d4b2ca7554ca38886507e4b34528b4ce3214547a78f4324','8dc12a883e3098ca10749e2299433d1a156d6a4015cf9b928d9754bd6719bb6f',
    '95826cc1bba6883d6fd311942dc51da8a52ebd4dc06d84f91b0e96c7c7952213',
  ]);
  refused(c,[new Uint8Array(16).fill(230),new Uint8Array(15)],4,4);
  c.setDecodedLayers(fullLayers(c),2,2);assert.deepEqual(c.info().styleMatches,[]);stableUniforms(c,before);
  c.states.forEach((_,i)=>close(c.raw(.2,.3,i),(20+i*23)/255));
});

test('NX289 full authored arrays keep texture-system ownership and CPU readiness on refusal',async t=>{
  const states=['clear','cloudy','overcast','drizzle','showers','thunderstorm','fog','cold','humid'],{c,source}=partial(states);t.after(()=>c.dispose());
  const fallback=c.uniforms.gfx4a_cloudArray.value,saved=textureSnapshot(fallback);await c.ready;
  assert.equal(c.info().fallback,false);assert.equal(c.info().cpuReady,false);refused(c,fullLayers(c,3));
  const before=snapshot(c);c.setDecodedLayers(fullLayers(c),2,2);stableUniforms(c,before);
  assert.equal(c.uniforms.gfx4a_cloudArray.value,source);assert.equal(c.uniforms.gfx4a_decodeArray.value,source);assert.equal(source.version,17);
  assert.equal(fallback.version,saved.version);sameBytes(fallback.image.data,saved.data);assert.equal(c.info().cpuReady,true);
  c.states.forEach((_,i)=>close(c.raw(.2,.3,i),(20+i*23)/255));
});

test('NX289 style derivation failure preserves a previously usable partial update',async t=>{
  const {c}=partial();t.after(()=>c.dispose());await c.ready;c.setDecodedLayers(subsetLayers(),4,4);
  const next=[new Uint8Array(16).fill(35),Uint8Array.from({length:16},(_,i)=>i%2?230:50)],before=snapshot(c),nativeFrom=Uint8Array.from;let calls=0;
  try{
    Uint8Array.from=function(...args){if(++calls===2)throw Error('injected style derivation failure');return Reflect.apply(nativeFrom,this,args);};
    assert.throws(()=>c.setDecodedLayers(next,4,4),/injected style derivation failure/);
  }finally{Uint8Array.from=nativeFrom;}
  assert.equal(calls,2);unchanged(c,before);
});

test('NX289 pair derivation failure leaves raw mips, array bytes, pair cache and versions unchanged',t=>{
  const c=createClouds({profile:'T0',seed:19}),control=createClouds({profile:'T0',seed:19});t.after(()=>{c.dispose();control.dispose();});
  const before=snapshot(c),NativeBytes=Uint8Array;
  try{
    globalThis.Uint8Array=new Proxy(NativeBytes,{construct(target,args,newTarget){if(args[0]===256*256*4)throw Error('injected pair derivation failure');return Reflect.construct(target,args,newTarget);}});
    assert.throws(()=>c.setDecodedLayers(fullLayers(c),2,2),/injected pair derivation failure/);
  }finally{globalThis.Uint8Array=NativeBytes;}
  unchanged(c,before);c.update(transition('humid','overcast'));control.update(transition('humid','overcast'));
  assert.deepEqual(samples(c),samples(control));assert.deepEqual(c.uniforms.gfx4a_cloudPair.value.image.data,control.uniforms.gfx4a_cloudPair.value.image.data);
});

test('NX289 disposed handles refuse decoded updates before inspecting input',t=>{
  const c=createClouds({profile:'T0',seed:19});t.after(()=>c.dispose());c.dispose();const before=snapshot(c,false);
  assert.throws(()=>c.setDecodedLayers(fullLayers(c),2,2),/Clouds disposed/);assert.throws(()=>c.setDecodedLayers(null,NaN,0),/Clouds disposed/);unchanged(c,before);
});

test('NX289 cloud helper exports retain their existing behavior',()=>{
  assert.deepEqual(cloudViewAt(1,256),{lod:0,densityFade:1});assert.ok(cloudViewAt(.05,256).lod>4);
  close(coverageMask(.45,.55,.14),.5);assert.equal(coverageMask(0,.55,.14),0);assert.equal(coverageMask(1,.55,.14),1);
  const wind=windAt({state:'clear',season:'summer',wind:.2});assert.equal(wind.fromDeg,135);close(Math.hypot(wind.x,wind.z),wind.speedMs);
  const mask=new Uint8Array([10,20,30,40]),style=matchFallbackStyle(mask,mask);assert.equal(style.data,mask);assert.equal(style.adjusted,false);
  const budget={profiles:{T1:{tilingTexRes:512}},rules:{sizes:{maskDivisor:2}}},adjusted=xd6TextureBudget(budget);
  assert.equal(adjusted.profiles.T1.tilingTexRes,256);assert.equal(adjusted.rules.sizes.maskDivisor,1);assert.equal(budget.rules.sizes.maskDivisor,2);assert.equal(budget.profiles.T1.tilingTexRes,512);
  assert.match(cloudUniformGLSL(),/uniform highp sampler2DArray gfx4a_cloudArray, gfx4a_decodeArray;/);assert.match(cloudUniformGLSL(false),/gfx4a_remappedPair/);assert.doesNotMatch(cloudUniformGLSL(false),/sampler2DArray/);
});
