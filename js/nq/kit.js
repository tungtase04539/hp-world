// Owned primitives only. All rotations in data are degrees about rect centres.
import * as THREE from 'three';

export const MATERIAL_CLASSES = Object.freeze(['stucco','wood','metal','glass','fabric','floor','chalkboard','paper','plant','emissive','matte']);
const DEG=Math.PI/180;
const environments=new WeakMap();
function environment(tracker) {
  if(tracker&&environments.has(tracker))return environments.get(tracker);
  const faces=Array.from({length:6},(_,i)=>new THREE.DataTexture(new Uint8Array(i===2?[225,230,221,255]:[175,188,183,255]),1,1));
  const texture=new THREE.CubeTexture(faces);texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;
  texture.addEventListener('dispose',()=>{for(const face of faces)face.dispose();});
  if(tracker){tracker.own(texture);environments.set(tracker,texture);}return texture;
}
export function checkTier(t) {
  if(!Number.isInteger(t)||t<0||t>3)throw new TypeError('nq_invalid_tier');
  return t;
}
export function createTracker() {
  const resources=new Set();let disposed=false;
  return {
    own(resource){if(disposed)throw new Error('nq_tracker_disposed');if(!resource||typeof resource.dispose!=='function')throw new TypeError('nq_disposable_required');resources.add(resource);return resource;},
    get size(){return resources.size;},
    dispose(){if(disposed)return;disposed=true;let failure;for(const resource of resources){try{resource.dispose();}catch(e){failure??=e;}}resources.clear();if(failure)throw failure;}
  };
}
export function materialFor(cls,{tier=1,tracker}={}) {
  checkTier(tier);
  if(!MATERIAL_CLASSES.includes(cls))throw new TypeError('nq_unknown_material');
  const options={vertexColors:true};
  let material;
  if(cls==='emissive')material=new THREE.MeshBasicMaterial({...options,toneMapped:false});
  else if(tier<2||cls==='matte')material=new THREE.MeshLambertMaterial(options);
  else material=new THREE.MeshStandardMaterial({...options,roughness:cls==='metal'?.35:cls==='glass'?.15:cls==='floor'?.75:.8,metalness:cls==='metal'?.65:0,envMapIntensity:.35});
  if(cls==='glass'&&tier>=2){material.transparent=true;material.opacity=.35;material.depthWrite=false;material.side=THREE.DoubleSide;}
  if(tier>=2){material.envMap=environment(tracker);if(!tracker)material.addEventListener('dispose',()=>material.envMap.dispose());}
  material.userData.nqMaterialClass=cls;material.userData.nqEnvMap=tier>=2;
  return tracker ? tracker.own(material) : material;
}
export function rectMatrix(r) {
  if(r?.isMatrix4)return r.clone();
  if(!r)return new THREE.Matrix4();
  if(![r.x,r.z,r.w,r.d].every(Number.isFinite))throw new TypeError('nq_invalid_transform');
  if(!Number.isFinite(r.o?.rot??0)||!Number.isFinite(r.o?.y??0))throw new TypeError('nq_invalid_transform');
  return new THREE.Matrix4().makeTranslation(r.x+r.w/2,r.o?.y??0,r.z+r.d/2)
    .multiply(new THREE.Matrix4().makeRotationY((r.o?.rot??0)*DEG))
    .multiply(new THREE.Matrix4().makeTranslation(-r.w/2,0,-r.d/2));
}
function partGeometry(part,palette,tier) {
  if(!part||!['box','cyl'].includes(part.t)||!Array.isArray(part.p)||part.p.length!==3||!part.p.every(Number.isFinite)||!Array.isArray(part.s)||part.s.length!==3||!part.s.every(n=>Number.isFinite(n)&&n>0)||!MATERIAL_CLASSES.includes(part.m))throw new TypeError('nq_invalid_part');
  if(!['rx','ry','rz'].every(k=>Number.isFinite(part[k]??0)))throw new TypeError('nq_invalid_part_rotation');
  const paint=palette?.[part.c]??part.c;
  if(typeof paint!=='string'||!/^#[0-9a-f]{6}$/i.test(paint))throw new TypeError('nq_invalid_colour');
  const geo=part.t==='box'?new THREE.BoxGeometry(1,1,1):new THREE.CylinderGeometry(.5,.5,1,[6,8,10,12][tier]);
  const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...part.p),new THREE.Quaternion().setFromEuler(new THREE.Euler((part.rx??0)*DEG,(part.ry??0)*DEG,(part.rz??0)*DEG)),new THREE.Vector3(...part.s));
  geo.applyMatrix4(matrix);
  const colour=new THREE.Color(paint),count=geo.attributes.position.count,colors=new Float32Array(count*3);
  for(let i=0;i<count;i++)colour.toArray(colors,i*3);
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
  return geo;
}
// Deliberately local: the kit imports no addon or global material registry.
function mergeGeometry(geometries) {
  const plain=geometries.map(g=>g.index?g.toNonIndexed():g);
  try{
    const result=new THREE.BufferGeometry();
    for(const key of ['position','normal','uv','color']){
      const size=plain[0].attributes[key].itemSize,total=plain.reduce((n,g)=>n+g.attributes[key].array.length,0),data=new Float32Array(total);let offset=0;
      for(const g of plain){data.set(g.attributes[key].array,offset);offset+=g.attributes[key].array.length;}
      result.setAttribute(key,new THREE.BufferAttribute(data,size));
    }
    result.computeBoundingBox();result.computeBoundingSphere();return result;
  }finally{for(let i=0;i<plain.length;i++)if(plain[i]!==geometries[i])plain[i].dispose();}
}
export function mergeParts(parts,palette={}, {tier=1,tracker,transforms}={}) {
  checkTier(tier);if(!Array.isArray(parts))throw new TypeError('nq_parts_array_required');
  const owned=tracker??createTracker(),group=new THREE.Group(),batches=new Map();
  try{
    const matrices=transforms===undefined?[new THREE.Matrix4()]:transforms.map(rectMatrix);
    for(const matrix of matrices)for(const part of parts){const geo=partGeometry(part,palette,tier);geo.applyMatrix4(matrix);if(!batches.has(part.m))batches.set(part.m,[]);batches.get(part.m).push(geo);}
    for(const [cls,geometries]of batches){
      const geo=owned.own(mergeGeometry(geometries)),material=materialFor(cls,{tier,tracker:owned}),mesh=new THREE.Mesh(geo,material);
      mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.nqMaterialClass=cls;group.add(mesh);
    }
    if(!tracker)group.userData.nqDispose=()=>{group.clear();owned.dispose();};
    return group;
  }catch(error){if(!tracker)owned.dispose();throw error;}
  finally{for(const geometries of batches.values())for(const g of geometries)g.dispose();}
}
export function instanced(parts,palette={}, {tier=1,tracker,transforms=[]}={}) {
  checkTier(tier);const owned=tracker??createTracker(),base=mergeParts(parts,palette,{tier,tracker:owned}),group=new THREE.Group();
  try{
    const matrices=transforms.map(rectMatrix);
    for(const source of base.children){const mesh=owned.own(new THREE.InstancedMesh(source.geometry,source.material,matrices.length));
      matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;
      mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.nqMaterialClass=source.userData.nqMaterialClass;
      if(matrices.length){mesh.computeBoundingBox();mesh.computeBoundingSphere();}group.add(mesh);
    }
    if(!tracker)group.userData.nqDispose=()=>{group.clear();owned.dispose();};
    return group;
  }catch(error){if(!tracker)owned.dispose();throw error;}
}
export function buildCellGroup(cell,{tier=1}={}) {
  checkTier(tier);
  if(!cell||![cell.W,cell.D,cell.H].every(n=>Number.isFinite(n)&&n>0)||!Array.isArray(cell.rects)||!cell.parts)throw new TypeError('nq_invalid_cell');
  const tracker=createTracker(),group=new THREE.Group(),palette=cell.palette??{},paint=(token,fallback)=>palette[token]??fallback;
  group.name=cell.id;let disposed=false;
  const box=(p,s,m,c)=>({t:'box',p,s,m,c});
  try{
    group.add(...mergeParts([box([cell.W/2,-.05,cell.D/2],[cell.W,.1,cell.D],'floor',paint('floor','#b8c5bc'))],palette,{tier,tracker}).children.slice());
    const wallParts=[];
    for(const side of ['N','W']){
      const length=side==='N'?cell.W:cell.D,segments=cell.walls?.filter(w=>w.side===side)??[];
      for(const w of segments.length?segments:[{from:0,to:length}]){
        const h=w.h??cell.H,y=(w.y??0)+h/2,mid=(w.from+w.to)/2,span=w.to-w.from;
        wallParts.push(box(side==='N'?[mid,y,-.12]:[-.12,y,mid],side==='N'?[span,h,.24]:[.24,h,span],'stucco',paint('wall','#eadfc6')));
      }
    }
    const walls=mergeParts(wallParts,palette,{tier,tracker});group.add(...walls.children.slice());
    const kerbs=mergeParts([
      box([cell.W/2,.09,cell.D],[cell.W,.18,.24],'stucco',paint('wall','#eadfc6')),
      box([cell.W,.09,cell.D/2],[.24,.18,cell.D],'stucco',paint('wall','#eadfc6'))
    ],palette,{tier,tracker});for(const mesh of kerbs.children)mesh.userData.nqCutaway=true;group.add(...kerbs.children.slice());
    const batches=new Map();
    try{for(const rect of cell.rects){const parts=cell.parts[rect.key??rect.prop];if(!Array.isArray(parts))throw new TypeError('nq_missing_parts');
      const matrix=rectMatrix(rect);
      for(const part of parts){const geo=partGeometry(part,palette,tier);geo.applyMatrix4(matrix);if(!batches.has(part.m))batches.set(part.m,[]);batches.get(part.m).push(geo);}
    }
    for(const [cls,geometries]of batches){const mesh=new THREE.Mesh(tracker.own(mergeGeometry(geometries)),materialFor(cls,{tier,tracker}));mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.nqMaterialClass=cls;group.add(mesh);}}
    finally{for(const geometries of batches.values())for(const geo of geometries)geo.dispose();}
    group.updateMatrixWorld(true);
    return {group,cell,stats:()=>measure(group),dispose(){if(disposed)return;disposed=true;group.clear();tracker.dispose();}};
  }catch(error){group.clear();tracker.dispose();throw error;}
}
// capHero (hotfix phone-D, iOS T1 only via js/tex_cap.js): static atlases only — callers that redraw texture.image later must not pass it.
export function canvasTexture({width,height,draw,tracker,capHero=false,createCanvas=()=>globalThis.document.createElement('canvas')}) {
  if(!Number.isInteger(width)||width<1||!Number.isInteger(height)||height<1||typeof draw!=='function')throw new TypeError('nq_invalid_canvas');
  const canvas=createCanvas();canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d');if(!context)throw new Error('nq_canvas_context_unavailable');
  draw(context,canvas);
  const texture=new THREE.CanvasTexture((capHero&&globalThis.__hpTexCap?.image(canvas,true,createCanvas))||canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.minFilter=THREE.LinearFilter;texture.generateMipmaps=false;
  return tracker?tracker.own(texture):texture;
}
// FONT2 19/11: font failure must degrade, not reject (NQVERIFY4 H1) — rooms await this; painters keep the
// fallback face. NQV5FIX (NQVERIFY5 M1): one warning and one shared retry for every NQ room; `repaint` runs
// again once the retry reloads the faces (a failed face never comes back through FontFaceSet.load()).
const NQ_FACES=[['Be Vietnam Pro',400],['Saira Condensed',600],['Baloo 2',700]];
export async function fontReady(repaint) {
  const fonts=globalThis.document?.fonts;
  try{
    if(typeof fonts?.load==='function')await Promise.all([
      fonts.load('400 16px "Be Vietnam Pro"'),fonts.load('600 16px "Saira Condensed"'),fonts.load('700 16px "Baloo 2"')
    ]);
    if(fonts?.ready)await fonts.ready;
  }catch(error){
    const {recoverFaces}=await import('../shared/font_guard.js');
    await new Promise(resolve=>recoverFaces({set:fonts,tag:'nq',faces:NQ_FACES,failed:error,onFail:resolve,
      onReady:()=>{resolve();if(typeof repaint==='function')repaint();}}));
  }
}
export function measure(obj) {
  let calls=0,triangles=0;
  obj.traverseVisible(o=>{if(o.isMesh){calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});
  return {calls,triangles};
}
