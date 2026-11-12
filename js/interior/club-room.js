import {HQ_ITEMS,HQ_THEMES} from '../shared/club_headquarters.js';
export function mountClubRoom({host,room,call,button,refresh,account}){
 const en=document.documentElement.lang==='en',tr=(vi,eng)=>en?eng:vi,club=room.club;
 const make=(tag,text,parent=host)=>{const n=document.createElement(tag);if(text)n.textContent=text;parent.append(n);return n;};
 make('p',`${tr('Cấp Hội','Club level')} ${club.level}/10 · ${tr('Thành viên và khách mời','Members and invited guests')}`);
 const bulletin=make('blockquote',club.notice||tr('Bảng tin chưa có thông báo.','No notice posted yet.'));bulletin.className='clubInteriorBulletin';
 const status=make('p');status.role='status';
 const errors={hq_layout_changed:tr('Bố trí đã đổi. Đang tải bản mới; hãy chỉnh lại nhé.','The layout changed. Loading the latest version; please edit again.'),hq_layout_invalid:tr('Đồ chưa mở hoặc vị trí chồng nhau/chặn lối đi.','An item is locked or its position overlaps another item or the walkway.'),role_required:tr('Cán sự trở lên mới được bố trí và mời khách.','Officers and above can decorate and invite guests.'),bad_target:tr('Kiểm tra mã tài khoản từ 16 tuổi nhé.','Check the account code; guests must be aged 16+.'),hq_guest_limit:tr('Trụ sở đã đủ 10 lời mời khách.','The headquarters has ten active guest invitations.')};
 const key='hp3d.interior.hq.pending.'+account;let pending;
 try{pending=JSON.parse(sessionStorage.getItem(key)||'null');}catch{}
 let retry;
 const showRetry=()=>{if(!retry)retry=button(host,tr('Thử lại lượt trụ sở','Retry headquarters request'),()=>send(pending));retry.hidden=!pending;};
 async function send(body){
  if(pending&&JSON.stringify(pending)!==JSON.stringify(body)){status.textContent=tr('Thử lại lượt đang chờ trước nhé.','Retry the pending request first.');return;}
  try{
   pending=body;sessionStorage.setItem(key,JSON.stringify(body));
   await call(body);sessionStorage.removeItem(key);pending=null;showRetry();await refresh();status.textContent=tr('Đã lưu.','Saved.');
  }catch(err){
   if(!['network','offline','service_unavailable','rate_limited'].includes(err.message)){sessionStorage.removeItem(key);pending=null;}
   status.textContent=errors[err.message]||tr('Chưa lưu được. Thử lại lượt này nhé.','Could not save. Retry this request.');
   showRetry();if(err.message==='hq_layout_changed')await refresh();
  }
 }
 if(pending){status.textContent=tr('Có lượt đang chờ; thử lại cùng mã để tránh lặp.','An action is pending; retry the same request.');showRetry();}
 if(!club.canDecorate){make('p',tr('Cán sự trở lên có thể bố trí phòng và mời khách.','Officers and above can arrange the room and invite guests.'));return;}
 const controls=make('details'),summary=make('summary',tr('Bố trí & khách mời','Layout & guests'),controls);summary.className='pc-btn';
 const draft=structuredClone(club.layout);
 function input(label,type,value){const l=make('label',label,controls);l.className='pc-field';const i=make('input',null,l);i.className='pc-input';i.setAttribute('aria-label',label);i.type=type;i.value=value;return i;}
 function select(label,options){const l=make('label',label,controls);l.className='pc-field';const s=make('select',null,l);s.className='pc-input';s.setAttribute('aria-label',label);for(const [value,text]of options){const o=make('option',text,s);o.value=value;}return s;}
 const theme=select(tr('Màu phòng','Room colour'),HQ_THEMES.slice(0,Math.min(club.level,6)).map((c,i)=>[c,`${tr('Màu','Colour')} ${i+1}`]));theme.value=draft.theme;
 const item=select(tr('Đồ đã mở','Unlocked furniture'),HQ_ITEMS.filter(i=>i.level<=club.level).map(i=>[i.id,i[en?'en':'vi']]));
 make('p',tr('Đặt tối đa 20 món. X: 4–22; Z: 3–5 hoặc 9–14. Giữ trống lối giữa phòng.','Place up to 20 items. X: 4–22; Z: 3–5 or 9–14. Keep the central walkway clear.'),controls);
 const x=input(tr('Vị trí X','Position X'),'number','6'),z=input(tr('Vị trí Z','Position Z'),'number','4');x.min=4;x.max=22;z.min=3;z.max=14;
 const rotation=select(tr('Hướng','Rotation'),[0,1,2,3].map(n=>[n,n*90+'°'])),list=make('div',null,controls);
 function render(){list.replaceChildren();draft.items.forEach((p,i)=>{const row=make('p',`${HQ_ITEMS.find(f=>f.id===p.item)?.[en?'en':'vi']||p.item} (${p.x}, ${p.z}) `,list);button(row,tr('Cất món này','Remove item'),()=>{draft.items.splice(i,1);render();});});}
 button(controls,tr('Thêm vào bố trí','Add to layout'),()=>{if(draft.items.length<20){draft.items.push({item:item.value,x:Number(x.value),z:Number(z.value),rotation:Number(rotation.value)});render();}});
 button(controls,tr('Lưu bố trí','Save layout'),()=>send({action:'hq_layout',layout:{...draft,theme:theme.value},requestId:crypto.randomUUID()}));render();
 const target=input(tr('Mã tài khoản khách','Guest account code'),'text','');target.maxLength=36;
 button(controls,tr('Mời khách 24 giờ','Invite guest for 24 hours'),()=>send({action:'hq_invite',target:target.value.trim(),requestId:crypto.randomUUID()}));
 for(const guest of club.guests){const row=make('p',`${guest.account_id} · ${new Date(guest.expires_at).toLocaleString(en?'en':'vi')}`,controls);button(row,tr('Thu hồi lời mời','Revoke invitation'),()=>send({action:'hq_revoke',target:guest.account_id,requestId:crypto.randomUUID()}));}
}
