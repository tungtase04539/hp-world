// Lightweight front door. Do not import game modules or probe WebGL before the play gesture.
import { PUBLIC_SOLO } from './solo.js';
import {DEFAULT_SERVER,parseServer} from './server-config.js';
import {resolveServer} from './server-config.js';
import {BRAND_LINKS} from './brand_config.js';
import { loadGraphicsSettings, mountGraphicsSettings } from './graphics_settings.js';
import {icon} from './ui3/icon.js';
import {pageLanguage,rememberLanguage,entryError} from './ui3/outgame.js';
import {bootSession,beginBoot,pickBootLite,pickBootMemorySaver} from './boot_session.js';
import {showLoopDialog} from './boot_dialog.js';
import {releaseEntryArt} from './entry_art.js';
import {readEntryV2} from './entry_flag.js';
import {primeAudio} from './audio_prime.js';
import {birthYearBand as checkBirthYear} from './shared/age_rule.js';
import {focusText} from './ui/soft_focus.js';
let entryStorage; try { entryStorage=sessionStorage; } catch {}
const ENTRY_V2=readEntryV2({search:location.search,storage:entryStorage});
document.documentElement.dataset.entryV2=ENTRY_V2?'1':'0';
const bootRecovery = bootSession().recover();
if (bootRecovery.lite) pickBootLite();
if (bootRecovery.saver) pickBootMemorySaver();
const $=id=>document.getElementById(id);
for(const key of ['zalo','discord']){const el=document.querySelector(`[data-community="${key}"]`);const url=BRAND_LINKS[key];if(el&&/^https:\/\//.test(url)){el.href=url;el.target='_blank';el.rel='noopener noreferrer';el.removeAttribute('aria-disabled');el.removeAttribute('title');}else if(el){el.hidden=true;}}
for(const el of document.querySelectorAll('[data-brand="community"]'))if(!BRAND_LINKS.zalo&&!BRAND_LINKS.discord)el.hidden=true;
document.querySelector('[data-brand="terms"]').href=BRAND_LINKS.terms;
const releaseStatus={vi:'Bản thử nghiệm mở · Chào bạn tới phố',en:'Open beta · Welcome to the city'}; // PUBFIX1
export const strings = {
 vi: { tagline:'Ghé Hải Phòng, dạo một vòng phố', intro:'Đi một vòng phố Cảng, gặp bạn, nghe người trong phố kể chuyện nghề. Chơi miễn phí trên trình duyệt.', play:'Vào phố', note:'Từ 16 tuổi · Máy tính và điện thoại', status:releaseStatus.vi, statusPage:'Trạng thái máy chủ', guide:'Cẩm nang', guideFull:'Cẩm nang cư dân mới', community:'Cộng đồng', communityChat:'Trò chuyện cộng đồng', download:'Tải về', privacy:'Chính sách dữ liệu', terms:'Điều khoản', features:'Một ngày ở phố Cảng có gì?', tour:'Chuyến làm quen', tourTime:'30 phút', tourText:'Theo chân Linh và bác Toàn đi hết 7 điểm, đóng tem vào sổ. Xong trong khoảng 30 phút.', life:'Sống ở phố Cảng', lifeText:'Nhận việc trong phố, mở quán bánh đa, bày biện nhà riêng. Kiếm tiền bằng chính đôi tay nhân vật.', friends:'Chơi cùng bạn', friendsText:'Lập nhóm dạo phố, vào Hội cùng làm nhiệm vụ, trò chuyện bằng chữ hoặc mic khi đã liên kết tài khoản.', stamps:'7 tem', landmarks:'Địa danh thật', socialTitle:'Nhóm · Hội', socialDetail:'Chơi cùng bạn', firstPlace:'Điểm đầu tiên', themeClock:'Giao diện theo giờ trong game', daynight:'Ngày Phượng Hạ, đêm Cảng Đêm', daynightText:'Sáng ra phố đỏ màu phượng. Từ 18:30 phố lên đèn, điện thoại và bảng chỉ dẫn cũng đổi theo cho dịu mắt.', day:'Ngày', night:'Đêm', auto:'Tự động', faq:'Trước khi vào phố', faq1:'Chơi trên thiết bị nào?', answer1:'Máy tính và điện thoại có trình duyệt hỗ trợ WebGL 2. Không cần cài ứng dụng; thành phố sẽ tải sau khi bạn vào.', faq2:'Nhân vật khách được lưu thế nào?', answer2:'Khách lưu trên thiết bị này. Liên kết tài khoản trong game để giữ nhân vật khi đổi máy; dữ liệu chơi một mình không tự chuyển sang trực tuyến.', faq3:'Cần bao nhiêu tuổi để chơi?', answer3:'Phố Cảng dành cho người từ 16 tuổi. Chỉ dùng năm sinh để kiểm tra tuổi, không hiện cho người chơi khác.', ageTitle:'Hẹn gặp bạn trong phố', ageLabel:'Năm sinh của bạn', ageNote:'Dành cho người từ 16 tuổi. Năm sinh được kiểm tra theo tuổi nhỏ nhất có thể.', ageGo:'Vào phố', ageBlocked:'Bạn cần đủ 16 tuổi để chơi Phố Cảng.', failure:'Chưa tải được thành phố. Hãy thử lại.', loading:'Đang chuẩn bị con phố của bạn…', loadingTagline:'Ghé Hải Phòng, dạo một vòng phố', loadingHello:'Chào bạn, phố sắp sẵn sàng', loadingTitle:'Đang dựng phố…', readyTitle:'Phố đã sẵn sàng', readyHello:'Chào bạn, mời vào phố', loadingNote:'Lần đầu tải lâu hơn một chút. Lần sau phố mở nhanh hơn.', loadingOptions:'Ngôn ngữ & tuỳ chọn', factTitle:'Bạn có biết?', serverPending:'Đang chuẩn bị phố' },
 en: { tagline:'Take a walk through Hải Phòng', intro:'Explore the port city, meet friends and hear local stories about their work. Play free in your browser.', play:'Enter the city', note:'Ages 16+ · Desktop and mobile', status:releaseStatus.en, statusPage:'Server status', guide:'Guide', guideFull:'New resident guide', community:'Community', communityChat:'Community chat', download:'Install', privacy:'Privacy', terms:'Terms', features:'A day in the port city', tour:'Welcome tour', tourTime:'30 minutes', tourText:'Follow Linh and bác Toàn through seven places and collect stamps along the way. About 30 minutes.', life:'Life in the city', lifeText:'Take a job, open a noodle stall and furnish your home. Earn money through your character’s work.', friends:'Play with friends', friendsText:'Explore together, join a club and chat by text or microphone after linking your account.', stamps:'7 stamps', landmarks:'Real landmarks', socialTitle:'Groups · Clubs', socialDetail:'Play together', firstPlace:'First stop', themeClock:'Theme follows the game clock', daynight:'Summer blossoms, harbour nights', daynightText:'By day the city wears the red of flamboyant flowers. From 18:30 the streets light up and the interface follows.', day:'Day', night:'Night', auto:'Automatic', faq:'Before you enter', faq1:'Which devices can I use?', answer1:'Desktop and mobile browsers with WebGL 2 support. No app required; the city loads after you enter.', faq2:'How is my guest character saved?', answer2:'Guests stay on this device. Link your account in game to keep your character across devices. Solo data does not transfer online automatically.', faq3:'How old do I need to be?', answer3:'Phố Cảng is for ages 16+. Your birth year checks eligibility and is not shown to other players.', ageTitle:'See you in the city', ageLabel:'Your birth year', ageNote:'Ages 16+. Eligibility uses the youngest possible age for your birth year.', ageGo:'Enter the city', ageBlocked:'You must be at least 16 to play Phố Cảng.', failure:'The city could not load. Please try again.', loading:'Getting your neighbourhood ready…', loadingTagline:'Take a walk through Hải Phòng', loadingHello:'Welcome, the city is almost ready', loadingTitle:'Building the city…', readyTitle:'The city is ready', readyHello:'Welcome, step into the city', loadingNote:'The first visit takes a little longer. Next time the city opens faster.', loadingOptions:'Language & options', factTitle:'Did you know?', serverPending:'Preparing the city' }
};
if (PUBLIC_SOLO) {
 document.querySelector('[data-brand="statusPage"]').hidden=true;
 Object.assign(strings.vi,{serverPending:'Độc lập',intro:'Đi dọc phố Hải Phòng, ghé bờ sông và nghe người trong phố kể chuyện. Bản này dành cho một người chơi.',play:'Vào dạo phố',status:'Độc lập · Dạo phố theo nhịp của bạn',lifeText:'Dạo bộ, thử xe máy, xe đạp và những chiếc ô tô đỗ trong phố.',friends:'Dạo phố một mình',friendsText:'Khám phá theo nhịp của bạn. Chơi cùng bạn bè cần bản online.',socialTitle:'Tự do',socialDetail:'Dạo phố độc lập',answer2:'Bản này lưu dữ liệu chơi một mình trên thiết bị của bạn. Dữ liệu solo không tự chuyển sang tài khoản trực tuyến.'});
 Object.assign(strings.en,{serverPending:'Solo',intro:'Walk through Hải Phòng, stop by the river and hear local stories. This version is for one player.',play:'Explore the city',status:'Solo · Explore at your own pace',lifeText:'Walk, try motorbikes, bicycles and parked cars around the city.',friends:'Explore on your own',friendsText:'Take your time here. Playing with friends requires the online version.',socialTitle:'Explore',socialDetail:'Solo city walk',answer2:'This version stores solo progress on your device. Solo data does not transfer to an online account automatically.'});
}
Object.assign(strings.vi,{stopsTitle:'7 điểm của chuyến làm quen',stopsIntro:'Ghé phố, gom những dấu nhớ vào Sổ tem.',stopsReward:'Đóng đủ 7 tem để nhận bưu thiếp',faq:'Hỏi đáp nhanh',faqFree:'Chơi có mất tiền không?',answerFree:'Không. Phố Cảng chơi miễn phí ngay trên trình duyệt, không cần cài đặt. Tiền trong phố kiếm bằng việc làm và nhiệm vụ.'});
Object.assign(strings.en,{stopsTitle:'Seven stops on the Welcome tour',stopsIntro:'Explore the city and collect memories in your stamp book.',stopsReward:'Collect seven stamps to receive a postcard',faq:'Quick questions',faqFree:'Does it cost anything to play?',answerFree:'No. Play Phố Cảng free in your browser without installing an app. Earn city money through jobs and quests.'});
Object.assign(strings.vi,{taKicker:'Chào mừng Ngày Nhà giáo Việt Nam 20/11',taTitle:'Tri ân thầy cô',taLead:'Ngày 20/11, sân Trường THPT Ngô Quyền trong Phố Cảng mở lễ tri ân thầy cô.',taPlay:'Về thăm trường',taStroll:'Dạo phố Hải Phòng',taRibbon:'Hải Phòng · 20/11/2026',taEventTitle:'Lễ tri ân ngày 20/11',taEventPlace:'Sân Trường THPT Ngô Quyền · giờ Việt Nam',taEventNote:'Năm lượt trong ngày, mỗi lượt khoảng 20 phút: chào cờ, lời tri ân, văn nghệ và tặng hoa.',taTimesLabel:'Giờ bắt đầu các lượt lễ',taBefore:'Sắp diễn ra',taTomorrow:'Ngày mai',taToday:'Hôm nay · lượt đầu lúc {time}',taGather:'Sắp chào cờ · lượt {time}',taLive:'Đang diễn ra · {phase}',taNext:'Lượt kế tiếp lúc {time} · {left}',taLeftHours:'còn {h} giờ {m} phút',taLeftMinutes:'còn {m} phút',taDone:'Lễ đã kết thúc — trường vẫn mở cửa',taPhaseFlag:'Chào cờ',taPhaseSpeech:'Lời tri ân',taPhaseShow:'Văn nghệ',taPhaseFlowers:'Tặng hoa',taPhaseClosing:'Bế mạc',taMarkDone:'đã xong',taMarkLive:'đang diễn ra',taMarkNext:'kế tiếp',taCampusTitle:'Trong trường có gì?',taCampusIntro:'Mỗi góc sân trường có một việc nhỏ dành cho bạn.',taFlag:'Dự lễ chào cờ',taFlagText:'Đứng nghiêm cùng cả sân trường khi buổi lễ bắt đầu.',taDrum:'Đánh trống trường',taDrumText:'Thử một hồi Vào lớp, Ra chơi hay Ba hồi chín tiếng.',taBoard:'Viết lời tri ân',taBoardText:'Để lại lời nhắn gửi thầy cô trên bảng tri ân.',taFlower:'Tặng hoa thầy cô',taFlowerText:'Nhận một bó hoa ở quầy cạnh cổng rồi trao tận tay thầy cô.',taPhoto:'Chụp ảnh lớp',taPhotoText:'Vào Góc chụp ảnh lớp, chọn dáng và lưu ảnh về máy.',taName:'Ghi tên và niên khóa',taNameText:'Về trường với vai học sinh, cựu học sinh hay khách, kèm họ tên và niên khóa của bạn.',taMedal:'Đi đủ 7 bước của chuyến về thăm trường để nhận kỷ niệm chương 20/11.',taTrailerTitle:'30 giây ở sân trường',taTrailerText:'Xem trước không khí ngày tri ân trong Phố Cảng.',taTrailerPlay:'Xem trailer',taTrailerNote:'Video dọc 30 giây, có tiếng.',taCityKicker:'Ngoài cổng trường là cả một Hải Phòng'});
Object.assign(strings.en,{taKicker:'Celebrating Việt Nam Teachers’ Day · 20/11',taTitle:'Thank you, teachers',taLead:'On 20 November, the Ngô Quyền High School yard in Phố Cảng hosts a tribute ceremony for teachers.',taPlay:'Visit the school',taStroll:'Explore Hải Phòng',taRibbon:'Hải Phòng · 20 November 2026',taEventTitle:'Tribute ceremony on 20 November',taEventPlace:'Ngô Quyền High School yard · Vietnam time',taEventNote:'Five sessions through the day, about 20 minutes each: flag salute, words of thanks, a performance and flowers.',taTimesLabel:'Session start times',taBefore:'Coming soon',taTomorrow:'Tomorrow',taToday:'Today · first session at {time}',taGather:'Flag salute soon · {time} session',taLive:'Happening now · {phase}',taNext:'Next session at {time} · {left}',taLeftHours:'in {h} h {m} min',taLeftMinutes:'in {m} min',taDone:'The ceremony has ended — the school is still open',taPhaseFlag:'Flag salute',taPhaseSpeech:'Words of thanks',taPhaseShow:'Performance',taPhaseFlowers:'Flowers for teachers',taPhaseClosing:'Closing',taMarkDone:'finished',taMarkLive:'happening now',taMarkNext:'next',taCampusTitle:'What’s on campus?',taCampusIntro:'Every corner of the schoolyard has something small for you to do.',taFlag:'Join the flag salute',taFlagText:'Stand to attention with the whole schoolyard as the ceremony begins.',taDrum:'Play the school drum',taDrumText:'Try a drum call: To class, Recess, or Three rolls and nine beats.',taBoard:'Write a thank-you note',taBoardText:'Leave a message for your teachers on the thank-you board.',taFlower:'Give flowers',taFlowerText:'Collect a bouquet at the stall by the gate and hand it to a teacher.',taPhoto:'Take a class photo',taPhotoText:'Step into the class photo corner, pick a pose and save the picture.',taName:'Add your name and school years',taNameText:'Return as a student, an alum or a guest, with your name and school years.',taMedal:'Complete all seven steps of the school visit to earn the 20/11 commemorative medal.',taTrailerTitle:'Thirty seconds in the schoolyard',taTrailerText:'A first look at Teachers’ Day in Phố Cảng.',taTrailerPlay:'Watch the trailer',taTrailerNote:'Vertical video, 30 seconds, with sound.',taCityKicker:'Beyond the school gate, a whole city awaits'});
Object.assign(strings.vi,{taSymbolsTitle:'Thành phố Hoa Phượng Đỏ',taSymbolsIntro:'Những biểu tượng làm nên dáng hình Hải Phòng.',taSymOpera:'Nhà hát lớn',taSymOperaText:'Hơn một trăm năm tuổi, giữa quảng trường trung tâm.',taSymBridge:'Cầu Hoàng Văn Thụ',taSymBridgeText:'Vòm thép đỏ bắc qua sông Cấm.',taSymPort:'Cảng và cần cẩu',taSymPortText:'Tàu hàng ra vào, nhịp sống của thành phố Cảng.',taSymLeChan:'Tượng đài Nữ tướng Lê Chân',taSymLeChanText:'Người khai lập vùng đất An Biên xưa.',taSymBandstand:'Nhà Kèn',taSymBandstandText:'Nhà bát giác giữa vườn hoa trung tâm.',taSymPhuong:'Hoa phượng',taSymPhuongText:'Mỗi mùa hè, phượng nhuộm đỏ những con phố.'});
Object.assign(strings.en,{taSymbolsTitle:'The City of Red Flamboyants',taSymbolsIntro:'The landmarks that give Hải Phòng its shape.',taSymOpera:'The Opera House',taSymOperaText:'More than a century old, on the central square.',taSymBridge:'Hoàng Văn Thụ Bridge',taSymBridgeText:'A red steel arch across the Cấm River.',taSymPort:'Port and cranes',taSymPortText:'Cargo ships come and go: the pulse of the port city.',taSymLeChan:'Statue of General Lê Chân',taSymLeChanText:'Founder of the old An Biên settlement.',taSymBandstand:'Nhà Kèn bandstand',taSymBandstandText:'The octagonal pavilion in the central gardens.',taSymPhuong:'Flamboyant blossoms',taSymPhuongText:'Every summer the flamboyants turn the streets red.'});
const stops=[
 ['opera','Nhà hát lớn','Opera House','Chỗ hẹn đầu tiên của phố.','The city’s first meeting place.'],
 ['quan','Quán bánh đa','Noodle stall','Bát bánh đa đầu tiên ở phố Cảng.','Your first bowl in the port city.'],
 ['temple','Quán Hoa','Quán Hoa','Dãy mái ngói giữa phố.','A row of tiled roofs in the city.'],
 ['statue','Nữ tướng Lê Chân','General Lê Chân','Đứng lùi ra mới thấy hết.','Take a step back to see it all.'],
 ['waves','Hồ Tam Bạc','Tam Bạc Lake','Hồ là hồ, sông là sông.','A lake and a river, each with its own story.'],
 ['market','Chợ Sắt','Chợ Sắt','Bát hàng đầu tiên tự bán.','Your first bowl sold at the market.'],
 ['port','Ngoài cảng','Outside the port','Đứng ngoài cổng mà xem.','Watch from outside the gates.'],
];
if(PUBLIC_SOLO){document.querySelector('.brand-stops').hidden=true;strings.vi.answerFree='Không. Bạn có thể dạo phố miễn phí trên trình duyệt, không cần cài đặt.';strings.en.answerFree='No. Explore the city free in your browser without installing an app.';}
let lang=pageLanguage(),loading=false;
function translate(){
 document.querySelectorAll('[data-brand]').forEach(el=>{el.textContent=strings[lang][el.dataset.brand]||'';});
 document.querySelectorAll('[data-out-copy]').forEach(el=>{el.textContent=strings[lang][el.dataset.outCopy]||'';});
 const title=$('brandTitle');
 if(lang==='vi'){title.textContent='Ghé Hải Phòng, dạo một vòng ';const em=document.createElement('em');em.textContent='phố';title.append(em);}
 $('brandLangVi').setAttribute('aria-pressed',String(lang==='vi'));$('brandLangEn').setAttribute('aria-pressed',String(lang==='en'));$('brandLang').textContent=lang==='vi'?'EN':'VI';document.documentElement.lang=lang;document.documentElement.dataset.brandLang=lang;
 rememberLanguage(lang);
 document.querySelectorAll('.brand-grid article').forEach((card,index)=>{let chips=card.querySelector('.brand-feature-tags');if(!chips){chips=document.createElement('p');chips.className='brand-feature-tags';card.append(chips);}const labels=(lang==='vi'?[['30 phút','7 điểm đóng tem'],['Việc làm','Quán','Nhà'],['Nhóm','Hội','Trò chuyện']]:[['30 minutes','7 stamp stops'],['Jobs','Noodle stall','Home'],['Groups','Clubs','Chat']])[index];chips.hidden=PUBLIC_SOLO;chips.replaceChildren(...labels.map(text=>{const chip=document.createElement('span');chip.textContent=text;return chip;}));});
 $('brandStopList').replaceChildren(...stops.map(([glyph,vi,en,description,english],index)=>{const item=document.createElement('li'),well=document.createElement('span'),number=document.createElement('span'),title=document.createElement('strong'),caption=document.createElement('span');well.className='brand-stop-icon';well.setAttribute('aria-hidden','true');well.append(icon(glyph));number.textContent=String(index+1);well.append(number);title.textContent=lang==='en'?en:vi;caption.textContent=lang==='en'?english:description;item.append(well,title,caption);return item;}));
 for(const id of ['brandGuide','brandGuideFooter'])$(id).href='cam-nang/'+(lang==='en'?'?lang=en':'');
 document.querySelectorAll('#welcome a[href]').forEach(a=>{const u=new URL(a.getAttribute('href'),location.href);if(u.origin===location.origin&&!u.hash&&u.pathname!==location.pathname){u.searchParams.set('lang',lang);a.href=u.pathname+u.search;}});
 if($('brandIdpLabel'))$('brandIdpLabel').textContent=lang==='vi'?'Đăng nhập bằng Google':'Sign in with Google';
 $('brandMenu').setAttribute('aria-label',lang==='vi'?'Mở danh mục':'Open menu');
 document.querySelector('[data-out-theme="auto"]').textContent=strings[lang].auto;
 document.querySelectorAll('[data-out-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.outTheme===window.hp3dTheme.getMode())));
}
 $('brandLang').onclick=()=>{lang=lang==='vi'?'en':'vi';translate();refreshBrandStatus();};
 for(const value of ['vi','en'])$(value==='vi'?'brandLangVi':'brandLangEn').onclick=()=>{lang=value;translate();refreshBrandStatus();};
$('brandMenu').onclick=()=>{const open=$('brandMenu').getAttribute('aria-expanded')!=='true';$('brandMenu').setAttribute('aria-expanded',String(open));$('brandNavLinks').classList.toggle('is-open',open);};
$('brandNavLinks').addEventListener('keydown',e=>{if(e.key==='Escape'){$('brandNavLinks').classList.remove('is-open');$('brandMenu').setAttribute('aria-expanded','false');$('brandMenu').focus();}});
function paintTheme(){const night=window.hp3dTheme.getTheme()==='night';document.querySelectorAll('[data-out-hero]').forEach(img=>{if(img.closest('[hidden],.hidden,[inert]'))return;const src=`assets/brand/ui3-out/hero-${night?'night':'day'}.webp`;if(img.getAttribute('src')!==src)img.src=src;});document.querySelectorAll('[data-out-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.outTheme===window.hp3dTheme.getMode())));}
window.addEventListener('hp3d:theme-change',paintTheme);paintTheme();
document.querySelectorAll('[data-out-theme]').forEach(b=>b.onclick=()=>window.hp3dTheme.setMode(b.dataset.outTheme));
async function refreshBrandStatus(){
 // Landing has not shown the server trust prompt: only contact the build's default.
 const base=parseServer(DEFAULT_SERVER)?.http;
 if(PUBLIC_SOLO||!base)return;
 try{
  const response=await fetch(new URL('/v1/status',base),{headers:{accept:'application/json'},cache:'no-store'});
  if(!response.ok)throw new Error('status');
  const data=await response.json();
  const count=Number(data.onlineApprox);
  if(Number.isFinite(count)&&count>=0){
   const label=lang==='en'?`Closed test · ${count} people in the city`:`Đang thử kín · ${count} người trong phố`;
   document.querySelectorAll('.brand-status [data-brand-status]').forEach(el=>el.textContent=label);
  }
 }catch{}
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function motion(){let lite=new URLSearchParams(location.search).get('quality')==='lite';try{lite ||= localStorage.getItem('hp3d.quality')==='lite';}catch{}const graphics=loadGraphicsSettings();const still=reduced.matches||lite||graphics.quality==='low'||graphics.battery||(navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||navigator.connection?.saveData;document.documentElement.classList.toggle('brand-still',!!still);}
motion();reduced.addEventListener('change',motion);

function loadGameStyles(){return Promise.all([...document.querySelectorAll('link[data-game-css]')].map(el=>new Promise((resolve,reject)=>{if(!el.disabled){resolve();return;}el.addEventListener('load',resolve,{once:true});el.addEventListener('error',reject,{once:true});el.disabled=false;})));}
function startBuild({identity=false,extra={}}={}){
  if(extra.entry2)document.documentElement.dataset.entryOwner='card';
  if(loading)return;loading=true;
  if(!bootRecovery.loop)beginBoot(identity,extra);
  return (async()=>{
    try{
      await loadGameStyles();
      $('welcome').hidden=true;$('brandAge').close();$('titleScreen').inert=false;document.documentElement.dataset.brandLang=lang;document.body.classList.add('brand-loading');paintTheme();
      releaseEntryArt($('welcome'));
      await import('./bootguard.js');
    }catch{$('brandAge').close();$('welcome').hidden=true;showLoopDialog('failure');}
  })();
}
async function launch(identity=false){
  if(loading)return;
  const autoStart=()=>{ if(loading) $('startBtn').click(); };
  window.addEventListener('hp3d:boot-ready', autoStart, { once:true });
  document.dispatchEvent(new CustomEvent('phocang:entered',{detail:{identity}}));
  await startBuild({identity});
}
function cardEntry(reason,extra={}){
  document.documentElement.dataset.entryOwner='card';
  // Start the world and load the small card independently in this gesture.
  if(reason==='play') { resolveServer(); startBuild({identity:false,extra:{entry2:true,entered:false}}); }
  return import('./entry_v2.js').then(m=>m.openEntry({reason,lang,startBuild,buildStarted:loading,...extra}));
}
let pendingRecovery=null;
function playEntry(){
  primeAudio();
  if(pendingRecovery){const resume=pendingRecovery;pendingRecovery=null;return resume();}
  if(ENTRY_V2&&!qaBoot)return cardEntry('play');
  return identityEntry();
}
let entering=false;
async function identityEntry(login=false){
  if(entering||loading)return;entering=true;document.querySelectorAll('#brandPlay,#brandIdp,[data-enter]').forEach(b=>{b.disabled=true;b.setAttribute('aria-busy','true');});$('brandEntryStatus').textContent=strings[lang].loading;
  try {
    if (PUBLIC_SOLO) { if (!login) { $('brandAge').showModal(); focusText($('brandYear')); } return; }
    const {entryContext,enterIdentity}=await import('./entry.js');
    const ctx=await entryContext();
    if(!ctx){if(login)throw new Error('idp_unavailable');$('brandAge').showModal();focusText($('brandYear'));return;}
    if(await enterIdentity(ctx,{login,lang}))await launch(true);
  }catch(e){$('brandEntryStatus').textContent=entryError(e,lang);}
  finally{entering=false;document.querySelectorAll('#brandPlay,#brandIdp,[data-enter]').forEach(b=>{b.disabled=false;b.removeAttribute('aria-busy');});if($('brandEntryStatus').textContent===strings[lang].loading)$('brandEntryStatus').textContent='';}
}
$('brandPlay').onclick=playEntry;
document.querySelectorAll('[data-enter]').forEach(b=>b.onclick=playEntry);
const idp=document.createElement('button');idp.id='brandIdp';idp.type='button';idp.className='u3-button u3-button-secondary brand-account';const idpLabel=document.createElement('span');idpLabel.id='brandIdpLabel';idp.append(icon('user-landing'),idpLabel);idp.onclick=()=>ENTRY_V2&&!qaBoot?cardEntry('idp'):identityEntry(true);if (!PUBLIC_SOLO) document.querySelector('.brand-actions').append(idp);
const hasIdentityCallback=!PUBLIC_SOLO&&(new URLSearchParams(location.search).has('code')||new URLSearchParams(location.search).has('error'));

$('brandAgeClose').onclick=()=>$('brandAge').close();
$('brandAgeForm').onsubmit=e=>{e.preventDefault();const year=Number($('brandYear').value);if(!checkBirthYear(year)){$('brandAgeError').textContent=strings[lang].ageBlocked;return;}try{sessionStorage.setItem('phocang.age16','1');}catch{}launch();};
// Existing automation explicitly opts in to game boot; public visits stay lightweight.
const qaBoot=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('qa')==='1';
if(!PUBLIC_SOLO && hasIdentityCallback&&!qaBoot){if(ENTRY_V2)cardEntry('callback');else identityEntry();}
if(qaBoot&&!bootRecovery.killed){ beginBoot();$('welcome').hidden=true;$('titleScreen').inert=false;document.body.classList.add('brand-loading');releaseEntryArt($('welcome'));paintTheme();loadGameStyles().then(()=>import('./bootguard.js')).catch(()=>showLoopDialog('failure')); }
translate();
if(document.documentElement.classList.contains('tri-an'))import('./landing_tri_an.js').then(m=>m.mountTriAn({strings,getLang:()=>lang})).catch(()=>{});
const statusText=document.querySelector('.brand-status [data-brand="status"]');if(statusText)statusText.setAttribute('data-brand-status','');
refreshBrandStatus();

const settings=document.getElementById('settingsDialog');
document.querySelectorAll('.diagnostics-open').forEach(b=>b.addEventListener('click',()=>settings.showModal()));
document.getElementById('settingsClose').onclick=()=>settings.close();

if (PUBLIC_SOLO) document.querySelectorAll('[data-community]').forEach(el => { if (!BRAND_LINKS[el.dataset.community]) el.hidden=true; });
mountGraphicsSettings();
window.addEventListener('hp-graphics-change',motion);

window.addEventListener('hp3d:world-started',()=>{
 releaseEntryArt($('titleScreen'));
 window.removeEventListener('hp3d:theme-change',paintTheme);
},{once:true});
if(bootRecovery.killed&&!hasIdentityCallback){
 const notice=document.createElement('p');notice.id='bootRecoveryNotice';notice.className='u3-out';notice.setAttribute('role','status');
 notice.textContent=bootRecovery.lite?(lang==='en'?'Memory ran low while loading. Switched to Lite.':'Máy hết bộ nhớ lúc tải, đã chuyển sang Nhẹ.'):(lang==='en'?'Loading was interrupted. Trying again.':'Lần tải trước bị gián đoạn. Đang thử lại.');
 document.body.append(notice);
 // Hotfix phone-A: vụn bộ nhớ cuối của lượt bị giết (chỉ TIER <= 1 hoặc ?memdiag ghi). Đọc ĐỒNG BỘ trước khi game mới ghi đè.
 let memCrumb=null;try{memCrumb=localStorage.getItem('hp3d.memcrumb');}catch{}
 if(memCrumb)import('./memdiag.js').then(m=>{const text=m.recoveryCrashLine({raw:memCrumb,lang});if(!text||!notice.isConnected)return;const line=document.createElement('span');line.className='boot-crash-line';line.style.display='block';line.textContent=text;notice.append(line);}).catch(()=>{});
 setTimeout(()=>notice.remove(),15000);
 // Resume only the already-approved boot. Net retains its age/identity/terms gates.
 // A loop only shows the loop dialog (its buttons are the gesture). Otherwise wait for a tap on Vào phố: an automatic
 // rebuild after an iOS memory kill crashes again before the player can act (hotfix phone-D).
 // Soát D: màn vào phố mới chưa qua thẻ (chưa nhập tuổi/tên/xác minh) thì KHÔNG được launch() thẳng — chờ chạm rồi mở thẻ.
 if(bootRecovery.loop&&!(ENTRY_V2&&!qaBoot&&!bootRecovery.entered))launch(bootRecovery.identity);else armRecoveryTap();
}
function armRecoveryTap(){
 pendingRecovery=()=>{$('brandEntryStatus').textContent='';return ENTRY_V2&&!qaBoot?cardEntry('recovery',{recovery:{...bootRecovery,tapped:true}}):launch(bootRecovery.identity);};
 // LANDING1: name the button the visitor actually sees (season label, solo label or the normal one).
 const again=strings[lang==='en'?'en':'vi'][document.documentElement.classList.contains('tri-an')?'taPlay':'play'];
 $('brandEntryStatus').textContent=(bootRecovery.saver?{vi:`Đã bật Tiết kiệm bộ nhớ (ít người đi bộ, nhìn gần hơn). Bấm “${again}” để thử lại.`,en:`Memory saver is on (fewer walkers, nearer view). Tap “${again}” to try again.`}:{vi:`Bấm “${again}” để thử lại.`,en:`Tap “${again}” to try again.`})[lang==='en'?'en':'vi'];
}
