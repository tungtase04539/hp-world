// D11 in-game surface. All player strings use textContent; the server remains the authority.
import { lang, onLangChange } from '../i18n.js';
import { setBindings, pressInteract } from '../input.js';
import { icon, toast, openDialog, setLargeText, setupRadial } from './port-kit.js';

const L=(vi,en)=>lang==='en'?en:vi;
const el=(tag,cls='',value='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=value;return x;};
const btn=(label,fn,primary=false)=>{const b=el('button','pc-btn'+(primary?' primary':''),label);b.type='button';b.onclick=fn;return b;};
const row=(root,...children)=>{const d=el('div','pc-platform-actions');d.append(...children);root.append(d);return d;};
let mounted=false,ctx,root,dialog,body,banner,partyBox,settings,currentScreen='mail';
const call=async(path,method='GET',data)=>{const r=await ctx.net.platform(path,method,data);if(!r.ok)throw Error(r.error||'network');return r.data;};
const msg=(m,error=false)=>toast(root,m,{error});
function applySettings(v){
  settings=v;setBindings(v.keys||{});ctx.cam.sensitivity=v.cameraSensitivity||1;ctx.cam.invert=!!v.invertCamera;ctx.cam.reduceMotion=!!v.reduceMotion;
  setLargeText(v.textScale>=1.2);document.documentElement.style.setProperty('--pc-size-text-scale',String(v.textScale||1));
  document.documentElement.dataset.pcColor=v.colorVision||'normal';
  document.documentElement.dataset.pcSubtitle=v.largeSubtitles?'large':'normal';
  document.documentElement.dataset.pcMotion=v.reduceMotion?'reduce':'normal';
}
const field=(host,label,type='text',value='')=>{const wrap=el('label','pc-platform-field',label),x=el(type==='textarea'?'textarea':'input','pc-input');if(type!=='textarea')x.type=type;x.value=value;wrap.append(x);host.append(wrap);return x;};
async function inbox(){
  const mails=await call('mail');
  body.append(el('h3','',L('Hộp thư Phố Cảng','Port City mail')));
  if(!mails.length)body.append(el('p','pc-muted',L('Chưa có thư mới, cứ đi dạo đã nhé.','No mail yet. Enjoy the city!')));
  for(const mail of mails){
    const card=el('article','pc-card');card.append(el('h4','',lang==='en'?mail.subjectEn:mail.subjectVi),el('p','',lang==='en'?mail.bodyEn:mail.bodyVi));
    const gifts=(mail.attachments||[]).map(a=>a.kind==='money'?`${a.amount} ₫`:a.itemId).join(' · ');
    card.append(el('p','pc-muted',gifts+' · '+new Date(mail.expiresAt).toLocaleDateString(lang==='en'?'en':'vi-VN')));
    const claim=btn(mail.claimedAt?L('Đã nhận','Claimed'):L('Nhận quà','Claim gift'),async()=>{try{await call('mail/'+mail.id+'/claim','POST',{});claim.disabled=true;claim.textContent=L('Đã nhận','Claimed');msg(L('Quà đã vào túi rồi nhé!','Your gift is in your bag!'));}catch(e){msg(e.message,true);}},true);
    claim.disabled=!!mail.claimedAt;card.append(claim);body.append(card);
  }
}
async function party(){
  const [p,invites]=await Promise.all([call('party'),call('party/invites')]);
  body.append(el('h3','',L('Nhóm bạn','Friends party')));
  if(p){for(const m of p.members)body.append(el('p','pc-card',m.display_name));row(body,btn(L('Rời nhóm','Leave party'),async()=>{try{await call('party/leave','POST',{});await show('party');}catch(e){msg(e.message,true);}}));}
  else body.append(el('p','pc-muted',L('Mời bạn để lập nhóm 2–4 người.','Invite friends to form a party of 2–4.')));
  for(const i of invites)row(body,el('span','',i.display_name),btn(L('Nhận lời','Accept'),async()=>{try{await call('party/accept','POST',{inviteId:i.id});await show('party');}catch(e){msg(e.message,true);}},true));
  if(p){const lines=el('div','pc-list'),input=field(body,L('Kênh nhóm (cần liên kết Google)','Party chat (Google link required)'));body.append(lines);
    const refresh=async()=>{const messages=await call('party/chat');lines.replaceChildren(...messages.map(m=>el('p','pc-card',`${m.display_name}: ${m.text}`)));};
    row(body,btn(L('Gửi nhóm','Send to party'),async()=>{try{await call('party/chat','POST',{text:input.value});input.value='';await refresh();}catch(e){msg(e.message,true);}},true),btn(L('Đọc lại','Refresh'),async()=>{try{await refresh();}catch(e){msg(e.message,true);}}));
    refresh().catch(()=>{});
  }
  const target=field(body,L('Mã tài khoản bạn bè','Friend account ID'));
  row(body,btn(L('Mời vào nhóm','Invite'),async()=>{try{await call('party/invite','POST',{to:target.value.trim()});msg(L('Đã gửi lời mời','Invite sent'));}catch(e){msg(e.message,true);}},true),
    btn(L('Đồng ý cho bạn tới chỗ mình','Allow a visit'),async()=>{try{await call('visit/consent','POST',{from:target.value.trim()});msg(L('Bạn có 1 phút để tới','Your friend has one minute'));}catch(e){msg(e.message,true);}}),
    btn(L('Đến chỗ bạn','Visit friend'),async()=>{try{await call('visit','POST',{targetId:target.value.trim()});dialog.close();}catch(e){msg(e.message,true);}}));
}
async function news(){
  body.append(el('h3','',L('Tin mới ở Phố Cảng','What is new in Port City')));
  for(const [kind,label] of [['announcement',L('Bảng thông báo','Notice board')],['whats_new',L('Có gì mới','What is new')],['faq',L('Hỏi đáp','FAQ')],['known_issue',L('Lỗi đã biết','Known issues')]]){
    const records=await call(kind);body.append(el('h4','',label));
    for(const r of records)body.append(el('p','pc-card',lang==='en'?r.en:r.vi));
  }
}
async function emotes(){
  body.append(el('h3','',L('Động tác cùng bạn','Gestures with friends')));
  const radial=el('div','pc-radial');radial.setAttribute('role','group');radial.setAttribute('aria-label',L('Bảng động tác','Gesture wheel'));
  const items=[['wave','Vẫy tay','Wave',1],['applause','Vỗ tay','Clap',3],['seat','Ngồi cùng','Sit together',0],['tea','Cụng trà đá','Cheers with iced tea',22],['camera','Tạo dáng','Photo pose',15]];
  for(const [name,vi,en,id] of items){const b=btn('',()=>{});b.dataset.value=String(id);b.setAttribute('aria-label',L(vi,en));b.title=L(vi,en);b.append(icon(name));radial.append(b);}
  body.append(radial);setupRadial(radial,value=>{const id=Number(value);dialog.close();if(id===0)setTimeout(pressInteract,0);else ctx.net.social.emote(id);});
  body.append(el('p','pc-muted',L('Cụng trà chỉ khi có người đứng gần. Ngồi ở ghế hoặc bậc bằng nút tương tác.','Tea cheers requires someone nearby. Use interact to sit at a bench or step.')));
}
async function referral(){
  const [r,self]=await Promise.all([call('referral'),call('profile/me')]);body.append(el('h3','',L('Mời bạn về phố','Invite friends')));
  const link=new URL(location.href);link.searchParams.set('ref',self.id+'.'+r.code);
  const code=field(body,L('Link của bạn','Your link'),'text',link.href);code.readOnly=true;
  body.append(el('p','pc-muted',L('Cả hai nhận khung trang trí khi bạn mới xong nhập môn và liên kết Google.','Both receive a decorative frame after your friend finishes onboarding and links Google.')));
  for(const i of r.invites)body.append(el('p','pc-card',`${i.invitee_id} · ${i.status}`));
  const raw=new URL(location.href).searchParams.get('ref')||'',parts=raw.split('.');
  const source=field(body,L('Mã tài khoản người mời','Inviter account ID'),'text',parts.length===2?parts[0]:''),ref=field(body,L('Mã mời','Invite code'),'text',parts.length===2?parts[1]:'');
  row(body,btn(L('Dùng mã mời','Use code'),async()=>{try{await call('referral/redeem','POST',{inviterId:source.value.trim(),code:ref.value.trim()});msg(L('Đã ghi lời mời','Invite recorded'));}catch(e){msg(e.message,true);}},true),
    btn(L('Nhận quà sau nhập môn','Claim after onboarding'),async()=>{try{await call('referral/finish','POST',{});msg(L('Quà đã vào túi','Gift claimed'));}catch(e){msg(e.message,true);}}));
}
async function push(){
  body.append(el('h3','',L('Thông báo đẩy','Push notifications')));
  body.append(el('p','pc-muted',L('Chỉ bật khi bạn chọn. Có thể tắt bất cứ lúc nào. Tối đa 3 tin mỗi ngày.','Only enabled when you choose. Turn off anytime. Up to 3 per day.')));
  body.append(el('p','pc-card',L('Android: mở menu trình duyệt → Thêm vào màn hình chính hoặc Cài đặt ứng dụng.','Android: open the browser menu → Add to Home screen or Install app.')));
  body.append(el('p','pc-card',L('iPhone/iPad: mở bằng Safari → Chia sẻ → Thêm vào Màn hình chính. Mở ứng dụng từ biểu tượng mới rồi bật thông báo.','iPhone/iPad: open in Safari → Share → Add to Home Screen. Open the new app icon, then enable notifications.')));
  if(!('PushManager' in window)||!('serviceWorker' in navigator)){body.append(el('p','pc-warning',L('Trình duyệt này chưa hỗ trợ.','This browser does not support push.')));return;}
  const registration=await navigator.serviceWorker.ready;
  const existing=await registration.pushManager.getSubscription();
  row(body,btn(L('Bật thông báo','Enable notifications'),async()=>{
    try{if(Notification.permission!=='granted' && await Notification.requestPermission()!=='granted')return;
      const key=(await call('push/key')).publicKey;
      const bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
      const sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      await call('push/subscribe','POST',sub.toJSON());msg(L('Đã bật thông báo','Notifications enabled'));
    }catch(e){msg(e.message,true);}},true),
    btn(L('Tắt thông báo','Disable notifications'),async()=>{try{const s=await registration.pushManager.getSubscription();if(s){await call('push/unsubscribe','POST',{endpoint:s.endpoint});await s.unsubscribe();}msg(L('Đã tắt thông báo','Notifications disabled'));}catch(e){msg(e.message,true);}}));
  if(existing)body.append(el('p','pc-success',L('Đang bật trên thiết bị này','Enabled on this device')));
}
async function profile(){
  const self=await call('profile/me');
  await showProfile(self.id,self.id);
}
async function showProfile(id,myId){
  body.replaceChildren();
  const target=field(body,L('Mã tài khoản cần xem','Account ID to view'),'text',id);
  row(body,btn(L('Xem hồ sơ','View profile'),async()=>{try{await showProfile(target.value.trim());}catch(e){msg(e.message,true);}},true));
  const p=await call('profile/'+id),self=myId|| (await call('profile/me')).id;
  body.append(el('h3','',p.name),el('p','pc-card',`${L('Danh hiệu','Title')}: ${p.title||'—'} · ${L('Cấp nghề','Job level')}: ${p.job_level||1} · ${L('Hội','Guild')}: ${p.guild||'—'}`));
  body.append(el('p','pc-muted',`${L('Dấu hộ chiếu','Passport stamps')}: ${(p.stamps||[]).join(', ')||'—'}`));
  if(p.photo){const img=el('img');img.src=ctx.net.platformAsset('photo/'+p.photo);img.alt=L('Ảnh trong game','In-game photo');img.width=320;body.append(img);}
  if(id!==self){row(body,
    btn(L('Tạo mã kết bạn để chia sẻ','Create friend code to share'),async()=>{try{const r=await ctx.net.social.http.makeCode();if(!r.ok)throw Error(r.error);msg(L('Gửi mã này cho bạn nhập trong mục Bạn bè: ','Share this code for your friend to enter in Friends: ')+r.code);}catch(e){msg(e.message,true);}}),
    btn(L('Mời nhóm','Invite to party'),async()=>{try{await call('party/invite','POST',{to:id});msg(L('Đã gửi lời mời','Invite sent'));}catch(e){msg(e.message,true);}}),
    btn(L('Báo cáo','Report'),async()=>{try{await call('profile/'+id+'/report','POST',{});msg(L('Đã gửi báo cáo','Report sent'));}catch(e){msg(e.message,true);}}));return;}
  const photos=await call('photos');for(const x of photos){const b=btn(new Date(x.created_at).toLocaleString(),async()=>{try{await call('profile','POST',{title:p.title,highlight:p.highlight,photo:x.id});msg(L('Đã chọn ảnh','Photo selected'));}catch(e){msg(e.message,true);}});body.append(b);}
  row(body,btn(L('Chụp ảnh trong game','Take in-game photo'),async()=>{try{const source=ctx.renderer.domElement,canvas=document.createElement('canvas');canvas.width=384;canvas.height=216;canvas.getContext('2d').drawImage(source,0,0,384,216);const image=canvas.toDataURL('image/webp',.7);await call('photos','POST',{image});await show('profile');}catch(e){msg(e.message,true);}},true));
}
async function options(){
  const v=(await call('settings')).value;applySettings(v);body.append(el('h3','',L('Dễ dùng hơn','Accessibility and controls')));
  const sensitivity=field(body,L('Độ nhạy camera (0.2–3)','Camera sensitivity (0.2–3)'),'number',v.cameraSensitivity);sensitivity.min='.2';sensitivity.max='3';sensitivity.step='.1';
  const textScale=field(body,L('Cỡ chữ (1–1.5)','Text size (1–1.5)'),'number',v.textScale);textScale.min='1';textScale.max='1.5';textScale.step='.1';
  const select=(label,values,selected)=>{const wrap=el('label','pc-platform-field',label),s=el('select','pc-input');for(const [value,name] of values){const o=el('option','',name);o.value=value;s.append(o);}s.value=selected;wrap.append(s);body.append(wrap);return s;};
  const color=select(L('Chế độ màu','Color vision'),[['normal',L('Bình thường','Normal')],['red-green',L('Đỏ-lục','Red-green')],['blue-yellow',L('Xanh-vàng','Blue-yellow')]],v.colorVision);
  const check=(label,checked)=>{const wrap=el('label','pc-switch'),x=el('input');x.type='checkbox';x.checked=checked;wrap.append(x,document.createTextNode(label));body.append(wrap);return x;};
  const invert=check(L('Đảo trục camera','Invert camera'),v.invertCamera),subtitle=check(L('Phụ đề to, nền tối','Large subtitles with dark background'),v.largeSubtitles),motion=check(L('Giảm chuyển động','Reduce motion'),v.reduceMotion);
  const keyInputs={};for(const [k,label] of [['forward',L('Đi tới','Forward')],['back',L('Đi lùi','Back')],['left',L('Sang trái','Left')],['right',L('Sang phải','Right')],['jump',L('Nhảy','Jump')],['interact',L('Tương tác','Interact')]]){const x=field(body,label,'text',v.keys?.[k]||({forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',interact:'KeyE'})[k]);x.readOnly=true;x.addEventListener('keydown',e=>{e.preventDefault();e.stopPropagation();x.value=e.code;});keyInputs[k]=x;}
  row(body,btn(L('Lưu thiết lập','Save settings'),async()=>{try{const keys=Object.fromEntries(Object.entries(keyInputs).map(([k,x])=>[k,x.value]));const next={...v,keys,cameraSensitivity:Number(sensitivity.value),textScale:Number(textScale.value),colorVision:color.value,invertCamera:invert.checked,largeSubtitles:subtitle.checked,subtitleBackdrop:true,reduceMotion:motion.checked};const r=await call('settings','POST',next);applySettings(r.value);msg(L('Đã lưu thiết lập','Settings saved'));}catch(e){msg(e.message,true);}},true));
}
const screens={mail:inbox,party,emotes,news,profile,referral,push,settings:options};
async function show(screen){currentScreen=screen;body.replaceChildren();dialog.scrollTop=0;try{await screens[screen]();}catch(e){body.append(el('p','pc-error',e.message));}}
function shell(){
  const style=el('link');style.rel='stylesheet';style.href=new URL('../../css/platform.css',import.meta.url).href;document.head.append(style);
  root=el('div','pc-kit');document.body.append(root);
  const launch=btn(L('Phố Cảng','Port City'),()=>openDialog(dialog,launch),true);launch.classList.add('pc-platform-launch');launch.prepend(icon('map'));root.append(launch);
  dialog=el('dialog','pc-dialog pc-platform-dialog');const title=el('h2','',L('Sổ tay Phố Cảng','Port City desk'));dialog.append(title);
  const nav=el('div','pc-platform-actions');
  const navItems=[['mail','Thư','Mail'],['party','Nhóm','Party'],['emotes','Động tác','Gestures'],['news','Tin mới','News'],['profile','Hồ sơ','Profile'],['referral','Mời bạn','Invite'],['push','Thông báo','Push'],['settings','Tuỳ chỉnh','Settings']];
  const paintNav=()=>nav.replaceChildren(...navItems.map(([key,vi,en])=>btn(L(vi,en),()=>show(key))));paintNav();
  dialog.append(nav);body=el('div','pc-platform-body');dialog.append(body);const close=btn(L('Đóng','Close'),()=>dialog.close());dialog.append(close);root.append(dialog);
  dialog.addEventListener('close',()=>ctx.releaseKeys?.());launch.addEventListener('click',()=>show('mail'));
  banner=el('aside','pc-panel pc-platform-banner');root.append(banner);
  partyBox=el('aside','pc-panel pc-platform-party');partyBox.hidden=true;root.append(partyBox);
  onLangChange(()=>{launch.replaceChildren(icon('map'),document.createTextNode(L('Phố Cảng','Port City')));title.textContent=L('Sổ tay Phố Cảng','Port City desk');close.textContent=L('Đóng','Close');paintNav();show(currentScreen);refresh();});
}
async function refresh(){
  try{const [ann,p]=await Promise.all([call('announcement'),call('party')]);
    banner.replaceChildren(ann[0]?el('span','pc-platform-ticker-text',lang==='en'?ann[0].en:ann[0].vi):'');banner.hidden=!ann.length;
    partyBox.replaceChildren(el('b','',L('Nhóm bạn','Party')),...(p?.members||[]).map(m=>el('p','',m.display_name)));partyBox.hidden=!p;
    const updates=await call('whats_new'),latest=updates[0];if(latest){const key='hp3d.platform.news.'+latest.id+'.'+latest.revision;if(!localStorage.getItem(key)){localStorage.setItem(key,'1');openDialog(dialog);show('news');}}
  }catch{}
}
export function init(game){if(mounted||!game?.net)return;mounted=true;ctx=game;shell();call('settings').then(r=>applySettings(r.value)).catch(()=>{});refresh();setInterval(refresh,30000);}
