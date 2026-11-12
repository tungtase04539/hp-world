// One swap seam for the future leaf atlas. Rectangles are [u0,v0,u1,v1].
// A provider supplies {texture, cells:{species:{green,flush,turn,red,flower}},
// cellsAreSeasonal:true}. The placeholder retains the existing premultiplied canvas.
let provider=null,current={};const listeners=new Set();
export function vegAtlasSource(fallback) {
  if(fallback)current=fallback;
  const source=fallback||current;
  return provider?provider(source):{texture:source.texture||null,canvas:source.texture?.image||null,cells:source.cells||{},cellsAreSeasonal:false};
}
export function setVegAtlasSource(next) {provider=next;for(const fn of listeners)fn();}
export function onVegAtlasSource(fn) {listeners.add(fn);return ()=>listeners.delete(fn);}

export function placeholderCellMap(rects) {
 const cells={};for(const [sp,green,flower] of [['xacu',0],['bang',4],['phuong',8,10],['sau',2],['banglang',6,11],['cau',15],['catcut',7],['da',3],['non',7],['topi',23],['me',8],['lop',7],['co',16]]){
  cells[sp]={green:rects[green],flush:rects[green],turn:rects[green],red:rects[green],bare:rects[17]};if(flower!==undefined)cells[sp].flower=rects[flower];
 }return cells;
}
