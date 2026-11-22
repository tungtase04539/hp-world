await import('./net/register.mjs');
import { envSkip, gitHas } from './helpers/env_gate.mjs';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {createRequire}=await import('node:module');
const THREE=await import('../lib/three.module.js');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {readGlb,writeGlb,imageBytes}=await import('../tools/lib/glb_io.mjs');
const {clipYaw}=await import('../tools/qa/npclook1/yaw.mjs');
const {cityStandingClips}=await import('../js/cast/standing.js');
const {beforeNpcMeshy7}=await import('../tools/qa/npcmeshy7/provenance.mjs');
const {assignCityCast}=await import('../js/cast/placement.js');
const {NPC4_BUDGETS,chooseLOD}=await import('../js/npc4_policy.js');
const catalog=JSON.parse(readFileSync(new URL('../content/npc4/expand.json',import.meta.url)));
const pin=readFileSync(new URL('../js/assets.js',import.meta.url),'utf8').match(/ASSETS_SHA = '([a-f0-9]+)'/)[1];
const dispatch='26abeebb9f292c38958843524a67f59da08536f1';
const root=new URL('../',import.meta.url);
function pinnedCommit(ref, hint){
  return {skip:envSkip('NPCMESHY7',{missing:gitHas(ref+'^{commit}')?[]:[ref],owner:'NPCMESHY7',hint})};
}
const assets=pinnedCommit(pin,'make fix/NPCMESHY7-assets available locally');
const blob=file=>execFileSync('git',['show',pin+':'+file],{cwd:root,timeout:30000,maxBuffer:28<<20});
// Exercise the shipped decoder and skin without raster decoding in Node.
function decodeBody(g){
  const input=structuredClone(g.json);input.materials=[{}];delete input.images;delete input.textures;
  input.extensionsRequired=input.extensionsRequired.filter(x=>x!=='KHR_texture_basisu');
  const b=writeGlb({json:input,bin:g.bin});
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
}
for(const [base,entry] of Object.entries(catalog.cityCast))test(base+' '+entry.actor+' has matching near/far identity and safe full/lite clips',assets,async()=>{
  let fullClips,fullTris;
  for(const [quality,size] of [['full',2048],['lite',1024]]){
    const g=readGlb(blob(entry[quality])),j=g.json;
    assert.equal(j.asset.extras.base,base);assert.equal(j.images.length,3);
    for(let i=0;i<3;i++){const b=imageBytes(g,i);assert.equal(j.images[i].mimeType,'image/ktx2');assert.deepEqual([b.readUInt32LE(20),b.readUInt32LE(24)],[size,size]);}
    const primitive=j.meshes[0].primitives[0],tris=j.accessors[primitive.indices].count/3;
    assert.ok(tris>2000&&tris<=32000);if(quality==='full')fullTris=tris;else assert.ok(tris<fullTris);
    for(const i of [...Object.values(primitive.attributes),primitive.indices])assert.ok(j.bufferViews[j.accessors[i].bufferView].extensions.EXT_meshopt_compression);
    assert.deepEqual(j.skins[0].joints.map(i=>j.nodes[i].name).sort(),
      'Hips Spine Spine01 Spine02 neck Head head_end headfront LeftShoulder LeftArm LeftForeArm LeftHand RightShoulder RightArm RightForeArm RightHand LeftUpLeg LeftLeg LeftFoot LeftToeBase RightUpLeg RightLeg RightFoot RightToeBase'.split(' ').sort());
    const names=j.animations.map(a=>a.name);assert.ok(names.includes('Idle')&&names.includes('Walk'));
    assert.ok(!names.some(n=>/look|scan|turn/i.test(n)));if(fullClips)assert.deepEqual(names,fullClips);else fullClips=names;
    const source=await decodeBody(g);
    const box=new THREE.Box3().setFromObject(source.scene),height=box.max.y-box.min.y;
    assert.ok(height>1.2&&height<1.95,'metre-space mesh after cloning, height '+height);
    for(const clip of [...cityStandingClips(source),...source.animations.filter(c=>c.name==='Sit')]){
      const yaw=clipYaw(source.scene,clip);assert.ok(Object.values(yaw).every(axis=>axis.turns<=1),clip.name+' scans');
    }
  }
});
test('shop keeps the snapshot fallback until its resident loads and releases the last body on exit',{...assets,timeout:15000},async t=>{
  t.mock.method(MeshoptDecoder,'useWorkers',()=>{}); // Decode on the Node thread.
  const {roomResidents}=await import('../js/interior/cast_residents.js');
  const {castURL,castResidency}=await import('../js/cast/skin.js');
  const body=Promise.withResolvers(),ready=Promise.withResolvers();
  const request=t.mock.method(GLTFLoader.prototype,'loadAsync',()=>body.promise);
  const parent=new THREE.Group(),person={id:'owner',x:2,z:3};
  const room=roomResidents(parent,1,16,{onChange:ready.resolve});
  try{
    assert.deepEqual(room.sync([person]),[person]);
    assert.equal(parent.children.length,0);
    body.resolve(await decodeBody(readGlb(blob(catalog.cityCast.P15.lite))));
    await ready.promise;
    const url=castURL('P15',1);
    assert.deepEqual(request.mock.calls.map(call=>call.arguments[0]),[url]);
    assert.deepEqual(room.sync([person]),[]);
    const resident=parent.getObjectByName('resident:P15');
    assert.ok(resident.getObjectByProperty('isSkinnedMesh',true));
    assert.deepEqual(resident.position.toArray(),[2,0,3]);
    room.sync([]);
    assert.equal(parent.children.length,0);
    assert.ok(!castResidency().some(source=>source.url===url));
  }finally{room.dispose();}
});
test('all 192 baked cells in both atlas variants have an upright, directional alpha silhouette',assets,async()=>{
  const sharp=createRequire(new URL('../server/package.json',import.meta.url))('sharp');
  for(const [folder,width] of [['assets',1536],['assets_lite',768]]){
    const b=imageBytes(readGlb(blob(folder+'/npc4_cast_atlas.glb')),0);
    const {data,info}=await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const w=width/24,h=w*2;assert.deepEqual([info.width,info.height],[width,8*h]);
    for(let y=0;y<8;y++)for(let pose=0;pose<3;pose++){
      const directions=new Set();
      for(let angle=0;angle<8;angle++){
        const x=pose*8+angle,hash=createHash('sha256');let pixels=0,top=h,bottom=-1;
        for(let v=0;v<h;v++){
          const start=((y*h+v)*width+x*w)*4,row=data.subarray(start,start+w*4);
          hash.update(row);
          for(let u=0;u<w;u++)if(row[u*4+3]>127){pixels++;top=Math.min(top,v);bottom=Math.max(bottom,v);}
        }
        assert.ok(pixels>w*h*.065&&pixels<w*h*.70&&bottom-top>h*.39,'cell '+[folder,x,y,top,bottom,pixels]);
        directions.add(hash.digest('hex'));
      }
      assert.equal(directions.size,8,'eight distinct views of '+[folder,y,pose]);
    }
  }
});
test('three reserved market stools, two dock jobs and at most two square walkers reuse existing slots',()=>{
 const make=(id,role,authored=false)=>({id,role:{id:role,base:'P2'},preset:{},home:{x:-200,z:190},x:-200,z:190,authored,mobile:authored});
 const actors=[...Array.from({length:3},(_,i)=>make('ambient:07:'+i,'07')),make('dock','19'),make('worker','17'),
    ...Array.from({length:4},(_,i)=>({...make('street:'+i,'38',true),x:i%2?-12:-220,z:i%2?88:164})),{...make('coba','03'),namedRef:{}},{...make('loc_ho','39'),namedRef:{}}];
 const slots=[...actors];assignCityCast(actors,Array(4).fill({}),{groundHeight:()=>2,footSurfaceY:()=>2},2500);
 assert.equal(actors.length,slots.length);assert.ok(actors.every((a,i)=>a===slots[i]));
 assert.equal(actors.filter(a=>a.castSite==='fish-stall'&&a.sit&&a.role.base==='P11').length,3);
 assert.equal(actors.filter(a=>['pier','quay'].includes(a.castSite)&&a.role.base==='P14').length,2);
 assert.deepEqual(actors.filter(a=>['P12','P13'].includes(a.role.base)).map(a=>a.role.base),['P12','P13']);
 assert.deepEqual(actors.slice(-2).map(a=>a.role.base),['P11','P9']);
 assert.deepEqual(NPC4_BUDGETS.map(b=>b.total),[24,56,112,176]);assert.equal(chooseLOD(60,'mid',3),'far');
});
test('sparse low-tier registry reuses two existing positions and preserves the reservation objects',()=>{
 const actors=[0,1].map(i=>({id:'street:'+i,role:{id:'38'},preset:{},home:{x:330+i,z:600},x:330+i,z:600,yaw:0,authored:true,mobile:false}));
 const homes=actors.map(a=>a.home);
 assignCityCast(actors,[{},{}],{groundHeight:()=>2,footSurfaceY:()=>2},1800,[],(x,z)=>({x,z}));
 assert.deepEqual(actors.map(a=>a.role.base),['P12','P13']);
 assert.ok(actors.every((a,i)=>a.home===homes[i]&&a.castSite==='square'));
});
test('reviewed NPC4 inverse recovers dispatch and rejects an unrelated mutation',pinnedCommit(dispatch,'make the dispatch commit available locally'),()=>{
 const s=readFileSync(new URL('../js/npc4.js',import.meta.url),'utf8'),prior=execFileSync('git',['show',dispatch+':js/npc4.js'],{cwd:root,timeout:30000,encoding:'utf8'});
 assert.equal(beforeNpcMeshy7(s),prior);assert.notEqual(beforeNpcMeshy7(s+'\n// unrelated change\n'),prior);
 assert.throws(()=>beforeNpcMeshy7(s.replace('if(a.cast){const row=','if(false){const row=')));
});
