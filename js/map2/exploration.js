// Local map knowledge only. Never an economy, passport or server proof.
export const TRAIL_CELL = 12;
const LIMIT = 1588, MAX_CELLS = 72000;
export const CLUES = Object.freeze([
 {id:'station', cue:{vi:'Biển nhà ga: tìm tòa nhà dài có mái che bên đường sắt. Đến bảng thông tin ngoài ga để quan sát.',en:'Station sign: look for a long building with a canopy beside the railway. Observe it from the outdoor information board.'},
  question:{vi:'Dấu nào giúp nhận ra nhà ga?',en:'Which feature identifies the station?'},answer:0,
  choices:[{vi:'Đường ray và mái che sân ga',en:'Railway tracks and platform canopy'},{vi:'Mặt hồ với hàng cây',en:'A lake lined with trees'},{vi:'Các sạp hoa dưới mái ngói',en:'Flower stalls under tiled roofs'}]},
 {id:'quanhoa',cue:{vi:'Sạp hoa: từ dải vườn trung tâm, tìm những quán nhỏ mái ngói cong, hoa bày sát phố. Đọc bảng bên quán.',en:'Flower stalls: along the central gardens, look for small curved tile roofs and flowers by the street. Read the nearby board.'},
  question:{vi:'Chi tiết nào khớp manh mối sạp hoa?',en:'Which detail matches the flower-stall clue?'},answer:2,
  choices:[{vi:'Cầu vượt mặt sông',en:'A bridge over the river'},{vi:'Mái che bên đường ray',en:'A canopy beside railway tracks'},{vi:'Quán nhỏ mái ngói, hoa sát phố',en:'Small tiled pavilions with flowers by the street'}]},
 {id:'lake',cue:{vi:'Hàng đèn: men theo bờ hồ Tam Bạc, nhìn mặt nước và hàng cây, tìm bảng thông tin ven bờ. Ban ngày vẫn tìm được; không cần chờ đèn sáng.',en:'Lamps: follow the bank of Hồ Tam Bạc, watching the water and trees, and find the lakeside information board. Daylight is fine; the lamps need not be lit.'},
  question:{vi:'Bạn đang đứng ở bờ nào?',en:'What kind of bank are you standing on?'},answer:1,
  choices:[{vi:'Bến cảng với kho hàng',en:'A port with warehouses'},{vi:'Bờ hồ, mặt nước và cây ven đường',en:'A lakeside with water and roadside trees'},{vi:'Sân ga cạnh đường ray',en:'A platform beside railway tracks'}]},
]);
const valid = p => p && Number.isFinite(p.x) && Number.isFinite(p.z) && Math.hypot(p.x,p.z)<=LIMIT;
export const trailKey = (x,z) => `${Math.floor(x/TRAIL_CELL)},${Math.floor(z/TRAIL_CELL)}`;
const validKey = k => typeof k==='string' && /^-?\d{1,3},-?\d{1,3}$/.test(k) && k.split(',').every(n=>Math.abs(Number(n))<=133);
export function createExploration(saved={}) {
 const cells=new Set((Array.isArray(saved.cells)?saved.cells:[]).filter(validKey).slice(0,MAX_CELLS));
 const read=new Set((Array.isArray(saved.read)?saved.read:[]).filter(id=>CLUES.some(c=>c.id===id)));
 let selected=CLUES.some(c=>c.id===saved.selected)?saved.selected:CLUES.find(c=>!read.has(c.id))?.id||'station';
 let observed=null,last=null,started=0;
 return {
  cells, read,
  get selected(){return selected;},
  select(id,now=0){if(!CLUES.some(c=>c.id===id))return false;selected=id;observed=null;started=now;return true;},
  elapsed(now){return Math.max(0,Math.floor((now-started)/1000));},
  snapshot(){return {version:1,cells:[...cells],read:[...read],selected};},
  known(x,z){return cells.has(trailKey(x,z));},
  sample(p,now){
   if(!valid(p)||!Number.isFinite(now)){last=null;return false;}
   if(last&&now-last.now<180)return false;
   // Reject jumps/vehicle travel; no line is drawn across unsampled gaps.
   const previous=last;last={x:p.x,z:p.z,now};
   if(p.type||p.passenger||previous&&Math.hypot(p.x-previous.x,p.z-previous.z)>Math.max(6,(now-previous.now)*.012))return false;
   let changed=false;
   for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
    const key=trailKey(p.x+dx*6,p.z+dz*6);
    if(!cells.has(key)&&cells.size<MAX_CELLS){cells.add(key);changed=true;}
   }
   return changed;
  },
  observe(choice,p,lm){
   const clue=CLUES.find(c=>c.id===selected);
   if(!valid(p)||!lm||lm.id!==selected||p.type||Math.hypot(p.x-lm.x,p.z-lm.z)>12)return 'far';
   if(choice!==clue.answer){observed=null;return 'wrong';}
   observed=selected;return 'ready';
  },
  board(lm,p){
   if(!lm||lm.id!==observed||!valid(p)||Math.hypot(p.x-lm.x,p.z-lm.z)>4||read.has(lm.id))return false;
   read.add(lm.id);observed=null;return true;
  },
 };
}
export let exploration=createExploration();
export function restoreExploration(saved){exploration=createExploration(saved);}
