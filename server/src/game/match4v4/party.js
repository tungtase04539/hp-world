import {CAPS,CHANNEL,CHAT_CODE} from '../../../../js/shared/protocol.js';
import {Writer,encodeChatS} from '../../../../js/shared/codec.js';
export function createPartyRoute({social,membership,quick}) {
  const w=new Writer(1024),normalized=text=>String(text||'').normalize('NFC').trim();
  const allowed=(text,mode)=>quick.phrases.some(p=>p.modes.includes('*')||p.modes.includes(mode===1?'tug':'penalty')
    ?p.vi===text||p.en===text:false);
  return {
    route(s,{text}){
      if(!(s.caps&CAPS.M4))return {ok:false,code:CHAT_CODE.CHANNEL};
      const m=membership(s.accountId);if(!m)return {ok:false,code:CHAT_CODE.NOT_SEATED};
      if(!allowed(normalized(text),m.mode))return {ok:false,code:CHAT_CODE.PRESET_ONLY};
      return {ok:true,recipients:m.team.filter(r=>r===s||!social.blocked(s,r)),ctx:{matchPhrase:true,x:s.entity.x,z:s.entity.z}};
    },
    deliver(s,rt,{text,shadow,ref}){
      if(rt?.ctx?.matchPhrase!==true)return 0;
      let n=0;const bytes=encodeChatS(w,s.entity.netId,CHANNEL.PARTY,ref,text);
      for(const r of rt.recipients||[]){
        if(!r?.conn||r.state!=='active'||!(r.caps&CAPS.SOCIAL1)||!(r.caps&CAPS.M4)||shadow&&r!==s||r!==s&&social.blocked(s,r))continue;
        // Server-validated match phrases are presets for u16 readers too (R2).
        social.send(r,bytes);n++;
      }return n;
    }
  };
}
