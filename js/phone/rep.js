import {mountI1Phone,phoneRequest} from '../v2/phone/lifecycle.js';
import {BOARDS} from '../shared/v2/rep.js';
import {freezeData} from '../shared/v2/econ.js';
import {REP_PROPOSALS} from '../shared/v2/rep/boards.js';
import {vnWeekday} from '../shared/v2/clock.js';
import {GOALS_VERSION,GOAL_NGUOI_HAI_PHONG,evaluateNguoiHaiPhong,GOAL_GOC_PHO} from '../shared/v2/goals.js';
import {registerPhoneApp,visiblePhoneApps} from './registry.js';
import {icon} from '../ui3/icon.js';
import {PLAYER_REP_VERSION} from '../shared/v2/rep/player_rep.js';
import {createSoloPlayerRep} from '../v2/solo/player_rep.js';
import PLACES from '../../content/v2/places.json' with {type:'json'};
import {contentTable,contentText,setUiText} from '../shared/ui_text.js';

const defaultPlaces=contentTable(PLACES,'content/v2/places.json');
const homeRule=BOARDS.find(row=>row.id==='nice_home');
export const TEXT=freezeData({
 title:{vi:'Danh tiếng',en:'Reputation'},
 player:{vi:'Danh tiếng của bạn',en:'Your reputation'},
 total:{vi:'Tổng',en:'Total'},
 roadmap:{vi:'Lộ trình',en:'Roadmap'},goal:{vi:'Người Hải Phòng',en:'Hai Phong local'},
 cornerGoal:{vi:'Chủ một góc phố',en:'Owner of a street corner'},
 homeZoneUndefined:{vi:'Chưa xác định khu của nhà phố',en:'The townhouse zone is not defined yet'},
 homeZoneHint:{vi:'Chọn khu khi mua nhà phố.',en:'Pick the zone when buying a townhouse.'},
 criteriaMet:{vi:'Đạt {have}/{need} điều kiện',en:'{have}/{need} criteria met'},
 titleNames:{title_nguoi_hai_phong:{vi:'Người Hải Phòng',en:'Hai Phong local'},title_goc_pho:{vi:'Chủ một góc phố',en:'Owner of a street corner'}},
 heldTitles:{vi:'Danh hiệu đang có',en:'Held titles'},noTitles:{vi:'Chưa có danh hiệu',en:'No titles yet'},
 criteria:{chapters:{vi:'Chương hoàn thành',en:'Chapters completed'},soPct:{vi:'Sổ Hải Phòng (%)',en:'Hai Phong journal (%)'},
 jobGroups:{vi:'Nhóm nghề từ bậc Thợ',en:'Job groups at Artisan or above'},npcs:{vi:'NPC từ mức Thân',en:'NPCs at Close or above'},
 townhouse:{vi:'Nhà phố sở hữu',en:'Owned townhouse'},boughtFront:{vi:'Mặt bằng đã mua',en:'Bought shop front'},
 shopLevel:{vi:'Cấp cửa hàng',en:'Shop level'},zoneRep:{vi:'Danh tiếng trong khu',en:'Zone reputation'},
 homeZone:{vi:'Nhà phố cùng khu với mặt bằng',en:'Townhouse in the shop front zone'}},
 tabs:{job_skill:{vi:'Giỏi nghề',en:'Job skill'},busy_shop:{vi:'Quán đông',en:'Busy shops'},nice_home:{vi:'Nhà đẹp',en:'Nice homes'},collector:{vi:'Sưu tầm',en:'Collection'}},
 scopes:{current:{vi:'Tuần này',en:'This week'},previous:{vi:'Tuần trước',en:'Last week'},all:{vi:'Mọi lúc',en:'All time'}},
 open:{vi:'Sắp mở',en:'Coming soon'},
 offline:{vi:'Chơi cùng bạn bè ở bản online',en:'Play with friends in the online version'},
 online:{vi:'Bảng này chỉ có khi chơi trực tuyến. Tiến độ của bạn ở bản này vẫn được giữ trên máy.',en:'This board is online only. Your progress in this version stays on this device.'},
 vote:{vi:'Bầu',en:'Vote'},visited:{vi:'Nhà bạn đã ghé',en:'Homes you visited'},
 emptyVisited:{vi:'Ghé thăm nhà người khác để bầu',en:'Visit another home to vote'},
 empty:{vi:'Chưa có người vào bảng',en:'No ranked players yet'},
 loading:{vi:'Đang tải',en:'Loading'},retry:{vi:'Tải lại',en:'Retry'},
 failed:{vi:'Chưa tải được. Bạn thử lại nhé.',en:'Unable to load. Please retry.'},
 job:{vi:'Chọn nghề',en:'Choose a job'},podium:{vi:'Ba hạng đầu',en:'Top three'},
 club:{vi:'Bảng Hội mạnh nhất ở trong Hội',en:'Find the strongest club board in Clubs'},
 foot:{job_skill:{vi:'Chất lượng trung bình 20 ca gần nhất; ca bất thường bị loại.',en:'Average quality from the latest 20 shifts; abnormal shifts are excluded.'},
 busy_shop:{vi:'Mỗi khách người chơi tính tối đa 2 lần mỗi tuần.',en:'Each player customer counts at most twice per week.'},
 nice_home:{vi:`Mỗi người ${homeRule.voterLimit} phiếu mỗi tuần.`,en:`Each person has ${homeRule.voterLimit} votes per week.`},
 collector:{vi:'Chỉ tính mục máy chủ đã xác nhận.',en:'Only server-confirmed entries count.'}},
 reasons:{self_vote:{vi:'Không tự bầu nhà mình',en:'You cannot vote for your own home'},trust_required:{vi:'Cần mức tin cậy 1',en:'Trust level 1 is required'},
 already_voted:{vi:'Đã bầu nhà này tuần này',en:'You voted for this home this week'},not_visited:{vi:'Vào thăm nhà này để bầu',en:'Visit this home to vote'},
 limit_reached:{vi:`Đã đủ ${homeRule.voterLimit} phiếu tuần này`,en:`You have used all ${homeRule.voterLimit} votes this week`},
 same_device:{vi:'Tài khoản cùng thiết bị không được bầu',en:'Accounts on the same device cannot vote'},
 device_unknown:{vi:'Tài khoản cùng thiết bị không được bầu',en:'Accounts on the same device cannot vote'}},
});
const langOf=lang=>lang==='en'?'en':'vi';
const count=value=>Number.isSafeInteger(Number(value))&&Number(value)>=0?Number(value):0;
const finite=value=>Number.isFinite(Number(value))&&Number(value)>=0?Number(value):0;
const text=(value,fallback='')=>typeof value==='string'&&value.length?value:fallback;
const decimal=(value,lang,trim=false)=>{
 const formatted=finite(value).toFixed(2),result=trim?formatted.replace(/\.?0+$/,''):formatted;
 return lang==='vi'?result.replace('.',','):result;
};
const reasonText=(code,lang,limit=homeRule.voterLimit)=>code==='limit_reached'?
 (lang==='vi'?`Đã đủ ${limit} phiếu tuần này`:`You have used all ${limit} votes this week`):TEXT.reasons[code]?.[lang]??null;
function valueText(board,row,lang) {
 const detail=row.detail??{};
 if(board==='job_skill')return `${decimal(detail.meanQuality??row.value,lang)} · ${count(detail.shiftCount)} ${lang==='en'?'shifts':'ca'}`;
 if(board==='busy_shop')return `${count(detail.customers)} ${lang==='en'?'customers':'khách'}`;
 if(board==='nice_home')return `${count(detail.votes??row.value)} ${lang==='en'?'votes':'phiếu'}`;
 return `${decimal(detail.confirmedPct??row.value,lang,true)} %`;
}
function rowModel(row,tab,lang,scope) {
 return {rank:count(row.rank),subject:text(row.subject),name:text(row.name,'Người chơi'),club:text(row.club)||null,
 value:finite(row.value),valueText:valueText(tab,row,lang),canVote:tab==='nice_home'&&scope==='current'&&row.canVote===true,
 reason:text(row.reason)||null,reasonText:reasonText(row.reason,lang)};
}
export const repViewModel=Object.freeze((apiBoard,{lang='vi',tab='job_skill',scope='current',online=true}={})=>{
 const l=langOf(lang),board=apiBoard&&typeof apiBoard==='object'?apiBoard:{};
 if(!Object.hasOwn(TEXT.tabs,tab))tab='job_skill';
 if(!['busy_shop','nice_home'].includes(tab))scope='all';else if(scope!=='previous')scope='current';
 const common={tab,scope,title:TEXT.tabs[tab][l],footnote:TEXT.foot[tab][l],scopes:(scope==='all'?['all']:['current','previous']).map(id=>({id,label:TEXT.scopes[id][l],selected:id===scope}))};
 if(!online)return freezeData({...common,state:'offline',title:TEXT.offline[l],body:TEXT.online[l]});
 if(board.available===false)return freezeData({...common,state:'unavailable',title:TEXT.open[l]});
 const rows=(Array.isArray(board.rows)?board.rows:[]).filter(r=>r&&typeof r==='object').slice(0,REP_PROPOSALS.top).map(row=>rowModel(row,tab,l,scope));
 let pinned=null,pinnedRank=null;
 if(board.me?.unranked){const need=count(board.me.need)||REP_PROPOSALS.minShifts;pinned=l==='en'?`You are not ranked · need ${need} shifts in this job`:`Bạn chưa vào bảng · cần ${need} ca nghề này`;}
 else if(board.me){const me=rowModel(board.me,tab,l,scope);pinnedRank=me.rank||null;pinned=l==='en'?`You · rank ${me.rank} · ${me.valueText}`:`Bạn · hạng ${me.rank} · ${me.valueText}`;}
 return freezeData({...common,state:'ready',rows,podium:rows.slice(0,3),pinned,pinnedRank,computedAt:Number.isSafeInteger(board.computedAt)?board.computedAt:null});
});
export const voteCardModel=Object.freeze((votes,{lang='vi',scope='current'}={})=>{
 const l=langOf(lang),data=votes&&typeof votes==='object'?votes:{},limit=count(data.limit)||homeRule.voterLimit,remaining=Math.min(limit,count(data.remaining));
 return freezeData({remaining,limit,label:l==='en'?`Remaining ${remaining} / ${limit} votes this week`:`Còn ${remaining} / ${limit} phiếu tuần này`,
 title:TEXT.visited[l],empty:TEXT.emptyVisited[l],visited:(Array.isArray(data.visited)?data.visited:[]).filter(r=>r&&typeof r==='object').slice(0,20).map(row=>({
 target:text(row.target),name:text(row.name,'Người chơi'),canVote:scope==='current'&&row.canVote===true,reason:text(row.reason)||null,
 reasonText:reasonText(row.reason,l,limit),button:TEXT.vote[l]}))});
});

export const playerRepViewModel=Object.freeze((data,{lang='vi'}={})=>{
 const natural=value=>Number.isSafeInteger(value)&&value>=0;
 const valid=data?.schema===PLAYER_REP_VERSION&&natural(data.total)&&data.zones&&
  typeof data.zones==='object'&&!Array.isArray(data.zones)&&Object.values(data.zones).every(natural);
 return freezeData({title:TEXT.player[langOf(lang)],total:valid?data.total:null,
  zones:valid?Object.entries(data.zones).filter(([,value])=>value>0).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([id,value])=>({id,value})):[]});
});

export const roadmapViewModel=Object.freeze((data,{lang='vi'}={})=>{
 const l=langOf(lang),rows=Array.isArray(data?.goals)?data.goals:[],
  definitions=[{id:GOAL_NGUOI_HAI_PHONG.id,label:TEXT.goal[l],fallback:evaluateNguoiHaiPhong(null).criteria},
   ...(rows.some(row=>row?.id===GOAL_GOC_PHO.id)?[{id:GOAL_GOC_PHO.id,label:TEXT.cornerGoal[l]}]:[])],
  goals=definitions.map(definition=>{
   const goal=rows.find(row=>row?.id===definition.id),
    criteria=(Array.isArray(goal?.criteria)?goal.criteria:definition.fallback??[]).filter(row=>row&&Object.hasOwn(TEXT.criteria,row.id)).map(row=>({
     id:row.id,label:TEXT.criteria[row.id][l],have:finite(row.have),need:finite(row.need),met:row.met===true,
     progress:row.id==='homeZone'&&row.blocked==='home_zone_undefined'?TEXT.homeZoneUndefined[l]:`${finite(row.have)}/${finite(row.need)}`,
    })),met=criteria.filter(row=>row.met).length;
   return {id:definition.id,goal:definition.label,criteria,
    summary:TEXT.criteriaMet[l].replace('{have}',String(met)).replace('{need}',String(criteria.length))};
  });
 const titles=(Array.isArray(data?.titles)?data.titles:[]).filter(row=>typeof row?.item_id==='string'&&
  /^title_[a-z0-9_]+$/.test(row.item_id)&&count(row.quantity)>0).map(row=>({id:row.item_id,quantity:count(row.quantity),
  name:TEXT.titleNames[row.item_id]?.[l]??row.item_id.slice(6).replace(/_/g,' ')}));
 return freezeData({title:TEXT.roadmap[l],goal:goals[0].goal,summary:goals[0].summary,criteria:goals[0].criteria,
  goals,titles,titlesLabel:TEXT.heldTitles[l],empty:TEXT.noTitles[l]});
});

/** Same injected authHeaders/current/fetch contract as jobs4's createHttpTransport.
 * That helper hardcodes /v1/jobs4 and cannot route reputation requests. */
export const createRepTransport=Object.freeze(({baseUrl,authHeaders,fetch:request=globalThis.fetch,current=()=>true}={})=>{
 if(typeof baseUrl!=='string'||typeof authHeaders!=='function'||typeof request!=='function'||typeof current!=='function')throw TypeError('rep_transport_dependencies');
 const call=async(path,body,prefix='/v1/rep')=>{
  if(!current())throw Error('account_changed');
  const headers=await authHeaders();
  if(!current())throw Error('account_changed');
  if(!headers||!(headers.authorization??headers.Authorization))throw Error('unauthorized');
  const response=await request(baseUrl.replace(/\/$/,'')+prefix+path,{method:body===undefined?'GET':'POST',
   headers:{...headers,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const data=await response.json();
  if(!current())throw Error('account_changed');
  if(!response.ok)throw Object.assign(Error(data?.error??'service_unavailable'),{status:response.status});
  return data;
 };
 return Object.freeze({boards:()=>call(''),board:query=>call('/board?'+new URLSearchParams(query)),votes:()=>call('/votes'),vote:body=>call('/vote',body),goals:()=>call('',undefined,'/v1/goals'),player:()=>call('/player')});
});
const node=(root,tag,content)=>{const element=document.createElement(tag);if(content!==undefined)element.textContent=content;root.append(element);return element;};

// The shared launcher declaration predates solo goals. Enable only this live
// session's rep entry, retaining its existing icon/order and restoring it on stop.
export function installSoloRoadmap(game) {
 if(game.net?.online)return ()=>{};
 const previous=visiblePhoneApps(false).find(app=>app.id==='rep');
 let cleanup=()=>{};
 const app={id:'rep',title:TEXT.title,accent:previous?.accent,order:previous?.order,solo:true,
  get icon(){return previous?.icon??icon('club');},
  mount(host,ctx,params){cleanup();cleanup=mount(host,ctx,params);},
  unmount(){cleanup();cleanup=()=>{};}};
 const remove=registerPhoneApp(app);
 return ()=>{
  if(visiblePhoneApps(false).find(row=>row.id==='rep')===app){remove();if(previous)registerPhoneApp(previous);}
  app.unmount();
 };
}

// Synchronous cleanup is required by the G0b lazy loader. Async work stays inside.
export function mount(host,ctx={},params={}) {
 const l=langOf(ctx.lang);
 return mountI1Phone(host,ctx,params,{app:'rep',title:TEXT.title[l],error:TEXT.failed[l],async initialize(view){
 const game=view.game,root=view.content;root.classList.add('v2-rep');
 const status=node(root,'p');status.className='v2-rep-status';status.setAttribute('role','status');
 let alive=true,generation=0,tab=Object.hasOwn(TEXT.tabs,params.tab)?params.tab:'job_skill',scope=params.scope==='previous'?'previous':'current',job=params.job;
 let catalog=null,pendingVote=null,voting=false;
 const currentAccount=()=>view.current()&&(params.current?.()??true);
 const dispose=()=>{alive=false;generation++;};view.own(dispose);
 function button(root,label,action){return view.button(root,label,action);}
 function clubLink(root){const b=button(root,TEXT.club[l],()=>ctx.openApp?.('club',{tab:'ranking'}));b.className='v2-rep-club-link';}
 const online=ctx.solo!==true&&params.online!==false&&ctx.online!==false&&game.net?.online!==false&&game.net?.status?.()?.online!==false;
 const roadmap=node(root,'section');roadmap.className='v2-rep-card v2-rep-roadmap';roadmap.setAttribute('aria-label',TEXT.roadmap[l]);
 node(roadmap,'h3',TEXT.roadmap[l]);node(roadmap,'p',TEXT.loading[l]);
 const player=node(root,'section');player.className='v2-rep-card v2-rep-player';player.setAttribute('aria-label',TEXT.player[l]);
 node(player,'h3',TEXT.player[l]);node(player,'p',TEXT.loading[l]);
 const places=view.tables.places?contentTable(view.tables.places,'content/v2/places.json'):defaultPlaces;
 function zoneName(label,id){
  const index=places.zones?.findIndex(zone=>zone.id.toLowerCase()===id.toLowerCase())??-1;
  if(index>=0&&places.zones[index].name?.[l])setUiText(label,contentText(places,['zones',index,'name'],l));
  else if(id==='cho_sat'){
   const special=defaultPlaces.special.findIndex(place=>place.id==='cho_sat_hall');
   setUiText(label,contentText(defaultPlaces,['special',special,'name'],l));
  }else label.textContent=id.toUpperCase();
 }
 async function refreshPlayer(){
  if(!alive||!currentAccount())return;
  view.paint(player,()=>{node(player,'h3',TEXT.player[l]);node(player,'p',TEXT.loading[l]);});
  try{
   let data;
   if(!online){
    const store=view.adapter('shop4')?.store;
    if(store?.status?.().persistent!==true)throw Error('unavailable');
    data=createSoloPlayerRep({store}).read();
    if(store.status().persistent!==true)throw Error('unavailable');
   }else{
    const api=game.rep?.transport??params.transport;
    if(api?.player)data=await api.player();
    else if(view.readyClient?.ports?.request)data=await phoneRequest(view,'/v1/rep/player');
    else if(params.baseUrl&&params.authHeaders)data=await createRepTransport({...params,current:()=>alive&&currentAccount()}).player();
    else throw Error('unavailable');
   }
   if(!alive||!currentAccount())return;
   const model=playerRepViewModel(data,{lang:l});
   if(model.total===null)throw Error('unavailable');
   view.paint(player,()=>{
    node(player,'h3',model.title);
    const total=node(player,'p');total.className='v2-rep-player-total';
    node(total,'small',TEXT.total[l]);node(total,'strong',String(model.total));
    const zones=node(player,'ul');
    for(const row of model.zones){const item=node(zones,'li');zoneName(node(item,'span'),row.id);node(item,'strong',String(row.value));}
   });
  }catch{
   if(alive&&currentAccount())view.paint(player,()=>{node(player,'h3',TEXT.player[l]);node(player,'p',TEXT.failed[l]);button(player,TEXT.retry[l],refreshPlayer);});
  }
 }
 let goalsTransport=params.goals??game.goals;
 if(online&&!goalsTransport){
  if(view.readyClient?.ports?.request)goalsTransport={read:()=>phoneRequest(view,'/v1/goals')};
  else if(params.baseUrl&&params.authHeaders)goalsTransport={read:()=>createRepTransport({...params,current:()=>alive&&currentAccount()}).goals()};
  else if((game.rep?.transport??params.transport)?.goals)goalsTransport={read:()=>(game.rep?.transport??params.transport).goals()};
 }
 async function refreshRoadmap(){
  if(!alive||!currentAccount())return;
  view.paint(roadmap,()=>{node(roadmap,'h3',TEXT.roadmap[l]);node(roadmap,'p',TEXT.loading[l]);});
  try{
   if(!goalsTransport?.read)throw Error('unavailable');
   const data=await goalsTransport.read();
   if(!alive||!currentAccount())return;
   if(data?.schema!==GOALS_VERSION)throw Error('unavailable');
   const model=roadmapViewModel(data,{lang:l});
   view.paint(roadmap,()=>{
    for(const goal of model.goals){
     node(roadmap,'h3',`${model.title}: ${goal.goal}`).className='v2-rep-goal-title';node(roadmap,'p',goal.summary);
     const criteria=node(roadmap,'ul');criteria.className='v2-rep-criteria';
     for(const row of goal.criteria){
      const item=node(criteria,'li');item.className=`v2-rep-criterion v2-rep-criterion-${row.id}`;item.dataset.met=String(row.met);
      const label=node(item,'span',row.label);label.className='v2-rep-label';
      const check=icon('check',{size:16});check.classList.add('v2-rep-check');label.prepend(check);
      const value=node(item,'span',row.progress);value.className='v2-rep-value';
      if(row.id==='zoneRep'){
       const meter=node(value,'progress');meter.className='v2-rep-zone-progress';
       meter.setAttribute('max',String(row.need));meter.setAttribute('value',String(row.have));meter.setAttribute('aria-label',row.label);
      }
      if(row.id==='homeZone'&&row.progress===TEXT.homeZoneUndefined[l])node(item,'small',TEXT.homeZoneHint[l]).className='v2-rep-hint';
     }
    }
    node(roadmap,'h4',model.titlesLabel);const titles=node(roadmap,'ul');
    if(!model.titles.length)node(roadmap,'p',model.empty);
    for(const title of model.titles)node(titles,'li',title.quantity>1?`${title.name} (${title.quantity})`:title.name);
   });
  }catch{
   if(alive&&currentAccount())view.paint(roadmap,()=>{node(roadmap,'h3',TEXT.roadmap[l]);node(roadmap,'p',TEXT.failed[l]);button(roadmap,TEXT.retry[l],refreshRoadmap);});
  }
 }
 async function refreshCards(){await Promise.all([refreshRoadmap(),refreshPlayer()]);}
 if(!online){view.card('SoloOnlyCard',{},root);clubLink(root);await refreshCards();return;}
 let transport=game.rep?.transport??params.transport;
 if(!transport&&view.readyClient?.ports?.request)transport={boards:()=>phoneRequest(view,'/v1/rep'),board:query=>phoneRequest(view,'/v1/rep/board?'+new URLSearchParams(query)),votes:()=>phoneRequest(view,'/v1/rep/votes'),vote:body=>phoneRequest(view,'/v1/rep/vote',body)};
 if(!transport&&params.baseUrl&&params.authHeaders)transport=createRepTransport({...params,current:()=>alive&&currentAccount()});
 if(!transport){view.card('LockedNote',{reason:TEXT.open[l]},root);await refreshCards();return;}
 const tabs=node(root,'nav');tabs.className='v2-rep-tabs';tabs.setAttribute('aria-label',TEXT.title[l]);
 const controls=node(root,'div');controls.className='v2-rep-controls';
 const content=node(root,'div');content.className='v2-rep-content';
 clubLink(root);
 function drawControls(){
  tabs.replaceChildren();controls.replaceChildren();
  for(const [id,label]of Object.entries(TEXT.tabs)){
   const b=button(tabs,label[l],()=>{if(voting)return;tab=id;if(!['current','previous'].includes(scope))scope='current';void refresh();});b.className=id===tab?'selected':'';b.setAttribute('aria-pressed',String(id===tab));b.disabled=voting;
  }
  const weekly=tab==='busy_shop'||tab==='nice_home';
  const scopes=node(controls,'div');scopes.className='v2-rep-scopes';
  for(const id of weekly?['current','previous']:['all']){
   const b=button(scopes,TEXT.scopes[id][l],()=>{if(voting)return;if(id!=='all')scope=id;void refresh();});b.setAttribute('aria-pressed',String((weekly?scope:'all')===id));b.className=(weekly?scope:'all')===id?'selected':'';b.disabled=voting;
  }
  if(tab==='job_skill'&&catalog){
   const label=node(controls,'label',TEXT.job[l]),picker=node(label,'select');picker.className='v2-rep-job';picker.disabled=voting;
   for(const row of catalog.jobs??[]){const option=node(picker,'option',row.name?.[l]??row.name?.vi??row.id);option.value=row.id;option.selected=row.id===job;}
   picker.onchange=()=>{job=picker.value;void refresh();};
  }
 }
 async function cast(target){
  if(voting||!alive||!currentAccount())return;voting=true;drawControls();
  for(const b of content.querySelectorAll('button'))b.disabled=true;
  try {
   if(!pendingVote||pendingVote.target!==target)pendingVote={target,reqId:globalThis.crypto.randomUUID()};
   await transport.vote(pendingVote);pendingVote=null;
   if(alive&&currentAccount())status.textContent='';
  } catch(error){if(error.status)pendingVote=null;if(alive&&currentAccount())status.textContent=reasonText(error.message,l)??TEXT.failed[l];}
  finally {voting=false;if(alive&&currentAccount())await refresh(true);}
 }
 function render(model,voteData){
  if(!currentAccount())return;view.paint(content,()=>{
  if(model.state==='unavailable')view.card('LockedNote',{reason:TEXT.open[l]},content);
  else {
   if(model.podium.length){const podium=node(content,'div');podium.className='v2-rep-podium';podium.setAttribute('aria-label',TEXT.podium[l]);
    for(const row of model.podium){const item=node(podium,'div');item.className='v2-rep-podium-item';view.card('OrdinalRankBadge',{position:row.rank,podium:true},item);node(item,'span',row.name);if(row.club)node(item,'span',row.club);node(item,'span',row.valueText);}}
   if(!model.rows.length)view.card('EmptyState',{title:TEXT.empty[l],body:model.footnote,action:false},content);
   const list=node(content,'ol');list.className='v2-rep-rows';
   for(const row of model.rows){const item=node(list,'li');view.card('OrdinalRankBadge',{position:row.rank},item);node(item,'span',row.name);node(item,'span',row.club??'');node(item,'span',row.valueText).className='v2k-standing-value';
    if(row.canVote)button(item,TEXT.vote[l],()=>void cast(row.subject));else if(tab==='nice_home'&&row.reasonText)node(item,'small',row.reasonText).className='v2-rep-reason';}
   if(model.pinned){const pinned=node(content,'p');pinned.className='v2-rep-pinned';if(model.pinnedRank)view.card('OrdinalRankBadge',{position:model.pinnedRank,small:true},pinned);pinned.append(view.doc.createTextNode(model.pinned));}
  }
  if(voteData){const cardModel=voteCardModel(voteData,{lang:l,scope}),card=node(content,'section');card.className='v2-rep-card';
   node(card,'p',cardModel.label);node(card,'h3',cardModel.title);const visited=node(card,'div');visited.className='v2-rep-visited';
   if(!cardModel.visited.length)node(visited,'p',cardModel.empty);
   for(const row of cardModel.visited){const item=node(visited,'div');node(item,'span',row.name);if(row.canVote)button(item,row.button,()=>void cast(row.target));else if(row.reasonText)node(item,'small',row.reasonText).className='v2-rep-reason';}
  }
  node(content,'p',model.footnote).className='v2-rep-footnote';
  });
 }
 async function refresh(keepStatus=false){
  const epoch=++generation,activeTab=tab,activeScope=scope;
  if(!alive||!currentAccount())return;
  if(!keepStatus){status.replaceChildren();view.card('SkeletonRows',{rows:1,elapsedMs:3000},status);}drawControls();
  try {
   if(!catalog)catalog=await transport.boards();
   if(!alive||epoch!==generation||!currentAccount())return;
   if(!job||!catalog.jobs?.some(row=>row.id===job))job=catalog.jobs?.[0]?.id;
   const weekly=activeTab==='busy_shop'||activeTab==='nice_home';
   const query={board:activeTab,scope:weekly?activeScope:'all',...(activeTab==='job_skill'?{job}: {})};
   const apiBoard=await transport.board(query),voteData=activeTab==='nice_home'?await transport.votes():null;
   if(!alive||epoch!==generation||!currentAccount())return;
   const model=repViewModel(apiBoard,{lang:l,tab:activeTab,scope:query.scope});drawControls();render(model,voteData);
   if(weekly){const day=Number.isSafeInteger(apiBoard.computedAt)?vnWeekday(apiBoard.computedAt):undefined;view.card('WeekStrip',{today:day===0?6:day===undefined?undefined:day-1},content);}
   if(!keepStatus)status.textContent='';
  } catch(error) {if(alive&&epoch===generation&&currentAccount()){view.error(error,refresh);content.replaceChildren();}}
 }
 await refresh();
 await refreshCards();
 }});
}
export default mount;
