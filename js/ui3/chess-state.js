import { legalMove, other } from '../shared/xiangqi.js';

export const LABEL_KEY='hp3d.chess.labels.v1';
export function readLabels(storage) {try{return (storage??globalThis.localStorage)?.getItem(LABEL_KEY)==='viet'?'viet':'han';}catch{return 'han';}}
export function saveLabels(storage,value) {const labels=value==='viet'?'viet':'han';try{(storage??globalThis.localStorage)?.setItem(LABEL_KEY,labels);}catch{}return labels;}

// A single reversible prediction. HTTP receipts remain owned by LIFE1; neither
// a timeout nor closing a view creates a second move intent.
export function createChessPrediction() {
  let authoritative=null,shown=null,pending=null;
  return {
    get game(){return shown;},get pending(){return !!pending;},
    sync(game){authoritative=game;if(!pending)shown=game;return shown;},
    begin(from,to,mine,now=shown?.at??0){
      if(pending||!shown||shown.winner||shown.turn!==mine||!legalMove(shown.board,from,to,mine))return null;
      const base=shown,board=base.board.slice();board[to]=board[from];board[from]=null;
      const clock=base.clock.slice();if(clock.some(Boolean))clock[base.turn==='red'?0:1]-=Math.max(0,now-base.at);
      pending={base,from,to};shown={...base,board,clock,at:now,turn:other(base.turn),ply:base.ply+1,last:{from,to}};
      return shown;
    },
    settle(result){
      if(!pending)return shown;
      const base=pending.base;pending=null;
      shown=result?.ok&&result.game?result.game:authoritative||base;
      if(result?.ok&&result.game)authoritative=result.game;
      return shown;
    },
  };
}
