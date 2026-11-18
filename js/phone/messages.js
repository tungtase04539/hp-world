import { QUICK_PHRASES } from '../shared/quickchat.js';
import { icon } from '../ui3/icon.js';
import { ACTION_RESULT, REPORT_REASON } from '../shared/protocol.js';
import { cleanOut } from '../ui/ime.js';
import { dialogueNodeAllowed } from '../shared/quest3.js';
import { story2Flags } from '../shared/story2.js';
import { getCallHistory, mountPhoneCall } from './call-history.js';
import { focusText } from '../ui/soft_focus.js';
import { tr, add, action, iconButton, body, tabs, tabCount, heading, status, row, searchField, lifecycle } from './social-ui.js';

export function storyMessages(progress, lang = 'vi') {
  const messages = [];
  for (const saved of progress) {
    const d = saved.choices?.dialogueDefinition;
    if (!d || d.version < 32) continue;
    const stop = ['done','claimed'].includes(saved.status) ? d.nodes.length : d.nodes.findIndex(n => n.id === saved.choices?.dialogue?.nodeId);
    for (const n of d.nodes.slice(0,Math.max(0,stop)+1)) {
      if (n.message && dialogueNodeAllowed(n,{flags:story2Flags(progress)})) messages.push({name:n.speakerName?.[lang] || 'Linh', text:n.text?.[lang] || n.text?.vi || ''});
    }
  }
  return messages;
}
export function registerMessages(registerPhoneApp, game = null) {
  let host, ctx, selected, current = 'all', off = [], ready = false, composing = false, root, logNode, dismissMenu, inboxTrigger;
  const life = lifecycle(), threads = new Map(), muted = new Set(), claiming = new Map(); let account, dmQueue=Promise.resolve();
  let historySource, historyOff;
  const phraseLabel = phrase => (ctx.lang==='en'?phrase.en:phrase.vi).replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u,'');
  const label = p => p?.label || p?.displayName || 'Linh';
  const fno = p => Number(p?.fno ?? p?.id);
  const progress = () => ctx.game?.questPhoneData?.().progress || [];
  const back = () => {const tools=root?.querySelector('.social-inbox-tools');if(tools&&!tools.hidden){tools.hidden=true;inboxTrigger?.focus();return true;}if(root?.querySelector('.social-menu')&&selected){dismissMenu?.();return true;} if (selected || current !== 'all') { selected = null; current = 'all'; render(); return true; } return false; };
  function collectHistory(net){
    if(!net?.social || historySource===net.social)return;
    historyOff?.();historySource=net.social;threads.clear();muted.clear();account=net.hudIdentity?.().playerId;
    // One bounded game-session subscriber also receives DMs while the phone is closed.
    historyOff=net.social.on('dm',event=>{
      const owner=net.hudIdentity?.().playerId;if(!owner)return;
      if(account!==owner){threads.clear();muted.clear();account=owner;}
      const id=Number(event.fno),log=threads.get(id)||[];log.push({...event});threads.set(id,log.slice(-100));
      if(threads.size>64)threads.delete(threads.keys().next().value);
      if(ctx?.net===net&&selected&&fno(selected)===id)paintLog();
    });
  }
  collectHistory(game?.net);
  const app = {id:'messages', title:{vi:'Tin nhắn',en:'Messages'}, icon:'messages', order:3, solo:true, unified:true,
    mount(node,context,params) {
      app.unmount(); host=node; ctx=context; life.mount(ctx);
      collectHistory(ctx.net);
      const owner=ctx.net?.hudIdentity?.().playerId;
      if(account!==owner){threads.clear();muted.clear();account=owner;}
      off.push(ctx.net?.social?.on?.('trust',()=>{if(selected?.kind==='player')openThread(selected);}));
      app.onParams(params);
    },
    onParams(params={}) {
      selected=null; current=params?.tab || 'all';
      if(params?.tab==='calls'&&params.who){life.next();root=body(host);header(tr(ctx,'Cuộc gọi','Call'));mountPhoneCall(root,ctx,params.who);return true;}
      if(params?.who){openThread(params.who);return true;}
      render(); return true;
    },
    onBack:back,
    unmount(){life.dispose();off.forEach(fn=>fn?.());off=[];host=null;ctx=null;selected=null;ready=false;logNode=null;dismissMenu=null;inboxTrigger=null;},
  };
  registerPhoneApp(app);
  function header(title, subtitle='') {
    ctx.shell?.setHeader({title,subtitle,action:null,onBack:back});ctx.shell?.setTabs(null);
  }
  function render() {
    if(!host)return;
    const token=life.next();ready=false;root=body(host);root.classList.add('social-messages');header(tr(ctx,'Tin nhắn','Messages'));
    const search=searchField(root,tr(ctx,'Tìm người hoặc tin nhắn','Search people or messages'));
    const navigation=tabs(root,[['all',tr(ctx,'Tất cả','All')],['friends',tr(ctx,'Bạn bè','Friends')],['club',tr(ctx,'Hội','Club')],['mail',tr(ctx,'Thư quà','Gifts')]],current,id=>{current=id;selected=null;render();});
    if(current==='calls')heading(root,tr(ctx,'Lịch sử cuộc gọi','Call history'));
    const content=add(root,'div'); const note=status(root);const records=[];
    const paint=()=>{
      content.replaceChildren();
      for(const group of ['story','friends','club','mail','calls']) {
        const visible=records.filter(r=>r.group===group&&(current==='all'||current===group)&&(r.name+' '+r.preview).toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase()));
        if(!visible.length)continue;
        heading(content,({story:tr(ctx,'Dẫn chuyện','Story messages'),friends:tr(ctx,'Bạn bè','Friends'),club:tr(ctx,'Hội','Club'),mail:tr(ctx,'Thư quà','Gift mail'),calls:tr(ctx,'Cuộc gọi gần đây','Recent calls')})[group]);
        const list=add(content,'div',null,'social-list');visible.forEach(r=>{
          const wrap=r.mail?add(list,'article',null,'social-mail-row'):list;
          const item=row(wrap,r.name,r.preview,r.run,r.online);if(group==='story')item.classList.add('social-story');
          if(group==='club'||group==='mail'){const lead=item.querySelector('.social-avatar');lead.replaceChildren(icon(group==='club'?'flag':'gift',{size:24}));lead.classList.add(group==='club'?'social-club-icon':'social-gift-icon');}
          if(r.mail){const amount=(r.mail.attachments||[]).filter(a=>a.kind==='money').reduce((sum,a)=>sum+a.amount,0);if(amount)add(item.querySelector('.social-copy'),'span',new Intl.NumberFormat(ctx.lang==='en'?'en-US':'vi-VN').format(amount)+' đ','social-mail-amount');
            claimButton(wrap,r.mail,token,note,()=>{tabCount(navigation,'mail',records.filter(r=>r.mail&&claimable(r.mail)).length);paint();});}
        });
      }
      if(!content.childNodes.length)status(content,ctx.solo&&['friends','club','mail'].includes(current)?tr(ctx,'Kết nối trực tuyến để xem mục này.','Connect online to view this section.'):tr(ctx,'Chưa có mục nào.','Nothing here yet.'));
    };
    const story=storyMessages(progress(),ctx.lang);
    records.push({group:'story',name:'Linh',preview:story.at(-1)?.text||tr(ctx,'Tin nhắn dẫn chuyện','Story messages'),run:showStory});
    for(const c of getCallHistory())records.push({group:'calls',name:c.who,preview:`${c.reason} · ${c.at}`,run:()=>ctx.openApp('calls',{who:c.person})});
    if(current==='calls'&&!getCallHistory().length)note.textContent=tr(ctx,'Chưa có cuộc gọi.','No calls yet.');
    if(current==='story'){showStory();return;}
    search.addEventListener('input',paint);paint();
    const utilities=add(root,'div',null,'social-actions social-inbox-tools');utilities.hidden=!!ctx.shell;
    ctx.shell?.setHeader({action:{label:tr(ctx,'Tuỳ chọn hộp thư','Inbox options'),icon:'more',onClick:()=>{inboxTrigger=document.activeElement;utilities.hidden=!utilities.hidden;if(!utilities.hidden)utilities.querySelector('button')?.focus();}}});
    if(!ctx.solo) {action(utilities,tr(ctx,'Tải lại','Refresh'),render).classList.add('social-link');load();}
    action(utilities,tr(ctx,'Lịch sử cuộc gọi','Call history'),()=>{current='calls';render();}).classList.add('social-link');
    action(utilities,tr(ctx,'Mở trò chuyện trong game','Open game chat'),()=>{ctx.close();document.getElementById('btnChat')?.click();}).classList.add('social-link');
    if(!ctx.solo)iconButton(root,'compose',tr(ctx,'Soạn tin','Compose'),()=>ctx.openApp('friends')).classList.add('social-compose');
    async function load(){
      const results=await Promise.allSettled([ctx.net?.social?.http?.friends?.(),ctx.net?.platform?.('mail'),ctx.net?.club?.()]);
      if(!life.valid(token))return;
      for(let i=0;i<2;i++) {
        const response=results[i].status==='fulfilled'?results[i].value:null;
        if(!response?.ok){note.textContent=tr(ctx,'Một số mục chưa tải được. Bấm Tải lại để thử lại.','Some items could not load. Refresh to retry.');continue;}
        if(i===0)for(const f of response.friends||[])records.push({group:'friends',name:f.displayName||`#${f.fno}`,preview:threads.get(Number(f.fno))?.at(-1)?.text||(f.online?tr(ctx,'Đang trực tuyến','Online'):tr(ctx,'Ngoại tuyến','Offline')),online:f.online,run:()=>openThread({...f,id:f.fno,kind:'player'})});
        else for(const mail of response.data||[])records.push({group:'mail',name:ctx.lang==='en'?mail.subjectEn:mail.subjectVi,preview:ctx.lang==='en'?mail.bodyEn:mail.bodyVi,mail,run:()=>showMail(mail)});
      }
      const club=results[2].status==='fulfilled'?results[2].value:null;if(club?.ok&&club.member){const c=club.clubs?.find(c=>c.id===club.member.club_id);if(c)records.push({group:'club',name:c.name,preview:club.messages?.at(-1)?.text||c.notice||tr(ctx,'Chuyện hội','Club chat'),run:()=>ctx.openApp('club',{tab:'chat'})});}
      const mail=results[1].status==='fulfilled'?results[1].value:null;if(mail?.ok)tabCount(navigation,'mail',(mail.data||[]).filter(m=>!m.claimedAt&&(!m.expiresAt||new Date(m.expiresAt).getTime()>Date.now())).length);
      paint();
    }
  }
  function showStory(){
    life.next();selected={kind:'npc',label:'Linh'};root=body(host);header('Linh',tr(ctx,'Dẫn chuyện','Story guide'));
    const log=add(root,'div',null,'social-log');const ps=progress();
    for(const m of storyMessages(ps,ctx.lang))add(log,'p',m.text,'social-bubble');
    if(!log.childNodes.length)status(log,tr(ctx,'Chưa có tin nhắn dẫn chuyện.','No story messages yet.'));
    if(ps.some(p=>p.questId==='story.1.2'&&p.version===32))for(const name of ['truoc','sau']){const img=add(log,'img');img.src=`assets/story/v2/anh_cu_${name}.svg`;img.alt=tr(ctx,'Ảnh kỷ niệm','Keepsake photo');}
    if(ps.some(p=>p.questId==='story.1.3'&&p.status==='claimed'))action(root,tr(ctx,'Xem chỗ Trải nghiệm','See Try-it spots'),()=>window.dispatchEvent(new CustomEvent('hp3d:phone-open',{detail:{app:'map',layer:'experience'}})));
    document.dispatchEvent(new CustomEvent('hp3d:phone-app',{detail:{id:'story-messages'}}));
  }
  function showMail(mail){
    const token=life.next();selected={kind:'mail'};root=body(host);header(tr(ctx,'Thư quà','Gift mail'));
    const card=add(root,'article',null,'social-card');heading(card,ctx.lang==='en'?mail.subjectEn:mail.subjectVi);
    add(card,'p',ctx.lang==='en'?mail.bodyEn:mail.bodyVi);add(card,'p',(mail.attachments||[]).map(a=>a.kind==='money'?`${a.amount} đ`:a.itemId).join(' · '));
    claimButton(card,mail,token,status(card));
  }
  function claimable(mail){return !mail.claimedAt&&(!mail.expiresAt||new Date(mail.expiresAt).getTime()>Date.now());}
  function claimButton(parent,mail,token,note,done){
    const key=String(ctx.net?.hudIdentity?.().playerId)+'/'+mail.id;
    const observe=async request=>{try{const result=await request;if(!life.valid(token))return;
      if(!result?.ok)throw Error(result?.error||tr(ctx,'Chưa nhận được quà.','Could not claim the gift.'));
      mail.claimedAt=new Date().toISOString();claim.textContent=tr(ctx,'Đã nhận','Claimed');done?.();
    }catch(e){if(life.valid(token)){note.textContent=e.message;claim.disabled=false;}}};
    const claim=action(parent,mail.claimedAt?tr(ctx,'Đã nhận','Claimed'):!claimable(mail)?tr(ctx,'Đã hết hạn','Expired'):tr(ctx,'Nhận quà','Claim gift'),()=>{
      if(claiming.has(key)||claim.disabled||!claimable(mail))return;claim.disabled=true;
      let sent;try{sent=ctx.net.platform('mail/'+encodeURIComponent(mail.id)+'/claim','POST',{});}catch(e){sent=Promise.reject(e);}
      const request=Promise.resolve(sent).finally(()=>claiming.delete(key));
      claiming.set(key,request);observe(request);
    },true);claim.disabled=!claimable(mail)||claiming.has(key);claim.classList.add('social-claim');if(claimable(mail))claim.insertBefore(icon('download-message',{size:18}),claim.firstChild);if(claiming.has(key))observe(claiming.get(key));return claim;
  }
  function paintLog(){
    if(!logNode?.isConnected || !selected)return;logNode.replaceChildren();
    for(const m of threads.get(fno(selected))||[]) {const phrase=QUICK_PHRASES.find(p=>p.vi===m.text);add(logNode,'p',phrase?phraseLabel(phrase):m.text,`social-bubble${m.mine?' is-mine':''}`);}
    if(!logNode.childNodes.length)status(logNode,tr(ctx,'Chưa có tin nhắn trong phiên này.','No messages in this session.'));logNode.scrollTop=logNode.scrollHeight;
  }
  async function openThread(person){
    person={...person,dm:person.dm??person.data?.dm,online:person.online??person.data?.online};
    if(person.kind==='npc'){showStory();return;}
    if(person.kind==='club'){ctx.openApp('club');return;}
    ctx.net?.chat?.()?.close?.();
    selected=person;ready=false;composing=false;const token=life.next();root=body(host);root.classList.add('social-thread');header(label(person),person.online?tr(ctx,'Đang trực tuyến','Online'):tr(ctx,'Tin nhắn riêng','Private messages'));
    const tools=add(root,'div',null,'social-actions');
    iconButton(tools,'call',tr(ctx,'Gọi','Call'),()=>ctx.openApp('calls',{who:{...person,id:fno(person),label:label(person),kind:'player'}}));
    const options=iconButton(tools,'more',tr(ctx,'Tuỳ chọn cuộc trò chuyện','Conversation options'),()=>menu(options));options.setAttribute('aria-haspopup','menu');options.setAttribute('aria-expanded','false');
    const safety=add(root,'p',tr(ctx,'Giữ an toàn: đừng gửi địa chỉ nhà, số điện thoại hay tài khoản mạng xã hội.','Stay safe: do not share your home address, phone number or social accounts.'),'social-safety');
    const shield=icon('shield',{size:16});shield.classList.add('social-safety-icon');safety.insertBefore(shield,safety.firstChild);
    logNode=add(root,'div',null,'social-log');logNode.setAttribute('role','log');logNode.setAttribute('aria-live',muted.has(fno(person))?'off':'polite');paintLog();
    const note=status(root,tr(ctx,'Đang mở cuộc trò chuyện…','Opening conversation…'));
    const controls=[],shortcuts=add(root,'div',null,'social-shortcuts');shortcuts.setAttribute('role','group');shortcuts.setAttribute('aria-label',tr(ctx,'Câu nói nhanh','Quick phrases'));
    // Familiar phrases stay one tap away; the full, protocol-owned set remains below.
    for(const id of [1,11,17,9]){const phrase=QUICK_PHRASES.find(p=>p.id===id);controls.push(action(shortcuts,phraseLabel(phrase),()=>send(phrase.vi)));}
    const quick=add(root,'details',null,'social-quick');add(quick,'summary',tr(ctx,'Tất cả câu nói nhanh','All quick phrases'));
    const choices=add(quick,'div',null,'social-actions');
    for(const phrase of QUICK_PHRASES)controls.push(action(choices,phraseLabel(phrase),()=>send(phrase.vi)));
    const form=add(root,'form',null,'social-composer'),input=add(form,'input');input.autocomplete='off';input.maxLength=140;input.placeholder=tr(ctx,'Nhắn cho ','Message ')+label(person)+'…';input.setAttribute('aria-label',tr(ctx,'Tin nhắn','Message'));
    input.addEventListener('compositionstart',()=>{composing=true;});input.addEventListener('compositionend',()=>{composing=false;});
    input.addEventListener('keydown',e=>{if(e.key==='Enter'&&(composing||e.isComposing))e.preventDefault();});
    const submit=iconButton(form,'send-chat',tr(ctx,'Gửi','Send'),()=>{});submit.classList.add('u3-button-primary','social-send');submit.type='submit';
    const permission=()=>ctx?.net?.social?.trust?.()?.caps?.freeDm===true&&person.dm==='free';
    const update=()=>{for(const b of controls)b.disabled=!ready;input.disabled=submit.disabled=!ready||!permission();};update();
    form.addEventListener('submit',e=>{e.preventDefault();if(composing||!permission())return;if(send(input.value))input.value='';});
    function send(text){
      if(!life.valid(token)||!ready)return false;const value=cleanOut(text);if(!value)return false;
      if(!ctx.net.social.sendDm(value)){note.textContent=tr(ctx,'Tin chưa gửi được. Hãy thử lại.','Message was not sent. Try again.');return false;}
      // Only the authoritative DM echo adds a bubble.
      note.textContent='';return true;
    }
    try{
      // Serialize opens because DM transport addresses the server's currently selected friend.
      const social=ctx.net?.social;
      const request=dmQueue.then(()=>life.valid(token)?social?.dmOpen?.(fno(person)):undefined);
      dmQueue=request.catch(()=>{});
      const code=await request;if(!life.valid(token))return;
      ready=code===ACTION_RESULT.OK;note.textContent=ready?(permission()?'':tr(ctx,'Hiện chỉ có thể dùng câu nói nhanh.','Only quick phrases are currently available.')):tr(ctx,'Chưa mở được cuộc trò chuyện. Hãy quay lại và thử lại.','Could not open this conversation. Go back and retry.');update();
    }catch{if(life.valid(token))note.textContent=tr(ctx,'Không kết nối được. Hãy thử lại.','Could not connect. Please retry.');}
  }
  function menu(trigger){
    const existing=root.querySelector('.social-menu');if(existing){dismissMenu?.();return;}
    const person=selected,token=life.next();ready=false;
    const popup=add(root,'section',null,'social-menu');popup.setAttribute('aria-label',tr(ctx,'Tuỳ chọn cuộc trò chuyện','Conversation options'));
    const items=add(popup,'div');items.setAttribute('role','menu');trigger?.setAttribute('aria-expanded','true');
    const close=async()=>{popup.remove();dismissMenu=null;trigger?.setAttribute('aria-expanded','false');await openThread(person);if(fno(selected)===fno(person))[...(root?.querySelector('.social-actions')?.querySelectorAll('button')||[])].at(-1)?.focus();};dismissMenu=close;
    const entry=(name,text,fn)=>{const b=action(items,text,fn);b.insertBefore(icon(name,{size:20}),b.firstChild);b.setAttribute('role','menuitem');return b;};
    const profile=entry('user',tr(ctx,'Xem hồ sơ liên hệ','View contact'),()=>ctx.openApp('friends',{who:{id:fno(person),label:label(person),kind:'player',data:person}}));
    entry('bell-off',muted.has(fno(person))?tr(ctx,'Bật đọc tin nhắn mới','Announce new messages'):tr(ctx,'Tắt đọc tin nhắn mới','Silence message announcements'),()=>{const id=fno(person);if(muted.has(id))muted.delete(id);else muted.add(id);openThread(person);});
    const reporting=add(popup,'section',null,'social-report');reporting.hidden=true;
    entry('report',tr(ctx,'Báo cáo ','Report ')+label(person),()=>{reporting.hidden=false;focusText(select);});
    entry('block',tr(ctx,'Chặn người này','Block this person'),()=>{
      const panel=add(popup,'section',null,'social-card');status(panel,tr(ctx,'Chặn ','Block ')+label(person)+'?');const note=status(panel);
      const confirm=action(panel,tr(ctx,'Đồng ý chặn','Confirm block'),async()=>{
        if(confirm.disabled)return;confirm.disabled=true;
        try{const r=await ctx.net.social.http.block(fno(person));if(life.valid(token)){if(r?.ok){threads.delete(fno(person));selected=null;render();}else{note.textContent=tr(ctx,'Chưa chặn được. Thử lại nhé.','Could not block. Please retry.');confirm.disabled=false;}}}catch{if(life.valid(token)){note.textContent=tr(ctx,'Không kết nối được.','Could not connect.');confirm.disabled=false;}}
      });action(panel,tr(ctx,'Huỷ','Cancel'),()=>panel.remove());confirm.focus();
    }).classList.add('social-block');
    const evidence=[...(threads.get(fno(person))||[])].reverse().find(m=>!m.mine&&m.msgRef);
    const select=add(reporting,'select');select.setAttribute('aria-label',tr(ctx,'Lý do báo cáo','Report reason'));
    [['Lời nói xúc phạm','Abusive chat',REPORT_REASON.CHAT_ABUSE],['Quấy rối','Harassment',REPORT_REASON.HARASSMENT],['Gian lận','Cheating',REPORT_REASON.CHEATING],['Tin rác','Spam',REPORT_REASON.SPAM],['Tên không phù hợp','Inappropriate name',REPORT_REASON.BAD_NAME],['Khác','Other',REPORT_REASON.OTHER]].forEach(([vi,en,value])=>{const o=add(select,'option',tr(ctx,vi,en));o.value=String(value);});
    const report=action(reporting,tr(ctx,'Báo cáo tin nhắn gần nhất','Report latest message'),()=>{
      if(!ctx.net.online){status(root,tr(ctx,'Kết nối lại để gửi báo cáo.','Reconnect to send the report.'));return;}
      ctx.net.social.report(0,Number(select.value),evidence.msgRef);
      status(reporting,tr(ctx,'Đã chuyển yêu cầu báo cáo tới kết nối máy chủ.','Report request passed to the server connection.'));
    });report.disabled=!evidence;
    if(!evidence)status(reporting,tr(ctx,'Cần một tin nhắn nhận được trong phiên này để báo cáo.','A received message from this session is required to report.'));
    action(popup,tr(ctx,'Trở lại cuộc trò chuyện','Return to conversation'),close);
    popup.addEventListener('keydown',e=>{const buttons=[...items.querySelectorAll('button')],at=buttons.indexOf(document.activeElement);let next;if(e.key==='ArrowDown')next=(at+1)%buttons.length;if(e.key==='ArrowUp')next=(at+buttons.length-1)%buttons.length;if(e.key==='Home')next=0;if(e.key==='End')next=buttons.length-1;if(next!==undefined){e.preventDefault();e.stopPropagation();buttons[next].focus();}if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});profile.focus();
  }
}
