import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Worker} from 'node:worker_threads';
import {prepareStreetInput} from '../js/gfx/street/input.js';
import {createDressingState,finishDressingPlan} from '../js/gfx/street/context.js';
import {reservePlacement,trimDressing} from '../js/gfx/street/layout.js';
import {STREET_KIT,STREET_RULES,STREET_SIGN_SYSTEM} from '../js/gfx/street/street_data.js';
import {rng} from '../js/gfx/street/seed.js';
import {buildItemGeometry} from '../js/gfx/street/parts.js';
import {scanBrandText} from '../tools/ci_brand_grep.mjs';
import {inputFor,stateFor,fixture,run,placed,combine,families,emptyFootprints,denseInput} from './fixtures/gfx_xb5b2/frontages.mjs';

const root=new URL('../',import.meta.url),hash=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const keys=['id','bayId','groupId','cell','shopType','frame','palette','substrate','age','words','blade','size','pose','lit'];
const awnings=STREET_KIT.items.filter(i=>i.cat==='awning').map(i=>i.id).sort();
const profiles=['T3','T2','T2M','T1','T0'];
function finite(value){if(typeof value==='number')assert.ok(Number.isFinite(value));else if(value&&typeof value==='object'){assert.ok(!(value instanceof Map)&&!(value instanceof Set));for(const v of Object.values(value))finite(v);}else assert.notEqual(typeof value,'function');}
function frozen(value){if(value&&typeof value==='object'){assert.ok(Object.isFrozen(value));for(const v of Object.values(value))frozen(v);}}
function transform(v,row){
 let [x,y,z]=v.map((p,i)=>p*row.scale[i]);const {pitch=0,roll=0,yaw=0}=row.pose;
 [y,z]=[y*Math.cos(pitch)-z*Math.sin(pitch),y*Math.sin(pitch)+z*Math.cos(pitch)];
 [x,y]=[x*Math.cos(roll)-y*Math.sin(roll),x*Math.sin(roll)+y*Math.cos(roll)];
 return [row.pose.x+x*Math.cos(yaw)+z*Math.sin(yaw),row.pose.y+y,row.pose.z-x*Math.sin(yaw)+z*Math.cos(yaw)];
}
function corners(box,row){const out=[];for(const x of [box.min[0],box.max[0]])for(const y of [box.min[1],box.max[1]])for(const z of [box.min[2],box.max[2]])out.push(transform([x,y,z],row));return out;}
const byId=rows=>new Map(rows.map(r=>[r.id,r]));

test('XB5b2 facadePass imported behavior, source placement and deterministic pass 3',async t=>{
 const file=new URL('js/gfx/street/facade.js',root);
 assert.ok(fs.existsSync(file),'Missing facadePass: the dispatch base has no pass-3 producer');
 const {facadePass}=await import(file);
 assert.equal(facadePass.id,3);assert.equal(facadePass.name,'facade');assert.equal(typeof facadePass.run,'function');assert.ok(Object.isFrozen(facadePass));
 const sourceBefore=hash(STREET_KIT),extensible=STREET_KIT.items.map(Object.isExtensible);
 const wide=run(facadePass),tight=run(facadePass,{sw:2.2,c:'s'});
 assert.equal(hash(STREET_KIT),sourceBefore);assert.deepEqual(STREET_KIT.items.map(Object.isExtensible),extensible);

 await t.test('source-seeded wide/tight live frontages emit signs, all six awnings and upper kit',()=>{
  for(const {state,plan} of [wide,tight]){
   assert.ok(plan.input.frontages.length>0&&plan.input.bays.length>0);
   assert.ok(plan.signs.length>0);assert.ok(placed(plan).some(p=>p.kind==='awning'));assert.ok(plan.facades.some(p=>p.kind==='facade_clutter'));
   assert.ok(state.privateOccupancy.size>0);assert.equal(plan.colliders.length,0);assert.equal(state.seq,0);
   assert.equal(plan.passCounts[3],placed(plan).length);assert.ok(plan.facades.every(p=>p.pass===3));
  }
  assert.deepEqual([...new Set(placed(wide.plan).filter(p=>p.kind==='awning').map(p=>p.item))].sort(),awnings);
  assert.deepEqual([...new Set(wide.plan.facades.filter(p=>p.kind==='facade_clutter').map(p=>p.item))].sort(),['ac_unit','balcony_plants','bird_cage','laundry_line']);
  assert.notEqual(hash(wide.plan),hash(tight.plan));
 });
 await t.test('exact deeply frozen COMMON descriptor, authored type/palette/substrate/word joins and replacement IDs',()=>{
  for(const sign of wide.plan.signs){
   assert.deepEqual(Object.keys(sign),keys);frozen(sign);finite(sign);
   const shop=STREET_SIGN_SYSTEM.shop_types[sign.shopType],frame=STREET_SIGN_SYSTEM.frames[sign.frame];
   assert.ok(shop.frames[sign.frame]>0,'default frame joins the authored shop type');
   assert.ok([...shop.words,...shop.alt].includes(sign.words.primary));assert.ok(sign.words.secondary===null||shop.sub.includes(sign.words.secondary));
   assert.ok(Object.hasOwn(shop.pal,sign.palette));assert.ok(frame.substrate.filter((_,i)=>i%2===0).includes(sign.substrate));
   const row=placed(wide.plan).find(p=>p.sign?.id===sign.id);assert.ok(row);assert.equal(row.replacementId,row.id);
   const owner=wide.plan.ownership.find(o=>o.signId===sign.id);assert.equal(owner.replacementId,row.id);assert.equal(owner.ready,false);
   assert.equal(row.sign.id,sign.id);assert.ok(sign.age>=0&&sign.age<=1);
  }
  const source=JSON.parse(fs.readFileSync(new URL('content/gfx/sign_system.json',root)));
  assert.deepEqual(STREET_SIGN_SYSTEM.words,source.words);assert.deepEqual(STREET_SIGN_SYSTEM.extra_words,source.extra_words);
  assert.equal(Object.keys(source.frames).length,9);assert.equal(Object.keys(source.shop_types).length,52);
  for(const word of [...source.words,...source.extra_words])assert.deepEqual(scanBrandText('content/gfx/sign_system.json',JSON.stringify(word)).hits,[]);
 });
 await t.test('canonical neighbours differ and family/use distributions are source-conditioned',()=>{
  for(const S of wide.state.input.sides){
   const bays=wide.state.bays.filter(B=>B.side===S.id);
   for(let i=1;i<bays.length;i++){
    assert.notEqual(bays[i].choice.shopType,bays[i-1].choice.shopType);
    assert.notEqual(bays[i].choice.palette,bays[i-1].choice.palette);
   }
  }
  const counts=Object.fromEntries(families.map(f=>[f,placed(wide.plan).filter(p=>p.kind==='awning'&&wide.state.bays.find(B=>B.id===p.bayId).family===f).length]));
  assert.ok(new Set(Object.values(counts)).size>1);
  for(const p of placed(wide.plan).filter(p=>p.kind==='awning')){
   const B=wide.state.bays.find(B=>B.id===p.bayId);assert.ok(STREET_RULES.families[B.family].awning_types[p.item]>0);
  }
  for(const use of ['residential','gated','market']){
   const {plan}=run(facadePass,{use,count:36,familyList:['tube_house_g2']});assert.equal(plan.signs.length,0,use+' has source sign=0');
   if(use==='gated')assert.ok(!placed(plan).some(p=>p.kind==='awning'));
  }
 });
 await t.test('awning/sign probabilities and upper category rates use stable source-seeded trials',()=>{
  const {state,result}=wide;
  for(const B of state.bays){
   const C=STREET_RULES.classes[state.input.sides.find(S=>S.id===B.side).c.toUpperCase()],U=STREET_RULES.ground_uses[B.choice.groundUse];
   const expected=rng(B.side,B.id+':awning-presence',3)()<Math.min(1,U.awning*C.awnings*(B.choice.multipliers.awnings??1));
   assert.equal(result.candidates.some(p=>p.kind==='awning'&&p.bayId===B.id),expected,B.id);
   const signExpected=rng(B.side,B.id+':sign-presence',3)()<Math.min(1,U.sign*C.signs*(B.choice.multipliers.signs??1));
   // A cart face needs an actual cart; banners need an active source event.
   if(!['banner','cart','kiosk','plate'].includes(B.sign?.frame))assert.equal(result.candidates.some(p=>p.sign?.bayId===B.id),signExpected,B.id);
   for(const A of B.upperAnchors){
    const spec={ac:['ac_unit',.35,'ac'],laundry:['laundry_line',.25,'laundry'],plants:['balcony_plants',.30,'plants'],cage:['bird_cage',.06,'cages']}[A.kind];
    const expect=rng(B.side,A.id+':'+spec[0],3)()<Math.min(1,spec[1]*(B.choice.multipliers[spec[2]]??1));
    assert.equal(result.candidates.some(p=>p.anchorId===A.id&&p.item===spec[0]),expect,A.id);
   }
  }
 });
 await t.test('real perpendicular blade face and canopy dimensions/lowest bound/support roots',()=>{
  const blades=run(facadePass,{familyList:['tube_house_g2'],use:'office',shopType:'khach_san',frame:'blade',count:48}).plan;
  const blade=blades.facades.find(p=>p.sign?.blade);assert.ok(blade);
  const B=blades.input.bays.find(B=>B.id===blade.bayId),delta=blade.sign.pose.yaw-B.pose.yaw;
  assert.ok(Math.abs(Math.cos(delta))<1e-8);assert.ok(blade.sign.pose.y-blade.sign.size[1]/2>=B.pose.y+2.8-1e-8);
  for(const row of placed(wide.plan).filter(p=>p.kind==='awning')){
   const b=wide.state.bays.find(B=>B.id===row.bayId);assert.ok(row.scale[0]>0&&row.scale[2]>0);assert.equal(row.width,b.width-.1);
   const roofCentre=corners(row.canopyBounds,row).reduce((p,v)=>p.map((n,i)=>n+v[i]/8),[0,0,0]);
   assert.ok((roofCentre[0]-b.pose.x)*b.normal[0]+(roofCentre[2]-b.pose.z)*b.normal[2]>0,'canopy projects toward street');
   assert.ok(row.depth>=.8&&row.depth<=2.4);assert.ok(row.depth<=wide.state.input.sides.find(S=>S.id===b.side).xs.sw-.6+1e-8);
   const pts=corners(row.canopyBounds,row);assert.ok(Math.min(...pts.map(p=>p[1]))>=4.6-1e-7);
   assert.ok(Math.abs(Math.max(...pts.map(p=>p[0]))-Math.min(...pts.map(p=>p[0]))-row.width)<.05);
   const supports=placed(wide.plan).filter(p=>p.ownerId===row.id&&p.kind==='awning_support');
   if(row.item==='awn_tarp_tied'){assert.equal(supports.length,2);for(const s of supports)assert.ok(Math.abs(Math.min(...corners(s.body,s).map(p=>p[1]))-2)<1e-8);}
  }
 });
 await t.test('read-only kit geometry vertices obey the actual instance scales and reserved envelopes',()=>{
  const geos=new Map();
  try{
   for(const row of placed(wide.plan).filter(p=>p.item)){
    const key=row.item+':'+row.partIndices.join(',');
    if(!geos.has(key)){const item=STREET_KIT.items.find(i=>i.id===row.item);geos.set(key,buildItemGeometry({...item,parts:row.partIndices.map(i=>item.parts[i])},0));}
    const geometry=geos.get(key),attr=geometry.attributes.position,body=corners(row.body,row),lo=[0,1,2].map(i=>Math.min(...body.map(p=>p[i]))),hi=[0,1,2].map(i=>Math.max(...body.map(p=>p[i]))),points=[];
    assert.ok(attr.count>0);
    for(let k=0;k<attr.count;k++){
     const p=transform([attr.getX(k),attr.getY(k),attr.getZ(k)],row);points.push(p);
     for(let axis=0;axis<3;axis++)assert.ok(p[axis]>=lo[axis]-1e-5&&p[axis]<=hi[axis]+1e-5,row.id+' vertex outside body');
     const ground=wide.state.input.groundY(p[0],p[2]);
     if(p[1]>ground+.3&&p[1]<ground+2.6)assert.equal(wide.state.input.onCarriage(p[0],p[2]),false,row.id);
    }
    if(row.kind==='awning'){assert.ok(Math.min(...points.map(p=>p[1]))>=4.6-1e-5);assert.ok(Math.abs(Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))-row.width)<1e-5);}
    if(row.kind==='awning_support')assert.ok(Math.abs(Math.min(...points.map(p=>p[1]))-2)<1e-5);
   }
  }finally{for(const g of geos.values())g.dispose();}
 });
 await t.test('rotated real wall slots on sloped ground keep transformed fabric clear and both tarp posts grounded',()=>{
  const raw=fixture(),angle=.61,c=Math.cos(angle),s=Math.sin(angle),turn=([x,z])=>[c*x+s*z,-s*x+c*z],ground=(x,z)=>2+.002*x-.001*z;
  for(const S of raw.sides){[S.ax,S.az]=turn([S.ax,S.az]);[S.ux,S.uz]=turn([S.ux,S.uz]);[S.nx,S.nz]=turn([S.nx,S.nz]);}
  for(const F of raw.facades){
   F.A=turn(F.A);F.B=turn(F.B);F.normal=turn(F.normal);F.footprint=F.footprint.map(turn);
   for(const B of F.bays){
    [B.x,B.z]=turn([B.x,B.z]);B.y=ground(B.x,B.z);B.yaw=Math.PI+angle;
    for(const A of B.upperAnchors){[A.pose.x,A.pose.z]=turn([A.pose.x,A.pose.z]);A.pose.y+=B.y-2;A.pose.yaw=B.yaw;}
   }
  }
  const state=createDressingState(prepareStreetInput({...raw,groundY:ground,inBuilding:()=>false},{footprints:emptyFootprints()}));facadePass.run(state);
  const rows=placed(finishDressingPlan(state)),awn=rows.filter(p=>p.kind==='awning');assert.ok(awn.length>0);assert.ok(rows.some(p=>p.kind==='awning_support'));
  const geos=new Map();
  try{
   for(const row of rows.filter(p=>p.kind==='awning'||p.kind==='awning_support')){
    const key=row.item+':'+row.partIndices.join(',');
    if(!geos.has(key)){const item=STREET_KIT.items.find(i=>i.id===row.item);geos.set(key,buildItemGeometry({...item,parts:row.partIndices.map(i=>item.parts[i])},0));}
    const a=geos.get(key).attributes.position,points=Array.from({length:a.count},(_,i)=>transform([a.getX(i),a.getY(i),a.getZ(i)],row));
    if(row.kind==='awning')for(const p of points)assert.ok(p[1]-ground(p[0],p[2])>=2.6-1e-5,row.id);
    else {
     const bottom=Math.min(...points.map(p=>p[1])),base=points.filter(p=>p[1]<bottom+1e-6),x=base.reduce((n,p)=>n+p[0]/base.length,0),z=base.reduce((n,p)=>n+p[2]/base.length,0);
     assert.ok(Math.abs(bottom-ground(x,z))<1e-5,row.id);
    }
    for(const p of points)if(p[1]>ground(p[0],p[2])+.3&&p[1]<ground(p[0],p[2])+2.6)assert.equal(state.input.onCarriage(p[0],p[2]),false,row.id);
   }
  }finally{for(const g of geos.values())g.dispose();}
 });
 await t.test('French arch springline, villa/warehouse/civic gates, waterfront and pagoda hard rules',()=>{
  for(const family of ['french_villa','warehouse','civic']){
   const {plan}=run(facadePass,{familyList:[family],use:'office',count:64});
   for(const p of placed(plan).filter(p=>p.sign)){assert.equal(plan.input.bays.find(B=>B.id===p.bayId).isGate,true);assert.equal(p.sign.frame,'band');if(family==='civic')assert.ok(['white_blue','navy_white'].includes(p.sign.palette));}
   assert.ok(!placed(plan).some(p=>p.kind==='awning'));
   if(family==='french_villa')assert.ok(!placed(plan).some(p=>p.kind==='facade_clutter'));
  }
  for(const family of ['french_villa','warehouse','civic']){
   let reached=0;
   for(let seed=0;seed<32;seed++){
    const {plan}=run(facadePass,{familyList:[family],use:'office',frame:'band',count:2,seed:'gate-'+seed,anchors:false});
    assert.ok(plan.signs.length<=1);reached+=plan.signs.length;
   }
   assert.ok(reached>0,family+' gate sign must be reachable at its authored probability');
  }
  const french=run(facadePass,{familyList:['french_shophouse'],use:'retail',frame:'band',count:32});
  for(const p of french.plan.facades.filter(p=>p.sign)){const B=french.state.bays.find(B=>B.id===p.bayId);assert.ok(p.sign.pose.y+p.sign.size[1]/2<=B.pose.y+B.archImpost-.1+1e-8);}
  for(const overlays of [['WATERFRONT'],['PARK_EDGE']]){const p=run(facadePass,{overlays}).plan;assert.equal(p.signs.length,0);assert.ok(!placed(p).some(p=>p.kind==='awning'));}
  const pagoda=run(facadePass,{familyList:['pagoda'],use:'office'}).plan;assert.equal(placed(pagoda).length,0);
  const lm=run(facadePass,{overlays:['LANDMARK']}).plan;assert.ok(lm.signs.length<wide.plan.signs.length);
 });
 await t.test('banner events and 40m spacing read canonical bays across a cell boundary',()=>{
  const options={familyList:['tube_house_g2'],use:'office',shopType:'ngoai_ngu',frame:'banner',count:120,events:[{id:'opening',kind:'banner',active:true,word:'MỞ CỬA'}]};
  const off=run(facadePass,{...options,events:null});assert.equal(off.plan.signs.length,0);assert.ok(off.plan.decisionDiagnostics['banner-event-unavailable']>0);
  const on=run(facadePass,options),signs=on.plan.signs;assert.ok(signs.length>=2);
  for(const s of signs){assert.equal(s.words.primary,'MỞ CỬA');assert.equal(s.words.secondary,null);}
  const bays=byId(on.state.input.bays),along=signs.map(s=>bays.get(s.bayId).along).sort((a,b)=>a-b);
  for(let i=1;i<along.length;i++)assert.ok(along[i]-along[i-1]>=40);
  const again=run(facadePass,options,{},[...new Set(on.state.input.bays.map(B=>B.cell))].reverse());assert.equal(hash(on.plan),hash(again.plan));
 });
 await t.test('cart/kiosk faces bind actual owner without another cart or an invented owner',()=>{
  for(const [frame,item] of [['cart','cart_glass'],['kiosk','kiosk_steel']]){
   const state=stateFor({familyList:['tube_house_g2'],use:'food',shopType:'banh_mi',frame,count:1}),B=state.bays[0];
   assert.equal(run(facadePass,{familyList:['tube_house_g2'],use:'food',shopType:'banh_mi',frame,count:1}).plan.signs.length,0);
   const owner={id:'existing-'+frame,pass:4,kind:'clutter',item,bayId:B.id,side:B.side,pose:{x:B.pose.x,y:2,z:B.pose.z-1,yaw:Math.PI/2},scale:[1.2,.9,.8],body:{min:[-.5,0,-.3],max:[.5,2.3,.3]}};
   reservePlacement(state,owner);facadePass.run(state);const plan=finishDressingPlan(state),face=plan.facades.find(p=>p.sign);
   assert.ok(face);assert.equal(face.ownerId,owner.id);assert.equal(face.faceOnly,true);assert.notEqual(face.item,item);
   assert.equal(face.groupId,owner.id,'face and host trim as one atomic group');
   assert.equal(face.sign.groupId,face.groupId);
   assert.equal(placed(plan).filter(p=>p.item===item).length,1);assert.equal(face.sign.frame,frame);
   const source=STREET_KIT.items.find(i=>i.id===item).parts.find(p=>p.face===frame),at=transform(source.p.map((v,i)=>v+(i===2?.002:0)),owner);
   assert.deepEqual([face.pose.x,face.pose.y,face.pose.z],at);assert.equal(face.sign.pose.yaw,owner.pose.yaw);
   assert.deepEqual(face.sign.size,[STREET_SIGN_SYSTEM.frames[frame].w_m*owner.scale[0],STREET_SIGN_SYSTEM.frames[frame].h_m*owner.scale[1]]);
   for(const profile of profiles){
    const p=finishDressingPlan(state,profile),rows=placed(p),hasHost=rows.some(r=>r.id===owner.id),hasFace=rows.some(r=>r.id===face.id);
    assert.equal(hasFace,hasHost,'owner/face profile='+profile);
    if(profile==='T0')assert.equal(hasFace,false,'zero clutter cap also removes its face');
   }
  }
 });
 await t.test('source market tarp weights, night emitters, narrow slots and missing anchors are reachable or diagnosed',()=>{
  const market=run(facadePass,{familyList:['collective'],use:'market',overlays:['MARKET'],count:96});
  const types=market.result.candidates.filter(p=>p.kind==='awning').map(p=>p.item);assert.ok(types.includes('awn_tarp_tied'));assert.ok(types.some(t=>t!=='awn_tarp_tied'));assert.equal(market.plan.signs.length,0);
  for(const p of market.result.candidates.filter(p=>p.kind==='awning'))assert.equal(p.item==='awn_tarp_tied',rng(p.side,p.bayId+':awning-type',3)()<STREET_RULES.overlays.MARKET.tarp_tied);
  const hall=run(facadePass,{familyList:['market_hall'],use:'market',count:96});assert.ok(placed(hall.plan).some(p=>p.item==='awn_tarp_tied'));
  for(const family of ['warehouse','civic']){
   const {state,result}=run(facadePass,{familyList:[family],use:'gated',count:48});
   for(const B of state.bays)for(const A of B.upperAnchors.filter(A=>A.kind==='ac'))assert.equal(result.candidates.some(p=>p.anchorId===A.id),rng(B.side,A.id+':ac_unit',3)()<.35*(STREET_RULES.families[family].mult.ac??1));
  }
  const player=run(facadePass,{familyList:['tube_house_g2'],frame:'plate'});assert.equal(player.plan.signs.length,0);assert.ok(player.plan.decisionDiagnostics['player-plate-owned-elsewhere']>0);
  const night=run(facadePass,{hour:21}),unknown=run(facadePass,{}, {hour:null});assert.ok(night.plan.signs.some(s=>s.lit));assert.ok(unknown.plan.signs.every(s=>!s.lit));
  for(const s of night.plan.signs.filter(s=>s.lit))assert.ok(['lightbox','cube'].includes(s.frame)||(s.frame==='blade'&&s.substrate==='xd3_t_sign_acrylic'));
  const narrow=run(facadePass,{sw:1.2,familyList:['tube_house_g2'],count:64});assert.ok(!placed(narrow.plan).some(p=>p.kind==='awning'));assert.ok(narrow.plan.decisionDiagnostics['awning-space-unavailable']>0);
  const raw=fixture({familyList:['tube_house_g2'],count:2,anchors:false});raw.facades[0].upperAnchors=[{id:'bad-bay',bayId:'absent',kind:'roof',pose:{x:0,y:8,z:0}},{id:'bad-pose',bayId:raw.facades[0].bays[0].id,kind:'ac',pose:{x:NaN,y:8,z:0}}];
  const state=createDressingState(prepareStreetInput({...raw,groundY:()=>2,inBuilding:()=>false},{footprints:emptyFootprints()}));facadePass.run(state);
  assert.ok(state.decisionDiagnostics['upper-bay-unavailable']>0);assert.ok(state.decisionDiagnostics['invalid-upper-anchor']>0);
  const identity=facadePass.run(wide.state);assert.equal(identity,wide.result,'same state is idempotent');
 });
 await t.test('holiday flags and tanks require explicit event and real anchor, missing inputs diagnosed',()=>{
  const raw=fixture({count:16,familyList:['tube_house_g2'],anchors:false}),first=raw.facades[0].bays[0];
  raw.facades[0].upperAnchors=[{id:'real-flag',kind:'flag',bayId:first.id,pose:{x:first.x,y:9,z:first.z}},{id:'real-roof',kind:'roof',bayId:first.id,pose:{x:first.x,y:20,z:first.z+2}}];
  const make=events=>createDressingState(prepareStreetInput({...raw,events,groundY:()=>2,inBuilding:()=>false},{footprints:emptyFootprints()}));
  const off=make(null);facadePass.run(off);assert.ok(!off.facades.some(p=>p.item==='flag_holder'));assert.ok(off.decisionDiagnostics['holiday-event-unavailable']>0);
  const on=make([{id:'source-holiday',kind:'holiday',active:true}]);facadePass.run(on);
  assert.equal(on.facades.filter(p=>p.item==='flag_holder').length,1);assert.equal(on.facades.filter(p=>p.item==='inox_tank').length,1);
  assert.ok(on.facades.filter(p=>['flag_holder','inox_tank'].includes(p.item)).every(p=>p.anchorId.startsWith('real-')));
  const missing=run(facadePass,{familyList:['tube_house_g2'],anchors:false});assert.ok(missing.plan.decisionDiagnostics['upper-anchor-unavailable']>0);assert.ok(missing.plan.decisionDiagnostics['roof-anchor-unavailable']>0);
 });
 await t.test('real upper slots exceed T2M/T1 numeric caps in one cell while full blockers and transforms survive',()=>{
  const state=createDressingState(denseInput());facadePass.run(state);const full=state.facades.length,blockers=state.privateOccupancy.size;
  assert.ok(full>500);assert.equal(new Set(state.facades.map(p=>p.cell)).size,1);
  const plans=profiles.map(p=>finishDressingPlan(state,p));assert.ok(plans[2].capReasons.length>0);assert.equal(plans[2].facades.length,500);assert.equal(plans[3].facades.length,250);assert.equal(plans[4].facades.length,0);
  for(let i=1;i<plans.length;i++){const above=byId(plans[i-1].facades);for(const row of plans[i].facades)assert.deepEqual(row,above.get(row.id));}
  assert.equal(state.privateOccupancy.size,blockers);assert.equal(state.facades.length,full);
 });
 await t.test('hour/clock restrictions keep permanent signs but omit closed floor faces and missing scheduled events',()=>{
  const opts={familyList:['tube_house_g2'],use:'moto',shopType:'sua_xe',frame:'standee',count:24};
  const open=run(facadePass,{...opts,hour:10}),closed=run(facadePass,{...opts,hour:3}),unknown=run(facadePass,opts,{hour:null});
  assert.ok(open.plan.signs.length>0);assert.equal(closed.plan.signs.length,0);assert.equal(unknown.plan.signs.length,0);
  const fixed={...opts,frame:'band'};assert.deepEqual(run(facadePass,{...fixed,hour:3}).plan.signs.map(s=>s.id),run(facadePass,{...fixed,hour:10}).plan.signs.map(s=>s.id));
  assert.ok(wide.plan.signs.every(s=>s.lit===false));
 });
 await t.test('transformed body/canopy clearance rejects road, door, pano and obstacles with no colliders',()=>{
  const options={familyList:['tube_house_g2'],use:'moto',shopType:'sua_xe',frame:'standee',count:48};
  for(const [reason,extra] of [['carriageway',{onCarriage:()=>true}],['pano',{nearPano:()=>true}],['ground-obstacle',{obstHit:()=>true}]]){
   const {plan}=run(facadePass,options,extra);assert.ok(plan.rejectionCounts[reason]>0,reason);assert.equal(plan.signs.length,0);assert.equal(plan.colliders.length,0);
  }
  const raw=fixture({...options,count:1}),B=raw.facades[0].bays[0];raw.facades[0].doors=[{x:B.x,z:B.z,width:1.2,isShop:false}];
  const s=createDressingState(prepareStreetInput({...raw,groundY:()=>2,inBuilding:()=>false},{footprints:emptyFootprints()}));facadePass.run(s);assert.ok(s.rejectionCounts['non-shop-door']>0);
  const blocked=run(facadePass,{familyList:['collective'],count:64},{groundY:(x,z)=>z<40.7?NaN:2});assert.ok(blocked.result.diagnostics.some(d=>d.reason==='awning-support-ground-unavailable'));
 });
 await t.test('profiles are nested stable-ID subsets, authored per-cell caps, no seq until finish and no caller mutation',()=>{
  const state=wide.state,before=hash(state.input.bays),blockers=state.privateOccupancy.size,plans=profiles.map(p=>finishDressingPlan(state,p));
  for(const p of state.facades)assert.equal(p.seq,undefined);
  for(let i=0;i<plans.length;i++){
   const p=plans[i];finite(p);frozen(p);assert.equal(hash(state.input.bays),before);assert.equal(state.privateOccupancy.size,blockers);
   if(i){const previous=byId(placed(plans[i-1]));for(const row of placed(p))assert.deepEqual(row,previous.get(row.id));}
   const counts=new Map();for(const row of placed(p)){const k=row.cell+'|'+row.bucket;counts.set(k,(counts.get(k)||0)+(row.count??1));}
   for(const [k,n]of counts){const bucket=k.split('|')[1],cap=STREET_RULES.caps.instances[p.profile][bucket];if(typeof cap==='number')assert.ok(n<=cap,k);}
   assert.deepEqual(trimDressing(state,p.profile).facades.map(p=>p.id),p.facades.map(p=>p.id));
  }
  assert.equal(plans.at(-1).facades.filter(p=>p.kind==='facade_clutter').length,0);
  const rows=placed(plans[0]).sort((a,b)=>a.id<b.id?-1:1);assert.deepEqual(rows.map(p=>p.seq),rows.map((_,i)=>i));
  const raw=fixture(),snapshot=hash(raw),s=createDressingState(prepareStreetInput({...raw,groundY:()=>2,inBuilding:()=>false},{footprints:emptyFootprints()}));facadePass.run(s);assert.equal(hash(raw),snapshot);
 });
 await t.test('real ROADS_DT/RB frontages are used, unavailable XD2 upper/roof anchors remain diagnosed',()=>{
  for(const roadIndices of [[0],[3,4]]){
   const input=prepareStreetInput({roadIndices,hour:9,panoSpots:[]}),state=createDressingState(input);assert.ok(input.bays.length>0&&input.completeness.complete);
   facadePass.run(state);const plan=finishDressingPlan(state);assert.ok(plan.signs.length>0);assert.ok(placed(plan).some(p=>p.kind==='awning'));
   assert.ok(plan.input.frontages.every(F=>F.source==='RB'));assert.ok(plan.decisionDiagnostics['upper-anchor-unavailable']>0);
   assert.ok(!plan.facades.some(p=>p.kind==='facade_clutter'));
  }
 });
 await t.test('shuffle canonical cells; 1/2/4 worker_threads produce identical complete plan hashes',async()=>{
  for(const options of [{count:18},{count:18,sw:2.2,c:'s'},{roadIndices:[0]},{familyList:['tube_house_g2'],use:'office',shopType:'ngoai_ngu',frame:'banner',count:120,events:[{id:'opening',kind:'banner',active:true,word:'MỞ CỬA'}]}]){
   const input=inputFor(options),main=run(facadePass,options),cells=[...new Set(input.bays.map(B=>B.cell))].reverse();
   assert.equal(hash(main.plan),hash(run(facadePass,options,{},cells).plan));
   for(const n of [1,2,4]){
    const shards=Array.from({length:n},()=>[]);cells.forEach((c,i)=>shards[i%n].push(c));
    const results=await Promise.all(shards.map(c=>new Promise((resolve,reject)=>{const w=new Worker(new URL('./fixtures/gfx_xb5b2/threads.mjs',import.meta.url),{workerData:{options,cells:c}});w.once('message',resolve);w.once('error',reject);w.once('exit',code=>{if(code)reject(Error('worker exit '+code));});})));
    assert.equal(hash(combine(input,results)),hash(main.plan),'workers='+n);
   }
  }
 });
 await t.test('inert registry, unchanged pass1/2 and source pins; no renderer/atlas/sibling imports',()=>{
  const pins={'content/gfx/street_kit.json':'cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d','content/gfx/street_rules.json':'60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7','content/gfx/sign_system.json':'464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b','js/gfx/street/place.js':'303a1719913f657de800e94f7442810cb771ef12d5a7ff474fa5f125d0fd7490','js/gfx/street/poles.js':'f8fa3905205949e6a9c5ba139c57862882ef9c5f0b80672843f2644b8f7abc61','js/gfx/street/wires.js':'95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c'};
  for(const [p,pin]of Object.entries(pins))assert.equal(hash(fs.readFileSync(new URL(p,root))),pin,p);
  for(const f of ['facade','signs','awnings']){const s=fs.readFileSync(new URL('js/gfx/street/'+f+'.js',root),'utf8');assert.doesNotMatch(s,/from\s*['"][^'"]*(?:sign_atlas|sign_render|kerb|seating|parked|clutter|decals|three)['"]/);assert.doesNotMatch(s,/Math\.random|Date\.now/);}
 });
});
