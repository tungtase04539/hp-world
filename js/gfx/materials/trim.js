/** No Three import: accepts any geometry implementing getAttribute('uv'). */
export function stripUV(row,stripIndex,v){
 const strips=row.measuredStrips??row.strips,s=strips?.[stripIndex];if(!s)throw new RangeError('Unknown trim strip '+stripIndex);
 const height=row.loadedH??row.srcH??2048,inset=(6*height/2048)/height;
 // X0e measured bounds retain already inset v0/v1 under uv, otherwise raw bounds.
 const low=s.uv?.v0??s.insetV0??(s.rawPx&&s.px?s.v0:s.v0+inset),high=s.uv?.v1??s.insetV1??(s.rawPx&&s.px?s.v1:s.v1-inset);
 if(!(high>=low))throw Error('Trim strip narrower than inset');return low+(high-low)*Math.max(0,Math.min(1,v));
}
export function remapGeometryV(geometry,row,strip){const uv=geometry.getAttribute('uv');if(!uv)throw Error('Trim geometry requires UV');for(let i=0;i<uv.count;i++)uv.setY(i,stripUV(row,strip,uv.getY(i)));uv.needsUpdate=true;return geometry;}
