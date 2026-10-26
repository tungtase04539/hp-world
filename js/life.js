import { NEIGHBORS,NEIGHBOR_MEMORIES,neighborState,neighborDay } from './shared/neighbors.js';
import * as THREE from 'three';
import { on,addInteraction,addPose } from './gamehooks.js';
import { openPhone } from './phone/registry.js';
import { registerActivityApp as registerPhoneApp } from './phone/activities.js';
import { setDestination } from './map2/index.js';
import { LIFE_POINTS,DRINKS,LAP_POINTS,near,morning,shuttleAt } from './shared/life.js';
import { GLYPHS,PIECES,initialBoard,side,legalMove,inCheck } from './shared/xiangqi.js';
import { BENCHES } from './shared/benches.js';
import { seatCafe } from './life_transport.js';
import { sitAt,standUp } from './ui/bench.js';
import { makeHumanoid } from './character.js';
import { createSoloLife } from './life_solo.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const errors={come_closer:['Đến gần điểm này đã nhá.','Come closer first.'],join_first:['Ngồi vào chỗ trước nhé.','Join first.'],full:['Đủ người rồi, đứng xem một lát nhé.','Full. You can watch.'],illegal_move:['Nước này chưa đúng luật.','Illegal move.'],waiting_opponent:['Đang chờ người cùng chơi.','Waiting for opponent.'],wait_turn:['Chờ đến lượt nhé.','Wait for your turn.'],missed:['Hụt rồi, thử nhịp sau nhé.','Missed. Try the next flight.'],morning_only:['Nhóm tập lúc 5–7 giờ sáng.','Exercise runs from 05:00 to 07:00.'],too_fast:['Chậm nhịp một chút nhé.','A little slower.'],insufficient_funds:['Ví chưa đủ tiền.','Insufficient balance.'],next_waypoint:['Đi tiếp theo điểm chỉ đường nhé.','Follow the next waypoint.'],walk_slowly:['Đi thong thả, đủ vòng mới tính nhé.','Walk the whole lap.'],start_exercise:['Bắt đầu bài tập trước nhé.','Start an exercise first.']};
const awards={cafe_regular:['Khách quen vỉa hè','Sidewalk regular'],garden_chess:['Bạn cờ vườn hoa','Garden chess friend'],morning_rhythm:['Đều nhịp buổi sáng','Morning rhythm'],lake_lap:['Một vòng Tam Bạc','Tam Bạc lap'],shuttle_ten:['Chuyền cầu khéo','Shuttle rally']};
Object.assign(errors,{sit_first:['Ngồi vào ghế trước nhé.','Sit down first.'],on_foot_only:['Xuống xe rồi đi bộ nhé.','Continue on foot.'],restart_lap:['Vòng này bị gián đoạn. Về điểm đầu để đếm lại nhé.','Lap interrupted. Return to the start.'],pending_request:['Có yêu cầu đang chờ. Bấm Thử lại để kiểm tra nhé.','Retry the pending request first.'],network:['Mạng chưa trả lời. Bấm Thử lại, giữ nguyên yêu cầu nhé.','No response. Retry the same request.'],account_changed:['Tài khoản đã đổi, mở lại hoạt động nhé.','Account changed. Reopen activities.'],not_eligible:['Hoạt động này chưa mở cho tài khoản hiện tại.','This account cannot use this activity yet.'],offline:['Chưa nối được máy chủ.','Server disconnected.'],game_over:['Ván đã kết thúc rồi.','The game has ended.']});
Object.assign(errors,{
 neighbor_today:['Hôm nay đã hỏi thăm rồi. Ghé lại khi tiện nhé.','We have already caught up today.'],
 neighbor_talk_first:['Hỏi thăm trước khi mời nước nhé.','Say hello before offering a drink.'],
 neighbor_gift_today:['Hôm nay đã mời nước rồi. Mai ghé khi tiện nhé.','You offered a drink today. Visit again when it suits you.'],
 neighbor_locked:['Thêm lần ghé và tìm đúng món cô chú thích nhé.','Visit again and discover their favourite drink.'],
 neighbor_bad_choice:['Chọn một câu chuyện trong danh sách nhé.','Choose one of the listed stories.']
});
errors.idempotency_conflict=['Yêu cầu cũ đã dùng cho việc khác. Mở lại hoạt động nhé.','That request was already used for another action. Reopen activities.'];
const reasons={timeout:'hết giờ',checkmate:'chiếu bí',stalemate:'hết nước',perpetual_check:'chiếu dai',repetition:'lặp thế',quiet:'120 nước không ăn quân',resign:'xin thua',left:'rời bàn',abandoned:'người chơi đã rời'};
export function initLife(ctx) {
  const solo=createSoloLife({storage:localStorage,hour:()=>ctx.dayNight.activityHour(activityNow()),position:()=>({x:ctx.pState.pos.x,z:ctx.pState.pos.z,mode:ctx.pState.mounted?4:0})});
  const states=new Map(),models=new Map();let active=null,joinedPoint=null,walking=false,options={npc:false,level:1,clock:0},pending=null,busy=false,seating=false,serverSkew=0;
  const online=()=>!!ctx.net?.online;
  const activityNow=()=>Date.now()+(online()?serverSkew:0);
  async function command(point,action,extra={}) {
    if(busy||(seating&&action!=='leave'))return null;
    const account=online()?ctx.net.economyAccountId():null;
    const pendingKey='hp3d.life.pending.'+(account||'solo');
    if(!pending||pending.account!==account){try{const saved=JSON.parse(sessionStorage.getItem(pendingKey));pending=saved?.account===account&&typeof saved.requestId==='string'&&saved.extra&&LIFE_POINTS.some(p=>p.id===saved.point)?saved:null;}catch{pending=null;}}
    // Retry exactly the same paid/move intent following an ambiguous transport failure.
    if(pending&&(pending.point!==point.id||pending.action!==action||JSON.stringify(pending.extra)!==JSON.stringify(extra)))return {ok:false,error:'pending_request'};
    const request=pending||{point:point.id,action,requestId:crypto.randomUUID(),extra,options:point.kind==='chess'?{...options}:{},account};
    if(request.account!==account){pending=null;return {ok:false,error:'account_changed'};}
    busy=true;let r;
    if(action!=='poll'){try{sessionStorage.setItem(pendingKey,JSON.stringify(request));}catch{}}
    try{const body={point:request.point,action:request.action,requestId:request.requestId,...request.extra,...request.options};
      r=online()?await ctx.net.life(body,account):await solo.command(body,point);
      if(r.ok){if(online())serverSkew=(r.serverNow??r.serverAt)-Date.now();states.set(point.id,r);pending=null;if(action==='join')joinedPoint=point;if(action==='leave')joinedPoint=null;}
      else if(r.status>=500||['network','offline','service_unavailable','rate_limited'].includes(r.error))pending=request;else pending=null;
      if(!pending){try{sessionStorage.removeItem(pendingKey);}catch{}}
      return r;
    }catch{pending=request;return {ok:false,error:'network'};}finally{busy=false;}
  }
  buildWorld();
  const api={points:LIFE_POINTS,states,command,open:point=>{active=LIFE_POINTS.find(p=>p.id===point)||null;document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:point}}));openPhone('activities',{activity:'activities',point});},get active(){return active;}};
  ctx.life=api;
  addPose(()=>{
    if(!joinedPoint||!near(ctx.pState.pos,joinedPoint,8))return null;
    const p=joinedPoint,s=states.get(p.id);if(!s||s.you<0||p.kind!=='chess')return null;
    const z=p.z+(s.seat===0?1:-1),y=(ctx.world.footSurfaceY?.(p.x,z,ctx.pState.pos.y)??ctx.surfaceY(p.x,z,ctx.pState.pos.y))-.44;
    return {x:p.x,z,y,yaw:s.seat===0?Math.PI:0,sit:true};
  });
  const app={id:'activities',title:{vi:'Hoạt động',en:'Activities'},icon:'assets/uikit/icons/quest.svg',order:35,solo:true,mount};
  registerPhoneApp(app);
  addInteraction(pos=>LIFE_POINTS.filter(p=>near(pos,p,3.5)).map(p=>({kind:'life',d:Math.hypot(pos.x-p.x,pos.z-p.z),label:`<b>E</b> — ${document.documentElement.lang==='en'?'Try this':'Thử việc này'}: ${document.documentElement.lang==='en'?p.en:p.vi}`,run:()=>api.open(p.id)})));
  let lastPoll=0,lastSound=0,lastN4=0,lastWalk=0;let audioContext=null;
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
    const exercise=active?.kind==='exercise'&&states.get(active.id)?.progress?.exercise;
    if(audioContext&&exercise&&morning(hour)&&near(ctx.pState.pos,active,12)&&t-lastSound>=1000){lastSound=t;const o=audioContext.createOscillator(),g=audioContext.createGain();o.frequency.value=[262,330,392,330,294,349,392,294][Math.floor((t-exercise.start)/1000)%8];g.gain.setValueAtTime(.015,audioContext.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.2);o.connect(g).connect(audioContext.destination);o.start();o.stop(audioContext.currentTime+.21);}
  });
  function mount(host,phone,params) {
    let alive=true,selected=null,rendered=null;const en=phone.lang==='en',tr=(vi,enText)=>en?enText:vi;
    if(params?.point)active=LIFE_POINTS.find(p=>p.id===params.point)||null;
    const root=el('section',undefined,'pc-kit pc-life');host.append(root);
    for(const event of ['keydown','keyup','pointerdown','wheel'])root.addEventListener(event,e=>e.stopPropagation());
    const notice=el('p','', 'life-notice');notice.setAttribute('role','status');
    const body=el('div');root.append(notice,body);
    const button=(parent,text,fn)=>{const b=el('button',text,'pc-btn');b.type='button';b.onclick=fn;parent.append(b);return b;};
    async function act(action,extra={}){
      if(seating)return;
      const p=active;if(!p)return;const r=await command(p,action,extra);
      if(r?.ok&&action==='join'&&p.kind==='cafe'){
        const index=BENCHES.findIndex(b=>b.id===p.id);
        seating=true;
        try{
          const seated=await seatCafe(BENCHES[index].seats.length,seat=>sitAt(ctx,index,seat),()=>command(p,'leave'));
          if(!seated){r.error='full';r.ok=false;}else ctx.resident?.signal('life:cafe-seated');
        }finally{seating=false;}
      }
      if(!alive)return;
      if(r?.ok&&action==='drink')ctx.resident?.signal('life:drink');
      if(r?.ok&&['join','drink','exercise','beat','kick'].includes(action))document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:p.id}}));
      if(!r){notice.textContent=tr('Đang xử lý…','Working…');return;}
      notice.textContent=r.ok?tr('Xong rồi nhé.','Done.'):(errors[r.error]?.[en?1:0]||tr('Chưa xong: ','Incomplete: ')+r.error);
      if(r.ok&&action==='neighborTalk')notice.textContent=tr('Cô chú vui vì cháu ghé! +1 thân quen. Đọc gợi ý rồi chọn lời mời nước nhé.','Good to see you! +1 familiarity. Read the clue and choose a drink.');
      if(r.ok&&action==='neighborGift')notice.textContent=r.progress.neighbors[p.id].liked?tr('Đúng món yêu thích! Đã trả tiền nước, +1 thân quen.','Favourite drink! Payment confirmed, +1 familiarity.'):tr('Đã trả tiền nước. Cô chú cảm ơn, nhưng thích món trong gợi ý hơn. Không thêm điểm.','Payment confirmed. Thank you, but they prefer the drink in the clue. No extra familiarity.');
      if(r.ok&&action==='neighborChoice')notice.textContent=tr('Câu chuyện đã được ghi nhớ. Lần tới cô chú sẽ nhắc lại.','Your story choice is saved. They will remember next time.');
      if(r.ok&&action==='leave'&&p.kind==='cafe')standUp(ctx);
      rendered=null;render();
    }
    function render(){
      if(!alive)return;const s=active&&states.get(active.id),signature=JSON.stringify([active?.id,s&&[s.players,s.you,s.seat,s.game,s.flight,s.hits,s.progress,s.achievements,s.balance],pending?.requestId,Math.floor(ctx.dayNight.activityHour(activityNow()))]);
      if(signature===rendered)return;rendered=signature;body.replaceChildren();
      body.append(el('h2',tr('Hoạt động phố mình','Life around town')));
      if(pending)button(body,tr('Thử lại yêu cầu đang chờ','Retry pending request'),()=>{active=LIFE_POINTS.find(p=>p.id===pending.point);act(pending.action,pending.extra);});
      body.append(el('p',online()?tr('Chơi cùng mọi người · thành tích máy chủ','Online · server achievements'):tr('Chơi với NPC · ví và thành tích lưu trên máy','NPC play · wallet and achievements on this device')));
      if(!active){
        for(const p of LIFE_POINTS){const row=el('article',undefined,'pc-card');row.append(el('strong',en?p.en:p.vi));button(row,tr('Xem hoạt động','View activity'),()=>{active=p;rendered=null;render();command(p,'poll');}).dataset.coach=p.kind==='cafe'?'life.cafe.view':'life.view.'+p.id;button(row,tr('Chỉ đường','Directions'),()=>{setDestination({...p,label:en?p.en:p.vi});phone.openApp('maps');});body.append(row);}return;
      }
      const p=active;button(body,tr('← Các điểm khác','← Other places'),()=>{active=null;rendered=null;render();});body.append(el('h3',en?p.en:p.vi));
      button(body,tr('Chỉ đường tới đây','Directions here'),()=>{setDestination({...p,label:en?p.en:p.vi});phone.openApp('maps');});
      body.append(el('p',tr('Có mặt: ','Present: ')+(s?.players||0)+(online()?'':tr(' + hàng xóm NPC',' + NPC neighbours'))));
      if(p.kind==='cafe'){
        const chat=[['Ngồi nghỉ đã, uống gì tôi lấy?','Take a seat. What would you like?'],['Ngồi đây nhìn phố cũng nhanh hết buổi.','Time slips by watching the street here.'],['Cốc để bên này nhé, khỏi vướng tay.','I’ll put the cup this side, out of your way.'],['Để tôi kê ghế cho.','Let me pull up a chair.']][Math.floor(Date.now()/6000)%4];body.append(el('p','“'+chat[en?1:0]+'”'));
        button(body,tr('Ngồi cùng bàn','Sit at this table'),()=>act('join')).dataset.coach='life.cafe.join';
        for(const d of DRINKS)button(body,`${en?d.en:d.vi} · ${d.price.toLocaleString(en?'en-US':'vi-VN')} đ`,()=>act('drink',{item:d.id})).dataset.coach=d.id==='tea'?'life.cafe.drink':'life.drink.'+d.id;
        const npc=NEIGHBORS[p.id];
        if(npc){
          const n=neighborState(s?.progress||{},p.id),today=neighborDay(activityNow()),card=el('section',undefined,'pc-card life-neighbor');card.dataset.neighbor=p.id;
          card.append(el('h3',en?npc.en:npc.vi),el('p',npc.clue[en?1:0]),el('p',tr('Thân quen: ','Familiarity: ')+n.xp+'/6 · '+tr('Lần ghé: ','Visits: ')+n.days+' · '+tr('Cảnh: ','Scenes: ')+n.scene+'/3'));
          card.append(el('p',tr('Mỗi ngày Việt Nam: một lần hỏi thăm, một lời mời nước. Không mất tiến độ khi vắng mặt. Điểm thân quen chỉ mở chuyện, không đổi tiền/XP thiên phú.','Each Vietnam day: one greeting and one drink offer. No progress is lost between visits. Familiarity only unlocks stories, with no money or talent XP.')));
          const talk=button(card,n.day===today?tr('Đã hỏi thăm hôm nay','Greeted today'):tr('Hỏi thăm hàng xóm','Greet neighbour'),()=>act('neighborTalk'));talk.disabled=n.day===today;talk.dataset.neighborAction='talk';
          for(const d of DRINKS){const gift=button(card,tr('Mời ','Offer ')+(en?d.en:d.vi)+' · '+d.price.toLocaleString()+' đ',()=>act('neighborGift',{item:d.id}));gift.disabled=n.day!==today||n.giftDay===today;gift.dataset.neighborGift=d.id;}
          if(n.lastGift)card.append(el('p',n.liked?tr('“Đúng món cô chú thích rồi, cảm ơn cháu!” · +1 thân quen','“My favourite, thank you!” · +1 familiarity'):tr('“Cảm ơn cháu. Lần tới mình thử món trong lời gợi ý nhé.” · Không thêm điểm','“Thank you. Next time, try the drink in my clue.” · No extra familiarity')));
          if(n.choices.length){const remembered=npc.choices.find(c=>c[0]===n.choices.at(-1));card.append(el('p',tr('Cô chú nhớ cháu chọn: ','They remember your choice: ')+remembered[en?2:1]),el('p',NEIGHBOR_MEMORIES[remembered[0]][en?1:0]));}
          if(n.scene<3){card.append(el('p',npc.scenes[n.scene][en?1:0]));
            if(n.days>=n.scene+1&&n.xp>=(n.scene+1)*2){for(const [id,vi,eng]of npc.choices){const choice=button(card,en?eng:vi,()=>act('neighborChoice',{item:id}));choice.dataset.neighborChoice=id;}}
            else card.append(el('p',tr('Mở cảnh kế: ','Next scene: ')+(n.scene+1)+tr(' ngày ghé và ',' visit days and ')+(n.scene+1)*2+tr(' điểm thân quen.',' familiarity.')));
          }else card.append(el('p',tr('“Ghế này luôn có chỗ cho cháu. Hôm nào tiện lại ghé nhé.”','“There is always a chair for you. Come by whenever you like.”')));
          body.append(card);
        }
        if(s?.progress?.drink)body.append(el('p',tr('Ví sau lần gọi nước: ','Balance after last order: ')+s.progress.drink.balance.toLocaleString()+' đ'));
        body.append(el('p',tr('Ngồi cùng bàn để chọn kênh Ghế đá khi trò chuyện. Quyền chat của bạn vẫn như cũ.','Sit together to use table chat. Your usual chat permissions apply.')));
      }else if(p.kind==='chess'){
        body.append(el('p',tr('“Đánh thong thả thôi, tôi đợi được.” Không cược tiền.','“Take your time.” No betting.')));
        const controls=el('details');controls.open=!s?.game;controls.append(el('summary',tr('Bạn cờ, mức chơi và đồng hồ','Opponent, level and clock')));body.append(controls);
        const select=(label,values,key)=>{const l=el('label',label,'pc-field'),n=el('select',undefined,'pc-input');for(const [v,text]of values){const o=el('option',text);o.value=v;n.append(o);}n.value=options[key];n.onchange=()=>{options[key]=key==='npc'?n.value==='true':Number(n.value);};l.append(n);controls.append(l);};
        if(online())select(tr('Bạn cờ','Opponent'),[['false',tr('Người chơi','Player')],['true',tr('Ông cụ NPC','NPC elder')]],'npc');
        select(tr('Mức NPC','NPC level'),[[1,tr('Làm quen','Beginner')],[2,tr('Vừa sức','Intermediate')],[3,tr('Chắc tay','Advanced')]],'level');
        select(tr('Đồng hồ mỗi bên','Clock per side'),[[0,tr('Không đồng hồ','Untimed')],[180000,tr('3 phút','3 minutes')],[300000,tr('5 phút','5 minutes')]],'clock');
        button(body,tr('Ngồi chơi / ván mới','Play / new game'),()=>{selected=null;act('join');}).dataset.coach='life.chess.join';
        const g=s?.game;if(g){const color=g.turn==='red'?tr('Đỏ','Red'):tr('Đen','Black');body.append(el('p',g.winner?tr('Kết thúc: ','Result: ')+(g.winner==='red'?tr('Đỏ thắng','Red wins'):g.winner==='black'?tr('Đen thắng','Black wins'):tr('Hoà','Draw'))+' · '+(en?g.reason:reasons[g.reason]||g.reason):tr('Lượt: ','Turn: ')+color+(inCheck(g.board,g.turn)?tr(' · Chiếu tướng',' · Check'):'')));
          if(g.clock.some(Boolean)){const clock=el('p');clock.setAttribute('aria-label',tr('Đồng hồ Đỏ / Đen','Red / Black clock'));body.append(clock);root._clock=clock;}
          const wrap=el('div',undefined,'life-board-wrap'),board=el('div',undefined,'life-board');board.setAttribute('role','group');board.setAttribute('aria-label',tr('Bàn cờ tướng 9 cột 10 hàng','Xiangqi board, 9 files, 10 ranks'));wrap.append(board);body.append(wrap);
          g.board.forEach((piece,i)=>{const b=button(board,piece?GLYPHS[piece]:'·',()=>{
            const mine=s.seat===0?'red':'black';if(s.you<0||s.seat<0||g.winner)return;
            if(side(piece)===mine){selected=i;rendered=null;render();}
            else if(selected!==null){const from=selected;selected=null;act('move',{from,to:i});}
          });b.classList.add(side(piece)||'empty');b.setAttribute('aria-label',`${i%9+1},${Math.floor(i/9)+1}: ${piece?PIECES[piece.toLowerCase()]:tr('trống','empty')}`);b.setAttribute('aria-pressed',String(selected===i));if(selected!==null&&legalMove(g.board,selected,i,s.seat===0?'red':'black'))b.classList.add('legal');});
          if(s.you>=0)button(body,tr('Xin thua','Resign'),()=>act('resign'));
        }
        body.append(el('p',tr('Đứng gần bàn để xem; chọn quân rồi chọn ô đến. Ba lần lặp thế hoặc 120 nước không ăn quân: hoà.','Watch near the table. Select a piece, then its destination. Threefold repetition or 120 quiet plies: draw.')));
      }else if(p.kind==='exercise'){
        body.append(el('p',tr('Nhóm tập 5–7 giờ sáng theo giờ Việt Nam.','Group exercise: 05:00–07:00 Vietnam time.')));
        button(body,tr('Vào nhóm tập','Join exercise'),()=>act('exercise')).dataset.coach='life.exercise.join';
        const beat=el('progress');beat.max=1000;beat.value=0;beat.setAttribute('aria-label',tr('Nhịp tập: bấm khi thanh đầy','Exercise beat: tap when full'));beat.className='pc-progress';body.append(beat);root._beat=beat;
        button(body,tr('Bấm theo nhịp · mỗi giây','Tap the beat · every second'),()=>act('beat'));
        button(body,tr('Nhạc nhẹ: bật / tắt','Soft pulse: on / off'),()=>{if(audioContext){audioContext.close();audioContext=null;}else{const Audio=window.AudioContext||window.webkitAudioContext;if(Audio)audioContext=new Audio();}});
        body.append(el('p',tr('Nhịp đúng: ','On-beat taps: ')+(s?.progress?.exercise?.hits||0)));
        if(p.id==='exercise-lake'){const next=s?.progress?.walk?.next||0;button(body,tr('Đi bộ vòng hồ · chỉ đường điểm kế','Lake walk · next waypoint'),()=>{walking=true;setDestination({...LAP_POINTS[next],label:tr('Vòng hồ · điểm ','Lake lap · checkpoint ')+(next+1)});phone.openApp('maps');});button(body,tr('Ghi nhận điểm đi bộ','Check in at waypoint'),()=>act('walk'));body.append(el('p',`${next}/${LAP_POINTS.length} · `+tr('Đi đủ vòng; tự đếm điểm khi tới, không đi xe.','Waypoints count automatically on foot.')));}
      }else if(p.kind==='shuttle'){
        body.append(el('p',tr('2–6 người, NPC thế chỗ trống. Chạm lúc cầu tới chân mình.','2–6 players; an NPC fills the empty slot. Tap as it reaches your foot.')));
        button(body,tr('Vào vòng đá cầu','Join the circle'),()=>act('join')).dataset.coach='life.shuttle.join';const meter=el('progress');meter.className='pc-progress';meter.max=1600;meter.value=0;meter.setAttribute('aria-label',tr('Cầu tới chân khi thanh đầy','Shuttle reaches your foot when full'));body.append(meter);root._shuttle=meter;
        button(body,tr('Đá cầu','Kick'),()=>act('kick'));body.append(el('p',tr('Chuỗi chuyền: ','Rally: ')+(s?.hits||0)));const turn=el('p');root._turn=turn;body.append(turn);
      }
      if(s?.you>=0)button(body,tr('Rời hoạt động','Leave activity'),()=>act('leave'));
      for(const a of s?.achievements||[])body.append(el('p','★ '+(awards[a.achievement]?.[en?1:0]||a.achievement)+' ×'+a.value,'pc-badge'));
    }
    const timer=setInterval(()=>{
      render();const s=active&&states.get(active.id),t=activityNow();
      if(root._beat&&s?.progress?.exercise)root._beat.value=(t-s.progress.exercise.start)%1000;
      if(root._shuttle&&s?.flight){root._shuttle.value=Math.min(1600,t-s.flight.at);root._turn.textContent=s.flight.to===s.you?tr('Sắp đến lượt mình','Your turn next'):tr('Đang chuyền cho bạn cùng chơi','Passing to another player');}
      if(root._clock&&s?.game){const g=s.game,ready=!online()||s.npc||s.players>=2;root._clock.textContent=g.clock.map((n,i)=>Math.max(0,Math.ceil((n-(!g.winner&&ready&&(i===0?'red':'black')===g.turn?Math.max(0,t-g.at):0))/1000))+' s').join(' / ');}
    },100);
    app.unmount=()=>{alive=false;clearInterval(timer);root.remove();};render();
    if(active)command(active,'poll');
  }
  function buildWorld(){
    const css=el('link');css.rel='stylesheet';css.href=new URL('../css/life.css',import.meta.url).href;document.head.append(css);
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
        const canvas=document.createElement('canvas');canvas.width=360;canvas.height=400;const c=canvas.getContext('2d');c.fillStyle='#e2c693';c.fillRect(0,0,360,400);c.strokeStyle='#403322';for(let i=0;i<10;i++){c.beginPath();c.moveTo(20,20+i*40);c.lineTo(340,20+i*40);c.stroke();}for(let i=0;i<9;i++){c.beginPath();c.moveTo(20+i*40,20);c.lineTo(20+i*40,380);c.stroke();}c.fillStyle='#e2c693';c.fillRect(21,182,318,36);
        const board=new THREE.Mesh(new THREE.PlaneGeometry(1,.85),new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(canvas),roughness:1}));board.rotation.x=-Math.PI/2;board.position.y=.765;root.add(board);
        const pieces=[];for(let i=0;i<32;i++){const chip=new THREE.Mesh(chipGeometry,wood),label=new THREE.Mesh(labelGeometry,pieceMats.get('p'));label.rotation.x=-Math.PI/2;label.position.y=.013;chip.add(label);chip.userData.label=label;root.add(chip);pieces.push(chip);}m.pieces=pieces;
        box(root,.6,.4,.35,0,.2,-1,wood);box(root,.6,.4,.35,0,.2,1,wood);person(0,-1,'sit',true);
      }else if(p.kind==='exercise'){for(let i=0;i<5;i++)person((i%2)*1.8-1,Math.floor(i/2)*1.8);}
      else if(p.kind==='shuttle'){
        for(let i=0;i<2;i++)person(Math.cos(i*Math.PI)*2,Math.sin(i*Math.PI)*2);
        m.ball=new THREE.Group();const cork=new THREE.Mesh(new THREE.SphereGeometry(.07,8,6),red);m.ball.add(cork);const feathers=new THREE.Mesh(new THREE.ConeGeometry(.12,.25,5),stone);feathers.position.y=.15;m.ball.add(feathers);root.add(m.ball);
      }
    }
    on('frame',()=>{for(const [id,m]of models)if(m.pieces&&m.root.visible){const board=states.get(id)?.game?.board||initial;if(m.board===board)continue;m.board=board;let k=0;
      for(let i=0;i<90;i++)if(board[i]){const chip=m.pieces[k++];chip.visible=true;chip.position.set((i%9-4)*.117,.79,(Math.floor(i/9)-4.5)*.087);chip.material=side(board[i])==='red'?red:wood;chip.userData.label.material=pieceMats.get(board[i]);}
      for(let i=k;i<m.pieces.length;i++)m.pieces[i].visible=false;
    }});
  }
  return api;
}
