import {EVENT} from '../protocol.js';
import {freezeData} from './econ.js';
import {validateBusEvent} from './bus_events.js';

// Hints invalidate the corresponding feature snapshot; opaque IDs never go on
// the int32 wire. wide(n) retains safe-integer precision, including dates >2038.
const wide=n=>[n|0,Math.floor(n/4294967296)];
const zone=p=>Number(p.area.slice(1));
const quality=p=>Math.round(p.quality*1000);
const enums={
  level:['la','biet_mat','quen','than','tri_ky'],
  board:['job_skill','busy_shop','nice_home','collector','strongest_club'],
  kind:['job','fishing','chess','delivery_relay'],
};
const rows={
  'v2.shift.done':[EVENT.V2_SHIFT_DONE,p=>[Number(p.valid),quality(p),...wide(p.amount)]],
  'v2.shop.sale':[EVENT.V2_SHOP_SALE,p=>[quality(p),...wide(p.amount)]],
  'v2.till.filled':[EVENT.V2_TILL_FILLED,p=>wide(p.amount)],
  'v2.lot.changed':[EVENT.V2_LOT_CHANGED,p=>[zone(p),Number(p.occupied)]],
  'v2.queue.offer':[EVENT.V2_QUEUE_OFFER,p=>wide(p.expiresAt)],
  'v2.so.seen':[EVENT.V2_SO_SEEN,()=>[]],
  'v2.so.confirmed':[EVENT.V2_SO_CONFIRMED,()=>[]],
  'v2.relationship.gain':[EVENT.V2_RELATIONSHIP_GAIN,p=>[...wide(p.gained),...wide(p.points),enums.level.indexOf(p.level)]],
  'v2.street.start':[EVENT.V2_STREET_START,p=>[zone(p),...wide(p.gameDay),p.startHour,p.endHour]],
  'v2.street.end':[EVENT.V2_STREET_END,p=>[zone(p)]],
  'v2.rep.updated':[EVENT.V2_REP_UPDATED,p=>[enums.board.indexOf(p.board),...wide(p.revision)]],
  'v2.cup.updated':[EVENT.V2_CUP_UPDATED,p=>[enums.kind.indexOf(p.kind),Number(p.weekKey.replaceAll('-','')),...wide(p.revision)]],
  'v2.needs.buff':[EVENT.V2_NEEDS_BUFF,p=>[0,...wide(p.expiresAt)]],
  'v2.service.done':[EVENT.V2_SERVICE_DONE,p=>[Number(p.counted)]],
  'v2.fleet.changed':[EVENT.V2_FLEET_CHANGED,p=>wide(p.revision)],
  'v2.home.changed':[EVENT.V2_HOME_CHANGED,p=>wide(p.revision)],
  'v2.story.progress':[EVENT.V2_STORY_PROGRESS,()=>[]],
};
export const V2_PUSH_CODES=freezeData(Object.fromEntries(Object.entries(rows).map(([kind,[type]])=>[kind,type])));
export const encodeV2Push=Object.freeze((kind,payload)=>{
  if(!Object.hasOwn(rows,kind)||validateBusEvent(kind,payload)!==true)return null;
  const [type,args]=rows[kind];
  return freezeData({type,args:args(payload)});
});
