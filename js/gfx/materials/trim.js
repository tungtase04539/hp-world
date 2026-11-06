/** X0e measured strips already include the inset; nominal strips do not. */
export function stripUV(row,index,v){
 const measured=row.measuredStrips??row.textureStrips,strips=measured??row.strips,s=strips?.[index];
 if(!s||!Number.isFinite(s.v0)||!Number.isFinite(s.v1))throw new RangeError('Missing trim strip '+index);
 const h=row.loadedH??row.srcH??2048,inset=(6*h/2048)/h;
 // The measured X0e record has px/rawPx and is already inset. A bare bound is not.
 const alreadyInset=measured&&!!s.rawPx,a=s.v0+(alreadyInset?0:inset),b=s.v1-(alreadyInset?0:inset);
 if(b<a)throw new RangeError('Trim strip narrower than inset');return a+(b-a)*Math.max(0,Math.min(1,v));
}
export function remapGeometryV(geometry,row,strip){const uv=geometry.getAttribute('uv');if(!uv)throw Error('Trim geometry needs uv');for(let i=0;i<uv.count;i++)uv.setY(i,stripUV(row,strip,uv.getY(i)));uv.needsUpdate=true;return geometry;}
