import { icon } from '../ui3/icon.js';
import { quests } from '../quests.js';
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
  host.replaceChildren();const root=el(host,'section',null,'u3-quests');let tab=Object.keys(params).length?questTab(params):lastTab,timer;
  const tabs=el(root,'div',null,'u3-quest-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',tr('Loại nhiệm vụ','Quest category'));
  const panel=el(root,'div',null,'u3-quest-content');panel.id='u3-quest-content';panel.setAttribute('role','tabpanel');
  const labels=[tr('Chuyến làm quen','Getting acquainted'),tr('Hằng ngày','Daily'),tr('Tuỳ chọn','Optional')];
  QUEST_TABS.forEach((id,i)=>{const b=el(tabs,'button',labels[i]);b.type='button';b.id='u3-quest-tab-'+id;b.dataset.tab=id;b.setAttribute('role','tab');b.setAttribute('aria-controls',panel.id);b.onclick=()=>{game?.unmountStory?.();tab=id;lastTab=id;render();};b.onkeydown=e=>{let next;if(e.key==='ArrowRight')next=(i+1)%3;if(e.key==='ArrowLeft')next=(i+2)%3;if(e.key==='Home')next=0;if(e.key==='End')next=2;if(next!==undefined){e.preventDefault();tabs.children[next].click();tabs.children[next].focus();}};});
  const go=(target,label)=>{if(!target)return;setDestination({...target,label});ctx.openApp('maps');};
  const position=()=>game?.pState?.pos||{x:0,z:0};
  const nearest=points=>points.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)).sort((a,b)=>Math.hypot(a.x-position().x,a.z-position().z)-Math.hypot(b.x-position().x,b.z-position().z))[0];
  function row(title,subtitle,target,glyph='flag',action,actionLabel){const r=el(panel,'article',null,'u3-quest-row');const well=el(r,'span',null,'u3-quest-well');well.append(icon(glyph));const body=el(r,'div',null,'u3-quest-row-text');el(body,'strong',title);if(subtitle)el(body,'small',subtitle);if(action||target)button(r,actionLabel||tr('Chỉ đường','Directions'),action||(()=>go(target,title)));return r;}
  function story(){const detail=el(panel,'details',null,'u3-quest-scenes');detail.open=!!params.story;el(detail,'summary',tr('Truyện thành phố · chọn cảnh','City stories · choose a scene'));const body=el(detail,'div',null,'u3-quest-story');
    const mount=()=>{if(!root.isConnected)return;if(game?.mountStory)game.mountStory(body,{tab});else{body.textContent=tr('Đang mở truyện…','Opening the story…');timer=setTimeout(mount,250);}};mount();}
  async function tour(){const progress=el(panel,'section',null,'u3-tour-progress');el(progress,'strong',tr('Chuyến làm quen','Getting acquainted'));const count=el(progress,'span',tr('Đang mở sổ tem…','Opening stamp book…'));
    const itinerary=el(panel,'section',null,'u3-tour-itinerary');itinerary.setAttribute('aria-label',tr('Lộ trình bảy điểm','Seven-stop itinerary'));
    try{const response=await fetch('content/tour/stamps.json');if(!response.ok)throw Error('catalog');const catalog=await response.json();const owned=await game?.readTourStamps?.()||[];if(!progress.isConnected)return;
      count.textContent=`${owned.length}/${catalog.stamps.length} ${tr('tem','stamps')}`;
      const next=catalog.stamps.find(s=>!owned.includes(s.id));const hero=el(progress,'div',null,'u3-tour-next');if(next){el(hero,'h2',`${tr('Điểm','Stop')} ${next.displayOrder} · ${text(next.name)}`);el(hero,'p',text(next.caption));const lm=LANDMARKS.find(l=>l.id===next.landmarkId);if(lm){el(hero,'small',`${Math.round(Math.hypot(lm.x-position().x,lm.z-position().z))} m`);button(hero,tr('Chỉ đường','Directions'),()=>go(lm,text(next.name)));}}else el(hero,'p',tr('Bạn đã gom đủ dấu nhớ của phố.','You have collected every memory of the city.'));
      for(const s of catalog.stamps){const done=owned.includes(s.id),b=el(itinerary,'button',null,'u3-tour-stop'+(done?' is-done':next===s?' is-current':''));b.type='button';const mark=el(b,'span',done?'':String(s.displayOrder),'u3-tour-number');if(done)mark.append(icon('check',{size:18}));const body=el(b,'span');el(body,'strong',text(s.name));if(done||next===s)el(body,'small',done?tr('Đã đóng tem','Stamped'):tr('Đang tới','Next stop'));b.onclick=()=>go(LANDMARKS.find(l=>l.id===s.landmarkId),text(s.name));}
    }catch{if(progress.isConnected)count.textContent=tr('Chưa tải được sổ. Mở Sổ tem để thử lại nhé.','Could not load stamps. Open the stamp book to retry.');}
    if(!progress.isConnected)return;button(panel,tr('Xong chuyến: nhận bưu thiếp Phố Cảng','Finish the tour: a Phố Cảng postcard'),()=>ctx.openApp('tour-stamps'),'stamp');}
  function render(){clearTimeout(timer);panel.replaceChildren();for(const b of tabs.children){const selected=b.dataset.tab===tab;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;}panel.setAttribute('aria-labelledby','u3-quest-tab-'+tab);
    const snapshot=game?.questPhoneData?.()||{catalog:[],progress:[]};
    if(tab==='tour'){tour();story();const guide=el(panel,'details',null,'u3-quest-guide');guide.open=params.section==='resident'||!!params.step;el(guide,'summary',tr('Cẩm nang cư dân mới · tập cùng Linh','New resident guide · practise with Linh'));const body=el(guide,'div');if(game?.mountResidentGuide)game.mountResidentGuide(body,params);else button(body,tr('Tập từng bước cùng Linh','Practise with Linh'),()=>ctx.openApp('resident-guide',{step:params.step}),'guide');}
    if(tab==='daily'){
      el(panel,'p',tr('Việc đang làm · tiến độ của bạn','Active tasks · your progress'),'u3-quest-meta');
      const flower=nearest((game?.world?.flowerPickups||[]).filter(x=>x.visible!==false).map(x=>x.position));
      row(tr('Nhặt hoa phượng','Collect flamboyant flowers'),`${quests.flowers}/${quests.FLOWER_GOAL}`,flower,'flower');
      row(tr('Ăn một món đặc sản','Try local food'),`${quests.food?1:0}/1`,nearest(NPC_DATA.filter(n=>/quán|bánh|ăn|phở|cà phê/i.test(n.name?.vi||''))),'quan');
      row(tr('Khám phá địa danh','Discover landmarks'),`${quests.discovered.size}/${quests.LANDMARK_GOAL}`,nearest(LANDMARKS.filter(l=>!quests.discovered.has(l.id))),'map');
      for(const q of snapshot.catalog.filter(q=>inQuestTab(q,tab))){const p=snapshot.progress.find(p=>p.questId===q.id);if(p?.status==='active')row(text(q.title),tr('Đang làm','In progress'),null,'flag',()=>{const scenes=panel.querySelector('.u3-quest-scenes');if(scenes)scenes.open=true;},tr('Xem nhiệm vụ','View quest'));}
      story();
    }
    if(tab==='optional'){
      const spots=experienceSpots(),tried=experienceTried();el(panel,'h2',`${tr('Đã thử','Tried')} · ${tried.size}/${spots.length}`);el(panel,'p',tr('Tự khám phá theo ý bạn, không bắt buộc.','Explore at your own pace; these activities are optional.'),'u3-quest-meta');
      for(const s of spots)row(text(s.name),tried.has(s.id)?tr('Đã thử','Tried'):tr('Chưa thử','To explore'),s,tried.has(s.id)?'check':'compass');
      const passport=el(panel,'details',null,'u3-quest-scenes');el(passport,'summary',tr('Hộ chiếu · địa danh đã khám phá','Passport · discovered landmarks'));for(const lm of LANDMARKS.filter(l=>quests.discovered.has(l.id)))button(passport,text(lm.name),()=>go(lm,text(lm.name)),'stamp');
      story();
    }
    button(panel,tr('Đọc cẩm nang nhiệm vụ','Read the quest guide'),()=>ctx.openApp('guide',{section:'quests'}),'guide');
  }
  render();return ()=>{clearTimeout(timer);game?.unmountStory?.();game?.unmountResidentGuide?.();};
}
