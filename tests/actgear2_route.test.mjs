await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const T=await import('three'),core=await import('../js/map2/core.js');
const {createRouteChip,routeDistance,ROUTE_COPY}=await import('../js/map2/route_chip.js');
const {createRouteBeacon,beaconFade}=await import('../js/map2/route_beacon.js');
const src=fs.readFileSync(new URL('../js/map2/index.js',import.meta.url),'utf8');
function dom(t){
 const old=globalThis.document,ids=new Map();let writes=0,phone=false,activity=false;
 class Node{
  constructor(tag){this.tagName=tag;this.children=[];this.attrs=new Map();this.css=new Map();this.classes=new Set();this._hidden=false;this._text='';this.style={setProperty:(k,v)=>{writes++;this.css.set(k,v);}};
   this.classList={contains:k=>this.classes.has(k),add:k=>{writes++;this.classes.add(k);},remove:k=>{writes++;this.classes.delete(k);},toggle:(k,v)=>{writes++;v?this.classes.add(k):this.classes.delete(k);}};
  }
  set id(v){this._id=v;ids.set(v,this);}get id(){return this._id;}
  set hidden(v){writes++;this._hidden=v;}get hidden(){return this._hidden;}
  set textContent(v){writes++;this._text=v;}get textContent(){return this._text;}
  setAttribute(k,v){writes++;this.attrs.set(k,v);}getAttribute(k){return this.attrs.get(k)??null;}
  append(...nodes){this.children.push(...nodes);}remove(){ids.delete(this.id);}
  matches(selector){return selector.split(',').some(s=>this.classes.has(s.slice(1)));}
 }
 const body=new Node('body');globalThis.document={body,createElement:tag=>new Node(tag),querySelector:()=>phone||activity?{}:null};
 t.after(()=>{globalThis.document=old;});return {body,ids,phone:v=>{phone=v;},activity:v=>{activity=v;},writes:()=>writes};
}

test('ACTGEAR2 chip uses bilingual bounded copy and formats distance/ETA for walk, vehicle, boat and no route',t=>{
 const f=dom(t);let cancelled=0,opened=0;
 const chip=createRouteChip({cancel:()=>cancelled++,open:()=>opened++,local:(vi)=>vi});
 const info={destination:{x:320,z:0,label:'Chợ Sắt',guide:true},position:{x:0,z:0},remaining:320,route:{},mode:'walk'};
 const [go,close]=chip.root.children,[title,summary,turn]=go.children;
 chip.update(info,{now:0,speed:1.4,turnText:'Đi thẳng 320 m'});
 assert.equal(chip.root.hidden,false);assert.equal(chip.root.getAttribute('role'),'status');assert.equal(title.textContent,'Chợ Sắt');assert.equal(summary.textContent,'320 m · 4 phút');assert.equal(turn.hidden,false);
 const writes=f.writes();for(let i=0;i<100;i++)chip.update(info,{now:i,speed:1.4,turnText:'Đi thẳng 320 m'});assert.equal(f.writes(),writes,'scheduled updates never write DOM above 2 Hz');
 chip.update(info,{now:500,speed:1.4,turnText:'Đi thẳng 320 m'});assert.equal(f.writes(),writes,'unchanged 500ms update does not write DOM');
 chip.update(info,{now:1000,speed:10});assert.equal(summary.textContent,'320 m · 1 phút');
 assert.equal(routeDistance(1234),'1,2 km');assert.equal(routeDistance(1234,'en'),'1.2 km');assert.equal(routeDistance(324),'320 m');
 info.route=null;info.remaining=null;info.mode='boat';chip.update(info,{now:1500});assert.equal(summary.textContent,'Lên bờ rồi đi tiếp');
 info.mode='walk';chip.update(info,{now:2000});assert.match(summary.textContent,/320 m/);assert.ok(summary.textContent.includes('Đi theo mũi tên')||turn.textContent.includes('Đi theo mũi tên'));
 close.onclick();go.onclick();assert.equal(cancelled,1);assert.equal(opened,1);assert.equal(close.getAttribute('aria-label'),'Huỷ chỉ đường');assert.match(go.getAttribute('aria-label'),/Mở bản đồ: Chợ Sắt/);
 for(const {vi,en} of Object.values(ROUTE_COPY)){assert.equal(vi,vi.normalize('NFC'));assert.ok([...vi].length<=24);assert.ok([...en].length<=30);}
 assert.ok([...'Đã tới nơi'].length<=30);assert.ok([...'You have arrived'].length<=37);
 chip.destroy();assert.equal(f.ids.has('routeChip'),false);assert.equal(f.ids.has('routeEdge'),false);
});

test('ACTGEAR2 chip hides for hobbies, interior, home, photo, phone, activity, clear and ordinary destinations',t=>{
 const f=dom(t),chip=createRouteChip({cancel(){},open(){}}),info={destination:{x:300,z:0,label:'Điểm đến',guide:true},position:{x:0,z:0},route:null,mode:'walk'};let now=0;
 for(const name of ['hobby-active','kite-active','interiorInside','homeInside','d4-photograph']){f.body.classes.add(name);chip.update(info,{now:now+=500});assert.equal(chip.root.hidden,true,name);f.body.classes.delete(name);chip.update(info,{now:now+=500});assert.equal(chip.root.hidden,false);}
 f.phone(true);chip.update(info,{now:now+=500});assert.equal(chip.root.hidden,true);f.phone(false);f.activity(true);chip.update(info,{now:now+=500});assert.equal(chip.root.hidden,true);f.activity(false);
 chip.update(info,{now:now+=500});chip.setEdge(true,80,200);assert.equal(chip.edge.hidden,false);assert.equal(chip.edge.textContent,'300 m');assert.ok(chip.edge.css.get('transform').includes('80px'));
 info.destination.guide=false;chip.update(info,{now:now+=500});assert.equal(chip.root.hidden,true);assert.equal(chip.edge.hidden,true);
 info.destination=null;chip.update(info,{now:now+=500});assert.equal(f.body.classList.contains('route-chip-on'),false);chip.destroy();
});

test('ACTGEAR2 chip moderates runtime labels and bounds long visible labels',t=>{
 dom(t);const chip=createRouteChip({cancel(){},open(){}}),info={destination:{x:40,z:0,label:'Địa điểm bên bờ sông rất dài cho người đi bộ',guide:true},position:{x:0,z:0},route:null,mode:'walk'};
 chip.update(info,{now:0});const title=chip.root.children[0].children[0];assert.ok([...title.textContent].length<=24);
 info.destination.label='Nike';chip.update(info,{now:500});assert.equal(title.textContent,'Điểm đến');chip.destroy();
});

function drawFixture(tier,width=1600,height=900){
 const arcs=[],edges=[],ctx=new Proxy({arc:(...a)=>arcs.push(a)},{get:(o,k)=>o[k]||(()=>{})}),cv={getContext:()=>ctx,width,height};
 const state={overlay:cv,turn:{hidden:true},route:{points:[[0,0],[0,-200]],metres:200},destination:{x:0,z:-200,guide:true},mode:'walk',arrows:true,routeChip:{setEdge:(...v)=>edges.push(v)}};
 const camera=new T.PerspectiveCamera(60,width/height,.1,1000);camera.position.set(0,25,20);camera.lookAt(0,0,-40);camera.updateMatrixWorld(true);
 const deps={state,THREE:T,v3:new T.Vector3(),TIER:tier,window:{innerWidth:width,innerHeight:height},groundHeightNoDeck:()=>0,routeUiHidden:()=>false,fitCanvas:()=>ctx,distanceToPolyline:core.distanceToPolyline,nextTurn:()=>'',routeSpeed:()=>1.4,local:vi=>vi};
 const region=src.slice(src.indexOf('const guideA='),src.indexOf('export const map2State')).replace(/\bexport /g,'');
 const api=Function(...Object.keys(deps),region+';return {drawGuidance,guidanceEdge,GUIDANCE_DOTS};')(...Object.values(deps));return {...api,state,camera,arcs,edges};
}
test('ACTGEAR2 ground dots have tier spacing/extent and no WebGL meshes; legacy arrows remain textless',()=>{
 for(const tier of [0,1,2,3]){const f=drawFixture(tier);f.drawGuidance(f.camera,{x:0,z:0});assert.equal(f.arcs.length,tier<=1?8:40);assert.ok(f.arcs.every(a=>a[2]>=2&&a[2]<=7));assert.deepEqual(f.GUIDANCE_DOTS[tier<=1?0:1],tier<=1?{end:30,step:4}:{end:80,step:2});
  f.arcs.length=0;f.state.destination.guide=false;f.drawGuidance(f.camera,{x:0,z:0});assert.equal(f.arcs.length,0);f.state.destination.guide=true;f.state.mode='boat';f.drawGuidance(f.camera,{x:0,z:0});assert.equal(f.arcs.length,0);
 }
});
test('ACTGEAR2 edge arrow handles behind, outside, off-route and no-route; inset avoids HUD/control bands',()=>{
 const f=drawFixture(3),out={};for(const [w,h] of [[1600,900],[1280,720],[390,844]]){
  for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[1,1]]){f.guidanceEdge(dx,dy,w,h,out);assert.ok(out.x>=40&&out.x<=w-40);assert.ok(out.y-17>=120&&out.y+17<=h-140,'whole arrow clears control bands');}
  const edge=drawFixture(3,w,h);edge.state.destination={x:0,z:200,guide:true};edge.drawGuidance(edge.camera,{x:0,z:0});
  const [shown,,labelY]=edge.edges.at(-1);assert.equal(shown,true);assert.ok(labelY>=120&&labelY+30<=h-140,'whole distance label clears control bands');
 }
 f.state.destination={x:0,z:200,guide:true};f.drawGuidance(f.camera,{x:0,z:0});assert.equal(f.edges.at(-1)[0],true);
 f.state.destination={x:0,z:-30,guide:true};f.drawGuidance(f.camera,{x:0,z:0});assert.equal(f.edges.at(-1)[0],false);
 f.drawGuidance(f.camera,{x:80,z:0});assert.equal(f.edges.at(-1)[0],true);f.state.route=null;f.drawGuidance(f.camera,{x:0,z:0});assert.equal(f.edges.at(-1)[0],true);
 f.state.arrows=false;f.drawGuidance(f.camera,{x:0,z:0});assert.equal(f.edges.at(-1)[0],false);
});
test('ACTGEAR2 beacon has exactly one draw, tier geometry, distance/day-night fades and idempotent disposal',()=>{
 for(const tier of [0,1,2,3]){const scene=new T.Scene();scene.matrixWorldAutoUpdate=false;const b=createRouteBeacon(scene,{tier}),counts=new Map();
  for(const r of [b.mesh.geometry,b.mesh.material,b.mesh.material.alphaMap]){counts.set(r,0);r.addEventListener('dispose',()=>counts.set(r,counts.get(r)+1));}
  assert.equal(scene.children.length,1);assert.equal(b.mesh.geometry.index.count/3,tier<=1?16:32);assert.equal(b.mesh.visible,false);
  for(const d of [0,8,401]){b.update({x:2,z:3,guide:true},d,7);assert.equal(b.mesh.visible,false);}
  for(const [d,fade] of [[11,.5],[14,1],[360,1],[380,.5],[400,0]]){assert.equal(beaconFade(d),fade);b.update({x:2,z:3,guide:true},d,7,false);assert.equal(b.mesh.material.opacity,.35*fade);}
  b.update({x:2,z:3,guide:true},50,7,true);assert.equal(b.mesh.material.opacity,.55);assert.equal(b.mesh.position.y,22);assert.deepEqual(new T.Vector3().setFromMatrixPosition(b.mesh.matrixWorld).toArray(),[2,22,3],'lazy beacons also work in the frozen world scene');assert.equal(b.mesh.material.depthWrite,false);assert.equal(b.mesh.material.forceSinglePass,true);
  b.update({guide:false},50);assert.equal(b.mesh.visible,false);b.update({guide:true},50,0,false,true);assert.equal(b.mesh.visible,false);b.destroy();b.destroy();for(const n of counts.values())assert.equal(n,1);
 }
});
test('ACTGEAR2 arrival preserves id/kind before clear; cityx cannot repeatedly search the graph',()=>{
 const events=[],state={mini:{},paletteMode:'normal',visited:new Set(),destination:{x:1,z:1,id:'gearshop:test',kind:'gearshop',guide:true},route:{points:[[0,0],[1,1]]},mode:'walk'};
 const deps={state,document:{documentElement:{dataset:{}}},pos:()=>({x:0,z:0}),drawCanvas(){},save(){},performance:{now:()=>100},modeOf:()=> 'walk',validPoint:core.validPoint,reroutePolicy:{update:()=>false},clearDestination(){state.destination=state.route=null;},coachEvent:(event,extra)=>events.push({event,...extra}),notify(){},local:vi=>vi,updateRouteUi(){}};
 const region=src.slice(src.indexOf('export function drawMinimap('),src.indexOf('const v3=')).replace('export function','function');
 const draw=Function(...Object.keys(deps),region+';return drawMinimap;')(...Object.values(deps));draw(0,0,0);assert.deepEqual(events.at(-1),{event:'map:arrive',id:'gearshop:test',kind:'gearshop'});
 assert.match(src,/!state.route&&validPoint\(state.destination\)&&performance.now\(\)-state.lastRouteAttempt>2000/);
});
