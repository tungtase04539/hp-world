// Capture with the real BASE home renderer before production edits. Tests only read the JSON.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
export const digest=value=>createHash('sha256').update(JSON.stringify(value).replace(/\r\n/g,'\n')).digest('hex');
export function installCanvasStubs(){
  const canvases=[];
  globalThis.document={createElement(tag){
    if(tag!=='canvas')throw Error('NX54 expected G7 canvas');
    const recipe=[],canvas={width:0,height:0,recipe};
    const target={createRadialGradient(...args){recipe.push(['radial',...args]);return {addColorStop(...v){recipe.push(['stop',...v]);}};},
      createLinearGradient(...args){recipe.push(['linear',...args]);return {addColorStop(...v){recipe.push(['stop',...v]);}};},measureText:()=>({width:10})};
    const ctx=new Proxy(target,{get:(t,k)=>t[k]??((...v)=>recipe.push([k,...v])),set(t,k,v){recipe.push(['set',k,typeof v==='object'?'gradient':v]);t[k]=v;return true;}});
    canvas.getContext=()=>ctx;canvases.push(canvas);return canvas;
  }};
  return canvases;
}
export const legacyRoom={layout:[
  {item:'home_chair',x:1,z:1,rotation:1},{item:'home_table',x:3,z:1,rotation:0},
  {item:'home_sofa',x:3,z:4,rotation:2},{item:'home_shelf',x:8,z:1,rotation:0},
  {item:'home_plant',x:9,z:5,rotation:0},{item:'home_rug',x:6,z:6,rotation:0},
],people:[{x:2,z:3,seat:null},{x:3,z:4,seat:'home_sofa'}]};
export function cellLayout(table,cell){
  if(cell.id==='ward')return [];
  const starter=cell.starter??[];
  const layout=starter.map(([item,x,z,rotation])=>x==='ceiling'?{item,ceiling:z}:x==='surface'?{item,host:z,slot:0}:{item,x,z,rotation});
  layout.push({item:'giuong_sat_don',x:2,z:2,rotation:1},{item:'den_cay',x:4,z:3,rotation:0});
  if(cell.houseId==='townhouse')for(const p of layout)p.cell=cell.id;
  return layout;
}
const stateKeys=['type','opacity','transparent','depthWrite','depthTest','side','shadowSide','forceSinglePass','blending','toneMapped','alphaTest','roughness','metalness','envMapIntensity','vertexColors','premultipliedAlpha','flatShading','fog','polygonOffset','polygonOffsetFactor','polygonOffsetUnits'];
export function mapSignature(map){
  if(!map)return null;
  return {type:map.type,width:map.image.width,height:map.image.height,recipe:digest(map.image.recipe??[]),wrapS:map.wrapS,wrapT:map.wrapT,
    repeat:map.repeat.toArray(),offset:map.offset.toArray(),colorSpace:map.colorSpace,minFilter:map.minFilter,magFilter:map.magFilter,
    anisotropy:map.anisotropy,generateMipmaps:map.generateMipmaps,flipY:map.flipY};
}
export function materialSignature(m){
  return {...Object.fromEntries(stateKeys.filter(k=>m[k]!==undefined).map(k=>[k,m[k]])),color:m.color?.toArray()??null,
    key:m.customProgramCacheKey().replace(/\r\n/g,'\n'),map:mapSignature(m.map)};
}
export function signature(view){
  view.scene.updateMatrixWorld(true);const meshes=[],lights=[];let objects=0,calls=0,triangles=0,geometryBytes=0;
  const arrays=new Set();
  view.scene.traverse(o=>{
    objects++;
    if(o.isMesh||o.isLineSegments){
      const g=o.geometry,m=o.material;
      if(o.isMesh){calls++;triangles+=(g.index?.count??g.attributes.position.count)/3*(o.count??1);}
      for(const a of [...Object.values(g.attributes),g.index,o.instanceMatrix,o.instanceColor].filter(Boolean))if(!arrays.has(a.array)){arrays.add(a.array);geometryBytes+=a.array.byteLength;}
      meshes.push({name:o.name,type:o.type,count:o.count??1,visible:o.visible,matrix:o.matrix.toArray(),world:o.matrixWorld.toArray(),
        instances:o.instanceMatrix?digest(Array.from(o.instanceMatrix.array)):null,instanceUsage:o.instanceMatrix?.usage??null,
        attributes:Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,{type:a.array.constructor.name,size:a.itemSize,count:a.count,normalized:a.normalized,instance:!!a.isInstancedBufferAttribute,hash:digest(Array.from(a.array))}])),
        index:g.index?digest(Array.from(g.index.array)):null,material:materialSignature(m),
        instanceColor:o.instanceColor?digest(Array.from(o.instanceColor.array)):null,renderOrder:o.renderOrder,castShadow:o.castShadow,receiveShadow:o.receiveShadow,frustumCulled:o.frustumCulled});
    }
    if(o.isLight)lights.push({type:o.type,color:o.color.toArray(),ground:o.groundColor?.toArray()??null,intensity:o.intensity,distance:o.distance??null,decay:o.decay??null,position:o.position.toArray(),visible:o.visible,castShadow:o.castShadow});
  });
  return {objects,calls,triangles,geometryBytes,meshes,lights,background:view.scene.background.toArray(),
    camera:{fov:view.camera.fov,near:view.camera.near,far:view.camera.far,position:view.camera.position.toArray(),quaternion:view.camera.quaternion.toArray()},
    canvases:view.canvases?.().map(c=>({width:c.width,height:c.height,recipe:digest(c.recipe)}))??[],
    resources:view.resources?.().map(r=>r.isTexture?'Texture':r.isMaterial?r.type:r.isBufferGeometry?'Geometry':r.type)??[]};
}
export async function snapshots(root=fileURLToPath(new URL('../../../../',import.meta.url))){
  const {createHomeScene}=await import(pathToFileURL(path.join(root,'js/interior/home.js')).href);
  const table=JSON.parse(fs.readFileSync(path.join(root,'content/v2/furniture.json'),'utf8')),out={};
  installCanvasStubs();
  const legacy=createHomeScene();try{legacy.update(legacyRoom);out.legacy=signature(legacy);}finally{legacy.dispose();}
  for(const tier of [0,1,2,3])for(const cell of Object.values(table.cells)){
    const v=createHomeScene({furniture:table,tier,cell:cell.id,houseId:cell.houseId,reducedMotion:true});
    try{
      const stages={initial:signature(v)};
      v.update({layout:cellLayout(table,cell),hour:12,people:[{x:1,z:1,cell:cell.id}]});v.animate(0);stages.day=signature(v);
      v.update({hour:21});v.setLights(false);stages.nightOff=signature(v);v.setLights(true);stages.nightOn=signature(v);
      out[`T${tier}:${cell.id}`]=stages;
    }finally{v.dispose();}
  }
  return out;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  await import('../../../net/register.mjs');
  const out=await snapshots(process.argv[2]);fs.writeFileSync(process.argv[3],JSON.stringify(out,null,2)+'\n');
  console.log('NX54_BASE_SIGNATURES '+Object.keys(out).length);
}
