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

test('XB8b1 seeded 2-D relief responds to broadAmplitude and fades over 60 m',()=>{
  const options={bounds:{minX:-2250,maxX:4050,minZ:-900,maxZ:3150},baseHeight:()=>2,waterSD:()=>1000};
  const low=detail.gfx2DetailContext(basic(),{...options,relief:{broadAmplitude:2.6}}),high=detail.gfx2DetailContext(basic(),{...options,relief:{broadAmplitude:3.4}});
  assert.notEqual(low.height(2910,690),high.height(2910,690));
  assert.notEqual(detail.gfx2Noise(3.2,2.1),detail.gfx2Noise(3.2,3.1));
  assert.equal(detail.gfx2Noise(3.2,2.1),detail.gfx2Noise(3.2,2.1));
  assert.equal(low.height(1840,0),2);assert.equal(low.height(4050,700),2);
  assert.ok(low.height(4035,700)-2<low.height(4005,700)-2);
});

test('XB8b1 avenue reports an impossible vertex and limits every applied lowering',()=>{
  const triangle=[[2800,2.02,600],[3000,2.02,600],[2800,2.02,800]],ctx=detail.gfx2DetailContext(basic(),{baseHeight:()=>2,roadTriangles:[triangle],waterSD:()=>1000});
  assert.ok(Math.abs(ctx.height(2820,620)-1.984)<1e-12);assert.ok(ctx.avenue.maxLowering<=.1);assert.equal(ctx.avenue.impossible.length,0);
  const impossible=detail.gfx2DetailContext(basic(),{baseHeight:()=>2.5,roadTriangles:[triangle],waterSD:()=>1000});
  impossible.height(2820,620);assert.equal(impossible.avenue.impossible.length,1);
});

test('XB8b1 contour uses vertex colour ramps with one land kind and no extra mesh',()=>{
  const ctx=detail.gfx2DetailContext(basic(),{baseHeight:(x,z)=>.5+(x-2850)/150,waterSD:()=>1000,bounds:{minX:2800,maxX:3000,minZ:500,maxZ:800}});
  const t={x:19,z:4,buildings:[],fronts:[],meshes:{}};detail.tileSurfaces(t,ctx,150);
  assert.deepEqual(Object.keys(t.meshes),['ground']);
  assert.equal(ctx.contour(2850,600).kind,detail.SURFACE.grass);
  assert.notEqual(ctx.contour(2850,600).color[0],ctx.contour(2940,600).color[0]);
});

test('XB8b1 raw frontage oracle respects the 45 m candidate window of a long road ID',async()=>{
  const {rawFrontDistance}=await import('../tools/qa/gfx/cityx_validate.mjs');
  // The vertical segment at x=46 is closer but outside the expanded building
  // bounds. The diagonal intersects those bounds and is the eligible front.
  const building=[[[0,0],[0,10],[-10,10],[-10,0]],10,0,0,0,1];
  const segments=new Map([[7,[[[46,-10],[46,20]],[[40,50],[70,50]]]]]);
  assert.equal(rawFrontDistance(building,0,7,segments),Infinity);
  const P=[[-10,0],[-10,10],[0,10],[0,0]];
  const candidates=new Map([[7,[[[46,-10],[46,20]],[[40,50],[70,50]]]]]);
  assert.ok(Math.abs(rawFrontDistance([P,10,0,0,0,1],2,7,candidates)-Math.hypot(40,45))<1e-9);
});

test('XB8b1 front geometry measurement rejects a policy without its emitted quad',async()=>{
  const {measureFrontGeometry}=await import('../tools/qa/gfx/cityx_validate.mjs');
  const cell={buildings:[[[[0,0],[0,8],[12,8],[12,0]],10,0,0,0,1]],fronts:[[0,7,1,3,0]],meshes:{},kit:{frontPolicy:[{id:'allocated-sign',edge:0,sign:0,awning:false}]}};
  const measured=measureFrontGeometry(cell);
  assert.deepEqual(measured.failures,['missing allocated front mesh']);
  assert.equal(measured.quads,0);
});

test('XB8b1 rejected support planes report the per-vertex limit without applying a large fit',()=>{
  const triangle=[[2800,2.02,600],[3000,2.02,600],[2800,2.02,800]],ctx=detail.gfx2DetailContext(basic(),{baseHeight:()=>2.5,roadTriangles:[triangle],waterSD:()=>1000});
  ctx.height(2820,620);ctx.height(2820,620);
  assert.equal(ctx.avenue.limitMeters,.1);assert.equal(ctx.avenue.impossible.length,1);
  assert.ok(ctx.avenue.impossible[0].lower>.1);assert.equal(ctx.avenue.impossible[0].reason,'lowering-limit');
  assert.equal(ctx.avenue.maxLowering,0);
});

test('XB8b1 impossible lowerings exclude raised bridge planes and water-bank vertices',()=>{
  const triangle=[[2800,7,600],[3000,7,600],[2800,7,800]];
  const dry=detail.gfx2DetailContext(basic(),{baseHeight:()=>2,roadTriangles:[triangle],waterSD:()=>1000});
  assert.equal(dry.height(2820,620),2,'a raised deck must not pull the ground up');
  assert.equal(dry.avenue.impossible.length,0,'a rejected raising fit is not an impossible lowering');
  for(const y of [-4,2.5]){
    const bank=detail.gfx2DetailContext({...basic(),isWater:()=>true},{baseHeight:()=>y,roadTriangles:[triangle.map(p=>[p[0],2.02,p[2]])],waterSD:()=>-1});
    assert.equal(bank.height(2820,620),y,'land-only fallback preserves the water-bank height');
    assert.equal(bank.avenue.impossible.length,0,'masked water is not an impossible dry-land lowering');
    assert.equal(bank.avenue.lowered,0);
  }
});

test('XB8b1 vertex audit distinguishes measured road failures, nearby supports and masked banks',async()=>{
  const {avenueVertexAudit}=await import('../tools/qa/gfx/cityx_validate.mjs');
  const triangles=[[[0,2.02,0],[30,2.02,0],[0,2.02,30]]],grid=new Map([
    ['0,0',{x:0,z:0,y:2.515}],['15,0',{x:15,z:0,y:1.999}],['0,15',{x:0,z:15,y:-3.985}],['30,30',{x:30,z:30,y:2.515}]
  ]);
  const impossible=[{x:0,z:0,lower:.516},{x:30,z:30,lower:.516}];
  const audit=avenueVertexAudit(grid,triangles,impossible,{baseHeight:(x,z)=>z===15?-4:x===15?2:2.5,waterAt:(x,z)=>z===15,deckAt:(x,z)=>z===15?7:-Infinity});
  assert.equal(audit.roadVertices,3);assert.equal(audit.closeFailures,2);assert.equal(audit.loweringLimitVertices,1);
  assert.equal(audit.impossible.gapFailures,1);assert.equal(audit.impossible.offRoad,1);assert.equal(audit.impossible.invalid,0);
  assert.equal(audit.landFallback.maskedRoadVertices,1);assert.equal(audit.landFallback.changedMaskedVertices,0);
  assert.equal(audit.landFallback.bridgeRoadVertices,1);assert.equal(audit.landFallback.changedBridgeGroundVertices,0);
  grid.get('0,15').y-=.05;
  assert.equal(avenueVertexAudit(grid,triangles,impossible,{baseHeight:()=>-4,waterAt:()=>true}).landFallback.changedMaskedVertices,3);
});
