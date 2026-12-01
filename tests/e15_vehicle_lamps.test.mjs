import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFileSync} from 'node:fs';
import {assertLampDelta} from './helpers/nx36b_lamp_contract.mjs';
register('./net/loader.mjs',import.meta.url);
const M=await import('../js/models_kit.js'),T=await import('../lib/three.module.js');
const BASE={sedan:2044,hatch:2100,suv:2080,mpv:2128,van:2128,truck:998,scooter_1:1052,scooter_2:1072,underbone_1:1176,underbone_2:1196,bigscooter_1:1100,bigscooter_2:1120};
const cases=[...M.CAR_TYPES.map(type=>[type,()=>M.carGeometry(type),false]),...M.BIKE_TYPES.flatMap(type=>[1,2].map(det=>[type+'_'+det,()=>M.motorbikeGeometry(type,{det}),true]))];
for(const [name,make,bike] of cases)test(`E15 ${name}: structured proud head/tail lenses and fixed budget`,()=>{
 const g=make(),p=g.attributes.position,k=g.attributes.aKit,ix=g.index.array;
 for(const [facing,core,lens] of [[1,M.CH.HEAD_CORE,M.CH.HEAD_LENS],[-1,M.CH.TAIL_CORE,M.CH.TAIL_LENS]]){
  assert.ok(Number.isInteger(core)&&Number.isInteger(lens),`${name}: missing core/lens lamp codes`);
  for(const side of bike?[0]:[-1,1]){
   const vertices=Array.from({length:p.count},(_,i)=>i).filter(i=>k.getX(i)===core&&(!side||p.getX(i)*side>0));
   assert.ok(vertices.length,`${name}: core at ${facing}/${side}`);
   assert.ok(Array.from(k.array).some((v,i)=>i%4===0&&v===lens),`${name}: surround`);
   const center=new T.Vector3();for(const j of vertices)center.add(new T.Vector3().fromBufferAttribute(p,j));center.divideScalar(vertices.length);
   const ray=new T.Ray(center.clone().add(new T.Vector3(0,0,facing*.5)),new T.Vector3(0,0,-facing)),hit=new T.Vector3(),hits=[];
   for(let i=0;i<ix.length;i+=3){const ids=Array.from(ix.slice(i,i+3));if(ids.some(j=>k.getY(j)!==0))continue;const v=ids.map(j=>new T.Vector3().fromBufferAttribute(p,j));if(ray.intersectTriangle(...v,false,hit))hits.push({d:ray.origin.distanceTo(hit),ch:k.getX(ids[0]),z:hit.z});}
   hits.sort((a,b)=>a.d-b.d);assert.ok(hits.length);assert.ok([core,lens].includes(hits[0].ch),`${name}: body/bezel occludes lamp ${facing}/${side}`);
   const bezel=hits.find(h=>h.ch===M.CH.FIX&&h.d>hits[0].d+.005);assert.ok(bezel,`${name}: bezel backing at lamp centre`);
   assert.ok((hits[0].z-bezel.z)*facing>=.012-1e-5,`${name}: cover must stand >=12 mm proud`);
  }
 }
 const cap=bike?1200:name==='truck'?1014:Math.min(2500,BASE[name]+80);assert.ok(M.triCount(g)<=cap,`${name}: ${M.triCount(g)} > ${cap}`);
 if(bike&&1200-BASE[name]<10)assert.ok(M.triCount(g)<=BASE[name]);
 assert.deepEqual(g.groups,[]);assert.deepEqual(Object.keys(g.attributes).sort(),['aKit','color','normal','position']);g.dispose();
});
function capturePair(std){
 const vendor=T.ShaderLib[std?'standard':'lambert'];
 const unpatched={uniforms:{},vertexShader:vendor.vertexShader,fragmentShader:vendor.fragmentShader};
 const patched={...unpatched,uniforms:{}};M.kitMaterial({std}).onBeforeCompile(patched);
 return {unpatched,patched};
}
function capture(std){return capturePair(std).patched;}
test('E15FU clear head glass has cool tint, smooth highlights and a separate dark gasket',()=>{
 for(const [name,make] of cases){
  const g=make(),p=g.attributes.position,k=g.attributes.aKit,n=g.attributes.normal,c=g.attributes.color;
  const ids=Array.from({length:k.count},(_,i)=>i).filter(i=>k.getX(i)===M.CH.HEAD_LENS&&n.getZ(i)>.8&&Math.abs(n.getX(i))>.02);
  assert.ok(ids.length>=4,`${name}: convex lens normals are missing`);
  for(const i of ids){
   assert.ok(k.getW(i)<.1,`${name}: glossy glass roughness`);
   assert.ok(c.getZ(i)>c.getY(i)&&c.getY(i)>c.getX(i),`${name}: blue-grey glass tint`);
   assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-6,`${name}: unit lens normal`);
  }
  const lensY=ids.map(i=>p.getY(i));
  const lower=ids[lensY.indexOf(Math.min(...lensY))],upper=ids[lensY.indexOf(Math.max(...lensY))];
  assert.ok(c.getY(upper)>c.getY(lower)+.01,`${name}: day highlight must survive Lambert`);
  const reflector=Array.from({length:k.count},(_,i)=>i).filter(i=>k.getX(i)===M.CH.HEAD_CORE),want=new T.Color(0x7d848a);
  for(const i of reflector)for(const [key,value] of [['X',want.r],['Y',want.g],['Z',want.b]])assert.ok(Math.abs(c['get'+key](i)-value)<1e-6,`${name}: reflector albedo must remain fixed`);
  const dark=Array.from({length:k.count},(_,i)=>i).some(i=>k.getX(i)===M.CH.FIX&&n.getZ(i)>.9&&c.getX(i)<.03&&c.getY(i)<.03&&c.getZ(i)<.04);
  assert.ok(dark,`${name}: dark front gasket`);g.dispose();
 }
});
test('E15 shader: parked/night gates, core contrast and legacy emission',()=>{
 for(const std of [false,true]){const sh=capture(std),v=sh.vertexShader,f=sh.fragmentShader;
 assert.match(v,/vKitLamp = kitBit\(12\.0\) > 0\.5 \? 0\.0/);
 assert.match(v,/ch > 24\.5 && ch < 28\.5/);
 assert.match(f,/vec3\(2\.6, 2\.4, 2\.0\) : vec3\(1\.6, 0\.05, 0\.03\)\) \* uNight/);
 for(const code of [5,6,7,8])assert.ok(f.includes(`vKitLamp > ${code-.5} && vKitLamp < ${code+.5}`),`new lamp ${code} branch`);
 const rows=[...f.matchAll(/if \(vKitLamp > ([\d.]+) && vKitLamp < [\d.]+\) totalEmissiveRadiance \+= vec3\(([^)]+)\) \* uNight;/g)].map(m=>[+m[1]+.5,m[2].split(',').map(Number)]),lum=a=>a[0]*.2126+a[1]*.7152+a[2]*.0722,map=new Map(rows);
 assert.ok(lum(map.get(5))>=1.3*lum(map.get(6)));assert.ok(lum(map.get(7))>=1.3*lum(map.get(8)));
 }
});

test('E15 allowed shader statements are pinned; interfaces and texture reads equal base',()=>{
 const src=readFileSync(new URL('../js/models_kit.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 const literal=JSON.parse(readFileSync(new URL('../tools/qa/e15/lamp_statements.json',import.meta.url),'utf8'));
 for(const [a,b,want] of literal){const lo=src.indexOf(a),hi=src.indexOf(b,lo);assert.ok(lo>=0&&hi>lo);assert.equal(src.slice(lo,hi),want,a);}
 const old=JSON.parse(readFileSync(new URL('../tools/qa/e15/lamp_shader_base.json',import.meta.url),'utf8'));
 const history=JSON.parse(readFileSync(new URL('./fixtures/nx36b/history_interface.json',import.meta.url),'utf8'));
 for(const std of [false,true])assertLampDelta({...capturePair(std),historicalPatched:old[std],historicalVendor:history.rows[std],label:std?'standard':'lambert'});
});

test('E15 every emitted geometry channel decodes through the PARKED gate; amber stays off',()=>{
 const sh=capture(true),expression=sh.vertexShader.match(/vKitLamp = ([^;]+);/)[1];
 const decode=Function('ch','kitBit','return ('+expression+');');
 const expected=new Map([[M.CH.HEAD,1],[M.CH.TAIL,2],[M.CH.SIGN,3],[M.CH.AMBER,4],[M.CH.HEAD_CORE,5],[M.CH.HEAD_LENS,6],[M.CH.TAIL_CORE,7],[M.CH.TAIL_LENS,8]]);
 for(const [ch,lamp] of expected){assert.equal(decode(ch,()=>0),lamp);assert.equal(decode(ch,b=>+(b===M.OPT.PARKED)),0);}
 const additions=sh.fragmentShader.split('\n').filter(l=>/totalEmissiveRadiance \+=/.test(l));
 assert.equal(additions.length,6);assert.ok(additions.every(l=>/\* uNight;/.test(l)));
 assert.ok(!additions.some(l=>/vKitLamp > 3\.5 && vKitLamp < 4\.5/.test(l)));
 const colorBranch='else if (ch < 6.5 || (ch > 24.5 && ch < 28.5)) {}';assert.ok(sh.vertexShader.includes(colorBranch));
 for(const g of [...M.CAR_TYPES.map(type=>M.carGeometry(type,{lo:true})),M.carFarGeometry(),M.carFar2Geometry(),M.motorbikeFarGeometry()]){
  const a=g.attributes.aKit;for(let i=0;i<a.count;i++)assert.ok(a.getX(i)<25,'legacy meshes must never use near emission codes');g.dispose();
 }
});
