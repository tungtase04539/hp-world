const LABEL_LINES = Object.freeze([
  [
    "Tầng 1 — Hải sản",
    "Tầng 1 — Hải sản",
    ""
  ],
  [
    "Tầng 1 — Rau củ, thịt",
    "Tầng 1 — Rau củ, thịt",
    ""
  ],
  [
    "Tầng 1 — Đồ ăn chín",
    "Tầng 1 — Đồ ăn chín",
    ""
  ],
  [
    "Tầng 2 — Khô, gia vị",
    "Tầng 2 — Khô, gia vị",
    ""
  ],
  [
    "Tầng 2 — Vải, quần áo",
    "Tầng 2 — Vải, quần áo",
    ""
  ],
  [
    "Tầng 2 — Gia dụng, hoa, đồ cũ",
    "Tầng 2 — Gia dụng, hoa, đồ cũ",
    ""
  ],
  [
    "Lên tầng",
    "Lên tầng",
    ""
  ],
  [
    "Xuống tầng",
    "Xuống tầng",
    ""
  ],
  [
    "Khu 1A",
    "Khu 1A",
    ""
  ],
  [
    "Khu 1B",
    "Khu 1B",
    ""
  ],
  [
    "Khu 1C",
    "Khu 1C",
    ""
  ],
  [
    "Khu 2A",
    "Khu 2A",
    ""
  ],
  [
    "Khu 2B",
    "Khu 2B",
    ""
  ],
  [
    "Khu 2C",
    "Khu 2C",
    ""
  ],
  [
    "A",
    "A",
    ""
  ],
  [
    "B",
    "B",
    ""
  ],
  [
    "C",
    "C",
    ""
  ],
  [
    "D",
    "D",
    ""
  ],
  [
    "E",
    "E",
    ""
  ],
  [
    "F",
    "F",
    ""
  ],
  [
    "G",
    "G",
    ""
  ],
  [
    "H",
    "H",
    ""
  ],
  [
    "I",
    "I",
    ""
  ],
  [
    "J",
    "J",
    ""
  ],
  [
    "K",
    "K",
    ""
  ],
  [
    "L",
    "L",
    ""
  ],
  [
    "CHỢ SẮT",
    "CHỢ SẮT",
    ""
  ],
  [
    "NHÀ HÁT LỚN",
    "NHÀ HÁT LỚN",
    ""
  ],
  [
    "Quầy vé",
    "Quầy vé",
    ""
  ],
  [
    "Sảnh Nhà hát",
    "Sảnh Nhà hát",
    ""
  ],
  [
    "Lịch diễn\nNhà hát lớn",
    "Lịch diễn",
    "Nhà hát lớn"
  ],
  [
    "Đêm nhạc\nGiai điệu phố cảng",
    "Đêm nhạc",
    "Giai điệu phố cảng"
  ],
  [
    "Tạm đóng",
    "Tạm đóng",
    ""
  ]
]);
import {isUiText,uiPlain,uiSlice,drawUiText,userText} from '../../shared/ui_text.js';
import {checkBoardText} from '../../shared/board_text.js';
// G23 D3 renderer: instanced primitives, original procedural canvases, owned resources.
import * as THREE from 'three';
import {makeHumanoid} from '../../character.js';
export const SPECIAL_MATERIAL_PORT_VERSION = 1;
const DEG=Math.PI/180;
export const checkTier=tier=>{if(!Number.isInteger(tier)||tier<0||tier>3)throw TypeError('invalid_tier');return tier;};
export const rectMatrix=r=>new THREE.Matrix4().makeTranslation(r.x+r.w/2,r.o?.y??0,r.z+r.d/2)
  .multiply(new THREE.Matrix4().makeRotationY((r.o?.rot??0)*DEG)).multiply(new THREE.Matrix4().makeTranslation(-r.w/2,0,-r.d/2));
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];};
function recipe(name,tier) {
  const [c,g]=canvas(name==='grain'&&tier>1?256:128,128),w=c.width,h=c.height;
  g.fillStyle='#d8d8d8';g.fillRect(0,0,w,h);
  if(name==='grain'){
    g.strokeStyle='rgba(30,30,30,.14)';g.lineWidth=1;
    for(let i=0;i<8;i++){g.beginPath();for(let x=0;x<w;x+=4){const y=(i+.5)*h/8+Math.sin(x/31+i)*3;x?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}
    for(let i=0;i<180;i++){g.fillStyle=i%2?'rgba(0,0,0,.08)':'rgba(255,255,255,.08)';g.fillRect((i*73)%w,(i*41)%h,1,1);}
  }else if(name==='weave'){
    g.fillStyle='rgba(0,0,0,.06)';for(let i=0;i<w;i+=4)g.fillRect(i,0,2,h);for(let j=0;j<h;j+=4)g.fillRect(0,j,w,2);
  }else if(name==='marble'){
    for(let z=0;z<4;z++)for(let x=0;x<4;x++){g.fillStyle=(x+z)%2?'#d7b983':'#efe6d6';g.fillRect(x*32,z*32,32,32);}
    g.strokeStyle='rgba(105,88,64,.13)';for(let i=0;i<12;i++){g.beginPath();g.moveTo(i*13,0);g.lineTo(i*13-40,128);g.stroke();}
  }else if(name==='cement_tile'){
    g.fillStyle='#f7f0e2';g.fillRect(0,0,w,h);g.fillStyle='#aebeb7';
    for(let z=0;z<4;z++)for(let x=0;x<4;x++){g.beginPath();for(let a=0;a<4;a++)g.ellipse(x*32+16+Math.sin(a*Math.PI/2)*6,z*32+16+Math.cos(a*Math.PI/2)*6,4,8,a*Math.PI/2,0,Math.PI*2);g.fill();g.strokeStyle='#d8d1c6';g.strokeRect(x*32,z*32,32,32);}
  }else if(name==='terrazzo'){
    for(let i=0;i<260;i++){g.fillStyle=['#baa78a','#999b97','#ffffff'][i%3];g.fillRect((i*71)%128,(i*47)%128,2+i%3,2);}
    g.fillStyle='#c9a04a';g.fillRect(0,0,1,128);
  }else if(name==='wet_tile'){
    g.fillStyle='#bed1ce';g.fillRect(0,0,w,h);g.strokeStyle='#849994';g.lineWidth=1;for(let i=0;i<=128;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i,128);g.moveTo(0,i);g.lineTo(128,i);g.stroke();}
  }else {for(let i=0;i<150;i++){g.fillStyle=i%2?'rgba(0,0,0,.025)':'rgba(255,255,255,.04)';g.fillRect(i*53%128,i*79%128,3,3);}}
  return c;
}
export function createKit(data,tier,{materialPort,cellId}={}) {
  checkTier(tier);
  if(materialPort!=null&&(materialPort.version!==SPECIAL_MATERIAL_PORT_VERSION||typeof materialPort.bind!=='function'||typeof materialPort.then==='function'||typeof cellId!=='string'||!cellId))throw TypeError('invalid_special_material_port');
  const resources=new Set(),batches=new Map(),materials=new Map(),labels=[],occluders=[],bindings=[];
  const routes={converted:0,local:0};let disposed=false;
  function dispose(){if(disposed)return;disposed=true;let failure;
    // Bindings borrow maps/geometry owned below. Release them before their inputs.
    for(const release of bindings.splice(0).reverse())try{release();}catch(error){failure??=error;}
    for(const r of resources)try{r.dispose?.();}catch(error){failure??=error;}
    resources.clear();if(failure)throw failure;
  }
  function bind(mesh,materialClass,{primitive='b',paint,feature='direct'}={}){
    if(!materialPort)return mesh;
    if(disposed)throw Error('special_kit_disposed');
    let binding;
    try{
      const material=mesh.material,g=mesh.geometry;
      mesh.updateMatrix();
      const state=Object.freeze(Object.fromEntries(['transparent','opacity','depthWrite','side','forceSinglePass','blending','toneMapped','roughness','metalness','alphaTest'].filter(k=>material[k]!==undefined).map(k=>[k,material[k]])));
      const descriptor=Object.freeze({cellId,materialClass,tier,primitive,feature,paint:Object.freeze((Array.isArray(paint)?paint:[paint??'#'+material.color.getHexString()]).map(c=>'#'+new THREE.Color(c).getHexString())),
        g23Taper:g.getAttribute('g23Taper')??null,g23Uv:g.getAttribute('g23Uv')??null,g23Opacity:g.getAttribute('g23Opacity')??null,map:material.map??null,normal:material.normalMap??null,state});
      binding=materialPort.bind(mesh,descriptor);
      if(binding&&typeof binding.then==='function'){
        Promise.resolve(binding).then(late=>late?.release?.(),()=>{}).catch(()=>{});
        binding=null;throw TypeError('special_material_bind_must_be_synchronous');
      }
      if(!binding?.material?.isMaterial||!['converted','local'].includes(binding.route)||typeof binding.release!=='function')throw TypeError('invalid_special_material_binding');
      if(binding.route==='local'&&binding.material!==material)throw TypeError('special_local_material_must_be_retained');
      if(material.isMeshStandardMaterial&&binding.route!=='converted')throw TypeError('special_standard_material_requires_conversion');
      if(binding.route==='converted'&&(!binding.material.userData?.gfx||mesh.instanceColor||!['gfxLayer','gfxTint','gfxAux'].every(k=>g.getAttribute(k))))throw TypeError('invalid_special_material_conversion');
      mesh.material=binding.material;mesh.userData.__specialMaterialRoute=binding.route;let live=true;
      bindings.push(()=>{if(live){live=false;binding.release();}});routes[binding.route]++;return mesh;
    }catch(error){try{binding?.release?.();}catch{}try{dispose();}catch{}throw error;}
  }
  const stats=()=>({materialRoutes:{...routes},liveBindings:bindings.length});
  const colour=token=>data.materials.colours[token]??token;
  const own=r=>{resources.add(r);return r;};
  const texture=(c,repeat=false)=>{const t=own(new THREE.CanvasTexture(c));t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;};
  const [atlas,ctx]=canvas(2048,2048),cols=4,rows=16,aw=atlas.width/cols,ah=atlas.height/rows;
  const atlasTex=texture(atlas);
  function label(text,{bg='paper',ink='ink',font='Saira Condensed',aspect=aw/ah}={}){
    if(labels.length>=cols*rows)throw Error('g23_sign_atlas_full');
    const id=labels.length,x=id%cols*aw,y=Math.floor(id/cols)*ah,sx=Math.min(1,aw/ah/aspect);
    ctx.fillStyle=colour(bg);ctx.fillRect(x,y,aw,ah);ctx.fillStyle=colour(ink);ctx.textAlign='center';ctx.textBaseline='middle';
    // A plane wider than the cell is stretched on screen: pre-squeeze the glyphs so they keep their proportions.
    const literal=LABEL_LINES.some(row=>row[0]===text),value=isUiText(text)?text:null;
    const plain=value?uiPlain(value):String(text),lines=plain.split('\n');let offset=0;
    ctx.font=`600 ${Math.floor(ah/(lines.length+1))}px "${font}", "Be Vietnam Pro", sans-serif`;
    ctx.save();ctx.translate(x+aw/2,0);ctx.scale(sx,1);
    if(literal){
      for(const row of LABEL_LINES)if(row[0]===text){
        ctx.fillText(row[1],0,y+.5*ah/lines.length,(aw-12)/sx);
        if(row[2])ctx.fillText(row[2],0,y+1.5*ah/lines.length,(aw-12)/sx);
      }
    }else lines.forEach((line,i)=>{
      const item=value&&line.length?uiSlice(value,offset,offset+line.length):userText(checkBoardText(line,{freeSay:true}));
      if(item)drawUiText(ctx,uiSlice(item,0,uiPlain(item).length),0,y+(i+.5)*ah/lines.length,(aw-12)/sx);
      offset+=line.length+1;
    });
    ctx.restore();
    labels.push(String(text));atlasTex.needsUpdate=true;
    return [id%cols/cols,1-(Math.floor(id/cols)+1)/rows,1/cols,1/rows];
  }
  function material(cls){
    if(materials.has(cls))return materials.get(cls);
    const def=data.materials.classes[cls]??{},args={vertexColors:true,roughness:def.roughness??.6,metalness:def.metalness??0};
    let mat;
    if(cls==='matte')mat=new THREE.MeshLambertMaterial({vertexColors:true});
    else if(cls==='emit'||cls==='emitSeat')mat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    else if(cls==='decal')mat=new THREE.MeshBasicMaterial({vertexColors:true,map:atlasTex,side:THREE.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
    else if(cls==='glass'&&tier<=1)mat=new THREE.MeshLambertMaterial({vertexColors:true});
    else mat=new THREE.MeshStandardMaterial({...args,...(cls==='glass'?{transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide}:{})});
    if(cls==='wood'||cls==='fabric')mat.map=texture(recipe(cls==='wood'?'grain':'weave',tier),true);
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float g23Taper;\nattribute vec4 g23Uv;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.xz *= mix(1.0, g23Taper, clamp(position.y + 0.5, 0.0, 1.0));');
      if(cls==='decal')shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = g23Uv.xy + vMapUv * g23Uv.zw;\n#endif');
    };
    mat.customProgramCacheKey=()=>`g23-d3-${cls}`;materials.set(cls,own(mat));return mat;
  }
  function add(part,parent=new THREE.Matrix4(),uv=[0,0,1,1]){
    if(!part||!['b','c','p'].includes(part.t)||!Array.isArray(part.p)||!Array.isArray(part.s)||[...part.p,...part.s].some(n=>!Number.isFinite(n)))throw TypeError('invalid_d3_part');
    if(tier<=1&&part.note?.includes('T>=2'))return;
    let cls=part.m??'matte',c=part.c??'paper';if(cls==='glass'&&tier<=1)c='g.tint';
    const key=part.t+':'+cls+(part.fade?':fade':'');if(!batches.has(key))batches.set(key,[]);
    const [a,b,h]=part.s,scale=part.t==='c'?[b,h,b]:part.t==='p'?[a,b,1]:part.s;
    const m=new THREE.Matrix4().compose(new THREE.Vector3(...part.p),new THREE.Quaternion().setFromEuler(new THREE.Euler((part.rx??0)*DEG,(part.ry??0)*DEG,(part.rz??0)*DEG)),new THREE.Vector3(...scale));
    batches.get(key).push({matrix:parent.clone().multiply(m),colour:colour(c),taper:part.t==='c'?a/b:1,uv,fade:part.fade});
  }
  const box=(p,s,m,c,parent)=>add({t:'b',p,s,m,c},parent);
  function prop(record,{fade=false}={}){const parts=data.props.parts[record.key];if(!parts)throw Error('missing_d3_prop:'+record.key);const parent=rectMatrix(record);for(const p of parts){
    if(p.m==='decal')continue; // text-bearing faces are drawn into the shared atlas below.
    if(record.prop==='grand_stair'&&p.note?.startsWith('carpet:')){
      for(const step of parts.filter(s=>s.t==='b'&&s.m==='matte'&&!s.note&&s.p[0]<5))add({t:'b',p:[step.p[0],step.s[1]+.012,2],s:[step.s[0],.012,2.6],m:'fabric',c:'fb.phuong'},parent);
    }else add(fade?{...p,fade}:p,parent);
  }}
  function sign(text,p,s,rotation={},options={}){
    // Size the plane to the text instead of stretching one atlas cell over a wall-long strip.
    const lines=String(text).split('\n'),len=Math.max(...lines.map(l=>l.length)),w=Math.min(s[0],s[1]*(len*.5+.6)),uv=label(text,{...options,aspect:w/s[1]});add({t:'p',p,s:[w,s[1]],m:'decal',c:'#ffffff',...rotation},undefined,uv);}
  function floor(cell,token,kind){
    const mat=own(new THREE.MeshStandardMaterial({map:texture(recipe(kind,tier),true),color:colour(token),roughness:.6}));
    const geo=own(new THREE.PlaneGeometry(cell.W,cell.D));const uv=geo.attributes.uv;
    const tile=kind==='marble'?2.4:kind==='cement_tile'?.8:1;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*cell.W/tile,uv.getY(i)*cell.D/tile);
    const mesh=new THREE.Mesh(geo,mat);mesh.rotation.x=-Math.PI/2;mesh.position.set(cell.W/2,0,cell.D/2);return bind(mesh,'floor',{primitive:'floor',paint:colour(token),feature:'floor'});
  }
  function lightPools(points,{colour:token='l.warm',opacity=.25}={}){
    const [c,g]=canvas(64,64),grad=g.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.35,'rgba(255,255,255,.55)');grad.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=grad;g.fillRect(0,0,64,64);
    const mat=own(new THREE.MeshBasicMaterial({map:texture(c),color:colour(token),transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
    const geo=own(new THREE.PlaneGeometry(1,1)),mesh=own(new THREE.InstancedMesh(geo,mat,points.length)),dummy=new THREE.Object3D();
    points.forEach(([x,y,z,diameter=2],i)=>{dummy.position.set(x,y,z);dummy.rotation.x=-Math.PI/2;dummy.scale.set(diameter,diameter,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.computeBoundingSphere();return bind(mesh,'lightPool',{primitive:'p',feature:'light-pool'});
  }
  function build(root){
    if(materialPort&&disposed)throw Error('special_kit_disposed');
    const inserted=[];
    try{
    for(const [key,items]of batches){
      const [primitive,cls,fading]=key.split(':'),geo=own(primitive==='b'?new THREE.BoxGeometry(1,1,1):primitive==='c'?new THREE.CylinderGeometry(1,1,1,data.budgets.cyl['T'+tier]):new THREE.PlaneGeometry(1,1));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(1),3));
      geo.setAttribute('g23Taper',new THREE.InstancedBufferAttribute(new Float32Array(items.map(i=>i.taper)),1));
      geo.setAttribute('g23Uv',new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(i=>i.uv)),4));
      let mat=material(cls);
      if(fading){
        const source=mat;mat=own(source.clone());mat.transparent=true;mat.depthWrite=false;
        mat.onBeforeCompile=shader=>{
          source.onBeforeCompile(shader);
          shader.vertexShader='attribute float g23Opacity;\nvarying float vG23Opacity;\n'+shader.vertexShader;
          shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','vG23Opacity = g23Opacity;\n#include <begin_vertex>');
          shader.fragmentShader='varying float vG23Opacity;\n'+shader.fragmentShader;
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a *= vG23Opacity;');
        };
        mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'-occlusion';
        geo.computeBoundingBox();
        const opacity=new THREE.InstancedBufferAttribute(new Float32Array(items.length).fill(1),1);geo.setAttribute('g23Opacity',opacity);
        occluders.push({opacity,bounds:items.map(i=>geo.boundingBox.clone().applyMatrix4(i.matrix).expandByScalar(2)),kinds:items.map(i=>i.fade)});
      }
      const mesh=own(new THREE.InstancedMesh(geo,mat,items.length));mesh.name='d3:'+key;
      items.forEach((item,i)=>mesh.setMatrixAt(i,item.matrix));mesh.computeBoundingSphere();bind(mesh,cls,{primitive,paint:items.map(i=>i.colour),feature:fading?'fade':'batch'});
      // XB3 receives paint through gfxTint. Legacy G23 keeps its instanceColor
      // attribute, which is deliberately installed only after a local bind.
      if(!materialPort||mesh.userData.__specialMaterialRoute==='local')items.forEach((item,i)=>mesh.setColorAt(i,new THREE.Color(item.colour)));
      inserted.push(mesh);root.add(mesh);
    }
    return root;
    }catch(error){
      if(materialPort){for(const mesh of inserted)root.remove(mesh);try{dispose();}catch{}}
      throw error;
    }
  }
  const sight=new THREE.Ray(),direction=new THREE.Vector3(),hit=new THREE.Vector3();
  function occlude(camera,player){
    direction.subVectors(camera.position,player);const distance=direction.length();if(!distance)return;
    sight.set(player,direction.multiplyScalar(1/distance));
    for(const {opacity,bounds} of occluders){let changed=false;
      bounds.forEach((box,i)=>{const blocked=(sight.intersectBox(box,hit)&&hit.distanceTo(player)<distance)||box.distanceToPoint(camera.position)<8;
        const value=blocked ? .25 : 1;if(opacity.getX(i)!==value){opacity.setX(i,value);changed=true;}});
      if(changed)opacity.needsUpdate=true;
    }
  }
  return {add,box,prop,sign,label,floor,lightPools,build,own,colour,texture,labels,material,bind,stats,occlude,occluders,dispose};
}

export function createView(data,{tier=1,cell,now=0,materialPort},buildCell){
  if(materialPort!=null&&(materialPort.version!==SPECIAL_MATERIAL_PORT_VERSION||typeof materialPort.bind!=='function'||typeof materialPort.then==='function'))throw TypeError('invalid_special_material_port');
  checkTier(tier);const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,16/9,.1,120);
  scene.background=new THREE.Color('#172c32');
  const hemi=new THREE.HemisphereLight(...data.lights.day.hemi),sun=new THREE.DirectionalLight(...data.lights.day.sun.slice(0,2));sun.position.set(3,12,8);scene.add(hemi,sun);
  const actor=makeHumanoid({shirt:0x1b7a80,shorts:0x34507a,backpack:0});
  // Only the humanoid skin/depth materials are shared with the street. Its
  // blob already owns a material; retain it so disposal releases that instance.
  const cloned=new Map();actor.group.traverse(o=>{if(o.isSkinnedMesh&&o.material){if(!cloned.has(o.material))cloned.set(o.material,o.material.clone());o.material=cloned.get(o.material);}if(o.customDepthMaterial)o.customDepthMaterial=o.customDepthMaterial.clone();});
  scene.add(actor.group);actor.group.name='special-player';
  let current=null,disposed=false,cellEpoch=0,portrait=false,player={x:.8,z:16.5,y:0,yaw:90},time=typeof now==='number'?now:0;
  const size=new THREE.Vector2(640,360),target=new THREE.Vector3(),offset=new THREE.Vector3(),sightTarget=new THREE.Vector3();
  const resources=new Set(),skeletons=new Set();
  const ringGeo=new THREE.RingGeometry(.4,.45,20),ringMat=new THREE.MeshBasicMaterial({color:'#cf2b1b',side:THREE.DoubleSide,transparent:true,opacity:.8,depthWrite:false}),rings=new THREE.InstancedMesh(ringGeo,ringMat,24);
  rings.count=0;rings.name='special-interaction-rings';scene.add(rings);resources.add(ringGeo);resources.add(ringMat);resources.add(rings);
  const ringDummy=new THREE.Object3D();
  function setMarkers(points=[],night=false){rings.count=Math.min(points.length,24);ringMat.color.set(night?'#ffb347':'#cf2b1b');for(let i=0;i<rings.count;i++){const p=points[i];ringDummy.position.set(p.x,(p.y??0)+.035,p.z);ringDummy.rotation.x=-Math.PI/2;ringDummy.updateMatrix();rings.setMatrixAt(i,ringDummy.matrix);}rings.instanceMatrix.needsUpdate=true;rings.computeBoundingSphere();}
  function cameraUpdate(){if(!current)return;const c=current.cell,dist=portrait?22:18,pitch=42*DEG,yaw=35*DEG;
    target.set(Math.max(3,Math.min(c.W-3,player.x)),(player.y??0)+1,Math.max(3,Math.min(c.D-3,player.z)));
    offset.set(Math.sin(yaw)*Math.cos(pitch)*dist,Math.sin(pitch)*dist,Math.cos(yaw)*Math.cos(pitch)*dist);camera.position.copy(target).add(offset);camera.lookAt(target);camera.updateProjectionMatrix();
    sightTarget.set(player.x,(player.y??0)+1,player.z);current.occlude?.(camera,sightTarget);
    for(const m of current.fade??[]){m.material.opacity=.25;m.material.transparent=true;}
  }
  function setCell(id){if(disposed)return;if(current?.cell.id===id)return;
    const token=++cellEpoch;
    const previous=current;current=null;if(previous){scene.remove(previous.group);previous.dispose();}
    if(disposed||token!==cellEpoch)return;
    const created=buildCell(id,tier,{materialPort,cellId:id});
    if(disposed||token!==cellEpoch){created.dispose();return;}
    current=created;current.group.name='special-cell:'+id;scene.add(current.group);
    try{const entry=current.cell.pointsOut.find(p=>p.act==='leave'||p.id==='door'||p.id==='toLeft')??{x:.8,z:16.5};player={x:entry.x,z:entry.z,y:0,yaw:entry.yaw??90};update({now:time,player});}
    catch(error){if(current===created)current=null;scene.remove(created.group);created.dispose();throw error;}
  }
  function rebuild(){if(disposed||!current)return;const id=current.cell.id,p={...player};const previous=current;current=null;scene.remove(previous.group);previous.dispose();setCell(id);update({player:p});}
  function update(state={}){if(disposed)return;
    if(state.cell&&state.cell!==current?.cell.id)setCell(state.cell);
    if(Number.isFinite(state.now))time=state.now;if(state.player){if(![state.player.x,state.player.z].every(Number.isFinite))throw TypeError('invalid_player');player={...state.player};}
    const seated=Number.isFinite(player.seatY);
    // makeHumanoid's thigh joints rest at y .9. Put those joints on the D3
    // seat surface, with bent shins reaching the floor below the chair.
    actor.group.position.set(player.x,seated?player.seatY-.9:player.y??0,player.z);actor.group.rotation.y=(player.yaw??0)*DEG;actor.blob.visible=!seated;
    actor.legL.rotation.x=actor.legR.rotation.x=seated?-Math.PI/2:0;actor.shinL.rotation.x=actor.shinR.rotation.x=seated?Math.PI/2:0;
    current?.update?.({...state,now:time});cameraUpdate();
  }
  function resize(w,h,p=h>w){if(!(w>0&&h>0))throw TypeError('invalid_view_size');portrait=!!p;size.set(w,h);camera.aspect=w/h;cameraUpdate();}
  function render(renderer){if(disposed)return;const s=renderer.getSize(size);if(s.x>0&&s.y>0)resize(s.x,s.y,s.y>s.x);const tone=renderer.toneMapping,exposure=renderer.toneMappingExposure;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
    renderer.setRenderTarget(null);try{renderer.render(scene,camera);}finally{renderer.toneMapping=tone;renderer.toneMappingExposure=exposure;}
  }
  function stats(){let calls=0,triangles=0;scene.traverseVisible(o=>{if(o.isMesh){calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});return {tier,cell:current?.cell.id,calls,triangles,static:current?.staticStats,labels:[...(current?.labels??[])],...(current?.stats?.()??{})};}
  function dispose(){if(disposed)return;disposed=true;++cellEpoch;let failure;
    try{current?.dispose();}catch(error){failure=error;}
    actor.disposeHelmet?.();actor.group.traverse(o=>{if(o.geometry)resources.add(o.geometry);for(const m of [o.material,o.customDepthMaterial])if(m){resources.add(m);for(const t of Object.values(m))if(t?.isTexture)resources.add(t);}if(o.skeleton)skeletons.add(o.skeleton);});
    for(const s of skeletons)s.dispose();for(const r of resources)r.dispose?.();resources.clear();scene.clear();current=null;if(failure)throw failure;
  }
  const view={scene,camera,update,setCell,rebuild,render,resize,dispose,stats,setMarkers,get cell(){return current?.cell;},get current(){return current;},get currentPlayer(){return player;},get time(){return time;},hemi,sun};
  try{setCell(cell);return view;}catch(error){dispose();throw error;}
}
export function measure(group){let calls=0,triangles=0;group.traverseVisible(o=>{if(o.isMesh){calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});return {calls,triangles};}
export function shell(kit,c){
  kit.box([c.W/2,c.H/2,-.12],[c.W,c.H,.24],'matte',c.wallFinish?.split(' ')[0]??'w.cream');
  // Preserve openings on the left wall; full back and left, cutaway front/right.
  const openings=c.walls?.filter(w=>w[2]==='L'&&w[7]?.opening).sort((a,b)=>a[3]-b[3])??[];
  let z=0;for(const w of [...openings,[null,null,null,c.D,c.D,0,0,{}]]){if(w[3]>z)kit.box([-.12,c.H/2,(z+w[3])/2],[.24,c.H,w[3]-z],'matte',c.wallFinish?.split(' ')[0]??'w.cream');if(w[3]!==w[4])kit.box([-.12,(w[6]+c.H)/2,(w[3]+w[4])/2],[.24,c.H-w[6],w[4]-w[3]],'matte','w.cream');z=w[4];}
  kit.box([c.W/2,c.H-.2,0],[c.W,.18,.25],'matte','w.cream');kit.box([0,c.H-.2,c.D/2],[.25,.18,c.D],'matte','w.cream');
}
