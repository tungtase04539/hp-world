import { lang } from './i18n.js';
import { appBody, node, action } from './phone/apps4-ui.js';
import { icon as ui3Icon } from './ui3/icon.js';
const tr=(vi,en)=>lang==='en'?en:vi;
import { registerPhoneApp, closePhone } from './phone/registry.js';
import { FURNITURE, HOME_ACCESS, validLayout } from './shared/home.js';
import {furnitureArt,roomArt} from './phone/house-view.js';
import { createHomeScene } from './home_scene.js';
import { addInteraction } from './gamehooks.js';
import { rbData } from './rbdata.js';
import { getV2Enabled } from './v2/registry.js';
import { homeCell, homeMoveV2 } from './shared/home.js';
import { gameHourFloat } from './shared/v2/clock.js';
import { focusText } from './ui/soft_focus.js';
const KEY='hp3d.home.solo.v1';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(root,text,fn)=>{const b=el('button',text,'pc-btn');b.type='button';b.onclick=async e=>{try{await fn(e);}catch(error){const status=el('p',homeError(error.message));status.setAttribute('role','alert');root.append(status);}};root.append(b);return b;};
const errors={home_private:'Nhà đang khoá hoặc chưa cấp quyền.',home_full:'Nhà đã đủ khách. Thử lại sau nhé.',host_offline:'Chủ nhà chưa ở nhà.',not_in_home:'Bạn đã rời nhà hoặc được chủ nhà mời ra.',bad_cell:'Hãy tới gần cầu thang để chuyển tầng.',bad_position:'Điểm đi nằm ngoài phòng.',revision_conflict:'Bố trí đã thay đổi. Hãy mở lại để tải bản mới.',bad_layout:'Ô đặt bị trùng, chắn cửa hoặc nằm ngoài lưới.',occupied:'Ô này có đồ đạc.',seat_taken:'Ghế đã có người ngồi.',too_far:'Mỗi bước đi tối đa 3 ô.',network:'Chưa liên lạc được máy chủ. Hãy thử lại.',session_required:'Hãy chờ kết nối vào phố.',preset_only:'Tài khoản đang dùng câu soạn sẵn. Bấm Chào nhanh để gửi lời chào nhé.',rate_limited:'Gửi chậm lại một chút nhé.'};
const errorEnglish={"bad_cell":"Move close to the stairs to change floors.","bad_position":"That position is outside the room.","home_private": "This home is locked or access has not been granted.", "home_full": "This home is full. Please try later.", "host_offline": "The host is away.", "not_in_home": "You have left the home or the host has asked you to leave.", "revision_conflict": "The layout changed. Reopen to load the latest version.", "bad_layout": "That placement overlaps, blocks the door or is outside the grid.", "occupied": "That tile is occupied.", "seat_taken": "That seat is taken.", "too_far": "Move at most 3 tiles at a time.", "network": "Could not reach the server. Please retry.", "session_required": "Wait for the city connection.", "preset_only": "This account uses preset phrases. Use Quick hello to greet people.", "rate_limited": "Please send a little more slowly."};
const homeError=code=>(lang==='en'?errorEnglish:errors)[code]||tr("Chưa thực hiện được. Thử lại nhé.","Could not do that. Please retry.");
export function initHome(game) {
  const link=el('link');link.rel='stylesheet';link.href='css/home.css';document.head.append(link);
  let room=null,view=null,overlay=null,pollTimer=null,busy=false,pending=null,account=null,online=false,solo=null,selected='home_plant',rotation=0,epoch=0,entering=false,appMount=0;
  const v2=()=>typeof getV2Enabled==='function'&&getV2Enabled();
  let v2Client=null,phoneDispose=()=>{},look=null,entry=null,lookReason=null,refreshEpoch=0;
  let photoSession=null;
  const api={get active(){return !!room;},get snapshot(){return room;},render:r=>{if(v2()&&view)updateView({hour:gameHourFloat(Date.now()),playerId:online?account:'solo',photoTiles:null},false);view?.render(r);},hasHome:()=>true,enter,leave,refreshV2,materialStats};game.home=api;
  function photoState(){
    const viewer=online?game.net?.economyAccountId?.():'solo';
    if(!photoSession||photoSession.epoch!==epoch||photoSession.owner!==room?.owner||photoSession.viewer!==viewer){
      photoSession={epoch,owner:room?.owner,viewer,tiles:{},pending:new Set(),attempts:0};
    }
    return photoSession;
  }
  function hungPhotoIds(){
    const ids=[];
    for(const p of room?.layout??[]){
      const item=v2Client?.tables.furniture.rows.find(r=>r.id===p.item),id=p.photoId;
      if(item?.category==='khung_anh'&&item.flags.photo>=1&&typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)&&!ids.includes(id))ids.push(id);
      if(ids.length===12)break;
    }
    return ids;
  }
  function rememberJoinPhotos(){
    const session=photoState(),tiles=room?.photoTiles;
    if(!online||!tiles||typeof tiles!=='object'||Array.isArray(tiles))return;
    for(const id of hungPhotoIds())if(Object.hasOwn(tiles,id)&&typeof tiles[id]==='string'&&tiles[id].startsWith('data:image/jpeg;base64,'))session.tiles[id]=tiles[id];
  }
  function currentPhotos(session){
    return session===photoSession&&session.epoch===epoch&&!!room&&session.owner===room.owner&&(!online||account===game.net?.economyAccountId?.());
  }
  function fillPhotos(session){
    if(!v2()||(online?(room.owner!==account||account!==game.net?.economyAccountId?.()):false)||session.attempts>=12)return;
    const album=game.v2?.solo?.('so');if(typeof album?.albumImage!=='function')return;
    for(const id of hungPhotoIds()){
      if(session.tiles[id]||session.pending.has(id)||session.attempts>=12)continue;
      session.attempts++;session.pending.add(id);
      (async()=>{
        try{
          const result=await album.albumImage(id,'tile');
          if(!currentPhotos(session)||!result?.ok||!(result.data instanceof Blob)||result.data.type!=='image/jpeg'||!result.data.size||result.data.size>8000)return;
          const bytes=new Uint8Array(await result.data.arrayBuffer());if(!currentPhotos(session))return;
          session.tiles={...session.tiles,[id]:'data:image/jpeg;base64,'+btoa(String.fromCharCode(...bytes))};
          updateView(room,false);
        }catch{/* Album availability never prevents entering the home. */}
        finally{session.pending.delete(id);}
      })();
    }
  }
  function updateView(next=room,fill=true){
    if(!view||!room)return;const session=photoState();
    // Room responses stay untouched; clock frames already supply a fresh patch.
    if(next===room)next={...next};next.photoTiles=session.tiles;
    view.update(next);if(fill)fillPhotos(session);
  }
  function materialStats(){
    const state=look?.stats(),scene=view?.materialStats?.(),reason=lookReason??(scene?.reason==='bind_failed'?'bind_failed':state?state.reason:scene?.reason??'unavailable');
    return {...scene,availability:reason==='bind_failed'?'local':state?.availability??'local',profile:state?.profile??null,reason,
      converted:scene?.converted??0,local:scene?.local??0,byClass:scene?.byClass??{},
      byReason:scene?.mode==='local'&&reason?{[reason]:scene.local}:scene?.byReason??{},port:state?.port??null};
  }
  function makeView(snapshot,materialLook){
    const opts={tier:game.tier??1,cell:snapshot.cell,houseId:snapshot.houseId},materialPort=materialLook?.materialPort??null;
    try{return {scene:createHomeScene({...opts,materialPort}),failed:false};}
    catch(error){if(!materialPort)throw error;materialLook.dispose();return {scene:createHomeScene(opts),failed:true};}
  }
  function replaceView(){
    view?.dispose();view=null;
    const next=makeView(room,lookReason?null:look);view=next.scene;if(next.failed)lookReason='bind_failed';
  }
  const disposeEntry=attempt=>{attempt.look?.dispose();attempt.look=null;};
  async function clientV2(){
    const isSolo=!game.net?.online;
    if(!v2Client||v2Client.solo!==isSolo||!isSolo&&v2Client.account!==game.net.economyAccountId()){
      const token=epoch,{createHomeClient}=await import('./phone/house.js');if(token!==epoch)return null;
      const next=await createHomeClient({game,solo:isSolo});if(token!==epoch)return null;
      const {configureHomeScenes}=await import('./interior/home.js');if(token!==epoch)return null;
      configureHomeScenes(next.tables.furniture);v2Client=next;
    }
    return v2Client;
  }
  function soloV2Room(state,prior){
    const home=state.activeHome,cell=homeCell(v2Client.tables.furniture,home.houseId,prior?.houseId===home.houseId?prior.cell:undefined);
    return {owner:'solo',houseId:home.houseId,cell:cell.id,layout:home.layout,revision:home.revision,
      people:prior?.houseId===home.houseId?prior.people:[{account_id:'solo',display_name:tr('Bạn','You'),x:0,z:0,seat:null,cell:cell.id}],messages:[],guestLimit:0,grid:cell.grid,points:cell.points};
  }
  async function refreshV2(state){
    if(!v2()||!room)return;
    const token=epoch,request=++refreshEpoch;
    if(online){if(room.owner===account&&state?.activeHome?.houseId!==undefined&&state.activeHome.houseId!==room.houseId){await leave();if(token+1!==epoch||room||entering)return;return enter();}return poll();}
    const client=await clientV2();if(token!==epoch||request!==refreshEpoch||!room)return;
    const nextState=await client.state();if(token!==epoch||request!==refreshEpoch||!room)return;
    const old=room.houseId;room=soloV2Room(nextState,room);
    if(old!==room.houseId)replaceView();
    updateView();refreshPeople();refreshFloorControls();
  }
  function loadSolo(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&validLayout(s.layout,s.items)&&Array.isArray(s.items)&&s.items.every(i=>FURNITURE.some(f=>f.id===i)))return s;}catch{}
    return {account_id:'solo',layout:[],items:[],revision:0,access:'locked',guest_limit:0};}
  const saveSolo=()=>localStorage.setItem(KEY,JSON.stringify(solo));
  async function call(path,body){if(!online)return null;if(game.net?.economyAccountId?.()!==account)throw Error('account_changed');const r=await game.net.home(path,body,account);if(!r.ok)throw Error(r.error);return r.data;}
 function notice(e){game.ui.toast(homeError(e.message));}
  async function mutate(body){
    if(busy)return false;busy=true;
    try{
      if(online){if(pending&&JSON.stringify(pending.intent)!==JSON.stringify(body))throw Error(tr("Hãy thử lại thao tác đang chờ trước.","Retry the pending action first."));pending??={intent:body,body:{...body,requestId:crypto.randomUUID()}};await call('/edit',pending.body);pending=null;}
      else {if(body.action==='layout'){if(!validLayout(body.layout,solo.items))throw Error('bad_layout');solo.layout=body.layout;solo.revision++;if(room?.owner==='solo'){room.layout=solo.layout;room.revision=solo.revision;for(const p of room.people)p.seat=null;updateView();refreshPeople();}}saveSolo();}
      return true;
    }catch(e){if(e.message!=='network')pending=null;notice(e);return false;}finally{busy=false;}
  }
  async function enter(target={}){
    if(room||entering||game.interior?.active)return;entering=true;const token=++epoch;
    const attempt={abort:new AbortController(),look:null,reason:null};entry=attempt;
    online=!!game.net?.online;account=online?game.net.economyAccountId():null;pending=null;
    try{
      const started=performance.now();
      if(v2()){
        await clientV2();if(token!==epoch){disposeEntry(attempt);return;}
        try{
          const {createHomeLook}=await import('./interior/home_look.js');if(token!==epoch){disposeEntry(attempt);return;}
          attempt.look=await createHomeLook(game,{signal:attempt.abort.signal});
        }catch{attempt.reason='adapter_failed';}
        if(token!==epoch){disposeEntry(attempt);return;}
      }
      if(token!==epoch){disposeEntry(attempt);return;}
      if(online){const result=await call('/room',{action:'join',...target});if(token!==epoch||account!==game.net?.economyAccountId?.()){disposeEntry(attempt);return;}room=result;}
      else if(v2()){const state=await v2Client.state();if(token!==epoch){disposeEntry(attempt);return;}room=soloV2Room(state);}
      else {solo=loadSolo();room={owner:'solo',layout:solo.layout,revision:solo.revision,people:[{account_id:'solo',display_name:tr("Bạn","You"),x:0,z:0,seat:null}],messages:[],guestLimit:0};}
      rememberJoinPhotos();
      // main already sees room during the awaited fade and supplies only the
      // indoor position frame. Switch the mixer before yielding to that frame.
      game.audio?.setInterior?.(true);
      const mount=()=>{if(token!==epoch)return;if(game.pState?.mounted)game.dismountNow?.();game.releaseKeys?.();closePhone();
        if(v2()){const next=makeView(room,attempt.look);view=next.scene;lookReason=next.failed?'bind_failed':attempt.reason;}else view=createHomeScene();
        updateView();game.interior?.adopt({render:r=>api.render(r),leave});mountRoom();look=attempt.look;
      };if(game.interior)await game.interior.transition(mount);else mount();
      if(token!==epoch){disposeEntry(attempt);return;}
      api.enterMs=performance.now()-started;
      if(!online||game.net?.economyAccountId?.()===account)game.resident?.signal('home:entered');
      if(online)pollTimer=setInterval(poll,1000);
    }catch(e){if(token===epoch){photoSession=null;game.interior?.adopt(null);room=null;view?.dispose();view=null;look?.dispose();look=null;lookReason=null;overlay?.remove();overlay=null;document.body.classList.remove('homeInside');if(entry===attempt)entry=null;notice(e);}disposeEntry(attempt);}finally{if(token===epoch)entering=false;}
  }
  async function leave(){
    ++epoch;++refreshEpoch;photoSession=null;entering=false;entry?.abort.abort();const oldEntry=entry;entry=null;game.interior?.adopt(null);document.body.classList.remove('homeInside');const wasOnline=online,oldAccount=account;clearInterval(pollTimer);pollTimer=null;room=null;view?.dispose();view=null;look?.dispose();look=null;lookReason=null;if(oldEntry)disposeEntry(oldEntry);overlay?.remove();overlay=null;game.releaseKeys?.();
    if(wasOnline)await game.net?.home('/room',{action:'leave'},oldAccount);
  }
  let polling=false;
  async function poll(){if(!room||polling)return;polling=true;const token=epoch;try{const r=await call('/room',{action:'poll'});if(!room||token!==epoch)return;room=r;updateView();refreshPeople();if(v2())refreshFloorControls();}catch(e){if(token===epoch){notice(e);await leave();}}finally{polling=false;}}
  async function move(x,z,cell){if(!room||busy)return;busy=true;const token=epoch;try{
    if(online){const r=await call('/room',{action:'move',x,z,...(cell?{cell}:{})});if(token!==epoch)return;room=r;}
    else if(v2()){
      const p=room.people[0],next=homeMoveV2(v2Client.tables.furniture,room,p,{x,z,...(cell?{cell}:{})});if(next.ok===false)throw Error(next.code);
      room={...room,cell:next.cell,people:[{...p,x:next.x,z:next.z,seat:next.seat,cell:next.cell}]};
    }
    else {const p=room.people[0];p.x=Math.max(0,Math.min(11,x));p.z=Math.max(0,Math.min(9,z));p.seat=null;for(const f of room.layout)if(f.x===p.x&&f.z===p.z&&FURNITURE.find(i=>i.id===f.item)?.seat)p.seat=f.item;}
    updateView();refreshPeople();if(v2())refreshFloorControls();
  }catch(e){notice(e);}finally{busy=false;}}
  let peopleHost,chatHost,floorHost,lightsHost;
  function refreshFloorControls(){
    if(!floorHost||!room)return;floorHost.replaceChildren();lightsHost.replaceChildren();
    const p=room.people.find(p=>p.account_id===(online?account:'solo'));
    const cell=homeCell(v2Client.tables.furniture,room.houseId,room.cell);
    if(view?.lightSwitch){
      const point=view.lightSwitch,b=button(lightsHost,view.lightsOn?tr('Tắt đèn','Turn lights off'):tr('Bật đèn','Turn lights on'),()=>{view.setLights(!view.lightsOn);refreshFloorControls();});
      b.disabled=!p||Math.hypot(point.x-p.x,point.z-p.z)>1.5;
      b.setAttribute('aria-pressed',String(view.lightsOn));b.setAttribute('aria-describedby','g7-home-light-hint');
      const hint=el('small',b.disabled?tr('Đứng gần công tắc (cạnh cửa / cầu thang) để bật/tắt đèn','Stand next to the switch (by the door / stairs) to turn the lights on or off'):tr('Công tắc cạnh cửa / cầu thang','Switch beside the door / stairs'));
      hint.id='g7-home-light-hint';floorHost.append(hint);
    }
    for(const point of cell.points.filter(p=>['floor_up','floor_down'].includes(p.act))){
      const b=button(floorHost,point.act==='floor_up'?tr('Lên tầng','Go upstairs'):tr('Xuống tầng','Go downstairs'),()=>move(p.x,p.z,point.o.to));
      b.disabled=!p||Math.hypot(point.x-p.x,point.z-p.z)>1.5;
      floorHost.append(el('small',tr('Cầu thang tại ','Stairs at ')+Math.floor(point.x)+', '+Math.floor(point.z)));
    }
  }
  function refreshPeople(){if(!peopleHost||!room)return;peopleHost.replaceChildren();
    const me=online?account:'solo';
    for(const p of room.people){const row=el('div',undefined,'homeRow');row.append(el('span',`${p.display_name||tr("Bạn","You")} · ${p.seat?tr("đang ngồi","seated"):tr("đang đứng","standing")}`));peopleHost.append(row);
      if(room.owner===me&&p.account_id!==me)for(const [action,label] of [['kick',tr("Mời ra","Ask to leave")],['block',tr("Chặn","Block")]])button(row,label,async()=>{if(await mutate({action,target:p.account_id}))await poll();});}
    chatHost.replaceChildren();for(const m of room.messages||[])chatHost.append(el('p',`${m.name||tr("Bạn","You")}: ${m.text}`));
  }
  function mountRoom(){
    document.body.classList.add('homeInside');
    overlay=el('section',undefined,v2()?'homeRoom pc-kit g7-home-room':'homeRoom pc-kit');overlay.setAttribute('aria-label',tr("Trong nhà","Inside home"));
    const panel=el('div',undefined,'homeControls');overlay.append(panel);document.body.append(overlay);
    panel.append(el('h2',room.owner===(online?account:'solo')?tr("Nhà của tôi","My home"):tr("Ghé nhà bạn","Visit a friend")));
    panel.append(el('p',v2()?tr('Đi từng ô, bước lên ghế để ngồi. Cầu thang chuyển từng tầng.','Move tile by tile; step onto a chair to sit. Use stairs to change floors.'):tr("Lưới 12 × 10 · Đi từng ô, bước lên ghế để ngồi. Cửa ra luôn để trống.","12 × 10 grid · Move tile by tile; step onto a chair to sit. Keep the exit clear.")));
    const row=el('div',undefined,v2()?'homeRow g7-room-actions':'homeRow');panel.append(row);
    button(row,tr("Ra phố","Back to street"),leave);
    if(v2()){
      const navigation=el('div',undefined,'g7-room-navigation');panel.append(navigation);
      const arrows=el('div',undefined,'homeRow g7-movement');arrows.setAttribute('role','group');arrows.setAttribute('aria-label',tr('Di chuyển','Move'));navigation.append(arrows);
      for(const [icon,dx,dz,label] of [['←',-1,0,tr('Đi trái','Move left')],['↑',0,-1,tr('Đi lên','Move up')],['↓',0,1,tr('Đi xuống','Move down')],['→',1,0,tr('Đi phải','Move right')]]){
        button(arrows,icon,()=>{const p=room?.people.find(p=>p.account_id===(online?account:'solo'));if(p)move(p.x+dx,p.z+dz);}).setAttribute('aria-label',label);
      }
      lightsHost=el('div',undefined,'homeRow g7-room-light');navigation.append(lightsHost);
    }else{
      button(row,'←',()=>{const p=room?.people.find(p=>p.account_id===(online?account:'solo'));if(p)move(p.x-1,p.z);});
      button(row,'↑',()=>{const p=room?.people.find(p=>p.account_id===(online?account:'solo'));if(p)move(p.x,p.z-1);});
      button(row,'↓',()=>{const p=room?.people.find(p=>p.account_id===(online?account:'solo'));if(p)move(p.x,p.z+1);});
      button(row,'→',()=>{const p=room?.people.find(p=>p.account_id===(online?account:'solo'));if(p)move(p.x+1,p.z);});
    }
    peopleHost=el('div',undefined,v2()?'g7-home-status':undefined);chatHost=el('div',undefined,'homeChat');chatHost.setAttribute('aria-live','polite');panel.append(peopleHost,chatHost);
    if(v2()){floorHost=el('div',undefined,'homeRow');panel.append(floorHost);refreshFloorControls();}
    if(online){const form=el('form',undefined,'homeRow'),input=el('input',undefined,'pc-input');input.maxLength=240;input.placeholder=tr("Chat gần trong nhà (6 ô)","Nearby home chat (6 tiles)");input.setAttribute('aria-label',tr("Tin nhắn trong nhà","Home message"));form.append(input);const send=el('button',tr("Gửi","Send"),'pc-btn');send.type='submit';form.append(send);const say=async text=>{try{await call('/chat',{text});input.value='';await poll();}catch(err){notice(err);}};form.onsubmit=e=>{e.preventDefault();say(input.value);};button(form,tr("Chào nhanh","Quick hello"),()=>say(tr("Xin chào!","Hello!")));panel.append(form);}
    if(room.owner===(online?account:'solo'))button(row,tr("Trang trí","Decorate"),()=>import('./phone/registry.js').then(m=>m.openPhone(v2()?'house':'home',{page:'layout'}))).dataset.coach='home.decorate';
    for(const type of ['keydown','keyup','pointerdown','pointermove','wheel'])panel.addEventListener(type,e=>e.stopPropagation());refreshPeople();
  }
  game.ui?.registerModal?.({blocking:true,isOpen:()=>!!room,close:leave});
  registerPhoneApp({id:'home',title:{vi:'Nhà',en:'Home'},icon:'home',order:9,solo:true,
    unmount:()=>{appMount++;phoneDispose();phoneDispose=()=>{};},mount:async(target,ctx,params)=>{
      if(v2()){
        const token=++appMount;phoneDispose();phoneDispose=()=>{};
        const module=await import('./phone/house.js');if(token!==appMount||!v2())return;
        phoneDispose=module.mount(target,ctx,params);return;
      }
      const host=appBody(target,'house');
      const mountId=++appMount;
      online=!ctx.solo;account=online?game.net.economyAccountId():null;solo=online?null:loadSolo();
      host.classList.add('homeApp');let state;
      let status=el('p',tr('Đang tải nhà…','Loading home…'));status.setAttribute('role','status');host.append(status);
      let accessPanel=null;
      try{state=online?await call(''):solo;}catch(e){status.textContent=homeError(e.message);return;}
      if(!status.isConnected)return;
      function render(){if(mountId!==appMount)return;host.replaceChildren();
        status=el('p',tr("Đang tải nhà…","Loading home…"));status.setAttribute('role','status');status.hidden=true;host.append(status);
        const hero=node(host,'section',null,'a4-house-hero'),preview=node(hero,'div',null,'a4-house-preview');
        preview.setAttribute('aria-label',tr('Sơ đồ đồ nội thất đã đặt','Placed furniture plan'));
        preview.append(roomArt(state.layout));
        node(preview,'span',tr('Lưới 12 × 10 · ','Grid 12 × 10 · ')+state.layout.length+tr(' món đã đặt',' items placed'),'a4-count');
        const accessChip=node(preview,'span',null,'a4-access-chip');accessChip.append(ui3Icon(online?'friends-house':'lock',{size:14}),document.createTextNode(online?([tr('Chỉ bạn bè','Friends only'),tr('Cả Hội','Club members'),tr('Ai cũng vào','Everyone'),tr('Khoá','Locked')][HOME_ACCESS.indexOf(state.access)]||tr('Khoá','Locked')):tr('Chỉ tại máy','Local home')));
        const caption=node(hero,'div',null,'a4-house-caption'),description=node(caption,'div');const playerName=game?.net?.hudIdentity?.()?.playerName||tr('bạn','you');node(description,'h2',tr('Nhà của '+playerName,playerName+'’s home'));node(description,'p',tr('Ngõ Phố Cảng · căn riêng của bạn','Phố Cảng lane · your private room'));
        const enterButton=button(host,'',()=>enter());enterButton.append(ui3Icon('home',{size:20}),document.createTextNode(tr("Về nhà","Enter home")));enterButton.classList.add('a4-house-enter');enterButton.dataset.coach='home.enter';
        const quick=node(host,'div',null,'a4-house-quick');
        if(doors.length)button(online?caption:quick,tr("Chỉ đường","Directions"),async()=>{const p=game.pState.pos,door=doors.reduce((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)<Math.hypot(b.x-p.x,b.z-p.z)?a:b);(await import('./map2/index.js')).setDestination({...door,label:tr("Cửa căn hộ","Apartment entrance")});ctx.openApp('maps');});
        button(quick,tr('Trang trí','Decorate'),()=>{editor.open=true;focusText(editor.querySelector('select'));});
        if(online){button(quick,tr("Mua nội thất","Buy furniture"),()=>ctx.openApp('wallet',{page:'furniture'})).dataset.coach='home.furniture';button(quick,tr('Mời bạn tới nhà','Invite friends'),()=>ctx.openApp('friends'));for(const invite of state.invites||[])button(host,`${tr("Ghé nhà","Visit home")} ${invite.display_name}`,()=>enter({target:invite.owner_id}));}
        if(online){const permissions=node(host,'details',null,'a4-house-editor a4-house-access');accessPanel=permissions;node(permissions,'summary',tr('Ai được ghé nhà','Who can visit'));const permissionBody=node(permissions,'div',null,'a4-group');const access=el('select',undefined,'pc-input');access.setAttribute('aria-label',tr("Quyền ghé nhà","Home access"));for(const [i,label] of [tr("Chỉ bạn bè","Friends only"),tr("Cả Hội","Guild members"),tr("Ai cũng vào","Everyone"),tr("Khoá","Locked")].entries()){const o=el('option',label);o.value=HOME_ACCESS[i];access.append(o);}access.value=state.access;
          const limit=el('input',undefined,'pc-input');limit.type='number';limit.min=0;limit.max=8;limit.value=state.guest_limit;limit.setAttribute('aria-label',tr("Số khách tối đa","Guest limit"));permissionBody.append(access,limit);
          button(permissionBody,tr("Lưu quyền","Save access"),async()=>{if(await mutate({action:'settings',access:access.value,guestLimit:Number(limit.value)})){state=await call('');render();}});
          for(const id of state.blocks||[])button(permissionBody,tr("Bỏ chặn ","Unblock ")+id.slice(0,8),async()=>{if(await mutate({action:'unblock',target:id})){state=await call('');render();}});
          permissionBody.append(el('p',tr("Mời bạn qua Bạn bè → Tuỳ chọn → Mời tới nhà. Bạn bấm “Ghé nhà” khi chủ nhà đang ở nhà.","Invite friends through Friends → Options → Invite home. Choose Visit home while the host is at home.")));
        }
        const ownedFurniture=FURNITURE.filter(i=>!online||state.items.includes(i.id));
        const furnitureHeading=node(host,'div',null,'a4-section-heading');node(furnitureHeading,'h3',tr('Đồ nội thất · '+ownedFurniture.length+' món','Furniture · '+ownedFurniture.length+' items'));const buy=node(furnitureHeading,'button',tr('Mua thêm','Buy more'),'a4-inline-link');buy.type='button';buy.dataset.coach='home.furniture';buy.onclick=()=>ctx.openApp('wallet',{page:'furniture'});
        const inventory=node(host,'div',null,'a4-furniture-list');
        for(const item of FURNITURE.filter(i=>!online||state.items.includes(i.id))){const placed=state.layout.some(p=>p.item===item.id);const tile=action(inventory,'',()=>{selected=item.id;select.value=selected;for(const b of inventory.children)b.setAttribute('aria-pressed',String(b.dataset.item===selected));editor.open=true;},null);tile.className='a4-furniture';tile.dataset.item=item.id;node(tile,'span',null,'a4-furniture-art').append(furnitureArt(item.id));node(tile,'strong',lang==='en'?item.en:item.vi);const stateLine=node(tile,'small',null,placed?'a4-placed':'a4-stored');stateLine.append(ui3Icon(placed?'check':'box',{size:14}),document.createTextNode(placed?tr('Đã đặt','Placed'):tr('Trong kho','In storage')));}
        const editor=node(host,'details',null,'a4-house-editor');node(editor,'summary',tr('Trang trí · đặt & di chuyển đồ','Decorate · place & move furniture'));
        const editorBody=node(editor,'div',null,'a4-group');
        const select=el('select',undefined,'pc-input');select.dataset.coach='home.item';select.setAttribute('aria-label',tr("Chọn đồ nội thất","Choose furniture"));for(const item of FURNITURE.filter(i=>!online||state.items.includes(i.id))){const o=el('option',lang==='en'?item.en:item.vi);o.value=item.id;select.append(o);}if(![...select.options].some(o=>o.value===selected))selected=select.options[0]?.value||'';select.value=selected;select.onchange=()=>{selected=select.value;for(const b of inventory.children)b.setAttribute('aria-pressed',String(b.dataset.item===selected));};editorBody.append(select);for(const b of inventory.children)b.setAttribute('aria-pressed',String(b.dataset.item===selected));
        if(!select.options.length)host.append(el('p',tr("Chưa có đồ nội thất. Mở Ví để mua món đầu tiên nhé.","No furniture yet. Open Wallet to buy your first item.")));
        const fields=el('div',undefined,'a4-house-fields'),x=el('input',undefined,'pc-input'),z=el('input',undefined,'pc-input');for(const [input,label,max] of [[x,tr("Ô ngang (0–11)","Column (0–11)"),11],[z,tr("Ô dọc (0–9)","Row (0–9)"),9]]){input.type='number';input.min=0;input.max=max;input.value=2;const l=el('label',label);l.append(input);fields.append(l);}editorBody.append(fields);
        const rot=button(editorBody,tr("Xoay: ","Rotate: ")+rotation*90+'°',()=>{rotation=(rotation+1)%4;rot.textContent=tr("Xoay: ","Rotate: ")+rotation*90+'°';});
        const place=button(editorBody,tr("Đặt / di chuyển đồ","Place / move furniture"),async()=>{
          if(!select.value){status.hidden=false;status.textContent=tr("Mua đồ nội thất trong Ví trước nhé.","Buy furniture in Wallet first.");return;}
          const item=select.value,layout=[...state.layout.filter(p=>p.item!==item),{item,x:Number(x.value),z:Number(z.value),rotation}];
          if(!online&&!solo.items.includes(item))solo.items.push(item);
          if(!validLayout(layout,online?state.items:solo.items)){game.ui.toast(homeError('bad_layout'));return;}
          const requestAccount=account;
          if(await mutate({action:'layout',layout,revision:state.revision})){state=online?await call(''):solo;if(item==='home_plant'&&(!online||requestAccount===game.net?.economyAccountId?.()))game.resident?.signal('home:placed');render();}
        });
        place.dataset.coach='home.place';
        place.disabled=!select.options.length;
        for(const p of state.layout){const row=el('p',`${FURNITURE.find(i=>i.id===p.item)?.[lang==='en'?'en':'vi']} · (${p.x}, ${p.z}) · ${p.rotation*90}°`);button(row,tr("Cất đồ","Put away"),async()=>{if(await mutate({action:'layout',layout:state.layout.filter(i=>i.item!==p.item),revision:state.revision})){state=online?await call(''):solo;render();}});editorBody.append(row);}
        if(!online)node(host,'p',tr('Bản chơi một mình: lưu tại máy, nội thất thử tự do.','Solo: saved on this device, with furniture available to try.'),'a4-note');
        ctx.shell?.setHeader?.({action:online?{label:tr('Quyền ghé nhà','Visit access'),icon:'lock',onClick:()=>{if(accessPanel){accessPanel.open=true;accessPanel.scrollIntoView({block:'nearest'});}}}:null});
      }render();
    }});
  // Entrances use actual RB01 footprints, shared by any number of account apartments.
  const d=rbData(),doors=[];
  for(let b=0;b<d.nB;b++){
    if(d.dead[b]||d.floors[b]<3)continue;const start=d.vStart[b],end=d.vStart[b+1];let cx=0,cz=0;
    for(let v=start;v<end;v++){cx+=d.x[v];cz+=d.z[v];}cx/=(end-start);cz/=(end-start);
    if(Math.hypot(cx,cz)>1800)continue;
    let best=null;for(let v=start;v<end;v++){const j=v+1===end?start:v+1,x=(d.x[v]+d.x[j])/2,z=(d.z[v]+d.z[j])/2,len=Math.hypot(d.x[v]-d.x[j],d.z[v]-d.z[j]);if(!best||len>best.len)best={x,z,len};}
    if(best){const len=Math.hypot(best.x-cx,best.z-cz)||1;doors.push({x:best.x+(best.x-cx)/len*1.4,z:best.z+(best.z-cz)/len*1.4});}
  }
  doors.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));doors.splice(80);
  api.doors=doors;
  addInteraction(pos=>room?[]:doors.map(p=>({...p,d:Math.hypot(pos.x-p.x,pos.z-p.z)})).filter(p=>p.d<4).map(p=>({kind:'home',label:tr("Cửa căn hộ · Nhà của tôi","Apartment entrance · My home"),d:p.d,run:()=>enter()})));
  return api;
}
