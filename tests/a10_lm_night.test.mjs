// A10: CPU geometry/material contracts; original snapshots from the supplied base 62aea8d.
import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const K = await import('../js/lm/kit.js');
const cases = {
  primitives: B => { B.box(0, 1, 0, 2, 2, 2); B.cyl(4, 0, 0, 3, 1); B.prism([[0, 0], [2, 0], [1, 2]], 0, 1); },
  transforms: B => { B.push().translate(1, 2, 3).rotateY(.4).rotateX(.2).rotateZ(.1).box2(0, 0, 0, 1, 2, 3).pop(); B.push(); B.onWall([0, 0], [5, 3]); B.wall(5, 0, 4, [{u0: 1, u1: 2, v0: 1, v1: 3, arch:'semi'}]); B.pop(); },
  surfaces: B => { B.sweep([[0,0],[4,0],[4,3]],[[0,0],[.3,.2],[0,.4]]); B.tube([[0,0,0],[1,1,0],[2,1,1]],.2); B.loft([[[0,0,0],[1,0,0],[1,0,1]],[[0,2,0],[1,2,0],[1,2,1]]]); B.flatPoly([[0,0],[1,0],[0,1]],0); B.flatPolyZ([[0,0],[1,0],[0,1]],0); },
  column: B => K.column(B,0,0,0,4),
  pier: B => K.pier(B,0,0,0,4),
  balustrade: B => K.balustrade(B,[[0,0],[4,0],[4,3]],0),
  ironFence: B => K.ironFence(B,[[0,0],[5,0]],0),
  windowUnit: B => K.windowUnit(B,0,0,2,3),
  steps: B => K.steps(B,0,0,1,4,4),
  hipRoof: B => K.hipRoof(B,-4,-3,4,3,4),
  gableRoof: B => K.gableRoof(B,-4,-3,4,3,4),
  vnRoof: B => K.vnRoof(B,-6,-4,6,4,3),
  vnRidge: B => K.vnRidge(B,K.vnRoof(B,-6,-4,6,4,3)),
  dome: B => K.dome(B,0,0,5,2),
  flagpole: B => K.flagpole(B,0,0,0,6),
  spire: B => K.spire(B,0,0,4,2,6),
  pinnacle: B => K.pinnacle(B,0,0,4,1,3),
  buttress: B => K.buttress(B,0,0,5),
  roseWindow: B => K.roseWindow(B,0,3,1),
  clockFace: B => K.clockFace(B,0,3,1),
  pediment: B => K.pediment(B,-3,3,4,0),
  colonnade: B => K.colonnade(B,-6,6,0,0,4),
  mansardRoof: B => K.mansardRoof(B,-6,-4,6,4,5),
  tieredVnRoof: B => K.tieredVnRoof(B,-6,-4,6,4,3),
  tamQuan: B => K.tamQuan(B,0,0,0),
  bell: B => K.bell(B,0,0,0,2),
};
function snapshot(opt) {
  return Object.fromEntries(Object.entries(cases).map(([name, build]) => {
    const B = new K.Builder(undefined,opt); build(B);
    const counts = [...B.bufs].map(([key,b])=>[key,b.p.length/3,b.i.length/3]);
    const hash = createHash('sha256');
    for(const [,b] of B.bufs) for(const key of ['p','n','c','u','i']) hash.update(JSON.stringify(b[key]));
    return [name,{counts,hash:hash.digest('hex')}];
  }));
}
const BASE = /* Base: all 26 public construction helpers, TIER 1 and 3. */ {"1":{"primitives":{"counts":[["stucco|core",65,43]],"hash":"e99aef1946ac690a86ff103b66183289e6819758f579c81af665f03e00446d48"},"transforms":{"counts":[["stucco|core",99,43],["flat|core",21,7]],"hash":"538591f1fba5519dc496fca27d8bdc498568994d23e9ff606084fd7b82d3fc0c"},"surfaces":{"counts":[["stucco|core",64,50]],"hash":"7434454200d4e8cfed612ed502da02342953b8d960b7aa97b10adcdff5afbc17"},"column":{"counts":[["stucco|core",224,178]],"hash":"d96553ddcd137ccef69860f4f66a99fa9aee579efcdb3d582525a23a8bf44a3a"},"pier":{"counts":[["stucco|core",56,28]],"hash":"1fbb2ad3d89832926633798a5c0afffefd485b9ec4ecdeda5c906b78eab2d02b"},"balustrade":{"counts":[["stucco|core",152,72],["cutout|core",8,4]],"hash":"00e9fff67c4f53fc8b3c5fd8c1075b9dcf7d12886b06f1da0398ccbfe73129fd"},"ironFence":{"counts":[["stucco|core",132,66],["cutout|core",4,2],["flat|core",48,24]],"hash":"40ba90e0a964c1626fb297150d647bc3568cffff1b5fa77718d09bd967b1c39d"},"windowUnit":{"counts":[["stucco|core",60,30],["glass|core",6,2]],"hash":"eff7b8e1c16f579f6e31a2eb2277ac5c63a7e557360e6fb494d4fbd8d7f1855a"},"steps":{"counts":[["stone|core",80,40]],"hash":"92ed5f0945aa4802f25df8fd60b2b99ea74b499d1fc1e5abc408c2229c5964aa"},"hipRoof":{"counts":[["tileFR|core",14,6],["flat|core",20,10]],"hash":"7a700dbb4c5c6cab84368f421b977488cbb67e6c58145d24121dbaa36f5dacd5"},"gableRoof":{"counts":[["tileFR|core",8,4],["flat|core",8,4],["stucco|core",6,2]],"hash":"18485d232b2539c6a52ee5d46533bb74cd4b70a769f0ac1b9d5c52346ee94089"},"vnRoof":{"counts":[["tileVN|core",322,154],["wood|core",434,210]],"hash":"60139ed19593b9af9a7bbe57a417cad64a73e7740b0c74f27a141576265aaaf2"},"vnRidge":{"counts":[["tileVN|core",322,154],["wood|core",434,210],["stucco|core",500,654]],"hash":"e18003b5c3cd7f5e0a4bee9630527133b0ecac8c1d1ba79c351071c4477545d3"},"dome":{"counts":[["stucco|core",146,130],["stone|core",146,130]],"hash":"a888e2ecbad46dbb346d5d248a0216d46c02b4f01544919cb488b7f9afd91443"},"flagpole":{"counts":[["flat|core",82,36]],"hash":"31c464e4052c015652632b94cea207bd8f9a255d8489834d2a90401432016370"},"spire":{"counts":[["stone|core",64,32],["slate|core",64,32],["flat|core",20,16]],"hash":"957a9ccd6560117463acd7c7b3d9d599c0645b2d37511ccb3a95988a3900b9cb"},"pinnacle":{"counts":[["stone|core",60,30]],"hash":"b5df156fd0989bf03d343214956c238aac6bd1bf81074fa1aa643f71e8e4db5b"},"buttress":{"counts":[["stucco|core",68,32],["stone|core",8,4]],"hash":"eff689f5ec5389800c3be7fa794bc8bd2181b82ca513729adac4f6c0bbd8eac4"},"roseWindow":{"counts":[["stone|core",422,296],["glass|core",48,16]],"hash":"3513b3a00d8dceaca6f5a15337fe5493cf09bd547e2f39eb12604f09ae066ba1"},"clockFace":{"counts":[["flat|core",462,264]],"hash":"a7fc2c4911dbedb9ac7de8d96804dcece4aaab400c764204557df8d46a0b561b"},"pediment":{"counts":[["stucco|core",78,38]],"hash":"75a5748190d764c4c8d48f284926d7fc81d1a70c840fa1d21d32b955aa246634"},"colonnade":{"counts":[["stucco|core",1392,1092]],"hash":"2f389b87fc60a08bc27e56b4b65c6bb43511c26c2c5df8950f0d3490171169b2"},"mansardRoof":{"counts":[["flat|core",20,10],["slate|core",30,14],["stucco|core",48,24]],"hash":"c2344c82a7ead8a4efa9224587bb63856c0bae274852f255c130dd63111d00d4"},"tieredVnRoof":{"counts":[["tileVN|core",644,308],["wood|core",884,428]],"hash":"9f3c4d84d70e55129e819ef39d3b4b77aa82fe42f41b2d08ad410f3942c930b9"},"tamQuan":{"counts":[["stucco|core",2204,2700],["wood|core",1824,884],["tileVN|core",1288,616]],"hash":"f9ae36d19457fed1fd552935a453cde7b5019a66309182524010ca57229a8717"},"bell":{"counts":[["bronze|core",109,87]],"hash":"8413d4e8fb395797ac6ae9b22bbf7d5d29e7438a7a063d4175f92c6e287b2290"}},"3":{"primitives":{"counts":[["stucco|core",65,43]],"hash":"e99aef1946ac690a86ff103b66183289e6819758f579c81af665f03e00446d48"},"transforms":{"counts":[["stucco|core",141,61],["flat|core",39,13]],"hash":"8e6c65c9562c1f6f7ed847028c7311fe1fd894c7a1f4224c6c1518083b14f201"},"surfaces":{"counts":[["stucco|core",64,50]],"hash":"7434454200d4e8cfed612ed502da02342953b8d960b7aa97b10adcdff5afbc17"},"column":{"counts":[["stucco|core",378,332]],"hash":"ed884e220449fc0d668a63a61a82347c4811072db303c081f472a89264413d83"},"pier":{"counts":[["stucco|core",56,28]],"hash":"1fbb2ad3d89832926633798a5c0afffefd485b9ec4ecdeda5c906b78eab2d02b"},"balustrade":{"counts":[["stucco|core",1672,832]],"hash":"7f6681713196d5c203e95cb50a54fd2987c4ef2962c0bf6bf0facd9e9e4d141f"},"ironFence":{"counts":[["stucco|core",352,266],["cutout|core",4,2],["flat|core",1328,664]],"hash":"3120d4d36e1c2b92a8d96b8a00a760b1f177684ae1ee70917d013ad4934ae3a5"},"windowUnit":{"counts":[["stucco|core",60,30],["glass|core",6,2]],"hash":"eff7b8e1c16f579f6e31a2eb2277ac5c63a7e557360e6fb494d4fbd8d7f1855a"},"steps":{"counts":[["stone|core",80,40]],"hash":"92ed5f0945aa4802f25df8fd60b2b99ea74b499d1fc1e5abc408c2229c5964aa"},"hipRoof":{"counts":[["tileFR|core",14,6],["flat|core",20,10]],"hash":"7a700dbb4c5c6cab84368f421b977488cbb67e6c58145d24121dbaa36f5dacd5"},"gableRoof":{"counts":[["tileFR|core",8,4],["flat|core",8,4],["stucco|core",6,2]],"hash":"18485d232b2539c6a52ee5d46533bb74cd4b70a769f0ac1b9d5c52346ee94089"},"vnRoof":{"counts":[["tileVN|core",1316,644],["wood|core",1540,756]],"hash":"dbdd8a42d366c0374f5fd9a59a49450c52f4bf7aff289a786586051000303031"},"vnRidge":{"counts":[["tileVN|core",1316,644],["wood|core",1540,756],["stucco|core",796,1156]],"hash":"e3597169936b162fae23f6788f352d0a149e11a357420519961143580fd51f7c"},"dome":{"counts":[["stucco|core",596,836],["stone|core",486,460]],"hash":"80091846d3c439e88c126a601cf7e23e32eaf56d5af9ecce2acef2325799c399"},"flagpole":{"counts":[["flat|core",82,36]],"hash":"31c464e4052c015652632b94cea207bd8f9a255d8489834d2a90401432016370"},"spire":{"counts":[["stone|core",64,32],["slate|core",64,32],["flat|core",36,32]],"hash":"8b10990fb2ccda6e407dc10a415508cd4c0f1e56c5aeb28b63a41b1b9cf74e6b"},"pinnacle":{"counts":[["stone|core",88,54]],"hash":"b8f1aaf22ce228d8d21633842799469a4fb65fed70bca50e3671dff60ab941de"},"buttress":{"counts":[["stucco|core",68,32],["stone|core",8,4]],"hash":"eff689f5ec5389800c3be7fa794bc8bd2181b82ca513729adac4f6c0bbd8eac4"},"roseWindow":{"counts":[["stone|core",1074,1408],["glass|core",96,32]],"hash":"c07c84c7eafb5014365cfea7ce5a45713772791f3a38bcf588cf49c611fc881a"},"clockFace":{"counts":[["flat|core",588,362]],"hash":"d78a264710fb0b268b3ac5e618b6556673ac25855ed59e3f8d4a5a1f47cd9f8d"},"pediment":{"counts":[["stucco|core",78,38]],"hash":"75a5748190d764c4c8d48f284926d7fc81d1a70c840fa1d21d32b955aa246634"},"colonnade":{"counts":[["stucco|core",2316,2016]],"hash":"e60a1e18645af5e50d84230e5326d1c78f87391ece3b9d06eb29ecea83e05031"},"mansardRoof":{"counts":[["flat|core",20,10],["slate|core",30,14],["stucco|core",48,24]],"hash":"c2344c82a7ead8a4efa9224587bb63856c0bae274852f255c130dd63111d00d4"},"tieredVnRoof":{"counts":[["tileVN|core",2632,1288],["wood|core",3096,1520]],"hash":"65fd9539aaa1a3665533b4cd306ac471ea7e1cbde0f08ca870904c39d045ccd4"},"tamQuan":{"counts":[["stucco|core",2672,3424],["wood|core",6248,3068],["tileVN|core",5264,2576]],"hash":"d0c21a290a086feda1c57d6334e79834e05d0e88cdd57a1be23719b247f113e7"},"bell":{"counts":[["bronze|core",200,164]],"hash":"76b70cfc9b5119e3b5853ac5f4e780ace23c886136b6696d2391b455dfd30d2b"}}};
if (process.env.A10_PROBE) console.log(JSON.stringify(await probeLandmarks()));
else if (process.env.A10_SNAPSHOT) console.log(JSON.stringify(snapshot(),null,1));
else {
  test('all existing geometry helpers retain base counts AND vertex data with night options off',()=> {
    const tier = +(process.env.HP_TIER || 3);
    assert.deepEqual(snapshot(),BASE[tier]);
    assert.deepEqual(snapshot({night:false}),BASE[tier]);
    assert.deepEqual(snapshot({night:{}}),BASE[tier]);
  });
  test('default materials keep the base surface contracts',()=>{
    assert.deepEqual(K.MAT_KEYS,['flat','stucco','stone','tileFR','tileVN','wood','louvre','glass','cutout','bronze','slate','brick']);
    const B=new K.Builder(); cases.vnRidge(B);const out=B.flush({add(){}},'base');
    assert.equal(out.meshes.length,out.calls.length);
    for(const m of out.meshes) { assert.equal(m.geometry.attributes.lmNight,undefined); assert.equal(m.userData.noMerge,undefined); }
    assert.equal(K.signMaterial('ĐỀN NGHÈ'),K.signMaterial('ĐỀN NGHÈ'));
    for(const key of K.MAT_KEYS)assert.equal(K.material(key),K.material(key));
  });
}

async function probeLandmarks() {
  const THREE=await import('three');
  const {makeCtx,TARGETS}=await import('../js/lm/index.js');
  const terrain=await import('../js/terrain.js');
  const reports={};
  for(const name of ['chuahang','dinhhk','dennghe','baotang']){
    const world={lmMasses:[],facadeMats:[],roadNet:null},meshes=[];
    const scene={add(m){meshes.push(m);}};
    const deps={world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck,colliders:[],addCollider(){},lmSolid(){},lmSolids:[]};
    const {k,pend}=makeCtx(name,TARGETS[name],deps,scene);
    await(await import('../js/lm/'+name+'.js')).default.build(k);
    let triangles=0,degenerate=0,glowing=0,feathered=0;
    for(const B of pend.builders)for(const b of B.bufs.values()){
      triangles+=b.i.length/3;
      for(let j=0;j<b.i.length;j+=3){
        const [a,c,d]=b.i.slice(j,j+3).map(v=>v*3),p=b.p;
        const ux=p[c]-p[a],uy=p[c+1]-p[a+1],uz=p[c+2]-p[a+2],vx=p[d]-p[a],vy=p[d+1]-p[a+1],vz=p[d+2]-p[a+2];
        if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2<1e-6)degenerate++;
      }
      for(let j=0;j<(b.e?.length||0);j+=2){if(b.e[j]>0)glowing++;if(b.e[j+1]<.99)feathered++;}
    }
    for(const B of pend.builders)B.flush(scene,'lmp_'+name);
    let gpuTriangles=0;
    for(const m of meshes){
      gpuTriangles+=(m.geometry.index.count/3)*(m.isInstancedMesh?m.count:1);
      assert.equal(m.geometry.groups.length,0,name+' stays one draw per material');
      const mask=m.geometry.attributes.lmNight;
      assert.ok(mask,name+' retains its night channel');
      assert.equal(mask.count,m.geometry.attributes.position.count);
      assert.equal(m.userData.noMerge,true,'freezeStatic must not strip this attribute');
      for(const v of mask.array)assert.ok(Number.isFinite(v));
      if(name==='chuahang'){
        const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),matrix=new THREE.Matrix4();
        const p=m.geometry.attributes.position,ix=m.geometry.index;
        for(let j=0;j<(m.isInstancedMesh?m.count:1);j++){
          if(m.isInstancedMesh)m.getMatrixAt(j,matrix);else matrix.identity();
          for(let i=0;i<ix.count;i+=3){
            a.fromBufferAttribute(p,ix.getX(i)).applyMatrix4(matrix);b.fromBufferAttribute(p,ix.getX(i+1)).applyMatrix4(matrix);c.fromBufferAttribute(p,ix.getX(i+2)).applyMatrix4(matrix);
            assert.ok(b.sub(a).cross(c.sub(a)).length()/2>=1e-6,m.name+' Float32 triangle area');
          }
        }
      }
    }
    assert.equal(gpuTriangles,triangles,name+' audit includes ALL instances');
    reports[name]={triangles,calls:meshes.length,degenerate,glowing,feathered,instances:meshes.filter(m=>m.isInstancedMesh).map(m=>m.count),
      textures:meshes.filter(m=>m.material.map).map(m=>({name:m.name,size:[m.material.map.image.width,m.material.map.image.height]}))};
  }
  const {buildOperaBanners,operaBannerAtlas}=await import('../js/opera_banners.js');
  const atlas=operaBannerAtlas(),m=buildOperaBanners(),tex=atlas.tex;
  const regions=['main','left','right','plaque','board','flag','back','steel'];
  for(let i=0;i<regions.length;i++){
    const a=atlas.rect(regions[i]);
    assert.ok(a.every(v=>v>=0&&v<=1),regions[i]+' stays inside the atlas');
    for(let j=0;j<i;j++){
      const b=atlas.rect(regions[j]);
      const overlap=Math.min(a[2],b[2])>Math.max(a[0],b[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]);
      assert.equal(overlap,false,regions[i]+' must not cover '+regions[j]+' or its Vietnamese text');
    }
  }
  assert.ok(m.isMesh&&!Array.isArray(m.material),'legacy banners share one material');
  const operaMeshes=[],operaScene={add(m){operaMeshes.push(m);}};
  const {k:operaCtx,pend:operaPend}=makeCtx('nhahat',TARGETS.nhahat,
    {world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck,colliders:[],addCollider(){},lmSolid(){},lmSolids:[]},operaScene);
  await(await import('../js/lm/nhahat.js')).default.build(operaCtx);
  for(const B of operaPend.builders)B.flush(operaScene,'lmp_nhahat');
  const banners=operaMeshes.filter(m=>m.name.endsWith('_nh_banners'));
  for(const b of banners){assert.equal(b.geometry.groups.length,0);assert.equal(b.material.map,tex);assert.ok(!Array.isArray(b.material));}
  reports.opera={calls:1,triangles:m.geometry.index.count/3,groups:m.geometry.groups.length,atlas:[tex.image.width,tex.image.height],
    proceduralCalls:banners.length,proceduralTriangles:banners.reduce((n,b)=>n+b.geometry.index.count/3,0)};
  return reports;
}

if(!process.env.A10_PROBE&&!process.env.A10_SNAPSHOT){
  test('night mask and facade wash add no geometry or material bucket; daylight remains the same material',async()=>{
    const THREE=await import('three'),source=K.material('stucco'),originalCompile=source.onBeforeCompile;
    const B=new K.Builder({ox:20,oz:30,th:.2,y0:2},{night:{wash:.5,height:10}});
    B.mat('stucco').quad([0,0,0],[2,0,0],[2,10,0],[0,10,0]);
    B.light(.8).quad([3,2,0],[4,2,0],[4,3,0],[3,3,0]).light(0);
    const result=B.flush({add(){}},'mask');assert.equal(result.calls.length,1);assert.equal(result.tris,4);
    const mesh=result.meshes[0],mask=mesh.geometry.attributes.lmNight;
    assert.equal(mask.getX(0),0);assert.ok(mask.getY(0)>.49);assert.equal(mask.getY(2),0);
    assert.ok(mask.getX(4)>.79);assert.equal(mask.getZ(4),1);
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
    mesh.material.onBeforeCompile(shader);
    assert.ok(shader.uniforms.uLmNight);assert.match(shader.fragmentShader,/uLmNight \* \(/);
    assert.match(shader.fragmentShader,/diffuseColor\.rgb/);assert.match(shader.vertexShader,/attribute vec3 lmNight/);
    assert.equal(source.onBeforeCompile,originalCompile,'the globally shared default material is untouched');
    assert.equal(K.nightMaterial(source),mesh.material,'opted materials share their shader and uniform');
  });

  test('large tiled roof is opt-in, has a darker eave and reduces hidden underside tessellation',()=>{
    const a=new K.Builder(),b=new K.Builder();
    K.vnRoof(a,-12,-5,12,5,4);K.vnRoof(b,-12,-5,12,5,4,{large:true});
    assert.ok(b.tris<a.tris);const colors=b.bufs.get('tileVN|core').c;
    assert.ok(Math.max(...colors)-Math.min(...colors)>.015);
  });

  test('all four tiers meet actual draw budgets, pagoda area/budget and atlas limits',()=>{
    for(const tier of [0,1,2,3]){
      const run=spawnSync(process.execPath,[fileURLToPath(import.meta.url)],{env:{...process.env,HP_TIER:String(tier),A10_PROBE:'1'},encoding:'utf8',timeout:90000,maxBuffer:4*1024*1024});
      assert.equal(run.status,0,run.stderr||run.stdout);
      const r=JSON.parse(run.stdout);
      for(const name of ['chuahang','dinhhk','dennghe','baotang'])assert.ok(r[name].calls<=6,`${name} TIER ${tier}: ${r[name].calls}`);
      assert.ok(r.chuahang.triangles<=(tier<=1?12000:35000),JSON.stringify(r.chuahang));
      assert.equal(r.chuahang.degenerate,0,'area < 1e-6 m², including expanded instances');
      assert.ok(r.chuahang.instances.some(n=>n>10));assert.equal(r.chuahang.instances.length,2,'both ridge ornaments and tiles are GPU instances');assert.ok(r.chuahang.feathered>0);assert.ok(r.chuahang.glowing>0);
      assert.ok(r.dinhhk.glowing>0);assert.ok(r.dennghe.glowing>0);assert.ok(r.dennghe.calls<=4);
      assert.deepEqual(r.dennghe.textures.find(t=>t.name.endsWith('_atlas')).size,[512,512]);
      assert.equal(r.opera.calls,1);assert.equal(r.opera.groups,0);
      assert.equal(r.opera.proceduralCalls,1,'the active procedural Opera also merges every banner in one draw');
      assert.ok(r.opera.proceduralTriangles>0);
      assert.deepEqual(r.opera.atlas,tier<=1?[512,256]:[1024,512]);
    }
  });

  test('Opera boards have closed steel backs, two legs, face the entrance and share one display draw',async()=>{
    const THREE=await import('three'),O=await import('../js/opera_banners.js');
    const {LM,LM_FACE,EXTRAS}=await import('../js/mapdata.js');
    const g=O.operaBoardGeometry();g.computeBoundingBox();assert.ok(Math.abs(g.boundingBox.max.z-g.boundingBox.min.z-.15)<1e-6,'physical total depth is 15 cm');assert.equal(g.userData.thickness,.15);assert.equal(g.userData.legs,2);assert.equal(g.groups.length,0);
    const norm=g.attributes.normal;assert.ok([...norm.array].every(Number.isFinite));
    const scene=new THREE.Scene(),world={groundHeight:()=>2,farHideList:[]};
    const x=LM.opera[0]+40,z=LM.opera[1]+45;
    const board=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.2,.16),new THREE.MeshLambertMaterial());board.position.set(x,4.4,z);
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.12,.15,2.2,6),new THREE.MeshLambertMaterial());post.position.set(x,3.1,z);
    const icon=new THREE.Mesh(new THREE.CircleGeometry(.34,12),new THREE.MeshBasicMaterial());icon.position.set(x,4.4,z+.09);
    const flag=new THREE.Mesh(new THREE.PlaneGeometry(4,2.6),new THREE.MeshLambertMaterial());flag.userData.dyn=true;
    flag.position.set(EXTRAS.square[0]+LM_FACE.opera[0]*9+20,16.5,EXTRAS.square[1]+LM_FACE.opera[1]*9-6);
    const unrelated=board.clone();unrelated.position.x+=300;
    scene.add(board,post,icon,flag,unrelated);world.farHideList.push([board,x,z]);
    assert.deepEqual(O.finishOperaDisplays({scene,world}),{boards:1,flag:true,displayCalls:1,bannerCalls:1});
    for(const old of [board,post,icon,flag])assert.equal(old.parent,null);
    assert.equal(unrelated.parent,scene);assert.equal(world.farHideList.length,0);
    const merged=scene.getObjectByName('opera_displays');assert.ok(merged);assert.equal(merged.geometry.groups.length,0);assert.ok(!Array.isArray(merged.material));
    const [u0,v0,u1,v1]=O.operaBannerAtlas().rect('board'),uv=merged.geometry.attributes.uv,n=merged.geometry.attributes.normal;
    const toEntry=new THREE.Vector3(LM.opera[0]+LM_FACE.opera[0]*15-x,0,LM.opera[1]+LM_FACE.opera[1]*15-z).normalize();
    const face=[];
    for(let i=0;i<uv.count;i++)if(uv.getX(i)>=u0-1e-6&&uv.getX(i)<=u1+1e-6&&uv.getY(i)>=v0-1e-6&&uv.getY(i)<=v1+1e-6)face.push(i);
    assert.equal(face.length,4);for(const i of face)assert.ok(new THREE.Vector3().fromBufferAttribute(n,i).dot(toEntry)>.9999);
    const count=scene.children.length;O.finishOperaDisplays({scene,world});assert.equal(scene.children.length,count,'idempotent world hook');
  });
}
