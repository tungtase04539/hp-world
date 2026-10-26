import {CLUES,exploration} from './exploration.js';
import {LANDMARKS} from '../landmarks.js';
import {setDestination} from './index.js';
import {on} from '../gamehooks.js';
const text = o => o?.[document.documentElement.lang==='en'?'en':'vi']||'';
const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
const el=(host,tag,value,cls)=>{const n=document.createElement(tag);if(value)n.textContent=value;if(cls)n.className=cls;host.append(n);return n;};
let cleanup=()=>{};
export function unmountExploration(){cleanup();cleanup=()=>{};}
export function mountExploration(host,ctx){
 unmountExploration();host.classList.add('mech8-book');
 let feedback='',paintKey='',lastPaint=0,timed=false;
 const button=(parent,label,fn)=>{const b=el(parent,'button',label,'pc-btn');b.type='button';b.dataset.focus=label;b.onclick=fn;return b;};
 const clockText=now=>exploration.elapsed(now)<=90?`${Math.max(0,90-exploration.elapsed(now))} s · ${tr('không ảnh hưởng tem','does not affect stamps')}`:tr('Hết nhịp thử — bạn vẫn tìm tiếp được, không mất tiến độ.','Pace trial ended — keep exploring; your progress is safe.');
 function paint(force=false){
  const now=performance.now();if(!force&&now-lastPaint<500)return;lastPaint=now;
  const p=ctx.game?.pState?.pos||{},clue=CLUES.find(c=>c.id===exploration.selected),lm=LANDMARKS.find(l=>l.id===clue.id);
  const near=lm&&Math.hypot(p.x-lm.x,p.z-lm.z)<=12;
  const key=[clue.id,near,exploration.read.size,feedback,timed,document.documentElement.lang].join(':');
  if(!force&&key===paintKey){const clock=host.querySelector('.mech8-clock');if(clock&&clock.textContent!==clockText(now))clock.textContent=clockText(now);return;}paintKey=key;
  const focus=host.contains(document.activeElement)?document.activeElement.dataset.focus:null;
  host.replaceChildren();el(host,'h2',tr('Ngõ ngách & tem','Lanes & stamps'));
  el(host,'p',tr('Đi bộ để nét ngõ nhỏ hiện màu vàng nâu trên bản đồ. Đường chính luôn có sẵn. Chọn manh mối, nhìn quanh rồi đọc bảng thật.','Walk to reveal small lanes in gold on the map. Main roads stay visible. Pick a clue, look around, then read the real board.'));
  el(host,'p',tr('Sổ này nhớ nơi bạn đã quan sát. Mở hộ chiếu để xem tem đã nhận sau khi đọc bảng.','This book remembers what you observed. Open your passport to see stamps received after reading a board.'),'phoneMuted');
  const progress=el(host,'progress',null,'pc-progress');progress.max=3;progress.value=exploration.read.size;progress.setAttribute('aria-label',tr('Manh mối đã giải','Clues solved'));
  el(host,'p',`${exploration.read.size}/3 · ${tr('manh mối đã giải','clues solved')}`);
  const nav=el(host,'div',null,'mech8-choices');
  CLUES.forEach((c,i)=>{const b=button(nav,`${exploration.read.has(c.id)?'✓ ':''}${tr('Chặng','Stage')} ${i+1}`,()=>{exploration.select(c.id,performance.now());feedback='';timed=false;changed();paint(true);});b.dataset.focus=c.id;b.setAttribute('aria-pressed',String(c.id===clue.id));});
  const card=el(host,'article',null,'pc-card mech8-clue');el(card,'strong',tr(`Chặng ${CLUES.indexOf(clue)+1} · ${['Tập tìm','Đổi dấu hiệu','Tự chọn nhịp'][CLUES.indexOf(clue)]}`,`Stage ${CLUES.indexOf(clue)+1} · ${['First steps','A different clue','Your own pace'][CLUES.indexOf(clue)]}`));
  el(card,'p',text(clue.cue));
  if(exploration.read.has(clue.id))el(card,'p',tr('✓ Đã quan sát và đọc bảng. Mở hộ chiếu để xem tem đã được xác nhận.','✓ Observed and read the board. Open your passport to see confirmed stamps.'));
  else if(near){el(card,'p',text(clue.question));clue.choices.forEach((c,i)=>{const b=button(card,text(c),()=>{const result=exploration.observe(i,ctx.game?.pState?.pos, lm);feedback=result==='ready'?tr('Đúng dấu hiệu! Cất điện thoại, tới sát bảng (4 m), nhấn E / Tương tác để đọc.','That matches! Put the phone away, approach the board (4 m), then press E / Interact to read.'):result==='far'?tr('Bạn đã rời điểm quan sát. Tới gần bảng rồi thử lại.','You have left the viewing spot. Approach the board and try again.'):tr('Chưa khớp. Nhìn lại chi tiết trong manh mối rồi chọn lần nữa; không mất gì.','That does not match. Look again at the clue and retry; nothing is lost.');paint(true);});b.dataset.focus='answer'+i;});}
  else el(card,'p',tr('Chưa tới điểm quan sát. Hãy dùng manh mối để tìm bảng; đáp án mở khi ở gần.','Find the board using the clue; observation choices open when you are close.'));
  const status=el(card,'p',null,'mech8-feedback');status.setAttribute('role','status');status.setAttribute('aria-live','polite');queueMicrotask(()=>{if(status.isConnected)status.textContent=feedback;});
  if(CLUES.indexOf(clue)===2){const b=button(card,timed?tr('Dừng thử nhịp','Stop pace trial'):tr('Thử nhịp 90 giây (tuỳ chọn)','Try a 90-second pace (optional)'),()=>{timed=!timed;exploration.select(clue.id,performance.now());paint(true);});b.dataset.focus='timer';if(timed)el(card,'p',clockText(now),'mech8-clock');}
  if(lm&&exploration.known(lm.x,lm.z))button(card,tr('Chỉ đường tới bảng đã tìm','Route to the discovered board'),()=>{setDestination({...lm,label:text(lm.name)});ctx.openApp('maps');});
  else button(card,tr('Cần trợ giúp? Mở chỉ đường','Need help? Show directions'),()=>{if(lm)setDestination({...lm,label:text(lm.name)});ctx.openApp('maps');});
  button(host,tr('Cất điện thoại để quan sát','Put phone away to look around'),ctx.close);
  button(host,tr('Mở hộ chiếu trong sổ tay','Open passport in notebook'),()=>ctx.openApp('quests'));
  if(focus)[...host.querySelectorAll('[data-focus]')].find(b=>b.dataset.focus===focus)?.focus({preventScroll:true});
 }
 function changed(){window.dispatchEvent(new Event('hp:exploration-change'));}
 const off=on('frame',()=>paint());
 const update=()=>{feedback=tr('✓ Đã đọc bảng! Tiếp tục với một dấu hiệu khác nhé.','✓ Board read! Try another clue when you are ready.');paint(true);};
 window.addEventListener('hp:exploration-board',update);
 cleanup=()=>{off();window.removeEventListener('hp:exploration-board',update);host.classList.remove('mech8-book');};paint(true);
}
