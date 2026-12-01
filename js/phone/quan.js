import {placeById} from '../shared/interior.js';
import {PLACE_TEXT} from '../interior/place_text.js';
import {contentText,userText,drawUiText} from '../shared/ui_text.js';
import {checkBoardText} from '../shared/board_text.js';
import {appBody,node} from './apps4-ui.js';
import {icon as ui3Icon} from '../ui3/icon.js';
import * as THREE from 'three';
import {DISHES,dish,cookingPreview,cleanQuanName,inQuanZone,QUAN_ZONE,QUAN_DAILY_CAP,QUAN_VERSION,vnDay} from '../shared/quan.js';
import {event as audioEvent} from '../audio.js';
import {settleQuanRequest} from './quan_pending.js';
const KEY='hp3d.quan.solo.v1';
const visuals=new WeakMap();
const e=(tag,text,parent,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;parent.append(n);return n;};
function readSolo(){try{return JSON.parse(localStorage.getItem(KEY))||{};}catch{return {};}}
function writeSolo(s){localStorage.setItem(KEY,JSON.stringify(s));}
function makeVisual(game){
 const group=new THREE.Group();game.scene?.add(group);
 let lastVisual='';
 const mat=color=>new THREE.MeshStandardMaterial({color,roughness:.8});
 const red=mat('#ad3434'),wood=mat('#8d5a39'),metal=mat('#9bb1aa'),blue=mat('#247a85'),shirt=mat('#c97848'),skin=mat('#d8a677');
 const box=(parent,w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o;};
 const cylinder=(parent,r,h,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,10),m);o.position.set(x,y,z);parent.add(o);return o;};
 function model(stall){
  const g=new THREE.Group(),y=game.surfaceY?.(stall.x,stall.z,3)??0;g.position.set(stall.x,y,stall.z);group.add(g);
  box(g,1.7,.12,.8,0,.9,0,wood);for(const x of [-.68,.68])for(const z of [-.28,.28])box(g,.06,.88,.06,x,.44,z,metal);
  box(g,1.9,.1,1,0,2.1,0,red);for(const x of [-.8,.8])box(g,.04,1.15,.04,x,1.5,0,metal);
  for(const x of [-1.25,1.25]){cylinder(g,.22,.08,x,.38,.7,blue);cylinder(g,.04,.38,x,.19,.7,metal);}
  for(const x of [-.55,.55])cylinder(g,.19,.06,x,.99,0,metal);
  if(Number(stall.stock)>0){
   box(g,.44,.65,.24,0,1.05,1.55,shirt);cylinder(g,.17,.32,0,1.54,1.55,skin);
   for(const x of [-.13,.13])box(g,.1,.52,.1,x,.48,1.55,blue);
  }
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const c=canvas.getContext('2d');c.fillStyle='#fff1cf';c.fillRect(0,0,512,96);c.fillStyle='#173e42';c.font='bold 38px sans-serif';c.textAlign='center';const text=userText(checkBoardText(stall.name, {freeSay: true}))||contentText(PLACE_TEXT,'stall_default',document.documentElement?.lang==='en'?'en':'vi');drawUiText(c,text,256,61,490);
  const tex=new THREE.CanvasTexture(canvas),signMaterial=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}),sign=new THREE.Mesh(new THREE.PlaneGeometry(2.1,.39),signMaterial);sign.position.set(0,1.83,.53);g.add(sign);g.userData.tex=tex;g.userData.signMaterial=signMaterial;
 }
 const sync=stalls=>{const open=stalls.filter(s=>s&&s.open!==false),signature=JSON.stringify(open.map(s=>[s.account_id,s.name,s.x,s.z,s.stock]));if(signature===lastVisual)return;lastVisual=signature;for(const child of [...group.children]){child.userData.tex?.dispose();child.userData.signMaterial?.dispose();child.traverse(o=>{o.geometry?.dispose();});group.remove(child);}for(const s of open)if(!s.mode||s.mode==='cart')model(s);};
 return {sync,dispose(){sync([]);game.scene?.remove(group);}};
}
function visualFor(game){let v=visuals.get(game);if(!v){v=makeVisual(game);visuals.set(game,v);}return v;}
export function initQuanWorld(game){
 const visual=visualFor(game);
 const update=async()=>{try{const r=game.net?.online?await game.net.quan():soloState(game);if(r?.ok){visual.sync([r.stall,...(r.nearby||[])]);game.interior?.setQuanPlaces?.([r.stall,...(r.nearby||[])].filter(Boolean));}}catch{}};
 update();setInterval(update,20000);
}
function soloState(game){const s=readSolo(),day=vnDay(Date.now());if(s.day!==day){s.day=day;s.earned=0;}const p=game?.pState?.pos;return {ok:true,stall:s.stall||null,dailyEarned:s.earned||0,food:Object.entries(s.food||{}).map(([dish_id,quantity])=>({dish_id,quantity})),nearby:[],dishes:DISHES,zone:QUAN_ZONE,cap:QUAN_DAILY_CAP,version:QUAN_VERSION,soloBalance:s.balance??150000,position:p};}
function soloAction(game,b){
 const s=readSolo(),day=vnDay(Date.now());if(s.day!==day){s.day=day;s.earned=0;}
 s.balance??=150000;s.food??={};const p=game?.pState?.pos,st=s.stall,d=dish(st?.dish_id);
 const near=()=>p&&st&&(st.mode&&st.mode!=='cart'?game.interior?.snapshot?.location==='quan:'+(st.account_id||'solo'):Math.hypot(p.x-st.x,p.z-st.z)<=6);
 let error=null;
 if(b.kind==='open'){
  const name=cleanQuanName(b.name);if(!name||!dish(b.dishId))error='Tên quán hoặc món chưa hợp lệ.';
  else if(!p||(!(b.mode&&b.mode!=='cart')&&!inQuanZone(p.x,p.z))||(b.mode&&b.mode!=='cart'&&(!placeById(b.facade)||Math.hypot(p.x-placeById(b.facade).x,p.z-placeById(b.facade).z)>6)))error='Đứng ở lối chợ Sắt rồi mở quán nhé.';
  else if(st&&st.dish_id!==b.dishId&&st.stock>0)error='Dùng hết món đã nấu trước khi đổi thực đơn nhé.';
  else if(b.mode&&b.mode!=='cart'&&st?.mode!==b.mode&&s.balance<5000)error='Ví chưa đủ tiền thuê gian.';
  else {if(b.mode&&b.mode!=='cart'&&st?.mode!==b.mode)s.balance-=5000;s.stall={account_id:'solo',mode:b.mode||'cart',facade:b.facade||null,name,zone:QUAN_ZONE.id,x:p.x,z:p.z,open:true,dish_id:b.dishId,stock:st?.dish_id===b.dishId?st.stock:0,ingredients:st?.ingredients||0};}
 }else if(b.kind==='close'){if(st)st.open=false;}
 else if(b.kind==='ingredients'){
  if(!p||(st?.mode&&st.mode!=='cart'?!near():Math.hypot(p.x-QUAN_ZONE.x,p.z-QUAN_ZONE.z)>30))error='Đến chợ Sắt mua nguyên liệu nhé.';
  else if(!st||!Number.isInteger(b.quantity)||b.quantity<1||b.quantity>10||s.balance<b.quantity*500||st.ingredients+b.quantity>80)error='Chưa đủ tiền hoặc túi nguyên liệu đã đầy.';
  else{s.balance-=b.quantity*500;st.ingredients+=b.quantity;}
 }else if(b.kind==='cook'){
  if(!st?.open||!near()||!Number.isInteger(b.quantity)||b.quantity<1||b.quantity>5||st.ingredients<b.quantity||st.stock+b.quantity>40)error='Về quán, kiểm tra nguyên liệu và chỗ chứa nhé.';
  else{st.ingredients-=b.quantity;st.stock+=b.quantity;}
 }else if(b.kind==='npc'){
  const profit=d?.price-d?.cost;
  if(!st?.open||!near()||!st.stock)error='Về quán và nấu món trước nhé.';
  else if(Date.now()-(st.lastNpc||0)<30000)error='Khách mới đang đi tới, chờ một chút nhé.';
  else if(s.earned+profit>QUAN_DAILY_CAP)error='Hôm nay quán đã đạt trần thu nhập.';
  else{st.stock--;st.lastNpc=Date.now();s.earned+=profit;s.balance+=profit;}
 }else if(b.kind==='take'){
  if(!st?.open||!near()||!st.stock||s.food[st.dish_id]>=40)error='Về quán, nấu món rồi lấy một phần nhé.';
  else{st.stock--;s.food[st.dish_id]=(s.food[st.dish_id]||0)+1;}
 }else if(b.kind==='eat'){
  if(!dish(b.dishId)||!s.food[b.dishId])error='Túi chưa có món này.';else s.food[b.dishId]--;
 }
 if(error)return {ok:false,error};writeSolo(s);return {ok:true};
}
export function createQuanApp(){
 let unmount=()=>{};
 return {id:'quan',title:{vi:'Quán',en:'Food stall'},icon:'quan',order:45,solo:true,
 mount(target,ctx){
  unmount();const host=appBody(target,'quan');host.classList.add('pc-kit');const lang=ctx.lang,visual=visualFor(ctx.game),en=lang==='en',tr=(vi,english)=>lang==='en'?english:vi;
  let alive=true,retired=false,timer,state=null,pending=null,sending=false;
  const solo=ctx.solo,net=ctx.net,account=solo?null:net?.economyAccountId?.(),pendingKey=account?`hp3d.quan.pending.v1:${account}`:null;
  const stopView=()=>{alive=false;if(timer!==undefined){clearInterval(timer);timer=undefined;}host.replaceChildren();};
  // A view may close for the minigame; only a changed owner retires its continuation.
  const current=()=>{
   if(retired)return false;
   if(solo||(account&&ctx.net===net&&net?.economyAccountId?.()===account))return true;
   retired=true;stopView();return false;
  };
  const clearPending=b=>{
   if(!current()||pending?.requestId!==b.requestId)return;
   pending=null;
   if(pendingKey)try{if(JSON.parse(localStorage.getItem(pendingKey)||'null')?.requestId===b.requestId)localStorage.removeItem(pendingKey);}catch{}
  };
  if(pendingKey)try{pending=JSON.parse(localStorage.getItem(pendingKey)||'null');}catch{pending=null;}
  const message=code=>{
   const vi={place_invalid:'Chỗ này chưa phải vỉa hè mở quán. Tìm lối cạnh chợ Sắt nhé.',too_crowded:'Đoạn này đông quán rồi, dịch xa ít nhất 5 m nhé.',market_far:'Đến gần chợ Sắt để mua nguyên liệu nhé.',stall_far:'Lại gần quán rồi thử nhé.',no_ingredients:'Hết nguyên liệu hoặc quầy đã đầy.',stock_remaining:'Dùng hết món đã nấu trước khi đổi thực đơn nhé.',npc_wait:'Khách mới đang đi tới, chờ một chút nhé.',daily_cap:'Hôm nay quán đã đạt trần thu nhập.',bag_full:'Túi món đã đầy.',no_food:'Túi chưa có món này.',insufficient_funds:'Ví chưa đủ tiền.',network:'Mạng chập chờn, thử lại cùng lượt nhé.',offline:'Mạng chập chờn, thử lại cùng lượt nhé.'};
   const english={place_invalid:'Find the market sidewalk to set up your stall.',too_crowded:'This stretch is busy. Move at least 5 m away.',market_far:'Go near Chợ Sắt to buy ingredients.',stall_far:'Move closer to the stall.',no_ingredients:'Not enough ingredients or the counter is full.',stock_remaining:'Use the cooked servings before changing the menu.',npc_wait:'The next customer is on the way.',daily_cap:'Your stall has reached today’s income cap.',bag_full:'Your food bag is full.',no_food:'This dish is not in your bag.',insufficient_funds:'Not enough money.',network:'Connection uncertain. Retry the same request.',offline:'Connection uncertain. Retry the same request.'};
   return (en?english:vi)[code]||tr('Chưa làm được, thử lại nhé.','Could not do that. Please retry.');
  };
  const notify=message=>{if(!current()||!alive)return;let n=host.querySelector('[role=status]');if(!n)n=e('p',null,host);n.role='status';n.textContent=message;};
  const call=async b=>{if(!current())return {ok:false,error:'account_changed'};return solo?soloAction(ctx.game,b):net.quan(b);};
  async function refresh(){if(!current()||!alive)return;const r=solo?soloState(ctx.game):await net.quan();if(!current()||!alive)return;if(!r.ok){notify(message(r.error));return;}state=r;visual.sync([r.stall,...(r.nearby||[])]);ctx.game.interior?.setQuanPlaces?.([r.stall,...(r.nearby||[])].filter(Boolean));render();}
  async function submit(b){
   if(!current()||!alive||!b||sending)return;sending=true;
   let r,uncertain;
   try{({result:r,uncertain}=await settleQuanRequest(b,call,()=>clearPending(b)));}
   finally{sending=false;}
   if(!current()||!alive)return;
   if(uncertain){render();notify(message(r.error));return;}
   if(!r.ok){if(b.kind==='npc'&&r.error==='daily_cap'&&ctx.game?.tourQuest==='story.5.2'){ctx.game.tourQuanCapped=true;window.dispatchEvent(new CustomEvent('hp3d:quan:sale',{detail:{capped:true}}));}render();notify(message(r.error));return;}
   if(b.kind==='open')document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:'cho_sat'}}));
   if(b.kind==='open')ctx.game?.resident?.signal('quan:opened');
   if(b.kind==='cook'){void audioEvent('quest.complete');if(ctx.game?.tourQuest==='story.5.2')ctx.game.tourSaleReadyAt=Date.now()+30000;ctx.game?.resident?.signal('quan:cooked');}
   if(b.kind==='ingredients'&&b.quantity>=5)window.dispatchEvent(new CustomEvent('hp3d:quan:ingredients',{detail:{quantity:b.quantity}}));if(b.kind==='npc')window.dispatchEvent(new CustomEvent('hp3d:quan:sale',{detail:{}}));if(b.kind==='eat')ctx.game?.completeFood?.();await refresh();if(!current())return;
  }
  async function act(kind,args={}){
   if(!current()||!alive||pending)return;if(kind==='npc'&&ctx.game?.tourQuest==='story.5.2'&&Date.now()<(ctx.game.tourSaleReadyAt||0)){notify(message('npc_wait'));return;}const b={requestId:crypto.randomUUID(),kind,...args};pending=b;
   if(pendingKey)try{localStorage.setItem(pendingKey,JSON.stringify(b));}catch{pending=null;notify(tr('Không lưu được mã giao dịch. Bật bộ nhớ trình duyệt rồi thử lại nhé.','Could not save the transaction reference. Enable browser storage and retry.'));return;}
   await submit(b);if(!current())return;
  }
  const button=(parent,label,fn)=>{const b=e('button',label,parent,'pc-btn');b.type='button';b.onclick=(...args)=>{if(!current()||!alive)return;return fn(...args);};return b;};
  function render(){
   if(!current()||!alive)return;
   host.replaceChildren();const summary=node(host,'section',null,'a4-card a4-quan-hero'),heading=node(summary,'div',null,'a4-quan-summary');heading.append(ui3Icon('quan'));const title=node(heading,'div');node(title,'h2',state.stall?.name||tr('Quán của mình','My food stall'));node(title,'p',state.stall?.mode&&state.stall.mode!=='cart'?tr('Gian quán trong nhà','Indoor food stall'):tr('Xe đẩy · lối chợ Sắt','Food cart · Chợ Sắt entrance'));
   if(state.stall?.open){const pause=button(heading,'',()=>act('close'));pause.append(ui3Icon('pause',{size:20}));pause.classList.add('a4-quan-pause');pause.setAttribute('aria-label',tr('Tạm đóng quán','Pause stall'));}
   const openChip=node(summary,'span',null,'a4-quan-open');openChip.append(ui3Icon(state.stall?.open?'order':'info',{size:16}),document.createTextNode(state.stall?.open?tr('Quán đang mở','Stall open'):tr('Quán chưa mở · dựng quán để đón khách','Stall closed · set up to welcome guests')));
   node(summary,'p',tr('Hôm nay','Today'),'a4-quan-today');const amount=node(summary,'div',null,'a4-money a4-quan-money');node(amount,'span',new Intl.NumberFormat(en?'en-US':'vi-VN').format(state.dailyEarned));node(amount,'span',' đ','a4-money-unit');
   if(pending)button(host,tr('Gửi lại lượt chưa rõ kết quả','Retry pending request'),()=>submit(pending));
   const money=n=>new Intl.NumberFormat(en?'en-US':'vi-VN').format(n);
   node(summary,'small',`${tr('Trần ngày','Daily cap')} ${money(state.cap)} đ · ${tr('Còn','Remaining')} ${money(Math.max(0,state.cap-state.dailyEarned))} đ`,'a4-note');
   const st=state.stall;
   const directions=async()=>{if(!current()||!alive)return;const destination=st?.open?{x:st.x,z:st.z,label:st.name}:{...QUAN_ZONE,label:tr('Lối Chợ Sắt','Chợ Sắt entrance')};const map=await import('../map2/index.js');if(!current()||!alive)return;map.setDestination(destination);ctx.openApp?.('maps');};
   ctx.shell?.setHeader?.({action:{label:tr('Chỉ đường tới quán','Directions to stall'),icon:'navigate',onClick:directions}});
   if(!st?.open){const card=e('article',null,host,'pc-card');e('h3',tr('Dựng quán ở lối chợ','Set up by the market'),card);
    button(card,tr('Xem chợ Sắt trên bản đồ','Find Chợ Sắt on map'),directions);
    const label=e('label',tr('Tên quán','Stall name'),card,'pc-field'),name=e('input',null,label,'pc-input');name.dataset.coach='quan.name';name.maxLength=32;name.value=st?.name||'';
    const mainDishLabel=tr('Món chính','Main dish');
    const select=e('select',null,e('label',mainDishLabel,card,'pc-field'),'pc-input');for(const d of DISHES){const o=e('option',en?d.en:d.vi,select);o.value=d.id;}if(st?.dish_id)select.value=st.dish_id;
    const story=e('p',en?dish(select.value)?.storyEn:dish(select.value)?.story,card);select.onchange=()=>{if(!current()||!alive)return;const selected=dish(select.value);story.textContent=(en?selected?.storyEn:selected?.story)||'';};
    button(card,tr('Mở quán tại đây','Open stall here'),()=>act('open',{name:name.value,dishId:select.value})).dataset.coach='quan.open';
    button(card,tr('Thuê gian trong nhà · 5.000 đ','Rent indoor shop · 5,000'),()=>{const p=ctx.game.pState.pos,facade=ctx.game.interior?.places.filter(d=>!d.id.startsWith('quan:')).sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0];if(facade)act('open',{name:name.value,dishId:select.value,mode:facade.kind==='mall'?'mall':'indoor',facade:facade.id});});
   }else{
    if(st.mode&&st.mode!=='cart'){const base=placeById(st.facade);if(base)button(host,tr('Vào quán trong nhà','Enter indoor shop'),()=>ctx.game.interior?.enter({...base,id:'quan:'+(st.account_id||'solo'),kind:'quan',label:st.name,owner:st.account_id||'solo'}));}
    const d=dish(st.dish_id);
    if(st.stock>0){const ready=node(host,'section',null,'a4-quan-ready');ready.append(ui3Icon('check-circle',{size:32}));const copy=node(ready,'div');node(copy,'strong',(en?d.en:d.vi)+tr(' đã nấu xong',' is ready'));node(copy,'small',`${st.stock} ${tr('phần sẵn','ready servings')}`);const serveLabel=tr('Phục vụ','Serve');const serve=button(ready,serveLabel,()=>act('npc'));serve.classList.add('a4-primary');serve.dataset.coach='quan.serve';}
    node(host,'h3',tr('Thực đơn hôm nay','Today’s menu'));
    const card=e('article',null,host,'pc-card a4-quan-menu');const menu=node(card,'div',null,'a4-quan-dish');const foodIcon=node(menu,'span',null,'a4-quan-dish-icon');foodIcon.append(ui3Icon(({banh_mi_cay:'bread',nem_cua_be:'bun'})[d.id]||'bowl',{size:26}));const copy=node(menu,'div');node(copy,'strong',en?d.en:d.vi);node(copy,'span',st.stock>0?tr('Xong · ','Ready · ')+st.stock+tr(' phần sẵn',' servings'):tr('Chưa có món sẵn','No servings ready'),'a4-quan-dish-state');node(copy,'small',tr('Nguyên liệu còn ','Ingredients left: ')+st.ingredients);node(menu,'b',money(d.price)+' đ','a4-quan-price');
    e('p',`${en?d.storyEn:d.story}`,card);
    const cookBar=node(host,'div',null,'a4-quan-actions');
    if(state.cookingPreview?.steps>=3){
     e('p',tr('Xem trước: ','Preview: ')+cookingPreview(d.id).slice(0,state.cookingPreview.steps).map(step=>en?step.en:step.vi).join(' → '),card);
     e('p',st.ingredients>=1?tr('Đủ nguyên liệu cho một phần.','Enough ingredients for one serving.'):tr('Cần thêm nguyên liệu trước khi nấu.','Get ingredients before cooking.'),card);
    }
    const ingredients=button(cookBar,'',()=>act('ingredients',{quantity:5}));ingredients.dataset.coach='quan.ingredients';node(ingredients,'strong',tr('Mua nguyên liệu','Buy ingredients'));node(ingredients,'small',tr('5 phần · 2.500 đ','5 portions · 2,500 đ'));

    let cookButton;cookButton=button(cookBar,tr('Nấu thêm','Cook more'),()=>{
     if(pending||sending)return;
     if(d.id==='banh_da_cua'&&ctx.game?.openFoodMinigame&&ctx.game.tourQuest!=='story.5.2'){
      let completed=false;ctx.close?.();if(!current())return;ctx.game.openFoodMinigame(async won=>{if(!current()||!won||completed||pending||sending)return;completed=true;const body={requestId:crypto.randomUUID(),kind:'cook',quantity:1};
       if(pendingKey)try{if(localStorage.getItem(pendingKey)){ctx.notify?.({app:'quan',title:tr('Quán','Food stall'),body:tr('Mạng chập chờn. Mở Quán để gửi lại cùng lượt.','Connection uncertain. Open the stall app to retry the same request.')});return;}localStorage.setItem(pendingKey,JSON.stringify(body));}catch{return;}
       pending=body;const {result:r,uncertain}=await settleQuanRequest(body,call,()=>clearPending(body));if(!current())return;
       if(r.ok){void audioEvent('quest.complete');ctx.game?.resident?.signal('quan:cooked');ctx.notify?.({app:'quan',title:tr('Quán','Food stall'),body:tr('Bánh đa cua đã nấu xong.','Crab noodles are ready.')});}
       else{ctx.notify?.({app:'quan',title:tr('Quán','Food stall'),body:uncertain?tr('Mạng chập chờn. Mở Quán để gửi lại cùng lượt.','Connection uncertain. Open the stall app to retry the same request.'):message(r.error)});}
      });return;
     }
     const stage=e('div',null,card,'quan-cook');e('p',tr('Nhẹ tay nhé: rửa rau → nêm nước → dọn bát.','Prepare: wash herbs → season broth → serve.'),stage);let i=0;const steps=[tr('Rửa rau','Wash herbs'),tr('Nêm nước','Season broth'),tr('Dọn bát','Serve')];const next=button(stage,steps[0],()=>{if(i===1)void audioEvent('job.tea.pour');i++;if(i<steps.length)next.textContent=steps[i];else{stage.remove();act('cook',{quantity:1});}});next.dataset.coach='quan.prepare';
    });cookButton.dataset.coach='quan.cook';cookButton.disabled=st.ingredients<1||st.stock>=40;
    if(!st.stock)button(card,tr('Mời khách trong phố','Serve NPC guest'),()=>act('npc'));
    button(card,tr('Cất một phần vào túi','Pack one for later'),()=>act('take'));
    button(card,tr('Dọn quán','Close stall'),()=>act('close'));
   }
   if(ctx.solo)node(host,'p',`${tr('Tiền quán lưu trên máy','Local stall money')}: ${money(state.soloBalance)} đ`,'a4-note');
   if(!ctx.solo){const list=e('section',null,host);e('h3',tr('Quán gần đây','Nearby stalls'),list);for(const other of state.nearby||[]){const d=dish(other.dish_id),row=e('article',null,list,'pc-card');e('strong',other.name,row);if(other.mode&&other.mode!=='cart'){const base=placeById(other.facade);if(base)button(row,tr('Vào quán','Enter stall'),()=>ctx.game.interior?.enter({...base,id:'quan:'+other.account_id,kind:'quan',label:other.name,owner:other.account_id}));}e('p',`${en?d?.en||'':d?.vi||''} · ${money(d?.price||0)} đ · ${other.stock} ${tr('phần','servings')}`,row);button(row,tr('Mua một phần','Buy one'),()=>act('buy',{sellerId:other.account_id,quantity:1}));}}
   const bag=e('section',null,host,'a4-group');e('h3',tr('Túi món ăn','Food bag'),bag);if(!(state.food||[]).some(f=>f.quantity))e('p',tr('Chưa có món trong túi. Nấu rồi cất một phần nhé.','Your food bag is empty. Cook and pack a serving.'),bag);for(const f of state.food||[]){if(!f.quantity)continue;const d=dish(f.dish_id),row=e('article',`${en?d?.en:d?.vi} × ${f.quantity}`,bag,'pc-card');button(row,tr('Ăn một phần','Eat one'),()=>act('eat',{dishId:f.dish_id}));}
  }
  unmount=stopView;if(!current())return;refresh();timer=setInterval(()=>{if(!current()||!alive)return;if(!pending)refresh();},10000);
 },unmount(){unmount();unmount=()=>{};},onBack(){return false;}
 };
}
export function registerQuanPhone(registerPhoneApp){registerPhoneApp(createQuanApp());}
