// Lightweight front door. Do not import game modules or probe WebGL before the play gesture.
import { PUBLIC_SOLO } from './solo.js';
import {BRAND_LINKS} from './brand_config.js';
import { loadGraphicsSettings, mountGraphicsSettings } from './graphics_settings.js';
import {icon} from './ui/port-kit.js';
const $=id=>document.getElementById(id);
for(const key of ['zalo','discord']){const el=document.querySelector(`[data-community="${key}"]`);const url=BRAND_LINKS[key];if(el&&/^https:\/\//.test(url)){el.href=url;el.target='_blank';el.rel='noopener noreferrer';el.removeAttribute('aria-disabled');el.removeAttribute('title');}}
document.querySelector('[data-brand="terms"]').href=BRAND_LINKS.terms;
const strings={vi:{eyebrow:'HẢI PHÒNG · THÀNH PHỐ CỦA NHỮNG CUỘC GẶP',tagline:'Một ngày sống ở Phố Cảng',intro:'Qua phố cũ, ghé bến sông. Chọn một nghề, gặp vài người bạn — rồi viết câu chuyện của riêng mình.',play:'CHƠI NGAY',note:'Miễn phí · Máy tính & điện thoại · Từ 16 tuổi',more:'Dạo một vòng trước',place:'Sông Cấm, một chiều đầy gió.',features:'Phố quen. Cuộc sống mới. Chuyện của bạn.',f1:'Phố thật, tỉ lệ 1:1',d1:'Từ Nhà hát lớn đến những con phố bên sông.',f2:'8 nghề để bắt đầu',d2:'Tự kiếm những đồng đầu tiên, sắm đồ, chọn chiếc xe yêu thích.',f3:'Mỗi góc phố, một câu chuyện',d3:'Gặp người trong phố, theo truyện và nhận nhiệm vụ.',f4:'Nắng lên, phố lên đèn',d4:'Ngày đêm và thời tiết làm mỗi lần trở về một khác.',f5:'Có bạn, phố vui hơn',d5:'Kết bạn, hẹn gặp, trò chuyện bằng mic khi máy chủ hỗ trợ.',privacy:'Chính sách dữ liệu',terms:'Điều khoản',social:'Nhóm cộng đồng đang chuẩn bị',ageTitle:'Hẹn gặp bạn trong phố',ageLabel:'Năm sinh của bạn',ageNote:'Phố Cảng dành cho người từ 16 tuổi. Năm sinh dùng để kiểm tra tuổi trên thiết bị; máy chủ xác nhận tuổi khi tạo tài khoản.',ageGo:'Vào phố',ageBlocked:'Bạn cần đủ 16 tuổi để chơi Phố Cảng.',failure:'Chưa tải được thành phố. Bấm để thử lại.',loading:'Đang chuẩn bị con phố của bạn…'},en:{eyebrow:'HẢI PHÒNG · A CITY OF EVERYDAY ENCOUNTERS',tagline:'A day to call your own',intro:'Old streets, a river breeze. Pick a job, meet a few friends — and make this city your story.',play:'PLAY NOW',note:'Free · Desktop & mobile · Ages 16+',more:'Take a look around',place:'An evening breeze by sông Cấm (Cấm River).',features:'Familiar streets. New beginnings. Your story.',f1:'Real streets, at 1:1 scale',d1:'From Nhà hát lớn (Opera House) to the riverside streets.',f2:'8 ways to earn your start',d2:'Earn your first coins, dress your way and find your favorite ride.',f3:'A story around every corner',d3:'Meet the locals, follow stories and take on quests.',f4:'From sunlight to streetlights',d4:'Weather and the day/night cycle bring the city to life.',f5:'Better with friends',d5:'Meet friends and chat by mic when supported by the server.',privacy:'Privacy',terms:'Terms',social:'Community groups are being prepared',ageTitle:'See you in the city',ageLabel:'Your birth year',ageNote:'Phố Cảng is for ages 16+. The year is checked on this device; the server confirms age during account creation.',ageGo:'Enter the city',ageBlocked:'You must be at least 16 to play Phố Cảng.',failure:'The city could not load. Tap to retry.',loading:'Getting your neighborhood ready…'}};
if (PUBLIC_SOLO) { const solo = {"vi": {"intro": "Dạo phố Hải Phòng, ghé bến sông và khám phá theo nhịp của bạn.", "f2": "Đi bộ hay lên xe", "d2": "Thử xe máy, xe đạp và những chiếc ô tô đỗ trong phố.", "f3": "Gặp người trong phố", "d3": "Chọn nhân vật nam hoặc nữ, gặp người hướng dẫn và làm nhiệm vụ khám phá.", "f5": "Chơi cùng bạn bè — sắp mở", "d5": "Bản hiện tại dành cho một người chơi.", "ageNote": "Dành cho người từ 16 tuổi. Năm sinh chỉ được kiểm tra trên thiết bị, theo tuổi nhỏ nhất có thể."}, "en": {"intro": "Walk through Hải Phòng, stop by the river and explore at your own pace.", "f2": "Walk or take a ride", "d2": "Try motorbikes, bicycles and parked cars around the city.", "f3": "Meet the locals", "d3": "Choose a male or female character, meet your guide and complete discovery quests.", "f5": "Play with friends — coming later", "d5": "This version is for one player.", "ageNote": "Ages 16+. Your birth year is checked only on this device, using the youngest possible age."}}; for (const l of ['vi','en']) Object.assign(strings[l], solo[l]); }
// Keep the invitation tied to the immutable site mode resolved by solo.js.
// The online entry still goes through D9; the solo entry keeps its local age gate.
const invitation = PUBLIC_SOLO ? {
  vi: { tagline:'Ghé Hải Phòng, dạo một vòng phố', intro:'Đi dọc phố, ghé bờ sông và nghe người trong phố kể chuyện. Bản này dành cho một người chơi; bạn tự chọn lối đi của mình.', play:'Vào dạo phố', note:'Máy tính & điện thoại · 16+ · Tải thành phố sau khi vào; chọn chất lượng trong Cài đặt', f5:'Dạo phố một mình', d5:'Khám phá theo nhịp của bạn. Chơi cùng bạn bè cần bản online.' },
  en: { tagline:'Take a walk through Hải Phòng', intro:'Explore Hải Phòng, a port city in northern Vietnam. Walk its streets, stop by the river and hear local stories. This version is for one player.', play:'Explore the city', note:'Desktop & mobile · Ages 16+ · City loads after entry; choose quality in Settings', f5:'Explore on your own', d5:'Take your time here. Playing with friends requires the online version.' }
} : {
  vi: { tagline:'Ghé Hải Phòng, dạo một vòng phố', intro:'Đi một vòng phố, gặp bạn và nghe người trong phố kể chuyện nghề. Bản online cần đăng nhập để cùng nhau khám phá.', play:'Vào phố', note:'Máy tính & điện thoại · 16+ · Tải thành phố sau khi vào; chọn chất lượng trong Cài đặt', f5:'Hẹn bạn trong phố', d5:'Gặp nhau và dạo phố khi đã đăng nhập vào bản online.' },
  en: { tagline:'Take a walk through Hải Phòng', intro:'Explore Hải Phòng, a port city in northern Vietnam. Meet friends and hear local stories about their work. Sign in to explore together online.', play:'Enter the city', note:'Desktop & mobile · Ages 16+ · City loads after entry; choose quality in Settings', f5:'Meet in the city', d5:'Meet up and explore after signing in to the online version.' }
};
for (const l of ['vi','en']) Object.assign(strings[l], invitation[l], {guide:l==='vi'?'Cẩm nang cư dân mới':'New resident guide'});
let lang='vi',loading=false;
function translate(){document.querySelectorAll('[data-brand]').forEach(el=>{el.textContent=strings[lang][el.dataset.brand]||'';});$('brandLang').textContent=lang==='vi'?'EN':'VI';document.documentElement.lang=lang;for(const id of ['brandGuide','brandGuideFooter'])$(id).href='cam-nang/'+(lang==='en'?'?lang=en':'');if($('brandGoogleLabel'))$('brandGoogleLabel').textContent=lang==='vi'?'Đăng nhập bằng Google':'Sign in with Google';}
$('brandLang').onclick=()=>{lang=lang==='vi'?'en':'vi';translate();};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function motion(){let lite=new URLSearchParams(location.search).get('quality')==='lite';try{lite ||= localStorage.getItem('hp3d.quality')==='lite';}catch{}const graphics=loadGraphicsSettings();const still=reduced.matches||lite||graphics.quality==='low'||graphics.battery||(navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||navigator.connection?.saveData;document.documentElement.classList.toggle('brand-still',!!still);}
motion();reduced.addEventListener('change',motion);
document.querySelector('.brand-hero').addEventListener('pointermove',e=>{if(document.documentElement.classList.contains('brand-still'))return;const el=e.currentTarget;el.style.setProperty('--bx',`${(e.clientX/innerWidth-.5)*10}px`);el.style.setProperty('--by',`${(e.clientY/innerHeight-.5)*7}px`);},{passive:true});
function loadGameStyles(){return Promise.all([...document.querySelectorAll('link[data-game-css]')].map(el=>new Promise((resolve,reject)=>{if(!el.disabled){resolve();return;}el.addEventListener('load',resolve,{once:true});el.addEventListener('error',reject,{once:true});el.disabled=false;})));}
async function launch(identity=false){
  if(loading)return;loading=true;
  try{
    await loadGameStyles();
    $('welcome').hidden=true;$('brandAge').close();$('titleScreen').inert=false;document.documentElement.dataset.brandLang=lang;document.body.classList.add('brand-loading');
    window.addEventListener('hp3d:boot-ready', () => $('startBtn').click(), { once:true });
    document.dispatchEvent(new CustomEvent('phocang:entered',{detail:{identity}}));
    await import('./bootguard.js');
  }catch{loading=false;$('brandAge').close();$('welcome').hidden=false;document.body.classList.remove('brand-loading');$('brandPlayLabel').textContent=strings[lang].failure;$('brandPlay').onclick=()=>location.reload();}
}
let entering=false;
async function identityEntry(login=false){
  if(entering||loading)return;entering=true;$('brandPlay').disabled=true;
  try {
    if (PUBLIC_SOLO) { if (!login) { $('brandAge').showModal(); $('brandYear').focus(); } return; }
    const {entryContext,enterIdentity}=await import('./entry.js');
    const ctx=await entryContext();
    if(!ctx){if(login)throw new Error('Google chưa sẵn sàng / Google unavailable');$('brandAge').showModal();$('brandYear').focus();return;}
    if(await enterIdentity(ctx,{login,lang}))launch(true);
  }catch(e){$('brandPlayLabel').textContent=lang==='vi'?'Chưa đăng nhập được. Hãy thử lại.':'Unable to sign in. Please retry.';}
  finally{entering=false;$('brandPlay').disabled=false;}
}
$('brandPlay').onclick=()=>identityEntry();
const google=document.createElement('button');google.id='brandGoogle';google.type='button';google.className='pc-btn';const googleLabel=document.createElement('span');googleLabel.id='brandGoogleLabel';google.append(icon('save'),googleLabel);google.onclick=()=>identityEntry(true);if (!PUBLIC_SOLO) $('brandPlay').after(google);
if(!PUBLIC_SOLO && (new URLSearchParams(location.search).has('code')||new URLSearchParams(location.search).has('error'))) identityEntry();
$('brandAgeClose').onclick=()=>$('brandAge').close();
$('brandAgeForm').onsubmit=e=>{e.preventDefault();const year=Number($('brandYear').value),now=new Date().getFullYear();if(!Number.isInteger(year)||year<1900||year>now-17){$('brandAgeError').textContent=strings[lang].ageBlocked;return;}try{sessionStorage.setItem('phocang.age16','1');}catch{}launch();};
// Existing automation explicitly opts in to game boot; public visits stay lightweight.
if(['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('qa')==='1'){ $('welcome').hidden=true;$('titleScreen').inert=false;document.body.classList.add('brand-loading');loadGameStyles().then(()=>import('./bootguard.js')); }
translate();

const settings=document.getElementById('settingsDialog');
document.querySelectorAll('.diagnostics-open').forEach(b=>b.addEventListener('click',()=>settings.showModal()));
document.getElementById('settingsClose').onclick=()=>settings.close();

if (PUBLIC_SOLO) document.querySelectorAll('[data-community]').forEach(el => { if (!BRAND_LINKS[el.dataset.community]) el.hidden=true; });
mountGraphicsSettings();
window.addEventListener('hp-graphics-change',motion);
