import {CAPS,CHANNEL,CHAT_CODE} from '../../../../js/shared/protocol.js';
import {Writer,encodeChatS} from '../../../../js/shared/codec.js';
export function createPartyRoute({social,membership,quick}) {
  const w=new Writer(1024),normalized=text=>String(text||'').normalize('NFC').trim();
  const allowed=(text,mode)=>quick.phrases.some(p=>p.modes.includes('*')||p.modes.includes(mode===1?'tug':'penalty')
    ?p.vi===text||p.en===text:false);
  const eligible=(s,r)=>r?.conn&&r.state==='active'&&(r.caps&CAPS.SOCIAL1)&&(r.caps&CAPS.M4)&&(r===s||!social.blocked(s,r));
  return {
    route(s,{text}){
      if(!(s.caps&CAPS.M4))return {ok:false,code:CHAT_CODE.CHANNEL};
      const m=membership(s.accountId);if(!m?.team?.includes(s))return {ok:false,code:CHAT_CODE.NOT_SEATED};
      if(!allowed(normalized(text),m.mode))return {ok:false,code:CHAT_CODE.PRESET_ONLY};
      const recipients=m.team.filter(r=>eligible(s,r));
      // Snapshot the authorized audience for private report evidence, including after a player leaves.
      const party={key:[s.channel??1,...m.team.map(r=>r.accountId).sort()].join(':'),recipients:recipients.map(r=>r.accountId)};
      return {ok:true,recipients,ctx:{matchPhrase:true,party,x:s.entity.x,z:s.entity.z}};
    },
    deliver(s,rt,{text,shadow,ref}){
      if(rt?.ctx?.matchPhrase!==true)return 0;
      let n=0;const bytes=encodeChatS(w,s.entity.netId,CHANNEL.PARTY,ref,text);
      for(const r of rt.recipients||[]){
        if(!eligible(s,r)||shadow&&r!==s)continue;
        // Server-validated match phrases are presets for u16 readers too (R2).
        social.send(r,bytes);n++;
      }return n;
    }
  };
}
