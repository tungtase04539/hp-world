// NQENTER1: stable across sessions, tiers and languages; no random/time state.
export function roomVariation(id){
  let seed=2166136261;for(const c of id)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
  return Object.freeze({seed,columns:2+(seed%2),wallItem:seed%3,chalk:seed%7});
}
export function ordinaryCell(base,entry){
  const variant=roomVariation(entry.id),parts={...base.parts};
  let rects=base.rects.slice(),seats=base.seats;
  if(variant.columns===3){
    const scale=1.3/2.3;
    for(const key of ['desk','desk_bow','bench'])parts[key]=base.parts[key].map(p=>({...p,p:[p.p[0]*scale,p.p[1],p.p[2]],s:[p.s[0]*scale,p.s[1],p.s[2]]}));
    rects=rects.filter(r=>!['desk','desk_bow','bench'].includes(r.prop));seats=[];
    for(let row=0;row<4;row++)for(let col=0;col<3;col++){
      const x=.85+col*2.2,z=1.85+row*1.2,id=row+'_'+col;
      rects.push({id:'desk_'+id,prop:'desk',x,z,w:1.3,d:.45,o:{kind:'solid'}},{id:'bench_'+id,prop:'bench',x,z:z+.6,w:1.3,d:.28,o:{kind:'solid'}});
      for(let k=0;k<2;k++)seats.push({id:'seat_'+id+'_'+k,x:x+.325+k*.65,z:z+.74,y:.43,yaw:180,approach:{x:x-.425,z:z+.74}});
    }
  }
  // Ordinary rooms retain generic furniture, windows and all classroom controls.
  const omitted=new Set(['teacher','view_namesake','gallery_w','gallery_e','shelf','tv','duty_board']);
  return {...base,label:entry.label,parts,rects,seats,namesakeId:null,portraitSource:null,variant,windowFacing:entry.windowFacing,
    pointsOut:base.pointsOut.filter(p=>!omitted.has(p.id)),galleryFrames:base.galleryFrames.filter((_,i)=>i%3===variant.wallItem)};
}
