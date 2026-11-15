// CPU depth/alpha raster of actual module buffers, rather than site hulls.
import * as T from '../../lib/three.module.js';

export function fillPolygon(mask,poly,W,H,value=1) {
  if(poly.length<3)return;
  const lo=Math.max(0,Math.floor(Math.min(...poly.map(p=>p[1])))),hi=Math.min(H-1,Math.ceil(Math.max(...poly.map(p=>p[1]))));
  for(let y=lo;y<=hi;y++) {
    const xs=[];
    for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
      const a=poly[j],b=poly[i];
      if((a[1]>y+.5)!==(b[1]>y+.5))xs.push(a[0]+(y+.5-a[1])*(b[0]-a[0])/(b[1]-a[1]));
    }
    xs.sort((a,b)=>a-b);
    for(let k=0;k+1<xs.length;k+=2) {
      const a=Math.max(0,Math.min(W,Math.ceil(xs[k]-.5))),b=Math.max(0,Math.min(W,Math.ceil(xs[k+1]-.5)));
      if(b>a)mask.fill(value,y*W+a,y*W+b);
    }
  }
}

export function photoVisibleMasks(view,W=1448,H=1086) {
  const masks={paving:new Uint8Array(W*H),grass:new Uint8Array(W*H)};
  for(const kind of Object.keys(masks)) {
    for(const p of view[kind])fillPolygon(masks[kind],p,W,H);
    for(const p of view.surfaceHoles?.[kind]||[])fillPolygon(masks[kind],p,W,H,0);
    for(const p of view.occluders||[])fillPolygon(masks[kind],p,W,H,0);
  }
  return masks;
}

export function maskIoU(a,b) {
  let intersection=0,union=0,photo=0,model=0;
  for(let i=0;i<a.length;i++){intersection+=a[i]&&b[i]?1:0;union+=a[i]||b[i]?1:0;photo+=a[i];model+=b[i];}
  return {intersection,union,photo,model,value:union?intersection/union:null};
}

export function visibleModuleMasks({buffers,parts,camera,railImage,groundY=2.35,W=1448,H=1086}) {
  const depth=new Float64Array(W*H).fill(Infinity),labels=new Uint8Array(W*H);
  const M=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const planes=[v=>v.q.w+v.q.x,v=>v.q.w-v.q.x,v=>v.q.w+v.q.y,v=>v.q.w-v.q.y,v=>v.q.w+v.q.z,v=>v.q.w-v.q.z];
  const clip=poly=>{
    for(const f of planes) {
      const out=[];
      for(let i=0;i<poly.length;i++) {
        const a=poly[i],b=poly[(i+1)%poly.length],da=f(a),db=f(b);
        if(da>=0)out.push(a);
        if((da>=0)!==(db>=0)) {const t=da/(da-db);out.push({q:a.q.clone().lerp(b.q,t),uv:a.uv.map((x,j)=>x+(b.uv[j]-x)*t)});}
      }
      poly=out;if(!poly.length)break;
    }
    return poly.map(v=>({x:(v.q.x/v.q.w+1)*W/2,y:(1-v.q.y/v.q.w)*H/2,z:v.q.z/v.q.w,iw:1/v.q.w,uv:v.uv}));
  };
  let triangles=0,occludingPixels=0;
  const frac=x=>x-Math.floor(x);
  function draw(a,b,c,label,cutout) {
    const det=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(det)<1e-10)return;
    const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(W-1,Math.ceil(Math.max(a.x,b.x,c.x)));
    const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(H-1,Math.ceil(Math.max(a.y,b.y,c.y)));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
      const A=((b.y-c.y)*(x+.5-c.x)+(c.x-b.x)*(y+.5-c.y))/det;
      const B=((c.y-a.y)*(x+.5-c.x)+(a.x-c.x)*(y+.5-c.y))/det,C=1-A-B;
      if(A< -1e-8||B< -1e-8||C< -1e-8)continue;
      const z=A*a.z+B*b.z+C*c.z,i=y*W+x;if(z>=depth[i])continue;
      if(cutout) {
        const d=A*a.iw+B*b.iw+C*c.iw;
        const u=(A*a.uv[0]*a.iw+B*b.uv[0]*b.iw+C*c.uv[0]*c.iw)/d,v=(A*a.uv[1]*a.iw+B*b.uv[1]*b.iw+C*c.uv[1]*c.iw)/d;
        const tx=Math.min(railImage.width-1,Math.floor(frac(u)*railImage.width)),ty=Math.min(railImage.height-1,Math.floor(frac(1-v)*railImage.height));
        if(railImage.data[(ty*railImage.width+tx)*4+3]<128)continue;
      }
      depth[i]=z;labels[i]=label;
    }
  }
  for(const buffer of buffers) {
    const ranges=parts.filter(p=>p.id.startsWith('paving_')).flatMap(p=>p.ranges.filter(r=>r.key===buffer.mk+'|'+buffer.bk));
    for(let j=0;j<buffer.i.length;j+=3) {
      const indices=buffer.i.slice(j,j+3),flat=indices.every(i=>Math.abs(buffer.p[i*3+1]-groundY)<1e-6);
      let label=0;
      if(flat) {
        if(['hoanbien_granite','hoanbien_brick'].includes(buffer.mk))label=1;
        if(buffer.mk==='hoanbien_weather'&&ranges.some(r=>j>=r.from&&j<r.to))label=1;
        if(buffer.mk==='hoanbien_vegetation')label=2;
      }
      const poly=clip(indices.map(i=>({q:new T.Vector4(...buffer.p.slice(i*3,i*3+3),1).applyMatrix4(M),uv:buffer.u.slice(i*2,i*2+2)})));
      for(let k=1;k+1<poly.length;k++){draw(poly[0],poly[k],poly[k+1],label,buffer.mk==='hoanbien_rail');triangles++;}
    }
  }
  const paving=new Uint8Array(W*H),grass=new Uint8Array(W*H);
  for(let i=0;i<labels.length;i++){paving[i]=labels[i]===1?1:0;grass[i]=labels[i]===2?1:0;if(Number.isFinite(depth[i])&&!labels[i])occludingPixels++;}
  return {paving,grass,labels,triangles,occludingPixels};
}
