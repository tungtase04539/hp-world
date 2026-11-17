await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
const {createFishMeshes}=await import('../js/hobby/fish_mesh.js');
const {ROD_IDS,paintRodLook,rodFittings}=await import('../js/hobby/rod_looks.js');
const {mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');
const {createRouteBeacon}=await import('../js/map2/route_beacon.js');
const game=tier=>({tier,scene:new T.Scene(),player:{group:new T.Group(),setHold(){}}});

test('ACTGEAR2P all five held rods have a readable tapered blank at every tier',()=>{
 for(const tier of [0,1,2,3]){
  const m=createFishMeshes(game(tier));
  try{
   for(const id of ROD_IDS){
    m.setRod(id);const p=m.rod.geometry.attributes.position,rings=new Map();
    for(let i=0;i<p.count;i++){const y=p.getY(i),r=Math.hypot(p.getX(i),p.getZ(i));rings.set(y,Math.max(rings.get(y)??0,r));}
    const ys=[...rings.keys()].sort((a,b)=>a-b),butt=rings.get(ys[0]),tip=rings.get(ys.at(-1));
    assert.ok(tip>=.0119&&tip<=.0121,id+' T'+tier+' tip radius is 1.2 cm');
    assert.ok(butt>=.0249&&butt<=.0251,id+' T'+tier+' butt radius is 2.5 cm');
    assert.ok(Math.abs(ys[0])<1e-6);assert.ok(Math.abs(ys.at(-1)-3.6)<1e-6);
    for(const [y,r]of rings)assert.ok(Math.abs(r-(.025+(.012-.025)*y/3.6))<1e-6,'linear taper survives every ring');
    assert.equal(m.rod.geometry.index.count/3,tier<=1?96:192,'same triangle budget');
   }
  }finally{m.destroy();}
 }
});

test('ACTGEAR2P gold collars sit just outside the thicker blank without adding triangles',()=>{
 for(const tier of [1,2,3])for(const id of ['life2_rod_son','life2_rod_mun','life2_rod_xacu']){
  const g=rodFittings(T,mergeGeometries,id,tier);
  try{
   const p=g.attributes.position;
   for(let i=0;i<p.count;i++){
    const blank=.025+(.012-.025)*p.getY(i)/3.6,gap=Math.hypot(p.getX(i),p.getZ(i))-blank;
    assert.ok(gap>=.0004&&gap<=.0056,id+' collar follows the tapered surface');
   }
   assert.equal(g.index.count/3,(id==='life2_rod_son'?1:4)*6*(tier===1?8:12));
  }finally{g.dispose();}
 }
});

function paint(id){
 const fills=[],c=new Proxy({createLinearGradient:()=>({addColorStop(){}}),fillRect(x,y,w,h){fills.push({color:c.fillStyle,x,y,w,h});}},
  {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>{o[k]=v;return true;}});
 paintRodLook(c,64,256,id);return fills;
}
test('ACTGEAR2P fibre grip has broad silver wraps distinct from the ebony cork',()=>{
 const fibre=paint('life2_rod_soi'),ebony=paint('life2_rod_mun');
 const silver=fibre.filter(f=>f.color==='#DCE7EC'&&f.x===0&&f.w===64&&f.y>=231&&f.y+f.h<=256);
 assert.ok(silver.reduce((n,f)=>n+f.h,0)>=8,'at least eight texture rows of silver grip wrap');
 assert.ok(ebony.some(f=>f.color==='#E4C997'&&f.y===231&&f.h===25),'ebony keeps its warm cork');
 assert.ok(!ebony.some(f=>f.color==='#DCE7EC'),'silver identifies the fibre look');
});

test('ACTGEAR2P beacon keeps at least 35% of its face alpha at steep night viewing angles',()=>{
 for(const tier of [0,1,2,3]){
  const scene=new T.Scene(),beacon=createRouteBeacon(scene,{tier});
  try{
   beacon.update({x:0,z:0,guide:true},50,0,true);
   const material=beacon.mesh.material,shader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <alphamap_fragment>'};
   material.onBeforeCompile(shader);
   const statement=shader.fragmentShader.match(/diffuseColor\.a\s*\*=\s*([^;]+);/);
   assert.ok(statement,'beacon compiles a view attenuation term');
   const alpha=Function('vBeaconFacing','pow','max','min','mix','return '+statement[1]);
   for(const pitch of [0,30,60,75,85,89.9,90])for(const azimuth of [0,30,60,89.9,90]){
    const facing=Math.cos(pitch*Math.PI/180)*Math.cos(azimuth*Math.PI/180);
    const value=alpha(facing,Math.pow,Math.max,Math.min,(a,b,t)=>a*(1-t)+b*t);
    assert.ok(value>=.35-1e-7&&value<=1+1e-7,'pitch '+pitch+' azimuth '+azimuth+' retains a bounded alpha floor');
   }
   assert.equal(material.opacity,.55);assert.equal(scene.children.length,1);
   assert.equal(beacon.mesh.geometry.index.count/3,tier<=1?16:32);
   assert.equal(material.depthWrite,false);assert.equal(material.forceSinglePass,true);
   assert.match(material.customProgramCacheKey(),/actgear2p/,'changed shader uses its own cache key');
   for(const [distance,opacity]of [[8,0],[11,.275],[14,.55],[380,.275],[400,0]]){
    beacon.update({x:0,z:0,guide:true},distance,0,true);assert.equal(material.opacity,opacity);
   }
   beacon.update({x:0,z:0,guide:true},50,0,true,true);assert.equal(beacon.mesh.visible,false,'blocked states still hide');
  }finally{beacon.destroy();}
 }
});
