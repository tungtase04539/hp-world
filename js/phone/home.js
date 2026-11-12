import {icon} from '../ui3/icon.js';
import {readSoloFunds} from '../interior/solo-shop.js';
import {resolvePhoneRoute} from './routes.js';
import {renderStreetNews} from './street_news.js';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const stored=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
export const phoneGameClock=game=>game?.dayNight?.clockString?.match(/\d{2}:\d{2}/)?.[0]||'08:00';
export function phoneWeather(game,lang='vi'){
  const w=game?.weather?.current,en=lang==='en';
  const labels={clear:['Trời quang','Clear'],cloudy:['Nhiều mây','Cloudy'],overcast:['Âm u','Overcast'],drizzle:['Mưa phùn','Drizzle'],showers:['Mưa rào','Showers'],thunderstorm:['Dông','Thunderstorm'],fog:['Sương sớm','Fog'],cold:['Gió mùa lạnh','Cold wind'],humid:['Nóng oi','Humid']};
  const band={cold:['Lạnh','Cold'],mild:['Nhiệt độ vừa','Mild'],hot:['Nóng','Hot']}[w?.temperatureBand];
  return {label:labels[w?.state]?.[en?1:0]||w?.label||(en?'Weather unavailable':'Chưa có thời tiết'),temperature:band?.[en?1:0]||'',icon:(w?.precipitation||0)>.05?'rain':document.documentElement.dataset.theme==='night'?'moon':'sun'};
}
export function renderPhoneHome(host,{game,apps,lang,objective={},talent,stampTotal,summary={},notices,open,badge,native=false,streetNews}){
  const tr=(vi,en)=>lang==='en'?en:vi,available=id=>apps.some(a=>a.id===id),name=a=>a.title?.[lang]||a.title?.vi||a.id;
  const focused=host.contains(document.activeElement)?document.activeElement.dataset.focus:null,scroll=host.scrollTop;
  host.replaceChildren();
  const button=(text,cls,action)=>{const n=el('button',cls,text);n.type='button';n.onclick=action;return n;};
  const link=(id,cls)=>{const n=button(undefined,cls,()=>open(id));n.dataset.focus=cls+'-'+id;return n;};
  const well=(glyph,tint)=>{const n=el('span','phoneWell phoneTint-'+tint);n.append(icon(glyph,{size:18}));return n;};
  const hour=Number(phoneGameClock(game).split(':')[0]);
  const greeting=hour<5||hour>=18?tr('Chào buổi tối','Good evening'):hour<11?tr('Chào buổi sáng','Good morning'):hour<14?tr('Chào buổi trưa','Good afternoon'):tr('Chào buổi chiều','Good afternoon');
  const identity=game?.net?.online?game.net.hudIdentity?.():null;
  const player=identity?.playerName;
  const hello=el('section','phoneGreeting phoneGlass');
  const words=el('div');words.append(el('h1','',greeting+(player?', '+player:'')),el('p','',tr('Hải Phòng · Ghé phố, gom những dấu nhớ.','Hải Phòng · A little memory at every stop.')));
  const climate = game?.weather?.current;
  if (climate?.state) {
    const names = {clear:['Trời quang','Clear'],cloudy:['Nhiều mây','Cloudy'],overcast:['Âm u','Overcast'],drizzle:['Mưa phùn','Drizzle'],showers:['Mưa rào','Showers'],thunderstorm:['Dông','Thunderstorm'],fog:['Sương','Fog'],cold:['Gió mùa lạnh','Cold monsoon'],humid:['Nóng oi','Humid heat']};
    const bands = {cold:['Lạnh','Cold'],hot:['Nóng','Hot'],mild:['Ôn hòa','Mild']};
    const weather = names[climate.state], band = bands[climate.temperatureBand];
    if (weather) words.append(el('p','phoneClimate',tr(...weather)+(band?' · '+tr(...band):'')));
  }
  const mark=el('img','phoneBrand');mark.src='assets/brand/mark-64.webp';mark.alt='';mark.width=46;mark.height=46;
  hello.append(words,mark);host.append(hello);
  if(native){const weather=phoneWeather(game,lang),line=el('p','phoneHomeWeather');line.append(icon(weather.icon,{size:18}),el('span','',weather.label+(weather.temperature?' · '+weather.temperature:'')));words.lastElementChild.replaceWith(line);}
  const bento=el('section','phoneBento');bento.setAttribute('aria-label',tr('Hôm nay của bạn','Your day'));
  const hero=el('article','phoneGoal');
  const blossom=document.createElementNS('http://www.w3.org/2000/svg','svg');
  blossom.setAttribute('viewBox','0 0 150 150');blossom.setAttribute('aria-hidden','true');blossom.classList.add('phoneGoalArt');
  blossom.innerHTML='<circle cx="75" cy="38" r="26"/><circle cx="111" cy="64" r="26"/><circle cx="97" cy="106" r="26"/><circle cx="53" cy="106" r="26"/><circle cx="39" cy="64" r="26"/>';
  hero.append(blossom);
  const eyebrow=el('div','phoneGoalEyebrow');eyebrow.append(icon('flag',{size:16}),el('span','',tr('Chuyến làm quen','City tour')));
  const target=el('h2','',objective.title||tr('Khám phá phố Cảng','Explore the port city'));
  if(objective.task)target.title=objective.task;
  const stamps=stampTotal??(game?.net?.online?summary.stamps:stored('hp3d.tour.stamps.solo.v1',[]).length);
  const foot=el('div','phoneGoalFoot'),progress=el('div','phoneGoalProgress');
  const dots=el('div','phoneStampDots');dots.setAttribute('role','img');dots.setAttribute('aria-label',(stamps??'—')+'/7 '+tr('tem','stamps'));
  for(let i=0;i<7;i++){const dot=el('span',i<(stamps??0)?'done':i===(stamps??0)?'current':'');if(i<(stamps??0))dot.append(icon('check',{size:12}));dots.append(dot);}
  progress.append(dots,el('span','',(stamps??'—')+'/7 '+tr('tem','stamps')+(objective.distance?' · '+objective.distance:'')));
  const go=button(undefined,'phoneDirections',()=>{
    // The current story controller owns its destination; its existing action
    // remains the authority when no read-only destination has been published.
    if(objective.destination)open('maps',{destination:objective.destination});else open('quests',{story:true});
  });go.append(icon('navigate',{size:18}),el('span','',tr('Chỉ đường','Directions')));
  foot.append(progress,go);hero.append(eyebrow,target,foot);bento.append(hero);
  if(!native&&available('wallet')){
    const wallet=link('wallet','phoneStat phoneGlass'),top=el('span','phoneStatLabel');
    top.append(well('wallet','sun'),el('span','',tr('Ví','Wallet')));
    const funds=game?.net?.online?summary.balance:readSoloFunds().balance;
    const money=el('strong',funds==null?'phonePeople':'phoneMoney',funds==null?tr('Mở ví','Open wallet'):new Intl.NumberFormat(lang==='en'?'en-US':'vi-VN').format(funds));if(funds!=null)money.append(el('span','phoneCurrency',' đ'));wallet.append(top,money);bento.append(wallet);
  }
  if(!native&&available('friends')){
    const friends=link('friends','phoneStat phoneGlass'),top=el('span','phoneStatLabel');top.append(well('friends','green'),el('span','',tr('Bạn bè','Friends')));
    friends.append(top,el('strong','phonePeople',game?.net?.online?(summary.friends==null?tr('Mở danh bạ','Open contacts'):summary.friends+' '+tr('người đang chơi','playing now')):tr('Danh bạ trong phố','City contacts')));bento.append(friends);
  }
  if(!native&&available('tour-stamps')){const book=link('tour-stamps','phoneCompact phoneGlass');book.append(well('stamp','accent'),el('strong','',tr('Sổ tem','Stamp book')),el('span','phoneCompactValue',(stamps??'—')+'/7'));bento.append(book);}
  if(!native&&available('talents')){
    talent??=game?.net?.online?null:stored('hp3d.talents.solo.v1',null);
    const points=Math.max(0,(talent?.earnedPoints??0)-(talent?.spentPoints??0));
    const tile=link('talents','phoneCompact phoneGlass'),text=el('span','phoneTalentLabel');text.append(el('strong','',tr('Thiên phú','Talents')),el('small',points?'phoneNew':'',points?points+' '+tr('điểm mới','new points'):tr('Chọn lối riêng','Find your path')));tile.append(well('talent','teal'),text);if(points)tile.append(el('span','phoneNewDot'));bento.append(tile);
  }
  host.append(bento);
  if(Array.isArray(streetNews)&&streetNews.length)renderStreetNews(host,streetNews,{lang,onDirections:p=>game?.v2StreetNews?.directions?.(p)});
  const stack=el('section','phoneNotices');stack.setAttribute('aria-label',tr('Thông báo','Notifications'));
  const unread=notices.filter(n=>!n.read&&(!n.app||available(resolvePhoneRoute(n.app).id))).slice(0,3);
  if(!unread.length){const empty=el('div','phoneNotice phoneGlass');empty.append(well('bell','teal'),el('span','',tr('Chưa có tin mới, cứ đi dạo đã nhé.','No news yet. Enjoy your walk.')));stack.append(empty);}
  for(const notice of unread){
    const item=button(undefined,'phoneNotice phoneGlass',()=>{notice.read=true;if(notice.action)notice.action();else if(notice.app)open(notice.app);});
    const app=apps.find(a=>a.id===resolvePhoneRoute(notice.app).id),text=el('span','phoneNoticeText'),meta=el('span','phoneNoticeMeta');meta.append(el('span','',app?name(app):tr('Thông báo','Notification')));if(notice.at)meta.append(el('time','',Math.max(0,Math.floor((Date.now()-notice.at)/60000))+' '+tr('phút','min')));text.append(meta,el('strong','',notice.title+(notice.body?' · '+notice.body:'')));item.append(well(app?.icon||'bell',app?.tint||'sun'),text);stack.append(item);
  }
  host.append(stack);
  const grid=el('nav','phoneGrid');grid.setAttribute('aria-label',tr('Ứng dụng','Apps'));
  for(const app of apps.filter(a=>native||!a.system)){
    const tile=link(app.id,'phoneTile');tile.dataset.app=app.id;tile.dataset.coach='app.'+app.id;tile.setAttribute('aria-label',name(app));
    const art=el('span','phoneAppIcon phoneTint-'+(app.tint||'teal'));art.append(icon(app.icon?.includes('/')?'guide':app.icon));
    if(app.id==='quests'&&objective.title){tile.classList.add('is-active');tile.setAttribute('aria-label',name(app)+' · '+tr('đang có chuyến làm quen','active city tour'));}
    const count=badge(app.id);if(count>0){art.append(el('b','phoneBadge',String(Math.min(99,count))));tile.setAttribute('aria-label',name(app)+' · '+count+' '+tr('thông báo','notifications'));}
    tile.append(art,el('span','',name(app)));
    if(native){
      let detail='';
      if(app.id==='wallet'){const funds=game?.net?.online?summary.balance:readSoloFunds().balance;if(funds!=null)detail=new Intl.NumberFormat(lang==='en'?'en-US':'vi-VN').format(funds)+' đ';}
      if(app.id==='friends'&&summary.friends!=null)detail=summary.friends+' '+tr('đang chơi','online');
      if(app.id==='tour-stamps')detail=(stamps??'—')+'/7';
      if(app.id==='talents'){const state=talent??(game?.net?.online?null:stored('hp3d.talents.solo.v1',null));const points=Math.max(0,(state?.earnedPoints??0)-(state?.spentPoints??0));if(points)detail=points+' '+tr('điểm mới','new points');}
      if(detail)tile.append(el('small','phoneTileDetail',detail));
    }
    grid.append(tile);
  }
  if(native)hello.after(grid);else host.append(grid);
  const system=el('nav','phoneSystem');system.setAttribute('aria-label',tr('Hệ thống','System'));
  for(const app of apps.filter(a=>!native&&a.system&&!['maps','messages','photo','settings'].includes(a.id))){const item=link(app.id,'phoneSystemLink');item.append(icon(app.icon,{size:18}),el('span','',name(app)));system.append(item);}
  for(const [id,vi,en,glyph] of [['btnChat','Trò chuyện','Chat','messages'],['demoFeedbackButton','Góp ý','Feedback','guide']]){
    if(native&&id==='btnChat')continue;
    if(!document.getElementById(id))continue;
    const item=button(undefined,'phoneSystemLink',()=>{document.getElementById('phoneClose').click();document.getElementById(id)?.click();});item.dataset.coach='phone.dock.'+id;item.append(icon(glyph,{size:18}),el('span','',tr(vi,en)));system.append(item);
  }
  host.append(system);host.scrollTop=scroll;
  if(focused)[...host.querySelectorAll('[data-focus]')].find(n=>n.dataset.focus===focused)?.focus({preventScroll:true});
}
