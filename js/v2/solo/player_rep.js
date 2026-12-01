import {assertSoloStore} from '../../shared/v2/index.js';
import {PLAYER_REP_VERSION} from '../../shared/v2/rep/player_rep.js';

const STORE_KEY='player_rep';
const noReceipt=Object.freeze({inserted:false});

export function createSoloPlayerRep({store}){
  if(assertSoloStore(store)!==true)throw TypeError('invalid_solo_store');
  const load=()=>store.get(STORE_KEY)??{schema:PLAYER_REP_VERSION,total:0,zones:{},receipts:{}};
  function read(){
    const {total,zones}=load();
    return {schema:PLAYER_REP_VERSION,total,zones:Object.fromEntries(Object.entries(zones).sort(([a],[b])=>a<b?-1:a>b?1:0))};
  }
  function record({receiptKey,lotId,zone,delta}){
    if(!Number.isSafeInteger(delta)||delta<=0)return noReceipt;
    const recordReceipt=()=>{
      const s=load();
      if(Object.hasOwn(s.receipts,receiptKey))return noReceipt;
      if([receiptKey,lotId,zone].some(value=>typeof value!=='string'))throw TypeError('invalid_player_rep_receipt');
      const total=s.total+delta,zoneTotal=(Object.hasOwn(s.zones,zone)?s.zones[zone]:0)+delta;
      if(!Number.isSafeInteger(total)||!Number.isSafeInteger(zoneTotal))throw RangeError('player_rep_total_out_of_range');
      s.total=total;
      Object.defineProperty(s.zones,zone,{value:zoneTotal,enumerable:true,writable:true,configurable:true});
      // Like the server's account/receipt primary key, history survives ownership
      // changes and has no time-based pruning that could admit an old replay.
      Object.defineProperty(s.receipts,receiptKey,{value:{lotId,zone,delta},enumerable:true,writable:true,configurable:true});
      store.set(STORE_KEY,s);
      return {inserted:true};
    };
    return store.tx(recordReceipt);
  }
  return Object.freeze({record,read});
}
