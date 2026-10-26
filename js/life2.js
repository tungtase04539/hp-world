import * as THREE from 'three';
import {on,addInteraction,addPose} from './gamehooks.js';
import {openPhone,closePhone,notify} from './phone/registry.js';
import {registerActivityApp as registerPhoneApp} from './phone/activities.js';
import {addPoint,setDestination} from './map2/index.js';
import {BAITS,fishingPool,fishingCue,FISH,GEAR,FISH_DAILY_CAP,FISHING_SPOTS,KITE_FIELDS,CHECKINS,MARKET,near,life2Now,castPhase,kiteWeatherOk} from './shared/life2.js';
import {lang} from './i18n.js';
import {makeHumanoid} from './character.js';
import {waterLevelAt} from './terrain.js';
const SAVE='hp3d.life2.solo.v1';
const local=()=>{try{return JSON.parse(localStorage.getItem(SAVE)||'null')||{coins:40000,items:{},stamps:[],daily:{day:'',earned:0}};}catch{return {coins:40000,items:{},stamps:[],daily:{day:'',earned:0}};}};
const write=s=>{try{localStorage.setItem(SAVE,JSON.stringify(s));}catch{}};
const vnDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());
const box=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(host,label,fn)=>{const e=box('button',label,'pc-btn');e.type='button';e.onclick=fn;host.append(e);return e;};
export function initLife2(game){
 const style=document.createElement('link');style.rel='stylesheet';style.href='css/life2.css';document.head.append(style);
 for(const p of CHECKINS)addPoint({id:'life2_'+p.id,label:'📷 '+(lang==='en'?p.en:p.vi),x:p.x,z:p.z,layer:'collectibles'});
 let state=local(),online=false,serverState=null,active=null,cast=state.cast||null,windLine=12,flyingLine=5,kiteId=null,kiteField=null,root=null,notice=null,remote=[],lastLocationKey='',busy=false,result=null,selectedBait=state.cast?.baitId||GEAR.bait.id,lastCue='',haptics=false,lastMessage='',revision=0;
 const pendingKey='hp3d.life2.pending.v1';let pending=null;try{pending=JSON.parse(sessionStorage.getItem(pendingKey)||'null');}catch{}
 const remember=()=>{try{if(pending)sessionStorage.setItem(pendingKey,JSON.stringify(pending));else sessionStorage.removeItem(pendingKey);}catch{}};
 const p=()=>game.pState.pos,day=()=>game.dayNight?.hours??9,wind=()=>game.weather?.current?.wind??0;
 const current=()=>online&&!!game.net?.online;
 const now=()=>life2Now(game.net,current());
 const tr=(vi,en)=>lang==='en'?en:vi;
 const name=x=>lang==='en'&&x.en?x.en:x.vi;
 const money=n=>n.toLocaleString(lang==='en'?'en-US':'vi-VN')+tr(' đ',' ₫');
 const canFly=()=>kiteWeatherOk(day(),wind(),game.weather?.current?.precipitation??0);
 const languageObserver=new MutationObserver(()=>{for(const spot of CHECKINS)addPoint({id:'life2_'+spot.id,label:'📷 '+name(spot),x:spot.x,z:spot.z,layer:'collectibles'});render();});
 languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const count=id=>current()?Number(serverState?.items?.find(i=>i.item_id===id)?.quantity||0):Number(state.items[id]||0);
 const stamps=()=>current()?serverState?.stamps||[]:state.stamps;
 const issue=(message)=>{lastMessage=message;if(notice)notice.textContent=message;notify({app:'activities',title:message});};
 const nearest=(list,r)=>list.find(x=>near(p(),x,r));
 const saveLocal=()=>write(state);
 async function refresh(force=false){online=!!game.net?.online;if(!online){serverState=null;render();return;}const version=revision;const r=await game.net.life2().catch(()=>({ok:false}));if(r.ok&&version===revision&&(force||!busy)){serverState=r.data;remote=r.data.nearbyKites||[];const c=r.data.cast;if(c){selectedBait=c.bait_id||GEAR.bait.id;cast={spotId:c.spot_id,biteAt:c.bite_at,expiresAt:c.expires_at,baitId:c.bait_id,online:true};}else cast=null;paintFishing();render();}}
 async function command(action,item,extra={}){
  if(current()){
   const accountId=game.net.economyAccountId?.();if(!accountId)return issue(tr('Đợi đăng nhập xong đã nhá.','Wait for sign-in to finish.')),null;
   if(pending?.accountId!==accountId)pending=null;
   if(pending&&(pending.body.action!==action||pending.body.item!==item))return issue(tr('Thử lại giao dịch đang chờ trước nhé.','Retry the pending transaction first.')),null;
   if(!pending){pending={accountId,body:{action,item,requestId:crypto.randomUUID(),...extra}};remember();}
   revision++;let r;try{r=await game.net.life2(pending.body,accountId);}catch{return issue(tr('Mất kết nối. Nối lại rồi thử giao dịch đang chờ.','Connection lost. Reconnect and retry the pending transaction.')),null;}if(!r.ok){if(r.status&&r.status<500){pending=null;remember();}issue(({insufficient_funds:tr('Chưa đủ tiền trong túi.','Not enough money.'),market_required:tr('Ghé chợ Tam Bạc đã nhá.','Go to Tam Bạc market first.'),riverbank_required:tr('Ra đúng bờ kè mới câu được.','Go to the riverbank to fish.'),gear_required:tr('Thiếu đồ rồi, ghé chợ nhé.','You need gear from the market.'),daily_cap:tr('Hôm nay bán vừa đủ rồi, để mai tiếp.','You have reached today’s fish sales limit.'),position_unavailable:tr('Đợi nhân vật đứng yên trên bờ một lát.','Wait on the bank for your position to sync.')})[r.error]||tr(`Chưa xong: ${r.error}`,`Could not complete: ${r.error}`));return null;}
   pending=null;remember();
   await refresh(true);if(action==='stamp'||action==='reel')document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:item}}));if(action==='stamp')game.resident?.signal('life:checkin');if(action==='reel'&&r.data?.caught)game.resident?.signal('life:activity');return r.data;
  }
  const today=vnDay();if(state.daily.day!==today)state.daily={day:today,earned:0};
  let out={action,item};
  if(action==='buy'){
   if(!nearest([MARKET],60)){issue(tr('Ghé chợ Tam Bạc để mua đồ nhá.','Go to Tam Bạc Market to buy gear.'));return null;}
   const offer=item===GEAR.rod.id?GEAR.rod:BAITS.find(k=>k.id===item)||GEAR.kites.find(k=>k.id===item);
   if(!offer||state.coins<offer.price)return issue(tr('Chưa đủ tiền trong túi.','Not enough money.')),null;
   if(!BAITS.some(k=>k.id===item)&&count(item))return issue(tr('Có món này rồi.','You already own this.')),null;
   state.coins-=offer.price;state.items[item]=(state.items[item]||0)+(BAITS.some(k=>k.id===item)?5:1);
  }else if(action==='cast'){
   if(!nearest(FISHING_SPOTS,22)||!count(GEAR.rod.id)||!count(extra.baitId||GEAR.bait.id))return issue(tr('Mua cần với mồi ở chợ đã nhá.','Buy a rod and bait at the market first.')),null;
   const baitId=extra.baitId||GEAR.bait.id,biteAt=Date.now()+3000+Math.floor(Math.random()*3000);state.items[baitId]--;out={...out,baitId,biteAt:new Date(biteAt).toISOString(),expiresAt:new Date(biteAt+2800).toISOString()};
  }else if(action==='reel'){
   if(!cast||cast.online)return null;const caught=cast&&Date.now()>=Date.parse(cast.biteAt)&&Date.now()<=Date.parse(cast.expiresAt);
   state.cast=null;state.fishingRounds=(state.fishingRounds||0)+1;out={...out,caught,reason:Date.now()<Date.parse(cast.biteAt)?'early':'late'};if(caught){const pool=fishingPool(cast.spotId,cast.baitId);const fish=pool[Math.floor(Math.random()*pool.length)];state.items[fish.id]=(state.items[fish.id]||0)+1;out.fishId=fish.id;}
  }else if(action==='sell'){
   const fish=FISH.find(f=>f.id===item);if(!fish||!count(item)||!nearest([MARKET],60)||state.daily.earned+fish.price>FISH_DAILY_CAP)return issue(tr('Chưa bán được: cần tới chợ, còn cá và chưa chạm trần ngày.','Cannot sell: visit the market with fish and room under today’s limit.')),null;
   state.items[item]--;state.coins+=fish.price;state.daily.earned+=fish.price;out.earned=fish.price;
  }else if(action==='stamp'){
   const spot=CHECKINS.find(x=>x.id===item);if(!spot||!near(p(),spot,12)||spot.night&&day()>=6&&day()<18)return issue(tr('Đứng đúng chỗ và đúng giờ đã nhá.','Stand at the right spot at the right time.')),null;
   if(!state.stamps.includes(item))state.stamps.push(item);
  }else if(action==='kite')return out;
  saveLocal();render();if(action==='stamp'||action==='reel')document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:item}}));if(action==='stamp')game.resident?.signal('life:checkin');if(action==='reel'&&out.caught)game.resident?.signal('life:activity');return out;
 }
 const fishGroup=new THREE.Group(),kiteGroup=new THREE.Group();fishGroup.name='life2_fishing';kiteGroup.name='life2_kites';game.scene.add(fishGroup,kiteGroup);
 // Small ambient company uses the same humanoid rig as the local crowd; poses are authored here.
 const company=[
  {site:FISHING_SPOTS[0],dx:4,dz:0,shirt:0x476a7a,kind:'fish'},
  {site:FISHING_SPOTS[3],dx:5,dz:2,shirt:0x8c695a,kind:'fish'},
  {site:KITE_FIELDS[0],dx:7,dz:1,shirt:0xd1684a,kind:'kite'},
 ].map(spec=>{const rig=makeHumanoid({shirt:spec.shirt,shorts:0x343d4d,hat:'cap'});const x=spec.site.x+spec.dx,z=spec.site.z+spec.dz;rig.group.position.set(x,game.surfaceY(x,z),z);rig.group.rotation.y=spec.kind==='fish'?.2:1.1;rig.armL.rotation.x=-.65;rig.armR.rotation.x=-.9;rig.foreL.rotation.x=-.4;rig.foreR.rotation.x=-.25;rig.group.visible=false;game.scene.add(rig.group);return {...spec,rig,x,z};});
 function line(group,a,b,color){const geo=new THREE.BufferGeometry().setFromPoints([a,b]),mat=new THREE.LineBasicMaterial({color});const obj=new THREE.Line(geo,mat);group.add(obj);return obj;}
 function clearGroup(group){for(const child of [...group.children]){child.geometry?.dispose();child.material?.dispose?.();group.remove(child);}}
 function paintFishing(){clearGroup(fishGroup);if(!cast)return;const spot=FISHING_SPOTS.find(s=>s.id===cast.spotId);if(!spot)return;const pos=p(),y=pos.y||game.surfaceY(pos.x,pos.z);
  const dz=spot.waterDz,tipZ=spot.z+dz*2,bobZ=spot.z+dz*18,bobY=waterLevelAt(spot.x,bobZ)+.15;
  const grip=new THREE.Vector3(pos.x,y+1,pos.z),tip=new THREE.Vector3(spot.x,y+2.1,tipZ),rodVec=tip.clone().sub(grip);
  const rod=new THREE.Mesh(new THREE.CylinderGeometry(.025,.05,rodVec.length(),6),new THREE.MeshLambertMaterial({color:0x785638}));
  rod.position.copy(grip).add(tip).multiplyScalar(.5);rod.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),rodVec.normalize());fishGroup.add(rod);
  line(fishGroup,new THREE.Vector3(spot.x,y+2.1,tipZ),new THREE.Vector3(spot.x,bobY,bobZ),0xdad2aa);
  const bob=new THREE.Mesh(new THREE.SphereGeometry(.15,8,6),new THREE.MeshBasicMaterial({color:castPhase(cast,now())==='bite'?0xff7744:0xffffff}));bob.position.set(spot.x,bobY,bobZ);fishGroup.add(bob);
 }
 function paintKites(){clearGroup(kiteGroup);const list=[];
  if(kiteId)list.push({kite_id:kiteId,x:p().x,z:p().z,line:flyingLine,own:true});for(const r of remote)if(Math.hypot(r.x-p().x,r.z-p().z)<220)list.push(r);
  for(const k of list){const item=GEAR.kites.find(i=>i.id===k.kite_id);if(!item)continue;const breeze=Math.max(.05,wind()),y=game.surfaceY(k.x,k.z)+1.7,h=k.line*(.35+.45*breeze),wx=breeze*k.line*.32+Math.sin(performance.now()*.002+k.x)*.5;
   const shape=new THREE.Shape();
   if(item.id==='life2_kite_sao'){for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.38:.95,x=Math.cos(a)*r,v=Math.sin(a)*r;if(i)shape.lineTo(x,v);else shape.moveTo(x,v);}shape.closePath();}
   else if(item.id==='life2_kite_song'){shape.moveTo(0,.95);shape.quadraticCurveTo(-.9,.7,-.6,.15);shape.quadraticCurveTo(-.45,-.2,0,-.35);shape.quadraticCurveTo(.45,-.2,.6,.15);shape.quadraticCurveTo(.9,.7,0,.95);}
   else {shape.moveTo(0,.8);shape.lineTo(-1.15,.2);shape.lineTo(-.6,-.15);shape.lineTo(0,-.35);shape.lineTo(.6,-.15);shape.lineTo(1.15,.2);shape.closePath();}
   const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color:item.color,side:THREE.DoubleSide}));mesh.position.set(k.x+wx,y+h,k.z+2);kiteGroup.add(mesh);
   line(kiteGroup,new THREE.Vector3(k.x,y,k.z),new THREE.Vector3(mesh.position.x,mesh.position.y,mesh.position.z),0xece1bd);
  }
 }
 async function startCast(spot){
  if(cast||busy)return;busy=true;result=null;lastMessage='';render();
  try{const r=await command('cast',spot.id,{baitId:selectedBait});if(!r)return;
   cast={spotId:spot.id,biteAt:r.biteAt,expiresAt:r.expiresAt,baitId:r.baitId,online:current()};if(!current()){state.cast=cast;saveLocal();}active='fish';lastCue='';paintFishing();
  }finally{busy=false;render();}
 }
 async function reel(){
  if(!cast||busy)return;
  if(cast.online&&!current())return issue(tr('Mất kết nối: nối lại để thu cần, đừng thả thêm mồi.','Disconnected: reconnect to retrieve your cast.'));
  const old=cast;busy=true;render();
  try{const r=await command('reel',old.spotId);if(!r)return;finishReel(r);
  }finally{busy=false;render();}
 }
 function finishReel(r){
   cast=null;clearGroup(fishGroup);result=r;
   issue(r.caught?tr(`Dính ${FISH.find(f=>f.id===r.fishId)?.vi||'cá'} rồi! Cất vào túi nhé.`,`Caught ${name(FISH.find(f=>f.id===r.fishId)||{vi:'fish',en:'fish'})}! Added to your bag.`):r.reason==='early'?tr('Giật sớm: phao mới nhấp nhẹ. Đợi phao chìm rồi thử lại.','Too early: only a nibble. Wait for the float to sink next time.'):tr('Giật muộn: cá đã rời mồi. Giật ngay khi phao chìm ở lượt tới.','Too late: the fish left. Hook as soon as the float sinks next time.'));
 }
 async function retryPending(){
  if(busy||!pending)return;
  const body=pending.body;busy=true;render();
  try{const r=await command(body.action,body.item);if(!r)return;
   if(body.action==='reel')finishReel(r);
   if(body.action==='cast'){cast={spotId:body.item,biteAt:r.biteAt,expiresAt:r.expiresAt,baitId:r.baitId,online:true};paintFishing();}
  }finally{busy=false;render();}
 }
 function hook(){if(!cast||busy)return;if(castPhase(cast,now())==='unsynced')return issue(tr('Đợi đồng bộ giờ máy chủ một lát.','Waiting for the server clock to sync.'));return reel();}
 function updateCue(){
  if(!cast)return;
  const phase=fishingCue(cast,now());
  const text=({unsynced:tr('Đang đồng bộ giờ máy chủ…','Syncing server clock…'),waiting:tr('○ Phao yên — đợi cá.','○ Still float — wait.'),nibble:tr('≈ Nhấp nhẹ — chưa giật!','≈ A nibble — keep waiting!'),bite:tr('▼ Phao chìm — GIẬT NGAY!','▼ Float under — HOOK NOW!'),expired:tr('× Cá rời mồi — thu cần, thử lại.','× Fish left — retrieve and retry.')})[phase];
  const cue=root?.querySelector('.life2-bob');if(cue&&cue.dataset.phase!==phase){cue.textContent=text;cue.dataset.phase=phase;}
  const action=root?.querySelector('[data-coach="life.fish.cast"]');if(action&&action.dataset.phase!==phase){action.dataset.phase=phase;action.textContent=busy?tr('Đang chờ kết quả…','Waiting for result…'):phase==='expired'?tr('Thu cần','Retrieve'):tr('Giật cần','Hook');action.disabled=busy;}
  if(lastCue!==phase){lastCue=phase;if(phase==='bite'&&haptics&&document.visibilityState==='visible')navigator.vibrate?.([80,60,80]);}
 }
 async function startKite(field,id){if(!canFly())return issue(tr('Chờ chiều có gió, trời ráo hãy thả diều nhá.','Wait for a dry, breezy afternoon to fly a kite.'));if(!count(id))return issue(tr('Ghé chợ mua diều trước nhé.','Buy a kite at the market first.'));if(current()){const r=await game.net.life2({action:'kite',item:field.id,kiteId:id,line:5,requestId:crypto.randomUUID()});if(!r.ok)return issue(tr('Chưa thả được diều.','Could not fly the kite.'));}kiteId=id;kiteField=field.id;flyingLine=5;active='kite';render();paintKites();document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:field.id}}));}
 function stopKite(){kiteId=null;kiteField=null;if(current())game.net.life2({action:'kite_stop',item:'',requestId:crypto.randomUUID()}).catch(()=>{});paintKites();render();}
 function nav(label,target){button(root,label,()=>{setDestination({...target,label:name(target)});openPhone('maps');});}
 function section(title){root.append(box('h3',title));}
 function render(){if(!root?.isConnected)return;root.replaceChildren();notice=box('p',lastMessage,'life2-notice');notice.setAttribute('role','status');root.append(box('h2',tr('Thú vui phố Cảng','Harbour City Leisure')),notice);
  if(current()&&pending?.accountId===game.net.economyAccountId?.())button(root,tr('Thử lại giao dịch đang chờ','Retry pending transaction'),retryPending).disabled=busy;
  const tabs=box('nav',null,'life2-tabs');root.append(tabs);for(const [id,label] of [['fish',tr('Câu cá','Fishing')],['kite',tr('Thả diều','Kites')],['photo','Check-in']])button(tabs,label,()=>{if(id!=='kite'&&kiteId)stopKite();active=id;render();}).dataset.coach=id==='photo'?'life.checkin.tab':'life.tab.'+id;
  root.append(box('p',current()?tr('Đồ và dấu được giữ trên máy chủ.','Gear and stamps are saved on the server.'):tr(`Túi solo · ${money(state.coins)}`,`Solo bag · ${money(state.coins)}`),'phoneMuted'));
  if(active==='fish'){
   section(tr('Câu ở bờ kè, bến sông','Fish at riverbanks and landings'));root.append(box('p',tr('Chỉ câu trên sông Cấm, Lạch Tray, Tam Bạc. Hồ cảnh quan trong phố để ngắm thôi nhé. Ngồi gần nhau thì có thể trò chuyện.','Fish only on the Cấm, Lạch Tray and Tam Bạc rivers. City ponds are for viewing. Chat nearby while fishing together.')));
   root.append(box('p',tr(`Cần ${count(GEAR.rod.id)} · Mồi ${count(selectedBait)} · Trần bán ${money(FISH_DAILY_CAP)}/ngày`,`Rods ${count(GEAR.rod.id)} · Bait ${count(selectedBait)} · Sales limit ${money(FISH_DAILY_CAP)}/day`)));
   const rounds=current()?(serverState?.fishingRounds||0):(state.fishingRounds||0);
   root.append(box('p',rounds<1?tr('Bậc 1 · Đọc phao: hoàn một lượt, thắng hay hụt đều được.','Stage 1 · Read the float: finish a round, catch or miss.'):rounds<3?tr('Bậc 2 · Đổi mồi hoặc bờ để tìm loài khác.','Stage 2 · Change bait or banks to find another species.'):tr('Bậc 3 · Canh phao chìm; rủ bạn ngồi câu và so loài cá. Thiên phú Sông nước giữ tiến bộ online.','Stage 3 · Time the sinking float; fish with a friend and compare species. River talents keep online progression.')));
   if(nearest([MARKET],60)){if(!count(GEAR.rod.id))button(root,tr('Mua cần · 12.000 đ',`Buy rod · ${money(GEAR.rod.price)}`),()=>command('buy',GEAR.rod.id));for(const bait of BAITS)button(root,tr(`Mua 5 ${name(bait).toLowerCase()} · 500 đ`,`Buy 5 ${name(bait)} · ${money(bait.price)}`),()=>command('buy',bait.id));}
   const s=nearest(FISHING_SPOTS,22);
   const baitLabel=box('label',tr('Chọn mồi · ','Choose bait · '));const select=box('select');select.className='pc-input';select.disabled=!!cast||busy;
   for(const bait of BAITS){const opt=box('option',`${name(bait)} · ${count(bait.id)}`);opt.value=bait.id;opt.selected=selectedBait===bait.id;select.append(opt);}select.onchange=()=>{selectedBait=select.value;render();};baitLabel.append(select);root.append(baitLabel);
   const vibration=box('label',null,'life2-vibration'),toggle=box('input');toggle.type='checkbox';toggle.checked=haptics;toggle.onchange=()=>{haptics=toggle.checked;};vibration.append(toggle,document.createTextNode(tr('Rung khi cá cắn (tùy chọn)','Vibrate on bite (optional)')));root.append(vibration);
   if(s){const pool=fishingPool(s.id,selectedBait);root.append(box('p',tr(`Đang ở ${name(s)}. Trong trò chơi, ${name(BAITS.find(b=>b.id===selectedBait))} ở đây gặp: ${pool.map(name).join(', ')}. Thử đổi bờ hoặc mồi để tìm loài khác.`,`At ${name(s)}. In this game, this bait attracts: ${pool.map(name).join(', ')}. Change banks or bait to find other species.`)));}
   root.append(box('p',tr('Thả → đợi. Nhấp nhẹ chưa phải cắn; phao chìm mới giật một lần. Kết quả hiện sau xác nhận.','Cast → wait. A nibble is not a bite; hook once when the float sinks. The result follows confirmation.')));
   if(s||cast){const action=button(root,cast?tr('Giật cần','Hook'):tr('Thả mồi','Cast'),()=>cast?hook():startCast(s));action.dataset.coach='life.fish.cast';action.disabled=busy;}
   if(cast){const cue=box('p','','life2-bob');cue.setAttribute('role','status');root.append(cue);updateCue();}
   if(result){const summary=box('p',lastMessage,'life2-result');summary.dataset.caught=String(result.caught);root.append(summary);}
   if(!s)nav(tr('Chỉ đường tới bờ kè gần nhất','Directions to nearest riverbank'),FISHING_SPOTS.reduce((a,b)=>near(p(),a,Math.hypot(p().x-b.x,p().z-b.z))?a:b));
   section(tr('Cá trong túi','Fish in bag'));for(const f of FISH){const row=box('article',null,'life2-card pc-card');row.append(box('strong',`${name(f)} · ${count(f.id)}`),box('small',lang==='en'?f.descriptionEn:f.description));if(count(f.id)&&nearest([MARKET],60))button(row,tr(`Bán ${money(f.price)}`,`Sell ${money(f.price)}`),()=>command('sell',f.id));root.append(row);}
   if(!nearest([MARKET],60))nav(tr('Chỉ đường tới chợ Tam Bạc','Directions to Tam Bạc Market'),MARKET);
  }else if(active==='kite'){
   section(tr('Chiều có gió','Breezy afternoon'));root.append(box('p',tr(`Giờ ${game.dayNight?.clockString||''} · Gió ${Math.round(wind()*100)}% · Giữ dây để diều lên cao.`,`Time ${game.dayNight?.clockString||''} · Wind ${Math.round(wind()*100)}% · Hold the line to lift the kite.`)));
   for(const k of GEAR.kites){const row=box('article',null,'life2-card pc-card');row.append(box('strong',name(k)),box('span',` · ${count(k.id)?tr('Đã có','Owned'):money(k.price)}`));if(!count(k.id)&&nearest([MARKET],60))button(row,tr('Mua ở chợ','Buy at market'),()=>command('buy',k.id));const field=nearest(KITE_FIELDS,85);if(count(k.id)&&field)button(row,tr('Thả diều','Fly kite'),()=>startKite(field,k.id)).dataset.coach='life.kite.fly';root.append(row);}
   if(kiteId){const slider=box('input');slider.type='range';slider.min='5';slider.max='45';slider.value=String(windLine);slider.setAttribute('aria-label',tr('Độ dài dây diều','Kite line length'));slider.oninput=()=>{windLine=Number(slider.value);paintKites();};root.append(slider);button(root,tr('Thu diều','Reel in kite'),stopKite);}
   if(!nearest(KITE_FIELDS,85))nav(tr('Chỉ đường tới bãi thả','Directions to kite field'),KITE_FIELDS[0]);
  }else{
   section(tr(`Dấu check-in · ${stamps().length}/${CHECKINS.length}`,`Check-in stamps · ${stamps().length}/${CHECKINS.length}`));root.append(box('p',tr('Đứng đúng chỗ sẽ hiện gợi ý khung hình. Ảnh lưu trên máy của bạn, không tải lên đâu.','Stand at the spot for a framing tip. Photos stay on your device and are never uploaded.')));
   for(const spot of CHECKINS){const row=box('article',null,'life2-card pc-card'),here=near(p(),spot,12);row.append(box('strong',`${stamps().includes(spot.id)?'✓ ':'◇ '}${name(spot)}`));if(here){row.append(box('small',lang==='en'?spot.frameEn:spot.frame));if(spot.night&&day()>=6&&day()<18)row.append(box('small',tr('Ghé lại khi lên đèn nhé.','Come back after the lights turn on.')));else button(row,tr('Lấy dấu','Collect stamp'),async()=>{if(await command('stamp',spot.id))issue(tr('Đã có dấu check-in rồi!','Check-in stamp collected!'));}).dataset.coach='life.checkin';button(row,tr('Mở chế độ ảnh','Open photo mode'),()=>{closePhone();game.openPhoto?.();});}else button(row,tr('Chỉ đường','Directions'),()=>{setDestination({...spot,label:name(spot)});openPhone('maps');}).dataset.coach='life.checkin.route';root.append(row);}
  }
 }
 const app={id:'thu-vui',title:{vi:'Thú vui',en:'Leisure'},icon:'assets/uikit/icons/quest.svg',order:9,solo:true,mount(host){root=host;active||='fish';render();refresh();},unmount(){root=null;notice=null;}};
 registerPhoneApp(app);
 const offInteract=addInteraction(pos=>{const hits=[];for(const [list,kind,r] of [[FISHING_SPOTS,'fish',22],[KITE_FIELDS,'kite',85],[CHECKINS,'photo',12]])for(const spot of list){const d=Math.hypot(pos.x-spot.x,pos.z-spot.z);if(d<r)hits.push({kind:'life2',label:`<b>E</b> — ${tr('Thử việc này','Try this')}: ${name(spot)}`,d,run(){active=kind;document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:spot.id}}));openPhone('activities',{activity:'thu-vui'});}});}return hits;});
 const offPose=addPose(()=>{const spot=cast&&castPhase(cast,now())!=='expired'&&FISHING_SPOTS.find(s=>s.id===cast.spotId);return spot&&near(p(),spot,8)?{x:p().x,z:p().z,yaw:spot.waterDz<0?0:Math.PI,sit:true}:null;});
 const offFrame=on('frame',(dt)=>{if(cast){updateCue();const bob=fishGroup.children.at(-1);if(bob?.isMesh){const phase=fishingCue(cast,now());const spot=FISHING_SPOTS.find(s=>s.id===cast.spotId);bob.position.y=waterLevelAt(spot.x,spot.z+spot.waterDz*18)+.15+(phase==='bite'?-.35:phase==='nibble'?Math.sin(performance.now()*.015)*.08:0);bob.material.color.set(phase==='bite'?0xff7744:0xffffff);}}if(kiteId){const field=KITE_FIELDS.find(s=>s.id===kiteField);if(!field||!near(p(),field,85)||!canFly()){stopKite();if(field&&near(p(),field,85))issue(tr('Gió hoặc thời tiết đã đổi, thu diều nhé.','The wind or weather changed; kite reeled in.'));}else{flyingLine+=(windLine-flyingLine)*Math.min(1,dt*.8)*Math.max(.2,wind());if(Math.random()<.02)paintKites();}}for(const actor of company){actor.rig.group.visible=Math.hypot(p().x-actor.x,actor.z-p().z)<110;if(actor.rig.group.visible)actor.rig.head.rotation.y=Math.sin(performance.now()*.0007+actor.x)*.12;}
  if(root?.isConnected){const key=[nearest([MARKET],60)?.id,nearest(FISHING_SPOTS,22)?.id,nearest(KITE_FIELDS,85)?.id,nearest(CHECKINS,12)?.id].join('|');if(key!==lastLocationKey){lastLocationKey=key;render();}}
 });
 const poll=setInterval(async()=>{if(game.net?.online){online=true;const version=revision;const r=await game.net.life2().catch(()=>({ok:false}));if(r.ok&&version===revision&&!busy){serverState=r.data;remote=r.data.nearbyKites||[];const c=r.data.cast;if(c){selectedBait=c.bait_id||GEAR.bait.id;cast={spotId:c.spot_id,biteAt:c.bite_at,expiresAt:c.expires_at,baitId:c.bait_id,online:true};}else cast=null;paintFishing();if(kiteId&&kiteField){const flown=await game.net.life2({action:'kite',item:kiteField,kiteId,line:windLine,requestId:crypto.randomUUID()});if(!flown.ok){stopKite();issue(tr('Không giữ được diều trên trời.','Could not keep the kite flying.'));}}paintKites();if(root?.isConnected)render();}}else if(online){online=false;remote=[];paintKites();render();}},3500);
 return {destroy(){languageObserver.disconnect();clearInterval(poll);offInteract();offPose();offFrame();game.scene.remove(fishGroup,kiteGroup);for(const actor of company){game.scene.remove(actor.rig.group);actor.rig.mesh.geometry.dispose();}style.remove();}};
}
