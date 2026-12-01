// Static QA fixtures only. Real I1c solo instances and producer rules are used;
// readiness/world presentation is explicitly injected, with no world boot.
export async function loadI1dPrepared(){
  const {readFile}=await import('node:fs/promises');
  const {createI1Content}=await import('../../js/v2/integration/ports.js');
  return createI1Content({fetch:async url=>new Response(await readFile(new URL(url)))}).preflight();
}
export function memoryStorage(){const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};}

// Node has no IDB. This implements only G16's published albumStore test port;
// browser QA leaves it undefined and exercises native createIndexedAlbum.
export function memoryAlbum(){
  const rows=new Map(),receipts=new Map();
  return {
    async post(input){
      const key=input.accountId+':'+input.requestId;if(receipts.has(key))return receipts.get(key);
      const result=input.makeRecord();if(!result.ok)return result;
      rows.set(input.photoId,structuredClone(result.data));const reply={ok:true,data:{photo:structuredClone(result.data.photo)}};receipts.set(key,reply);return reply;
    },
    async list(){return {ok:true,data:[...rows.values()].map(row=>structuredClone(row))};},
    async get(_account,id){return rows.has(id)?{ok:true,data:structuredClone(rows.get(id))}:{ok:false,error:'not_found'};},
    async remove({photoId,requestId}){const key='delete:'+requestId;if(receipts.has(key))return receipts.get(key);rows.delete(photoId);const result={ok:true,data:{deleted:photoId}};receipts.set(key,result);return result;},
  };
}
export async function createI1dFixture({prepared,storage=memoryStorage(),albumStore,nativeAlbum=false}={}){
  const [{createI1Solo},{createV2Registry},{initialFleet},{createVehicleState},{createSoloJobs4},{servicePlugins},{createJobs4Client,createSoloTransport},{createSoloOrigin},{startNpc80},{startSo}]=await Promise.all([
    import('../../js/v2/integration/solo.js'),import('../../js/v2/registry.js'),import('../../js/shared/v2/fleet.js'),import('../../js/v2/vehicle_state.js'),
    import('../../js/v2/solo/jobs4.js'),import('../../js/shared/v2/jobs/service/index.js'),import('../../js/jobs4/index.js'),
    import('../../js/v2/solo/origin.js'),import('../../js/npc80/index.js'),import('../../js/v2/so_boot.js'),
  ]);
  let at=Date.parse('2026-11-02T03:00:00Z'),alive=true,readyCalls=0;const now=()=>at,events=new EventTarget(),registry=createV2Registry().init({v2:{buildFlag:true}});
  const game={tier:1,net:{online:false},pState:{pos:{x:0,y:1.6,z:0}},dayNight:{hours:10},weather:{current:{state:'clear',precipitation:0}},
    shop4Geometry:{sidewalk:()=>true,frontDoors:()=>[],hotspots:()=>[],lotDoor:()=>null}};
  const solo=await createI1Solo({game,registry,tables:prepared.tables,storage,now,transportLevel:()=>10,eventTarget:events,position:()=>({...game.pState.pos,at,sidewalk:true})});
  const {applyInternal}=await import('../../js/v2/solo/wallet.js');
  applyInternal(solo.wallet,{key:'merge:i1d-fixture',kind:'solo_merge',direction:'merge',balance:50000000,pendingCredit:0,inputs:{fixture:true}});
  const {basePrice}=await import('../../js/shared/v2/shop_sim.js');
  // Test holdings: real seeded state, real wallet/transactions thereafter.
  solo.store.set('fleet.state',{...initialFleet(at),licensedAt:at,vehicles:[{id:'vehicle.1',kind:'motorbike',slot:1,tier:0,condition:70,fuel:5,driverUntil:at+3*86400000}]});
  const fleet=registry.solo('fleet'),shop=registry.solo('shop4');
  let serial=0;const id=()=>`10000000-0000-4000-8000-${String(++serial).padStart(12,'0')}`;
  const buy=shop.command({kind:'buy_cart',requestId:id()});if(!buy.ok)throw Error('fixture buy_cart:'+buy.code);
  const lotId=buy.lotId;
  const menu=shop.command({kind:'menu',lotId,shopType:prepared.tables.shops.types[0].id,price:basePrice(prepared.tables,prepared.tables.shops.types[0].id),requestId:id()});
  if(!menu.ok)throw Error('fixture menu:'+menu.code);
  const stock=shop.command({kind:'restock',lotId,quantity:100,requestId:id()});if(!stock.ok)throw Error('fixture stock:'+stock.code);
  const open=shop.command({kind:'open',lotId,requestId:id()});if(!open.ok)throw Error('fixture open:'+open.code);
  at+=3600000;fleet.state();shop.state();
  const vehicle=createVehicleState({backend:{transact:body=>fleet.transact(body)},clock:now,tables:prepared.tables,state:fleet.state()});vehicle.select('vehicle.1');
  const jobs=createSoloJobs4({store:solo.store,tables:prepared.tables,plugins:servicePlugins,now,rng:()=>.37});
  const transport=createSoloTransport(jobs),client=createJobs4Client({tables:prepared.tables,plugins:servicePlugins,transport,clock:{nowMs:now}});
  game.jobs4={client,transport,tables:prepared.tables,plugins:servicePlugins};
  const questKey='i1d.quest';solo.store.set(questKey,{onboarding:{finished:true},quests:{},jobs:{}});
  game.v2Origin=createSoloOrigin({getState:()=>solo.store.get(questKey),save:state=>{solo.store.set(questKey,state);return {ok:true};},tables:prepared.story.tables,now});
  game.v2StoryData={tables:prepared.story.tables};
  const firstNpc=prepared.npc.records[0],npcKey='npc80:solo';
  solo.store.set(npcKey,{state:{npcs:{[firstNpc.id]:{points:60,talkDays:{},purchaseDays:{},giftDays:{}}},completions:{}},receipts:{},completionReceipts:{}});
  const npcContent=new Map([['content/v2/npc_index.json',prepared.npc.index],['content/v2/npc80/anchors.json',prepared.npc.anchors],['content/v2/npc80/paths.json',prepared.npc.paths],['content/v2/events.json',prepared.tables.events],['content/v2/world_v2.json',prepared.tables.world_v2],...prepared.npc.index.rows.map((row,i)=>[row.interimFile,prepared.npc.profiles[i]])]);
  // Run G12's actual relationship controller without world rendering: an empty
  // render pool and a camera beyond every authored NPC's draw distance.
  game.camera={position:{x:1e6,z:1e6}};
  const npc=startNpc80({game,npcs:[],questEntries:[],options:{store:solo.store,now,fetch:async url=>{
    const key=new URL(url).pathname,value=[...npcContent].find(([file])=>key.endsWith('/'+file))?.[1];
    if(!value)throw Error('fixture_npc_content:'+url);return {ok:true,json:async()=>value};
  }}});await npc.ready;if(npc.snapshot().status!=='ready')throw Error('fixture_npc:'+npc.snapshot().stats.unavailable);
  let ready;
  game.v2={getV2Enabled:()=>alive,solo:registry.solo,whenV2Ready:async ctx=>{if(ctx!==game)throw Error('fixture_wrong_game');readyCalls++;return ready;}};
  game.soOptions={registry,store:solo.store,storage,content:prepared.soContent,eventTarget:events,now,import:false,overlay:false,
    setInterval:()=>1,clearInterval(){},hour:()=>10,weather:()=>({state:'clear',precipitation:0}),
    ...(nativeAlbum?{}:{albumStore:albumStore??memoryAlbum()})};
  const so=startSo(game);await so.ready;if(so.status!=='ready')throw Error('fixture so:'+so.error);
  ready={enabled:true,current:()=>alive,content:prepared,solo,so,world:{vehicle}};
  return {game,registry,solo,so,jobs,transport,client,vehicle,lotId,npc,id,now,setAt:value=>{at=value;},advance:ms=>{at+=ms;},get readyCalls(){return readyCalls;},
    async addPhoto({doc=globalThis.document}={}){
      const jpeg=(w,h)=>btoa(String.fromCharCode(...[255,216,255,192,0,11,8,h>>8,h&255,w>>8,w&255,1,1,17,0,255,218,0,8,1,1,0,0,63,0,1,255,217]));
      let image=jpeg(512,288),tile=jpeg(160,160);
      if(nativeAlbum){const canvas=doc.createElement('canvas');canvas.width=512;canvas.height=288;const g=canvas.getContext('2d');g.fillStyle='rgb(34,89,100)';g.fillRect(0,0,512,288);g.fillStyle='rgb(221,199,151)';g.fillRect(50,40,250,170);image=canvas.toDataURL('image/jpeg').split(',')[1];canvas.width=canvas.height=160;g.fillStyle='rgb(34,89,100)';g.fillRect(0,0,160,160);tile=canvas.toDataURL('image/jpeg').split(',')[1];}
      const photoId=id(),shot={capturedAtMs:at,width:640,height:360,position:{...game.pState.pos},camera:{...game.pState.pos,qx:0,qy:0,qz:0,qw:1,fov:60},landmarkId:null,tags:[]};
      const result=await so.api.albumPost({requestId:id(),photoId,shot,image,tile});if(!result.ok)throw Error('fixture photo:'+result.error);return photoId;
    },
    dispose(){if(!alive)return;alive=false;so.dispose();npc.dispose();vehicle.dispose();solo.dispose();},
  };
}
