// D11 mail stays server-authoritative; unmount invalidates outstanding reads/claims.
export function registerMessages(registerPhoneApp) {
  let dispose;
  registerPhoneApp({id:'messages',title:{vi:'Tin nhắn & thư quà',en:'Messages & gifts'},icon:'assets/uikit/icons/chat.svg',order:6,solo:false,
    mount(host,ctx) {
      dispose?.();let alive=true;dispose=()=>{alive=false;};
      const tr=(vi,en)=>ctx.lang==='en'?en:vi;
      const add=(parent,tag,text)=>{const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;};
      const action=(parent,text,fn)=>{const b=add(parent,'button',text);b.type='button';b.className='pc-btn';b.onclick=fn;return b;};
      add(host,'h2',tr('Tin nhắn & thư quà','Messages & gifts'));
      action(host,tr('Mở trò chuyện','Open chat'),()=>{ctx.close();document.getElementById('btnChat')?.click();});
      const status=add(host,'p',tr('Đang tải thư…','Loading mail…'));
      const list=add(host,'div','');
      async function load() {
        try {
          const r=await ctx.net.platform('mail');if(!alive)return;
          if(!r.ok)throw Error(r.error||tr('Không tải được thư.','Mail unavailable.'));
          list.replaceChildren();status.textContent=r.data.length?'':tr('Chưa có thư.','No mail yet.');
          for(const mail of r.data) {
            const card=add(list,'article','');card.className='phoneCard';
            add(card,'h3',ctx.lang==='en'?mail.subjectEn:mail.subjectVi);
            add(card,'p',ctx.lang==='en'?mail.bodyEn:mail.bodyVi);
            add(card,'p',(mail.attachments||[]).map(a=>a.kind==='money'?`${a.amount} đ`:a.itemId).join(' · '));
            const claim=action(card,mail.claimedAt?tr('Đã nhận','Claimed'):tr('Nhận quà','Claim gift'),async()=>{
              claim.disabled=true;
              try {const result=await ctx.net.platform('mail/'+encodeURIComponent(mail.id)+'/claim','POST',{});if(!alive)return;if(!result.ok)throw Error(result.error);await load();}
              catch(e){if(alive){status.textContent=e.message;claim.disabled=false;}}
            });
            claim.disabled=!!mail.claimedAt;
          }
        }catch(e){if(alive)status.textContent=e.message;}
      }
      action(host,tr('Tải lại thư','Refresh inbox'),load);load();
    },unmount(){dispose?.();dispose=null;}});
}
