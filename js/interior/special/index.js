// G23: opt-in controller. Importing this module has no side effects; all scene,
// layout, table and phone imports happen only after an enabled user action.
import {specialPlaces,specialPlaceById,showStateAt,DEFAULT_EVENT_SEED} from './places.js';
import {addInteraction} from '../../gamehooks.js';
import {isV2Enabled} from '../../v2/registry.js';
import {gameTime,gameHourFloat,GAME_DAY_S} from '../../shared/v2/clock.js';
import {zoneEventsForDay} from '../../shared/v2/events.js';
import {recoverFaces} from '../../shared/font_guard.js';

const distance=(a,b)=>a&&b&&[a.x,a.z,b.x,b.z].every(Number.isFinite)?Math.hypot(a.x-b.x,a.z-b.z):Infinity;
const emptyShow=()=>({state:'idle',eventId:null,startHour:null,endHour:null});
const showNames=['idle','preshow','show','interval'];
const copyLots=input=>{
  if(!input||typeof input!=='object'||Array.isArray(input))throw TypeError('invalid_lot_states');
  const entries=input instanceof Map?[...input]:Object.entries(input);
  return new Map(entries.map(([key,value])=>{
    if(value==null)return [key,null];
    if(typeof key!=='string'||typeof value!=='object'||!['me','other',null].includes(value.holder??null))throw TypeError('invalid_lot_state');
    return [key,Object.freeze({...value,holder:value.holder??null,open:value.open===true,tempClosed:value.tempClosed===true})];
  }));
};

export function installSpecialPlaces(game,{enabled,lotStates={},openPhone,eventsTable,eventSeed,now=Date.now,shopsTable,npcFill=true,seating=true,materialPort}={}){
  if(!(enabled??isV2Enabled({search:globalThis.location?.search??''})))return null;
  if(!game?.interior?.transition||!game.interior.adopt||typeof now!=='function'||typeof npcFill!=='boolean'||typeof seating!=='boolean')throw TypeError('invalid_special_host');
  if(materialPort!=null&&(materialPort.version!==1||typeof materialPort.bind!=='function'||typeof materialPort.then==='function'))throw TypeError('invalid_special_material_port');
  const places=specialPlaces(),seed=eventSeed??DEFAULT_EVENT_SEED,doc=globalThis.document,win=globalThis.window;
  const tr=(vi,en)=>doc?.documentElement?.lang==='en'?en:vi;
  const label=(vi,en)=>`<b>E</b> — ${tr(vi,en)}`;
  let lots=copyLots(lotStates),layout,lotMap,marketModule,theatreModule,loadedShops=shopsTable;
  let eventTable=eventsTable,eventsPromise=null,resourcesPromise=null,epoch=0,dead=false,busy=false,changing=false,leaving=null;
  let place=null,cell=null,view=null,panel=null,actionHost=null,cellTitle=null,schedulePanel=null;
  let player=null,occupied=new Set(),keys=new Set(),show=emptyShow(),override=null,showTimer=null,lastFrame=null,actionSignature='';
  const listeners=[],panelListeners=[];
  const time=()=>{const n=now();if(!Number.isFinite(n)||n<0||!Number.isSafeInteger(Math.floor(n)))throw TypeError('invalid_special_clock');return Math.floor(n);};
  const listen=(target,name,fn,options,scope=listeners)=>{target?.addEventListener?.(name,fn,options);scope.push(()=>target?.removeEventListener?.(name,fn,options));};
  const toast=(vi,en)=>game.ui?.toast?.(tr(vi,en));
  const node=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const button=(parent,text,fn)=>{const b=node('button',text,'pc-btn');b.type='button';listen(b,'click',()=>Promise.resolve().then(fn).catch(()=>toast('Chưa thực hiện được.','The action is unavailable.')),false,panelListeners);parent.append(b);return b;};
  const offPanel=()=>{for(const off of panelListeners.splice(0))off();panel?.remove();panel=actionHost=cellTitle=schedulePanel=null;actionSignature='';};
  function sceneLots(){return new Map(layout.stallSlots().map(s=>[s.slotId,lots.get(s.slotId)??lots.get(lotMap.bySlot.get(s.slotId))??null]).filter(([,value])=>value));}
  function lotFor(slot){const lotId=lotMap.bySlot.get(slot.slotId),lot=lots.get(slot.slotId)??lots.get(lotId);return {lotId,lot:lot??null};}
  async function resources(target){
    if(!resourcesPromise)resourcesPromise=(async()=>{
      layout=await import('./layout.js?d3=20261105-g23-r2');
      // Native JSON module: the exact G8 table, never a generated/fabricated id list.
      loadedShops??=(await import('../../../content/v2/shops.json',{with:{type:'json'}})).default;
      lotMap=layout.stallLotMap(loadedShops);
      // Canvas plates must use the same self-hosted faces as the HTML controls.
      // FONT2 19/11: a failed face must not keep the interior closed (NQVERIFY4 H1); plates fall back.
      if(doc?.fonts?.load)await Promise.all(['600 20px "Baloo 2"','600 20px "Saira Condensed"','500 20px "Be Vietnam Pro"'].map(face=>doc.fonts.load(face))).catch(error=>recoverFaces({set:doc.fonts,tag:'special interior',failed:error,faces:[['Baloo 2',600],['Saira Condensed',600],['Be Vietnam Pro',500]]})); // NQV5FIX: plates built after the retry use the reloaded faces
    })().catch(error=>{resourcesPromise=null;throw error;});
    await resourcesPromise;
    if(target.module==='chosat')marketModule??=await import('./chosat.js?d3=20261105-g23-r2');
    else theatreModule??=await import('./nhahat.js?d3=20261105-g23-r2');
  }
  async function events(){
    if(eventTable)return eventTable;
    if(!eventsPromise)eventsPromise=Promise.resolve().then(()=>fetch(new URL('../../../content/v2/events.json',import.meta.url)))
      .then(r=>r.ok?r.json():null).catch(()=>null);
    eventTable=await eventsPromise;return eventTable;
  }
  function refreshShow(){
    if(!place||place.module!=='nhahat')return;
    show=override??(eventTable?showStateAt(eventTable,time(),seed):emptyShow());
    view?.setShowState?.(show);
  }
  async function loadShow(token){await events();if(token===epoch&&place?.module==='nhahat')refreshShow();}
  function startShowClock(){
    clearInterval(showTimer);showTimer=null;
    if(place?.module==='nhahat'){
      refreshShow();const token=epoch;void loadShow(token);
      // One real tick per game minute (7175 s / 1440); rules use G0's injected clock.
      showTimer=setInterval(()=>{if(token===epoch)refreshShow();},GAME_DAY_S*1000/1440);
    }
  }
  function css(){
    if(doc.querySelector?.('link[data-g23-special]'))return;
    const link=node('link');link.rel='stylesheet';link.href=new URL('../../../css/v2/special.css',import.meta.url).href;link.dataset.g23Special='1';doc.head?.append(link);
  }
  function mountPanel(){
    offPanel();css();panel=node('section',undefined,'interiorRoom pc-kit g23SpecialPanel');panel.setAttribute('aria-label',place.label[doc.documentElement?.lang==='en'?'en':'vi']);
    const touchQuery=win?.matchMedia?.('(any-pointer: coarse)');
    const touch=()=>{if(panel)panel.dataset.touch=(win?.navigator?.maxTouchPoints??globalThis.navigator?.maxTouchPoints??0)>0||touchQuery?.matches?'1':'0';};
    touch();listen(touchQuery,'change',touch,false,panelListeners);
    listen(win,'pointerdown',e=>{if(panel&&e.pointerType==='touch')panel.dataset.touch='1';},true,panelListeners);
    const chip=node('div',undefined,'g23TopChip');chip.setAttribute('data-hud','');cellTitle=node('h2');chip.append(cellTitle);
    chip.append(node('p',tr('WASD / phím mũi tên · E tương tác','WASD / arrows · E to interact'),'g23Help'));panel.append(chip);
    const directions=node('div',undefined,'g23MoveButtons');directions.setAttribute('data-hud','');directions.setAttribute('aria-label',tr('Di chuyển','Move'));
    for(const [key,arrow,vi,en]of [['ArrowLeft','←','Trái','Left'],['ArrowUp','↑','Tiến','Forward'],['ArrowDown','↓','Lùi','Back'],['ArrowRight','→','Phải','Right']]){
      const b=node('button',arrow,'pc-btn g23Move');b.type='button';b.dataset.direction=key;b.setAttribute('aria-label',tr(vi,en));directions.append(b);
      listen(b,'pointerdown',e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);keys.add(key);},false,panelListeners);
      for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(b,event,()=>keys.delete(key),false,panelListeners);
    }
    panel.append(directions);
    const commands=node('div',undefined,'g23CommandBar');commands.setAttribute('data-hud','');actionHost=node('div',undefined,'g23Actions');actionHost.setAttribute('aria-live','polite');commands.append(actionHost);
    const exit=button(commands,tr('Ra ngoài','Leave'),leave);exit.className+=' g23Leave';panel.append(commands);
    // HUD gestures belong to the interior; stock controls reappear on teardown.
    for(const type of ['pointerdown','pointerup','pointermove','wheel'])listen(panel,type,e=>e.stopPropagation?.(),false,panelListeners);
    doc.body.append(panel);paintActions();
  }
  const enCell=id=>({chosat_1A:'Floor 1 · Seafood',chosat_1B:'Floor 1 · Vegetables and meat',chosat_1C:'Floor 1 · Food court',chosat_2A:'Floor 2 · Dry goods',chosat_2B:'Floor 2 · Fabric and clothing',chosat_2C:'Floor 2 · Household goods',nhahat_sanh:'Theatre lobby',nhahat_khan_phong:'Theatre hall and stage'})[id]??id;
  function cellName(id){return doc.documentElement?.lang==='en'?enCell(id):layout.cellById(id)?.vi??id;}
  function localPoints(){return layout?.cellById(cell)?.pointsOut??[];}
  function dispatch(detail){const C=win?.CustomEvent??globalThis.CustomEvent;if(C)win?.dispatchEvent?.(new C('hp3d:v2:station',{detail:Object.freeze(detail)}));}
  async function phone(params){const fn=openPhone??(await import('../../phone/registry.js')).openPhone;return fn('shop4',params);}
  function action(id,text,point,run){return {id,text,point,d:distance(player,point),run};}
  function actions(){
    if(!player||!place||!layout)return [];
    const result=[];
    if(place.module==='chosat')for(const slot of layout.stallSlots().filter(s=>s.cell===cell)){
      const {lotId,lot}=lotFor(slot),owner=lot?.holder==='me',point=owner?slot.owner:slot.customer;
      if(owner){result.push(action('sell:'+slot.slotId,tr('Bán hàng','Sell'),point,()=>dispatch({place:'cho_sat_hall',station:'ban_hang_cho',slotId:slot.slotId,lotId})));
        result.push(action('manage:'+slot.slotId,tr('Quản lý sạp','Manage stall'),point,()=>phone({lotId})));}
      else if(lot?.holder==='other')result.push(action('browse:'+slot.slotId,tr('Xem hàng','Browse goods'),point,()=>toast('Hàng trưng bày của sạp.','The stall’s goods are on display.')));
      else result.push(action('rent:'+slot.slotId,lotId?tr('Thuê sạp','Rent stall'):tr('Sạp này chưa cho thuê','This stall is not rentable'),point,()=>lotId?phone({lotId,kind:'stall',from:'cho_sat_hall'}):toast('Sạp này chưa cho thuê','This stall is not rentable')));
    }
    for(const p of localPoints()){
      const to=p.o?.to?.length===2?'chosat_'+p.o.to:p.o?.to;
      if(['cell_link','floor_up','floor_down'].includes(p.act))result.push(action(p.id,p.act==='floor_up'?tr('Lên tầng','Upstairs'):p.act==='floor_down'?tr('Xuống tầng','Downstairs'):tr('Sang '+cellName(to),'Go to '+cellName(to)),p,()=>changeCell(to,p.id)));
      else if(p.act==='leave')result.push(action(p.id,tr('Ra ngoài','Leave'),p,leave));
      else if(p.act==='perform')result.push(action(p.id,tr('Biểu diễn','Perform'),p,()=>dispatch({place:'nha_hat_stage',station:'nghe_si',markId:p.id,showState:show.state,eventId:['show','interval'].includes(show.state)?show.eventId:null})));
      else if(p.id==='ticket')result.push(action(p.id,tr('Lịch diễn','Show schedule'),p,showSchedule));
      else if(p.id==='photo')result.push(action(p.id,tr('Chụp ảnh','Take photo'),p,()=>dispatch({place:'nha_hat_lobby',station:'chup_anh'})));
      else if(p.o?.station==='can_cong_cong')result.push(action(p.id,tr('Cân thử','Try the scales'),p,()=>toast('Cân công cộng','Public scales')));
      else if(p.o?.station==='len_san_khau')result.push(action(p.id,tr('Lên sân khấu','Climb the stage steps'),p,()=>{const steps=layout.cellById(cell).rects.find(r=>r.id==='steps');setPlayer({x:steps.x+steps.w/2,z:steps.z+.2,y:1.1,yaw:90});}));
    }
    if(cell==='nhahat_khan_phong'&&seating){
      const seat=layout.nearestFreeSeat(layout.hallSeats(),occupied,player.x,player.z);
      if(seat)result.push(action('seat:'+seat.id,tr('Ngồi','Sit'),{x:player.x,z:player.z},()=>{setPlayer({...seat,y:seat.y-.46,seatY:seat.y,seatId:seat.id});occupied.add(seat.id);}));
    }
    for(const seat of layout.benchSeats(cell))if(!occupied.has(seat.id)&&!player.seatId){
      const angle=seat.yaw*Math.PI/180;
      const approach=[-1,1].map(side=>({x:seat.x+side*Math.sin(angle)*.8,z:seat.z+side*Math.cos(angle)*.8})).filter(p=>distance(player,p)<=3&&layout.canWalk(cell,p.x,p.z)).sort((a,b)=>distance(player,a)-distance(player,b)).find(p=>layout.reachable(cell,player,p));
      if(approach)result.push(action('bench:'+seat.id,tr('Ngồi','Sit'),approach,()=>{occupied.add(seat.id);setPlayer({...seat,y:0,seatY:seat.y,seatId:seat.id,standAt:approach});}));
    }
    if(player.seatId)result.push(action('stand',tr('Đứng dậy','Stand up'),player,stand));
    return result;
  }
  let actionOff=[];
  function paintActions(){
    if(!panel||!view||!player)return;
    const all=actions(),near=all.filter(a=>a.d<=1.2).sort((a,b)=>a.d-b.d),sig=cell+':'+near.map(a=>a.id).join(',');
    cellTitle.textContent=cell.startsWith('chosat_')?tr('Chợ Sắt · ','Chợ Sắt · ')+cell.slice(7):cell==='nhahat_sanh'?tr('Nhà hát · Sảnh','Theatre · Lobby'):tr('Nhà hát · Khán phòng','Theatre · Hall');
    if(actionSignature!==sig){actionSignature=sig;for(const off of actionOff.splice(0))off();actionHost.replaceChildren();
      const addAction=(a,parent,primary=false)=>{
        const b=node('button','E · '+a.text,'pc-btn'+(primary?' g23Primary':''));b.type='button';
        const run=()=>act(a.id);b.addEventListener('click',run);actionOff.push(()=>b.removeEventListener('click',run));parent.append(b);
      };
      if(near.length){
        addAction(near[0],actionHost,true);
        if(near.length>1){
          const more=node('details',undefined,'g23More'),toggle=node('summary','⋯','g23MoreToggle');toggle.setAttribute('aria-label',tr('Thêm hành động','More actions'));more.append(toggle);
          const menu=node('div',undefined,'g23MoreMenu');for(const a of near.slice(1))addAction(a,menu);more.append(menu);actionHost.append(more);
        }
      }else{
        const b=node('button',tr('E · Tương tác','E · Interact'),'pc-btn g23Primary');b.type='button';b.disabled=true;
        b.setAttribute('title',tr('Đến gần cửa, sạp hoặc điểm đánh dấu.','Approach a door, stall or marker.'));actionHost.append(b);
      }
    }
    const unique=new Map();for(const a of all.filter(a=>a.d<=3)){const p=a.point;unique.set(`${p.x}:${p.z}`,{x:p.x,z:p.z,y:p.o?.y??layout.stageHeight(cell,p.x,p.z)});}
    view.setMarkers([...unique.values()],gameHourFloat(time())<6||gameHourFloat(time())>=18);
  }
  function setPlayer(p){if(!p||![p.x,p.z].every(Number.isFinite))throw TypeError('invalid_special_position');player={...p};view?.update({player,now:time()});paintActions();}
  function stand(){if(!player?.seatId)return;if(player.standAt){occupied.delete(player.seatId);setPlayer({...player.standAt,y:0,yaw:player.yaw});return;}const seat=layout.hallSeats().find(s=>s.id===player.seatId),row=layout.hallSeats().filter(s=>s.blk===seat.blk&&s.row===seat.row);occupied.delete(player.seatId);
    const a=Math.min(...row.map(s=>s.x))-.75,b=Math.max(...row.map(s=>s.x))+.75;setPlayer({x:Math.abs(player.x-a)<Math.abs(player.x-b)?a:b,z:seat.z,y:0,yaw:180});}
  function step(dx,dz,dt){
    if(!player||!layout||!Number.isFinite(dt)||dt<0||dt>.25)return false;if(!dx&&!dz)return false;stand();
    const len=Math.hypot(dx,dz),distance=1.6*dt,n=Math.max(1,Math.ceil(distance/.08)),vx=dx/len*distance/n,vz=dz/len*distance/n;let moved=false;
    for(let i=0;i<n;i++)for(const [x,z]of [[vx,0],[0,vz]]){const to={x:player.x+x,z:player.z+z};if(layout.canStep(cell,player,to)){player={...player,...to,y:layout.stageHeight(cell,to.x,to.z),yaw:Math.atan2(dx,dz)*180/Math.PI};moved=true;}}
    if(moved)setPlayer(player);return moved;
  }
  function frame(renderer){
    if(!view)return;const at=time(),dt=lastFrame===null?0:Math.max(0,(at-lastFrame)/1000);lastFrame=at;
    const dx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),dz=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));if(!changing)step(dx,dz,Math.min(.1,dt));
    view.update({now:at,dt,player});paintActions();view.render(renderer);
  }
  const keyName=e=>({a:'ArrowLeft',d:'ArrowRight',w:'ArrowUp',s:'ArrowDown'})[e.key?.toLowerCase()]??e.key;
  const stop=e=>{e.preventDefault?.();e.stopImmediatePropagation?.();};
  function keydown(e){
    if(!view||e.target?.closest?.('input,textarea,select'))return;const key=keyName(e);
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key)){stop(e);keys.add(key);}
    else if(key?.toLowerCase()==='e'){stop(e);if(!e.repeat)void act();}
    else if(key==='Escape'){stop(e);void leave();}
  }
  function keyup(e){const key=keyName(e);if(keys.has(key)){stop(e);keys.delete(key);}}
  async function act(id){const available=actions().filter(a=>a.d<=1.2);const target=id?available.find(a=>a.id===id):available.sort((a,b)=>a.d-b.d)[0];if(target&&!changing)await target.run();}
  async function showSchedule(){
    const token=epoch,table=await events();if(token!==epoch||!panel)return;
    schedulePanel?.remove();schedulePanel=node('div',undefined,'g23Schedule');schedulePanel.setAttribute('role','status');schedulePanel.setAttribute('data-hud','');panel.append(schedulePanel);
    button(schedulePanel,tr('Đóng lịch','Close schedule'),()=>{schedulePanel?.remove();schedulePanel=null;});
    if(!table){schedulePanel.append(node('p',tr('Chưa tải được lịch diễn.','The schedule is unavailable.')));return;}
    schedulePanel.append(node('strong',tr('Lịch diễn · giờ game','Show schedule · game hours')));
    const today=gameTime(time()).day;
    for(const day of [today,today+1]){
      const occurrences=zoneEventsForDay(table,'K1',day,seed),rows=Array.isArray(occurrences)?occurrences.filter(e=>e.type==='dem_nhac'):[];
      schedulePanel.append(node('p',(day===today?tr('Hôm nay: ','Today: '):tr('Ngày mai: ','Tomorrow: '))+(rows.length?rows.map(e=>`${e.startHour}:00–${e.endHour}:00`).join(', '):tr('Chưa có đêm nhạc','No theatre show'))));
    }
  }
  function entryFor(id,source){
    const c=layout.cellById(id);if(!c)throw TypeError('unknown_special_cell');
    const reciprocal=c.pointsOut.find(p=>{const to=p.o?.to?.length===2?'chosat_'+p.o.to:p.o?.to;return to===source;});
    return reciprocal??c.pointsOut.find(p=>p.act==='leave'||p.id==='door'||p.id==='toLeft')??{x:.8,z:16.5,yaw:90};
  }
  async function changeCell(id){
    if(dead||changing||!view||!layout.cellById(id))return;const token=epoch,source=cell;changing=true;
    try{await game.interior.transition(()=>{if(token!==epoch||!view)return;schedulePanel?.remove();schedulePanel=null;view.setCell(id);if(token!==epoch||dead||!view)return;cell=id;keys.clear();occupied.clear();setPlayer({...entryFor(id,source),y:0});refreshShow();});}catch(error){if(token===epoch)cleanup();throw error;}finally{if(token===epoch)changing=false;}
  }
  async function enter(id){
    if(dead||busy||place||game.interior.active)return false;const target=specialPlaceById(id);if(!target)return false;
    busy=true;const token=++epoch;
    try{
      await resources(target);if(token!==epoch||dead||game.interior.active)return false;
      // Every street entry for the theatre starts in its shared lobby.
      await game.interior.transition(()=>{
        if(token!==epoch||dead||game.interior.active)return;
        if(game.pState?.mounted)game.dismountNow?.();game.releaseKeys?.();place=target;cell=target.module==='nhahat'?'nhahat_sanh':target.cell;
        const options={tier:game.tier??0,cell,now:time(),materialPort},factory=target.module==='chosat'?marketModule.createChosatScene:theatreModule.createNhahatScene;
        const created=factory(target.module==='chosat'?{...options,lots:sceneLots(),npcFill}:{...options,showState:override??emptyShow(),seating});
        if(token!==epoch||dead){created.dispose();return;}view=created;
        player={...entryFor(cell),y:0};lastFrame=null;view.update({player});game.interior.adopt({render:frame,leave});mountPanel();
        listen(win,'keydown',keydown,true);listen(win,'keyup',keyup,true);listen(win,'blur',()=>keys.clear());
        startShowClock();paintActions();
      });return !!place;
    }catch(error){if(token===epoch){cleanup();toast('Chưa vào được địa điểm.','This place is unavailable.');}return false;}
    finally{if(token===epoch)busy=false;}
  }
  function cleanup(){
    clearInterval(showTimer);showTimer=null;for(const off of listeners.splice(0))off();for(const off of actionOff.splice(0))off();keys.clear();occupied.clear();
    if(view)game.interior.adopt(null);view?.dispose();view=null;offPanel();player=null;cell=null;place=null;changing=false;lastFrame=null;show=emptyShow();game.releaseKeys?.();
  }
  function exitAt(door){
    cleanup();const pos=game.pState?.pos;
    if(door&&pos){if(typeof game.teleport==='function')game.teleport(door.x,door.z,door.yaw);else {pos.x=door.x;pos.z=door.z;}}
  }
  async function leave(){
    if(leaving)return leaving;
    const token=++epoch,door=place?.door;
    // A bind may re-enter leave before the constructor returns its scene.
    // Clear the pending place too; the enter epoch releases that late scene.
    if(!view){cleanup();busy=false;return;}
    busy=true;changing=true;keys.clear();game.releaseKeys?.();
    leaving=Promise.resolve(game.interior.transition(()=>{if(token===epoch)exitAt(door);}));
    try{await leaving;}finally{leaving=null;if(token===epoch)busy=false;}
  }
  const removeProvider=addInteraction(pos=>{
    if(dead||busy||place||game.interior.active)return [];
    return places.filter(p=>p.id!=='nha_hat_stage'&&distance(pos,p.door)<=4).map(p=>({kind:'special-door',d:distance(pos,p.door),label:label(p.module==='chosat'?'Vào chợ Sắt':'Vào Nhà hát lớn',p.module==='chosat'?'Enter Chợ Sắt':'Enter the theatre'),run:()=>enter(p.id)}));
  });
  return Object.freeze({places,enter,leave,get active(){return !!place;},
    setLotStates(map){lots=copyLots(map);view?.setLotStates?.(sceneLots());paintActions();},
    setShowStateOverride(s){if(s!==null){const value=typeof s==='string'?{...emptyShow(),state:s}:{...s};if(!showNames.includes(value.state)||value.eventId!=null&&typeof value.eventId!=='string')throw TypeError('invalid_show_override');override=Object.freeze({...emptyShow(),...value});}else override=null;refreshShow();},
    dispose(){if(dead)return;dead=true;++epoch;busy=false;removeProvider();exitAt(place?.door);},
    // Local inspection and QA controls; no authority, rewards or world position.
    get snapshot(){return place?Object.freeze({place:place.id,cell,player:Object.freeze({...player}),show:Object.freeze({...show}),stats:view.stats()}):null;},
    actions:()=>Object.freeze(actions().filter(a=>a.d<=1.2).map(a=>Object.freeze({id:a.id,text:a.text,d:a.d}))),act,
    setCell:changeCell,step,
    setPosition(p){if(!view||!layout.canWalk(cell,p?.x,p?.z))return false;setPlayer({...p,y:layout.stageHeight(cell,p.x,p.z)});return true;}
  });
}
