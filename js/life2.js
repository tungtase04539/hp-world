import * as THREE from 'three';
import {on,addInteraction,addPose} from './gamehooks.js';
import {registerPhoneApp,openPhone,closePhone,notify} from './phone/registry.js';
import {addPoint,setDestination} from './map2/index.js';
import {FISH,GEAR,FISH_DAILY_CAP,FISHING_SPOTS,KITE_FIELDS,CHECKINS,MARKET,near} from './shared/life2.js';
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
 for(const p of CHECKINS)addPoint({id:'life2_'+p.id,label:'📷 '+p.vi,x:p.x,z:p.z,layer:'collectibles'});
 let state=local(),online=false,serverState=null,active=null,cast=null,pull=0,windLine=12,flyingLine=5,kiteId=null,kiteField=null,root=null,notice=null,remote=[],lastLocationKey='';
 const pendingKey='hp3d.life2.pending.v1';let pending=null;try{pending=JSON.parse(sessionStorage.getItem(pendingKey)||'null');}catch{}
 const remember=()=>{try{if(pending)sessionStorage.setItem(pendingKey,JSON.stringify(pending));else sessionStorage.removeItem(pendingKey);}catch{}};
 const p=()=>game.pState.pos,day=()=>game.dayNight?.hours??9,wind=()=>game.weather?.current?.wind??0;
 const current=()=>online&&!!game.net?.online;
 const count=id=>current()?Number(serverState?.items?.find(i=>i.item_id===id)?.quantity||0):Number(state.items[id]||0);
 const stamps=()=>current()?serverState?.stamps||[]:state.stamps;
 const issue=(message)=>{if(notice)notice.textContent=message;notify({app:'thu-vui',title:message});};
 const nearest=(list,r)=>list.find(x=>near(p(),x,r));
 const saveLocal=()=>write(state);
 async function refresh(){online=!!game.net?.online;if(!online){serverState=null;render();return;}const r=await game.net.life2();if(r.ok){serverState=r.data;remote=r.data.nearbyKites||[];const c=r.data.cast;if(c&&Date.parse(c.expires_at)>Date.now()){if(c.spot_id!==cast?.spotId)pull=0;cast={spotId:c.spot_id,biteAt:c.bite_at,expiresAt:c.expires_at};}else cast=null;render();}}
 async function command(action,item,extra={}){
  if(current()){
   const accountId=game.net.economyAccountId?.();if(!accountId)return issue('Đợi đăng nhập xong đã nhá.'),null;
   if(pending?.accountId!==accountId)pending=null;
   if(pending&&(pending.body.action!==action||pending.body.item!==item))return issue('Thử lại giao dịch đang chờ trước nhé.'),null;
   if(!pending){pending={accountId,body:{action,item,requestId:crypto.randomUUID(),...extra}};remember();}
   const r=await game.net.life2(pending.body,accountId);if(!r.ok){if(r.status&&r.status<500){pending=null;remember();}issue(({market_required:'Ghé chợ Tam Bạc đã nhá.',riverbank_required:'Ra đúng bờ kè mới câu được.',gear_required:'Thiếu đồ rồi, ghé chợ nhé.',daily_cap:'Hôm nay bán vừa đủ rồi, để mai tiếp.',position_unavailable:'Đợi nhân vật đứng yên trên bờ một lát.'})[r.error]||`Chưa xong: ${r.error}`);return null;}
   pending=null;remember();
   await refresh();return r.data;
  }
  const today=vnDay();if(state.daily.day!==today)state.daily={day:today,earned:0};
  let out={action,item};
  if(action==='buy'){
   if(!nearest([MARKET],60)){issue('Ghé chợ Tam Bạc để mua đồ nhá.');return null;}
   const offer=item===GEAR.rod.id?GEAR.rod:item===GEAR.bait.id?GEAR.bait:GEAR.kites.find(k=>k.id===item);
   if(!offer||state.coins<offer.price)return issue('Chưa đủ tiền trong túi.'),null;
   if(item!==GEAR.bait.id&&count(item))return issue('Có món này rồi.'),null;
   state.coins-=offer.price;state.items[item]=(state.items[item]||0)+(item===GEAR.bait.id?5:1);
  }else if(action==='cast'){
   if(!count(GEAR.rod.id)||!count(GEAR.bait.id))return issue('Mua cần với mồi ở chợ đã nhá.'),null;
   state.items[GEAR.bait.id]--;out={...out,biteAt:new Date(Date.now()+3200).toISOString(),expiresAt:new Date(Date.now()+6100).toISOString()};
  }else if(action==='reel'){
   const caught=cast&&Date.now()>=Date.parse(cast.biteAt)&&Date.now()<=Date.parse(cast.expiresAt);
   out={...out,caught};if(caught){const fish=FISH[Math.floor(Math.random()*FISH.length)];state.items[fish.id]=(state.items[fish.id]||0)+1;out.fishId=fish.id;}
  }else if(action==='sell'){
   const fish=FISH.find(f=>f.id===item);if(!fish||!count(item)||!nearest([MARKET],60)||state.daily.earned+fish.price>FISH_DAILY_CAP)return issue('Chưa bán được: cần tới chợ, còn cá và chưa chạm trần ngày.'),null;
   state.items[item]--;state.coins+=fish.price;state.daily.earned+=fish.price;out.earned=fish.price;
  }else if(action==='stamp'){
   const spot=CHECKINS.find(x=>x.id===item);if(!spot||!near(p(),spot,12)||spot.night&&day()>=6&&day()<18)return issue('Đứng đúng chỗ và đúng giờ đã nhá.'),null;
   if(!state.stamps.includes(item))state.stamps.push(item);
  }else if(action==='kite')return out;
  saveLocal();render();return out;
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
  const bob=new THREE.Mesh(new THREE.SphereGeometry(.15,8,6),new THREE.MeshBasicMaterial({color:Date.now()>Date.parse(cast.biteAt)?0xff7744:0xffffff}));bob.position.set(spot.x,bobY,bobZ);fishGroup.add(bob);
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
 async function startCast(spot){if(cast)return issue('Phao còn trên nước đấy.');const r=await command('cast',spot.id);if(!r)return;cast={spotId:spot.id,biteAt:r.biteAt,expiresAt:r.expiresAt};pull=0;active='fish';paintFishing();render();setTimeout(render,Math.max(0,Date.parse(r.biteAt)-Date.now()));setTimeout(render,Math.max(0,Date.parse(r.expiresAt)-Date.now()));}
 async function reel(){if(!cast)return;const old=cast;const r=await command('reel',old.spotId);cast=null;pull=0;clearGroup(fishGroup);if(r)issue(r.caught?`Dính ${FISH.find(f=>f.id===r.fishId)?.vi||'cá'} rồi! Cất vào túi nhé.`:'Trượt rồi, thả mồi lại nhé.');render();}
 function hook(){if(!cast)return;const now=Date.now();if(now<Date.parse(cast.biteAt))return issue('Phao còn yên, đợi chút nhá.');if(now>Date.parse(cast.expiresAt))return reel();if(!pull){pull=1;issue('Giật trúng rồi! Kéo dây vào nhé.');render();return;}reel();}
 async function startKite(field,id){if(day()<14||day()>18||wind()<.25||game.weather?.current?.precipitation>.15)return issue('Chờ chiều có gió, trời ráo hãy thả diều nhá.');if(!count(id))return issue('Ghé chợ mua diều trước nhé.');kiteId=id;kiteField=field.id;flyingLine=5;active='kite';render();paintKites();}
 function stopKite(){kiteId=null;kiteField=null;if(current())game.net.life2({action:'kite_stop',item:'',requestId:crypto.randomUUID()}).catch(()=>{});paintKites();render();}
 function nav(label,target){button(root,label,()=>{setDestination({...target,label:target.vi});openPhone('maps');});}
 function section(title){root.append(box('h3',title));}
 function render(){if(!root?.isConnected)return;root.replaceChildren();notice=box('p','','life2-notice');notice.setAttribute('role','status');root.append(box('h2','Thú vui phố Cảng'),notice);
  if(current()&&pending?.accountId===game.net.economyAccountId?.())button(root,'Thử lại giao dịch đang chờ',()=>command(pending.body.action,pending.body.item));
  const tabs=box('nav',null,'life2-tabs');root.append(tabs);for(const [id,label] of [['fish','Câu cá'],['kite','Thả diều'],['photo','Check-in']])button(tabs,label,()=>{if(id!=='kite'&&kiteId)stopKite();active=id;render();});
  root.append(box('p',current()?'Đồ và dấu được giữ trên máy chủ.':`Túi solo · ${state.coins.toLocaleString('vi-VN')} đ`,'phoneMuted'));
  if(active==='fish'){
   section('Câu ở bờ kè, bến sông');root.append(box('p','Chỉ câu trên sông Cấm, Lạch Tray, Tam Bạc. Hồ cảnh quan trong phố để ngắm thôi nhé. Ngồi cạnh nhau thì cứ trò chuyện gần.'));
   root.append(box('p',`Cần ${count(GEAR.rod.id)} · Mồi ${count(GEAR.bait.id)} · Trần bán ${FISH_DAILY_CAP.toLocaleString('vi-VN')} đ/ngày`));
   if(nearest([MARKET],60)){if(!count(GEAR.rod.id))button(root,'Mua cần · 12.000 đ',()=>command('buy',GEAR.rod.id));button(root,'Mua 5 mồi · 500 đ',()=>command('buy',GEAR.bait.id));}
   const s=nearest(FISHING_SPOTS,22);if(s){root.append(box('p',`Đang ở ${s.vi}.`));button(root,cast?(pull?'Kéo dây':'Canh giật'):'Thả mồi',()=>cast?hook():startCast(s));}
   if(cast){const t=Date.now();root.append(box('p',t<Date.parse(cast.biteAt)?'Phao yên... đợi chút.':t<=Date.parse(cast.expiresAt)?'Phao nhấp nháy! Giật ngay!':'Cá đi rồi, thu cần thôi.','life2-bob'));}
   if(!s)nav('Chỉ đường tới bờ kè gần nhất',FISHING_SPOTS.reduce((a,b)=>near(p(),a,Math.hypot(p().x-b.x,p().z-b.z))?a:b));
   section('Cá trong túi');for(const f of FISH){const row=box('article',null,'life2-card pc-card');row.append(box('strong',`${f.vi} · ${count(f.id)}`),box('small',f.description));if(count(f.id)&&nearest([MARKET],60))button(row,`Bán ${f.price.toLocaleString('vi-VN')} đ`,()=>command('sell',f.id));root.append(row);}
   if(!nearest([MARKET],60))nav('Chỉ đường tới chợ Tam Bạc',MARKET);
  }else if(active==='kite'){
   section('Chiều có gió');root.append(box('p',`Giờ ${game.dayNight?.clockString||''} · Gió ${Math.round(wind()*100)}% · Giữ dây để diều lên cao.`));
   for(const k of GEAR.kites){const row=box('article',null,'life2-card pc-card');row.append(box('strong',k.vi),box('span',` · ${count(k.id)?'Đã có':k.price.toLocaleString('vi-VN')+' đ'}`));if(!count(k.id)&&nearest([MARKET],60))button(row,'Mua ở chợ',()=>command('buy',k.id));const field=nearest(KITE_FIELDS,85);if(count(k.id)&&field)button(row,'Thả diều',()=>startKite(field,k.id));root.append(row);}
   if(kiteId){const slider=box('input');slider.type='range';slider.min='5';slider.max='45';slider.value=String(windLine);slider.oninput=()=>{windLine=Number(slider.value);paintKites();};root.append(slider);button(root,'Thu diều',stopKite);}
   if(!nearest(KITE_FIELDS,85))nav('Chỉ đường tới bãi thả',KITE_FIELDS[0]);
  }else{
   section(`Dấu check-in · ${stamps().length}/${CHECKINS.length}`);root.append(box('p','Đứng đúng chỗ sẽ hiện gợi ý khung hình. Ảnh lưu trên máy của bạn, không tải lên đâu.'));
   for(const spot of CHECKINS){const row=box('article',null,'life2-card pc-card'),here=near(p(),spot,12);row.append(box('strong',`${stamps().includes(spot.id)?'✓ ':'◇ '}${spot.vi}`));if(here){row.append(box('small',spot.frame));if(spot.night&&day()>=6&&day()<18)row.append(box('small','Ghé lại khi lên đèn nhé.'));else button(row,'Lấy dấu',async()=>{if(await command('stamp',spot.id))issue('Đã có dấu check-in rồi!');});button(row,'Mở chế độ ảnh',()=>{closePhone();game.openPhoto?.();});}else button(row,'Chỉ đường',()=>{setDestination({...spot,label:spot.vi});openPhone('maps');});root.append(row);}
  }
 }
 const app={id:'thu-vui',title:{vi:'Thú vui',en:'Leisure'},icon:'assets/uikit/icons/quest.svg',order:9,solo:true,mount(host){root=host;active||='fish';render();refresh();},unmount(){root=null;notice=null;}};
 registerPhoneApp(app);
 const offInteract=addInteraction(pos=>{const hits=[];for(const [list,kind,r] of [[FISHING_SPOTS,'Câu cá',22],[KITE_FIELDS,'Thả diều',85],[CHECKINS,'Check-in',12]])for(const spot of list){const d=Math.hypot(pos.x-spot.x,pos.z-spot.z);if(d<r)hits.push({kind:'life2',label:`${kind} · ${spot.vi}`,d,run(){active=kind==='Câu cá'?'fish':kind==='Thả diều'?'kite':'photo';openPhone('thu-vui');}});}return hits;});
 const offPose=addPose(()=>{const spot=cast&&Date.now()<Date.parse(cast.expiresAt)&&FISHING_SPOTS.find(s=>s.id===cast.spotId);return spot&&near(p(),spot,8)?{x:p().x,z:p().z,yaw:spot.waterDz<0?0:Math.PI,sit:true}:null;});
 const offFrame=on('frame',(dt)=>{if(cast){if(Date.now()>Date.parse(cast.expiresAt)+8000){cast=null;clearGroup(fishGroup);}else if(Math.random()<.02)paintFishing();}if(kiteId){const field=KITE_FIELDS.find(s=>s.id===kiteField);if(!field||!near(p(),field,85))stopKite();else{flyingLine+=(windLine-flyingLine)*Math.min(1,dt*.8)*Math.max(.2,wind());if(Math.random()<.02)paintKites();}}for(const actor of company){actor.rig.group.visible=Math.hypot(p().x-actor.x,actor.z-p().z)<110;if(actor.rig.group.visible)actor.rig.head.rotation.y=Math.sin(performance.now()*.0007+actor.x)*.12;}
  if(root?.isConnected){const key=[nearest([MARKET],60)?.id,nearest(FISHING_SPOTS,22)?.id,nearest(KITE_FIELDS,85)?.id,nearest(CHECKINS,12)?.id].join('|');if(key!==lastLocationKey){lastLocationKey=key;render();}}
 });
 const poll=setInterval(async()=>{if(game.net?.online){online=true;const r=await game.net.life2();if(r.ok){serverState=r.data;remote=r.data.nearbyKites||[];const c=r.data.cast;if(c&&Date.parse(c.expires_at)>Date.now()){if(c.spot_id!==cast?.spotId)pull=0;cast={spotId:c.spot_id,biteAt:c.bite_at,expiresAt:c.expires_at};}else cast=null;if(kiteId&&kiteField)await game.net.life2({action:'kite',item:kiteField,kiteId,line:windLine,requestId:crypto.randomUUID()});paintKites();if(root?.isConnected)render();}}else if(online){online=false;remote=[];paintKites();render();}},3500);
 return {destroy(){clearInterval(poll);offInteract();offPose();offFrame();game.scene.remove(fishGroup,kiteGroup);for(const actor of company){game.scene.remove(actor.rig.group);actor.rig.mesh.geometry.dispose();}style.remove();}};
}
