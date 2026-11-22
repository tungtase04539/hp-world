await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {MARKET}=await import('../js/shared/life2.js');
const {BASIN,FISH_STALLS,STOOL,stallPoint,reserveFishStalls}=await import('../js/lm/fish_stall_site.js');
const {buildFishStallMeshes}=await import('../js/lm/fish_stalls.js');

test('các sạp có va chạm riêng, giữa các bàn và trước quầy bán cá vẫn đi được',()=>{
  const discs=[];
  const sites=reserveFishStalls({flat:()=>true,onCarriage:()=>false,inBuilding:()=>false,
    R_MAX:1600,addCollider:(x,z,r)=>discs.push({x,z,r}),obst:{add(){}}});
  assert.deepEqual(sites,FISH_STALLS);
  const blocked=(p,r=.45)=>discs.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<c.r+r);
  for(const [i,s] of sites.entries()){
    for(const x of [-.62,0,.62])for(const z of [-.39,.39])assert.ok(blocked(stallPoint(s,x,z)));
    assert.ok(blocked(stallPoint(s,STOOL.x,STOOL.z)));
    assert.ok(!blocked(stallPoint(s,0,1.12)));
    if(i)assert.ok(!blocked({x:(s.x+sites[i-1].x)/2,z:s.z}));
  }
  assert.ok(discs.every(c=>Math.hypot(c.x-MARKET.x,c.z-MARKET.z)>MARKET.r+c.r));
});

test('trên cả hai tầng, từng sạp có cá hoặc hải sản và dùng chung ba lô vật liệu',()=>{
  let previous=0;
  for(const tier of [1,3]){
    const meshes=buildFishStallMeshes(FISH_STALLS,tier);
    assert.equal(meshes.length,3);
    const flanks=meshes.find(m=>m.name==='chosat_fish_flanks');
    assert.ok(flanks.material.map.isCanvasTexture);
    assert.equal(flanks.material.map.image.width,tier===3?512:256);
    const wet=meshes.find(m=>m.name==='chosat_fish_wet');
    assert.ok(wet.material.isMeshPhongMaterial);
    const tris=meshes.reduce((sum,m)=>sum+m.geometry.index.count/3,0);
    assert.ok(tris>previous);previous=tris;
    // Verify actual triangles in the basins; an empty table with the right counts fails.
    for(const [i,s] of FISH_STALLS.entries()){
      const pt=stallPoint(s,BASIN.x,BASIN.z),pos=(i===2?wet:flanks).geometry.attributes.position;
      let within=0;
      for(let j=0;j<pos.count;j++)if(pos.getY(j)>BASIN.rim-.03&&
        Math.hypot(pos.getX(j)+FISH_STALLS[0].x-pt.x,pos.getZ(j)+FISH_STALLS[0].z-pt.z)<.27)within++;
      assert.ok(within>35,'thiếu hàng trên sạp '+i);
    }
  }
});
