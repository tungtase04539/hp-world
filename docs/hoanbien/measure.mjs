// Node-only conservative layout diagnostic. No photo acceptance inferred from it.
// node --import ./tests/net/register.mjs docs/hoanbien/measure.mjs E
import fs from 'node:fs';
import path from 'node:path';
import * as T from '../../lib/three.module.js';
import {planHoanbien} from '../../js/lm/hoanbien_site.js';
const E=path.resolve(process.argv[2]),W=1448,H=1086,plan=planHoanbien(),cameras=JSON.parse(fs.readFileSync(new URL('../../cameras.json',import.meta.url))),masks=JSON.parse(fs.readFileSync(new URL('./photo_masks.json',import.meta.url)));
function fill(mask,poly){
 if(poly.length<3)return;
 const lo=Math.max(0,Math.floor(Math.min(...poly.map(p=>p[1])))),hi=Math.min(H-1,Math.ceil(Math.max(...poly.map(p=>p[1]))));
 for(let y=lo;y<=hi;y++){
  const xs=[];for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i];if((a[1]>y+.5)!==(b[1]>y+.5))xs.push(a[0]+(y+.5-a[1])*(b[0]-a[0])/(b[1]-a[1]));}xs.sort((a,b)=>a-b);
  for(let k=0;k<xs.length;k+=2)mask.fill(1,y*W+Math.max(0,Math.ceil(xs[k]-.5)),y*W+Math.min(W,Math.ceil(xs[k+1]-.5)));
 }
}
function clip(poly){
 for(const f of [v=>v.w+v.x,v=>v.w-v.x,v=>v.w+v.y,v=>v.w-v.y,v=>v.w+v.z,v=>v.w-v.z]){
  const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=f(a),db=f(b);if(da>=0)out.push(a);if((da>=0)!==(db>=0))out.push(a.clone().lerp(b,da/(da-db)));}poly=out;if(!poly.length)break;
 }return poly.map(v=>[(v.x/v.w+1)*W/2,(1-v.y/v.w)*H/2]);
}
function iou(a,b){let intersection=0,union=0,photo=0,model=0;for(let i=0;i<a.length;i++){intersection+=a[i]&&b[i]?1:0;union+=a[i]||b[i]?1:0;photo+=a[i];model+=b[i];}return {intersection,union,photo,model,value:union?intersection/union:null};}
const rows=[];
for(const v of cameras.views){
 const c=new T.PerspectiveCamera(v.fov,4/3,.1,16000);c.position.fromArray(v.eye);c.lookAt(...v.target);c.updateMatrixWorld(true);
 const M=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse),project=ring=>clip(ring.map(p=>new T.Vector4(p[0],2.35,p[1],1).applyMatrix4(M))),d=masks.views.find(d=>d.id===v.id);
 const model={paving:new Uint8Array(W*H),grass:new Uint8Array(W*H)},photo={paving:new Uint8Array(W*H),grass:new Uint8Array(W*H)};
 for(const cell of plan.cells){fill(model.paving,project(cell.walk));if(cell.lawn)fill(model.grass,project(cell.lawn));}
 for(const kind of ['paving','grass'])for(const p of d[kind])fill(photo[kind],p);
 const onGround=p=>{const r=new T.Raycaster();r.setFromCamera(new T.Vector2(p[0]/724-1,1-p[1]/543),c);return r.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-2.35),new T.Vector3());};
 const a=onGround(d.tile.a),b=onGround(d.tile.b),measured=a.distanceTo(b),relativeError=Math.abs(measured/d.tile.metres-1);
 const row={id:v.id,paving:iou(photo.paving,model.paving),grass:iou(photo.grass,model.grass),tile:{...d.tile,backProjectedMetres:measured,relativeError,withinTenPercent:relativeError<=.10,qualified:false},qualified:false};rows.push(row);
 // PPM: red=photo only, blue=model only, light green=intersection. No text.
 const out=Buffer.alloc(W*H*3);for(let i=0;i<W*H;i++){const a=photo.paving[i]||photo.grass[i],b=model.paving[i]||model.grass[i];out[i*3]=a?(b?100:230):30;out[i*3+1]=a&&b?210:30;out[i*3+2]=b?(a?100:230):30;}
 fs.writeFileSync(path.join(E,'surface-mask-'+v.id+'.ppm'),Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`),out]));
}
const result={method:masks.method,thresholds:{iou:.8,tileScale:.1},qualified:false,rows};fs.writeFileSync(path.join(E,'photo-measurements.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(rows.map(r=>({id:r.id,pavingIoU:r.paving.value,grassIoU:r.grass.value,tileError:r.tile.relativeError})),null,2));
