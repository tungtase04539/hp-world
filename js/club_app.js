import {clubPending,saveClubPending,clearClubPending,clubItemLabel,settleClubRequest} from './club_pending.js';
import { CLUB_ITEMS, CLUB_ACTIVITIES, BADGE_COLORS, BADGE_PARTS, capacity, CLUB_CLUES } from './shared/club.js';
import { clubInteriorPlace } from './shared/interior.js';
import { badgeURL } from './club_badge.js';
import { openDialog, toast } from './ui/port-kit.js';
import { icon } from './ui3/icon.js';
import {appTabs} from './ui3/apps3.js';
import { lang } from './i18n.js';
import { createClubWorld } from './club_world.js';
import { createClubDecorations } from './club_decorations.js';
import {on} from './gamehooks.js';
import {registerModal} from './ui.js';
import {renderClubTournaments} from './club_tournament_ui.js';

const errors={
 wrong_division:{vi:'Chọn giải đúng bảng thiên phú của bạn nhé.',en:'Choose the cup for your talent division.'},
 cup_reward_auto:{vi:'Giải tuần tự chốt danh hiệu và điểm Hội.',en:'Weekly cup titles and club points are awarded automatically.'},
 cup_unavailable:{vi:'Môn thi này sắp mở.',en:'This cup opens soon.'},
 cup_closed:{vi:'Khung giờ giải này đã kết thúc.',en:'This cup window has closed.'},
 tournament_closed:['Giải đã đóng hoặc bị hủy vì Hội giải tán.','This tournament is closed or cancelled because a club dissolved.'],
 result_pending:['Trận chưa có kết quả xác thực. Tiếp sức cần chốt lịch sau khi hết giờ.','No verified result yet. Settle the relay event after closing.'],
 registration_open:['Chờ hết giờ đăng ký rồi chia nhánh nhé.','Wait for registration to close before drawing fixtures.'],
 not_enough_entries:['Cần ít nhất hai Hội cùng bảng để mở trận.','At least two clubs in the same bracket are required.'],
 prize_unavailable:['Phần thưởng dành cho người vô địch có trận thắng thật.','The reward requires a championship with a verified win.'],
 club_changed:['Đại diện đã đổi Hội hoặc rời rồi vào lại. Hãy đăng ký giải mới.','The representative changed club or rejoined. Enter a new tournament.'],
 tournament_running:['Chờ các trận của giải hoàn tất trước khi nhận thưởng.','Finish the tournament matches before claiming a reward.'],
 bad_schedule:['Chọn giờ hẹn trong tương lai, tối đa 14 ngày tới.','Choose a future start within the next 14 days.'],
 ranked_activity:['Hoạt động này chỉ tổ chức giao lưu, không tính xếp hạng.','This activity is social and cannot be ranked.'],
 wrong_answer:['Chưa đúng rồi. Xem lại manh mối tại điểm hẹn nhé.','Not quite. Check the clue at this stop.'],
 relay_too_fast:['Mỗi người giao tối đa một chuyến mỗi phút.','Each person can deliver at most once per minute.'],
 entry_required:['Tham gia hoạt động trước khi xác nhận nhé.','Join the event before confirming a checkpoint.'],
 event_running:['Chờ hoạt động kết thúc rồi chốt kết quả nhé.','Wait until the event ends before settling.'],
 transfer_first:['Trao quyền Hội trưởng trước khi rời hội nhé.','Transfer leadership before leaving.'],
 front_taken:['Mặt tiền này đã có hội khác thuê.','Another club has rented this frontage.'],
 create_cooldown:['Mỗi tài khoản chỉ lập một hội trong 7 ngày.','Each account can create one club every 7 days.'],
 conflict:['Tên hội hoặc lựa chọn này đã được dùng. Kiểm tra lại nhé.','This name or choice is already in use. Please check it.'],
 not_eligible:['Hội dành cho người chơi từ 16 tuổi.','Clubs are for players aged 16+.'],
 movement_invalid:['Vị trí vừa được máy chủ sửa. Về điểm xuất phát và bấm Tham gia để bắt đầu lại lượt chưa hoàn thành; thời gian đua vẫn tính từ đầu.','Position corrected. Return to the start and Join again to restart an unfinished attempt; race time still counts from the original start.'],
 pending_storage:['Chưa lưu được mã giao dịch. Cho phép bộ nhớ trình duyệt rồi thử lại nhé.','Cannot save the request. Enable browser storage and try again.'],
 network:['Mất mạng rồi, thử lại nhé.','Connection lost. Try again.'],
 insufficient_merit:['Chưa đủ công trạng rồi.','Not enough merit.'],
 insufficient_funds:['Ví chưa đủ tiền.','Not enough money.'],insufficient_fund:['Quỹ hội chưa đủ.','Club fund is too low.'],
 donation_earned_only:['Chỉ góp phần tiền đã kiếm từ nghề và nhiệm vụ nhé. Tiền khởi đầu không góp quỹ được.','Only money earned from jobs and quests can be contributed. Starter grants cannot enter the fund.'],
 link_required:['Liên kết tài khoản để vào xếp hạng và mic hội nhé.','Link your account for ranked events and club voice.'],
 voice_unavailable:['Máy chủ này chưa hỗ trợ mic Hội.','Club voice chat is not available on this server.'],
 ranked_eligibility:['Liên kết tài khoản để tính xếp hạng nhé.','Link your account for ranked events.'],
 checkpoint_range:['Đến đúng điểm hẹn rồi hãy xác nhận nhé.','Reach the meeting point first.'],
 role_required:['Bạn chưa có quyền làm việc này trong Hội.','Your club role does not have permission for this action.'],
 club_full:['Hội đủ người rồi, chờ nâng cấp nhé.','The club is full. An upgrade opens more places.'],
 leader_active:['Hội trưởng vẫn đang ở phố hoặc chưa vắng đủ 14 ngày.','The leader is online or has been away for less than 14 days.'],
 successor_required:['Người tiếp quản phải đáp ứng điều kiện về chức vụ và thời gian tham gia Hội.','The successor must meet the requirements for club rank and length of membership.'],
 vehicle_required:['Lên xe rồi hãy vào đường đua nhé.','Get on a vehicle before joining the race.'],
 free_chat_required:['Chữ tự do chưa mở cho tài khoản này.','Free text chat is not unlocked for this account.'],
 gather_together:['Cần thêm một người cùng Hội ở điểm hẹn nhé.','One more club member needs to be at the meeting point.'],
 event_closed:['Chưa đến giờ hoặc buổi này đã kết thúc rồi.','This event has not started or has already ended.'],
 points_required:['Hội cần thêm điểm trước khi nâng cấp.','The club needs more points before upgrading.'],
 in_game_photo_required:['Chọn ảnh đã chụp trong game và thuộc tài khoản nhé.','Choose an in-game photo owned by your account.'],
 photo_unavailable:['Máy chủ này chưa hỗ trợ dùng ảnh chụp trong game để dự thi.','This server does not yet support in-game photos for contest entries.'],
 text_filtered:['Tên hoặc lời nhắn có từ chưa dùng được. Sửa lại rồi thử nhé.','The name or message contains wording that cannot be used. Please edit it and try again.'],
 badge_color_locked:['Màu này mở khi hội lên cấp cao hơn.','This colour unlocks at a higher club level.'],
 rate_limited:['Chờ một chút rồi làm tiếp nhé.','Wait a moment and try again.'],
};
Object.assign(errors,{confirmation_wait:['Chờ đủ 10 giây rồi xác nhận.','Wait the full 10 seconds before confirming.'],confirmation_expired:['Xác nhận đã hết hạn. Bắt đầu lại nhé.','Confirmation expired. Start again.'],confirmation_name:['Nhập đúng tên Hội để xác nhận.','Enter the exact club name to confirm.']});
const reminders=new Set();let clubBadgeCount=0;
function remind(state,ctx,root,en){for(const event of state.events||[]){if(event.club_id!==state.member?.club_id&&event.opponent!==state.member?.club_id)continue;const delta=Date.parse(event.starts_at)-state.serverAt;if(delta<0||delta>120000||reminders.has(event.id))continue;reminders.add(event.id);if(reminders.size>200)reminders.delete(reminders.values().next().value);const a=CLUB_ACTIVITIES.find(a=>a.id===event.kind),body=en?`${a?.en}: starting within the next two minutes.`:`${a?.vi}: sắp đến giờ hẹn rồi nhé.`;clubBadgeCount++;if(ctx.notify)ctx.notify({app:'club',title:en?'Club':'Hội',body,action:()=>ctx.openApp?.('club')});else if(root)toast(root,body);}}
function stylesheet(){if(document.querySelector('link[data-club-css]'))return;const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('../css/club.css',import.meta.url);l.dataset.clubCss='';document.head.append(l);}
export function mountClub(container,ctx={},params={}) {
 stylesheet();const addedClasses=['pc-kit','club-app','u3-apps3'].filter(c=>!container.classList.contains(c));container.classList.add(...addedClasses);
 const en=ctx.lang==='en',tr=(vi,eng)=>en?eng:vi;
 const placeName=id=>({station:'Ga Hải Phòng',opera:tr('Nhà hát','Nhà hát lớn'),quanhoa:tr('Quán Hoa','Quán hoa'),market:tr('Chợ Sắt','Chợ Sắt market')}[id]||id);
 let disposed=false,state,tab=['home','members','tournaments','headquarters','shop','events','ranking','chat'].includes(params.tab)?params.tab:'home',pending=null,timer,confirmTimer,generation=0,receivedAt=0,expandedManagement=false,expandedMore=false,formDirty=false;
 const cupsEnabled=(ctx.game??ctx).v2?.getV2Enabled?.()===true;if(cupsEnabled&&params.tab==='cups')tab='cups';let cupsTab,cupsLoad;
 if(cupsEnabled){
  if(!container.classList.contains('club-cups-enabled')){container.classList.add('club-cups-enabled');addedClasses.push('club-cups-enabled');}
  if(!document.querySelector('link[data-cups-css]')){const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('../css/v2/cups.css',import.meta.url);l.dataset.cupsCss='';document.head.append(l);}
 }
 function renderCups(mode=tab){if(!cupsEnabled)return;const host=make('section');host.dataset.cupsHost=mode;(cupsLoad??=import('./v2/cups_tab.js')).then(module=>{if(disposed||!host.isConnected||mode!=='offline'&&tab!==mode)return;cupsTab??=module.createCupsTab(ctx,{showTournaments:()=>{tab='tournaments';render();}});cupsTab.show(host,mode);}).catch(()=>{if(host.isConnected)host.textContent=tr('Sắp mở','Coming soon');});}
 const make=(tag,text,parent=container)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent.append(e);return e;};
 const request=async body=>{try{return await ctx.net?.club?.(body)??{ok:false,error:'offline'};}catch{return {ok:false,error:'network'};}};
 const stop=e=>{if(e.key==='Escape')return;if(e.target.matches?.('input,textarea,select')||e.target.isContentEditable||e.key==='Enter'||e.key===' ')e.stopPropagation();};container.addEventListener('keydown',stop);
 const keepDraft=e=>{if(e.target.matches?.('input,textarea,select'))formDirty=true;};container.addEventListener('input',keepDraft);container.addEventListener('change',keepDraft);
 function field(parent,label,type='text',value='') {const l=make('label',label,parent);l.className='pc-field';const i=make('input','',l);i.className='pc-input';i.type=type;i.value=value;return i;}
 function select(parent,label,options){const l=make('label',label,parent);l.className='pc-field';const s=make('select','',l);s.className='pc-input';s.setAttribute('aria-label',label);for(const [value,title]of options){const o=make('option',title,s);o.value=value;}return s;}
 function btn(parent,label,fn,disabled=false){const b=make('button',label,parent);b.type='button';b.className='pc-btn';b.disabled=disabled;b.onclick=fn;return b;}
 let management;
 function card(title,manage=false){const c=make('article','',manage?management:container);c.className='pc-card';make('h3',title,c);return c;}
 function emblem(b,parent){const i=make('img','',parent);i.src=badgeURL(b);i.width=i.height=48;i.alt=tr('Huy hiệu hội','Club badge');}
 function confirmAction(title,description,kind,data={}){
  const d=make('dialog');d.className='pc-dialog';const h=make('h3',title,d);h.id='club-lifecycle-confirm';d.setAttribute('aria-labelledby',h.id);make('p',description,d);
  const cancel=btn(d,tr('Hủy','Cancel'),()=>d.close());btn(d,tr('Tiếp tục','Continue'),()=>{d.close();act(kind,data);}).classList.add('danger');
  d.addEventListener('close',()=>d.remove(),{once:true});openDialog(d,document.activeElement);cancel.focus();
 }
 async function act(kind,data={}){
  if(pending||!state?.accountId)return;generation++;
  try{pending=saveClubPending(state.accountId,{reqId:crypto.randomUUID(),kind,...data});}catch{status(errors.pending_storage[en?1:0]);return;}
  await transmit();
 }
 async function transmit(){
  const body=pending;if(!body)return;
  const {result:r,uncertain}=await settleClubRequest(body,request,()=>{if(!disposed){clearClubPending(state.accountId,body.reqId);pending=null;}});if(disposed)return;
  if(uncertain){status(tr('Mạng chập chờn. Gửi lại cùng lượt để khỏi tính hai lần nhé.','Connection uncertain. Retry the same request to avoid duplicate charges.'));btn(container,tr('Gửi lại lượt này','Retry this request'),transmit);return;}
  if(!r.ok){const msg=errors[r.error||r.code]||[tr('Chưa làm được, kiểm tra lại nhé.','Could not complete this. Please check and retry.'), 'Could not complete this. Please check and retry.'];status(msg[en?'en':'vi']??msg[en?1:0]);return;}
  if(['apply','accept'].includes(body.kind))ctx.game?.resident?.signal('club:joined');
  if(body.kind==='mic'){const voice=ctx.clubVoice??ctx.game?.clubVoice;if(!voice?.join){status(errors.voice_unavailable[en?1:0]);return;}try{await voice.join(r);}catch{status(errors.voice_unavailable[en?1:0]);return;}}
  await refresh();
  if(['apply','invite','approve','reject','profile','notice','weekly','schedule','report','chat'].includes(body.kind))status(tr('Đã lưu.','Saved.'));
 }
 function status(msg){if(disposed)return;let s=container.querySelector('[role=status]');if(!s){s=make('p');s.role='status';}s.textContent=msg;}
 async function refresh(passive=false){const mine=generation,r=await request();if(disposed||mine!==generation)return;if(!r.ok){if(state)status(errors.network[en?1:0]);else renderOffline();return;}state=r;receivedAt=performance.now();try{pending=clubPending(r.accountId);}catch{status(errors.pending_storage[en?1:0]);return;}const uniform=r.loadout?.find(x=>x.slot==='uniform');ctx.game?.player?.setClubUniform?.(uniform?.badge??null);ctx.player?.setClubUniform?.(uniform?.badge??null);(ctx.game?.clubDecorations||ctx.clubDecorations)?.set(r.loadout);if(!passive||!formDirty)render();remind(r,ctx,container,en);ctx.onClubState?.(r);const game=ctx.game||ctx;game.interior?.setClubPlaces?.((r.leasedClubs??r.clubs??[]).filter(c=>c.headquarters&&Date.parse(c.lease_until)>r.serverAt).map(c=>clubInteriorPlace(c,r.headquarters.find(h=>h.id===c.headquarters))).filter(Boolean));}
 function headquarters(c){
   if(c.headquarters){const h=state.headquarters.find(h=>h.id===c.headquarters),r=card(tr('Trụ sở hội','Club headquarters'));make('p',`${placeName(h?.point)||c.headquarters} · ${tr('Hạn thuê','Lease expires')}: ${new Date(c.lease_until).toLocaleString(en?'en':'vi')}`,r);make('p',`${tr('Nội thất mở theo cấp Hội','Interior unlocks with club level')}: ${c.level}/10 · ${c.furnished?tr('đã có ghế tụ họp','gathering benches placed'):tr('phòng cơ bản','basic room')}`,r);make('p',c.notice||tr('Bảng tin đang chờ thông báo mới.','The bulletin is waiting for a new notice.'),r);if(h&&ctx.openApp)btn(r,tr('Chỉ đường tới trụ sở','Directions to headquarters'),()=>ctx.openApp('maps',{destination:{x:h.x,z:h.z,label:c.name}}));if(h&&(ctx.game||ctx).interior)btn(r,tr('Vào trụ sở','Enter headquarters'),()=>(ctx.game||ctx).interior.enter(clubInteriorPlace(c,h)));}
   else make('p',tr('Hội chưa thuê trụ sở. Hội trưởng hoặc Hội phó có thể chọn mặt tiền trong Tổng quan → Quản lý Hội.','No headquarters yet. A leader or deputy can choose a frontage in Overview → Manage club.'));
 }
 function overview(c){
   const upcoming=(state.tournaments||[]).find(t=>t.state==='registration'||t.state==='active');
   const tournament=card(upcoming?.name||tr('Giải đấu Hội','Club tournaments'));tournament.classList.add('club-feature');tournament.querySelector('h3').prepend(icon('sailboat',{size:24}));
   make('p',upcoming?new Date(upcoming.starts_at).toLocaleString(en?'en-US':'vi-VN'):tr('Cùng Hội tham gia giải và theo dõi lịch thi đấu.','Join tournaments with your club and follow the schedule.'),tournament);
   btn(tournament,tr('Xem giải đấu','View tournaments'),()=>{tab='tournaments';render();}).classList.add('primary');
   const online=state.members.filter(m=>m.online),people=btn(container,'',()=>{tab='members';render();});people.classList.add('club-people');people.setAttribute('aria-label',`${online.length} ${tr('người đang ở phố · Xem thành viên','members online · View members')}`);
   const avatars=make('span','',people);avatars.className='club-avatar-stack';avatars.setAttribute('aria-hidden','true');for(const member of online.slice(0,4))make('span',(member.display_name||'?').charAt(0),avatars);if(online.length>4)make('span','+'+(online.length-4),avatars);
   make('span',`${online.length} ${tr('người đang ở phố','members online')}`,people);people.append(icon('chevron-right',{size:20}));
   const chat=btn(container,'',()=>{tab='chat';render();});chat.classList.add('club-chat-preview');chat.setAttribute('aria-label',tr('Mở chuyện hội','Open club chat'));
   const chatTitle=make('span',tr('Chuyện hội','Club chat'),chat);chatTitle.className='club-chat-label';chatTitle.prepend(icon('chat-club',{size:16}));
   for(const message of (state.messages||[]).slice(-2)){const line=make('span','',chat),sender=state.members.find(m=>m.account_id===message.account_id)?.display_name;if(sender){make('strong',sender+' ',line);}make('span',message.text,line);}
   if(!state.messages?.length)make('span',c.notice||tr('Có việc gì, nhắn anh em nhé.','Drop your club a message.'),chat);
   if(c.headquarters){const h=state.headquarters.find(h=>h.id===c.headquarters);make('p',`${tr('Trụ sở','Headquarters')}: ${placeName(h?.point)||c.headquarters} · ${tr('Hạn thuê','Lease expires')}: ${new Date(c.lease_until).toLocaleDateString(en?'en':'vi')}`).className='club-hq-note';
    const actions=make('div');actions.className='club-hq-actions';if(h&&(ctx.game||ctx).interior){const enter=btn(actions,tr('Vào trụ sở','Enter headquarters'),()=>(ctx.game||ctx).interior.enter(clubInteriorPlace(c,h)));enter.classList.add('primary');enter.prepend(icon('door',{size:20}));}
    if(h&&ctx.openApp){const route=btn(actions,'',()=>ctx.openApp('maps',{destination:{x:h.x,z:h.z,label:c.name}}));route.append(icon('navigate',{size:22}));route.setAttribute('aria-label',tr('Chỉ đường tới trụ sở','Directions to headquarters'));}
   }else btn(container,tr('Xem trụ sở Hội','View headquarters'),()=>{tab='headquarters';render();});
 }
 function renderOffline(){container.replaceChildren();if(cupsEnabled){renderCups('offline');return;}make(ctx.shell?'p':'h2',tr('Hội phố mình','Our street clubs'));make('p',tr('Vào máy chủ để gặp hội nhé. Tiến độ hội được giữ trên tài khoản.','Join a server to meet your club. Progress stays with your account.'));btn(container,tr('Thử lại','Retry'),refresh);}
 function render(){
  // A live match owns its board and polling until closed or the tab changes.
  const board=tab==='tournaments'&&container.querySelector('.club-match');
  if(board&&state.member&&state.tournaments?.some(t=>t.id===board.dataset.tournament&&t.state==='active'&&t.entries.some(e=>e.account_id===state.accountId&&e.club_id===state.member.club_id)))return;
  const focus=container.contains(document.activeElement);if(focus&&document.activeElement.matches('input,select,textarea'))return;
  clearInterval(confirmTimer);management=null;formDirty=false;container.replaceChildren();const h=make('header');h.className='club-header';if(!ctx.shell){h.append(icon('club'));make('h2',tr('Hội phố mình','Our street clubs'),h);}
  if(pending){make('p',tr('Chưa biết lượt vừa rồi đã xong chưa. Bấm Gửi lại lượt này trước khi làm việc khác nhé.','We don’t know whether that action finished. Tap Retry this request before doing anything else.'));btn(container,tr('Gửi lại lượt này','Retry this request'),transmit);}
  const title=state.loadout?.find(x=>x.slot==='title');if(title)make('p',clubItemLabel(title.item_id,en),h);
  const c=state.clubs.find(c=>c.id===state.member?.club_id), m=state.member;
  if(c){const hero=make('section');hero.className='club-identity';const badge=make('span','',hero);badge.className='club-identity-badge';emblem(c.badge,badge);make('span',String(c.level),badge).className='club-level-badge';const info=make('div','',hero);make('h3',c.name,info);make('p',`${tr('Cấp','Level')} ${c.level} · ${state.members.length}/${capacity(c.level)} ${tr('thành viên','members')}`,info);const roles={leader:tr('Hội trưởng','Leader'),deputy:tr('Hội phó','Deputy'),officer:tr('Cán sự','Officer'),member:tr('Hội viên','Member')};make('span',roles[m.role],info).className='club-role';}
  const nav=make('nav');nav.dataset.appTabs='club';nav.setAttribute('aria-label',tr('Mục của Hội','Club sections'));
  for(const [id,vi,eng]of [['home','Tổng quan','Overview'],['members','Thành viên','Members'],['tournaments','Giải đấu','Tournaments'],(cupsEnabled?['cups','Giải tuần','Weekly cups']:['headquarters','Trụ sở','Headquarters'])]){const b=btn(nav,tr(vi,eng),()=>{tab=id;render();});b.dataset.page=id;b.setAttribute('aria-current',tab===id?'page':'false');}appTabs(nav,tab);
  const more=make('details');more.className='club-more';more.open=expandedMore;more.addEventListener('toggle',event=>{if(event.currentTarget.isConnected)expandedMore=event.currentTarget.open;});make('summary',tr('Thêm mục','More sections'),more);const extra=make('nav','',more);extra.className='club-actions';extra.setAttribute('aria-label',tr('Thêm mục của Hội','More club sections'));
  for(const [id,vi,eng]of [...(cupsEnabled?[['headquarters','Trụ sở','Headquarters']]:[]),['shop','Đồ hội','Club shop'],['events','Đi chơi cùng','Activities'],['ranking','Mùa giải','Season'],['chat','Chuyện hội','Club chat']]){const b=btn(extra,tr(vi,eng),()=>{tab=id;render();});b.dataset.page=id;b.setAttribute('aria-current',tab===id?'page':'false');if(tab===id)more.open=true;}
  if(!c){nav.remove();more.remove();}
  for(const worn of state.loadout||[]){const item=CLUB_ITEMS.find(i=>i.id===worn.item_id);btn(container,`${tr('Cất','Unequip')} ${item?.[en?'en':'vi']||tr('danh hiệu mùa','season title')}`,()=>act('unequip',{slot:worn.slot}));}
  if(!c){
   if(state.archived)make('p',tr(`Hội ${state.archived.name} đã giải tán. Quỹ ${state.archived.fund} được lưu trữ; đồ cá nhân và công trạng được giữ.`,`Club ${state.archived.name} was dissolved. Its fund of ${state.archived.fund} is archived; your personal items and merit are kept.`));
   make('p',`${tr('Mã để bạn bè mời vào hội','Your account code for invitations')}: ${state.accountId}`);
   const f=card(tr('Lập hội, rủ bạn cùng chơi','Start a club, invite friends'));
   const name=field(f,tr('Tên hội','Club name'));name.maxLength=16;
   const description=field(f,tr('Giới thiệu ngắn','Short description'));description.maxLength=240;
   const part=select(f,tr('Mảnh huy hiệu','Badge part'),BADGE_PARTS.map((x,i)=>[x,tr(['Hoa phượng','Mỏ neo','Sóng','Xe máy','Máy ảnh','Đàn'][i],['Flower','Anchor','Wave','Motorbike','Camera','Music'][i])]));
   const color=select(f,tr('Màu hội','Club colour'),BADGE_COLORS.map((x,i)=>[x,tr(['Xanh ngọc','Đỏ','Vàng','Xanh biển','Tím','Kem'][i],['Teal','Red','Gold','Blue','Purple','Cream'][i])]));
   [...color.options].forEach((o,i)=>o.disabled=i>0);
   const preview=make('img','',f);preview.width=preview.height=64;preview.alt=tr('Huy hiệu đang ghép','Badge preview');const update=()=>preview.src=badgeURL({part:part.value,color:color.value});part.onchange=color.onchange=update;update();
   btn(f,tr('Lập hội','Create club'),()=>act('create',{name:name.value,description:description.value,badge:{part:part.value,color:color.value}}));
   for(const club of state.clubs){const r=card(club.name);emblem(club.badge,r);make('p',club.description,r);btn(r,tr('Xin vào hội','Apply'),()=>act('apply',{clubId:club.id})).dataset.coach='club.join';if(state.invitations.some(x=>x.club_id===club.id&&x.kind==='invite'))btn(r,tr('Nhận lời mời','Accept invite'),()=>act('accept',{clubId:club.id})).dataset.coach='club.join';const h=state.headquarters.find(h=>h.id===club.headquarters);if(h&&Date.parse(club.lease_until)>state.serverAt&&(ctx.game||ctx).interior)btn(r,tr('Ghé trụ sở','Visit headquarters'),()=>(ctx.game||ctx).interior.enter(clubInteriorPlace(club,h)));}
   return;
  }
  if(tab==='home') {
   management=document.createElement('details');management.className='club-management';management.open=expandedManagement;management.addEventListener('toggle',event=>{if(event.currentTarget.isConnected)expandedManagement=event.currentTarget.open;});make('summary',tr('Quản lý Hội & nhật ký','Manage club & history'),management);
   make('p',`${tr('Công trạng','Merit')}: ${new Intl.NumberFormat(en?'en-US':'vi-VN').format(state.merit)} · ${tr('Quỹ','Fund')}: ${new Intl.NumberFormat(en?'en-US':'vi-VN').format(c.fund)}`,management);
   if(m.role==='leader'){
    const r=card(tr('Giới thiệu hội','Club profile'),true),name=field(r,tr('Tên hội','Club name'),'text',c.name),description=field(r,tr('Giới thiệu ngắn','Short description'),'text',c.description);
    name.maxLength=16;description.maxLength=240;
    const part=select(r,tr('Mảnh huy hiệu','Badge part'),BADGE_PARTS.map((v,i)=>[v,tr(['Hoa phượng','Mỏ neo','Sóng','Xe máy','Máy ảnh','Đàn'][i],['Flower','Anchor','Wave','Motorbike','Camera','Music'][i])]));part.value=c.badge.part;
    const color=select(r,tr('Màu mở theo cấp hội','Colour unlocks with club level'),BADGE_COLORS.map((v,i)=>[v,`${tr('Màu','Colour')} ${i+1} · ${tr('cấp','level')} ${i+1}`]));color.value=c.badge.color;[...color.options].forEach((o,i)=>o.disabled=i>=c.level);
    btn(r,tr('Lưu giới thiệu','Save profile'),()=>act('profile',{name:name.value,description:description.value,badge:{part:part.value,color:color.value}}));
   }
   const w=card(tr('Việc tuần','Weekly work'));w.classList.add('club-weekly');
   make('p',`${state.weekly.progress}/20` ,w).className='club-weekly-count';
   const p=make('progress','',w);p.className='pc-progress';p.max=20;p.value=state.weekly.progress;p.setAttribute('aria-label',tr('Tiến độ việc tuần','Weekly work progress'));make('p',tr('Cùng làm 20 chuyến nghề','Finish 20 jobs together'),w);btn(management,tr('Ghi công việc đã làm','Count completed work'),()=>act('weekly'));
   const fund=card(tr('Góp quỹ hội','Contribute to the club'),true);const amount=field(fund,tr('Tiền trong game','Game money'),'number','1000');amount.min=100;amount.max=100000;
   btn(fund,tr('Góp quỹ','Contribute'),()=>act('donate',{amount:Number(amount.value)}));make('p',tr('Chỉ góp tiền đã kiếm từ nghề và nhiệm vụ. Quỹ dùng nâng cấp và thuê mặt tiền; công trạng không chuyển cho người khác.','Only earned job and quest money can be contributed. The fund pays for upgrades and rent. Merit cannot be transferred.'),fund);
   if(['leader','deputy'].includes(m.role)){make('p',c.level===10?tr('Hội đã đạt cấp tối đa 10.','Your club has reached the maximum level 10.'):`${tr('Lên cấp cần','Next level requires')}: ${c.level*100} ${tr('điểm','points')} · ${c.level*10000} ${tr('quỹ','fund')} (${c.points} ${tr('điểm hiện có','current points')})`,fund);btn(fund,tr('Nâng cấp hội','Upgrade club'),()=>act('upgrade'),c.level>=10||c.points<c.level*100||c.fund<c.level*10000);for(const h of state.headquarters)btn(fund,`${tr('Thuê mặt tiền','Rent frontage')} ${placeName(h.point)} · ${h.price}/7 ${tr('ngày','days')}`,()=>act('rent',{front:h.id}),c.fund<h.price);}
   overview(c);
   const report=card(tr('Báo cáo hội','Report club'),true);const reason=field(report,tr('Có chuyện gì vậy?','What happened?'));btn(report,tr('Gửi báo cáo','Send report'),()=>act('report',{clubId:c.id,text:reason.value}));
   const labels={create:['Lập hội','Club created'],invite:['Mời bạn','Invitation'],accept:['Bạn vào hội','Member joined'],weekly:['Ghi công việc tuần','Weekly work'],buy:['Đổi đồ hội','Shop redemption'],equip:['Dùng đồ hội','Cosmetic equipped'],schedule:['Hẹn lịch','Event scheduled'],enter:['Vào hoạt động','Event joined'],settle:['Chốt kết quả','Results settled'],donate:['Góp quỹ','Donation'],upgrade:['Nâng cấp','Upgrade'],rent:['Thuê mặt tiền','Frontage rented'],transfer:['Trao quyền','Leadership transfer'],succession:['Tiếp quản hội','Leadership succession'],role:['Đổi chức vụ','Role changed'],kick:['Mời ra hội','Member removed'],leave:['Rời hội','Member left'],notice:['Đăng bảng tin','Notice posted'],profile:['Sửa giới thiệu','Profile updated'],season_trophy:['Nhận cúp mùa','Season trophy']};
   Object.assign(labels,{disband_prepare:['Bắt đầu xác nhận giải tán','Dissolution confirmation started'],disband_cancel:['Hủy giải tán','Dissolution cancelled'],disband:['Giải tán Hội','Club dissolved'],event_cancelled:['Hủy hoạt động vì giải tán Hội','Event cancelled due to dissolution']});
   for(const l of state.log.slice(0,30)){const who=id=>state.members.find(m=>m.account_id===id)?.display_name||id;make('p',`${new Date(l.created_at).toLocaleString(en?'en':'vi')} · ${(labels[l.action]||['Việc hội','Club activity'])[en?1:0]}${l.actor?' · '+who(l.actor):''}${l.detail?.target?' → '+who(l.detail.target):''}`,management);}
   container.append(more,management);
  } else if(tab==='headquarters') {
   headquarters(c);
  } else if(tab==='members') {
   make('p',`${tr('Mã tài khoản của bạn','Your account code')}: ${state.accountId}`);
   const rank={leader:['Hội trưởng','Leader'],deputy:['Hội phó','Deputy'],officer:['Cán sự','Officer'],member:['Hội viên','Member']};
   for(const member of state.members){const r=card(`${rank[member.role][en?1:0]} · ${member.online?tr('Đang ở phố','Online'):tr('Vắng','Offline')}`);make('p',member.display_name||member.account_id,r);
    if(m.role==='leader'&&member.account_id!==m.account_id){for(const role of ['member','officer','deputy'])btn(r,rank[role][en?1:0],()=>act('role',{target:member.account_id,role}));btn(r,tr('Trao quyền hội trưởng','Transfer leadership'),()=>confirmAction(tr('Trao quy\u1ec1n','Transfer leadership'),member.display_name||member.account_id,'transfer',{target:member.account_id}));}
    if(['leader','deputy'].includes(m.role)&&member.role!=='leader'&&member.account_id!==m.account_id&&(m.role==='leader'||member.role!=='deputy'))btn(r,tr('Mời ra hội','Remove member'),()=>confirmAction(tr('M\u1eddi ra h\u1ed9i','Remove member'),member.display_name||member.account_id,'kick',{target:member.account_id}));
   }
   if(m.role!=='member'){const r=card(tr('Rủ bạn','Invite a friend'));const target=field(r,tr('Mã tài khoản','Account ID'));btn(r,tr('Mời vào hội','Invite'),()=>act('invite',{target:target.value}));
    for(const req of state.requests.filter(x=>x.kind==='apply')){make('p',req.account_id,r);btn(r,tr('Duyệt vào','Approve'),()=>act('approve',{target:req.account_id}));btn(r,tr('Từ chối','Decline'),()=>act('reject',{target:req.account_id}));}
    const note=field(r,tr('Bảng tin hội','Club notice'));btn(r,tr('Đăng bảng tin','Post notice'),()=>act('notice',{text:note.value}));
   }
   btn(container,tr('Nhận quyền khi trưởng vắng 14 ngày','Succeed after 14 days of absence'),()=>act('succession'));
   if(m.role!=='leader')btn(container,tr('Rời hội','Leave club'),()=>confirmAction(tr('Rời hội','Leave club'),tr('Bạn giữ nguyên tiền, công trạng và đồ cá nhân.','You keep your money, merit and personal items.'),'leave'));
   else {
    make('p',tr('Trao quyền cho một hội viên trước khi rời Hội, hoặc giải tán Hội.','Transfer leadership before leaving, or dissolve the club.'));
    const description=tr('Giải tán sẽ cho mọi thành viên rời Hội, trả trụ sở, hủy các buổi chưa chốt có Hội tổ chức hoặc giao hữu. Quỹ được lưu trữ, không chia hay hoàn lại; kho đồ cá nhân, công trạng, phần thưởng đã nhận và lịch sử được giữ. Không thể hoàn tác.','Dissolving removes all members, releases the headquarters and cancels unfinished events hosted by or friendly with this club. Funds are archived without distribution or refunds. Personal items, merit, earned rewards and history are kept. This cannot be undone.');
    const challenge=state.dissolution;
    if(challenge){
     const r=card(tr('Bước 2: xác nhận giải tán','Step 2: confirm dissolution'));make('p',description,r);
     const name=field(r,tr('Nhập đúng tên Hội','Enter the exact club name'));name.autocomplete='off';
     const wait=make('p','',r);wait.role='status';
     const yes=btn(r,tr('Giải tán vĩnh viễn','Dissolve permanently'),()=>act('disband',{token:challenge.token,name:name.value}),true);yes.classList.add('danger');
     const update=()=>{const time=state.serverAt+performance.now()-receivedAt,left=Math.max(0,Math.ceil((Date.parse(challenge.ready_at)-time)/1000)),expired=time>=Date.parse(challenge.expires_at);wait.textContent=expired?tr('Xác nhận hết hạn.','Confirmation expired.'):left?tr(`Chờ ${left} giây.`,`Wait ${left} seconds.`):tr('Có thể xác nhận.','Ready to confirm.');yes.disabled=!!pending||expired||left>0||name.value!==c.name;};
     name.oninput=update;update();confirmTimer=setInterval(update,250);
     btn(r,tr('Hủy giải tán','Cancel dissolution'),()=>act('disband_cancel'));
    }else btn(container,tr('Giải tán Hội','Dissolve club'),()=>confirmAction(tr('Bước 1: giải tán Hội','Step 1: dissolve club'),description,'disband_prepare')).classList.add('danger');
   }
  } else if(tab==='shop') {
   for(const item of CLUB_ITEMS){const r=card(item[en?'en':'vi']);const img=make('img','',r);img.src=new URL('../assets/uikit/art/'+({shirt:'club-shirt',flag:'club-flag',frame:'club-frame',title:'title-badge',headquarters:'map-club'}[item.art]||'club-flag')+'-128.webp',import.meta.url);img.width=img.height=64;img.alt='';img.loading='lazy';make('p',`${item.cost} ${tr('công trạng','merit')} · ${tr('Cấp hội','Club level')} ${item.level}`,r);make('p',tr('Gắn tài khoản, không trao đổi.','Bound to your account. No trading.'),r);
    const owned=state.items.some(x=>x.item_id===item.id);btn(r,owned?tr('Đã có','Owned'):tr('Đổi đồ','Redeem'),()=>act('buy',{item:item.id}),owned||c.level<item.level||state.merit<item.cost);
    if(owned){btn(r,tr('Dùng đồ này','Use this item'),()=>act('equip',{item:item.id}));if(item.id==='salute')btn(r,tr('Chào anh em','Salute your club'),()=>ctx.net?.social?.emote?.(2));}
   }
   for(const item of state.items.filter(x=>!CLUB_ITEMS.some(c=>c.id===x.item_id))){const r=card(clubItemLabel(item.item_id,en));make('p',tr('Phần thưởng gắn tài khoản.','Account-bound reward.'),r);btn(r,tr('Dùng đồ này','Use this item'),()=>act('equip',{item:item.item_id}));}
  } else if(tab==='events') {
   if(m.role!=='member'){
    const r=card(tr('Hẹn anh em','Plan a gathering')),activity=select(r,tr('Hoạt động','Activity'),CLUB_ACTIVITIES.map(x=>[x.id,x[en?'en':'vi']]));
    const start=field(r,tr('Giờ hẹn (giờ máy của bạn)','Start (your local time)'),'datetime-local'),ranked=field(r,tr('Tính xếp hạng (cần liên kết)','Ranked (linked account required)'),'checkbox');
    start.step='1';
    const rankedKinds=['race','relay','treasure','contest','quiz','reputation'];
    const updateRanked=()=>{ranked.disabled=!rankedKinds.includes(activity.value);if(ranked.disabled)ranked.checked=false;};activity.addEventListener('change',updateRanked);updateRanked();
    const opponent=select(r,tr('Hội giao hữu','Friendly opponent'),[['',tr('Chọn hội khi giao hữu','Choose for a friendly')],...state.clubs.filter(x=>x.id!==c.id).map(x=>[x.id,x.name])]);
    btn(r,tr('Đặt lịch','Schedule'),()=>{const at=new Date(start.value).getTime(),now=state.serverAt+performance.now()-receivedAt;if(!Number.isFinite(at)||at<now||at>now+14*86400000){status(errors.bad_schedule[en?1:0]);return;}act('schedule',{activity:activity.value,startsAt:new Date(at).toISOString(),ranked:ranked.checked,...(activity.value==='friendly'&&opponent.value?{opponent:opponent.value}:{})});});
   }
   make('p',tr('Không va chạm gây thiệt hại. Tiếp sức kéo dài 20 phút. Đến điểm hẹn rồi xác nhận từng chặng.','No damaging collisions. Relay lasts 20 minutes. Reach each checkpoint and confirm.'));
   for(const ev of state.events){const a=CLUB_ACTIVITIES.find(x=>x.id===ev.kind),r=card(a?.[en?'en':'vi']||ev.kind);make('p',new Date(ev.starts_at).toLocaleString(en?'en':'vi'),r);
    const now=state.serverAt+performance.now()-receivedAt,started=now>=Date.parse(ev.starts_at),ended=now>=Date.parse(ev.ends_at),active=started&&!ended&&!ev.settled&&!ev.cancelled_at;make('p',ev.cancelled_at?tr('Đã hủy vì Hội giải tán','Cancelled because a club dissolved'):ev.settled?tr('Đã chốt kết quả','Settled'):ended?tr('Đã kết thúc','Ended'):started?tr('Đang diễn ra','In progress'):tr('Sắp diễn ra','Upcoming'),r);
    const own=state.entries?.find(x=>x.event_id===ev.id),route=ev.kind==='race'?['station','opera','quanhoa','station']:ev.kind==='music'?['opera','opera','opera']:CLUB_CLUES.map(x=>x.point),next=own?.progress?.next??0;
    if(own&&ev.kind==='contest')make('p',own.finished?tr('Đã nộp ảnh dự thi.','Your photo has been submitted.'):tr('Chọn ảnh đã chụp để dự thi nhé.','Choose a saved photo for your entry.'),r);
    if(own&&ev.kind!=='contest'){make('p',`${tr('Chặng đã qua','Checkpoints passed')}: ${next}${ev.kind==='relay'?'':`/${route.length}`}`,r);const target=route[ev.kind==='relay'?next%route.length:next],names={station:['Ga Hải Phòng','Ga Hải Phòng'],opera:['Nhà hát','Nhà hát lớn'],quanhoa:['Quán Hoa','Quán hoa']};if(target){make('p',ev.kind==='treasure'?CLUB_CLUES[next]?.[en?'en':'vi']:`${tr('Điểm tiếp theo','Next stop')}: ${names[target][en?1:0]}`,r);if(ctx.openApp)btn(r,tr('Mở bản đồ','Open map'),()=>ctx.openApp('maps',{landmarkId:target}));}}
    btn(r,ev.kind==='music'?tr('Tham gia ở Nhà hát','Join at Nhà hát lớn'):tr('Tham gia ở Ga Hải Phòng','Join at Ga Hải Phòng'),()=>act('enter',{eventId:ev.id}),!active||own?.finished&&ev.kind!=='relay');
    if(ev.kind!=='contest')make('p',ev.kind==='music'?tr('Nhà hát → Nhà hát → Nhà hát','Nhà hát lớn → Nhà hát lớn → Nhà hát lớn'):ev.kind==='race'?tr('Ga → Nhà hát → Quán Hoa → Ga','Ga Hải Phòng → Nhà hát lớn → Quán hoa → Ga Hải Phòng'):CLUB_CLUES.map(x=>x[en?'en':'vi']).join(' → '),r);
    if(ev.kind==='quiz'){const answer=select(r,tr('Đáp án','Answer'),[['station',tr('Ga','Ga Hải Phòng')],['opera',tr('Nhà hát','Nhà hát lớn')],['quanhoa',tr('Quán Hoa','Quán hoa')]]);btn(r,tr('Trả lời','Answer'),()=>act('step',{eventId:ev.id,answer:answer.value}),!active||!own||own.finished);}
    else if(ev.kind!=='contest')btn(r,own?.finished&&ev.kind!=='relay'?tr('Đã xong','Completed'):tr('Xác nhận chặng','Confirm checkpoint'),()=>act('step',{eventId:ev.id}),!active||!own||own.finished&&ev.kind!=='relay');
    if(ev.kind==='contest'){
     const image=select(r,tr('Ảnh đã chụp trong game','In-game photos'),[['',tr('Chọn ảnh của bạn','Choose your photo')]]);
     btn(r,tr('Tải ảnh đã chụp','Load saved photos'),async()=>{try{const photos=await ctx.net?.platform?.('photos');if(!photos?.ok)throw Error();if(disposed||!image.isConnected)return;image.replaceChildren();for(const photo of photos.data){const option=document.createElement('option');option.value=photo.id;option.textContent=new Date(photo.created_at).toLocaleString(en?'en-GB':'vi-VN');image.append(option);}if(!photos.data.length)status(tr('Chụp và lưu ảnh trong Hồ sơ trước nhé.','Take and save a photo in your Profile first.'));}catch{status(errors.photo_unavailable[en?1:0]);}});
     btn(r,tr('Nộp ảnh','Submit photo'),()=>image.value?act('submit',{eventId:ev.id,photoId:image.value}):status(tr('Chọn ảnh của bạn trước nhé.','Choose your photo first.')),!active||!own||own.finished);
    }
    if(ev.kind==='contest'){const gallery=make('section','',r);btn(r,tr('Xem ảnh dự thi','View entries'),async()=>{try{const response=await ctx.net?.clubGallery?.(ev.id);if(!response?.ok){status(errors.photo_unavailable[en?1:0]);return;}if(disposed)return;gallery.replaceChildren();for(const photo of response.gallery){const row=make('article','',gallery);row.className='pc-card';make('p',`${photo.name||tr('Hội viên','Member')} · ${photo.score}`,row);const img=make('img','',row);img.alt=tr('Ảnh dự thi trong game','In-game contest photo');img.loading='lazy';img.width=128;img.height=96;
      if(photo.asset&&/^photo\/[0-9a-f-]{36}$/i.test(photo.asset)){const blob=await ctx.net?.platformAsset?.(photo.asset);if(disposed||!img.isConnected)continue;if(blob){const url=URL.createObjectURL(blob);img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;}}
      else img.src=photo.url;
      btn(row,tr('Bình chọn','Vote'),()=>act('vote',{eventId:ev.id,target:photo.accountId}),!active||photo.accountId===state.accountId);}}catch{status(errors.photo_unavailable[en?1:0]);}});}
    btn(r,tr('Chốt kết quả khi hết giờ','Settle after closing'),()=>act('settle',{eventId:ev.id}),!ended||ev.settled||!!ev.cancelled_at);
   }
  } else if(tab==='tournaments') {
   renderClubTournaments({state,ctx,en,make,card,field,select,btn,act,status});
  } else if(cupsEnabled&&tab==='cups') {renderCups();} else if(tab==='ranking') {if(cupsEnabled)renderCups();
   make('h3',`${tr('Mùa','Season')} ${state.season} · ${tr('2 tuần','2 weeks')}`);make('p',tr('Tiến độ của bạn được giữ khi chuyển sang bản chính thức. Phần thưởng mùa gồm cúp đặt ở trụ sở và danh hiệu.','Your progress carries over to the full release. Season rewards include a trophy for your headquarters and a title.'));
   for(const [i,r]of state.ranking.entries()){const e=card(`${i+1}. ${r.name}`);emblem(r.badge,e);make('p',`${r.score} ${tr('điểm','points')}`,e);}
  } else if(tab==='chat') {
   make('p',tr('Trò chuyện trong Hội nhé. Tin nhắn tự mất sau 10 phút.','Chat with your club here. Messages disappear after 10 minutes.'));
   for(const message of state.messages||[])make('p',message.text);
   const message=field(container,tr('Nhắn anh em','Message your club'));message.maxLength=240;btn(container,tr('Gửi','Send'),()=>act('chat',{text:message.value}));btn(container,tr('Vào mic hội','Join club voice'),()=>act('mic'));
  }
 }
 refresh();timer=setInterval(()=>{if(!pending){if(cupsEnabled&&['cups','ranking'].includes(tab))cupsTab?.refresh();refresh(true);}},15000);
 return ()=>{disposed=true;cupsTab?.dispose();clearInterval(timer);clearInterval(confirmTimer);container.removeEventListener('keydown',stop);container.removeEventListener('input',keepDraft);container.removeEventListener('change',keepDraft);container.replaceChildren();container.classList.remove(...addedClasses);};
}
let phoneDispose;
export const clubPhoneApp={id:'club',title:{vi:'Hội',en:'Club'},icon:'club',order:60,solo:false,badge:()=>clubBadgeCount||null,
 mount(container,ctx,params){clubBadgeCount=0;phoneDispose?.();phoneDispose=mountClub(container,ctx,params);},unmount(){phoneDispose?.();phoneDispose=null;}};
export function registerClubPhone(registerPhoneApp){registerPhoneApp(clubPhoneApp);}
export function initClubs(ctx){
 if(!ctx.net)return ()=>{};
 stylesheet();let dispose,dialog,world=ctx.scene?createClubWorld(ctx):null,inflight=false;
 let contactMembers=[];
 ctx.club={members:()=>contactMembers};
 const decor=createClubDecorations(ctx);ctx.clubDecorations=decor;const notices=document.createElement('div');notices.className='pc-kit';document.body.append(notices);
 let concertState=null,receivedAt=0;
 const concertOff=on('frame',()=>{if(!concertState)return;const time=concertState.serverAt+performance.now()-receivedAt;const event=concertState.events.find(e=>!e.cancelled_at&&e.kind==='music'&&Date.parse(e.starts_at)<=time&&Date.parse(e.ends_at)>time&&concertState.entries?.some(x=>x.event_id===e.id));const p=ctx.pState?.pos,opera=concertState.headquarters.find(h=>h.point==='opera');if(event&&p&&opera&&Math.hypot(p.x-opera.x,p.z-opera.z)<150)ctx.audio?.clubMusic?.(time);});
 const sync=async()=>{b.hidden=!ctx.net?.online;if(!ctx.net?.online){contactMembers=[];ctx.interior?.setClubPlaces?.([]);}if(inflight||!ctx.net?.online)return;inflight=true;try{const s=await ctx.net.club();if(s.ok){contactMembers=(s.members||[]).map(m=>({...m,id:m.account_id,name:m.display_name||m.account_id}));remind(s,ctx,notices,lang==='en');concertState=s;receivedAt=performance.now();await world?.apply(s);ctx.player?.setClubUniform?.(s.loadout?.find(x=>x.slot==='uniform')?.badge??null);ctx.net.ra?.()?.clubLooks?.(s.uniforms||[]);decor.set(s.loadout);
    // The frontage catalog is authoritative for the door coordinates. Keep
    // every leased HQ visible as an entrance; the server still enforces
    // membership or a live invitation when the door is used.
    const leased=(s.leasedClubs??s.clubs??[]).filter(c=>c.headquarters&&Date.parse(c.lease_until)>s.serverAt).slice(0,3);
    ctx.interior?.setClubPlaces?.(leased.map(c=>clubInteriorPlace(c,s.headquarters?.find(h=>h.id===c.headquarters))).filter(Boolean));
   }}catch{/* A transient sync failure is retried by the next timer. */}finally{inflight=false;}};
 const b=document.createElement('button');b.className='pc-kit pc-btn';b.textContent=lang==='en'?'Club':'Hội';b.id='clubButton';b.prepend(icon('club'));
 (document.getElementById('topRight')||document.body).append(b);
 const worldTimer=setInterval(sync,30000);sync();
 b.onclick=()=>{ctx.releaseKeys?.();const d=document.createElement('dialog');dialog=d;const unregister=registerModal({isOpen:()=>d.open,close:()=>d.close(),blocking:true});d.className='pc-kit pc-dialog club-dialog';d.setAttribute('aria-label',lang==='en'?'Club':'Hội');const close=document.createElement('button');close.className='pc-btn';close.textContent=lang==='en'?'Close':'Đóng';close.onclick=()=>d.close();d.append(close);const app=document.createElement('section');d.append(app);document.body.append(d);dispose=mountClub(app,{...ctx,lang});d.addEventListener('keydown',e=>e.stopPropagation());d.onclose=()=>{unregister();dispose?.();d.remove();dialog=null;b.focus();};openDialog(d,b);};
 // D15 can call registerClubPhone from its bootstrap when its registry is merged.
 return ()=>{clearInterval(worldTimer);dialog?.close();concertOff();world?.dispose();decor.dispose();dispose?.();notices.remove();b.remove();};
}
