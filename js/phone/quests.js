import { icon } from '../ui3/icon.js';
import { quests, discoveredCount, PLAY_LANDMARKS } from '../quests.js';
import { LANDMARKS } from '../landmarks.js';
import { NPC_DATA } from '../npcs.js';
import { setDestination } from '../map2/index.js';
import { experienceSpots, experienceTried } from '../discover.js';
import { QUEST_TABS, questTab, inQuestTab } from './quest-model.js';

let lastTab='tour';
const el=(host,tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;host.append(n);return n;};
const button=(host,label,run,glyph='navigate')=>{const b=el(host,'button',label,'u3-button u3-button-compact u3-button-secondary');b.type='button';b.prepend(icon(glyph,{size:18}));b.onclick=run;return b;};
export function mountQuests(host,ctx,params={}) {
  if(params.tab==='resident')params={...params,section:'resident'};
  if(!document.getElementById('u3-quests-css')){const link=document.createElement('link');link.id='u3-quests-css';link.rel='stylesheet';link.href=new URL('../../css/phone-quests.css',import.meta.url).href;document.head.append(link);}
  const tr=(vi,en)=>ctx.lang==='en'?en:vi, text=v=>v?.[ctx.lang]||v?.vi||'', game=ctx.game;
  ctx.shell?.setAction?.({icon:'guide',label:tr('Cẩm nang','Guide'),onClick:()=>ctx.openApp('guide',{section:'quests'})});
  host.replaceChildren();const root=el(host,'section',null,'u3-quests');let tab=Object.keys(params).length?questTab(params):lastTab,timer,disposed=false,tourHost;
  ctx.shell?.setBackHandler(()=>{const opened=[...root.querySelectorAll('details')].filter(d=>d.open).at(-1);if(!opened)return false;opened.open=false;opened.querySelector('summary')?.focus();return true;});
  const tabs=el(root,'div',null,'u3-quest-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',tr('Loại nhiệm vụ','Quest category'));
  const panel=el(root,'div',null,'u3-quest-content');panel.id='u3-quest-content';panel.setAttribute('role','tabpanel');
  const labels=[tr('Chuyến làm quen','City tour'),tr('Hằng ngày','Daily'),tr('Tuỳ chọn','Optional')];
  QUEST_TABS.forEach((id,i)=>{const b=el(tabs,'button',labels[i]);b.type='button';b.id='u3-quest-tab-'+id;b.dataset.tab=id;b.setAttribute('role','tab');b.setAttribute('aria-controls',panel.id);b.onclick=()=>{game?.unmountStory?.();tab=id;lastTab=id;render();};b.onkeydown=e=>{let next;if(e.key==='ArrowRight')next=(i+1)%3;if(e.key==='ArrowLeft')next=(i+2)%3;if(e.key==='Home')next=0;if(e.key==='End')next=2;if(next!==undefined){e.preventDefault();tabs.children[next].click();tabs.children[next].focus();}};});
  const go=(target,label)=>{if(!target)return;setDestination({...target,label});ctx.openApp('maps');};
  const position=()=>game?.pState?.pos||{x:0,z:0};
  const nearest=points=>points.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)).sort((a,b)=>Math.hypot(a.x-position().x,a.z-position().z)-Math.hypot(b.x-position().x,b.z-position().z))[0];
  function row(title,subtitle,target,glyph='flag',action,actionLabel,parent=panel){const match=/^(\d+)\/(\d+)$/.exec(subtitle||''),done=!!match&&Number(match[1])>=Number(match[2]);const r=el(parent,parent.tagName==='UL'?'li':'article',null,'u3-quest-row'+(done?' is-done':''));const well=el(r,'span',null,'u3-quest-well u3-quest-well-'+glyph);well.append(icon(done?'check':glyph));const body=el(r,'div',null,'u3-quest-row-text');el(body,'strong',title);if(subtitle){const meta=el(body,'small',subtitle);if(match){const meter=document.createElement('progress');meter.max=Number(match[2]);meter.value=Number(match[1]);meter.setAttribute('aria-label',title);body.insertBefore(meter,meta);}}if(done)r.setAttribute('aria-label',title+' · '+tr('đã xong','complete'));else if(action||target){const b=button(r,actionLabel||tr('Chỉ đường','Directions'),action||(()=>go(target,title)));b.setAttribute('aria-label',actionLabel?title+' · '+actionLabel:tr('Chỉ đường tới ','Directions to ')+title);}return r;}
  function story(){const detail=el(panel,'details',null,'u3-quest-scenes');detail.open=!!params.story;const summary=el(detail,'summary',null,'u3-quest-story-link'),words=el(summary,'span'),snapshot=game?.questPhoneData?.(),current=snapshot?.catalog?.find(q=>snapshot.progress?.some(p=>p.questId===q.id&&p.status==='active'));el(words,'small',tr('Truyện thành phố','City stories'));el(words,'strong',current?text(current.title):tr('Chọn cảnh trong phố','Choose a city story'));summary.append(icon('chevron-down',{size:18}));const body=el(detail,'div',null,'u3-quest-story');
    const mount=()=>{if(disposed||!body.isConnected)return;if(game?.mountStory)game.mountStory(body,{tab});else{body.textContent=tr('Đang mở truyện…','Opening the story…');timer=setTimeout(mount,250);}};mount();}
  async function tour(){
    tourHost.replaceChildren();const progress=el(tourHost,'section',null,'u3-tour-progress');
    const count=el(progress,'strong',tr('Đang mở sổ tem…','Opening stamp book…'));
    try{
      const response=await fetch('content/tour/stamps.json');if(!response.ok)throw Error('catalog');
      const catalog=await response.json(),owned=await game?.readTourStamps?.()||[];
      if(disposed||!progress.isConnected)return;
      const stops=[...catalog.stamps].sort((a,b)=>a.displayOrder-b.displayOrder),next=stops.find(s=>!owned.includes(s.id));
      count.textContent=`${owned.length}/${stops.length} ${tr('tem','stamps')}`;
      const segments=el(progress,'div',null,'u3-tour-segments');segments.setAttribute('role','img');segments.setAttribute('aria-label',count.textContent);
      for(const s of stops)el(segments,'span',null,owned.includes(s.id)?'is-done':next===s?'is-current':'');
      const hero=el(progress,'article',null,'u3-tour-hero');
      const banner=el(hero,'div',null,'u3-tour-banner');
      el(banner,'span',next?tr('Đang tới','Next stop'):tr('Đã hoàn thành','Complete'),'u3-tour-badge');
      if(next)el(banner,'span',String(next.displayOrder),'u3-tour-ordinal');
      const copy=el(hero,'div',null,'u3-tour-next');
      if(next){
        el(copy,'h2',`${tr('Điểm','Stop')} ${next.displayOrder} · ${text(next.name)}`);
        el(copy,'p',text(next.caption));
        const lm=LANDMARKS.find(l=>l.id===next.landmarkId);
        if(lm){const distance=el(copy,'small',null,'u3-tour-distance'),p=position(),dx=lm.x-p.x,dz=lm.z-p.z,dirs=ctx.lang==='en'?['Bắc','NE','East','SE','South','SW','West','NW']:['Bắc','Đông Bắc','Đông','Đông Nam','Nam','Tây Nam','Tây','Tây Bắc'];if(ctx.lang==='en')dirs[0]='North';const bearing=(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))+8)%8;distance.append(icon('navigate',{size:18}),document.createTextNode(`${Math.round(Math.hypot(dx,dz))} m · ${tr('hướng ','')}${dirs[bearing]}`));}
        const actions=el(copy,'div',null,'u3-tour-actions');
        if(lm)button(actions,tr('Chỉ đường','Directions'),()=>go(lm,text(next.name)));
        button(actions,tr('Để sau','Later'),()=>ctx.openApp(),'back');
      }else{el(copy,'h2',tr('Gom đủ bảy dấu nhớ','Seven memories collected'));el(copy,'p',tr('Bạn đã gom đủ dấu nhớ của phố.','You have collected every memory of the city.'));button(copy,tr('Mở bưu thiếp','Open postcard'),()=>ctx.openApp('tour-stamps'),'stamp');}
      const itinerary=el(progress,'ol',null,'u3-tour-itinerary');itinerary.setAttribute('aria-label',tr('Lộ trình bảy điểm','Seven-stop itinerary'));
      for(const s of stops){
        const done=owned.includes(s.id),item=el(itinerary,'li'),b=el(item,'button',null,'u3-tour-stop'+(done?' is-done':next===s?' is-current':''));b.type='button';
        if(next===s)b.setAttribute('aria-current','step');
        const mark=el(b,'span',done?'':String(s.displayOrder),'u3-tour-number');mark.setAttribute('aria-hidden','true');if(done)mark.append(icon('check',{size:16}));
        el(b,'strong',text(s.name));
        if(done||next===s)el(b,'small',done?tr('Đã đóng tem','Stamped'):tr('Đang tới','Next stop'));
        b.onclick=()=>go(LANDMARKS.find(l=>l.id===s.landmarkId),text(s.name));
      }
      if(next){try{const response=await fetch('content/tour/facts.json');if(response.ok){const facts=await response.json();if(!disposed&&progress.isConnected){const fact=facts.facts.find(f=>f.landmarkId===next.landmarkId);if(fact){const aside=el(progress,'aside',null,'u3-tour-fact');aside.append(icon('lightbulb-stamps',{size:24}));const words=el(aside,'div');el(words,'strong',tr('Bạn có biết?','Did you know?'));el(words,'p',text(fact.text));}}}}catch{}}
      if(disposed||!progress.isConnected)return;
      button(progress,tr('Xong chuyến: nhận bưu thiếp Phố Cảng','Finish the tour: a Phố Cảng postcard'),()=>ctx.openApp('tour-stamps'),'stamp');
    }catch{if(!disposed&&progress.isConnected)count.textContent=tr('Chưa tải được sổ. Mở Sổ tem để thử lại nhé.','Could not load stamps. Open the stamp book to retry.');}
  }
  function render(){clearTimeout(timer);game?.unmountStory?.();game?.unmountResidentGuide?.();panel.replaceChildren();for(const b of tabs.children){const selected=b.dataset.tab===tab;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;}panel.setAttribute('aria-labelledby','u3-quest-tab-'+tab);
    const snapshot=game?.questPhoneData?.()||{catalog:[],progress:[]};
    if(tab==='tour'){tourHost=el(panel,'div');tour();story();const guide=el(panel,'details',null,'u3-quest-guide');guide.open=params.section==='resident'||!!params.step;el(guide,'summary',tr('Cẩm nang cư dân mới · tập cùng Linh','New resident guide · practise with Linh'));const body=el(guide,'div');if(game?.mountResidentGuide)game.mountResidentGuide(body,params);else button(body,tr('Tập từng bước cùng Linh','Practise with Linh'),()=>ctx.openApp('resident-guide',{step:params.step}),'guide');}
    if(tab==='daily'){
      const completed=Number(quests.flowers>=quests.FLOWER_GOAL)+Number(quests.food)+Number(discoveredCount()>=quests.LANDMARK_GOAL);
      el(panel,'p',tr('Việc hôm nay · Xong ','Today · Complete ')+completed+'/3','u3-quest-meta');
      const daily=el(panel,'ul',null,'u3-quest-daily');daily.setAttribute('aria-label',tr('Việc hôm nay',"Today's tasks"));
      const flower=nearest((game?.world?.flowerPickups||[]).filter(x=>x.visible!==false).map(x=>x.position));
      row(tr('Nhặt hoa phượng','Collect flamboyant flowers'),`${quests.flowers}/${quests.FLOWER_GOAL}`,flower,'flower',null,null,daily);
      row(tr('Ăn một món đặc sản','Try local food'),`${quests.food?1:0}/1`,nearest(NPC_DATA.filter(n=>/quán|bánh|ăn|phở|cà phê/i.test(n.name?.vi||''))),'quan',null,null,daily);
      row(tr('Khám phá địa danh','Discover landmarks'),`${discoveredCount()}/${quests.LANDMARK_GOAL}`,nearest(PLAY_LANDMARKS.filter(l=>!quests.discovered.has(l.id))),'map',null,null,daily);
      for(const q of snapshot.catalog.filter(q=>inQuestTab(q,tab))){const p=snapshot.progress.find(p=>p.questId===q.id);if(p?.status==='active')row(text(q.title),tr('Đang làm','In progress'),null,'flag',()=>{const scenes=panel.querySelector('.u3-quest-scenes');if(scenes){scenes.open=true;game?.mountStory?.(scenes.querySelector('.u3-quest-story'),{tab,questId:q.id});}},tr('Xem nhiệm vụ','View quest'));}
      story();
      const spots=experienceSpots(),tried=experienceTried(),strip=el(panel,'section',null,'u3-quest-tried');el(strip,'h3',`${tr('Đã thử','Tried')} · ${tried.size}/${spots.length} ${tr('Trải nghiệm','Experiences')}`);const chips=el(strip,'div');for(const s of spots){const b=button(chips,text(s.name),()=>{tab='optional';lastTab=tab;render();},tried.has(s.id)?'check':'compass');if(tried.has(s.id))b.classList.add('is-tried');}
    }
    if(tab==='optional'){
      const spots=experienceSpots(),tried=experienceTried();el(panel,'h2',`${tr('Đã thử','Tried')} · ${tried.size}/${spots.length}`);el(panel,'p',tr('Tự khám phá theo ý bạn, không bắt buộc.','Explore at your own pace; these activities are optional.'),'u3-quest-meta');
      for(const s of spots)row(text(s.name),tried.has(s.id)?tr('Đã thử','Tried'):tr('Chưa thử','To explore'),s,tried.has(s.id)?'check':'compass');
      const passport=el(panel,'details',null,'u3-quest-scenes');el(passport,'summary',tr('Hộ chiếu · địa danh đã khám phá','Passport · discovered landmarks'));for(const lm of LANDMARKS.filter(l=>quests.discovered.has(l.id)))button(passport,text(lm.name),()=>go(lm,text(lm.name)),'stamp');
      story();
    }
  }
  const stampAdded=()=>{if(!disposed&&tab==='tour')void tour();};
  window.addEventListener('hp3d:stamp-added',stampAdded);
  render();return ()=>{disposed=true;window.removeEventListener('hp3d:stamp-added',stampAdded);clearTimeout(timer);ctx.shell?.setBackHandler(null);game?.unmountStory?.();game?.unmountResidentGuide?.();};
}
