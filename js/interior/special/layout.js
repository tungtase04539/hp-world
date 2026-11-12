// G23: D3 spatial rules shared by online/solo consumers; no host dependencies.
import {DATA as MARKET} from './data_chosat.js';
import {DATA as THEATRE} from './data_nhahat.js';
import {validId} from '../../shared/v2/ids.js';
import {marketHoursState,npcFill as fill} from './places.js';
const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))if(x&&typeof x==='object'&&!Object.isFrozen(x))freeze(x);Object.freeze(v);}return v;};
const finite=(...v)=>v.every(Number.isFinite);
export const MARKET_LOT_ZONE='cho_sat'; // G8 content/v2/shops.json, exact value.
export const cellById=Object.freeze(id=>MARKET.market.cells.find(c=>c.id===id)??Object.values(THEATRE.theatre).find(c=>c.id===id)??null);
let slots;
export const stallSlots=Object.freeze(()=>slots??=freeze(MARKET.market.cells.flatMap(c=>c.rects.filter(r=>r.prop==='stall').map(r=>{
  const point=suffix=>{const p=c.pointsOut.find(p=>p.id===r.id+suffix);return {x:p.x,z:p.z,yaw:p.yaw};};
  return {slotId:r.id,cell:c.id,wing:c.wing.slice(1),floor:Number(c.wing[0]),rect:{x:r.x,z:r.z,w:r.w,d:r.d,rot:r.o.rot??0},goods:r.o.goods,owner:point(':owner'),customer:point(':cust')};
}))));
function readonlyMap(entries){const map=new Map(entries);for(const k of ['set','delete','clear'])Object.defineProperty(map,k,{value:()=>{throw TypeError('readonly_map');}});return Object.freeze(map);}
export const stallLotMap=Object.freeze(table=>{
  if(!Array.isArray(table?.lots))throw TypeError('invalid_shops_table');
  const lots=table.lots.filter(l=>l?.kind==='stall'&&!/^lot\.(hq|ring_[ab])\./.test(l.id)&&l.zone===MARKET_LOT_ZONE);
  if(lots.some(l=>!validId('lot',l.id))||new Set(lots.map(l=>l.id)).size!==lots.length)throw TypeError('invalid_stall_lots');
  const natural=id=>id.split(/(\d+)/).map(s=>/^\d+$/.test(s)?Number(s):s);
  lots.sort((a,b)=>{const x=natural(a.id),y=natural(b.id);for(let i=0;i<Math.max(x.length,y.length);i++){if(x[i]===y[i])continue;return x[i]<y[i]?-1:1;}return 0;});
  const pairs=stallSlots().map((s,i)=>[s.slotId,lots[i]?.id??null]);
  return Object.freeze({bySlot:readonlyMap(pairs),byLot:readonlyMap(pairs.filter(([,l])=>l!==null).map(([s,l])=>[l,s])),unmapped:freeze(lots.slice(pairs.length).map(l=>l.id))});
});
export const stallVisualState=Object.freeze(({slotId,lot,gameHour,npcFill=true}={})=>{
  if(!stallSlots().some(s=>s.slotId===slotId))throw TypeError('invalid_stall_id');
  if(typeof npcFill!=='boolean')throw TypeError('invalid_npc_fill');
  if(lot!=null&&(!['me','other',null].includes(lot.holder)||typeof lot.open!=='boolean'||typeof lot.tempClosed!=='boolean'))throw TypeError('invalid_lot_state');
  const hours=marketHoursState(gameHour);
  if(lot?.holder){if(lot.tempClosed)return 'temp_closed';return hours.open&&lot.open?'open':'closed';}
  return npcFill&&fill(slotId)?hours.npcClosed?'closed':'npc':'vacant';
});
export const stationPoints=Object.freeze((jobId,{shopsTable}={})=>{
  if(typeof jobId!=='string')throw TypeError('invalid_job_id');
  if(jobId==='ban_hang_cho'){const map=stallLotMap(shopsTable);return freeze(stallSlots().map(s=>({slotId:s.slotId,lotId:map.bySlot.get(s.slotId),cell:s.cell,...s.owner})));}
  const c=jobId==='nghe_si'?THEATRE.theatre.hall:THEATRE.theatre.lobby;
  return freeze(c.pointsOut.filter(p=>jobId==='nghe_si'?p.act==='perform':jobId==='chup_anh'&&p.id==='photo').map(p=>({...(p.act==='perform'?{markId:p.id}:{id:p.id}),cell:c.id,x:p.x,z:p.z,y:p.o.y??0,yaw:p.yaw})));
});
export const hallSeats=Object.freeze(()=>THEATRE.theatre.hall.seatsOut);
export const benchSeats=Object.freeze(cellId=>{
  const c=cellById(cellId);if(!c)throw TypeError('unknown_special_cell');
  return freeze(c.rects.flatMap(r=>(r.o.seats??[]).map(([dx,dz,yaw,y],i)=>{
    const a=(r.o.rot??0)*Math.PI/180;
    return {id:`${r.id}:${i+1}`,cell:cellId,x:r.x+r.w/2+dx*Math.cos(a)+dz*Math.sin(a),z:r.z+r.d/2-dx*Math.sin(a)+dz*Math.cos(a),yaw:yaw+(r.o.rot??0),y};
  })));
});
export const nearestFreeSeat=Object.freeze((seats,occupied,x,z)=>{
  if(!Array.isArray(seats)||!(occupied instanceof Set)||!finite(x,z)||seats.some(s=>!s?.id||!finite(s.x,s.z,s.y)))throw TypeError('invalid_seat_input');
  const rows=new Map();for(const s of seats){const k=`${s.blk}:${s.row}`;if(!rows.has(k))rows.set(k,[]);rows.get(k).push(s);}
  const candidates=[];
  for(const row of rows.values()){
    row.sort((a,b)=>a.x-b.x);
    for(const reverse of [false,true]){
      const order=reverse?[...row].reverse():row,edge=order[0],endX=edge.x+(reverse?.75:-.75);
      if(Math.abs(z-edge.z)>.45||Math.hypot(x-endX,z-edge.z)>1.2||!reachable('nhahat_khan_phong',{x,z},{x:endX,z:edge.z}))continue;
      for(const seat of order){if(occupied.has(seat.id))break;candidates.push(seat);}
    }
  }
  return candidates.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)||a.id.localeCompare(b.id))[0]??null;
});

// Counter/shelf footprints leave the D3 owner service lane clear. Stall footprints
// are not solid rooms: there are no side walls in the stall kit.
const grids=new Map(), STEP=.25, RADIUS=.3;
const inside=(x,z,r,pad=0)=>x>r.x-pad&&x<r.x+r.w+pad&&z>r.z-pad&&z<r.z+r.d+pad;
function localRect(stall,x,z,w,d){const rot=stall.o.rot??0;return rot===180?{x:stall.x+stall.w-x-w,z:stall.z+stall.d-z-d,w,d}:{x:stall.x+x,z:stall.z+z,w,d};}
export const walkGrid=Object.freeze(cellId=>{
  if(grids.has(cellId))return grids.get(cellId);
  const c=cellById(cellId);if(!c)throw TypeError('unknown_special_cell');
  const blocks=[];
  for(const r of c.rects){
    if(r.o.kind==='zone'||r.o.kind==='decor'||r.prop==='stage_steps')continue;
    if(r.prop==='stall'){
      blocks.push(localRect(r,.1,MARKET.market.stall.counter.z0,2.2,.9));
      blocks.push(localRect(r,.1,MARKET.market.stall.shelf.z0,2.2,.4));
    }else if(r.prop==='stage_platform')continue; // separate elevation, boundary below
    else if(r.prop==='proscenium'){
      blocks.push({x:r.x,z:r.z,w:1.2,d:r.d},{x:r.x+r.w-1.2,z:r.z,w:1.2,d:r.d});
    }else blocks.push(r);
  }
  blocks.push(...(c.seatRects??[]));
  for(const [,prop,x,z,w,d]of c.stageProps??[])if(prop==='piano'||prop==='drum_kit')blocks.push({x,z,w,d});
  const cols=Math.round(c.W/STEP),rows=Math.round(c.D/STEP),blocked=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=(i+.5)*STEP,z=(j+.5)*STEP;
    const edge=x<RADIUS||z<RADIUS||x>c.W-RADIUS||z>c.D-RADIUS;
    blocked.push(edge||blocks.some(b=>inside(x,z,b,RADIUS))?1:0);
  }
  const result=freeze({cell:cellId,step:STEP,cols,rows,W:c.W,D:c.D,blocked});grids.set(cellId,result);return result;
});
export const canWalk=Object.freeze((cellId,x,z)=>{
  if(!finite(x,z))return false;const g=walkGrid(cellId),i=Math.floor(x/g.step),j=Math.floor(z/g.step);
  return i>=0&&j>=0&&i<g.cols&&j<g.rows&&g.blocked[j*g.cols+i]===0;
});
// Raised stage is entered along its side steps. Its solid apron cannot be crossed.
export const stageHeight=Object.freeze((cellId,x,z)=>{
  if(!finite(x,z))throw TypeError('invalid_point');
  if(cellId!=='nhahat_khan_phong')return 0;
  const c=THEATRE.theatre.hall,stage=c.rects.find(r=>r.id==='stage'),steps=c.rects.find(r=>r.id==='steps');
  if(inside(x,z,stage))return stage.o.h;
  if(inside(x,z,steps))return Math.max(0,Math.min(stage.o.h,(steps.z+steps.d-z)/steps.d*stage.o.h));
  return 0;
});
export const canStep=Object.freeze((cellId,from,to)=>{
  if(!from||!to||!finite(from.x,from.z,to.x,to.z))return false;
  return canWalk(cellId,to.x,to.z)&&Math.abs(stageHeight(cellId,to.x,to.z)-stageHeight(cellId,from.x,from.z))<=.3;
});
export const reachable=Object.freeze((cellId,from,to)=>{
  if(!from||!to||!finite(from.x,from.z,to.x,to.z))return false;
  const g=walkGrid(cellId);if(!canWalk(cellId,from.x,from.z)||!canWalk(cellId,to.x,to.z))return false;
  const start=Math.floor(from.z/g.step)*g.cols+Math.floor(from.x/g.step),end=Math.floor(to.z/g.step)*g.cols+Math.floor(to.x/g.step);
  const queue=[start],seen=new Set(queue);
  for(let k=0;k<queue.length;k++){
    const n=queue[k];if(n===end)return true;const x=n%g.cols,z=Math.floor(n/g.cols);
    for(const [dx,dz]of [[-1,0],[1,0],[0,-1],[0,1]]){
      const i=x+dx,j=z+dz,m=j*g.cols+i;if(i<0||j<0||i>=g.cols||j>=g.rows||seen.has(m)||g.blocked[m])continue;
      if(!canStep(cellId,{x:(x+.5)*g.step,z:(z+.5)*g.step},{x:(i+.5)*g.step,z:(j+.5)*g.step}))continue;
      seen.add(m);queue.push(m);
    }
  }
  return false;
});
