import { SPAWNS } from '../shared/spawns.js';
import { icon } from '../ui3/icon.js';
import { blurText } from '../ui/soft_focus.js';
import {loadContentTable,contentText,uiSlice,uiUpper,setUiText} from '../shared/ui_text.js';
import { tr, add, action, iconButton, avatar, body, tabs, tabCount, heading, status, row, lifecycle } from './social-ui.js';

// Game-specific contact actions are supplied by apps.js, their existing owner.
export function registerFriends(registerPhoneApp, contacts) {
  let host,ctx,root,current='friends',selected=null,people=[],prefs={},off=[],groupView,timer;
  const life=lifecycle();
  const back=()=>{if(selected||current!=='friends'){selected=null;current='friends';render();return true;}return false;};
  const app={id:'friends',title:{vi:'Bạn bè',en:'Friends'},icon:'friends',order:4,solo:true,unified:true,
    mount(node,context,params){app.unmount();host=node;ctx=context;life.mount(ctx);off.push(ctx.net?.social?.on?.('friend',()=>{if(!selected)render();}));app.onParams(params);},
    onParams(params={}){selected=null;current=({contacts:'met',together:'together',classmates:'suggestions',groups:'groups'})[params?.tab]||params?.tab||'friends';if(params?.who){detail(params.who);return true;}render();return true;},
    preview(node,context){met(body(node),{context,preview:true,openPerson:person=>context.open('contacts',{who:person})});},
    onBack:back,
    unmount(){life.dispose();off.forEach(fn=>fn?.());off=[];groupView?.destroy();groupView=null;clearTimeout(timer);host=null;ctx=null;people=[];prefs={};selected=null;},
  };
  registerPhoneApp(app);
  function header(title=tr(ctx,'Bạn bè','Friends')) {
    ctx.shell?.setTabs(null);ctx.shell?.setHeader({title,subtitle:'',onBack:back,action:ctx.solo||selected?null:{label:tr(ctx,'Thêm bạn','Add friend'),icon:'friend-add',onClick:()=>{selected={};current='add';render();}}});
  }
  function render(){
    if(!host)return;
    groupView?.destroy();groupView=null;clearTimeout(timer);
    const token=life.next();root=body(host);root.classList.add('social-friends');header();
    if(ctx.solo&&['groups','together','add'].includes(current)){status(root,tr(ctx,'Kết nối trực tuyến để dùng mục này.','Connect online to use this view.'));return;}
    if(current==='add'){invite(root,token);return;}
    if(current==='groups'){groups(root);return;}
    if(current==='together'){together(root);return;}
    const navigation=tabs(root,[['friends',tr(ctx,'Bạn bè','Friends')],['met',tr(ctx,'Người đã gặp','People met')],['suggestions',tr(ctx,'Gợi ý','Suggestions')]],current,id=>{current=id;render();});
    if(current==='suggestions'){if(ctx.solo)status(root,tr(ctx,'Kết nối trực tuyến để dùng mục này.','Connect online to use this view.'));else cohort(root,token);return;}
    if(current==='met'){met(root);return;}
    const title=heading(root,tr(ctx,'Đang chơi','Playing now')),list=add(root,'div',null,'social-list'),note=status(root);
    const offline=add(root,'details',null,'social-offline');offline.hidden=true;const offlineTitle=add(offline,'summary'),offlineList=add(offline,'div',null,'social-list');
    if(ctx.solo)status(list,tr(ctx,'Kết nối trực tuyến để xem bạn bè.','Connect online to see friends.'));
    else load();
    met(root);
    if(ctx.solo)return;
    partyCard(root,token);
    const privacy=add(root,'footer',null,'social-privacy');privacy.append(icon('eye',{size:16}));const privacyCopy=add(privacy,'span',tr(ctx,'Quản lý thông tin bạn bè nhìn thấy.','Manage what friends can see.'));
    const privacyButton=action(privacy,tr(ctx,'Riêng tư','Privacy'),()=>{selected={};current='add';render();});privacyButton.setAttribute('aria-label',tr(ctx,'Thêm bạn & quyền riêng tư','Add friends & privacy'));
    async function load(){
      try{
        const r=await ctx.net?.social?.http?.friends?.();if(!life.valid(token))return;
        if(!r?.ok)throw Error(tr(ctx,'Chưa tải được bạn bè.','Could not load friends.'));
        people=r.friends||[];prefs=r.prefs||{};list.replaceChildren();
        privacyCopy.textContent=prefs.showArea===true?tr(ctx,'Bạn bè thấy khu bạn đang ở.','Friends can see your area.'):tr(ctx,'Khu bạn đang ở được ẩn với bạn bè.','Your area is hidden from friends.');
        tabCount(navigation,'friends',people.length);offlineList.replaceChildren();const absent=people.filter(f=>!f.online).length;offline.hidden=!absent;offlineTitle.textContent=`${absent} ${tr(ctx,'bạn ngoại tuyến','friends offline')}`;
        title.textContent=tr(ctx,'Đang chơi','Playing now')+' · '+people.filter(f=>f.online).length;
        if(!people.length)status(list,tr(ctx,'Chưa có bạn bè. Dùng mã kết bạn để gặp nhau nhé.','No friends yet. Exchange friend codes to meet up.'));
        else if(people.every(f=>!f.online))status(list,tr(ctx,'Bạn bè đang ngoại tuyến.','Your friends are offline.'));
        for(const f of [...people].sort((a,b)=>Number(!!b.online)-Number(!!a.online))){
          const person={id:Number(f.fno),label:f.displayName||`#${f.fno}`,kind:'player',data:f};
          const item=add(f.online?list:offlineList,'article',null,'social-friend');avatar(item,person.label,f.online);
          const copy=add(item,'div',null,'social-copy');add(copy,'strong',person.label);const presence=f.online?tr(ctx,'Đang trực tuyến','Online'):tr(ctx,'Ngoại tuyến','Offline'),place=f.area&&(SPAWNS.find(s=>s.id===f.area)?.name||tr(ctx,'Trong phố','In town'));
          const preview=add(copy,'span',place?tr(ctx,'Ở ','At ')+place:presence,'social-preview');preview.setAttribute('aria-label',presence+(place?' · '+place:''));
          iconButton(item,'chat-pair',tr(ctx,'Nhắn cho ','Message ')+person.label,()=>ctx.openApp('messages',{who:{...person,...f}}));
          iconButton(item,'more',tr(ctx,'Tuỳ chọn cho ','Options for ')+person.label,()=>detail(person));
        }
      }catch(e){if(life.valid(token)){note.textContent=e.message;action(list,tr(ctx,'Thử lại','Retry'),render);}}
    }
  }
  function met(parent,{context=ctx,preview=false,openPerson=detail}={}){
    const showAll=preview||current==='met';
    const entries=contacts.entries(context.game,context.solo,[],context.lang),top=add(parent,'div',null,'social-section-head');heading(top,tr(context,'Người đã gặp','People met'));
    const list=add(parent,'div',null,'social-list');
    if(!entries.npcs.length)status(list,tr(context,'Trò chuyện với ai trong phố, người ấy sẽ có tên ở đây.','People you talk to around town will appear here.'));
    if(!showAll&&entries.npcs.length>2)action(top,tr(context,'Xem cả ','See all ')+entries.npcs.length+tr(context,' người',' people'),()=>{current='met';render();}).classList.add('social-link');
    for(const person of showAll?entries.npcs:entries.npcs.slice(0,2)){
      const fromCatalog=preview&&person.data?.quest3, resident=tr(context,'Cư dân trong phố','City resident');
      const parts=fromCatalog?[resident]:person.label.split(/\s+[—–·]\s+/);
      const item=add(list,'article',null,'social-npc-row'),contact=row(item,parts[0],parts.slice(1).join(' · ')||resident,()=>openPerson(person));contact.classList.add('social-npc');
      if(fromCatalog)loadContentTable('content/dot3q/npcs.json').then(table=>{
        const npc=table.npcs.find(n=>n.id===person.id);
        if(!npc||!contact.isConnected)return;
        const name=contentText(npc,'name',context.lang);
        setUiText(contact.querySelector('strong'),name);
        setUiText(contact.querySelector('.social-avatar'),uiUpper(uiSlice(name,0,1),context.lang));
      }).catch(()=>{}); // Keep the localized resident label when the catalog is unavailable.
      const ride=person.id==='tour_lam'||/xe ôm/i.test(person.data?.name?.vi||'');
      const ask=()=>preview?context.open('quests'):context.notify({app:'quests',title:contacts.taskHint(context.game,context.lang)});
      const cta=action(item,ride?tr(context,'Gọi xe','Call a ride'):tr(context,'Hỏi việc','Ask about tasks'),()=>ride?callRide(person,context):ask());cta.insertBefore(icon(ride?'bike':'briefcase',{size:18}),cta.firstChild);cta.dataset.coach=ride?'contact.moto':'contact.'+person.id+'.work';
    }
    if(!preview)for(const person of entries.club)row(list,person.label,tr(context,'Thành viên Hội','Club member'),()=>openPerson(person));
    if(!entries.npcs.some(person=>person.id==='tour_lam'||/xe ôm/i.test(person.data?.name?.vi||'')))action(parent,tr(context,'Gọi xe máy gần đây','Call a nearby motorbike'),()=>contacts.callNearbyMoto(context)).dataset.coach='contact.moto';
  }
  function callRide(person,context=ctx){if(person.id==='tour_lam'&&context.game?.tourQuest==='story.5.3'){window.dispatchEvent(new CustomEvent('hp3d:contact:ride',{detail:{npcId:'tour_lam'}}));context.close();}else contacts.callNearbyMoto(context);}
  function partyCard(parent,token){
    const card=add(parent,'section',null,'social-card social-group'),top=add(card,'div',null,'social-section-head');top.append(icon('friends',{size:24}));heading(top,tr(ctx,'Nhóm chuyến đi','Journey group'));const count=add(top,'span','','social-party-count');
    const note=status(card,tr(ctx,'Đang tải nhóm…','Loading party…')),slots=add(card,'div',null,'social-party-slots');
    const open=()=>{current='groups';render();},buttons=add(card,'div',null,'social-actions');const manage=action(buttons,tr(ctx,'Quản lý nhóm','Manage group'),open,true);manage.insertBefore(icon('flag',{size:18}),manage.firstChild);action(buttons,tr(ctx,'Chơi cùng bạn','Play together'),()=>{current='together';render();});
    const paint=party=>{const members=party?.members||[];count.textContent=`${members.length}/4`;slots.replaceChildren();slots.setAttribute('aria-label',tr(ctx,'Thành viên nhóm','Party members'));
      for(const m of members.slice(0,4)){const a=avatar(slots,m.display_name);a.setAttribute('aria-hidden','false');a.setAttribute('role','img');a.setAttribute('aria-label',m.display_name);}
      for(let i=members.length;i<4;i++)iconButton(slots,'plus',tr(ctx,'Mời bạn vào nhóm','Invite a friend to the party'),open).classList.add('social-empty-slot');
      note.textContent=members.length?tr(ctx,'Còn ','')+(4-members.length)+tr(ctx,' chỗ · Mời bạn đi cùng.',' slots free · Invite a friend.'):tr(ctx,'Chưa lập nhóm · Mời bạn đi cùng.','No party yet · Invite a friend.');
    };
    Promise.resolve(ctx.net?.platform?.('party')).then(r=>{if(!life.valid(token))return;if(r?.ok)paint(r.data);else note.textContent=tr(ctx,'Chưa tải được nhóm. Mở nhóm để thử lại.','Could not load party. Open groups to retry.');}).catch(()=>{if(life.valid(token))note.textContent=tr(ctx,'Chưa tải được nhóm. Mở nhóm để thử lại.','Could not load party. Open groups to retry.');});
  }
  function detail(person){
    selected=person;const token=life.next();root=body(host);header(person.label);
    const card=add(root,'section',null,'social-card');avatar(card,person.label,person.data?.online);heading(card,person.label);
    const actions=add(card,'div',null,'social-actions');
    action(actions,tr(ctx,'Gọi','Call'),()=>{ctx.game?.resident?.signal('call:'+person.id);if(ctx.solo){const call=body(host);contacts.callScreen(call,ctx,person);}else ctx.openApp('calls',{who:person});}).dataset.coach='contact.'+person.id+'.call';
    if(!ctx.solo)action(actions,tr(ctx,'Nhắn','Message'),()=>ctx.openApp('messages',{who:{...person,dm:person.data?.dm}}));
    if(Number.isFinite(person.x)&&Number.isFinite(person.z))action(actions,tr(ctx,'Chỉ đường','Directions'),()=>{contacts.setDestination({...person,label:person.label});ctx.openApp('maps');});
    if(person.kind!=='npc'&&!ctx.solo){
      const target=person.kind==='player'?{friendNo:person.id}:{target:person.id};
      action(actions,tr(ctx,'Ghé nhà','Visit home'),()=>ctx.game.home?.enter(target));
      action(actions,tr(ctx,'Mời tới nhà','Invite home'),async()=>{
        const note=status(card);try{const r=await ctx.net.home('/edit',{action:'invite',...target,requestId:crypto.randomUUID()});if(life.valid(token))note.textContent=r?.ok?tr(ctx,'Đã mời. Vào nhà và nhắn bạn bấm Ghé nhà.','Invitation sent. Enter your home and ask your friend to tap Visit home.'):tr(ctx,'Chưa mời được.','Could not invite.');}catch{if(life.valid(token))note.textContent=tr(ctx,'Không kết nối được.','Could not connect.');}
      });
    }
    if(person.id==='tour_lam')action(actions,tr(ctx,'Gọi xe','Call a ride'),()=>{if(ctx.game?.tourQuest==='story.5.3'){window.dispatchEvent(new CustomEvent('hp3d:contact:ride',{detail:{npcId:'tour_lam'}}));ctx.close();}else contacts.callNearbyMoto(ctx);});
    if(person.kind==='npc'){
      action(actions,tr(ctx,'Hỏi việc','Ask about tasks'),()=>ctx.notify({app:'quests',title:contacts.taskHint(ctx.game,ctx.lang)}));
      if(/xe ôm/i.test(person.data?.name?.vi||''))action(actions,tr(ctx,'Gọi xe ôm','Call a motorbike taxi'),()=>contacts.callNearbyMoto(ctx));
    }else if(person.kind==='player'){
      action(actions,tr(ctx,'Huỷ kết bạn','Remove friend'),()=>confirmAction(card,tr(ctx,'Huỷ kết bạn với người này?','Remove this friend?'),()=>ctx.net.social.http.remove(person.id),token));
      action(actions,tr(ctx,'Chặn','Block'),()=>confirmAction(card,tr(ctx,'Chặn người này?','Block this person?'),()=>ctx.net.social.http.block(person.id),token));
    }
  }
  function confirmAction(parent,text,send,token){
    const panel=add(parent,'section',null,'social-card');status(panel,text);const note=status(panel);
    const yes=action(panel,tr(ctx,'Đồng ý','Confirm'),async()=>{
      if(yes.disabled)return;yes.disabled=true;
      try{const r=await send();if(!life.valid(token))return;if(r?.ok){selected=null;current='friends';render();}else {note.textContent=tr(ctx,'Chưa thực hiện được. Thử lại nhé.','Could not complete. Please retry.');yes.disabled=false;}}
      catch{if(life.valid(token)){note.textContent=tr(ctx,'Không kết nối được.','Could not connect.');yes.disabled=false;}}
    });action(panel,tr(ctx,'Huỷ','Cancel'),()=>panel.remove());yes.focus();
  }
  function together(parent){
    heading(parent,tr(ctx,'Chơi cùng bạn','Play together'));
    for(const [selector,vi,en] of [['.pc-platform-launch','Nhóm, thư & tin mới','Party, mail & news'],['#voiceToggle','Trò chuyện bằng giọng nói','Voice chat']]){
      const target=document.querySelector(selector);if(target)action(parent,tr(ctx,vi,en),()=>{ctx.close();target.click();});
    }
    action(parent,tr(ctx,'Bạn đồng khoá','Newcomer buddies'),()=>{current='suggestions';render();});
    action(parent,tr(ctx,'Nhóm chuyến đi','Journey groups'),()=>{current='groups';render();});
  }
  function groups(parent){
    heading(parent,tr(ctx,'Nhóm chuyến đi','Journey groups'));
    action(parent,tr(ctx,'Quản lý nhóm & lời mời','Manage party & invitations'),()=>{const target=document.querySelector('.pc-platform-launch');if(target){ctx.close();target.click();}else status(parent,tr(ctx,'Nhóm chưa sẵn sàng.','Party is unavailable.'));});
    action(parent,tr(ctx,'Mở nhiệm vụ nhóm','Open group missions'),()=>ctx.openApp('talents',{tab:'group'}),true);
  }
  function cohort(parent,token){
    add(parent,'p',tr(ctx,'Chỉ gợi ý người cùng giai đoạn đã chủ động tìm bạn. Không tự kết bạn hay vào nhóm. Gợi ý hết hạn sau hai phút.','Only opted-in newcomers at the same stage are suggested. Friends and groups require your choice. Suggestions expire in two minutes.'));
    const note=status(parent),list=add(parent,'div',null,'social-list');
    const search=action(parent,tr(ctx,'Tìm bạn đồng khoá','Find newcomer buddies'),async()=>{
      if(search.disabled)return;search.disabled=true;
      try{
        const owner=ctx.net?.hudIdentity?.().playerId,r=await ctx.net?.quest3?.residentCohort?.(owner);if(!life.valid(token))return;
        if(!r?.ok)throw Error(tr(ctx,'Chưa tìm được bạn. Thử lại nhé.','Could not search. Please retry.'));
        list.replaceChildren();
        if(r.data.npc){
          note.textContent=tr(ctx,'Linh · NPC: chưa có bạn phù hợp. Tập ở đây rồi thử lại với bạn thật nhé.','Linh · NPC: no suitable buddy yet. Practise here and try with a real friend later.');
          for(const [id,event,vi,en] of [['friend','social:friend','Tập kết bạn với Linh · NPC','Practise befriending Linh · NPC'],['group','social:group','Tập mời Linh vào nhóm · NPC','Practise a group invitation · NPC'],['chat','social:chat','Chào Linh · NPC','Greet Linh · NPC']])action(list,tr(ctx,vi,en),()=>ctx.game?.resident?.signal(event,{npc:true})).dataset.coach='social.npc.'+id;
        }else{note.textContent=tr(ctx,'Trao mã kết bạn qua mục Thêm bạn; mỗi lời mời cần người nhận đồng ý.','Exchange friend codes using Add friend; each invitation needs the recipient’s consent.');for(const member of r.data.members||[])add(list,'p',member.displayName+' · '+member.id);}
        ctx.game?.resident?.signal('social:cohort');clearTimeout(timer);timer=setTimeout(()=>{if(life.valid(token)){list.replaceChildren();note.textContent=tr(ctx,'Gợi ý đã hết hạn. Tìm lại nhé.','Suggestions expired. Search again.');}},120000);
      }catch(e){if(life.valid(token))note.textContent=e.message;}finally{if(life.valid(token))search.disabled=false;}
    });search.disabled=ctx.solo;search.dataset.coach='social.cohort';
  }
  function invite(parent,token){
    heading(parent,tr(ctx,'Kết bạn','Add a friend'));const note=status(parent);
    if(ctx.solo){note.textContent=tr(ctx,'Kết nối trực tuyến để dùng mã kết bạn.','Connect online to use friend codes.');return;}
    const api=ctx.net.social.http;
    const make=action(parent,tr(ctx,'Tạo mã kết bạn','Create friend code'),async()=>{
      if(make.disabled)return;make.disabled=true;
      try{const r=await api.makeCode();if(!life.valid(token))return;note.textContent=r?.ok?tr(ctx,'Mã dùng một lần: ','One-time code: ')+r.code:tr(ctx,'Chưa tạo được mã.','Could not create a code.');if(r?.ok&&r.expiresAt){add(parent,'p',tr(ctx,'Hết hạn lúc: ','Expires at: ')+new Date(r.expiresAt).toLocaleTimeString(ctx.lang==='en'?'en-GB':'vi-VN'));clearTimeout(timer);timer=setTimeout(()=>{if(life.valid(token))note.textContent=tr(ctx,'Mã đã hết hạn. Tạo mã mới nhé.','Code expired. Create a new code.');},Math.max(0,Date.parse(r.expiresAt)-Date.now()));}}
      catch{if(life.valid(token))note.textContent=tr(ctx,'Không kết nối được.','Could not connect.');}finally{if(life.valid(token))make.disabled=false;}
    });
    const form=add(parent,'form',null,'social-composer'),input=add(form,'input');input.placeholder=tr(ctx,'Mã kết bạn','Friend code');input.setAttribute('aria-label',input.placeholder);input.autocomplete='off';
    const redeem=action(form,tr(ctx,'Đổi mã','Redeem'),()=>{},true);redeem.type='submit';redeem.dataset.coach='social.friend';
    form.addEventListener('submit',async e=>{e.preventDefault();if(redeem.disabled||!input.value.trim())return;redeem.disabled=true;blurText(input);
      try{
        const code=input.value.trim();const r=await api.redeem(code);if(!life.valid(token))return;
        if(r?.error==='friend_confirm'){
          const panel=add(parent,'section',null,'social-card');
          status(panel,tr(ctx,'Người này thuộc nhóm tuổi khác bạn. Chỉ kết bạn khi bạn biết và tin tưởng họ; không chia sẻ thông tin cá nhân.','This person is in a different age group. Only add people you know and trust; do not share personal information.'));
          const yes=action(panel,tr(ctx,'Tôi đồng ý kết bạn','I agree to add this friend'),async()=>{if(yes.disabled)return;yes.disabled=true;try{const confirmed=await api.redeem(code,{confirm:true});if(life.valid(token)){done(confirmed);panel.remove();}}catch{if(life.valid(token))note.textContent=tr(ctx,'Không kết nối được.','Could not connect.');}});
          action(panel,tr(ctx,'Huỷ','Cancel'),()=>panel.remove());yes.focus();
        }else done(r);
      }catch{if(life.valid(token))note.textContent=tr(ctx,'Không kết nối được.','Could not connect.');}finally{if(life.valid(token))redeem.disabled=false;}
    });
    function done(r){note.textContent=r?.ok?tr(ctx,'Đã kết bạn.','Friend added.'):tr(ctx,'Mã không hợp lệ, hết hạn hoặc chưa thể kết bạn.','The code is invalid, expired or friendship is unavailable.');if(r?.ok){input.value='';ctx.game?.resident?.signal('social:friend');}}
    heading(parent,tr(ctx,'Quyền riêng tư','Privacy'));
    const controls=add(parent,'div');
    api.friends().then(r=>{if(!life.valid(token)||!r?.ok)return;prefs=r.prefs||{};
      for(const [key,vi,en] of [['showArea','Cho bạn bè thấy khu vực đang ở','Show my area to friends'],['showOnline','Cho bạn bè thấy trạng thái trực tuyến','Show when I am online'],['teaInvites','Nhận lời mời trà đá','Receive tea invitations']]){
        const label=add(controls,'label',null,'social-check'),box=add(label,'input');box.type='checkbox';box.checked=!!prefs[key];add(label,'span',tr(ctx,vi,en));
        box.addEventListener('change',async()=>{const value=box.checked;box.disabled=true;try{const r=await api.setPrefs({[key]:value});if(life.valid(token)){if(r?.ok)prefs[key]=value;else box.checked=!!prefs[key];}}catch{if(life.valid(token))box.checked=!!prefs[key];}finally{if(life.valid(token))box.disabled=false;}});
      }
    }).catch(()=>{if(life.valid(token))status(controls,tr(ctx,'Chưa tải được cài đặt riêng tư. Quay lại để thử lại.','Privacy settings unavailable. Return to retry.'));});
  }
}
