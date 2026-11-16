import {CAPS,CHANNEL,CHAT_CODE} from '../../../../js/shared/protocol.js';
import {Writer,encodeChatS} from '../../../../js/shared/codec.js';
export function createPartyRoute({social,membership,quick}) {
  const w=new Writer(1024),normalized=text=>String(text||'').normalize('NFC').trim();
  function check(s,text){
    if(!(s?.caps&CAPS.M4))return null;
    const m=membership(s.accountId);if(!m)return null;
    const value=normalized(text),phrase=quick.phrases.find(p=>(p.modes.includes('*')||p.modes.includes(m.mode===1?'tug':'penalty'))
      &&(p.vi===value||p.en===value));
    return {teamKey:m.key,teamIds:m.team.map(r=>r.accountId),mode:m.mode,phrase:phrase?.key||null};
  }
  return {
    check,
    route(s,{text}){
      if(!(s.caps&CAPS.M4))return {ok:false,code:CHAT_CODE.CHANNEL};
      const pc=check(s,text);if(!pc)return {ok:false,code:CHAT_CODE.NOT_SEATED};
      if(!pc.phrase)return {ok:false,code:CHAT_CODE.PRESET_ONLY};
      const m=membership(s.accountId),recipients=m.team.filter(r=>r===s||(r.conn&&r.state==='active'&&(r.caps&CAPS.SOCIAL1)&&(r.caps&CAPS.M4)&&!social.blocked(s,r)));
      return {ok:true,recipients,ctx:{matchPhrase:true,teamKey:pc.teamKey,audience:recipients.map(r=>r.accountId),x:null,z:null}};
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
