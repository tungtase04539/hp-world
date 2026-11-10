import * as THREE from 'three';
import {createMaterialLibrary} from '../../../../js/gfx/materials/library.js';
import {createSpecialMaterialPort} from '../../../../js/interior/special/material_port.js';
import {materialIds} from './mappings.mjs';
const base=new URLSearchParams(location.search).get('base')==='1'?'/__base/':'/';
const {createChosatScene}=await import(base+'js/interior/special/chosat.js');
const {createNhahatScene}=await import(base+'js/interior/special/nhahat.js');
const {stallSlots}=await import(base+'js/interior/special/layout.js');
const {V2_CLOCK_EPOCH_MS:E,GAME_DAY_S:D}=await import(base+'js/shared/v2/clock.js');
await Promise.all(['600 20px \"Baloo 2\"','600 20px \"Saira Condensed\"','500 20px \"Be Vietnam Pro\"'].map(face=>document.fonts.load(face)));
const catalog=await fetch('/content/gfx/materials.json').then(r=>r.json());
const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
renderer.setSize(640,360);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;document.body.append(renderer.domElement);
const gl=renderer.getContext();const ext=gl.getExtension('WEBGL_debug_renderer_info');
const info={renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),version:gl.getParameter(gl.VERSION),tier:null,profile:null};
const lots=new Map(stallSlots().map(s=>[s.slotId,{holder:'me',open:true,level:3}]));
let view,library,port,tierNow;
function sceneStats(){
 const v=view,attributes=[],keys=new Set();let geometryBytes=0,instanceBytes=0,mapBytes=0;
 const maps=new Set();v.current.group.traverse(o=>{if(!o.isMesh)return;
   geometryBytes+=(o.geometry.index?.array.byteLength??0)+Object.values(o.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0);instanceBytes+=(o.instanceMatrix?.array.byteLength??0)+(o.instanceColor?.array.byteLength??0);
   for(const t of [o.material.map,o.material.normalMap])if(t&&!maps.has(t)){maps.add(t);mapBytes+=t.image.width*t.image.height*4;}
   keys.add(o.material.customProgramCacheKey());attributes.push({name:o.name,class:o.material.type,converted:!!o.material.userData.gfx,instanceColor:!!o.instanceColor,forceSinglePass:o.material.forceSinglePass,attributes:Object.keys(o.geometry.attributes),count:o.count??1,feature:o.material.userData.nx04?.feature??null});
 });
 return {stats:v.stats(),attributes,geometryBytes,instanceBytes,mapBytes,keys:[...keys].sort(),programs:renderer.info.programs.map(p=>({name:p.name,usedTimes:p.usedTimes,cacheKey:p.cacheKey})),resources:{...renderer.info.memory},draw:{...renderer.info.render},library:library?.stats(),port:port?.stats()};
}
function pixels(){const p=new Uint8Array(640*360*4);gl.readPixels(0,0,640,360,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;}
async function configure({tier,mode,cell,hour=8,show='idle',player}){
 view?.dispose();view=null;
 if(tierNow!==tier||mode==='base'){
  port?.dispose();library?.dispose();port=library=null;
 }
 if(mode==='port'&&!port){
  library=createMaterialLibrary({renderer,profile:'T'+tier,catalog,capacities:8});
  port=await createSpecialMaterialPort({library,profile:'T'+tier,materialIds});while(library.tick());
 }
 tierNow=tier;info.tier=tier;info.profile='T'+tier;
 const factory=cell.startsWith('chosat')?createChosatScene:createNhahatScene;
 view=factory({tier,cell,lots,now:E+D*1000*hour/24,showState:show,materialPort:mode==='port'?port:undefined});
 view.resize(640,360);view.update({dt:2.5,now:E+D*1000*hour/24,player:player??(cell.startsWith('chosat')?{x:13,z:10.65,y:0}:{x:11,z:9.2,y:0})});
 view.render(renderer);return {...info,...sceneStats(),glErrors:drainGL()};
}
function drainGL(){const a=[];let e;while((e=gl.getError())!==gl.NO_ERROR&&a.length<20)a.push(e);return a;}
window.nx04={info,configure,stats:sceneStats,
 async swap(cell){view.setCell(cell);view.update({player:cell.startsWith('chosat')?{x:13,z:10.65,y:0}:{x:11,z:9.2,y:0},dt:2.5});view.render(renderer);return sceneStats();},
 async rebuild(){view.rebuild();view.render(renderer);return sceneStats();},
 update(state){view.update(state);view.render(renderer);return sceneStats();},
 paint(){const a=[];view.current.group.traverse(o=>{if(o.material?.userData.nx04){const t=o.geometry.getAttribute('gfxTint'),s=o.material.userData.nx04.uniforms.nx04TintScale.value;for(let i=0;i<t.count;i++)a.push([t.getX(i)*s[0],t.getY(i)*s[1],t.getZ(i)*s[2]]);}});return a;},
 pixels:()=>Array.from(pixels()),
 compare(reference){const actual=pixels();let abs=0,max=0,n=0,changed=0;for(let i=0;i<actual.length;i++){if(i%4===3)continue;const d=Math.abs(actual[i]-reference[i]);abs+=d;max=Math.max(max,d);n++;if(d>3)changed++;}return {meanAbs:abs/n,max,changedOver3:changed/n};},
 clear(){view?.dispose();view=null;port?.dispose();const stats=port?.stats();library?.dispose();port=library=null;renderer.render(new THREE.Scene(),new THREE.PerspectiveCamera());return {memory:{...renderer.info.memory},programs:renderer.info.programs.length,port:stats,glErrors:drainGL()};}
};
window.nx04Ready=true;
