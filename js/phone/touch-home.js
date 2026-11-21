import {icon} from '../ui3/icon.js';
import {tr} from './social-ui.js';
import {TOUCH_TABS,touchTabFor} from './touch-tabs.js';
import {PHONE_APPS,resolvePhoneRoute,phoneRouteController} from './routes.js';
import {renderStreetNews,touchNewsRows} from './street_news.js';

const shortcuts={
  chat:{target:'btnChat',title:{vi:'Trò chuyện',en:'Chat'},icon:'messages'},
  feedback:{target:'demoFeedbackButton',title:{vi:'Góp ý',en:'Feedback'},icon:'lightbulb',tint:'sun'},
};
const walletPages={
  wheel:{title:{vi:'Vòng quay chủ đề',en:'Theme wheel'},icon:'wheel',tint:'accent'},
  garage:{title:{vi:'Gara',en:'Garage'},icon:'motorcycle',tint:'teal'},
};
const news={id:'street_news',title:{vi:'Tin phố',en:'Street news'},icon:'calendar',solo:true,
  mount(host,ctx){
    const rows=ctx.game?.v2StreetNews?.rows?.(3)||[];
    const body=node('div');host.append(body);
    if(!rows.length){body.append(node('p','phoneMuted',tr(ctx,'Chưa có sự kiện đang diễn ra.','No events are taking place.')));return;}
    touchNewsRows(rows,ctx.lang).then(news=>{
      if(!body.isConnected)return;
      if(!news.length)throw Error('phone_news_copy');
      renderStreetNews(body,news,{lang:ctx.lang,onDirections:p=>ctx.game.v2StreetNews.directions(p)});
    }).catch(()=>{if(body.isConnected)body.append(node('p','phoneMuted',tr(ctx,'Chưa tải được tin phố.','Could not load street news.')));});
  },
};
function node(tag,cls,text){
  const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;
}
function button(cls,action){
  const b=node('button',cls);b.type='button';b.onclick=action;return b;
}
export function touchShortcut(id){return Object.hasOwn(shortcuts,id)?shortcuts[id].target:null;}
export function touchRouteController(route,apps,isSolo){
  if(route.id===news.id)return {app:news,tabs:[]};
  return phoneRouteController(route,apps,isSolo);
}
export function touchEntries(tab,apps,isSolo,lookup=id=>document.getElementById(id)){
  const ids=new Set(TOUCH_TABS.find(t=>t.id===tab).apps);
  // Runtime additions (including future registered apps) retain a launcher.
  for(const id of apps.keys())if(tab==='more'&&touchTabFor(id)==='more')ids.add(id);
  const rows=[];
  for(const id of ids){
    if(Object.hasOwn(walletPages,id)){
      if(apps.has('wallet'))rows.push({id,...walletPages[id],locked:isSolo});
      continue;
    }
    const shortcut=shortcuts[id];
    if(shortcut){
      const control=lookup(shortcut.target);
      rows.push({id,...shortcut,locked:!control||!!control.disabled});
      continue;
    }
    const route=resolvePhoneRoute(id),online=touchRouteController(route,apps,false);
    if(!online)continue;
    const meta=PHONE_APPS.find(app=>app.id===id)||apps.get(id)||online.app;
    const title=id==='calls'?{vi:'Cuộc gọi',en:'Calls'}:id==='quests'||id==='tour-stamps'?online.app.title:meta.title;
    rows.push({id,title,icon:meta.icon,
      tint:meta.tint||meta.accent||'teal',locked:isSolo&&!touchRouteController(route,apps,true)});
  }
  return rows;
}

export function makeTouchTabs(select){
  const nav=node('nav','phoneSections');nav.setAttribute('role','tablist');
  const buttons=TOUCH_TABS.map(({id,icon:glyph},index)=>{
    const b=button('phoneSection',()=>select(id));b.id='phone-section-'+id;b.dataset.section=id;b.setAttribute('role','tab');
    const pill=node('span','phoneSectionIcon');pill.append(icon(glyph));const badge=node('b','phoneBadge');badge.setAttribute('aria-hidden','true');pill.append(badge);
    b.append(pill,node('span'));b.onkeydown=e=>{
      const target={ArrowLeft:(index+3)%4,ArrowRight:(index+1)%4,Home:0,End:3}[e.key];
      if(target===undefined)return;e.preventDefault();e.stopPropagation();buttons[target].click();buttons[target].focus();
    };nav.append(b);return b;
  });
  function update(tab,ctx,badges,panel){
    nav.setAttribute('aria-label',tr(ctx,'Các mục điện thoại','Phone sections'));
    TOUCH_TABS.forEach(({id,title},i)=>{
      const b=buttons[i],selected=id===tab,count=badges(id);
      b.lastElementChild.textContent=title[ctx.lang];
      b.setAttribute('aria-selected',String(selected));b.setAttribute('aria-controls',panel.id);b.tabIndex=selected?0:-1;
      const badge=b.querySelector('.phoneBadge');badge.hidden=!count;badge.textContent=count?String(Math.min(99,count)):'';
      b.setAttribute('aria-label',title[ctx.lang]+(count?' · '+count:''));
    });
  }
  return {nav,update};
}

export function updateObjectiveCard(card,ctx){
  const copy=card.firstChild,source=document.querySelector('.hud-objective-open');
  const content=[];
  // The HUD owns localization and formatting of the current live objective.
  // Clone its rendered copy only. Its controls stay in the city.
  if(source)for(const child of source.querySelectorAll(':scope > strong, :scope > span:not(.lean-guide), :scope > small')){
    const item=child.cloneNode(true);item.querySelector('.u3-pc-stamp-count')?.remove();content.push(item);
  }
  else content.push(node('strong','',tr(ctx,'Khám phá phố Cảng','Explore the port city')));
  if(copy.children.length!==content.length||content.some((n,i)=>!n.isEqualNode?.(copy.children[i])))copy.replaceChildren(...content);
  card.lastElementChild.onclick=()=>{
    const destination=ctx.objective.destination||ctx.game?.hudObjectiveTarget;
    ctx.open('maps',destination?{destination}:undefined);
  };
}
function objectiveCard(ctx){
  const card=node('article','phoneTouchGoal'),go=button('phoneTouchDirections');
  go.append(icon('navigate',{size:18}),node('span','',tr(ctx,'Chỉ đường','Directions')));
  card.append(node('div'),go);updateObjectiveCard(card,ctx);return card;
}

let mapRenderer,loadingMap;
export function updateTouchMap(canvas){
  if(!canvas?.isConnected)return;
  if(mapRenderer){mapRenderer(canvas);return;}
  loadingMap??=import('./touch-map.js').then(({drawPreview})=>mapRenderer=drawPreview).catch(()=>null);
  loadingMap.then(draw=>{if(draw&&canvas.isConnected)draw(canvas);});
}
function mapPreview(host,ctx){
  const wrap=node('div','phoneMapPreview'),open=button('phonePreviewMap',()=>ctx.open('maps'));
  open.dataset.app='maps';open.dataset.coach='app.maps';open.setAttribute('aria-label',tr(ctx,'Mở bản đồ','Open map'));
  const canvas=node('canvas');canvas.width=640;canvas.height=290;canvas.setAttribute('aria-hidden','true');
  open.append(canvas,node('span','phoneLocationDot'),node('span','phonePreviewCaption',tr(ctx,'Bạn ở đây','You are here')));
  const controls=node('div','phonePreviewControls');
  for(const [control,glyph,label] of [['map2Locate','locate',tr(ctx,'Về chỗ tôi','My location')],['map2LayerButton','layers',tr(ctx,'Lớp bản đồ','Map layers')]]){
    const launch=button('',()=>{if(ctx.open('maps'))document.getElementById(control)?.click();});
    launch.setAttribute('aria-label',label);launch.append(icon(glyph));controls.append(launch);
  }
  wrap.append(open,controls);host.append(wrap,objectiveCard(ctx));
  updateTouchMap(canvas);
}

export function renderTouchHome(host,ctx){
  const {tab,apps,open}=ctx,entries=touchEntries(tab,apps,ctx.solo);
  const scroll=host.scrollTop,focus=host.contains(document.activeElement)?document.activeElement.dataset.app:null;
  host.replaceChildren();host.setAttribute('role','tabpanel');host.setAttribute('aria-labelledby','phone-section-'+tab);
  if(tab==='map'&&entries.length)mapPreview(host,ctx);
  else{
    if(tab==='quest'){
      const card=objectiveCard(ctx);card.classList.add('phoneQuestGoal');host.append(card);
      if(entries.some(entry=>entry.id==='quests')){
        const choices=node('div','phoneContactLinks');
        for(const [id,label] of [['tour',tr(ctx,'Chuyến làm quen','City tour')],['daily',tr(ctx,'Hằng ngày','Daily')],['optional',tr(ctx,'Tuỳ chọn','Optional')]]){
          const choice=button('phoneEntry',()=>open('quests',{tab:id}));choice.textContent=label;choices.append(choice);
        }
        host.append(choices);
      }
    }
    const menu=node('div',tab==='more'?'phoneMoreGrid':tab==='contact'?'phoneContactLinks':'phoneQuestList');
    const otherContacts=node('div','phoneQuestList');
    for(const entry of entries){
      const b=button('phoneEntry',()=>open(entry.id));
      b.dataset.app=entry.id;b.dataset.coach='app.'+entry.id;b.disabled=entry.locked;
      const well=node('span','phoneWell phoneTint-'+(entry.tint||'teal'));
      const glyph=entry.icon;
      well.append(glyph?.cloneNode?glyph.cloneNode(true):icon(typeof glyph==='string'&&!glyph.includes('/')?glyph:'guide',{size:22}));
      b.append(well,node('span','phoneEntryName',entry.title[ctx.lang]||entry.title.vi));
      if(entry.locked){const tag=node('small','phoneLock');tag.append(icon('lock',{size:14}),node('span','',tr(ctx,'Cần trực tuyến','Online only')));b.append(tag);}
      else if(tab==='quest')b.append(icon('chevron-right',{size:18}));
      if(tab==='contact'&&!['contacts','messages','friends'].includes(entry.id))otherContacts.append(b);else menu.append(b);
    }
    host.append(menu);
    if(tab==='contact'&&apps.get('friends')?.preview){
      const directory=node('div','phoneContactPreview');host.append(directory);
      apps.get('friends').preview(directory,ctx);
    }
    if(otherContacts.childElementCount)host.append(otherContacts);
  }
  // Notices remain actionable on the section that owns the destination.
  for(const n of ctx.notices.filter(n=>!n.read&&touchTabFor(n.app)===tab).slice(0,3)){
    const b=button('phoneNotice phoneGlass',()=>{n.read=true;if(n.action)n.action();else if(n.app)open(n.app);ctx.refresh();});
    b.append(icon('bell',{size:20}),n.copy.cloneNode(true));host.append(b);
  }
  host.scrollTop=scroll;
  if(focus)[...host.querySelectorAll('[data-app]')].find(b=>b.dataset.app===focus)?.focus({preventScroll:true});
}
