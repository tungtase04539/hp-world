import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from '../../lib/three.module.js';
import {GEAR,MARKET,near} from '../../js/shared/life2.js';
import {KITE_DESIGNS} from '../../js/hobby/kite_design.js';
import {init as installKite} from '../../js/hobby/kite_install.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';
import {loadSoCatalog} from '../../server/src/game/so.js';
import {kiteModelForItem,encodeKiteTrace} from '../../js/shared/v2/collectibles/kite_feats.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloSo} from '../../js/v2/solo/so.js';
import {createSoloKiteFeats} from '../../js/v2/solo/kite_feats.js';
import {createV2Registry} from '../../js/v2/registry.js';
import {startSo} from '../../js/v2/so_boot.js';
import {importSoMarks} from '../../js/v2/so_import.js';

const root=new URL('../../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
const catalog=loadSoCatalog(),book=JSON.parse(read('content/v2/so/dieu.json'));
const prices={dk04:7000,dk05:8500,dk06:7000,dk07:8500,dk08:7000};
const oldIds=['life2_kite_phuong','life2_kite_song','life2_kite_sao'];
const spot=kiteSpotById('square');

test('NX171 all eight Sổ kite models and seller items have a one-to-one legacy mapping',()=>{
  const models=catalog.rows.filter(r=>/^so\.dieu\.dk0[1-8]$/.test(r.id));
  assert.equal(models.length,8);assert.equal(GEAR.kites.length,8);
  for(const row of models){
    assert.equal(row.kind,'model');
    assert.equal(GEAR.kites.filter(k=>k.id===row.legacy).length,1,'missing seller item for '+row.id);
    assert.equal(kiteModelForItem(catalog,row.legacy),row.id);
  }
  for(const item of GEAR.kites)assert.equal(models.filter(r=>r.legacy===item.id).length,1,item.id);
  assert.equal(catalog.rows.filter(r=>r.page==='dieu'&&r.kind==='model').length,14);
  assert.equal(catalog.rows.length,362);
});

test('NX171 seller names, proposed prices and distinct colours reuse existing UI3 tokens',()=>{
  const icons=JSON.parse(read('assets/v2/d2-icons.json')).icons,tokens=read('css/ui3/tokens.css');
  const colourTokens={dk07:'ink-2',dk08:'sun-ink'};
  for(const [id,price]of Object.entries(prices)){
    const item=GEAR.kites.find(k=>k.id==='life2_kite_'+id),entry=book.entries.find(e=>e.id===id);
    assert.ok(item,'missing seller item '+id);
    assert.equal(item.vi,entry.name.vi);assert.equal(item.en,entry.name.en);assert.equal(item.price,price);
    const tint=colourTokens[id]??icons.find(i=>i.group==='kite'&&i.so===id).tint;
    const color=new RegExp('--'+tint+':\\s*(#[0-9A-Fa-f]{6});').exec(tokens)?.[1];
    assert.ok(color,'missing UI3 colour token '+tint);assert.equal(item.color.toLowerCase(),color.toLowerCase());
  }
  assert.equal(new Set(GEAR.kites.map(k=>k.color.toLowerCase())).size,8,'each seller kite has a distinct colour');
  assert.deepEqual(GEAR.kites.slice(0,3),[
    {id:'life2_kite_phuong',vi:'Diều cánh phượng',en:'Flamboyant wing kite',color:'#e45b3e',price:7000},
    {id:'life2_kite_song',vi:'Diều sóng xanh',en:'Blue wave kite',color:'#42aab2',price:7000},
    {id:'life2_kite_sao',vi:'Diều sao cảng',en:'Harbour star kite',color:'#f3bc55',price:8500},
  ]);
});

// Execute the actual solo command closure, with its browser/UI ports supplied.
// This keeps the purchase rules in js/life2.js as the only implementation.
async function soloMarket(){
  const contract=await import('../../js/shared/life2.js');
  const disk=new Map(),storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
  const state={coins:100000,items:{},stamps:[],daily:{day:'',earned:0}},pos={...MARKET},messages=[];
  const source=read('js/life2.js'),start=source.indexOf(' async function command('),end=source.indexOf(' const kiteGroup=',start);
  assert.ok(start>0&&end>start,'solo command closure boundaries');
  const ports={...contract,mergeCoins:()=>null,equipment:()=>({rod:'life2_rod',bait:'life2_bait_cam',kite:'life2_kite_giay'}),validateEquip:()=>({rod:'life2_rod',bait:'life2_bait_cam'}),saveEquip(){},shopOptions:()=>({stallsLive:false}),p:()=>pos,owns:id=>contract.ownsGear(id,state.items[id]),current:()=>false,vnDay:()=> '2026-11-12',state,GEAR,MARKET,nearest:(list,r)=>list.find(x=>near(pos,x,r)),
    issue:text=>messages.push(text),tr:vi=>vi,count:id=>state.items[id]??0,
    hobbySound:{play(){}},audioEvent(){},saveLocal:()=>storage.setItem('hp3d.life2.solo.v1',JSON.stringify(state)),render(){}};
  ports.name=row=>row.vi;
  const command=new Function(...Object.keys(ports),'let commandError=null;'+source.slice(start,end)+';return command;')(...Object.values(ports));
  return {state,pos,storage,messages,command};
}

test('NX171 solo purchases use the actual LIFE2 command, charge once and preserve existing purchase guards',async()=>{
  const f=await soloMarket();let balance=f.state.coins;
  for(const [id,price]of Object.entries(prices)){
    const item='life2_kite_'+id;
    assert.deepEqual(await f.command('buy',item),{action:'buy',item});balance-=price;
    assert.equal(f.state.coins,balance);assert.equal(f.state.items[item],1);
    assert.equal(JSON.parse(f.storage.getItem('hp3d.life2.solo.v1')).items[item],1);
    assert.equal(await f.command('buy',item),null);assert.equal(f.state.coins,balance);assert.equal(f.state.items[item],1);
  }
  f.pos.x=0;f.pos.z=0;
  assert.equal(await f.command('buy',oldIds[0]),null);assert.equal(f.state.coins,balance);
  Object.assign(f.pos,MARKET);f.state.coins=0;
  assert.equal(await f.command('buy',oldIds[0]),null);assert.equal(f.state.items[oldIds[0]],undefined);
});

test('NX171 a solo-bought dk04 flies through KF1 and confirms its model through the existing G16 import',async t=>{
  const f=await soloMarket(),item='life2_kite_dk04';assert.ok(await f.command('buy',item),'dk04 must be buyable before flight');
  const policy=JSON.parse(read('content/v2/collectibles/kite_policy.json'));
  let now=0;const pos={x:spot.x,y:0,z:spot.z},store=createLocalSoloStore({storage:f.storage});
  const backend=createSoloSo({store,catalog,now:()=>now,accountId:'solo',position:()=>pos,hour:()=>10,
    weather:()=>({state:'clear',precipitation:0}),albumStore:{list:async()=>({ok:true,data:[]}),close(){}}});
  const registry=createV2Registry();registry.init({v2:{search:'?v2=1'}});
  const game={v2:{getV2Enabled:()=>true},net:{online:false},pState:{pos},dayNight:{hours:10},
    soOptions:{store,catalog,backend,identity:()=> 'solo',registry,import:false,overlay:false,eventTarget:new EventTarget(),setInterval:()=>1,clearInterval(){}}};
  const service=startSo(game);t.after(()=>service.dispose());await service.ready;
  const adapter=createSoloKiteFeats({store,accountId:'solo',policy,catalog,so:()=>service,now:()=>now,position:()=>pos,
    environment:()=>({hour:10,weather:{state:'clear',wind:.1,precipitation:0,windVector:{x:1,z:.3}}}),owned:id=>f.state.items[id]??0});
  t.after(()=>adapter.dispose());
  const begin=await adapter.begin({requestId:crypto.randomUUID(),spotId:spot.id,kiteItem:item});
  assert.equal(begin.ok,true,JSON.stringify(begin));assert.equal(begin.data.modelId,'so.dieu.dk04');
  const input=new Int8Array(600*2);for(let i=0;i<300;i++)input[i*2+1]=100;now+=30000;
  const end=await adapter.end({flightId:begin.data.flightId,packed:encodeKiteTrace(input,600),sampleCount:600,reason:'stop'});
  assert.equal(end.ok,true,JSON.stringify(end));assert.equal(end.data.qualifiedModel,'so.dieu.dk04');
  assert.ok(end.data.ids.includes('so.dieu.dt01'));assert.equal(service.state.entries['so.dieu.dt01'].state,'confirmed');
  const imported=await importSoMarks({storage:f.storage,store,catalog,api:backend,accountId:'solo',online:false});
  assert.equal(imported.ok,true,JSON.stringify(imported));assert.deepEqual(imported.unmapped,[]);
  await service.refresh();assert.equal(service.state.entries['so.dieu.dk04'].state,'confirmed');
});

test('NX171 launcher follows every GEAR kite in linked, online and saved solo inventories',async t=>{
  const saved=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{if(saved)Object.defineProperty(globalThis,'localStorage',saved);else delete globalThis.localStorage;});
  for(const lane of ['linked','online','saved'])for(const item of GEAR.kites){
    const starts=[],game={pState:{pos:{x:spot.x,y:0,z:spot.z}},weather:{current:{precipitation:0}},v2:{getV2Enabled:()=>false}};
    if(lane==='linked')game.life2={count:id=>Number(id===item.id)};
    if(lane==='online')game.net={online:true,life2:async()=>({ok:true,data:{items:[{item_id:item.id,quantity:1}]}})};
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify({items:{[item.id]:1}})}});
    const provider=installKite(game,{load:async()=>({createKiteWorld:async()=>({active:()=>false,canLaunch:()=>true,
      start:async(s,id)=>{starts.push([s.id,id]);return true;},setRemote(){},endFlight(){},destroy(){}})})});
    try{assert.equal(await provider.open({spotId:spot.id,kiteId:item.id}),true,lane+' '+item.id);assert.deepEqual(starts,[[spot.id,item.id]]);}
    finally{await provider.destroy();}
  }
  assert.match(read('js/hobby/kite_install.js'),/IDS=KITES\.map/);
});

const meshUrl=new URL('js/hobby/kite_mesh.js',root);
function meshModule(source){
  const body=source.replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'').replaceAll('import.meta.url',JSON.stringify(meshUrl.href))
    .replace(/import\((['"])(\.[^'"]+)\1\)/g,(_match,_quote,path)=>'import('+JSON.stringify(new URL(path,meshUrl).href)+')');
  return new Function('THREE','KITE_DESIGNS',body+';return {createKiteMesh,kiteGeometry};')(THREE,KITE_DESIGNS);
}
function canvasStub(t){
  const saved=Object.fromEntries(['document','Image'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  t.after(()=>{for(const[k,d]of Object.entries(saved)){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}});
  const canvases=[],images=[];
  globalThis.document={createElement(tag){
    assert.equal(tag,'canvas');const calls=[];
    const ctx=new Proxy({}, {set(obj,key,value){calls.push(['set',key,value]);obj[key]=value;return true;},
      get(obj,key){if(key in obj)return obj[key];return (...args)=>calls.push([key,...args.map(a=>a instanceof globalThis.Image?{src:a.src.replace(root.href,'')}:a)]);}});
    const canvas={calls,getContext:type=>{assert.equal(type,'2d');return ctx;}};canvases.push(canvas);return canvas;
  }};
  globalThis.Image=class{async decode(){images.push(this.src);}};
  return {canvases,images};
}
function geometryBytes(data){
  const g=data.geometry;
  return Object.fromEntries([...Object.entries(g.attributes).map(([key,a])=>[key,Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength)]),
    ['index',Buffer.from(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength)],
    ['paperPoints',Buffer.from(data.paperPoints.buffer)],['tailIndices',data.tailIndices],['tailU',data.tailU],['tailStart',data.tailStart],['tailLength',data.tailLength]]);
}
const dispose=k=>{k.geometry.dispose();k.material.dispose();k.map.dispose();};

test('NX171 fallback kite tails use the seller colour and cream at every tier without changing approved palettes',async t=>{
  canvasStub(t);
  const mesh=meshModule(read('js/hobby/kite_mesh.js'));
  const approvedPalettes=Object.fromEntries(oldIds.map(id=>[id,[...KITE_DESIGNS[id].colors]]));
  for(const id of Object.keys(prices))for(const tier of [0,1,2,3]){
    const item=GEAR.kites.find(k=>k.id==='life2_kite_'+id);
    const kite=await mesh.createKiteMesh(item.id,tier);
    try{
      const expected=KITE_DESIGNS[item.id].colors.map(c=>new THREE.Color(c).toArray().map(Math.fround));
      const colors=kite.geometry.attributes.color;
      assert.equal(kite.tailIndices.length,KITE_DESIGNS[item.id].tails===2?68:34);
      for(let i=0;i<kite.tailIndices.length;i++){
        const vertex=kite.tailIndices[i],actual=Array.from(colors.array.subarray(vertex*3,vertex*3+3));
        assert.deepEqual(actual,expected[1],item.id+' tier '+tier+' tail vertex '+i);
      }
    }finally{dispose(kite);}
  }
  for(const id of oldIds)assert.deepEqual(KITE_DESIGNS[id].colors,approvedPalettes[id],id+' palette remains unchanged');
});

// Exact buffers and full canvas traces captured from source 4c58e16e17da549110219462b060181ced63661f.
// Relative image URLs make this committed baseline independent of checkout paths and Git availability.
const renderHash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const BASE_RENDER={
  "life2_kite_phuong/0": {
    "canvas": "e0958de989aa3e9b1c988d9ad96f8815081efb2c609538f5776ffed9b553577d",
    "geometry": "20db0961cb1c51a9fcb6b86b2aa13030c2d5bda13f2b1b90a80ea0e39d179909"
  },
  "life2_kite_phuong/1": {
    "canvas": "e0958de989aa3e9b1c988d9ad96f8815081efb2c609538f5776ffed9b553577d",
    "geometry": "e9a80b1db30586ea834efc8b61cc503abb687d7a1c1bb4fcd9a2c05ae6f92143"
  },
  "life2_kite_phuong/2": {
    "canvas": "7f71a227f78d34398f199d7799e796dee07ed97c2e3cbb7044187e96dd4ac295",
    "geometry": "9b0b6d3b23cf2abdb90478f72add259cc02a174133000d1897a071b05f3f5b5f"
  },
  "life2_kite_phuong/3": {
    "canvas": "7f71a227f78d34398f199d7799e796dee07ed97c2e3cbb7044187e96dd4ac295",
    "geometry": "9b0b6d3b23cf2abdb90478f72add259cc02a174133000d1897a071b05f3f5b5f"
  },
  "life2_kite_song/0": {
    "canvas": "a410f9ae21e2a25149bd081a07d0165db717ac9cc20fce5be048fe3c17d1f0e8",
    "geometry": "c7aaa7e6ec21b05ccc79b92a4880f61d465cde014b6fb76fc7b40b8d3c2c0131"
  },
  "life2_kite_song/1": {
    "canvas": "a410f9ae21e2a25149bd081a07d0165db717ac9cc20fce5be048fe3c17d1f0e8",
    "geometry": "275b1ba8943a87d099d7e01143532391d9a7fc8937aabfa67cac8b268641e996"
  },
  "life2_kite_song/2": {
    "canvas": "1711feeb50e5f6a69ab3d0ad91689231e0a4ee2e9534f61739419d20742a04fc",
    "geometry": "eb21aed7bbd54e43e148c9d3f6501ae516660fb21d1fd7b84e7091da76aa9a13"
  },
  "life2_kite_song/3": {
    "canvas": "1711feeb50e5f6a69ab3d0ad91689231e0a4ee2e9534f61739419d20742a04fc",
    "geometry": "eb21aed7bbd54e43e148c9d3f6501ae516660fb21d1fd7b84e7091da76aa9a13"
  },
  "life2_kite_sao/0": {
    "canvas": "eb980b3b0faa696e89e89ecb7f6d1192fd3df87210f99e5e21f02838b8c758dc",
    "geometry": "b19c9742bff65efdc02b0cf1582e325a2409e495bba7c563e35d6346e538473e"
  },
  "life2_kite_sao/1": {
    "canvas": "eb980b3b0faa696e89e89ecb7f6d1192fd3df87210f99e5e21f02838b8c758dc",
    "geometry": "965475b7303a49c498473df91428490496e11e2189fd9ba83e5fd7abdf5cc1d0"
  },
  "life2_kite_sao/2": {
    "canvas": "62f223132fe80ffccd16cb1c1df10dbf58c8606fbc6763a6bcbe945b3c91baa2",
    "geometry": "c2123a9e7726def9e0665f5fedac187fe5c41ed308d06a7ea686b9afbaca62fc"
  },
  "life2_kite_sao/3": {
    "canvas": "62f223132fe80ffccd16cb1c1df10dbf58c8606fbc6763a6bcbe945b3c91baa2",
    "geometry": "c2123a9e7726def9e0665f5fedac187fe5c41ed308d06a7ea686b9afbaca62fc"
  }
};

test('NX171 all new kite IDs build approved star geometry and colour-tinted skins without image assets',async t=>{
  const f=canvasStub(t),mesh=meshModule(read('js/hobby/kite_mesh.js'));
  for(const id of Object.keys(prices))for(const tier of [0,1,2,3]){
    const item=GEAR.kites.find(k=>k.id==='life2_kite_'+id);assert.ok(item,'missing seller item '+id);
    const kite=await mesh.createKiteMesh(item.id,tier),approved=mesh.kiteGeometry(item.id,tier);
    try{
      for(const key of ['position','normal','uv','kiteGlow'])assert.deepEqual(kite.geometry.attributes[key].array,approved.geometry.attributes[key].array,id+' '+key);
      assert.deepEqual(kite.geometry.index.array,approved.geometry.index.array);assert.deepEqual(kite.paperPoints,approved.paperPoints);
      assert.ok(kite.geometry.attributes.position.array.every(Number.isFinite));
      assert.ok(f.canvases.at(-1).calls.some(c=>c[0]==='set'&&c[1]==='fillStyle'&&c[2].toLowerCase()===KITE_DESIGNS[item.id].colors[0].toLowerCase()),id+' sail tint');
      assert.equal(f.canvases.at(-1).calls.some(c=>/text|drawImage/i.test(c[0])),false);
      assert.equal(kite.map.image.width,tier>=2?512:256);
    }finally{dispose(kite);approved.geometry.dispose();}
  }
  assert.deepEqual(f.images,[],'new IDs must never request a dedicated image');
});

test('NX171 the three original kites keep exact pinned-base canvas operations and geometry bytes at every tier',async t=>{
  const f=canvasStub(t),mesh=meshModule(read('js/hobby/kite_mesh.js'));
  for(const id of oldIds)for(const tier of [0,1,2,3]){
    const kite=await mesh.createKiteMesh(id,tier),canvas=f.canvases.at(-1);
    try{
      const actual={canvas:renderHash({width:canvas.width,height:canvas.height,calls:canvas.calls}),geometry:renderHash(geometryBytes(kite))};
      assert.deepEqual(actual,BASE_RENDER[id+'/'+tier],id+' tier '+tier+' exact base rendering');
    }finally{dispose(kite);}
  }
});

test('NX171 remote kites use catalog colours while original colours and unknown-id fallback stay identical',()=>{
  const source=read('js/hobby/kite_world.js'),start=source.indexOf('  function setRemote(list){'),end=source.indexOf('  // @frame',start);
  assert.ok(start>0&&end>start,'remote colour closure boundaries');
  const remoteData=Array.from({length:9},()=>({})),colors=[];
  const ports={THREE,GEAR,KITE_DESIGNS,game:{pState:{pos:{x:spot.x,z:spot.z}},scene:{add(){}}},KITE_SPOTS:[],cap:9,remoteData,
    remoteMesh:{setColorAt:(i,c)=>colors[i]=c.getHexString()},remoteString:{geometry:{setDrawRange(){}}},remoteGroup:{removeFromParent(){}},updateRemote(){}};
  const setRemote=new Function(...Object.keys(ports),'let remoteCount=0,remoteAt=0;'+source.slice(start,end)+';return setRemote;')(...Object.values(ports));
  const rows=[...GEAR.kites.map(item=>({kite_id:item.id,x:spot.x,z:spot.z,line:20})),{kite_id:'unknown',x:spot.x,z:spot.z,line:20}];
  setRemote(rows);
  assert.deepEqual(colors,[...GEAR.kites.map(k=>new THREE.Color(KITE_DESIGNS[k.id]?.remote??k.color).getHexString()),'e45b3e']);
  assert.ok(remoteData.slice(0,rows.length).every(r=>typeof r.color==='number'),'retain numeric cached colours for the frame loop');
});
