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
