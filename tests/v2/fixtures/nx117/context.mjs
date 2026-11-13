import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../../../js/shared/v2/clock.js';
export const instant=(day,hour)=>V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000*(day+hour/24);
export function makeContext(tables,nowMs=instant(2,18)){
  const state={nowMs,flag:true,current:true,account:'nx117.a'};
  const game={v2:{getV2Enabled:()=>state.flag},net:{online:true,cfg:{v2:true},
    economyAccountId:()=>state.account,hudIdentity:()=>({playerId:state.account,playerName:'Người chơi'}),
    weatherClock:()=>({now:state.nowMs})}};
  const renewClient=()=>{
    const account=state.account,online=game.net.online;
    game.i1Client={content:{tables},current:()=>state.account===account&&game.net.online===online?state.current:false};
    return game.i1Client;
  };
  renewClient();return {game,state,renewClient};
}
