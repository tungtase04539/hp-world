import { unpackLobby, unpackStart, unpackResult } from '../shared/match4v4/wire.js';
import { M4_OUT as O, M4_PHASE as P } from '../shared/match4v4/consts.js';
export function decodeSeat(word, index) {
  const bits = word >>> 16;
  return {index,team:index>>2,netId:word&65535,occupied:!!(bits&1),ready:!!(bits&2),captain:!!(bits&4),
    host:!!(bits&8),held:!!(bits&16),newcomer:!!(bits&32),npc:!!(bits&64)};
}
export function createModel(myId) {
  return {myId,lobby:null,seat:-1,active:null,matches:new Map(),result:null,
    receive(msg) {
      if(msg.kind===O.LOBBY) {
        this.lobby=unpackLobby(msg.vals);this.lobby.rows=this.lobby.seats.map(decodeSeat);
        this.seat=this.lobby.rows.findIndex(s=>s.occupied&&s.netId===this.myId);
      } else if(msg.kind===O.START) {
        const start={...unpackStart(msg.vals),matchRef:msg.matchRef,startAt:msg.serverMs};
        start.mySeat=start.netIds.indexOf(this.myId);start.spectator=start.mySeat<0;
        this.matches.set(msg.matchRef,start);
        if(!start.spectator){this.active=start;this.seat=-1;this.result=null;}
      } else if(msg.kind===O.RESULT) {
        const result=unpackResult(msg.vals),start=this.matches.get(msg.matchRef);
        if(start&&!start.spectator){this.result=result;this.result.matchRef=msg.matchRef;}
        this.matches.delete(msg.matchRef);
        if(this.active?.matchRef===msg.matchRef)this.active=null;
      }
      return this;
    },
    seated(){return this.seat>=0&&!this.active;},
    countdown(){return this.lobby?.phase===P.COUNTDOWN&&this.seated();}
  };
}
