import {mountI1Phone,phoneRequest} from './phone/lifecycle.js';
import {freezeData} from '../shared/v2/econ.js';
import {WEEKLY_CUPS, BOARDS} from '../shared/v2/rep.js';
import {vnWeekday} from '../shared/v2/clock.js';

const KINDS = freezeData({job:{vi:'Thi nghề',en:'Job contest'},fishing:{vi:'Câu cá',en:'Fishing'},chess:{vi:'Cờ tướng',en:'Xiangqi'},delivery_relay:{vi:'Tiếp sức giao hàng',en:'Delivery relay'}});
const JOBS = freezeData({banh_da_cua:{vi:'Bánh đa cua',en:'Crab noodle soup'},giao_hang:{vi:'Giao hàng',en:'Delivery'},chup_anh:{vi:'Chụp ảnh',en:'Photography'},lai_cau:{vi:'Lái cẩu',en:'Crane operation'}});
const SHORT = freezeData({job:{vi:'Nghề',en:'Job'},banh_da_cua:{vi:'Nấu',en:'Cook'},giao_hang:{vi:'Giao',en:'Run'},chup_anh:{vi:'Ảnh',en:'Photo'},lai_cau:{vi:'Cẩu',en:'Crane'},fishing:{vi:'Cá',en:'Fish'},chess:{vi:'Cờ',en:'Chess'},delivery_relay:{vi:'Giao',en:'Relay'}});
const TEXT = freezeData({
  weekly:{vi:'Giải tuần',en:'Weekly cups'},today:{vi:'Hôm nay',en:'Today'},
  unavailable:{vi:'Giải này chưa khả dụng trong phiên này.',en:'This cup is unavailable in this session.'},load:{vi:'Đang tải giải tuần…',en:'Loading weekly cups…'},
  failed:{vi:'Chưa tải được. Bạn thử lại nhé.',en:'Could not load. Please retry.'},retry:{vi:'Thử lại',en:'Retry'},
  rewards:{vi:'Phần thưởng',en:'Rewards'},decoration:{vi:'Trang trí',en:'Decoration'},title:{vi:'Danh hiệu',en:'Title'},club_points:{vi:'Điểm Hội',en:'Club points'},
  noReward:{vi:'Giải tuần không thưởng tiền.',en:'Weekly cups award no money.'},
  accountLink:{vi:'Thi xếp hạng cần liên kết Google.',en:'Ranked cups require a Google link.'},link:{vi:'Liên kết',en:'Link account'},
  enter:{vi:'Vào thi',en:'Enter cup'},closed:{vi:'Đã đóng đăng ký',en:'Registration closed'},
  tournaments:{vi:'Xem Giải đấu',en:'View tournaments'},best:{vi:'Kết quả của bạn',en:'Your best'},
  clubRequired:{vi:'Tham gia Hội để vào giải tuần.',en:'Join a club to enter weekly cups.'},
  lastWeek:{vi:'Tuần trước',en:'Last week'},
  separate:{vi:'Đua xe khép kín của Hội giữ như cũ, không thuộc giải tuần.',en:'The existing closed-circuit club race stays separate from weekly cups.'},
  onlineTitle:{vi:'Chơi cùng bạn bè ở bản online',en:'Play with friends online'},
  onlineBody:{vi:'Bảng này chỉ có khi chơi trực tuyến. Tiến độ của bạn ở bản này vẫn được giữ trên máy.',en:'This board is online only. Your progress in this version stays on this device.'},
  strongest:{vi:'Hội mạnh nhất',en:'Strongest clubs'},neverReset:{vi:'Không bao giờ xoá điểm',en:'Points never reset'},
  create:{vi:'Lập đội',en:'Create team'},start:{vi:'Bắt đầu tiếp sức',en:'Start relay'},
  noTeams:{vi:'Chưa có đội đang mở trong Hội.',en:'There are no open teams in your club.'},namesPending:{vi:'Chưa tải được tên người chơi.',en:'Player names are not available yet.'},
  team:{vi:'Đội tiếp sức',en:'Relay team'},started:{vi:'Đã bắt đầu',en:'Started'},waiting:{vi:'Chờ bắt đầu',en:'Waiting to start'},
});
const text = (key,lang)=>TEXT[key]?.[lang] ?? key;
const label = (kind,lang)=>KINDS[kind]?.[lang] ?? '';
const numeric = n=>typeof n === 'number' && Number.isFinite(n) ? n : null;
const format = (value,lang,digits=2)=>numeric(value) === null ? '—' : new Intl.NumberFormat(lang==='en'?'en-GB':'vi-VN',{maximumFractionDigits:digits}).format(value);
const scoreLabel = (kind,value,lang)=>numeric(value) === null ? '—' : kind==='fishing' ? `${format(value/1000,lang,2)} kg` : format(value,lang);
const cleanLang = lang=>lang==='en'?'en':'vi';

/** Presentation math only: the API's score/division/places remain authoritative. */
export const cupsViewModel = Object.freeze((api = {},{lang='vi',nowMs}={})=>{
  lang=cleanLang(lang);const at=numeric(nowMs) ?? numeric(api.serverAt) ?? 0,kind=api.current?.kind,current=api.current ?? {},me=api.me ?? {};
  const own=me.entries?.find(e=>e.kind===kind),band=own?.division ?? (kind==='chess' ? me.chessDivision : me.team?.division),division=WEEKLY_CUPS.divisions.find(d=>d.id===band);
  const periods={job:{vi:'Thứ Hai–Ba',en:'Mon–Tue'},fishing:{vi:'Thứ Tư–Năm',en:'Wed–Thu'},chess:{vi:'Thứ Sáu–Bảy',en:'Fri–Sat'},delivery_relay:{vi:'Chủ nhật',en:'Sunday'}};
  const fishCount=WEEKLY_CUPS.rows.find(r=>r.kind==='fishing').fishCount,legs=WEEKLY_CUPS.rows.find(r=>r.kind==='delivery_relay').legs;
  const rules={job:{vi:'Điểm chất lượng tốt nhất trong ca thi',en:'Best quality in a contest shift'},fishing:{vi:`Tổng cân nặng ${fishCount} con nặng nhất`,en:`Total mass of the ${fishCount} heaviest fish`},chess:{vi:'Đấu loại theo bảng',en:'Knockout by division'},delivery_relay:{vi:`Tổng thời gian + chất lượng ${legs} chặng`,en:`Total time + quality over ${legs} legs`}};
  const end=numeric(current.windowEndMs),hours=end===null?0:Math.max(0,Math.ceil((end-at)/3600000)),days=Math.floor(hours/24),remainder=hours%24;
  const remaining=end===null?'':hours===0?text('closed',lang):lang==='en'?`${days} days ${remainder} real hours left`:`Còn ${days} ngày ${remainder} giờ thật`;
  const pos=api.clubPos?.[kind],chess=api.chess?.find(c=>c.division===me.chessDivision),chessEnd=numeric(api.windows?.chess?.startMs);
  const daysModel=(api.days ?? []).map(d=>({day:d.vnWeekday,kind:d.kind,label:lang==='en'?['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.vnWeekday]:d.vnWeekday===0?'CN':`T${d.vnWeekday+1}`,today:d.vnWeekday===vnWeekday(at),short:(SHORT[d.jobId] ?? SHORT[d.kind])?.[lang] ?? '',title:d.kind==='job'?`${label(d.kind,lang)}: ${JOBS[d.jobId]?.[lang] ?? ''}`:label(d.kind,lang)}));
  const team=me.team ? {id:me.team.id,creatorId:me.team.creatorId,creatorName:me.team.creatorName || me.team.members?.find(m=>m.accountId===me.team.creatorId)?.name || '',isCreator:me.team.isCreator===true,division:me.team.division,started:!!me.team.startedAt,members:(me.team.members ?? []).map(m=>({accountId:m.accountId,ord:m.ord,name:m.name ?? ''})),score:scoreLabel('delivery_relay',numeric(me.team.score),lang)} : null;
  const openTeams=(api.openTeams ?? []).filter(t=>me.club && t.clubId===me.club.id && !t.startedAt && t.members?.length<4).map(t=>({id:t.id,creatorName:t.creatorName ?? '',members:t.members.map(m=>({name:m.name ?? ''}))}));
  return freezeData({weekKey:api.weekKey ?? '',days:daysModel,current:{kind:KINDS[kind]?kind:null,jobId:current.jobId ?? null,
    eyebrow:`${text('weekly',lang)} · ${periods[kind]?.[lang] ?? ''}`,title:kind==='job'?`${label(kind,lang)}: ${JOBS[current.jobId]?.[lang] ?? ''}`:label(kind,lang),rule:rules[kind]?.[lang] ?? '',
    division:division ? `${lang==='en'?'Division':'Bảng'} ${division.title[lang]}` : '',divisionRow:division??null,divisionId:typeof band==='string'?band:null,remaining,best:scoreLabel(kind,numeric(own?.score),lang),
    position:pos?.rank ? lang==='en'?`Your club is ${pos.rank} / ${pos.count}`:`Hội bạn đang thứ ${pos.rank} / ${pos.count}` : '',available:current.available!==false,
    registered:!!own,closed:end!==null&&at>=end},accountLinked:me.googleLinked===true,hasClub:!!me.club,team,openTeams,
    chess:chess?{tournamentId:chess.tournamentId,state:chess.state,registered:!!me.entries?.some(e=>e.kind==='chess'),registrationOpen:chess.state==='registration'&&chessEnd!==null&&at<chessEnd}:null,
    chessDivisionRow:WEEKLY_CUPS.divisions.find(d=>d.id===me.chessDivision)??null,chessDivisionId:typeof me.chessDivision==='string'?me.chessDivision:null,
    rewards:(api.rewards?.kinds ?? ['decoration','title','club_points']).filter(k=>['decoration','title','club_points'].includes(k)).map(k=>text(k,lang)),
    lastWeek:(api.lastWeek ?? []).map(r=>`${label(r.kind,lang)} · ${lang==='en'?'Club':'Hội'} ${r.club?.name ?? ''} ${lang==='en'?'place':'hạng'} ${r.rank ?? 1} · ${scoreLabel(r.kind,numeric(r.value),lang)}`),
    online:{title:text('onlineTitle',lang),body:text('onlineBody',lang)}});
});

export const strongestViewModel = Object.freeze((api = {},{lang='vi'}={})=>{
  lang=cleanLang(lang);const row=r=>({rank:r.rank,name:r.name ?? '',value:format(numeric(r.value),lang,0)}),weeks=BOARDS.find(b=>b.id==='strongest_club').formWeeks;
  return freezeData({title:text('strongest',lang),note:text('neverReset',lang),formTitle:lang==='en'?`${weeks}-week form`:`Phong độ ${weeks} tuần`,
    allTime:(api.strongest?.allTime ?? []).map(row),form:(api.strongest?.form ?? []).map(row),mine:api.strongest?.mine ? {allTime:api.strongest.mine.allTime ? row(api.strongest.mine.allTime) : null,form:api.strongest.mine.form ? row(api.strongest.mine.form) : null} : null});
});

// The same injected authenticated-session contract as G2's createHttpTransport.
// I1 provides net.cups or these dependencies; this module never reads token storage.
export function cupsFetcher(ctx) {
  if (typeof ctx.net?.cups === 'function') return (path='',body)=>ctx.net.cups(path,body);
  const deps=ctx.cups ?? ctx.game?.cups ?? {},{baseUrl,authHeaders,fetch:request=globalThis.fetch,current=()=>true}=deps;
  return async(path='',body)=>{
    if(typeof baseUrl!=='string'||typeof authHeaders!=='function'||typeof request!=='function')throw Error('cup_unavailable');
    if(!current())throw Error('account_changed');const headers=await authHeaders();
    if(!current())throw Error('account_changed');if(!(headers?.authorization ?? headers?.Authorization))throw Error('unauthorized');
    const response=await request(baseUrl.replace(/\/$/,'')+'/v1/cups'+path,{method:body===undefined?'GET':'POST',headers:{...headers,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const data=await response.json();if(!current())throw Error('account_changed');if(!response.ok)throw Object.assign(Error(data?.error ?? 'cup_unavailable'),{status:response.status});return data;
  };
}

/** One controller per mounted club app; it owns no timer. The legacy 15-s poll drives refresh. */
export function createCupsTab(ctx = {},{showTournaments=()=>ctx.openApp?.('club',{tab:'tournaments'})}={}) {
  const lang=cleanLang(ctx.lang);let call=cupsFetcher(ctx),api,loading,currentHost=null,mode,alive=true,pending=null,offset=0,view=null,stop=null,epoch=0,owner;
  const soloMode=()=>ctx.solo===true||(ctx.game??ctx).net?.online===false;
  const ownerKey=()=>`${soloMode()?'solo':'online'}:${(ctx.game??ctx).net?.economyAccountId?.()??ctx.net?.economyAccountId?.()??''}`;
  const node=(parent,tag,value)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;parent.append(e);return e;};
  const button=(parent,key,action,disabled=false)=>{const b=view.button(parent,text(key,lang),action,{disabled});if(['enter','start'].includes(key))b.classList.add('primary');return b;};
  function onlineOnly(host){view.card('SoloOnlyCard',{},host);}
  function error(message) {if(!view?.current())return;view.error(Error(message),refresh);}
  async function refresh() {
    if(!alive||!view?.current()||!currentHost||mode==='offline'||soloMode())return;
    if(loading)return loading;
    const token=epoch,mounted=view;loading=(async()=>{try{const data=await call();if(data?.ok===false)throw Error(data.error ?? data.code);if(!alive||token!==epoch||view!==mounted||!mounted.current())return;api=data;offset=(numeric(api.serverAt) ?? Date.now())-Date.now();render();}
      catch{if(token===epoch&&mounted.current())error(text('failed',lang));}finally{if(token===epoch)loading=null;}})();return loading;
  }
  async function act(path,body,after) {
    if(!view?.current())return;if(pending){error(text('retry',lang));return;}
    pending={path,body:{...body,reqId:crypto.randomUUID()},after};await transmit();
  }
  async function transmit() {
    const intent=pending,token=epoch,mounted=view;if(!intent||!mounted?.current())return;
    try {const data=intent.path==='chess'?await ctx.net.club({kind:'tournament_register',...intent.body}):await call(intent.path,intent.body);
      if(token!==epoch||view!==mounted||!mounted.current())return;
      if(data?.ok===false) {pending=null;throw Error(data.error ?? data.code);}
      pending=null;if(loading)await loading;await refresh();if(alive&&token===epoch&&mounted.current())intent.after?.();
    } catch(e) {if(token!==epoch||!mounted.current())return;if(e.status>=400&&e.status<500)pending=null;error(e.message==='link_required'?text('accountLink',lang):text('failed',lang));if(pending&&currentHost)button(currentHost,'retry',transmit);}
  }
  function render() {
    const host=currentHost;if(!host?.isConnected||!alive||!view?.current())return;view.paint(host,()=>{host.className='v2-cups i1-phone-stack';
    if(soloMode()||mode==='offline'){onlineOnly(host);return;}
    if(!api){view.card('SkeletonRows',{elapsedMs:3000},host);return;}
    if(pending){node(host,'p',text('retry',lang));button(host,'retry',transmit);}
    if(mode==='ranking'){
      const vm=strongestViewModel(api,{lang}),card=node(host,'article');node(card,'h3',vm.title);node(card,'p',vm.note);
      const list=(parent,rows)=>{const ol=node(parent,'ol');ol.className='v2-cups-ranking';for(const r of rows){const row=node(ol,'li'),rank=node(row,'span');rank.className='v2-cups-rank';view.card('OrdinalRankBadge',{position:r.rank},rank);node(row,'span',r.name).className='v2-cups-name';node(row,'strong',r.value).className='v2-cups-value';}};
      if(vm.allTime.length)list(card,vm.allTime);else view.card('EmptyState',{title:lang==='en'?'No ranked clubs yet':'Chưa có Hội vào bảng',body:vm.note,action:false},card);const form=node(host,'article');node(form,'h3',vm.formTitle);list(form,vm.form);return;
    }
    const vm=cupsViewModel(api,{lang,nowMs:Date.now()+offset});
    const today=vm.days.findIndex(d=>d.today),strip=view.card('WeekStrip',{today:today<0?undefined:today},host);strip.classList.add('v2-cups-week');strip.setAttribute('aria-label',text('weekly',lang));
    for(const [i,cell]of [...strip.querySelectorAll('.v2k-week-cell')].entries()){const d=vm.days[i];if(!d)continue;cell.setAttribute('aria-label',`${d.label} · ${d.title}${d.today?' · '+text('today',lang):''}`);node(cell,'span',d.short);}
    if(!vm.accountLinked){const gate=view.card('LockedNote',{reason:text('accountLink',lang)},host);gate.classList.add('v2-cups-gate');button(gate,'link',()=>{const account=document.getElementById('accountBtn');if(account)account.click();else ctx.openApp?.('settings');});}
    if(!vm.hasClub)view.card('LockedNote',{reason:text('clubRequired',lang)},host);
    const card=node(host,'article');card.className='v2-cups-current';node(card,'p',vm.current.eyebrow);node(card,'h3',vm.current.title);node(card,'p',vm.current.rule);
    if(vm.current.divisionId!==null)view.card('CupDivisionBadge',{division:vm.current.divisionRow},card);node(card,'p',vm.current.remaining).className='v2-cups-countdown';
    const best=node(card,'p',text('best',lang));node(best,'strong',vm.current.best).className='v2-cups-best';if(vm.current.position)node(card,'p',vm.current.position).className='v2-cups-position';
    if(!vm.current.available)view.card('LockedNote',{reason:text('unavailable',lang)},card);
    else if(vm.current.kind==='job'||vm.current.kind==='fishing')button(card,'enter',async()=>{const open=()=>ctx.openApp?.('jobs4');if(vm.current.registered)open();else await act('/register',{kind:vm.current.kind},open);},!vm.accountLinked||!vm.hasClub||vm.current.closed);
    const rewards=node(host,'article');rewards.className='v2-cups-rewards';node(rewards,'h3',text('rewards',lang));for(const chip of vm.rewards)node(rewards,'span',chip).className='v2-cups-chip';node(rewards,'p',text('noReward',lang));
    if(vm.chess){const chess=node(host,'article');node(chess,'h3',label('chess',lang));if(vm.chessDivisionId!==null)view.card('CupDivisionBadge',{division:vm.chessDivisionRow},chess);
      if(vm.chess.registrationOpen&&!vm.chess.registered)button(chess,'enter',()=>act('chess',{tournamentId:vm.chess.tournamentId},showTournaments),!vm.accountLinked||!vm.hasClub);
      else button(chess,'tournaments',showTournaments);
    }
    const relay=node(host,'article');relay.className='v2-cups-relay';node(relay,'h3',vm.team?.creatorName?(lang==='en'?`Team led by ${vm.team.creatorName}`:`Đội của ${vm.team.creatorName}`):text('team',lang));
    const roster=(parent,members)=>{const list=node(parent,'ul');list.className='v2-cups-roster';for(const m of members)if(m.name)node(list,'li',m.name);if(members.some(m=>!m.name))node(parent,'p',text('namesPending',lang));};
    if(vm.team){node(relay,'p',`${vm.team.members.length} · ${text(vm.team.started?'started':'waiting',lang)}`);roster(relay,vm.team.members);
      if(!vm.team.started&&vm.team.isCreator)button(relay,'start',()=>act('/relay/start',{teamId:vm.team.id},()=>ctx.openApp?.('jobs4')),!vm.accountLinked||!vm.hasClub||vm.team.members.length<2||vm.current.kind!=='delivery_relay'||vm.current.closed);
      if(vm.team.started)button(relay,'enter',()=>ctx.openApp?.('jobs4'),!vm.accountLinked||!vm.hasClub||vm.current.kind!=='delivery_relay'||vm.current.closed);
    }else{button(relay,'create',()=>act('/relay/create',{}),!vm.accountLinked||!vm.hasClub);const teams=node(relay,'ul');teams.className='v2-cups-teams';
      for(const team of vm.openTeams){const row=node(teams,'li'),join=button(row,team.creatorName?(lang==='en'?`Join ${team.creatorName}’s team`:`Vào đội của ${team.creatorName}`):'namesPending',()=>act('/relay/join',{teamId:team.id}),!vm.accountLinked||!vm.hasClub||!team.creatorName);join.dataset.teamId=team.id;roster(row,team.members);}
      if(!vm.openTeams.length)view.card('EmptyState',{title:text('noTeams',lang),body:text('clubRequired',lang),action:false},relay);}
    if(vm.lastWeek.length){const previous=node(host,'article');node(previous,'h3',text('lastWeek',lang));for(const row of vm.lastWeek)node(previous,'p',row);}
    node(host,'footer',text('separate',lang));
    });
  }
  return Object.freeze({async refresh(){await stop?.ready;return refresh();},
    show(host,tab,{fetch=true}={}){
      stop?.();const nextOwner=ownerKey();if(owner!==nextOwner){owner=nextOwner;api=null;pending=null;offset=0;call=cupsFetcher(ctx);}
      const token=++epoch;alive=true;mode=tab;loading=null;
      stop=mountI1Phone(host,ctx,{}, {app:'cups',title:text('weekly',lang),async initialize(mounted){
        if(token!==epoch||!mounted.current())return;view=mounted;currentHost=mounted.content;
        if(mounted.readyClient?.ports?.request&&!ctx.net?.cups&&!ctx.cups&&!ctx.game?.cups)call=async(path='',body)=>phoneRequest(mounted,'/v1/cups'+path,body);
        mounted.own(()=>{if(view===mounted){currentHost=null;view=null;}epoch++;loading=null;});
        render();if(fetch||!api)await refresh();
      }});
      const ownStop=stop;return ()=>{if(stop===ownStop){ownStop();stop=null;}};
    },
    dispose(){alive=false;epoch++;stop?.();stop=null;currentHost=null;view=null;pending=null;loading=null;},
  });
}
