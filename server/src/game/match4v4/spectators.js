import {FIELD,PITCH,SPECTATOR_R,toField} from '../../../../js/shared/match4v4/field.js';
import {inStandZone} from '../../../../js/shared/move.js';
import {CAPS} from '../../../../js/shared/protocol.js';
import {Writer,encodeMatchState} from '../../../../js/shared/codec.js';
import {M4_OUT as O,M4_RULES as R} from '../../../../js/shared/match4v4/consts.js';
export function insideBowl(x,z){
  if(inStandZone(x,z))return true;
  const p=toField(x,z);return (p.u/(PITCH.halfLength+24))**2+(p.d/(PITCH.halfWidth+16))**2<=1;
}
export function createSpectators({social,degrade=()=>0,nextSeq=()=>0}) {
  const viewers=new Map(),last=new Map(),w=new Writer(512);
  return {
    tick(m){
      const period=degrade()>=1?500:200;if(m.serverMs-(last.get(m.ref)||-Infinity)<period)return 0;
      last.set(m.ref,m.serverMs);
      const recipients=[];
      // Exactly ONE AOI query per stream tick. Encode once, fan out same bytes.
      social.sessionsNear(FIELD.x,FIELD.z,SPECTATOR_R,s=>{
        if(!(s.caps&CAPS.M4)||s.inMatch4v4||!insideBowl(s.entity.x,s.entity.z))return;
        recipients.push(s);
      },m.channel);
      recipients.sort((a,b)=>Math.hypot(a.entity.x-FIELD.x,a.entity.z-FIELD.z)-Math.hypot(b.entity.x-FIELD.x,b.entity.z-FIELD.z)||a.netId-b.netId);
      const previous=viewers.get(m.ref)||new Set(),current=new Set(),list=recipients.slice(0,R.spectatorMax);
      const start=encodeMatchState(w,O.START,m.ref,nextSeq(),m.startAt,m.startVals).slice();
      const bytes=encodeMatchState(w,O.SPECTATE,m.ref,nextSeq(),m.serverMs,m.vals).slice();
      let total=0;
      for(const s of list){current.add(s);if(!previous.has(s)){social.send(s,start);total+=start.length;}social.send(s,bytes);total+=bytes.length;}
      viewers.set(m.ref,current);return total;
    },
    result(ref,serverMs,winner,score){
      const bytes=encodeMatchState(w,O.RESULT,ref,nextSeq(),serverMs,[winner,...score,-1,0,0,0,0,0,0,0]).slice();
      for(const s of viewers.get(ref)||[])if(s.conn&&(s.caps&CAPS.M4)&&!s.inMatch4v4&&insideBowl(s.entity.x,s.entity.z))social.send(s,bytes);
    },
    close(ref){viewers.delete(ref);last.delete(ref);},clear(){viewers.clear();last.clear();}
  };
}
