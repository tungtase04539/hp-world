import * as THREE from 'three';
import { icon as ui3Icon } from './ui3/icon.js';
import { on,addInteraction,addPose } from './gamehooks.js';
import { registerActivityApp as registerPhoneApp,openActivity } from './phone/activities.js';
import { bindActivityInput } from './ui3/activity-overlay.js';
import { mountChess } from './ui3/chess.js';
import { setDestination } from './map2/index.js';
import { LIFE_POINTS,DRINKS,LAP_POINTS,near,morning,shuttleAt } from './shared/life.js';
import { GLYPHS,initialBoard,side } from './shared/xiangqi.js';
import { BENCHES } from './shared/benches.js';
import { seatCafe } from './life_transport.js';
import { sitAt,standUp } from './ui/bench.js';
import { makeHumanoid } from './character.js';
import { createSoloLife } from './life_solo.js';
import {CHECKINS} from './shared/life2.js';
import { initBoardBoot } from './act3d/board-boot.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const errors={come_closer:['Đến gần điểm này đã nhá.','Come closer first.'],join_first:['Ngồi vào chỗ trước nhé.','Join first.'],full:['Đủ người rồi, đứng xem nhé.','Full. You can watch.'],illegal_move:['Nước này chưa đúng luật.','Illegal move.'],waiting_opponent:['Đang chờ người cùng chơi.','Waiting for opponent.'],wait_turn:['Chờ đến lượt nhé.','Wait for your turn.'],missed:['Hụt rồi, thử nhịp sau nhé.','Missed. Try the next flight.'],morning_only:['Nhóm tập lúc 5–7 giờ sáng.','Exercise is 05:00–07:00.'],too_fast:['Chậm nhịp một chút nhé.','A little slower.'],insufficient_funds:['Ví chưa đủ tiền.','Insufficient balance.'],next_waypoint:['Đi tới điểm kế tiếp nhé.','Go to the next point.'],walk_slowly:['Đi đủ vòng mới tính nhé.','Walk the whole lap.'],start_exercise:['Bắt đầu bài tập trước nhé.','Start an exercise first.']};
const awards={cafe_regular:['Khách quen vỉa hè','Sidewalk regular'],garden_chess:['Bạn cờ vườn hoa','Garden chess friend'],morning_rhythm:['Đều nhịp buổi sáng','Morning rhythm'],lake_lap:['Một vòng Tam Bạc','Tam Bạc lap'],shuttle_ten:['Chuyền cầu khéo','Shuttle rally']};
Object.assign(errors,{sit_first:['Ngồi vào ghế trước nhé.','Sit down first.'],on_foot_only:['Xuống xe rồi đi bộ nhé.','Continue on foot.'],restart_lap:['Vòng bị ngắt, về điểm đầu.','Lap broken. Back to start.'],pending_request:['Còn yêu cầu chờ, bấm Thử lại.','Pending request. Tap Retry.'],network:['Mạng chậm, bấm Thử lại nhé.','No reply. Tap Retry.'],account_changed:['Đổi tài khoản, mở lại nhé.','Account changed. Reopen.'],not_eligible:['Chưa mở cho tài khoản này.','Not open for this account.'],offline:['Chưa nối được máy chủ.','Server disconnected.'],game_over:['Ván đã kết thúc rồi.','The game has ended.']});
export function initLife(ctx) {
  const solo=createSoloLife({storage:localStorage,hour:()=>ctx.dayNight.activityHour(activityNow()),position:()=>({x:ctx.pState.pos.x,z:ctx.pState.pos.z,mode:ctx.pState.mounted?4:0})});
  const states=new Map(),models=new Map();let active=null,joinedPoint=null,walking=false,options={npc:false,level:1,clock:0},pending=null,busy=false,seating=false,serverSkew=0,inFlight=null,activeAction=null,queuedUser=false;
  const online=()=>!!ctx.net?.online;
  const activityNow=()=>Date.now()+(online()?serverSkew:0);
  async function command(point,action,extra={}) {
    if(seating&&action!=='leave')return null;
    if(busy){
      if(action==='poll'||activeAction!=='poll'||queuedUser)return null;
      const waitingAccount=online()?ctx.net.economyAccountId():null;
      queuedUser=true;
      try{
        await inFlight;
        if(waitingAccount!==(online()?ctx.net.economyAccountId():null))return {ok:false,error:'account_changed'};
        return command(point,action,extra);
      }finally{queuedUser=false;}
    }
    const account=online()?ctx.net.economyAccountId():null;
    const pendingKey='hp3d.life.pending.'+(account||'solo');
    if(!pending||pending.account!==account){try{const saved=JSON.parse(sessionStorage.getItem(pendingKey));pending=saved?.account===account&&typeof saved.requestId==='string'&&saved.extra&&LIFE_POINTS.some(p=>p.id===saved.point)?saved:null;}catch{pending=null;}}
    // Retry exactly the same paid/move intent following an ambiguous transport failure.
    if(pending&&(pending.point!==point.id||pending.action!==action||JSON.stringify(pending.extra)!==JSON.stringify(extra)))return {ok:false,error:'pending_request'};
    const request=pending||{point:point.id,action,requestId:crypto.randomUUID(),extra,options:point.kind==='chess'?{...options}:{},account};
    if(request.account!==account){pending=null;return {ok:false,error:'account_changed'};}
    busy=true;activeAction=action;let release,r;
    inFlight=new Promise(resolve=>{release=resolve;});
    if(action!=='poll'){try{sessionStorage.setItem(pendingKey,JSON.stringify(request));}catch{}}
    try{const body={point:request.point,action:request.action,requestId:request.requestId,...request.extra,...request.options};
      r=online()?await ctx.net.life(body,account):await solo.command(body,point);
      if(r.ok){if(online())serverSkew=(r.serverNow??r.serverAt)-Date.now();states.set(point.id,r);pending=null;if(action==='join')joinedPoint=point;if(action==='leave')joinedPoint=null;}
      else if(action!=='poll'&&(r.status>=500||['network','offline','service_unavailable','rate_limited'].includes(r.error)))pending=request;else pending=null;
      if(!pending){try{sessionStorage.removeItem(pendingKey);}catch{}}
      return r;
    }catch{pending=action==='poll'?null:request;return {ok:false,error:'network'};}finally{busy=false;activeAction=null;inFlight=null;release();}
  }
  buildWorld();
  const api={points:LIFE_POINTS,states,command,focus:pointId=>{active=LIFE_POINTS.find(p=>p.id===pointId)||null;},options,errorText:(code,en)=>errors[code]?.[en?1:0]||(en?'Incomplete: ':'Chưa xong: ')+code,boards:{apiVersion:1,get:solo.boardGet,set:solo.boardSet,record:solo.boardRecord},board3d:null,open:point=>{active=LIFE_POINTS.find(p=>p.id===point)||null;document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:point}}));openActivity('activities',{point});},get active(){return active;}};
  ctx.life=api;
  addPose(()=>{
    if(api.board3d?.active)return api.board3d.pose();
    if(api.board3d?.suppresses(joinedPoint?.id))return null;
    if(!joinedPoint||!near(ctx.pState.pos,joinedPoint,8))return null;
    const p=joinedPoint,s=states.get(p.id);if(!s||s.you<0||p.kind!=='chess')return null;
    const z=p.z+(s.seat===0?1:-1),y=(ctx.world.footSurfaceY?.(p.x,z,ctx.pState.pos.y)??ctx.surfaceY(p.x,z,ctx.pState.pos.y))-.44;
    return {x:p.x,z,y,yaw:s.seat===0?Math.PI:0,sit:true};
  });
  const app={id:'activities',title:{vi:'Hoạt động',en:'Activities'},icon:'assets/uikit/icons/quest.svg',order:35,solo:true,mount};
  registerPhoneApp(app,ctx);
  addInteraction(pos=>LIFE_POINTS.filter(p=>p.kind!=='chess'&&near(pos,p,3.5)).map(p=>({kind:'life',d:Math.hypot(pos.x-p.x,pos.z-p.z),label:`<b>E</b> — ${document.documentElement.lang==='en'?'Try this':'Thử việc này'}: ${document.documentElement.lang==='en'?p.en:p.vi}`,run:()=>api.open(p.id)})));
  let lastPoll=0,lastSound=0,lastN4=0,lastWalk=0;let audioContext=null,rhythmMusic=false;
  function sound(kind,music=false){
    const settings=ctx.audio?.audioSettings?.();
    if(!settings||settings.muted||settings.master<=0||(music?settings.music:settings.sfx)<=0)return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
      audioContext||=new Audio();void audioContext.resume();
      const t=audioContext.currentTime,o=audioContext.createOscillator(),g=audioContext.createGain();
      o.type='sine';o.frequency.setValueAtTime(kind==='kick'?420:660,t);o.frequency.exponentialRampToValueAtTime(kind==='kick'?180:880,t+.1);
      g.gain.setValueAtTime(.025*settings.master*(music?settings.music:settings.sfx),t);g.gain.exponentialRampToValueAtTime(.0001,t+.14);
      o.connect(g).connect(audioContext.destination);o.onended=()=>{o.disconnect();g.disconnect();};o.start(t);o.stop(t+.15);
    }catch{/* Audio is optional on browsers without an unlocked context. */}
  }
  on('frame',(dt,time)=>{
    const hour=ctx.dayNight.activityHour(activityNow()),t=activityNow();
    for(const [id,m] of models){const p=LIFE_POINTS.find(p=>p.id===id),dist=Math.hypot(ctx.pState.pos.x-p.x,ctx.pState.pos.z-p.z);m.root.visible=dist<120;
      if(!m.root.visible)continue;const morningOn=morning(hour);
      if(p.kind==='exercise'){m.root.visible=morningOn;m.people.forEach((person,i)=>{person.animate(dt,i===4?.5:.1,time,.5);if(i===4){const phase=time*.12;person.group.position.set(Math.cos(phase)*4,0,Math.sin(phase)*2.5+4);person.group.rotation.y=-phase;return;}person.armL.rotation.z=.7+Math.sin(time*6.283+i*.1)*.5;person.armR.rotation.z=-person.armL.rotation.z;});}
      if(p.kind==='shuttle'){const s=states.get(id),phase=Math.floor(t/1600),f=s?.flight||{at:phase*1600,from:phase%2,to:1-phase%2},a=shuttleAt(f,t,Math.max(2,s?.players||2));m.ball.position.set(a.x,a.y,a.z);m.people.forEach((person,i)=>{person.group.visible=!s||s.players<2;person.animate(dt,0,time,0);if(f.to===i&&t-f.at>1300)person.legR.rotation.x=-.65;});}
    }
    if(active&&near(ctx.pState.pos,active,9)&&t-lastPoll>900&&!busy&&!pending&&!seating){lastPoll=t;command(active,'poll');}
    if(walking&&morning(hour)&&!busy&&!pending&&t-lastWalk>1000){
      const point=LIFE_POINTS.find(p=>p.id==='exercise-lake'),s=states.get(point.id),next=s?.progress?.walk?.next||0;
      if(near(ctx.pState.pos,LAP_POINTS[next],14)){
        lastWalk=t;command(point,'walk').then(r=>{if(r?.ok){if(!r.progress.walk){walking=false;return;}setDestination({...LAP_POINTS[r.progress.walk.next],label:'Vòng hồ · '+(r.progress.walk.next+1)});}});
      }
    }
    if(t-lastN4>1000&&ctx.npc4?.isEnabled()){
      lastN4=t;for(const a of ctx.npc4.actors){a.lifeActivity=null;if(a.namedRef||a.walking)continue;const p=LIFE_POINTS.find(p=>near(a,p,7)&&(p.kind!=='exercise'||morning(hour)));if(p)a.lifeActivity=p.kind;}
    }
    // Synthesized soft pulse: original sound, opt-in, no recording or external music.
    const exercise=active?.kind==='exercise'&&states.get(active.id)?.you>=0&&states.get(active.id)?.progress?.exercise;
    if(rhythmMusic&&exercise&&exercise.point===active.id&&t-exercise.start<=180000&&morning(hour)&&near(ctx.pState.pos,active,12)&&t-lastSound>=1000){lastSound=t;sound('beat',true);}
  });
  function mount(host,phone,params) {
    let alive=true,rendered=null,chess=null,renderedChess=null,renderedChessPending=null,feedback=null,feedbackUntil=0,views={},best=0,pressUntil=0,selectedDrink=null,ordering=false,detailsOpen=false;
    const noStamps=[];
    const en=phone.lang==='en',tr=(vi,english)=>en?english:vi;
    if(phone.activityOverlay&&params?.point)active=LIFE_POINTS.find(p=>p.id===params.point)||null;
    const root=el('section',undefined,phone.activityOverlay?(active?.kind!=='chess'?'pc-life act-life-shell':'pc-life'):'pc-kit pc-life');
    const body=el('div',undefined,'act-life-content'),bottom=el('div',undefined,'act-life-bottom'),notice=el('p','','life-notice');
    notice.setAttribute('role','status');
    const retry=el('button',tr('Thử lại','Retry'),'pc-btn');retry.setAttribute('aria-label',tr('Thử lại yêu cầu đang chờ','Retry pending request'));
    retry.type='button';retry.hidden=true;
    retry.onclick=()=>{if(pending){active=LIFE_POINTS.find(p=>p.id===pending.point);act(pending.action,pending.extra);}};
    root.append(notice,retry,body);if(phone.activityOverlay&&active?.kind!=='chess')root.append(bottom);host.append(root);
    const dialog=root.closest('.act-overlay');
    if(dialog&&active?.kind!=='chess'){
      dialog.classList.add('act-life-overlay','act-life-'+active.kind+'-overlay');
      phone.overlay?.setExit?.(()=>states.get(active?.id)?.you>=0?act('leave'):phone.close());
    }
    for(const name of ['keydown','keyup','pointerdown','wheel'])root.addEventListener(name,event=>event.stopPropagation());
    const reduced=()=>ctx.cam?.reduceMotion===true||document.documentElement.dataset.pcMotion==='reduce'||matchMedia('(prefers-reduced-motion: reduce)').matches;
    const button=(parent,text,fn,action)=>{
      const b=el('button',text,'pc-btn');b.type='button';
      if(action)b.dataset.action=action;
      bindActivityInput(b,()=>{pressUntil=activityNow()+120;root.dataset.pressed='true';return fn();},{immediate:action==='kick'||action==='beat'||action==='beat-main'});
      parent.append(b);return b;
    };
    const space=event=>{
      if(!phone.activityOverlay||!['shuttle','exercise'].includes(active?.kind)||event.code!=='Space'&&event.key!==' ')return;
      if(event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]'))return;
      event.preventDefault();event.stopPropagation();
      if(!event.repeat){pressUntil=activityNow()+120;root.dataset.pressed='true';act(active.kind==='shuttle'?'kick':'beat');}
    };
    dialog?.addEventListener('keydown',space,true);
    function resultFeedback(text,kind){feedback={text,kind};feedbackUntil=activityNow()+850;}
    async function act(action,extra={}) {
      if(seating)return;
      const p=active;if(!p)return;
      const previous=states.get(p.id),flight=previous?.flight&&{...previous.flight};
      const oldHits=previous?.progress?.exercise?.hits,startedAt=activityNow();
      const r=await command(p,action,extra);
      if(r?.ok&&action==='join'&&p.kind==='cafe'){
        const index=BENCHES.findIndex(b=>b.id===p.id);seating=true;
        try{
          const seated=await seatCafe(BENCHES[index].seats.length,seat=>sitAt(ctx,index,seat),()=>command(p,'leave'));
          if(!seated){r.error='full';r.ok=false;}else ctx.resident?.signal('life:cafe-seated');
        }finally{seating=false;}
      }
      if(r?.ok&&action==='leave'&&p.kind==='cafe')standUp(ctx);
      if(!alive)return r;
      if(r?.ok&&action==='drink'){selectedDrink=null;ctx.resident?.signal('life:drink');}
      if(r?.ok&&['join','drink','exercise','beat','kick'].includes(action))document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:p.id}}));
      if(!r){notice.textContent=tr('Đang xử lý…','Working…');return;}
      if(action==='kick'){
        if(r.ok){const perfect=flight&&Math.abs(startedAt-flight.at-1600)<=120;resultFeedback(perfect?tr('Chuẩn!','Perfect!'):tr('Được','Good'),perfect?'perfect':'good');sound('kick');}
        else if(r.error==='missed')resultFeedback(tr('Hụt rồi','Missed'),'miss');
      }
      if(action==='beat'&&r.ok){
        const hit=Number.isFinite(oldHits)&&r.progress?.exercise?.hits>oldHits;
        resultFeedback(hit?tr('Đúng nhịp!','On beat!'):tr('Lệch nhịp','Off beat'),hit?'ok':'off');if(hit)sound('beat');
      }
      notice.textContent=r.ok?'':(errors[r.error]?.[en?1:0]||tr('Chưa xong: ','Incomplete: ')+r.error);
      if(r.ok&&action==='leave'&&phone.activityOverlay&&p.kind!=='chess'){phone.close();return r;}
      rendered=null;render();tick();
      if(r.ok&&action==='join'&&p.kind==='chess'){if(dialog){dialog.scrollTop=0;dialog.querySelector('.act-shrink')?.focus({preventScroll:true});}}
      return r;
    }
    function money(value){return value.toLocaleString(en?'en-US':'vi-VN')+' đ';}
    function stat(parent,label,value,cls=''){
      const card=el('div',undefined,'act-life-card act-life-stat '+cls);card.append(el('span',label,'act-life-eyebrow'),el('strong',String(value),'act-life-stat-value'));parent.append(card);return card;
    }
    function presence(s,p){
      if(!Number.isInteger(s?.players))return;
      const line=el('div',undefined,'act-life-presence'),stack=el('div',undefined,'act-life-avatar-stack');
      stack.setAttribute('aria-hidden','true');
      for(let i=0;i<Math.min(6,s.players);i++)stack.append(el('span',undefined,'act-life-avatar'+(i===s.you?' is-you':'')));
      line.append(stack,el('span',tr('Có mặt ','Present ')+s.players));
      if(p.kind==='cafe'&&s.you>=0)line.append(el('span',tr('Đang ngồi','Seated'),'act-life-chip'));
      body.append(line);return line;
    }
    const exerciseLive=(p,s,t=activityNow())=>p.kind==='exercise'&&s?.you>=0&&s?.progress?.exercise?.point===p.id&&t-s.progress.exercise.start<=180000&&morning(ctx.dayNight.activityHour(t));
    function footer(p,s){
      const details=el('details',undefined,'act-life-details');details.open=detailsOpen;details.append(el('summary',tr('Chi tiết','Details')));details.ontoggle=()=>{detailsOpen=details.open;};
      const actions=el('footer',undefined,'act-life-actions'),detailContent=el('div',undefined,'act-life-detail-content');details.append(detailContent);
      for(const cls of ['act-life-presence','act-life-awards']){const node=body.querySelector('.'+cls);if(node)detailContent.append(node);}
      const route=button(detailContent,tr('Chỉ đường','Directions'),()=>{setDestination({...p,label:en?p.en:p.vi});phone.openApp('maps');},'directions');route.prepend(ui3Icon('navigate',{size:18}));
      const directory=button(detailContent,tr('Điểm khác','Other spots'),()=>phone.openApp('activities'),'directory');directory.prepend(ui3Icon('activities',{size:18}));
      if(exerciseLive(p,s)){const restart=button(detailContent,tr('Bài tập mới','New exercise'),()=>act('exercise'),'exercise');restart.dataset.coach='life.exercise.join';}
      if(s?.you>=0){const label=p.kind==='cafe'?tr('Đứng dậy','Stand up'):p.kind==='shuttle'?tr('Rời vòng','Leave circle'):tr('Rời nhóm tập','Leave exercise');button(detailContent,label,()=>act('leave'),'leave').setAttribute('aria-label',label+tr(', rời hoạt động',', leave activity'));}
      if(views.cafe){
        const selected=DRINKS.find(d=>d.id===selectedDrink),balance=views.cafe.balance;
        const order=button(actions,selected?tr('Gọi món · ','Order · ')+money(selected.price):tr('Chọn một món','Choose a drink'),async()=>{
          if(!selected||ordering||!views.cafe?.joined)return;
          ordering=true;rendered=null;render();
          try{await act('drink',{item:selected.id});}finally{ordering=false;if(alive){rendered=null;render();}}
        },'order');order.classList.add('act-primary');order.disabled=!views.cafe.joined||!selected||ordering||!!pending||Number.isFinite(balance)&&balance<selected.price;
        if(views.cafe.chat){const chat=views.cafe.chat;const b=button(actions,tr('Chat bàn','Table chat'),()=>{phone.close();chat.setChannel('bench');chat.open();},'chat');b.prepend(ui3Icon('messages',{size:18}));}
      }
      if(views.primary)actions.append(views.primary);
      bottom.append(details,actions);
    }
    function cafe(p,s){
      phone.overlay?.setHelp?.([tr('Chọn món rồi bấm Gọi món','Choose a drink, then Order.'),tr('Ghé thường để thành khách quen','Visit often to become a regular.'),tr('Nói với người cùng bàn.','Table chat: talk at your table.')]);
      const hostCard=el('div',undefined,'act-life-host'),mark=el('span',undefined,'act-life-host-mark');mark.append(ui3Icon('user',{size:22}));
      const copy=el('div');copy.append(el('span',tr('Chủ quán','Cafe host'),'act-life-eyebrow'),el('p',tr('“Ngồi nghỉ đã, uống gì tôi lấy?”','“Take a seat. What would you like?”')));hostCard.append(mark,copy);body.append(hostCard);
      presence(s,p);
      const joined=s?.you>=0;
      if(!joined){const join=button(body,tr('Ngồi cùng bàn','Sit down'),()=>act('join'),'join');join.dataset.coach='life.cafe.join';join.classList.add('act-primary');}
      const balance=Number.isFinite(s?.balance)?s.balance:s?.progress?.drink?.balance;
      const menu=el('div',undefined,'act-life-menu');menu.setAttribute('role','group');menu.setAttribute('aria-label',tr('Thực đơn','Menu'));
      for(const d of DRINKS){
        const drink=button(menu,'',()=>{selectedDrink=d.id;rendered=null;render();},'drink-'+d.id);drink.className='act-life-drink';
        const last=s?.progress?.drink?.item===d.id,selected=selectedDrink===d.id;
        drink.dataset.coach=d.id==='tea'?'life.cafe.drink':'life.drink.'+d.id;drink.disabled=!joined||ordering||last||Number.isFinite(balance)&&balance<d.price;
        drink.setAttribute('aria-label',(en?d.en:d.vi)+' · '+money(d.price));
        drink.setAttribute('aria-pressed',String(selected));drink.classList.toggle('is-last',last);drink.classList.toggle('is-selected',selected);
        const glyph=el('span',undefined,'act-life-drink-icon');glyph.append(ui3Icon('tea',{size:30}));
        const state=el('span',last?tr('Vừa gọi','Last ordered'):selected?tr('Đã chọn','Selected'):tr('Chọn','Choose'),'act-life-drink-state');
        drink.append(glyph,el('span',en?d.en:d.vi,'act-life-drink-name'),el('span',money(d.price),'act-life-price'),state);
      }
      body.append(menu);
      // Online only returns the balance after an accepted drink. Label that snapshot accurately.
      if(Number.isFinite(balance)){
        const wallet=el('div',undefined,'act-life-wallet'),amount=el('div');amount.append(el('span',Number.isFinite(s?.balance)?tr('Ví','Wallet'):tr('Ví sau lần gọi','After last order'),'act-life-eyebrow'),el('strong',money(balance),'act-life-wallet-value'));wallet.append(amount);body.append(wallet);
      }
      views.cafe={joined,balance};
      if(joined&&online()){
        const chat=ctx.net?.chat?.(),available=chat?.channels?.().some(c=>c.id==='bench');
        if(available)views.cafe.chat=chat;
      }
    }
    function exercise(p,s){
      phone.overlay?.setHelp?.([tr('Vòng co lại mỗi giây','The ring closes each second.'),tr('Bấm khi vòng chạm viền đậm','Tap when the ring meets the rim.'),tr('Đi bộ từng điểm, không đi xe.','Walk each point, no vehicles.')]);
      presence(s,p);
      const tools=el('div',undefined,'act-life-exercise-tools');body.append(tools);
      const progress=s?.progress?.exercise,ex=progress?.point===p.id?progress:null;
      const running=exerciseLive(p,s);
      const grid=el('div',undefined,'act-life-exercise-grid'),stage=el('div',undefined,'act-life-card act-life-exercise-stage');
      const pulse=el('div',undefined,'act-life-pulse'),beat=button(pulse,'',()=>act('beat'),'beat');
      pulse.style.setProperty('--pulse-delay',String(ex?-((activityNow()-ex.start)%1000):0)+'ms');
      beat.className='act-life-beat';beat.disabled=!running;beat.setAttribute('aria-label',tr('Bấm nhịp','Tap'));
      const fb=el('p',tr('Sẵn sàng','Ready'),'act-life-feedback');fb.setAttribute('role','status');const fbRow=el('div',undefined,'act-life-fb-row');fbRow.append(fb);stage.append(pulse,fbRow);
      grid.append(stage);const side=el('div',undefined,'act-life-side'),time=el('span','','act-life-chip');tools.append(time);
      if(!running){const join=button(side,tr('Vào nhóm tập','Join exercise'),()=>act('exercise'),'exercise');join.dataset.coach='life.exercise.join';join.classList.add('act-primary');}
      if(ex&&Number.isFinite(ex.hits)){const card=stat(side,tr('Nhịp đúng','On beat'),ex.hits);const bar=el('progress');bar.max=16;bar.value=ex.hits%16;bar.setAttribute('aria-label',tr('Tiến tới danh hiệu nhịp tập','Progress to rhythm award'));card.append(bar,el('span',(ex.hits%16)+tr('/16 tới danh hiệu','/16 to award'),'act-life-muted'));}
      if(p.id==='exercise-lake'){
        const next=s?.progress?.walk?.next;
        const walk=el('div',undefined,'act-life-card act-life-walk'),head=el('div',undefined,'act-life-walk-head');head.append(el('strong',tr('Đi bộ vòng hồ','Lake walk')));
        if(Number.isInteger(next))head.append(el('span',next+'/'+LAP_POINTS.length,'act-life-walk-count'));
        walk.append(head,el('p',tr('Đi bộ từng điểm, không đi xe.','Walk each point, no vehicles.'),'act-life-muted'));
        const waypoint=Number.isInteger(next)?next:0,target=LAP_POINTS[waypoint];
        const route=button(head,tr('Điểm kế','Next point'),()=>{walking=true;setDestination({...target,label:tr('Vòng hồ · điểm ','Lake lap · checkpoint ')+(waypoint+1)});phone.openApp('maps');},'walk-route');route.prepend(ui3Icon('navigate',{size:18}));route.setAttribute('aria-label',tr('Chỉ đường tới điểm kế','Directions to next point'));
        const manual=el('details',undefined,'act-life-manual');manual.append(el('summary',tr('Ghi thủ công','Manual check')));button(manual,tr('Ghi điểm này','Check this point'),()=>act('walk'),'walk');walk.append(manual);side.append(walk);
      }
      const music=button(tools,tr('Nhạc','Music'),()=>{rhythmMusic=!rhythmMusic;if(rhythmMusic)sound('beat',true);rendered=null;render();},'music');music.setAttribute('aria-pressed',String(rhythmMusic));music.title=tr('Nhạc nhịp','Rhythm music');music.prepend(ui3Icon('speaker',{size:18}));const musicState=el('span',rhythmMusic?tr('Bật','On'):tr('Tắt','Off'),'act-life-key');musicState.setAttribute('aria-hidden','true');music.append(musicState);
      const primary=button(side,running?tr('Bấm nhịp','Tap'):tr('Vào nhóm tập','Join exercise'),()=>act(running?'beat':'exercise'),running?'beat-main':'exercise');primary.classList.add('act-primary');primary.setAttribute('aria-keyshortcuts','Space');if(running){const key=el('kbd','Space','act-life-key');key.setAttribute('aria-hidden','true');primary.append(key);}else primary.dataset.coach='life.exercise.join';views.primary=primary;
      // The stage is also an immediate beat target. The footer is the sole primary.
      if(!running)side.querySelector('[data-action="exercise"]')?.remove();
      grid.append(side);body.append(grid);views.exercise={pulse,fb,time,running,ex};
    }
    function shuttle(p,s){
      phone.overlay?.setHelp?.([tr('Vòng co lại quanh chân bạn.','The ring closes around you.'),tr('Vòng chạm viền thì đá: Chuẩn!','Kick at the rim: Perfect!'),tr('Sớm hay muộn quá, chuỗi về 0','Too early or late resets rally.')]);
      presence(s,p);
      const joined=s?.you>=0,grid=el('div',undefined,'act-life-shuttle-grid');
      const stage=el('div',undefined,'act-life-stage act-life-shuttle-stage');stage.setAttribute('role','group');stage.setAttribute('aria-label',tr('Sân đá cầu','Shuttle court'));
      const track=el('div',undefined,'act-life-shuttle-track');track.setAttribute('aria-hidden','true');stage.append(track);
      const trail=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');trail.setAttribute('viewBox','0 0 100 100');trail.setAttribute('aria-hidden','true');trail.classList.add('act-life-trail');trail.append(path);stage.append(trail);
      const count=Number.isInteger(s?.players)&&s.players>0?Math.max(2,s.players):0,seats=[];
      for(let i=0;i<count;i++){
        const you=i===s.you,npc=i>=s.players,seat=el('div',undefined,'act-life-seat-wrap'),dot=el('span',undefined,'act-life-seat'+(you?' is-you':'')),label=el('span',you?tr('Bạn','You'):npc?tr('Hàng xóm','Neighbour'):tr('Người chơi ','Player ')+(i+1),'act-life-seat-label');
        seat.append(dot,label);stage.append(seat);seats.push(seat);
      }
      const ring=el('div',undefined,'act-life-ring'),ball=el('div',undefined,'act-life-shuttle');
      // Gameplay drawing, copied from Shuttle.dc.html; UI controls use the sprite.
      const feather=document.createElementNS('http://www.w3.org/2000/svg','svg'),lines=document.createElementNS('http://www.w3.org/2000/svg','path');feather.setAttribute('viewBox','0 0 24 24');lines.setAttribute('d','M12 13l-3-9M12 13l3-9M12 13l-5-6M12 13l5-6');feather.append(lines);ball.append(feather);ring.setAttribute('aria-hidden','true');ball.setAttribute('aria-hidden','true');
      const fb=el('p','','act-life-stage-feedback');fb.setAttribute('role','status');fb.hidden=true;stage.append(ring,ball,fb);
      if(joined)stage.onpointerdown=event=>{if(event.button===0){event.preventDefault();pressUntil=activityNow()+120;root.dataset.pressed='true';act('kick');}};
      else ball.hidden=true;
      grid.append(stage);const side=el('div',undefined,'act-life-shuttle-side');
      if(Number.isFinite(s?.hits)){
        best=Math.max(best,s.hits);
        const rally=stat(side,tr('Chuỗi chuyền','Rally'),s.hits,'act-life-rally');
        rally.append(el('span',tr('Kỷ lục buổi: ','Session best: ')+best+' · '+tr('mốc 10','goal 10'),'act-life-muted'));
      }
      const turn=el('p','','act-life-turn');side.append(turn);
      const primary=button(side,joined?tr('Đá cầu','Kick'):tr('Vào vòng đá cầu','Join the circle'),()=>act(joined?'kick':'join'),joined?'kick':'join');primary.classList.add('act-primary');primary.setAttribute('aria-label',joined?tr('Đá cầu','Kick'):tr('Vào vòng đá cầu','Join the circle'));
      if(!joined)primary.dataset.coach='life.shuttle.join';
      if(joined)primary.append(el('span','Space','act-life-key'));
      views.primary=primary;
      grid.append(side);body.append(grid);
      const positions=seats.map((seat,i)=>{const a=Math.PI/2+((i-(s.you>=0?s.you:0)+count)%count)*2*Math.PI/count;const pos={x:50+Math.cos(a)*34.8,y:50+Math.sin(a)*34.8};seat.style.left=pos.x+'%';seat.style.top=pos.y+'%';return pos;});
      views.shuttle={ring,ball,turn,fb,seats,path,s,positions,lastTarget:null};
    }
    function render(){
      if(!alive)return;
      const s=active&&states.get(active.id),now=activityNow();
      if(phone.activityOverlay&&active?.kind==='chess'){
        retry.hidden=!pending;
        if(!chess)chess=mountChess(body,{phone,point:active,options,online,act,now:activityNow,audio:ctx.audio});
        // Responses replace the state object. Never serialize board history at 20Hz.
        if(s!==renderedChess||pending?.requestId!==renderedChessPending){renderedChess=s;renderedChessPending=pending?.requestId;chess.update(s);}
        return;
      }
      let signature;
      if(!phone.activityOverlay){
        signature='directory';
        for(const point of LIFE_POINTS)signature+='|'+Math.round(Math.hypot(point.x-ctx.pState.pos.x,point.z-ctx.pState.pos.z));
        const stamps=ctx.life2?.stamps||noStamps,next=CHECKINS.find(point=>!stamps.includes(point.id));
        signature+='|'+stamps.join(',')+'|'+(next?Math.round(Math.hypot(next.x-ctx.pState.pos.x,next.z-ctx.pState.pos.z)):'');
      }else{
        // Poll timestamps are not visible state. Retain controls and animations.
        const visible=s?{players:s.players,you:s.you,progress:s.progress,balance:s.balance,achievements:s.achievements,flight:s.flight,hits:s.hits}:s;
        const metres=active?Math.round(Math.hypot(active.x-ctx.pState.pos.x,active.z-ctx.pState.pos.z)):0;
        const benchChat=active?.kind==='cafe'&&online()&&ctx.net?.chat?.()?.channels?.().some(c=>c.id==='bench');
        signature=JSON.stringify([active?.id,visible,metres,pending?.requestId,rhythmMusic,active&&exerciseLive(active,s,now),benchChat,Math.floor(now/60000),selectedDrink,ordering]);
      }
      if(signature===rendered)return;rendered=signature;retry.hidden=!phone.activityOverlay||!pending;
      const moreWasOpen=body.querySelector('.a4-life-more')?.open;
      detailsOpen=root.querySelector('.act-life-details')?.open??detailsOpen;
      const focused=root.contains(document.activeElement)?document.activeElement.dataset.action:null;
      const primaryFocused=document.activeElement===views.primary;
      body.replaceChildren();bottom.replaceChildren();views={};
      if(!phone.activityOverlay){
        const distance=p=>Math.hypot(p.x-ctx.pState.pos.x,p.z-ctx.pState.pos.z),points=[...LIFE_POINTS].sort((a,b)=>distance(a)-distance(b)),featured=points.find(p=>p.kind==='shuttle');
        const visit=p=>p.kind==='chess'?api.board3d.routeOrSit(p.id,phone):openActivity('activities',{point:p.id});
        if(featured){const feature=el('article',undefined,'a4-life-feature'),art=el('div',undefined,'a4-life-art');const image=el('img');image.src='assets/brand/ui3-out/hero-day.webp';image.alt='';image.loading='lazy';art.append(image);art.append(el('span',tr('Gợi ý hôm nay','Today’s suggestion'),'u3-chip u3-chip-glass'));feature.append(art);const caption=el('div',undefined,'a4-life-feature-caption'),copy=el('div');copy.append(el('h3',en?featured.en:featured.vi),el('small',Math.round(distance(featured))+' m · '+tr('Cùng giữ cầu 10 lượt','Keep a ten-pass rally')));caption.append(copy);const tryNow=button(caption,'',()=>visit(featured));tryNow.append(ui3Icon('play',{size:18}),document.createTextNode(tr('Thử ngay','Try now')));tryNow.classList.add('a4-primary');feature.append(caption);body.append(feature);}
        const nearbyHeading=el('div',undefined,'a4-section-heading');nearbyHeading.append(el('h3',tr('Gần bạn','Nearby')));const allMap=button(nearbyHeading,tr('Xem trên bản đồ','View map'),()=>phone.openApp('maps'));allMap.classList.add('a4-inline-link');body.append(nearbyHeading);
        const list=el('div',undefined,'a4-life-list');body.append(list);
        const kinds=new Set(),nearby=points.filter(p=>{if(kinds.has(p.kind))return false;kinds.add(p.kind);return true;});
        const more=el('details',undefined,'a4-life-more');more.open=!!moreWasOpen;more.append(el('summary',tr('Tất cả địa điểm','All locations')+' · '+points.length));const moreList=el('div',undefined,'a4-life-list');more.append(moreList);
        for(const p of points){const row=el('article',undefined,'a4-life-row a4-life-'+p.kind);const glyph=ui3Icon(({cafe:'tea',chess:'token',exercise:'activities',shuttle:'play'})[p.kind]||'activities');row.append(glyph);const copy=el('div');const view=button(copy,en?p.en:p.vi,()=>visit(p));view.classList.add('a4-life-name');view.dataset.coach=p.kind==='cafe'?'life.cafe.view':'life.view.'+p.id;const metres=Math.round(distance(p));copy.append(el('small',new Intl.NumberFormat(en?'en-US':'vi-VN').format(metres)+' m · '+(p.kind==='exercise'?tr('05:00–07:00','05:00–07:00'):tr('Đang mở','Open'))));row.append(copy);const route=button(row,'',()=>{setDestination({...p,label:en?p.en:p.vi});phone.openApp('maps');});route.append(ui3Icon('navigate',{size:20}));route.classList.add('a4-life-route');route.setAttribute('aria-label',tr('Chỉ đường: ','Directions: ')+(en?p.en:p.vi));(nearby.includes(p)?list:moreList).append(row);}
        const stamps=ctx.life2?.stamps||[],next=CHECKINS.find(p=>!stamps.includes(p.id)),checkin=button(body,'',()=>phone.openApp('activities',{activity:'thu-vui',leisure:'photo'}));checkin.classList.add('a4-checkin-card');checkin.append(ui3Icon('stamp',{size:28}));const text=el('span',undefined,'a4-checkin-copy');text.append(el('strong',tr('Dấu check-in','Check-in stamps')+' · '+stamps.length+'/'+CHECKINS.length));const bar=el('progress');bar.max=CHECKINS.length;bar.value=stamps.length;bar.setAttribute('aria-label',tr('Dấu check-in đã có','Check-in stamps collected'));text.append(bar);if(next)text.append(el('small',tr('Tiếp theo: ','Next: ')+(en?next.en:next.vi)+' · '+Math.round(distance(next))+' m'));checkin.append(text);body.append(checkin,more);return;
      }
      const p=active;if(!p)return;
      const title=(en?p.en:p.vi).split(' · '),distance=Math.round(Math.hypot(p.x-ctx.pState.pos.x,p.z-ctx.pState.pos.z));
      phone.overlay?.setTitle(title[0],title.slice(1).join(' · ')+' · '+distance+' m'+(p.kind==='exercise'?' · 05:00–07:00':''),({cafe:'tea',exercise:'pose',shuttle:'play'})[p.kind]);
      if(p.kind==='cafe')cafe(p,s);else if(p.kind==='exercise')exercise(p,s);else if(p.kind==='shuttle')shuttle(p,s);
      const awardsRow=el('div',undefined,'act-life-awards');
      const relevant=p.kind==='cafe'?['cafe_regular']:p.kind==='exercise'?['morning_rhythm','lake_lap']:['shuttle_ten'];
      for(const a of s?.achievements||[])if(relevant.includes(a.achievement)&&awards[a.achievement]&&Number.isFinite(a.value))awardsRow.append(el('span',awards[a.achievement][en?1:0]+' ×'+a.value,'act-life-chip'));
      if(awardsRow.childElementCount)body.append(awardsRow);
      footer(p,s);
      if(focused)(primaryFocused?views.primary:root.querySelector('[data-action="'+focused+'"]')||views.primary)?.focus({preventScroll:true});
    }
    function tick(){
      const t=activityNow(),reduce=reduced();if(root.dataset.reduced!==String(reduce))root.dataset.reduced=String(reduce);
      if(t>=pressUntil)delete root.dataset.pressed;
      const feedbackNow=feedback&&t<feedbackUntil?feedback:null;
      if(views.exercise){
        const {pulse,fb,time,ex,running}=views.exercise,phase=ex?(((t-ex.start)%1000)+1000)%1000/1000:0;
        if(reduce){const opacity=String(phase>.18&&phase<.82?.35:1);if(views.exercise.opacity!==opacity){views.exercise.opacity=opacity;pulse.style.setProperty('--pulse-opacity',opacity);}}
        const text=feedbackNow?.text||(!running?tr('Vào nhóm để bắt đầu','Join to begin'):tr('Bấm khi vòng chạm viền','Tap at the rim'));
        if(fb.textContent!==text){fb.textContent=text;fb.className='act-life-feedback'+(feedbackNow?' is-'+feedbackNow.kind:'');}
        const h=ctx.dayNight.activityHour(t),mins=morning(h)?Math.ceil((7-h)*60):0,timeText=mins?tr('Còn ','')+mins+tr(' phút',' min left'):tr('Tập 05:00–07:00 giờ VN','05:00–07:00 VN time');if(time.textContent!==timeText)time.textContent=timeText;
      }
      if(views.shuttle){
        const {ball,ring,turn,fb,seats,path,s,positions}=views.shuttle,f=s?.flight,n=seats.length;
        if(views.shuttle.lastTarget!==f?.to){views.shuttle.lastTarget=f?.to;for(let i=0;i<n;i++)seats[i].classList.toggle('is-target',f?.to===i);}
        if(f&&n){
          const phase=Math.max(0,Math.min(1,(t-f.at)/1600)),a=positions[f.from%n],b=positions[f.to%n],k=reduce?1:phase;
          const arc='M'+a.x+' '+a.y+' Q'+((a.x+b.x)/2)+' '+(Math.min(a.y,b.y)-18)+' '+b.x+' '+b.y;if(path.getAttribute('d')!==arc)path.setAttribute('d',arc);
          ball.style.left=(a.x+(b.x-a.x)*k)+'%';ball.style.top=(a.y+(b.y-a.y)*k-(reduce?0:Math.sin(phase*Math.PI)*18))+'%';
          const own=positions[s.you>=0?s.you:0],left=own.x+'%',top=own.y+'%';if(ring.style.left!==left)ring.style.left=left;if(ring.style.top!==top)ring.style.top=top;
          ring.style.setProperty('--ring-scale',String(reduce?1:1+(1-phase)*1.96));const hidden=f.to!==s.you||s.you<0;if(ring.hidden!==hidden)ring.hidden=hidden;
          ring.style.setProperty('--ring-opacity',String(reduce&&Math.abs(t-f.at-1600)>180?.35:1));
          const text=f.to===s.you?tr('Cầu tới chân bạn','Shuttle coming to you'):f.to>=s.players?tr('Hàng xóm đang đỡ cầu','Neighbour returning'):tr('Chuyền cho người chơi ','Passing to player ')+(f.to+1);
          if(turn.textContent!==text)turn.textContent=text;turn.classList.toggle('is-you',f.to===s.you);
        }else{if(!ring.hidden)ring.hidden=true;const text=tr('Vào vòng để bắt đầu','Join the circle to begin');if(turn.textContent!==text)turn.textContent=text;}
        if(fb.hidden!==!feedbackNow)fb.hidden=!feedbackNow;
        if(feedbackNow){if(fb.textContent!==feedbackNow.text)fb.textContent=feedbackNow.text;const cls='act-life-stage-feedback is-'+feedbackNow.kind;if(fb.className!==cls)fb.className=cls;}
      }
    }
    const timer=setInterval(()=>{render();chess?.tick();tick();},50);
    app.unmount=()=>{alive=false;clearInterval(timer);dialog?.removeEventListener('keydown',space,true);chess?.destroy();root.remove();};
    render();tick();if(active)command(active,'poll');
  }
  function buildWorld(){
    const css=el('link');css.rel='stylesheet';css.href=new URL('../css/life.css',import.meta.url).href;document.head.append(css);
    const ui3=el('link');ui3.rel='stylesheet';ui3.href=new URL('../css/ui3/act-life.css',import.meta.url).href;document.head.append(ui3);
    const wood=new THREE.MeshStandardMaterial({color:0x79614b,roughness:.9}),stone=new THREE.MeshStandardMaterial({color:0xb6b2a2,roughness:.95}),red=new THREE.MeshStandardMaterial({color:0xa72f33});
    const pieceMats=new Map(),initial=initialBoard(),chipGeometry=new THREE.CylinderGeometry(.038,.038,.025,10),labelGeometry=new THREE.PlaneGeometry(.065,.065);
    for(const [p,glyph]of Object.entries(GLYPHS)){
      const c=document.createElement('canvas');c.width=c.height=96;const ink=c.getContext('2d');ink.fillStyle='#efdcb3';ink.fillRect(0,0,96,96);ink.fillStyle=side(p)==='red'?'#9c2024':'#292219';ink.font='bold 72px serif';ink.textAlign='center';ink.textBaseline='middle';ink.fillText(glyph,48,52);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;pieceMats.set(p,new THREE.MeshStandardMaterial({map:texture,roughness:1}));
    }
    const box=(root,w,h,d,x,y,z,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);root.add(m);return m;};
    for(const p of LIFE_POINTS){
      const root=new THREE.Group();root.name='life_'+p.id;root.position.set(p.x,ctx.world.footSurfaceY?.(p.x,p.z,ctx.pState.pos.y)??ctx.surfaceY(p.x,p.z),p.z);ctx.scene.add(root);
      const people=[],m={root,people};models.set(p.id,m);
      const person=(x,z,kind='idle',age=false)=>{const n=makeHumanoid({shirt:age?0x8c8276:people.length%2?0xc18a79:0x729c9b,shorts:0x334556,hair:age?0xaaa9a1:0x282322,longHair:!age&&people.length%2===1,backpack:0});n.group.position.set(x,0,z);n.group.rotation.y=Math.atan2(-x,-z);if(kind==='sit'){n.sit(true);n.group.position.y=-.44;}root.add(n.group);people.push(n);return n;};
      if(p.kind==='cafe'){
        // Existing D1 table/chairs are the shared interaction and chat anchors.
        person(-1.5,-.6,'sit',true);box(root,.32,.42,.32,-1.5,.21,-.6,red);
        const tabletop=ctx.surfaceY(p.x,p.z,ctx.pState.pos.y)-root.position.y+.66;
        for(let i=0;i<2;i++){const cup=new THREE.Mesh(new THREE.CylinderGeometry(.045,.035,.12,8),stone);cup.position.set((i-.5)*.25,tabletop,0);root.add(cup);}
      }else if(p.kind==='chess'){
        box(root,1.2,.12,.95,0,.7,0,stone);box(root,.25,.65,.25,0,.33,0,stone);
        const ambient=new THREE.Group();ambient.name='board3d_ambient';root.add(ambient);m.ambient=ambient;
        const canvas=document.createElement('canvas');canvas.width=512;canvas.height=405;const c=canvas.getContext('2d'),scale=512/1.2,pitch=.08*scale,gx=256-4*pitch,gy=202.5-4.5*pitch;c.fillStyle='#B9B4A4';c.fillRect(0,0,512,405);
        for(let i=0;i<2200;i++){const x=(i*173.31)%512,z=(i*81.73)%405;c.fillStyle=i%2?'rgba(60,58,52,.16)':'rgba(255,255,250,.2)';c.fillRect(x,z,1.4,1.4);}c.fillStyle='rgba(70,64,54,.10)';c.fillRect(256-.37*scale,202.5-.41*scale,.74*scale,.82*scale);
        for(let pass=0;pass<2;pass++){c.save();c.translate(0,pass?0:1.2);c.strokeStyle=pass?'#3B3934':'rgba(255,255,248,.55)';c.lineWidth=1.7;c.strokeRect(gx-pitch*.25,gy-pitch*.25,pitch*8.5,pitch*9.5);c.beginPath();for(let r=0;r<10;r++){c.moveTo(gx,gy+r*pitch);c.lineTo(gx+8*pitch,gy+r*pitch);}for(let f=0;f<9;f++){c.moveTo(gx+f*pitch,gy);c.lineTo(gx+f*pitch,gy+(f===0||f===8?9:4)*pitch);if(f>0&&f<8){c.moveTo(gx+f*pitch,gy+5*pitch);c.lineTo(gx+f*pitch,gy+9*pitch);}}for(const r of [0,7]){c.moveTo(gx+3*pitch,gy+r*pitch);c.lineTo(gx+5*pitch,gy+(r+2)*pitch);c.moveTo(gx+5*pitch,gy+r*pitch);c.lineTo(gx+3*pitch,gy+(r+2)*pitch);}c.stroke();c.restore();}
        const boardTexture=new THREE.CanvasTexture(canvas);boardTexture.colorSpace=THREE.SRGBColorSpace;const board=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.95),new THREE.MeshStandardMaterial({map:boardTexture,roughness:.95,emissive:0xffffff,emissiveMap:boardTexture,emissiveIntensity:0}));board.rotation.x=-Math.PI/2;board.position.y=.761;ambient.add(board);
        const keys=Object.keys(GLYPHS),atlas=document.createElement('canvas');atlas.width=atlas.height=512;const ink=atlas.getContext('2d'),paintFaces=()=>{for(let i=0;i<keys.length;i++){const x=i%4*128,z=Math.floor(i/4)*128;ink.fillStyle='#E8D2A2';ink.fillRect(x,z,128,128);ink.strokeStyle=ink.fillStyle=side(keys[i])==='red'?'#A8261B':'#1E1A18';ink.lineWidth=3;ink.beginPath();ink.arc(x+64,z+64,57,0,Math.PI*2);ink.stroke();ink.font='900 56px "Noto Serif TC Chess",serif';ink.textAlign='center';ink.textBaseline='middle';ink.fillText(GLYPHS[keys[i]],x+64,z+66);}};
        const tex=new THREE.CanvasTexture(atlas);tex.colorSpace=THREE.SRGBColorSpace;const redrawFaces=()=>{paintFaces();tex.needsUpdate=true;};if(document.fonts?.load){document.fonts.load('900 56px "Noto Serif TC Chess"',keys.map(k=>GLYPHS[k]).join('')).then(redrawFaces);document.fonts.addEventListener('loadingdone',redrawFaces);}else redrawFaces();const geom=new THREE.CylinderGeometry(.034,.034,.022,12);geom.clearGroups();for(let i=0;i<geom.attributes.normal.count;i++)if(geom.attributes.normal.getY(i)<.5)geom.attributes.uv.setXY(i,.03,.03);const cells=new THREE.InstancedBufferAttribute(new Float32Array(64),2);geom.setAttribute('ambientCell',cells);const mat=new THREE.MeshStandardMaterial({map:tex,roughness:.8,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:0});mat.onBeforeCompile=shader=>{shader.vertexShader='attribute vec2 ambientCell;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv=(uv+ambientCell)/4.0;\n#endif\n#ifdef USE_EMISSIVEMAP\nvEmissiveMapUv=(uv+ambientCell)/4.0;\n#endif');};mat.customProgramCacheKey=()=> 'life-stone-discs';
        const pieces=new THREE.InstancedMesh(geom,mat,32);pieces.userData.noCull=true;pieces.frustumCulled=false;ambient.add(pieces);m.pieces=pieces;m.pieceCells=cells;m.pieceKeys=keys;m.pieceDummy=new THREE.Object3D();
        box(root,.6,.4,.35,0,.2,-1,wood);box(root,.6,.4,.35,0,.2,1,wood);m.elder=person(0,-1,'sit',true).group;
      }else if(p.kind==='exercise'){for(let i=0;i<5;i++)person((i%2)*1.8-1,Math.floor(i/2)*1.8);}
      else if(p.kind==='shuttle'){
        for(let i=0;i<2;i++)person(Math.cos(i*Math.PI)*2,Math.sin(i*Math.PI)*2);
        m.ball=new THREE.Group();const cork=new THREE.Mesh(new THREE.SphereGeometry(.07,8,6),red);m.ball.add(cork);const feathers=new THREE.Mesh(new THREE.ConeGeometry(.12,.25,5),stone);feathers.position.y=.15;m.ball.add(feathers);root.add(m.ball);
      }
    }
    on('frame',()=>{for(const [id,m]of models)if(m.pieces&&m.root.visible){m.ambient.children[0].material.emissiveIntensity=m.pieces.material.emissiveIntensity=Math.min(.18,Math.max(0,(ctx.dayNight.night-.5)*.36));const board=states.get(id)?.game?.board||initial;if(m.board===board)continue;m.board=board;let k=0;
      for(let i=0;i<90;i++)if(board[i]){const d=m.pieceDummy,index=m.pieceKeys.indexOf(board[i]);d.position.set((i%9-4)*.08,.773,(Math.floor(i/9)-4.5)*.08);d.rotation.y=side(board[i])==='black'?Math.PI:0;d.updateMatrix();m.pieces.setMatrixAt(k,d.matrix);m.pieceCells.setXY(k,index%4,3-Math.floor(index/4));k++;}
      m.pieces.count=k;m.pieces.instanceMatrix.needsUpdate=true;m.pieceCells.needsUpdate=true;
    }});
  }
  api.board3d=initBoardBoot(ctx,{models,now:activityNow,directory(host,phone,{tables,dist,routeOrSit}){
    const en=phone.lang==='en',tr=(vi,english)=>en?english:vi,make=(tag,text,cls,style)=>{const e=document.createElement(tag);e.textContent=text==null?'':String(text);e.className=cls||'';if(style)e.style.cssText=style;return e;},button=(parent,text,fn,cls='')=>{const b=make('button',text,'pc-btn '+cls);b.type='button';b.onclick=fn;parent.append(b);return b;};
    const ordered=[...tables].sort((a,b)=>dist(a)-dist(b)),nearest=ordered[0],status=t=>api.states.get(t.id)?.game&&!api.states.get(t.id).game.winner?tr('đang có ván','game in progress'):tr('ông cụ đang chờ','the elder is waiting'),name=t=>t[en?'en':'vi'],route=t=>{setDestination({x:t.x,z:t.z,label:name(t)});phone.openApp('maps');};
    const card=make('article',null,'a4-life-feature a4-card a4-section','background:var(--sun-soft)');card.append(make('span',tr('Gần bạn nhất','Nearest'),'a4-section-title'),make('h3',name(nearest)),make('p',tr('Cờ tướng · Cờ vua','Xiangqi · Chess')),make('p',status(nearest)+' · '+Math.round(dist(nearest))+' m'));if(dist(nearest)<=3.5)button(card,tr('Ngồi vào bàn','Sit at the table'),()=>routeOrSit(nearest.id,phone),'a4-primary');else button(card,tr('Chỉ đường','Directions'),()=>route(nearest),'a4-primary');host.append(card);
    const list=make('div',null,'a4-life-list'),glyph='M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 6.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11zM12 9.5v5M9.5 12h5';
    for(const t of ordered){const row=make('article',null,'a4-life-row a4-board-row','display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');for(const [k,v]of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.75','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);path.setAttribute('d',glyph);svg.append(path);svg.style.cssText='width:40px;height:40px;padding:8px;box-sizing:border-box;border-radius:50%;background:var(--accent-soft);color:var(--accent-ink)';
      const text=make('div',null,'a4-board-copy'),meta=make('aside',null,'a4-board-meta','display:flex;flex-direction:column;align-items:flex-end;gap:6px');text.append(make('strong',name(t),'','font:600 16px/22px var(--font-ui)'),make('small',tr('Cờ tướng · Cờ vua · ','Xiangqi · Chess · ')+status(t),'','font:400 14px/20px var(--font-ui);color:var(--ink-2);white-space:normal'));meta.append(make('span',Math.round(dist(t))+' m','a4-board-distance','font:600 16px/20px var(--font-data);font-variant-numeric:tabular-nums;color:var(--ink-2)'));const b=button(meta,tr('Chỉ đường','Directions'),()=>route(t));b.style.cssText='width:auto;min-height:44px;margin:0;padding:6px 12px;border-radius:999px;background:var(--teal-soft);color:var(--teal);font-size:13px';row.append(svg,text,meta);list.append(row);
    }host.append(list);
    const records=api.boards.get('records'),recordCard=make('article',null,'a4-card a4-section a4-board-records'),tiles=make('div',null,'a4-board-tiles','display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px');recordCard.append(make('h3',tr('Thành tích','Records')),tiles);for(const [id,vi,english]of [['xiangqi','Cờ tướng','Xiangqi'],['chess','Cờ vua','Chess']]){const r=records?.[id]||{w:0,l:0,d:0},tile=make('section',null,'a4-board-record','padding:12px;border:1px solid var(--line);border-radius:16px;background:var(--fill-quiet)');tile.dataset.boardRecord=id;tile.append(make('strong',en?english:vi,'','display:block;font-size:14px;font-weight:600'),make('strong',r.w,'a4-board-wins','display:block;font:600 28px/32px var(--font-data);font-variant-numeric:tabular-nums;color:var(--accent-ink)'),make('span',tr('Thắng','Wins'),'','display:block;font-size:14px'),make('small',tr('Thua ','Losses ')+r.l+' · '+tr('Hoà ','Draws ')+r.d,'','font:400 14px/20px var(--font-ui);color:var(--ink-2)'));tiles.append(tile);}recordCard.append(make('p',tr('Lưu trên máy này','Saved on this device'),'a4-board-local','margin:12px 0 0;font-size:12px;color:var(--ink-2)'));host.append(recordCard);
  }});
  return api;
}
