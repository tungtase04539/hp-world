import {rules} from '../../../js/gfx/kits/types.js';

export const bounds=()=>Object.fromEntries(rules.rules.find(r=>r.id==='e6_tube').when.or.map(p=>p.lte));
export function facingRows(src='cityx'){
 const width=bounds().width/2,depth=12;
 return Array.from({length:60},(_,i)=>{
  const row=Math.floor(i/30),column=i%30,x=column*width,z=row===0?-depth:6,id='facing:'+row+':'+String(column).padStart(2,'0');
  return {src,id,area:width*depth,width,longSide:depth,rectFill:1,cx:x+width/2,cz:z+depth/2,ring:src==='rb'?'core':'cityx',floors:4,height:13.8,
   rb:src==='rb'?{styleName:'TUBE',roofName:'FLAT',useName:'home',fp:null}:null,tags:null,lm:false,
   streetKey:'row:'+row,along:x,front:[x+width/2,row===0?0:6],frontage:width,
   footprint:[[x,z],[x+width,z],[x+width,z+depth],[x,z+depth]],edgeRoles:row===0?['back','party','front','party']:['front','party','back','party']};
 });
}
export function pinRows(buildings,kits){
 for(const b of buildings)b.ctx={floors:b.floors,paint:kits.variants[b.type.kit].params.paint.values[0]};
 return buildings;
}
