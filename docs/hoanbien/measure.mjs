// node --import ./tests/net/register.mjs docs/hoanbien/measure.mjs E
import fs from 'node:fs';
import path from 'node:path';
import * as T from '../../lib/three.module.js';
import {photoCamera} from './calibrate.mjs';
import {photoVisibleMasks,visibleModuleMasks,maskIoU} from './visible_masks.mjs';
import {fixture,buffers,recorder} from '../../tests/hoanbien_geometry.test.mjs';
import {drawHoanbienRail} from '../../js/lm/hoanbien_materials.js';

const E=path.resolve(process.argv[2]),W=1448,H=1086,c=await fixture();
const cameras=JSON.parse(fs.readFileSync(new URL('../../cameras.json',import.meta.url))),masks=JSON.parse(fs.readFileSync(new URL('./photo_masks.json',import.meta.url)));
const g=recorder();drawHoanbienRail(g,1024,512,{tier:c.k.tier});
const rows=[];
for(const v of cameras.views) {
  const camera=photoCamera(v),d=masks.views.find(d=>d.id===v.id);
  const model=visibleModuleMasks({buffers:buffers(c),parts:c.info.parts,camera,railImage:g.image,W,H}),photo=photoVisibleMasks(d,W,H);
  const onGround=p=>{const r=new T.Raycaster();r.setFromCamera(new T.Vector2(p[0]/724-1,1-p[1]/543),camera);return r.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-2.35),new T.Vector3());};
  const a=onGround(d.tile.a),b=onGround(d.tile.b),measured=a&&b?a.distanceTo(b):null,relativeError=measured===null?null:Math.abs(measured/d.tile.metres-1);
  const qualified=Boolean(v.gate?.qualified&&masks.reviewed);
  rows.push({id:v.id,paving:maskIoU(photo.paving,model.paving),grass:maskIoU(photo.grass,model.grass),
    tile:{...d.tile,backProjectedMetres:measured,relativeError,withinTenPercent:relativeError!==null&&relativeError<=.10,qualified},
    triangles:model.triangles,occludingPixels:model.occludingPixels,qualified});
  // Separate masks and overlays retain every pixel, without a common ROI or
  // model-derived photo annotation: red=photo, blue=model, green=intersection.
  for(const kind of ['paving','grass']) {
    for(const [label,data]of [['photo',photo[kind]],['model',model[kind]]])fs.writeFileSync(path.join(E,`${label}-${kind}-${v.id}.pgm`),Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`),Buffer.from(data.map(v=>v*255))]));
    const out=Buffer.alloc(W*H*3);
    for(let i=0;i<W*H;i++){const a=photo[kind][i],b=model[kind][i];out[i*3]=a?(b?100:230):30;out[i*3+1]=a&&b?210:30;out[i*3+2]=b?(a?100:230):30;}
    fs.writeFileSync(path.join(E,`visible-${kind}-${v.id}.ppm`),Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`),out]));
  }
}
const result={method:masks.method,modelScope:'Published module triangles with z buffering and rail alpha test. Shared-world vegetation/props are not included; this limits acceptance.',tier:c.k.tier,
  thresholds:{iou:.8,tileScale:.1},qualified:rows.every(r=>r.qualified),rows};
fs.writeFileSync(path.join(E,'photo-measurements.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(rows.map(r=>({id:r.id,pavingIoU:r.paving.value,grassIoU:r.grass.value,tileError:r.tile.relativeError,qualified:r.qualified})),null,2));
