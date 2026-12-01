// Original Phố Cảng furniture. One account owns one unlimited-instance apartment.
export const HOME_GRID = { width:12, depth:10, maxItems:32, maxGuests:8 };
export const HOME_ACCESS = ['friends','club','public','locked'];
export const FURNITURE = [
  {id:'home_chair',kind:'furniture',vi:'Ghế gỗ cửa sổ',en:'Window chair',price:18000,w:1,d:1,color:0xb77848,seat:true},
  {id:'home_table',kind:'furniture',vi:'Bàn trà phố',en:'Tea table',price:35000,w:2,d:2,color:0xc59562},
  {id:'home_sofa',kind:'furniture',vi:'Ghế dài xanh cảng',en:'Harbour sofa',price:90000,w:3,d:1,color:0x427c7d,seat:true},
  {id:'home_shelf',kind:'furniture',vi:'Kệ sách đầu ngõ',en:'Lane bookshelf',price:55000,w:2,d:1,color:0x916645},
  {id:'home_plant',kind:'furniture',vi:'Chậu lá sân nhỏ',en:'Courtyard plant',price:12000,w:1,d:1,color:0x4b8861},
  {id:'home_rug',kind:'furniture',vi:'Thảm ô nắng',en:'Sunlit rug',price:24000,w:3,d:2,color:0xd4a95e},
];
export const furnitureById = id => FURNITURE.find(i=>i.id===id);
export function footprint(p) {const i=furnitureById(p.item);return i ? {w:p.rotation%2?i.d:i.w,d:p.rotation%2?i.w:i.d}:null;}
export function validLayout(layout,owned) {
  if(!Array.isArray(layout)||layout.length>HOME_GRID.maxItems)return false;
  const used=new Set(),cells=new Set();
  for(const p of layout){
    if(!p||Object.keys(p).sort().join(',')!=='item,rotation,x,z'||!owned.includes(p.item)||used.has(p.item)||![p.x,p.z,p.rotation].every(Number.isInteger)||p.rotation<0||p.rotation>3)return false;
    const f=footprint(p);if(!f||p.x<0||p.z<0||p.x+f.w>HOME_GRID.width||p.z+f.d>HOME_GRID.depth)return false;
    used.add(p.item);
    for(let x=p.x;x<p.x+f.w;x++)for(let z=p.z;z<p.z+f.d;z++){const k=x+','+z;if(cells.has(k)||x===0&&z===0)return false;cells.add(k);}
  }return true;
}

// G7: additive, table-driven rules shared by the authority and SoloStore adapter.
import { freezeData, ruleFunction, ruleError, ledgerLimit } from './v2/econ.js';
import { housePrice, livingFallback } from './v2/own.js';
import { validId } from './v2/ids.js';

export const HOME_PHOTO_VERSION = 1;
const homePhotoId = id => typeof id === 'string' && id.length === 36 &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
export const isHomePhotoItem = Object.freeze(item => item?.category === 'khung_anh' && item.flags?.photo >= 1);
// Read bindings in layout order without trusting a stored layout's shape.
export const hungPhotoIds = Object.freeze((furnitureTable, layout) => {
  try {
    if (!Array.isArray(furnitureTable?.rows) || !Array.isArray(layout)) return [];
    const ids = new Set();
    for (const p of layout) {
      if (!p || !Object.hasOwn(p, 'photoId') || !homePhotoId(p.photoId)) continue;
      const item = furnitureTable.rows.find(r => r?.id === p.item);
      if (isHomePhotoItem(item) && ['wall','surface'].includes(item.mount)) ids.add(p.photoId);
    }
    return [...ids];
  } catch { return []; }
});

export const HOME_LEVELS = ruleFunction(houses => freezeData(houses.rows.map(
  ({id, slots, guests, photos, cabinet, buy, rentPerPlayedDay, utilities}) =>
    ({id, slots, guests, photos, cabinet, buy, rentPerPlayedDay, utilities}))));
export const legacyLayoutToV2 = ruleFunction(layout => freezeData(layout.map(p => ({...p}))));
export const homeCostHolding = ruleFunction((accountId, home) => freezeData(home ?
  [{ref: accountId + ':home', id: home.houseId, hold: home.hold === 'rent' ? 'rent' : 'buy'}] : []));
export const homeShortTarget = ruleFunction((houses, {houseId, balance}) => livingFallback(houses, {
  wallet: balance, houseId, hold: 'rent', playedDays: Math.max(...houses.rows.map(r => r.freePlayedDays)), minutes: 1440,
}).houseId);
export const furnitureQtyLimit = ruleFunction((economy, price) =>
  Number.isSafeInteger(price) && price > 0 ? Math.floor(ledgerLimit(economy, 'furniture_buy') / price) : 0);
export const homeCell = ruleFunction((furniture, houseId, cell) => {
  const rows = Object.values(furniture.cells).filter(c => c.houseId === houseId);
  return rows.find(c => c.id === cell) ?? (cell === undefined ? rows[0] : null);
});
export const homeItemBounds = ruleFunction(item => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of item.parts) {
    const size = p.t === 'c' ? [2 * Math.max(p.s[0], p.s[1]), p.s[2], 2 * Math.max(p.s[0], p.s[1])] :
      p.t === 'p' ? [p.s[0], p.s[1], 0] : p.s;
    const [ax,ay,az]=[p.rx??0,p.ry??0,p.rz??0].map(a=>a*Math.PI/180);
    for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){
      const x=sx*size[0]/2,y=sy*size[1]/2,z=sz*size[2]/2;
      const zx=x*Math.cos(az)-y*Math.sin(az),zy=x*Math.sin(az)+y*Math.cos(az);
      const yx=zx*Math.cos(ay)+z*Math.sin(ay),yz=-zx*Math.sin(ay)+z*Math.cos(ay);
      const v=[yx,zy*Math.cos(ax)-yz*Math.sin(ax),zy*Math.sin(ax)+yz*Math.cos(ax)];
      for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p.p[i]+v[i]);hi[i]=Math.max(hi[i],p.p[i]+v[i]);}
    }
  }
  return freezeData({lo, hi, w: hi[0] - lo[0], h: hi[1] - lo[1]});
});
const snapped = (n, step) => Number.isFinite(n) && Math.abs(n / step - Math.round(n / step)) < 1e-7;
const rectangleOverlap = (a, b, gap = 0) => a[0] < b[2] + gap - 1e-7 && a[2] + gap > b[0] + 1e-7 &&
  a[1] < b[3] + gap - 1e-7 && a[3] + gap > b[1] + 1e-7;
const keysAre = (p, keys) => Object.keys(p).filter(k => k !== 'cell').sort().join(',') === keys.sort().join(',');
const surfaceCount = item => (item.flags.surface ?? []).reduce((n, s) => n + s.slots, 0);

export const validLayoutV2 = Object.freeze((houses, furnitureTable, houseId, layout, ownedQty) => {
  try {
    const level = houses.rows.find(r => r.id === houseId), rank = houses.rows.findIndex(r => r.id === houseId);
    if (!level || !Array.isArray(layout) || !ownedQty || typeof ownedQty !== 'object') return false;
    let slots = 0, photos = 0, cabinet = 0;
    const used = new Map(), occupied = new Set(), walls = [], mounts = new Set(), boundPhotos = new Set();
    for (const p of layout) {
      if (!p || typeof p !== 'object') return false;
      const item = furnitureTable.rows.find(r => r.id === p.item), cell = homeCell(furnitureTable, houseId, p.cell);
      if (!item || !cell || houses.rows.findIndex(r => r.id === item.minHome) > rank) return false;
      const hasPhoto = Object.hasOwn(p, 'photoId');
      if (hasPhoto) {
        if (!isHomePhotoItem(item) || !['wall','surface'].includes(item.mount) || !homePhotoId(p.photoId) || boundPhotos.has(p.photoId)) return false;
        boundPhotos.add(p.photoId);
      }
      const qty = (used.get(item.id) ?? 0) + 1; used.set(item.id, qty);
      if (!Number.isSafeInteger(ownedQty[item.id]) || qty > ownedQty[item.id]) return false;
      slots += item.mount !== 'finish' ? 1 : 0;
      photos += item.flags.photo ?? 0;
      cabinet += Array.isArray(item.flags.displaySlots) ? item.flags.displaySlots.length : item.flags.displaySlots ?? item.flags.display ?? 0;
      if (slots > level.slots || photos > level.photos || cabinet > level.cabinet) return false;
      if (item.mount === 'floor') {
        if (!keysAre(p, ['item','x','z','rotation']) || ![p.x,p.z,p.rotation].every(Number.isInteger) || p.rotation < 0 || p.rotation > 3 || !cell.grid) return false;
        const w = p.rotation % 2 ? item.footprint.d : item.footprint.w, d = p.rotation % 2 ? item.footprint.w : item.footprint.d, g = cell.grid;
        if (p.x < g.x || p.z < g.z || p.x + w > g.x + g.w || p.z + d > g.z + g.d) return false;
        for (let x = p.x; x < p.x + w; x++) for (let z = p.z; z < p.z + d; z++) {
          const key = `${cell.id}:${x},${z}`;
          if (occupied.has(key) || cell.reserved?.some(([a,b]) => a === x && b === z)) return false;
          occupied.add(key);
        }
        // D3 partitions are fixed geometry; keep door gaps and walls clear.
        if (cell.rects.some(r => r.prop === 'partition' && rectangleOverlap([p.x,p.z,p.x+w,p.z+d], [r.x,r.z,r.x+r.w,r.z+r.d]))) return false;
      } else if (item.mount === 'wall') {
        if (!(keysAre(p, ['item','wall','u','y']) || hasPhoto && keysAre(p, ['item','wall','u','y','photoId'])) || !snapped(p.u, .5) || !snapped(p.y, .1)) return false;
        const b = homeItemBounds(item), band = item.category === 'cua_so' ? 'slot:cua_so' : 'slot:wall';
        // D3 windows replace an existing opening at its exact authored size.
        // The snapped selector lies inside it; its min corner need not be on the half-metre grid.
        const opening=band==='slot:cua_so'?cell.walls.find(([,kind,wall,u0,u1,y0,y1])=>kind===band&&wall===p.wall&&p.u>=u0&&p.u<u1&&p.y>=y0&&p.y<y1):null;
        const rect = opening?[opening[3],opening[5],opening[4],opening[6]]:[p.u, p.y, p.u + b.w, p.y + b.h];
        if (!cell.walls.some(([,kind,wall,u0,u1,y0,y1]) => kind === band && wall === p.wall && rect[0] >= u0 - 1e-7 && rect[2] <= u1 + 1e-7 && rect[1] >= y0 - 1e-7 && rect[3] <= y1 + 1e-7)) return false;
        if (walls.some(w => w.cell === cell.id && w.wall === p.wall && rectangleOverlap(rect, w.rect, .1))) return false;
        if (cell.walls.some(([,kind,wall,u0,u1,y0,y1,o]) => wall === p.wall && (o.opening || kind === 'slot:cua_so' && band !== kind) && rectangleOverlap(rect,[u0,y0,u1,y1]))) return false;
        walls.push({cell:cell.id, wall:p.wall, rect});
      } else if (item.mount === 'surface') {
        if (!(keysAre(p, ['item','host','slot']) || hasPhoto && keysAre(p, ['item','host','slot','photoId'])) || !Number.isInteger(p.host) || !Number.isInteger(p.slot) || p.host < 0 || p.slot < 0) return false;
        const host = layout[p.host], hostItem = furnitureTable.rows.find(r => r.id === host?.item);
        if (!hostItem || !['floor','wall'].includes(hostItem.mount) || p.host === layout.indexOf(p) ||
          homeCell(furnitureTable, houseId, host.cell)?.id !== cell.id || p.slot >= surfaceCount(hostItem)) return false;
        const key = `${cell.id}:surface:${p.host}:${p.slot}`;
        if (mounts.has(key)) return false; mounts.add(key);
      } else if (item.mount === 'ceiling') {
        if (!keysAre(p, ['item','ceiling']) || !cell.ceiling.some(([id,kind]) => id === p.ceiling && kind === 'slot:ceiling')) return false;
        const key = `${cell.id}:ceiling:${p.ceiling}`;
        if (mounts.has(key)) return false; mounts.add(key);
      } else if (item.mount === 'finish') {
        const rooms = cell.rooms?.map(r => r.id) ?? [cell.room ?? 'main'];
        if (!keysAre(p, ['item','room']) || !rooms.includes(p.room) || cell.open && item.flags.finish === 'wall') return false;
        const key = `${cell.id}:finish:${p.room}:${item.flags.finish}`;
        if (mounts.has(key)) return false; mounts.add(key);
      } else return false;
    }
    return true;
  } catch { return false; }
});

export const homeStarterLayout = ruleFunction((furniture, houseId) => {
  const cell = homeCell(furniture, houseId);
  return freezeData((cell?.starter ?? []).map(([item, x, z, rotation]) =>
    x === 'ceiling' ? {item, ceiling:z} : x === 'surface' ? {item, host:z, slot:0} : {item,x,z,rotation}));
});
export const initialHomeV2 = ruleFunction(at => freezeData({active:'ward_bed', revision:0,
  homes:[{houseId:'ward_bed',hold:'free',pricePaid:0,acquiredAt:at,layout:[],revision:0}], furniture:{}, grants:[]}));
export const homeOwnedQty = ruleFunction((state, legacy = []) => {
  const qty = {...state.furniture};
  for (const id of legacy) if (furnitureById(id)) qty[id] = (qty[id] ?? 0) + 1;
  return freezeData(qty);
});
export const validateHomeIntent = ruleFunction(body => {
  const fields = {rent:['houseId'], buy:['houseId'], move_in:['houseId'], move_out_rental:[], buy_furniture:['item','qty'], layout:['houseId','layout','revision']};
  if (!body || !Object.hasOwn(fields, body.action) || typeof body.requestId !== 'string' || body.requestId.length !== 36 ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(body.requestId) ||
    !keysAre(body, ['action','requestId',...fields[body.action]]) || Object.hasOwn(body,'cell')) return ruleError('bad_request');
  return freezeData(structuredClone(body));
});
// Adapter supplies receipts, account lock and a single wallet transaction. No lot model.
export const applyHomeAction = ruleFunction((input, body, {tables, now, legacy = []}) => {
  const b = validateHomeIntent(body); if (b.ok === false) return b;
  const s = structuredClone(input), houses = tables.houses, furniture = tables.furniture;
  const row = houses.rows.find(r => r.id === b.houseId), home = s.homes.find(h => h.houseId === b.houseId);
  const active = () => s.homes.find(h => h.houseId === s.active);
  let amount = 0, kind = null;
  const move = id => {
    const prior = active();
    if (prior?.hold === 'rent' && prior.houseId !== id) s.homes = s.homes.filter(h => h !== prior);
    s.active = id;
  };
  if (b.action === 'rent' || b.action === 'buy') {
    if (!row || row.id === 'ward_bed' || b.action === 'rent' && row.rentPerPlayedDay === null || b.action === 'buy' && row.buy === null) return ruleError('invalid_house');
    if (home && (home.hold !== 'rent' || b.action === 'rent')) return ruleError('already_owned');
    if (b.action === 'buy') { amount = housePrice(houses, row.id); kind = 'house_buy'; }
    const next = {houseId:row.id, hold:b.action, pricePaid:amount, acquiredAt:now, layout:home?.layout ?? [], revision:home?.revision ?? 0};
    if (!s.grants.includes(row.id)) {
      const starter = homeStarterLayout(furniture, row.id);
      for (const p of starter) s.furniture[p.item] = (s.furniture[p.item] ?? 0) + 1;
      if (!next.layout.length) next.layout = structuredClone(starter);
      s.grants.push(row.id);
    }
    s.homes = s.homes.filter(h => h.houseId !== row.id); s.homes.push(next); move(row.id);
  } else if (b.action === 'move_in') {
    if (!home) return ruleError('home_not_owned'); move(home.houseId);
  } else if (b.action === 'move_out_rental') {
    if (active()?.hold !== 'rent') return ruleError('not_rented'); move('ward_bed');
  } else if (b.action === 'buy_furniture') {
    const item = furniture.rows.find(r => r.id === b.item);
    if (!validId('shop', b.item) || !item) return ruleError('invalid_furniture');
    if (!Number.isSafeInteger(b.qty) || b.qty < 1 || b.qty > furnitureQtyLimit(tables.economy, item.price)) return ruleError('qty_over_limit');
    if (houses.rows.findIndex(r => r.id === item.minHome) > houses.rows.findIndex(r => r.id === s.active)) return ruleError('home_level_required');
    if (!Number.isSafeInteger((s.furniture[item.id] ?? 0) + b.qty)) return ruleError('qty_over_limit');
    amount = b.qty * item.price; kind = 'furniture_buy'; s.furniture[item.id] = (s.furniture[item.id] ?? 0) + b.qty;
  } else if (b.action === 'layout') {
    if (!home) return ruleError('home_not_owned');
    if (b.revision !== home.revision) return ruleError('revision_conflict');
    if (!validLayoutV2(houses, furniture, home.houseId, b.layout, homeOwnedQty(s, legacy))) return ruleError('bad_layout');
    home.layout = structuredClone(b.layout); home.revision++;
  }
  s.revision++;
  return freezeData({ok:true, state:s, amount, kind});
});
export const applyHomeShort = ruleFunction((input, houses, balance) => {
  const s = structuredClone(input), home = s.homes.find(h => h.houseId === s.active);
  if (home?.hold !== 'rent') return freezeData(s);
  const id = homeShortTarget(houses, {houseId:home.houseId,balance});
  if (id === home.houseId) return freezeData(s);
  s.homes = s.homes.filter(h => h !== home); s.active = id;
  if (!s.homes.some(h => h.houseId === id)) s.homes.push({houseId:id,hold:id === 'ward_bed' ? 'free' : 'rent',pricePaid:0,acquiredAt:home.acquiredAt,layout:[],revision:0});
  s.revision++;
  return freezeData(s);
});

// The authority supplies the current lease and all occupied seats; solo uses the same move rule.
export const homeMoveV2 = ruleFunction((furniture, snapshot, prior, intent) => {
  let cell=homeCell(furniture,snapshot.houseId,prior.cell??snapshot.cell),x=intent.x,z=intent.z,seat=null;
  if(!cell)return ruleError('bad_cell');
  if(intent.cell!==undefined&&intent.cell!==cell.id){
    const link=cell.points.find(p=>['floor_up','floor_down'].includes(p.act)&&p.o.to===intent.cell&&Math.hypot(p.x-prior.x,p.z-prior.z)<=1.5);
    const next=homeCell(furniture,snapshot.houseId,intent.cell),arrival=next?.points.find(p=>p.o.to===cell.id);
    if(!link||!arrival)return ruleError('bad_cell');
    cell=next;x=Math.floor(arrival.x);z=Math.floor(arrival.z);
  }else{
    // Stair links are outside the placement grid, but inside the D3 shell.
    if(!Number.isInteger(x)||!Number.isInteger(z)||x<0||z<0||x>=cell.W||z>=cell.D)return ruleError('bad_position');
    if(Math.hypot(x-prior.x,z-prior.z)>3)return ruleError('too_far');
    const at=snapshot.layout.map((p,index)=>({p,index,item:furniture.rows.find(i=>i.id===p.item)})).find(({p,item})=>
      item?.mount==='floor'&&homeCell(furniture,snapshot.houseId,p.cell)?.id===cell.id&&x>=p.x&&z>=p.z&&
      x<p.x+(p.rotation%2?item.footprint.d:item.footprint.w)&&z<p.z+(p.rotation%2?item.footprint.w:item.footprint.d));
    if(at){
      if(!at.item.flags.seat?.length)return ruleError('occupied');
      const local=(a,c)=>at.p.rotation===0?[a,c]:at.p.rotation===1?[at.item.footprint.d-c,a]:at.p.rotation===2?[at.item.footprint.w-a,at.item.footprint.d-c]:[c,at.item.footprint.w-a];
      const index=at.item.flags.seat.map((f,i)=>{const [dx,dz]=local(f.x,f.z);return {i,d:Math.hypot(at.p.x+dx-x-.5,at.p.z+dz-z-.5)};}).sort((a,b)=>a.d-b.d)[0].i;
      seat=`${cell.id}:${at.index}:${index}`;
    }
    if(seat&&snapshot.people?.some(p=>p.seat===seat&&p.account_id!==prior.account_id))return ruleError('seat_taken');
  }
  return freezeData({ok:true,x,z,seat,cell:cell.id});
});
export const removeHomePlacement = ruleFunction((layout,index) => {
  const removed=new Set([index]);
  for(const [i,p] of layout.entries())if(removed.has(p.host))removed.add(i);
  return freezeData(layout.flatMap((p,i)=>removed.has(i)?[]:[Object.hasOwn(p,'host')?
    {...p,host:p.host-[...removed].filter(r=>r<p.host).length}:{...p}]));
});
