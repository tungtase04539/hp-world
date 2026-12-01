// Procedural, self-authored HQ furnishing silhouettes, batched by scene.js.
export function buildClubFurniture(box,club){
 const color=club.layout?.theme||club.badge?.color||'#168b88',wood='#b38a55',cream='#f5e7b9';
 // Every level adds one visible wall ornament, even before custom placement.
 for(let i=0;i<club.level;i++)box(4+i*1.7,2.7,.1,.7,.75,.12,i%2?color:wood);
 const items=club.layout?.items||[];
 for(const p of items){
  const part=(dx,y,dz,w,h,d,c)=>{const a=p.rotation*Math.PI/2;box(p.x+Math.cos(a)*dx+Math.sin(a)*dz,y,p.z-Math.sin(a)*dx+Math.cos(a)*dz,p.rotation%2?d:w,h,p.rotation%2?w:d,c);};
  if(['bench','sofa'].includes(p.item)){part(0,.5,0,1.7,.25,.7,color);part(0,.9,-.3,1.7,.8,.15,color);for(const dx of [-.65,.65])part(dx,.25,0,.15,.5,.5,wood);}
  if(p.item==='table'){part(0,.85,0,1.8,.16,1.4,wood);for(const dx of [-.7,.7])for(const dz of [-.5,.5])part(dx,.4,dz,.1,.8,.1,wood);}
  if(p.item==='plant'){part(0,.3,0,.7,.6,.7,wood);part(0,1.1,0,1,1.2,1,'#4f7e63');}
  if(['flag','pennant'].includes(p.item)){part(0,1.3,0,.08,2.6,.08,wood);part(.4,2,0,.8,.65,.08,color);}
  if(['shelf','display'].includes(p.item)){for(const y of [.15,.9,1.65])part(0,y,0,1.6,.1,.6,wood);for(const dx of [-.75,.75])part(dx,.9,0,.1,1.8,.6,wood);for(const dx of [-.45,.1,.5])part(dx,1.12,0,.25,.4,.25,color);}
  if(p.item==='lamp'){part(0,.05,0,.6,.1,.6,wood);part(0,1.1,0,.1,2.2,.1,wood);part(0,2.15,0,.8,.3,.8,cream);}
  if(p.item==='trophy'){part(0,.4,0,.8,.8,.8,wood);part(0,1,0,.25,.5,.25,'#e2aa46');part(0,1.45,0,.9,.45,.5,'#e2aa46');}
 }
 if(club.furnished){for(const x of [8,13,18]){box(x,.5,12,2.5,.2,.7,color);box(x,.9,11.7,2.5,.7,.1,color);}}
}
