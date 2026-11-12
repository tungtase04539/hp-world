import * as THREE from 'three';
import { furnitureById, footprint, homeCell, homeItemBounds } from '../shared/home.js';
// No assets, shadows or postprocessing. Maximum 32 pieces + 9 residents.
function createLegacyHomeScene() {
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xadc9c5);
  const camera=new THREE.PerspectiveCamera(45,1,.1,80);camera.position.set(15,17,20);camera.lookAt(5,0,4);
  scene.add(new THREE.HemisphereLight(0xfff8e9,0x68817d,1.2));
  const light=new THREE.DirectionalLight(0xffe4b1,1.2);light.position.set(1,8,4);scene.add(light);
  const resources=[],mats=new Map(),geometry=new THREE.BoxGeometry(1,1,1);resources.push(geometry);
  const material=color=>{if(!mats.has(color)){const m=new THREE.MeshStandardMaterial({color,roughness:.85});mats.set(color,m);resources.push(m);}return mats.get(color);};
  function box(parent,x,y,z,w,h,d,color){const m=new THREE.Mesh(geometry,material(color));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;}
  box(scene,5.5,-.15,4.5,12.2,.3,10.2,0xdac9aa);
  box(scene,5.5,1.6,-.6,12.2,3.2,.18,0xf5e6cb);box(scene,-.6,1.6,4.5,.18,3.2,10.2,0x96b9ac);
  box(scene,7,1.8,-.48,3,1.6,.1,0x456d74);box(scene,7,1.8,-.4,.08,1.6,.1,0xf7e8ca);box(scene,7,1.8,-.39,3,.08,.1,0xf7e8ca);
  box(scene,-.48,1.1,0,.1,2.2,1.1,0x8c6848);box(scene,-.39,1.1,.35,.12,.1,.1,0xf3ca6a);
  const lines=[];for(let x=-.5;x<12;x++)lines.push(x,.015,-.5,x,.015,9.5);for(let z=-.5;z<10;z++)lines.push(-.5,.015,z,11.5,.015,z);
  const gridGeometry=new THREE.BufferGeometry();gridGeometry.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));const gridMaterial=new THREE.LineBasicMaterial({color:0xb6a386});scene.add(new THREE.LineSegments(gridGeometry,gridMaterial));resources.push(gridGeometry,gridMaterial);
  const furnishings=new THREE.Group(),people=new THREE.Group();scene.add(furnishings,people);
  let signature='';
  function update(snapshot){
    const key=JSON.stringify(snapshot.layout);if(key!==signature){signature=key;furnishings.clear();
      for(const p of snapshot.layout){const item=furnitureById(p.item);if(!item)continue;const f=footprint(p),g=new THREE.Group();g.position.set(p.x+(f.w-1)/2,0,p.z+(f.d-1)/2);g.rotation.y=-p.rotation*Math.PI/2;furnishings.add(g);
        if(item.id==='home_rug'){box(g,0,.025,0,item.w-.1,.035,item.d-.1,item.color);continue;}
        if(item.id==='home_plant'){box(g,0,.23,0,.5,.45,.5,0xb77848);box(g,0,.8,0,.6,.8,.6,item.color);continue;}
        const height=item.id==='home_shelf'?1.8:.5;
        if(item.seat){box(g,0,.46,0,item.w-.12,.16,item.d-.12,item.color);box(g,0,.85,-.36,item.w-.12,.7,.16,item.color);for(const x of [-item.w/2+.18,item.w/2-.18])for(const z of [-.3,.3])box(g,x,.2,z,.12,.4,.12,item.color);}
        else box(g,0,height/2,0,item.w-.12,height,item.d-.12,item.color);
        if(item.id==='home_shelf')for(let i=0;i<5;i++)box(g,-.7+i*.32,1.3,.48,.22,.5,.08,[0x427c7d,0xd4a95e,0xb65d51][i%3]);
      }
    }
    people.clear();for(const [i,p] of snapshot.people.entries()){
      const g=new THREE.Group();g.position.set(p.x,0,p.z);people.add(g);
      const seat=snapshot.layout.find(item=>item.item===p.seat);if(seat)g.rotation.y=-seat.rotation*Math.PI/2;
      box(g,0,p.seat ? .85 : 1.075,0,.46,.65,.32,i?0xd29466:0x427c7d);box(g,0,p.seat?1.38:1.605,0,.34,.36,.34,0xe5b78e);
      for(const x of [-.13,.13])if(p.seat){box(g,x,.57,.18,.17,.14,.5,0x36505d);box(g,x,.285,.43,.17,.57,.2,0x36505d);}else box(g,x,.375,0,.17,.75,.2,0x36505d);
    }
  }
  const size=new THREE.Vector2();
  function render(renderer){renderer.getSize(size);camera.aspect=size.x/size.y;const k=Math.max(1,.95/camera.aspect);camera.position.set(5.5+10*k,17*k,4.5+15.5*k);camera.lookAt(5.5,0,4.5);camera.updateProjectionMatrix();renderer.setRenderTarget(null);renderer.render(scene,camera);}
  return {scene,camera,update,render,dispose(){for(const r of resources)r.dispose();scene.clear();}};
}

// Loaded explicitly by the v2 home host. Importing the legacy renderer loads no content.
let v2Furniture=null;
export const HOME_MATERIAL_PORT_VERSION = 1;
export const HOME_PHOTO_RENDER_VERSION = 1;
const photoIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const photoTilePattern=/^data:image\/jpeg;base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
export function photoFaceSlots(table,layout,photoTiles){
  if(!Array.isArray(table?.rows)||!Array.isArray(layout)||!photoTiles||typeof photoTiles!=='object'||Array.isArray(photoTiles))return [];
  const slots=[],seen=new Set();
  for(const [placement,p] of layout.entries()){
    const item=table.rows.find(r=>r?.id===p?.item),photoId=p?.photoId;
    if(item?.category!=='khung_anh'||!(item.flags?.photo>=1)||typeof photoId!=='string'||!photoIdPattern.test(photoId)||seen.has(photoId)||!Object.hasOwn(photoTiles,photoId))continue;
    const dataUrl=photoTiles[photoId];
    if(typeof dataUrl!=='string'||dataUrl.length<=23||!photoTilePattern.test(dataUrl))continue;
    slots.push({placement,photoId,dataUrl});seen.add(photoId);if(slots.length===12)break;
  }
  return slots;
}
async function decodePhotoTile(dataUrl){
  const bytes=Uint8Array.from(atob(dataUrl.slice(23)),c=>c.charCodeAt(0)),blob=new Blob([bytes],{type:'image/jpeg'});
  if(typeof createImageBitmap==='function'){
    try{return await createImageBitmap(blob,{imageOrientation:'flipY'});}catch{/* Older decoders can still use the image element path. */}
  }
  if(typeof Image!=='function')return null;
  return new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>resolve(null);image.src=dataUrl;});
}
export function configureHomeScenes(table){
  if(table?.owner!=='G7'||!Array.isArray(table.rows)||!table.cells)throw TypeError('invalid_home_scene_table');
  v2Furniture=table;
}
export function createHomeScene(opts){
  if(!opts?.cell&&!opts?.houseId)return createLegacyHomeScene();
  return createV2HomeScene(opts);
}
function createV2HomeScene(opts){
  const table=opts.furniture??v2Furniture;if(!table)throw Error('home_scene_content_required');
  const tier=Math.max(0,Math.min(3,Math.trunc(opts.tier??1))),houseId=opts.houseId??(typeof opts.cell==='object'?opts.cell.houseId:table.cells[opts.cell]?.houseId);
  let cell=typeof opts.cell==='object'?opts.cell:homeCell(table,houseId,opts.cell);
  if(!cell)throw Error('invalid_home_cell');
  // The host hands over a ready synchronous port before any scene allocation.
  let materialPort=opts.materialPort??null;
  if(materialPort!==null){
    if(materialPort.version!==HOME_MATERIAL_PORT_VERSION||typeof materialPort.then==='function'||!['bind','stats','dispose'].every(k=>typeof materialPort[k]==='function')||materialPort.bind.constructor.name==='AsyncFunction')throw TypeError('invalid_home_material_port');
    const state=materialPort.stats();
    if(!state||typeof state.then==='function'||state.closing||`T${tier}`!==(state.profile==='T2M'?'T2':state.profile))throw TypeError('home_material_port_not_ready');
  }
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,1,.1,200),root=new THREE.Group(),actors=new THREE.Group();scene.add(root,actors);
  const hemi=new THREE.HemisphereLight(...table.lights.day.hemi),sun=new THREE.DirectionalLight(table.lights.day.sun[0],table.lights.day.sun[1]);sun.position.set(1,8,4);scene.add(hemi,sun);
  const fill=new THREE.AmbientLight(0xfff4e3,.7);scene.add(fill);
  const resources=new Set(),canvases=new Set(),actorResources=new Set(),pointLights=[];
  const track=r=>(resources.add(r),r),materialCache=new Map(),textureCache=new Map();
  const colour=token=>table.materials.colours[token]??token;
  let disposed=false,signature='',peopleSignature='',snapshot={layout:[],people:[]},phase='day',lightsOn=true;
  let photoGeneration=0,photoLayoutKey='',photoTilesRef,photoSignature='';
  const photoQuads=[];let photoWatch=[];
  let initializing=true,materialReason=materialPort?null:'no_port';
  const bindings=[],materialRoutes=[];
  const entries=new Map(),lightCandidates=[],animated=[],cutaways=new Map();
  const identity=new THREE.Matrix4(),dummy=new THREE.Object3D();
  const deg=Math.PI/180;
  function canvasTexture(recipe='plain'){
    if(textureCache.has(recipe))return textureCache.get(recipe);
    const canvas=document.createElement('canvas'),size=recipe==='grain'?(tier<=1?128:256):128;canvas.width=canvas.height=size;canvases.add(canvas);
    const ctx=canvas.getContext('2d');ctx.fillStyle='#f0ede6';ctx.fillRect(0,0,size,size);
    if(recipe==='grain'){
      ctx.strokeStyle='rgba(0,0,0,.08)';ctx.lineWidth=1;
      for(let line=0;line<8;line++){ctx.beginPath();for(let x=0;x<=size;x+=4){const y=(line+.5)*size/8+Math.sin(x/size*7+line)*3;x?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}
      for(let i=0;i<size*2;i++){ctx.fillStyle=i%2?'rgba(0,0,0,.04)':'rgba(255,255,255,.04)';ctx.fillRect(i*37%size,i*53%size,1,1);}
    }else if(recipe==='weave'){
      ctx.fillStyle='rgba(0,0,0,.06)';for(let i=0;i<size;i+=4){ctx.fillRect(i,0,2,size);ctx.fillRect(0,i,size,2);}
    }else if(recipe.includes('gach_bong')){
      ctx.fillStyle=colour('fb.cream');ctx.fillRect(0,0,size,size);ctx.fillStyle=colour(recipe.includes('_do')?'fb.phuong':'fb.teal');
      for(let x=0;x<size;x+=32)for(let y=0;y<size;y+=32){for(let j=0;j<4;j++){const a=j*Math.PI/2;ctx.beginPath();ctx.ellipse(x+16+Math.cos(a)*5,y+16+Math.sin(a)*5,4,8,a,0,Math.PI*2);ctx.fill();}ctx.strokeStyle='#d8d8d8';ctx.lineWidth=1;ctx.strokeRect(x,y,32,32);}
    }else if(recipe.includes('da_mai')){
      for(let i=0;i<600;i++){ctx.fillStyle=['#c6b18b','#a9a59c','#ffffff'][i%3];ctx.fillRect(i*37%size,i*67%size,2,2);}ctx.fillStyle=colour('m.brass');ctx.fillRect(0,0,size,1);ctx.fillRect(0,0,1,size);
    }else if(recipe.includes('gach_the')||recipe.includes('gach_do')){
      ctx.fillStyle='#D9CFC0';for(let y=0;y<size;y+=16){ctx.fillRect(0,y,size,1);for(let x=(y/16%2)*32;x<size;x+=64)ctx.fillRect(x,y,1,16);}
    }else if(recipe.includes('san_go')||recipe.includes('op_go')){
      ctx.strokeStyle='rgba(0,0,0,.08)';for(let y=0;y<size;y+=16){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(size,y+2);ctx.stroke();}
    }else if(recipe==='pool'){
      ctx.clearRect(0,0,size,size);const g=ctx.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);g.addColorStop(0,'rgba(255,255,255,.25)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,size,size);
    }else{
      ctx.strokeStyle='rgba(0,0,0,.06)';ctx.strokeRect(0,0,size,size);
    }
    // Keep finish motifs below the furniture's contrast. A pale wash preserves
    // the authored pattern without a high-frequency dark/bright floor checker.
    if(recipe.startsWith('san_')||recipe.startsWith('tuong_')){ctx.fillStyle='rgba(240,237,230,.72)';ctx.fillRect(0,0,size,size);}
    const tex=track(new THREE.CanvasTexture(canvas));tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;tex.anisotropy=tier<=1?4:8;
    textureCache.set(recipe,tex);return tex;
  }
  function material(kind,finish,cutaway){
    const key=kind+':'+(finish??'')+':'+(cutaway??'');if(materialCache.has(key))return materialCache.get(key);
    const spec=table.materials.classes[kind]??table.materials.classes.matte,params={color:0xffffff,roughness:spec.roughness??.85,metalness:spec.metalness??0,envMapIntensity:spec.envMapIntensity??1};
    let m;
    if(kind==='glass'&&tier<=1)m=new THREE.MeshLambertMaterial({color:0xffffff});
    else if(spec.three==='MeshBasicMaterial')m=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:spec.toneMapped??true,transparent:spec.transparent??false,depthWrite:spec.depthWrite??true});
    else if(spec.three==='MeshLambertMaterial')m=new THREE.MeshLambertMaterial({color:0xffffff});
    else m=new THREE.MeshStandardMaterial({...params,transparent:spec.transparent??false,opacity:spec.opacity??1,depthWrite:spec.depthWrite??true});
    // There is no environment map in this scene. Retain diffuse light on steel
    // bed frames instead of losing over half of it to an unlit metal reflection.
    if(kind==='metal')m.metalness=.2;
    if(kind==='wood'||kind==='fabric'||kind==='finish')m.map=canvasTexture(kind==='wood'?'grain':kind==='fabric'?'weave':finish);
    if(kind==='decal'&&finish==='pool'){m.map=canvasTexture('pool');m.blending=THREE.AdditiveBlending;}
    m.side=THREE.DoubleSide;
    if(cutaway){m.transparent=true;m.forceSinglePass=true;}
    // Taper is per instance, so cones and cylinders share one primitive/class batch.
    m.onBeforeCompile=shader=>{
      shader.vertexShader='attribute vec2 g7Radii;\nvarying vec2 g7Uv;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.xz *= mix(g7Radii.y, g7Radii.x, position.y + 0.5);');
      shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nif (abs(objectNormal.y) < 0.5) objectNormal.y += g7Radii.y - g7Radii.x;');
      if(m.map&&kind!=='decal'){
        // Metre-based UVs preserve D3 tile size when differently sized parts share a batch.
        const metres=kind==='fabric'?.5:finish?.includes('gach_bong')?.8:finish?.includes('gach_the')?.48:finish?.includes('men_60')?.6:1;
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`vec3 g7World = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\ng7Uv = (abs(normal.y) > 0.5 ? g7World.xz : abs(normal.x) > 0.5 ? g7World.zy : g7World.xy) / ${metres.toFixed(2)};\n#include <project_vertex>`);
        shader.fragmentShader='varying vec2 g7Uv;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#ifdef USE_MAP\ndiffuseColor *= texture2D(map, g7Uv);\n#endif');
      }
    };
    m.customProgramCacheKey=()=>`g7-taper-${kind}-${finish??''}-${tier}`;track(m);materialCache.set(key,m);return m;
  }
  function part(p,transform=identity,finish,cutaway,animation){
    if(tier<=1&&p.note?.includes('T>=2'))return;
    const kind=p.m;
    if(kind==='finish'&&!finish)finish=(p.c.startsWith('f.')?cell.floorFinish:cell.wallFinish)??'tuong_kem';
    const key=p.t+':'+kind+':'+(finish??'')+':'+(cutaway??'');const list=entries.get(key)??[];entries.set(key,list);
    const radius=p.t==='c'?Math.max(p.s[0],p.s[1]):1;
    dummy.position.set(...p.p);dummy.rotation.set((p.rx??0)*deg,(p.ry??0)*deg,(p.rz??0)*deg);
    dummy.scale.set(...(p.t==='b'?p.s:p.t==='p'?[...p.s,1]:[radius,p.s[2],radius]));dummy.updateMatrix();
    list.push({matrix:new THREE.Matrix4().multiplyMatrices(transform,dummy.matrix),token:p.photo?'paper':kind==='glass'&&tier<=1?'g.tint':p.c,tint:p.tint??0,radii:p.t==='c'?[p.s[0]/radius,p.s[1]/radius]:[1,1],primitive:p.t,kind,finish,cutaway,
      animation:animation?{...animation,pose:transform.clone(),local:dummy.matrix.clone()}:null});
  }
  function at(x,y,z,rotation=0,cx=0,cz=0){
    const result=new THREE.Matrix4().makeTranslation(x+cx,y,z+cz);result.multiply(new THREE.Matrix4().makeRotationY(-rotation*deg));result.multiply(new THREE.Matrix4().makeTranslation(-cx,0,-cz));return result;
  }
  function floorTransform(item,p){
    const w=item.footprint.w,d=item.footprint.d,turned=p.rotation%2;
    return at(p.x+(turned?d:w)/2,0,p.z+(turned?w:d)/2,p.rotation*90).multiply(new THREE.Matrix4().makeTranslation(-w/2,0,-d/2));
  }
  function wallTransform(item,p,width,height){
    const bounds=homeItemBounds(item),sx=width===undefined?1:width/bounds.w,sy=height===undefined?1:height/bounds.h;
    const local=new THREE.Matrix4().makeTranslation(-bounds.lo[0]*sx,p.y-bounds.lo[1]*sy,0).multiply(new THREE.Matrix4().makeScale(sx,sy,1));
    if(p.wall==='B')return at(p.u,0,0).multiply(local);
    const partition=cell.rects.find(r=>r.id===p.wall),wallX=p.wall==='L'?0:partition?.x??0;
    // Positive scales are required by InstancedMesh; turn the face into the room
    // and anchor its far edge so the occupied wall span remains [u,u+width].
    return at(wallX,0,p.u+(width??bounds.w),270).multiply(local);
  }
  function entryTransform(item,p,layout){
    if(item.mount==='floor')return floorTransform(item,p);
    if(item.mount==='wall'){
      const opening=item.category==='cua_so'?cell.walls.find(([,kind,wall,u0,u1,y0,y1])=>kind==='slot:cua_so'&&wall===p.wall&&p.u>=u0&&p.u<u1&&p.y>=y0&&p.y<y1):null;
      return opening?wallTransform(item,{...p,u:opening[3],y:opening[5]},opening[4]-opening[3],opening[6]-opening[5]):wallTransform(item,p);
    }
    if(item.mount==='ceiling'){const c=cell.ceiling.find(c=>c[0]===p.ceiling);return c?at(c[2],cell.H,c[3]):null;}
    if(item.mount==='surface'){
      const host=layout[p.host],hostItem=table.rows.find(r=>r.id===host?.item);if(!hostItem)return null;
      const pose=entryTransform(hostItem,host,layout);if(!pose)return null;
      let slot=p.slot;
      for(const s of hostItem.flags.surface??[]){if(slot<s.slots)return pose.clone().multiply(at((hostItem.footprint?.w??1)/2+(slot-(s.slots-1)/2)*s.w/s.slots,s.y,(hostItem.footprint?.d??s.d)/2));slot-=s.slots;}
    }
    return null;
  }
  function animationFor(item,p,index,placement){
    const base={placement};
    if(item.family==='ceilingFan'&&index>=2)return {...base,kind:'ceilingFan',pivot:[0,-.44,0]};
    if(item.family==='fanStand'&&index>=2)return {...base,kind:p.anim==='blade'?'fanBlade':'fanHead',pivot:[.5,1.12,.5]};
    if(p.anim==='hand_game_hour'||p.anim==='hand_game_min')return {...base,kind:p.anim,pivot:[p.p[0],2,p.p[2]]};
    if(p.anim==='fish_swim')return {...base,kind:p.anim,pivot:[0,0,0]};
    if(item.family==='swing'&&index>=3)return {...base,kind:'swing',pivot:[1,1.95,.5]};
    return null;
  }
  function addItem(item,pose,simplified=false,placement){
    if(!pose)return;
    if(simplified){part({t:'b',p:[0,item.height/2,0],s:[.25,Math.max(.05,item.height),.25],m:'matte',c:item.parts[0]?.c??'paper'},pose);return;}
    let details=0;
    for(const [index,p] of item.parts.entries()){
      if(tier<=1&&/book|goods/i.test(p.note??'')&&++details>6)continue;
      const tint=item.category==='giuong'?(p.m==='fabric'?.28:p.m==='wood'?.12:0):0;
      part({...p,tint},pose,item.flags.light&&p.m==='emit'?'lamp':undefined,undefined,animationFor(item,p,index,placement));
    }
    if(item.family==='fanStand')for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3,p={t:'b',p:[.5+Math.sin(a)*.09,1.12+Math.cos(a)*.09,.625],s:[.045,.22,.015],rz:-i*120,m:'plastic',c:'p.white',anim:'blade'};
      part(p,pose,undefined,undefined,animationFor(item,p,4+i,placement));
    }
    if(item.flags.light){const pos=new THREE.Vector3().setFromMatrixPosition(pose);lightCandidates.push({...item.flags.light,x:pos.x,y:Math.min(cell.H||3,Math.max(1.5,item.height)),z:pos.z});}
  }
  function finishes(layout){
    const rooms=cell.rooms??[{id:cell.room??'main',x0:0,x1:cell.W}];
    const choose=(room,kind,defaultId)=>table.rows.find(i=>i.id===(layout.find(p=>p.room===room&&homeCell(table,houseId,p.cell)?.id===cell.id&&table.rows.find(i=>i.id===p.item)?.flags.finish===kind)?.item??defaultId));
    for(const room of rooms){
      const x0=room.x0??0,x1=room.x1??cell.W,w=x1-x0,floor=choose(room.id,'floor',cell.floorFinish),wall=choose(room.id,'wall',cell.wallFinish);
      part({t:'b',p:[(x0+x1)/2,-.08,cell.D/2],s:[w,.16,cell.D],m:'finish',c:floor?.flags.colour??'f.concrete'},identity,floor?.id??'san_xi_mang');
      if(!cell.open&&wall){
        part({t:'b',p:[(x0+x1)/2,cell.H/2,-.09],s:[w,cell.H,.18],m:'finish',c:wall.flags.colour},identity,wall.id);
        if(x0===0)part({t:'b',p:[-.09,cell.H/2,cell.D/2],s:[.18,cell.H,cell.D],m:'finish',c:wall.flags.colour},identity,wall.id);
        part({t:'b',p:[(x0+x1)/2,.15,cell.D],s:[w,.3,.18],m:'finish',c:wall.flags.colour},identity,wall.id);
        if(x1===cell.W)part({t:'b',p:[cell.W,.15,cell.D/2],s:[.18,.3,cell.D],m:'finish',c:wall.flags.colour},identity,wall.id);
      }
    }
    if(cell.rooms){const x0=Math.max(...cell.rooms.map(r=>r.x1));part({t:'b',p:[(x0+cell.W)/2,-.08,cell.D/2],s:[cell.W-x0,.16,cell.D],m:'finish',c:'f.wood'},identity,cell.floorFinish);}
  }
  function clearBuild(){
    ++photoGeneration;photoQuads.length=0;
    // Borrowed/cloned port materials never enter resources(). Their bindings
    // finish before geometries, legacy materials, maps or canvases are freed.
    for(const binding of bindings.splice(0))try{binding.release();}catch{/* A foreign port must not interrupt scene cleanup. */}
    materialRoutes.length=0;
    for(const r of resources)r.dispose();resources.clear();for(const c of canvases)c.width=c.height=0;canvases.clear();materialCache.clear();textureCache.clear();root.clear();entries.clear();lightCandidates.length=0;
    animated.length=0;cutaways.clear();
    for(const l of pointLights)scene.remove(l);pointLights.length=0;
  }
  function buildPhotos(layout){
    const generation=photoGeneration;
    for(const {placement,photoId,dataUrl} of photoFaceSlots(table,layout,snapshot.photoTiles)){
      const p=layout[placement],item=table.rows.find(r=>r.id===p.item),face=item.parts.find(part=>part.photo===true);
      if(!face||face.t!=='p'||homeCell(table,houseId,p.cell)?.id!==cell.id)continue;
      const pose=entryTransform(item,p,layout);if(!pose)continue;
      dummy.position.set(...face.p);dummy.rotation.set((face.rx??0)*deg,(face.ry??0)*deg,(face.rz??0)*deg);dummy.scale.set(...face.s,1);dummy.updateMatrix();
      const matrix=pose.multiply(dummy.matrix).multiply(new THREE.Matrix4().makeTranslation(0,0,.002));
      // A generation also rejects A -> B -> A rebuilds and material fallback.
      // Allocate GPU resources only after a current decode succeeds.
      Promise.resolve().then(()=>!disposed&&generation===photoGeneration?(opts.photoDecoder??decodePhotoTile)(dataUrl):null).then(image=>{
        if(!image)return;
        if(disposed||generation!==photoGeneration||!(image.width>0&&image.height>0)){image.close?.();return;}
        const texture=track(new THREE.Texture(image));texture.colorSpace=THREE.SRGBColorSpace;
        texture.generateMipmaps=false;texture.minFilter=texture.magFilter=THREE.LinearFilter;
        const aspect=face.s[0]/face.s[1],imageAspect=image.width/image.height;
        if(aspect>imageAspect)texture.repeat.y=imageAspect/aspect;else texture.repeat.x=aspect/imageAspect;
        texture.offset.set((1-texture.repeat.x)/2,(1-texture.repeat.y)/2);texture.needsUpdate=true;
        texture.addEventListener('dispose',()=>image.close?.());
        const geometry=track(new THREE.PlaneGeometry(1,1)),mat=track(new THREE.MeshBasicMaterial({map:texture,color:photoShade()})),quad=new THREE.Mesh(geometry,mat);
        quad.name='g7:photo:'+photoId;quad.matrixAutoUpdate=false;quad.matrix.copy(matrix);root.add(quad);photoQuads.push(quad);
      }).catch(()=>{/* Missing or undecodable album tiles retain the paper face. */});
    }
  }
  function build(layout){
    clearBuild();root.position.y=cell.floorY??0;
    finishes(layout);
    for(const rect of cell.rects){
      const pose=at(rect.x,0,rect.z,rect.o.rot??0,rect.w/2,rect.d/2);
      if(rect.key){
        const cutaway=['partition','wc_box'].includes(rect.prop)?rect.id:undefined;
        if(cutaway)cutaways.set(cutaway,{bounds:new THREE.Box3(new THREE.Vector3(0,0,0),new THREE.Vector3(rect.w,rect.o.h??cell.H,rect.d)).applyMatrix4(pose),meshes:[]});
        for(const p of table.fixtures[rect.key]??[])part({...p,tint:rect.prop==='bunk_fixed'?(p.m==='fabric'?.32:.1):0},pose,undefined,cutaway&&p.s[1]>.3?cutaway:undefined);
      }
      else if(rect.o.group){
        // D3's tea4 definition: low wooden plank and four low stools.
        const group=table.seatGroups[rect.o.group];part({t:'b',p:[rect.w/2,.32,rect.d/2],s:[1,.05,.35],m:'wood',c:'wd.mid'},pose);
        const stool=table.rows.find(i=>i.id==='ghe_dau_thap');for(const [x,z] of group.seats)addItem(stool,pose.clone().multiply(at(rect.w/2+x-.5,0,rect.d/2+z-.5)));
      }
    }
    for(const [id,kind,wall,u0,u1,y0,y1,meta] of cell.walls){
      if(kind==='slot:wall')continue;
      const replacement=layout.find(p=>table.rows.find(i=>i.id===p.item)?.category==='cua_so'&&p.wall===wall&&homeCell(table,houseId,p.cell)?.id===cell.id&&p.u>=u0&&p.u<u1);
      if(replacement)continue;
      const item=table.rows.find(i=>i.id===(meta.default??(kind==='ward_board'?'bang_ghim_anh':null)));
      if(item)addItem(item,wallTransform(item,{wall,u:u0,y:y0},u1-u0,y1-y0));
      else{const pose=wall==='L'?at(0,0,u1,270):at(u0,0,0);part({t:'b',p:[(u1-u0)/2,(y0+y1)/2,.03],s:[u1-u0,y1-y0,.06],m:kind==='door_leaf'?'wood':'glass',c:kind==='door_leaf'?'wd.mid':'w.sky'},pose);}
    }
    for(const [id,kind,x,z] of cell.ceiling){
      if(kind==='slot:ceiling')continue;
      if(kind==='skylight'){
        const pose=at(x,cell.H-.03,z);
        part({t:'p',p:[0,0,0],s:[2.4,1],rx:-90,m:'matte',c:'w.sky'},pose);
        for(const dz of [-.5,.5])part({t:'b',p:[0,.02,dz],s:[2.5,.05,.05],m:'metal',c:'m.alu'},pose);
        for(const dx of [-1.2,0,1.2])part({t:'b',p:[dx,.02,0],s:[.05,.05,1],m:'metal',c:'m.alu'},pose);
        continue;
      }
      const item=table.rows.find(i=>i.id===(kind==='tube'?'den_tuyp':kind));if(item){const b=homeItemBounds(item);addItem(item,item.mount==='ceiling'?at(x,cell.H,z):at(x-b.w/2,cell.H-b.hi[1],z));}
    }
    const door=lightSwitch();
    if(door){
      const pose=at(door.wallX,1.25,door.z);
      if(door.post)part({t:'b',p:[door.wallX,.625,door.z],s:[.06,1.25,.06],m:'metal',c:'m.alu'});
      part({t:'b',p:[0,0,0],s:[.06,.18,.14],m:'matte',c:'p.white'},pose);
      part({t:'b',p:[.04,0,0],s:[.025,.09,.08],m:'emit',c:'l.warm'},pose,'lamp');
    }
    const visible=layout.filter(p=>homeCell(table,houseId,p.cell)?.id===cell.id),limit=table.budgets.room['T'+tier].tris*.7;
    let tris=visible.reduce((n,p)=>n+(table.rows.find(i=>i.id===p.item)?.tris[tier<=1?'T1':'T3']??0),0);
    const simplified=new Set();
    if(tris>limit){
      const surfaces=visible.filter(p=>table.rows.find(i=>i.id===p.item)?.mount==='surface').map(p=>({p,item:table.rows.find(i=>i.id===p.item),pose:entryTransform(table.rows.find(i=>i.id===p.item),p,layout)}));
      const distance=o=>{const v=new THREE.Vector3().setFromMatrixPosition(o.pose);return (v.x-(cell.W/2+1.15*cell.W))**2+(v.z-(cell.D/2+1.33*cell.W))**2;};
      for(const o of surfaces.filter(o=>o.pose).sort((a,b)=>distance(b)-distance(a))){if(tris<=limit)break;simplified.add(o.p);tris-=o.item.tris[tier<=1?'T1':'T3']-12;}
    }
    for(const [placement,p] of layout.entries()){const item=table.rows.find(i=>i.id===p.item);if(!item||item.mount==='finish'||homeCell(table,houseId,p.cell)?.id!==cell.id)continue;
      addItem(item,entryTransform(item,p,layout),simplified.has(p),placement);
    }
    for(const l of lightCandidates){part({t:'p',p:[l.x,.012,l.z],s:[2,2],rx:-90,m:'decal',c:l.col??'l.warm'},identity,'pool');}
    for(const list of entries.values()){
      const {primitive,kind,finish,cutaway}=list[0];const geometry=track(primitive==='b'?new THREE.BoxGeometry(1,1,1):primitive==='c'?new THREE.CylinderGeometry(1,1,1,table.budgets.cyl['T'+tier]):new THREE.PlaneGeometry(1,1));
      geometry.setAttribute('g7Radii',new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(p=>p.radii)),2));
      const mesh=new THREE.InstancedMesh(geometry,material(kind,finish,cutaway),list.length);mesh.name='g7:'+cell.id+':'+primitive+':'+kind+(finish?':'+finish:'')+(cutaway?':cutaway:'+cutaway:'');mesh.frustumCulled=false;
      const colours=[];
      for(let i=0;i<list.length;i++){
        mesh.setMatrixAt(i,list[i].matrix);colours.push(new THREE.Color(colour(list[i].token)).lerp(new THREE.Color(0xfff1d9),list[i].tint));
        if(list[i].animation)animated.push({mesh,index:i,...list[i].animation});
      }
      if(list.some(p=>p.animation))mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if(cutaway)cutaways.get(cutaway).meshes.push(mesh);
      mesh.instanceMatrix.needsUpdate=true;track(mesh);
      let route='local',reason=materialReason;
      if(materialPort){
        const local=mesh.material,map=local.map??null;
        const state=Object.freeze(Object.fromEntries(['type','opacity','transparent','depthWrite','side','forceSinglePass','blending','toneMapped','alphaTest','roughness','metalness','envMapIntensity'].filter(k=>local[k]!==undefined).map(k=>[k,local[k]])));
        const paint=Object.freeze(colours.map(c=>{const rgb=c.getRGB({},THREE.SRGBColorSpace);return Object.freeze([rgb.r,rgb.g,rgb.b]);}));
        const descriptor=Object.freeze({cellId:cell.id,materialClass:kind,tier,primitive,finish:finish??null,cutaway:!!cutaway,paint,
          g7Radii:geometry.getAttribute('g7Radii'),map,uvMetres:map&&kind!=='decal'?(kind==='fabric'?.5:finish?.includes('gach_bong')?.8:finish?.includes('gach_the')?.48:finish?.includes('men_60')?.6:1):null,state});
        const binding=materialPort.bind(mesh,descriptor);
        if(binding&&typeof binding.then!=='function'&&typeof binding.release==='function')bindings.push(binding);
        if(!binding||typeof binding.then==='function'||!['converted','local'].includes(binding.route)||typeof binding.release!=='function'||binding.release.constructor.name==='AsyncFunction'||!binding.material?.isMaterial||binding.material!==mesh.material||binding.route==='local'&&binding.material!==local||mesh.instanceColor)throw TypeError('invalid_home_material_binding');
        route=binding.route;reason=binding.reason??(route==='local'?'local':null);
      }
      if(route==='local')for(let i=0;i<colours.length;i++)mesh.setColorAt(i,colours[i]);
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      materialRoutes.push({materialClass:kind,route,reason});root.add(mesh);
    }
    for(const l of [...lightCandidates].sort((a,b)=>(b.r??0)-(a.r??0)).slice(0,table.lights.points['T'+tier])){
      const light=new THREE.PointLight(colour(l.col??'l.warm'),1.2,7,2);light.position.set(l.x,(cell.floorY??0)+l.y,l.z);light.castShadow=false;pointLights.push(light);scene.add(light);
    }
    setPhase(phase);
    buildPhotos(layout);
  }
  function photoShade(){return phase==='night'?0x8c8c8c:phase==='dusk'?0xcccccc:0xffffff;}
  function setPhase(value){
    phase=value;for(const q of photoQuads)q.material.color.set(photoShade());const rig=table.lights[phase]??table.lights.day;hemi.color.set(rig.hemi[0]);hemi.groundColor.set(rig.hemi[1]);hemi.intensity=rig.hemi[2];
    if(phase==='day'){hemi.intensity=Math.max(1.5,hemi.intensity);hemi.groundColor.set(0xabbab3);}
    fill.intensity=phase==='day'?.7:phase==='dusk'?.25:.08;
    sun.visible=!!rig.sun;if(rig.sun){sun.color.set(rig.sun[0]);sun.intensity=rig.sun[1];}
    for(const l of pointLights)l.visible=phase==='night'&&lightsOn;scene.background=new THREE.Color(rig.hemi[1]);
    for(const mesh of root.children){
      if(mesh.name.endsWith(':pool'))mesh.visible=phase==='night'&&lightsOn;
      if(mesh.name.endsWith(':lamp'))mesh.material.color.setScalar(lightsOn?1:.12);
    }
  }
  function lightSwitch(){
    const door=cell.points.find(p=>p.act==='leave'),stairs=cell.points.find(p=>p.act==='floor_down');
    const leaf=door&&cell.walls.find(w=>w[1]==='door_leaf'&&w[2]==='L');
    if(leaf)return {id:'lights',act:'lights',x:.5,wallX:.04,z:Math.min(cell.D-.2,leaf[4]+.18)};
    if(!stairs)return null;
    // Upper floors use the wall beside the stair entrance. The open roof uses
    // a short post there, so the switch never floats in the corridor or air.
    let nearest;
    for(const r of cell.rects.filter(r=>r.prop==='partition')){
      const z=Math.max(r.z+.2,Math.min(r.z+r.d-.2,stairs.z)),wallX=r.x+r.w+.04,d=(wallX-stairs.x)**2+(z-stairs.z)**2;
      if(!nearest||d<nearest.d)nearest={id:'lights',act:'lights',x:wallX+.45,wallX,z,d};
    }
    return nearest??{id:'lights',act:'lights',x:stairs.x,wallX:stairs.x-.35,z:stairs.z,post:true};
  }
  const motion=new THREE.Matrix4(),pivotBack=new THREE.Matrix4(),spin=new THREE.Matrix4(),posed=new THREE.Matrix4(),angles=new THREE.Euler();
  const ray=new THREE.Ray(),eye=new THREE.Vector3(),hit=new THREE.Vector3(),towardsCamera=new THREE.Vector3();
  // Animate matrices inside the existing primitive/material batches. No new
  // scene nodes, geometries, textures or PointLights are allocated per frame.
  function animate(seconds){
    if(disposed)return;
    const t=Number.isFinite(seconds)?seconds:0,hour=snapshot.hour??12,reduced=opts.reducedMotion===true;
    for(const a of animated){
      let x=0,y=0,rx=0,ry=0,rz=0;
      if(a.kind==='hand_game_hour')rz=-(hour%12)*Math.PI/6;
      else if(a.kind==='hand_game_min')rz=-(hour%1)*Math.PI*2;
      else if(!reduced){
        if(a.kind==='ceilingFan')ry=t*Math.PI*6;
        if(a.kind==='fanHead'||a.kind==='fanBlade'){ry=Math.sin(t*.6)*40*deg;if(a.kind==='fanBlade')rz=-t*Math.PI*6;}
        if(a.kind==='fish_swim'){x=Math.sin(t*1.3)*.22;y=Math.sin(t*1.8)*.025;}
        // Keep seated residents on the authored seat pose; sway resumes when empty.
        if(a.kind==='swing'&&!(snapshot.people??[]).some(p=>p.seat?.startsWith(cell.id+':'+a.placement+':')))rx=Math.sin(t*Math.PI*.8)*6*deg;
      }
      const [px,py,pz]=a.pivot;
      motion.makeTranslation(px+x,py+y,pz);angles.set(rx,ry,rz);spin.makeRotationFromEuler(angles);pivotBack.makeTranslation(-px,-py,-pz);
      motion.multiply(spin).multiply(pivotBack);posed.multiplyMatrices(a.pose,motion).multiply(a.local);
      a.mesh.setMatrixAt(a.index,posed);a.mesh.instanceMatrix.needsUpdate=true;
    }
    const player=snapshot.playerId===undefined?snapshot.people?.[0]:snapshot.people?.find(p=>p.account_id===snapshot.playerId);
    if(player){
      eye.set(player.x+.5,player.seat?1.1:1.35,player.z+.5);towardsCamera.copy(camera.position);towardsCamera.y-=cell.floorY??0;towardsCamera.sub(eye);
      ray.origin.copy(eye);ray.direction.copy(towardsCamera).normalize();
    }
    for(const {bounds,meshes} of cutaways.values()){
      const blocked=!!player&&!!ray.intersectBox(bounds,hit)&&hit.distanceToSquared(eye)<towardsCamera.lengthSq();
      for(const mesh of meshes){mesh.material.opacity=blocked?.25:1;mesh.material.depthWrite=!blocked;mesh.renderOrder=blocked?1:0;}
    }
  }
  function updatePeople(people){
    actors.clear();for(const r of actorResources)r.dispose();actorResources.clear();
    const visible=people.filter(p=>p.cell===undefined||p.cell===cell.id);if(!visible.length)return;
    const geometry=new THREE.BoxGeometry(1,1,1),mat=new THREE.MeshLambertMaterial({color:0xffffff});actorResources.add(geometry);actorResources.add(mat);
    const mesh=new THREE.InstancedMesh(geometry,mat,visible.length*4);mesh.frustumCulled=false;
    for(const [i,p] of visible.entries()){
      let origin=new THREE.Vector3(p.x+.5,0,p.z+.5),yaw=0,seated=false;
      const seat=typeof p.seat==='string'?p.seat.split(':'):[],placed=snapshot.layout[Number(seat[1])],item=table.rows.find(r=>r.id===placed?.item),flag=item?.flags.seat?.[Number(seat[2])];
      if(seat[0]===cell.id&&flag&&item.mount==='floor'){
        origin=new THREE.Vector3(flag.x,flag.y-.45,flag.z).applyMatrix4(floorTransform(item,placed));yaw=((flag.yaw??0)-placed.rotation*90)*deg;seated=true;
      }
      const frame=new THREE.Matrix4().makeTranslation(origin.x,(cell.floorY??0)+origin.y,origin.z).multiply(new THREE.Matrix4().makeRotationY(yaw));
      for(const [j,[x,y,z,w,h,d,c]] of [[0,seated ? .85 : 1.075,0,.46,.65,.32,i?0xd29466:0x427c7d],[0,seated?1.38:1.605,0,.34,.36,.34,0xe5b78e],[-.13,seated?.48:.375,seated?.2:0,.17,seated?.16:.75,seated?.5:.2,0x36505d],[.13,seated?.48:.375,seated?.2:0,.17,seated?.16:.75,seated?.5:.2,0x36505d]].entries()){
        dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i*4+j,new THREE.Matrix4().multiplyMatrices(frame,dummy.matrix));mesh.setColorAt(i*4+j,new THREE.Color(c));
      }
    }
    actors.add(mesh);actorResources.add(mesh);
  }
  function update(next){
    if(disposed)return;snapshot={...snapshot,...next};
    if(next.cell){const target=homeCell(table,houseId,next.cell);if(target)cell=target;}
    const key=cell.id+JSON.stringify(snapshot.layout);
    // Reuse the tile signature for clock/player frames with the same snapshot.
    let tilesChanged=key!==photoLayoutKey||snapshot.photoTiles!==photoTilesRef;
    for(let i=0;!tilesChanged&&i<photoWatch.length;i++){
      const watched=photoWatch[i];tilesChanged=snapshot.photoTiles?.[watched.id]!==watched.value||(!!snapshot.photoTiles&&Object.hasOwn(snapshot.photoTiles,watched.id))!==watched.own;
    }
    if(tilesChanged){
      photoLayoutKey=key;photoTilesRef=snapshot.photoTiles;
      photoWatch=snapshot.layout.filter(p=>typeof p?.photoId==='string'&&photoIdPattern.test(p.photoId)).map(p=>({id:p.photoId,value:snapshot.photoTiles?.[p.photoId],own:!!snapshot.photoTiles&&Object.hasOwn(snapshot.photoTiles,p.photoId)}));
      const slots=photoFaceSlots(table,snapshot.layout,snapshot.photoTiles);photoSignature=key+(slots.length?JSON.stringify(slots):'');
    }
    const nextSignature=photoSignature;if(nextSignature!==signature){
      try{build(snapshot.layout);}
      catch(error){
        if(initializing||!materialPort){clearBuild();throw error;}
        // A later port failure retires this scene's port route. Rebuild once
        // using the same G7 path; subsequent updates never retry the port.
        materialPort=null;materialReason='bind_failed';build(snapshot.layout);
      }
      signature=nextSignature;
    }
    if(next.hour!==undefined){const value=next.hour>=18||next.hour<6?'night':next.hour>=17?'dusk':'day';if(value!==phase)setPhase(value);}
    const peopleKey=key+JSON.stringify(snapshot.people??[]);if(peopleKey!==peopleSignature){peopleSignature=peopleKey;updatePeople(snapshot.people??[]);}
  }
  const size=new THREE.Vector2();
  function render(renderer){
    if(disposed)return;renderer.getSize(size);camera.aspect=size.x/size.y;const k=Math.max(1,.9/camera.aspect),y=cell.floorY??0;camera.position.set(cell.W/2+1.15*cell.W*k,y+1.08*cell.W*k,cell.D/2+1.33*cell.W*k);camera.lookAt(cell.W/2,y,cell.D/2);camera.updateProjectionMatrix();
    const anisotropy=Math.min(tier<=1?4:8,renderer.capabilities?.getMaxAnisotropy?.()??1);
    for(const tex of textureCache.values())if(tex.anisotropy!==anisotropy){tex.anisotropy=anisotropy;tex.needsUpdate=true;}
    const seconds=(opts.now?.()??performance.now())/1000;
    animate(seconds);renderer.setRenderTarget(null);
    try{renderer.render(scene,camera);}
    catch(error){
      if(!materialPort||error?.code!=='HOME_MATERIAL_COMPILE_FAILED')throw error;
      materialPort=null;materialReason='bind_failed';build(snapshot.layout);
      for(const tex of textureCache.values())if(tex.anisotropy!==anisotropy){tex.anisotropy=anisotropy;tex.needsUpdate=true;}
      animate(seconds);renderer.render(scene,camera);
    }
  }
  function materialStats(){
    let converted=0,local=0;const byClass={},byReason={};
    for(const r of materialRoutes){if(r.route==='converted')converted++;else local++;
      const cls=byClass[r.materialClass]??={converted:0,local:0};cls[r.route]++;
      if(r.reason)byReason[r.reason]=(byReason[r.reason]??0)+1;
    }
    return {mode:materialPort?'port':'local',reason:materialReason,bindings:bindings.length,converted,local,byClass,byReason,
      photos:{quads:photoQuads.length,textures:photoQuads.length,geometries:photoQuads.length,materials:photoQuads.length},
      actors:{local:actors.children.filter(o=>o.isMesh).length,instances:actors.children.reduce((n,o)=>n+(o.count??0),0),reason:'actors_local'}};
  }
  function dispose(){
    if(disposed)return;disposed=true;clearBuild();for(const r of actorResources)r.dispose();actorResources.clear();actors.clear();scene.clear();
  }
  try{update(snapshot);initializing=false;}catch(error){dispose();throw error;}
  return {scene,camera,update,render,animate,get cell(){return cell.id;},get points(){return cell.points;},get lightSwitch(){return lightSwitch();},get lightsOn(){return lightsOn;},setLights(on){if(disposed)return;lightsOn=on===true;setPhase(phase);},
    resources:()=>[...resources,...actorResources],canvases:()=>[...canvases],materialStats,dispose,
  };
}
