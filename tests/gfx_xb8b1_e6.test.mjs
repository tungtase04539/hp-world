import test from 'node:test';
import assert from 'node:assert/strict';
import * as detail from '../tools/cityx_detail.mjs';
const basic=()=>detail.detailContext({roads:[],alleys:[],areas:[],buildings:[],height:()=>2,isWater:()=>false,nearJunction:()=>false});
test('XB8b1 E6 relief and stride changes are strictly GFX2 only',()=>{
  assert.equal(typeof detail.gfx2DetailContext,'function','GFX2 context API exists');
  const base=basic(),gfx=detail.gfx2DetailContext({...base,gfx2:true},{bounds:{minX:-10000,maxX:10000,minZ:-10000,maxZ:10000},baseHeight:()=>2,waterSD:()=>1000});
  assert.equal(base.height(2900,700),2);assert.equal(gfx.relief.broadAmplitude,3);assert.equal(gfx.relief.maxRise,4.8);assert.equal(gfx.relief.grid,15);
  assert.equal(gfx.height(100,100),2);assert.equal(gfx.strides['4,2'],4);assert.equal(gfx.strides['5,5'],8);
});
test('XB8b1 awnings require a shophouse front, 12 m eligibility and XB5 density',()=>{
  assert.equal(typeof detail.gfx2Awning,'function','GFX2 awning policy exists');
  const rules={classes:{T:{awnings:1}},families:{tube_house_g2:{mult:{awnings:1}}},ground_uses:{retail:{awning:1},gated:{awning:0}}};
  const rec={id:'fixture',type:{family:'tube',kit:'tube_90s'},streetClass:'t'},front={distance:12};
  assert.equal(detail.gfx2Awning(rec,front,{groundUse:'retail'},rules),true);
  assert.equal(detail.gfx2Awning(rec,{distance:12.01},{groundUse:'retail'},rules),false);
  assert.equal(detail.gfx2Awning({...rec,type:{family:'civic',kit:'civic'}},front,{groundUse:'retail'},rules),false);
  assert.equal(detail.gfx2Awning(rec,front,{groundUse:'gated'},rules),false);
});
test('XB8b1 relief uses visible triangles, slopes and continuous land contour',()=>{
  assert.equal(typeof detail.gfx2DetailContext,'function','GFX2 terrain API exists');
  const ctx=detail.gfx2DetailContext({...basic(),gfx2:true},{bounds:{minX:-10000,maxX:10000,minZ:-10000,maxZ:10000},baseHeight:()=>2,waterSD:()=>1000});
  for(const x of [2850,2950])for(const z of [570,670,770]){const heights=[];let slope=0;for(let i=0;i<=20;i++)for(let j=0;j<=20;j++)heights.push(ctx.groundAt(x+i*5,z+j*5));for(let i=0;i<20;i++)for(let j=0;j<20;j++){const k=i*21+j;slope+=((heights[k+21]-heights[k])/5)**2+((heights[k+1]-heights[k])/5)**2;}assert.ok(Math.max(...heights)-Math.min(...heights)>=2.8);assert.ok(Math.sqrt(slope/400)>=.04);}
});
