import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(process.env.TEST_TARGET_ROOT || fileURLToPath(new URL('../../../', import.meta.url)));
export const BASE = 'bade6919d85e62376f1846da2eb255bad2dedba0';
export const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8').replace(/\r\n/g, '\n');
export const production = name => import(pathToFileURL(path.join(ROOT, name)).href);
export function requireMigration() {
  assert.ok(fs.existsSync(path.join(ROOT, 'js/lm/nhaken.js')), 'missing Nha Ken migration module');
  assert.ok(fs.existsSync(path.join(ROOT, 'js/lm/nhaken_floor.js')), 'missing sixteen-sector mosaic module');
}
export async function buildFixture() {
  requireMigration();
  const [THREE, index, kit, pavilion, terrain, bridges] = await Promise.all([
    production('lib/three.module.js'), production('js/lm/index.js'), production('js/lm/kit.js'),
    production('js/lm/nhaken.js'), production('js/terrain.js'), production('js/bridges.js'),
  ]);
  assert.ok(index.TARGETS.nhaken, 'registered TARGETS.nhaken before constructing context');
  const scene = new THREE.Scene(), world = { lmMasses: [], facadeMats: [], roadNet: null, decks: bridges.makeDeckIndex([]) };
  kit.initKit(world);
  const context = index.makeCtx('nhaken', index.TARGETS.nhaken, { world, LAND_H: 2, groundHeightNoDeck: terrain.groundHeightNoDeck }, scene);
  const saved = new Map();
  for (const name of ['setTimeout','setInterval','requestAnimationFrame','requestIdleCallback']) {
    saved.set(name,globalThis[name]); globalThis[name]=()=>{throw Error('per-frame/timer work in pavilion: '+name);};
  }
  let info;
  try { info = pavilion.default.build(context.k); }
  finally { for(const [name,value] of saved)globalThis[name]=value; }
  for (const t of context.pend.terraces) world.decks.addTerrace(t);
  return { ...context, info, scene, world, THREE, pavilion, kit, index };
}
export function localBuffer(c, b) {
  return Array.from({length:b.p.length/3},(_,i)=>{
    const [x,z]=c.k.toLocal(b.p[i*3],b.p[i*3+2]);
    return {p:[x,b.p[i*3+1]-c.k.F.y0,z],n:b.n.slice(i*3,i*3+3),c:b.c.slice(i*3,i*3+3),uv:b.u.slice(i*2,i*2+2)};
  });
}
export function buffers(c) { return c.pend.builders.flatMap(B=>[...B.bufs.values()]); }
export function lab(rgb) {
  const c=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
  const xyz=[[.4124564,.3575761,.1804375],[.2126729,.7151522,.072175],[.0193339,.119192,.9503041]]
    .map((row,j)=>row.reduce((s,v,i)=>s+v*c[i],0)/[.95047,1,1.08883][j]);
  const f=xyz.map(v=>v>.008856?v**(1/3):7.787*v+16/116);
  return [116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])];
}
export const deltaE = (a,b) => Math.hypot(...lab(a).map((v,i)=>v-lab(b)[i]));
export const srgb = c => c.map(v=>255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));
export const close = (a,b,e=.00001) => Math.abs(a-b)<=e;
export function distance(p, ring) {
  return Math.min(...ring.map((a,i)=>{
    const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));
    return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);
  }));
}
export function canvasRecorder(size) {
  const paths=[],arcs=[],pixels=new Uint8ClampedArray(size*size*4).fill(128);
  for(let i=3;i<pixels.length;i+=4)pixels[i]=255;
  let current=[];
  return {paths,arcs,output:null,fillStyle:'',
    fillRect(){},beginPath(){current=[];},moveTo(x,y){current.push([x,y]);},lineTo(x,y){current.push([x,y]);},
    arc(x,y,r,a,b){arcs.push({x,y,r,a,b,color:this.fillStyle});},closePath(){},
    fill(){if(current.length)paths.push({points:current.slice(),color:this.fillStyle});},
    getImageData(){return {width:size,height:size,data:pixels.slice()};},
    putImageData(image){this.output=image.data;},
  };
}
