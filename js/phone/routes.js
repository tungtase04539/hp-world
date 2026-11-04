// The public launcher is stable; legacy controllers remain independently mountable.
export const PHONE_APPS = Object.freeze([
  ['maps','Bản đồ','Map','map','teal'],
  ['quests','Nhiệm vụ','Quests','flag','accent'],
  ['messages','Tin nhắn','Messages','messages','green'],
  ['friends','Bạn bè','Friends','friends','sun'],
  ['wallet','Ví & cửa hàng','Wallet & shop','wallet','sun'],
  ['tour-stamps','Sổ tem','Stamp book','stamp','accent'],
  ['talents','Thiên phú','Talents','talent','teal'],
  ['club','Hội','Club','club','green'],
  ['home','Nhà','Home','home','accent'],
  ['quan','Quán','Food stall','quan','sun'],
  ['activities','Hoạt động','Activities','activities','green'],
  ['photo','Máy ảnh','Camera','camera','teal'],
  ['settings','Cài đặt','Settings','settings','teal'],
  ['guide','Cẩm nang','Guide','guide','accent'],
  ['wardrobe','Tủ đồ','Wardrobe','wardrobe','teal'],
].map(([id,vi,en,icon,tint])=>Object.freeze({id,title:{vi,en},icon,tint,system:id==='settings'||id==='guide'})));

export const PHONE_REDIRECTS = Object.freeze({
  maps:['maps'], map:['maps'], quests:['quests'], story:['quests','tour'],
  'resident-guide':['quests','resident'],
  messages:['messages'], 'story-messages':['messages','story'], calls:['messages','calls'],
  contacts:['friends','contacts'], community:['friends','together'],
  'resident-social':['friends','classmates'], groups:['friends','groups'], friends:['friends'],
  wallet:['wallet'], 'tour-stamps':['tour-stamps'], talents:['talents'], club:['club'],
  home:['home'], quan:['quan'], activities:['activities'], 'thu-vui':['activities'], photo:['photo'],
  settings:['settings'], guide:['guide'], wardrobe:['wardrobe'],
});

export const PHONE_GROUPS = Object.freeze({
  quests:[['quests','tour','Chuyến làm quen','City tour'],['resident-guide','resident','Cư dân mới','New resident']],
  messages:[['story-messages','story','Tin nhắn','Messages'],['messages','mail','Thư quà','Gift mail',false],['calls','calls','Cuộc gọi','Calls',false]],
  friends:[['contacts','contacts','Danh bạ','Contacts'],['community','together','Chơi cùng','Together',false],['resident-social','classmates','Đồng khoá','Classmates',false],['groups','groups','Nhóm','Groups',false]],
});

export function resolvePhoneRoute(id, params) {
  const [target,tab]=PHONE_REDIRECTS[id]||[id];
  return {id:target, sourceId:id, params:{...params,...(id==='thu-vui'?{activity:'thu-vui'}:{}),...(tab?{tab:params?.tab||tab}:{})}};
}

export function phoneRouteController(route, controllers, isSolo) {
  const allowed=id=>controllers.has(id)&&(!isSolo||controllers.get(id).solo===true);
  const group=PHONE_GROUPS[route.id];
  if(!group)return allowed(route.id)?{app:controllers.get(route.id),tabs:[]}:null;
  const requested=group.find(([id,tab])=>route.params.tab?tab===route.params.tab:id===route.sourceId&&route.sourceId!==route.id);
  if(isSolo&&requested?.[4]===false)return null;
  // App owners can replace the compatibility tabs with their own complete view.
  // A legacy online-only surface must not become a solo entry through a merge.
  if(route.sourceId!==route.id&&group.some(([id])=>id===route.sourceId)&&controllers.has(route.sourceId)&&!allowed(route.sourceId))return null;
  if(controllers.get(route.id)?.unified===true&&allowed(route.id))return {app:controllers.get(route.id),tabs:[]};
  const tabs=group.filter(([id])=>allowed(id));
  const explicit=route.params.tab;
  const selected=tabs.find(([,tab])=>tab===explicit)||(explicit?null:tabs.find(([id])=>id===route.sourceId)||tabs[0]);
  if(!selected)return null;
  return {app:controllers.get(selected[0]),tabs,tab:selected[1]};
}
