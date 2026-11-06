// XB9 codec: pure typed-array conversion. No renderer, Three, DOM or I/O.
const vectorTypes={p:3,n:3,u:2,t:3,l:1,a:4};
function sphere(p){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.length;i++) {const axis=i%3;lo[axis]=Math.min(lo[axis],p[i]);hi[axis]=Math.max(hi[axis],p[i]);}
 const c=lo.map((x,i)=>(x+hi[i])/2);let r2=0;
 for(let i=0;i<p.length;i+=3)r2=Math.max(r2,(p[i]-c[0])**2+(p[i+1]-c[1])**2+(p[i+2]-c[2])**2);
 return [...c,Math.sqrt(r2)];
}
function selection(row){
 if(!row||typeof row.pool!=='string'||!row.pool||row.kind!=='opaque'||!Number.isInteger(row.layer)||row.layer<0||row.layer>255||!Array.isArray(row.typLin)||row.typLin.length!==3||row.typLin.some(x=>!Number.isFinite(x)||x<=0)||!Number.isFinite(row.tile)||row.tile<=0)throw Error('Invalid XB9 row/slot descriptor');
 return row;
}
/** Input entries retain world positions and the kit's original index winding.
 * Unselected buckets are returned by identity; selected buckets are never mutated.
 * Near groups retain independent visibility domains even when their pools match. */
export function convertLandmarkBuffers(buffers,gfx=null){
 if(!gfx)return {buffers,gfx:[],converted:{verts:0,tris:0},addedBytes:0};
 if(gfx.v!==1||!gfx.rows)throw Error('Invalid XB9 descriptor');
 const legacy=[],groups=new Map();let oldBytes=0;
 for(const b of buffers){
  const candidate=gfx.rows[b.key];if(!candidate||!b.i.length){legacy.push(b);continue;}
  const row=selection(candidate),near=b.bk==='near'?`${b.frame.ox},${b.frame.oz},${b.nearR}`:'';
  if(!['core','near'].includes(b.bk))throw Error('Unknown landmark band');
  const key=JSON.stringify([row.pool,row.kind,b.bk,near]);let group=groups.get(key);
  if(!group){group={pool:row.pool,kind:row.kind,bk:b.bk,frame:b.frame,nearR:b.nearR,parts:[],verts:0,indices:0};groups.set(key,group);}
  const verts=b.p.length/3;if(!Number.isInteger(verts)||b.n.length!==b.p.length||b.c.length!==b.p.length||b.u.length!==verts*2)throw Error('Invalid landmark buffer lengths');
  group.parts.push({b,row,offset:group.verts});group.verts+=verts;group.indices+=b.i.length;
  oldBytes+=verts*44+b.i.length*(verts>65535?4:2);
 }
 const converted={verts:0,tris:0};const result=[];let newBytes=0;
 for(const group of groups.values()){
  const out={pool:group.pool,kind:group.kind,bk:group.bk,frame:group.frame,nearR:group.nearR};
  for(const [attr,size] of Object.entries(vectorTypes))out[attr]=new (attr==='l'?Uint8Array:attr==='a'?Uint8Array:Float32Array)(group.verts*size);
  out.i=new (group.verts>65535?Uint32Array:Uint16Array)(group.indices);let cursor=0;
  for(const {b,row,offset} of group.parts){
   out.p.set(b.p,offset*3);out.n.set(b.n,offset*3);
   for(let v=0;v<b.p.length/3;v++){
    out.l[offset+v]=row.layer;out.a.set([0,2,0,0],(offset+v)*4);
    for(let axis=0;axis<3;axis++)out.t[(offset+v)*3+axis]=b.c[v*3+axis]/row.typLin[axis];
    for(let axis=0;axis<2;axis++)out.u[(offset+v)*2+axis]=b.u[v*2+axis]*row.tile;
   }
   for(const index of b.i)out.i[cursor++]=offset+index;
  }
  out.sphere=sphere(out.p);converted.verts+=group.verts;converted.tris+=group.indices/3;
  // prepare adds explicit normalized Uint8 white RGB, also counted here.
  newBytes+=Object.keys(vectorTypes).reduce((n,k)=>n+out[k].byteLength,0)+out.i.byteLength+group.verts*3;
  result.push(out);
 }
 return {buffers:legacy,gfx:result,converted,addedBytes:newBytes-oldBytes};
}
