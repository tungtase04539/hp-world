await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {buildRoomContents,registerCampusRooms}=await import('../js/lm/thptnq_rooms.js');
const {paintRoomAtlas}=await import('../js/lm/thptnq_rooms_atlas.js');
const {compileRules,checkContent,releaseText}=await import('../tools/build_pages.mjs');

test('both tier budgets count actual geometry and share exactly one atlas with no shadow passes',()=>{
  for(const tier of [0,1,2,3]){
    const b=buildRoomContents({tier}),meshes=b.group.children;
    const triangles=meshes.reduce((n,m)=>n+m.geometry.getAttribute('position').count/3,0);
    assert.equal(triangles,b.summary.triangles);assert.ok(triangles<=(tier<=1?6000:22000));
    assert.ok(meshes.length<=3);assert.equal(new Set(meshes.map(m=>m.material)).size,1);
    assert.equal(new Set(meshes.map(m=>m.material.map)).size,1);
    assert.deepEqual(b.summary.atlas,tier<=1?[512,512]:[1024,1024]);
    for(const mesh of meshes){assert.equal(mesh.castShadow,false);assert.equal(mesh.receiveShadow,false);for(const n of mesh.geometry.attributes.position.array)assert.ok(Number.isFinite(n));}
    console.log('NQROOMS1_BUDGET '+JSON.stringify(b.summary));b.dispose();assert.equal(b.group.children.length,0);
  }
});
function paintCapture(size){
  const operations=[],words=[];
  const g=new Proxy({},{get(t,key){if(key in t)return t[key];if(key==='measureText')return s=>({width:String(s).length*.4});return (...args)=>{operations.push([key,...args]);if(key==='fillText'||key==='strokeText')words.push(args[0]);};},set(t,key,value){t[key]=value;operations.push([key,value]);return true;}});
  paintRoomAtlas(g,size);return {hash:createHash('sha256').update(JSON.stringify(operations)).digest('hex'),words};
}
test('canvas operations are deterministic; only table-owned numeric room plates are readable',()=>{
  for(const size of [512,1024]){
    const a=paintCapture(size),b=paintCapture(size);assert.equal(a.hash,b.hash);assert.deepEqual(a.words,['6','7','8','9']);
    assert.ok(a.words.every(s=>/^\d+$/.test(s)));
  }
});
test('the room-light shader is tied to the existing night uniform and leaves daylight unchanged',()=>{
  const night={value:0},b=buildRoomContents({tier:3,night}),m=b.group.children[0].material;
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <emissivemap_fragment>'};m.onBeforeCompile(shader);
  assert.equal(shader.uniforms.nqRoomNight,night);assert.match(shader.fragmentShader,/vNqRoomLight \* nqRoomNight/);assert.match(shader.fragmentShader,/HP_UNLIT_K/);
  const lighting=b.group.children.flatMap(m=>[...m.geometry.attributes.nqRoomLight.array]);assert.ok(Math.max(...lighting)>.7);assert.ok(Math.min(...lighting)<.06);b.dispose();
});
test('registration only appends owned colliders and never puts geometry in the campus builder',()=>{
  const original={id:'D6_shell_ground',ring:[[0,0],[1,0],[0,1]],y0:2,y1:6},yard={playerSolids:[original]},campus={};
  registerCampusRooms({builder(){throw Error('must be separate');}},campus,yard);
  assert.equal(yard.playerSolids[0],original);assert.ok(yard.playerSolids.slice(1).every(v=>v.id.startsWith('NQROOMS1_')));
  assert.equal(campus.rooms.module,'thptnq_rooms');assert.equal(campus.rooms.furnished.length,4);
});
test('new shipped files pass the actual dist text classifier without gate changes',()=>{
  const rules=compileRules(JSON.parse(readFileSync(new URL('../tools/pages_manifest.json',import.meta.url))));
  for(const f of ['js/lm/thptnq_rooms.js','js/lm/thptnq_rooms_plan.js','js/lm/thptnq_rooms_atlas.js','js/lm/thptnq_rooms_kit.js']){
    const source=readFileSync(new URL('../'+f,import.meta.url),'utf8');assert.deepEqual(checkContent(f,releaseText(f,source).check,rules,source).errors,[],f);
  }
});
