import * as T from 'three';
import * as OriginalKit from '/js/models_kit.js';
let M=OriginalKit;
window.reloadProduction=async()=>{M=await import('/js/models_kit.js?e15='+Date.now());};
window.useKit=async url=>{M=await import(url);};
import {installToneMapping,SceneAOPass,FinalPass} from '/js/post.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
let W=640,H=360;const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(W,H);renderer.setPixelRatio(1);installToneMapping(renderer);document.body.appendChild(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x10151b);const camera=new T.PerspectiveCamera(35,W/H,.01,100);
const hemi=new T.HemisphereLight(0xffffff,0x8899aa,1),sun=new T.DirectionalLight(0xfff3df,2);sun.position.set(3,5,6);scene.add(hemi,sun);
const composer=new EffectComposer(renderer),pass=new SceneAOPass(scene,camera,{samples:0,ao:false}),bloom=new UnrealBloomPass(new T.Vector2(W,H),.6,.5,1.06/4);composer.addPass(pass);composer.addPass(bloom);composer.addPass(new FinalPass());composer.setSize(W,H);
let mesh;
const channel=i=>[M.CH.HEAD_CORE,M.CH.HEAD_LENS,M.CH.TAIL_CORE,M.CH.TAIL_LENS].includes(i);
function masks(g,facing,bike){
 const p=g.attributes.position,k=g.attributes.aKit,ix=g.index.array,n=bike?1:2,ms=Array.from({length:n},()=>({lens:[],core:[],surround:[]}));
 for(let i=0;i<ix.length;i+=3){const ids=Array.from(ix.slice(i,i+3)),ch=k.getX(ids[0]);
  const head=facing>0,core=ch===(head?M.CH.HEAD_CORE:M.CH.TAIL_CORE),sur=ch===(head?M.CH.HEAD_LENS:M.CH.TAIL_LENS),old=ch===(head?M.CH.HEAD:M.CH.TAIL);
  if(!core&&!sur&&!old)continue;
  const v=ids.map(j=>new T.Vector3().fromBufferAttribute(p,j));const normal=new T.Vector3().crossVectors(v[1].clone().sub(v[0]),v[2].clone().sub(v[0]));if(normal.z*facing<=0)continue;
  const side=bike?0:+(v.reduce((s,a)=>s+a.x,0)>0),poly=v.map(a=>{a.project(camera);return [(a.x*.5+.5)*W,(-a.y*.5+.5)*H];});
  ms[side].lens.push(poly);ms[side][core?'core':'surround'].push(poly);
 }
 return ms.map(m=>{const raster=polys=>{const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#fff';for(const poly of polys){x.beginPath();poly.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.closePath();x.fill();}return x.getImageData(0,0,W,H).data;};
 const lens=raster(m.lens),core=raster(m.core),sur=raster(m.surround),dilate=new Uint8Array(W*H);let box=[W,H,0,0];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(lens[i*4+3]>127){box=[Math.min(box[0],x),Math.min(box[1],y),Math.max(box[2],x),Math.max(box[3],y)];for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H)dilate[(y+dy)*W+x+dx]=1;}}
 return {box,polygons:m,lens,core,sur,dilate};});
}
window.renderCase=({type,tier,night,parked,facing,distance,width=640,height=360,dpr=1})=>{
 W=Math.round(width*dpr);H=Math.round(height*dpr);renderer.setPixelRatio(dpr);renderer.setSize(width,height);composer.setPixelRatio(dpr);composer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();
 if(mesh){scene.remove(mesh);mesh.geometry.dispose();}
 const bike=M.BIKE_TYPES.includes(type),g=bike?M.motorbikeGeometry(type,{det:tier===1?1:2}):M.carGeometry(type);
 g.setAttribute('aOpt',new T.InstancedBufferAttribute(new Float32Array([parked?2**M.OPT.PARKED:0]),1));
 mesh=new T.InstancedMesh(g,M.kitMaterial({std:tier>=2,name:'e15-studio-'+tier}),1);mesh.setMatrixAt(0,new T.Matrix4());mesh.setColorAt(0,new T.Color(0x4d7284));scene.add(mesh);
 const len=distance===undefined?g.boundingBox.max.z-g.boundingBox.min.z:(g.userData.len??g.boundingBox.max.z-g.boundingBox.min.z),center=bike?.82:.85;camera.position.set(0,center,facing*(len/2+(distance??(bike?1.5:3.9))));camera.lookAt(0,center,0);camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
 M.KIT_U.uNight.value=night;renderer.toneMappingExposure=night?4:1;hemi.intensity=night?.018:.75;sun.intensity=night?0:2;sun.position.z=facing*6;
 bloom.enabled=!!night;if(tier>=2)composer.render();else renderer.render(scene,camera);
 const c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d');ctx.drawImage(renderer.domElement,0,0);const pixels=ctx.getImageData(0,0,W,H).data;
 let parkedEmissionMax=null;
 if(parked&&night){M.KIT_U.uNight.value=0;if(tier>=2)composer.render();else renderer.render(scene,camera);ctx.drawImage(renderer.domElement,0,0);const off=ctx.getImageData(0,0,W,H).data;parkedEmissionMax=0;for(let i=0;i<off.length;i++)parkedEmissionMax=Math.max(parkedEmissionMax,Math.abs(off[i]-pixels[i]));M.KIT_U.uNight.value=night;if(tier>=2)composer.render();else renderer.render(scene,camera);}

 const stats=m=>{let num=0,sum=0,max=0;for(let i=0;i<W*H;i++)if(m(i)){const q=i*4;sum+=.2126*pixels[q]+.7152*pixels[q+1]+.0722*pixels[q+2];max=Math.max(max,pixels[q],pixels[q+1],pixels[q+2]);num++;}return {pixels:num,mean:num?sum/num:0,max};};
 const footprints=masks(g,facing,bike),allDilated=new Uint8Array(W*H);for(const m of footprints)for(let i=0;i<W*H;i++)allDilated[i]|=m.dilate[i];
 let saturatedOutside=0;for(let i=0;i<W*H;i++)if(!allDilated[i]&&pixels[i*4]>=250&&pixels[i*4+1]>=250&&pixels[i*4+2]>=250)saturatedOutside++;
 const rois=footprints.map(m=>{let saturatedOutside=0;for(let i=0;i<W*H;i++)if(!m.dilate[i]&&pixels[i*4]>=250&&pixels[i*4+1]>=250&&pixels[i*4+2]>=250)saturatedOutside++;
  return {box:m.box,polygons:m.polygons,lens:stats(i=>m.lens[i*4+3]>127),core:stats(i=>m.core[i*4+3]>250),surround:stats(i=>m.sur[i*4+3]>250&&m.core[i*4+3]===0),saturatedOutside};});
 const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');
 return {type,tier,night,parked,facing,distance,width,height,dpr,drawingBuffer:[W,H],gpu:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),parkedEmissionMax,saturatedOutside,tri:M.triCount(g),rois,png:renderer.domElement.toDataURL('image/png'),camera:camera.position.toArray(),fov:camera.fov};
};
window.benchReady=true;

// Calibration changes only the four new emission literals, then reloadProduction
// imports the final on-disk builder before the acceptance run in this same page.
window.setLampIntensities=values=>{
 for(const tier of [1,3]){
  const mat=M.kitMaterial({std:tier>=2,name:'e15-studio-'+tier});
  if(!mat.userData.e15Compile){mat.userData.e15Compile=mat.onBeforeCompile;mat.userData.e15Key=mat.customProgramCacheKey;}
  mat.onBeforeCompile=sh=>{mat.userData.e15Compile(sh);values.forEach((value,i)=>{const lo=(4.5+i).toFixed(1),hi=(5.5+i).toFixed(1),prefix=`if (vKitLamp > ${lo} && vKitLamp < ${hi}) totalEmissiveRadiance += vec3(`;const a=sh.fragmentShader.indexOf(prefix);if(a<0)throw Error('missing E15 branch');const b=sh.fragmentShader.indexOf(')',a+prefix.length);sh.fragmentShader=sh.fragmentShader.slice(0,a+prefix.length)+value.map(v=>Number(v).toFixed(5)).join(', ')+sh.fragmentShader.slice(b);});};
  mat.customProgramCacheKey=()=>mat.userData.e15Key()+'|calibrate|'+JSON.stringify(values);mat.needsUpdate=true;
 }
};
