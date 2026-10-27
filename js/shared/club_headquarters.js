// Original procedural furnishings. Unlocks are shared with server validation.
export const HQ_GUEST_LIMIT=10;
export const HQ_ITEMS=[
 ['bench',1,'Ghế gỗ','Wooden bench'],['table',2,'Bàn họp','Meeting table'],
 ['plant',3,'Chậu cây','Plant'],['flag',4,'Cờ Hội','Club flag'],
 ['sofa',5,'Ghế tụ họp','Gathering sofa'],['shelf',6,'Kệ lưu niệm','Keepsake shelf'],
 ['lamp',7,'Đèn trang trí','Decorative lamp'],['pennant',8,'Cờ dây','Pennant'],
 ['display',9,'Tủ trưng bày','Display cabinet'],['trophy',10,'Biểu tượng Hội','Club sculpture'],
].map(([id,level,vi,en])=>({id,level,vi,en}));
export const HQ_THEMES=['#168b88','#c74848','#e2aa46','#456eae','#8758a3','#eee3cc'];
export const hqDefault=()=>({revision:0,theme:HQ_THEMES[0],items:[]});
export function validHqLayout(layout,level){
 if(!layout||Array.isArray(layout)||Object.keys(layout).sort().join(',')!=='items,revision,theme'||!Number.isSafeInteger(layout.revision)||layout.revision<0||!HQ_THEMES.slice(0,Math.min(level,6)).includes(layout.theme)||!Array.isArray(layout.items)||layout.items.length>20)return false;
 const occupied=new Set();
 return layout.items.every(p=>{
  if(!p||Object.keys(p).sort().join(',')!=='item,rotation,x,z'||!HQ_ITEMS.some(i=>i.id===p.item&&i.level<=level)||!Number.isInteger(p.x)||!Number.isInteger(p.z)||!Number.isInteger(p.rotation)||p.rotation<0||p.rotation>3||p.x<4||p.x>22||p.z<3||p.z>14)return false;
  // Leave a clear corridor from the door and space between furnishings.
  if(p.z>=6&&p.z<=8)return false;
  for(const key of occupied){const [x,z]=key.split(':').map(Number);if(Math.abs(x-p.x)<2&&Math.abs(z-p.z)<2)return false;}
  occupied.add(p.x+':'+p.z);return true;
 });
}
