import { lang, onLangChange } from '../i18n.js';
import { stepText, EN_CHAPTERS } from './copy.js';
import { on, emit } from '../gamehooks.js';
import { registerPhoneApp, onPhone, notify } from '../phone/registry.js';
import { NPC_DATA } from '../npcs.js';
import { quests } from '../quests.js';
import { registerLayer, unregisterLayer, getMapInfo, setDestination, previewRoute } from '../map2/index.js';
import { createCoach } from './index.js';
import { createWorldCoach } from './world.js';
import { createProgress, SAVE_KEY } from './progress.js';
import { STEPS, CHAPTERS, BY_ID } from './catalog.js';
import { installCoachKeys } from './keys.js';
import {stopTargets,legalStop} from './traffic.js';
import {trafficNow} from '../traffic_rules.js';
import { savedLessonEvent } from './observations.js';
import {icon} from '../ui3/icon.js';

export function initResident(ctx,{legacy,storyMode=false}={}) {
  const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('../../css/coach.css',import.meta.url).href;document.head.append(style);
  let owner=ctx.net?.hudIdentity?.().playerId||'solo';
  let progress=createProgress({key:SAVE_KEY+'.'+owner,legacy,returning:ctx.returning,onError:()=>ctx.ui.toast(lang==='en'?'Could not save your lessons. Please keep this tab open for now.':'Chưa lưu được nhập môn. Đừng đóng trang vội nhé.')});
  const world=createWorldCoach(ctx,{registerLayer,unregisterLayer,getMapInfo,getRoute:previewRoute}),coach=createCoach({world,isTouch:()=>ctx.input.isTouch}),off=[installCoachKeys()];
  const card=document.createElement('section');card.id='resident-coach';card.hidden=true;card.setAttribute('aria-label','Cư dân mới');document.body.append(card);
  let active=null,replay=null,started=false,dirty=false,syncing=false,nextSync=0,elapsed=0,move=0,run=0,ride=0,idle=0,reminded=false,previous={...ctx.pState.pos},yaw=ctx.cam.yaw;
  let remoteLoaded=!ctx.net?.online,guideHost=null,analyticsConsent=false;
  const tr=(vi,en)=>lang==='en'?en:vi;
  const text=s=>storyMode&&s.id==='linh'?tr('Chào Linh ở hàng vỉa hè nhé.','Say hello to Linh at the sidewalk table.'):storyMode&&s.id==='food'?tr('Ngồi ở bàn Linh, chọn một món ăn sáng nhé.','Sit at Linh’s table and pick your breakfast.'):stepText(s,lang==='en');
  const chapters=()=>lang==='en'?EN_CHAPTERS:CHAPTERS;
  const online=()=>!!ctx.net?.online;
  const stops=stopTargets(ctx.world.roadNet);let stopDwell=0,stopTarget=null;
  function usable(s){return (!storyMode||storyLessons.some(x=>x.id===s.id))&&s.connected&&(!s.online||online())&&(!s.id.startsWith('job-')||!!ctx.quest3Content);}
  const storyLessons=['walk','camera','run','linh','phone','map','destination','reroute','food','cafe-seat','photo'].map(id=>BY_ID.get(id));
  function current(){return replay?BY_ID.get(replay):storyMode&&ctx.storyChapter!==1?undefined:(storyMode?storyLessons:STEPS).find(s=>usable(s)&&(!progress.state.done[s.id]||online()&&progress.state.done[s.id]==='online-later'));}
  function target(s){
    if(storyMode&&(s.id==='linh'||s.id==='food'))return ctx.questEntries?.find(n=>n.id==='linh_sang');
    if(s.id==='red-light'){stopTarget=stops.slice().sort((a,b)=>Math.hypot(a.x-ctx.pState.pos.x,a.z-ctx.pState.pos.z)-Math.hypot(b.x-ctx.pState.pos.x,b.z-ctx.pState.pos.z))[0];return stopTarget;}
    if(s.id==='interior-shop'||s.id==='interior-mall')return ()=>ctx.interior?.places.filter(p=>s.id==='interior-mall'?p.kind==='mall':p.kind==='shop').sort((a,b)=>Math.hypot(a.x-ctx.pState.pos.x,a.z-ctx.pState.pos.z)-Math.hypot(b.x-ctx.pState.pos.x,b.z-ctx.pState.pos.z))[0];
    if(s.target==='world.guide')return NPC_DATA.find(n=>n.id==='guide');
    if(s.target==='world.destination')return ()=>getMapInfo().destination;
    if(s.target==='world.food')return NPC_DATA.find(n=>n.id==='coba');
    if(s.target==='world.landmark')return ctx.signs.reduce((a,b)=>Math.hypot(b.lm.x-ctx.pState.pos.x,b.lm.z-ctx.pState.pos.z)<Math.hypot(a.lm.x-ctx.pState.pos.x,a.lm.z-ctx.pState.pos.z)?b:a).lm;
    if(s.world){const type=s.id==='motorbike'?'motorbike':s.id==='boat'?'boat':'bike';return ()=>ctx.vehicles.filter(v=>v.type===type).sort((a,b)=>a.pos.distanceToSquared(ctx.pState.pos)-b.pos.distanceToSquared(ctx.pState.pos))[0]?.pos;}
    if(s.id==='walk'||s.id==='camera'||s.id==='run')return document.querySelector('canvas');
    return s.target;
  }
  function button(host,text,fn,key){const b=document.createElement('button');b.type='button';b.textContent=text;if(key)b.dataset.coach=key;b.onclick=fn;host.append(b);return b;}
  function action(a){progress.act(a);dirty=true;render();}
  function practice(id){const step=BY_ID.get(id);if(!step||!usable(step))return false;replay=id;progress.act({type:'pause',value:false});render();return true;}
  function guide(host){
    guideHost=host;host.replaceChildren();const h=document.createElement('h2');h.textContent=tr('Cẩm nang · Cư dân mới','Guide · New resident');host.append(h);
    const p=document.createElement('p');p.textContent=tr('Linh dẫn từng việc thôi. Cứ đi chơi tự do, thích thì quay lại nhé.','One lesson at a time. Explore freely and return whenever you like.');host.append(p);
    const consentLabel=document.createElement('label'),consent=document.createElement('input');consent.type='checkbox';consent.checked=analyticsConsent;consent.disabled=!online();consent.dataset.coach='resident.analytics';consent.onchange=async()=>{const desired=consent.checked;consent.disabled=true;const r=await ctx.net.quest3.resident(progress.state,desired,owner);if(r?.ok){analyticsConsent=r.data.analyticsConsent;ctx.ui.toast(desired?tr('Đã bật số liệu bước học.','Lesson analytics enabled.'):tr('Đã tắt và xoá số liệu bước học.','Lesson analytics disabled and deleted.'));}else ctx.ui.toast(tr('Chưa lưu được lựa chọn số liệu. Thử lại nhé.','Could not save your choice. Try again.'));guide(host);};consentLabel.append(consent,document.createTextNode(tr(' Đồng ý số liệu bước học (tắt mặc định; không ghi đường đi/chat/mic; tắt sẽ xoá)',' Allow lesson analytics (off by default; no routes/chat/voice; disabling deletes records)')));host.append(consentLabel);
    button(host,progress.state.paused?tr('Tiếp tục nhập môn','Resume'):tr('Làm sau','Later'),()=>action({type:'pause',value:!progress.state.paused}),'resident.resume');
    for(let chapter=0;chapter<CHAPTERS.length;chapter++){
      const list=(storyMode?storyLessons:STEPS).filter(s=>s.chapter===chapter);if(!list.length)continue;
      const details=document.createElement('details'),summary=document.createElement('summary');const count=list.filter(s=>progress.state.done[s.id]).length;summary.textContent=`${chapters()[chapter]} · ${count}/${list.length}`;details.append(summary);host.append(details);
      button(details,tr('Bỏ qua chương','Skip chapter'),()=>action({type:'skipChapter',chapter}));
      for(const s of list){
        const status=progress.state.done[s.id];
        const [glyph,label]=status==='practiced'?['friends',tr('Đã tập với NPC','Practised with NPC')]:status==='done'||status==='migrated'?['check',tr('Đã học','Learned')]:status==='skipped'?['arrow-right',tr('Đã bỏ qua','Skipped')]:s.online&&!online()?['cloud',tr('Mở khi trực tuyến','Online later')]:!s.connected?['hourglass',tr('Chờ nối tính năng','Awaiting integration')]:['play',tr('Chưa học','To learn')];
        const b=button(details,text(s),()=>{if(!usable(s))return;replay=s.id;progress.act({type:'pause',value:false});render();},'resident.step.'+s.id);
        b.className='resident-step';b.disabled=!usable(s);b.prepend(icon(glyph,{size:18}));const state=document.createElement('small');state.textContent=label;b.append(state);
        if(s.online&&!online()&&!status)button(details,tr('Mở khi chơi trực tuyến','Open when online'),()=>action({type:'onlineLater',id:s.id}));
      }
    }
  }
  function render(){
    if(!started)return;
    active=current();card.replaceChildren();card.hidden=progress.state.paused||!active||!remoteLoaded;
    if(card.hidden){coach.clear();if(guideHost?.isConnected)guide(guideHost);return;}
    const inStory=storyMode&&!replay;
    const title=document.createElement('strong');title.textContent='Linh · '+(inStory?tr('Làm quen','Getting started'):chapters()[active.chapter]);card.append(title);
    const bar=document.createElement('progress');bar.max=inStory?storyLessons.length:STEPS.length;bar.value=inStory?storyLessons.filter(s=>progress.state.done[s.id]).length:Object.keys(progress.state.done).length;bar.setAttribute('aria-label',inStory?tr('Làm quen trong chương một','Chapter one basics'):tr('Tiến độ Cư dân mới','New resident progress'));card.append(bar);
    const p=document.createElement('p');p.textContent=text(active);card.append(p);
    button(card,tr('Bỏ qua bước','Skip step'),()=>{if(replay){replay=null;render();}else action({type:'skip',id:active.id});},'resident.skip');
    button(card,tr('Làm sau','Later'),()=>action({type:'pause',value:true}),'resident.later');
    button(card,tr('Cẩm nang','Guide'),()=>import('../phone/registry.js').then(m=>m.openPhone('resident-guide')),'resident.guide');
    move=run=ride=stopDwell=0;yaw=ctx.cam.yaw;idle=0;reminded=false;
    if(active.id==='reroute'&&!getMapInfo().destination)setDestination({...NPC_DATA.find(n=>n.id==='guide'),label:'Linh · Nhà hát'});
    coach.point(target(active),{text:text(active),key:active.key,pulse:true,world:active.world});
    if(guideHost?.isConnected)guide(guideHost);
  }
  function signal(event,{npc=false}={}){emit('resident:signal',event);if(!started||progress.state.paused||!remoteLoaded||event!==active?.event)return;
    const id=active.id;if(replay){replay=null;if(progress.state.done[id]==='practiced'&&!npc)action({type:'event',id,event});else render();return;}action({type:'event',id,event,npc});
    if(!storyMode&&active?.chapter>0&&active.chapter!==BY_ID.get(id).chapter)notify({app:'resident-guide',title:tr('Linh nhắn','Message from Linh'),body:text(active)});
  }
  // UI signals describe observations only. They never grant wallet/items.
  off.push(onPhone('open',e=>{if(!e.id)signal('phone:home');}),onPhone('app',e=>signal('app:'+e.id)));
  off.push(on('questTalk',npc=>signal('talk:'+(storyMode&&npc.id==='linh_sang'?'guide':npc.id))),on('questBoard',()=>signal('landmark:read')));
  off.push(on('demo:job',e=>signal(e.action==='accept'?'job:accept':'job:paid')));
  const event=e=>signal(e.detail?.event);document.addEventListener('hp:coach-event',event);off.push(()=>document.removeEventListener('hp:coach-event',event));
  async function sync(){
    if(syncing||!online()||!ctx.net?.quest3?.resident)return;
    syncing=true;
    const requestOwner=owner;
    try {
      if(!remoteLoaded){const r=await ctx.net.quest3.resident(undefined,undefined,owner);if(owner!==requestOwner)return;if(r?.ok){progress.merge(r.data.progress);analyticsConsent=r.data.analyticsConsent===true;remoteLoaded=true;render();}return;}
      if(dirty){dirty=false;const r=await ctx.net.quest3.resident(progress.state,undefined,owner);if(owner!==requestOwner)return;if(r?.ok)progress.merge(r.data.progress);else dirty=true;}
    }catch{dirty=true;}finally{syncing=false;}
  }
  off.push(on('frame',dt=>{
    if(!started)return;
    if(storyMode&&!replay&&active!==current())render();
    const identity=online()?ctx.net?.hudIdentity?.().playerId:'solo';
    if(identity&&identity!==owner){owner=identity;progress=createProgress({key:SAVE_KEY+'.'+owner,returning:owner==='solo'&&ctx.returning});remoteLoaded=owner==='solo';dirty=false;nextSync=0;replay=null;render();}
    elapsed+=dt;const pos=ctx.pState.pos,d=Math.hypot(pos.x-previous.x,pos.z-previous.z);previous={...pos};
    if(!online()&&!remoteLoaded){remoteLoaded=true;render();}
    if(elapsed>=nextSync){nextSync=elapsed+10;sync();}
    if(card.hidden||!active)return;
    if(d>.01){idle=0;reminded=false;}else idle+=dt;
    if(idle>=120&&!reminded){reminded=true;ctx.ui.toast(tr('Cần xem lại đường đi? Mở Cẩm nang nhé.','Need a hand finding your way? Open the guide.'));}
    if(!ctx.pState.mounted&&d<3){move+=d;if(ctx.input.run&&d>.01)run+=dt;}
    if(move>=8)signal('move:8');if(run>=2)signal('run:2');
    const delta=Math.atan2(Math.sin(ctx.cam.yaw-yaw),Math.cos(ctx.cam.yaw-yaw));if(Math.abs(delta)>=Math.PI/4)signal('camera:45');
    const v=ctx.pState.mounted;if(v&&d<5){ride+=d;if(ride>=20)signal('ride:'+(v.type==='bike'?'bicycle':v.type));}
    if(active?.id==='red-light'){stopDwell=dt>0&&dt<.5&&legalStop(stopTarget,{pos,yaw:ctx.pState.yaw,speed:d/dt,mounted:!!v},trafficNow())?stopDwell+dt:0;if(stopDwell>=2)signal('traffic:legal-stop');}
    const savedEvent=savedLessonEvent(active,quests);if(savedEvent)signal(savedEvent);
    if(storyMode&&active?.id==='cafe-seat'&&ctx.pState.sit)signal('life:cafe-seated');
  }));
  ctx.mountResidentGuide=(host,params={})=>{if(params.step)practice(params.step);guide(host);};
  ctx.unmountResidentGuide=()=>{guideHost=null;};
  off.push(()=>{delete ctx.mountResidentGuide;delete ctx.unmountResidentGuide;});
  const unregister=registerPhoneApp({id:'resident-guide',title:{vi:'Cẩm nang · Cư dân mới',en:'New resident guide'},icon:'assets/uikit/icons/quest.svg',order:9,solo:true,mount(host,_ctx,params){if(params?.step)practice(params.step);guide(host);},onParams(params){if(params?.step)practice(params.step);},unmount(){guideHost=null;}});off.push(unregister);
  off.push(registerPhoneApp({id:'resident-social',title:{vi:'Bạn đồng khoá',en:'Newcomer buddies'},icon:'assets/uikit/icons/chat.svg',order:11,solo:false,mount(host){
    const p=document.createElement('p');p.textContent=tr('Chỉ gợi ý người cùng giai đoạn đã chủ động tìm bạn. Không tự kết bạn hay vào nhóm. Gợi ý hết hạn sau hai phút.','Only opted-in newcomers at the same stage are suggested. Friends and groups require your choice. Suggestions expire in two minutes.');host.append(p);
    const status=document.createElement('p');status.setAttribute('role','status');host.append(status);let busy=false;
    button(host,tr('Tìm bạn đồng khoá','Find newcomer buddies'),async()=>{
      if(busy)return;busy=true;const requestOwner=owner;
      try{const r=await ctx.net.quest3.residentCohort(owner);if(!host.isConnected||owner!==requestOwner)return;
        if(!r?.ok){status.textContent=tr('Chưa tìm được bạn. Thử lại nhé.','Could not search. Try again.');return;}
        host.querySelector('[data-cohort-results]')?.remove();const list=document.createElement('section');list.dataset.cohortResults='';host.append(list);
        if(r.data.npc){status.textContent=tr('Linh · NPC: chưa có bạn phù hợp. Tập ở đây rồi thử lại với bạn thật nhé.','Linh · NPC: no suitable buddy yet. Practise here and try with a real friend later.');
          for(const [id,event,vi,en] of [['friend','social:friend','Tập gửi lời kết bạn tới Linh · NPC','Practise a friend invitation to Linh · NPC'],['group','social:group','Tập mời Linh vào nhóm · NPC','Practise a group invitation · NPC'],['chat','social:chat','Chào Linh · NPC: Xin chào!','Greet Linh · NPC: Hello!']])button(list,tr(vi,en),()=>{signal(event,{npc:true});status.textContent=tr('Đã tập với NPC. Khi gặp bạn thật, mở Cẩm nang để tập lại nhé.','Practised with an NPC. Replay from the guide when a real friend is available.');},'social.npc.'+id);
        }else{status.textContent=tr('Trao mã kết bạn qua mục Bạn bè; mỗi lời mời cần người nhận đồng ý.','Exchange friend codes in Friends; each invitation needs the recipient’s consent.');for(const member of r.data.members){const row=document.createElement('p');row.textContent=member.displayName+' · '+member.id;list.append(row);}}
        signal('social:cohort');
      }finally{busy=false;}
    },'social.cohort');
  }}));
  let destroyed=false;onLangChange(()=>{if(!destroyed)render();});off.push(()=>{destroyed=true;});
  ctx.coach=coach;ctx.resident={signal,get progress(){return progress;},get taskText(){return active?text(active):tr('Xong việc rồi. Đi dạo phố Cảng nhé.','All done. Enjoy a walk around Port City.');},guide,coach,practice};
  return {start(){started=true;progress.save();render();const lesson=new URLSearchParams(location.search).get('lesson');if(lesson)practice(lesson);sync();},destroy(){for(const fn of off)fn();coach.destroy();world.destroy();card.remove();style.remove();delete ctx.resident;delete ctx.coach;}};
}
