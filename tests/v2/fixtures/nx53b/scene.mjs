import * as THREE from 'three';
import {createShop4Scene} from '../../../../js/interior/shop4.js';
import {shop4RoomContract,encodeNode,selectable} from '../../../../js/shared/shop4_room.js';
await document.fonts.load('bold 80px "Be Vietnam Pro"');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
document.body.append(renderer.domElement);
const gl=renderer.getContext(),extension=gl.getExtension('WEBGL_debug_renderer_info');
const info={renderer:gl.getParameter(extension?extension.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
  vendor:gl.getParameter(extension?extension.UNMASKED_VENDOR_WEBGL:gl.VENDOR),version:gl.getParameter(gl.VERSION)};
const empty=new THREE.Scene(),emptyCamera=new THREE.PerspectiveCamera();
let view,configuration;
const drain=()=>{const errors=[];let e;while((e=gl.getError())!==gl.NO_ERROR&&errors.length<20)errors.push(e);return errors;};
function stats(){return {requestedTier:configuration.tier,configuration,gl:info,camera:{fov:view.camera.fov,aspect:view.camera.aspect,position:view.camera.position.toArray()},
  counts:view.counts,budget:view.budget,draw:{...renderer.info.render},memory:{...renderer.info.memory},programs:renderer.info.programs.length,glErrors:drain()};}
function clear(){view?.dispose();view=null;renderer.setRenderTarget(null);renderer.render(empty,emptyCamera);
  return {memory:{...renderer.info.memory},programs:renderer.info.programs.length,glErrors:drain()};}
function configure(config){
  clear();configuration={...config};renderer.setSize(innerWidth,innerHeight);
  const graph=shop4RoomContract(config.shopType,config.level),shopKit={version:1,shopType:config.shopType,
    designType:config.shopType==='chup_anh'?'tiem_anh':config.shopType,level:config.level,spacing:graph.spacing};
  const place={id:'shop4:probe',kind:'shop4',shopType:config.shopType,shopKit,gameHour:()=>config.hour};
  const candidates=graph.nodes.filter(n=>(n.activeMask&(1<<(config.level-1)))&&selectable(n,{isHolder:true}));
  const nodes=[graph.nodes[0],...candidates.filter(n=>n.kind==='seat').slice(0,4),...candidates.filter(n=>n.kind==='point').slice(0,2)];
  const people=nodes.map((n,i)=>({account_id:'probe-'+i,...encodeNode(n.n),cell:0,
    pose:{x:n.x,y:n.y,z:n.z,yaw:n.yaw,node:n.n,seatId:n.kind==='seat'?n.id:null}}));
  view=createShop4Scene(place,config.tier);view.update({place,shopKit,people});
  view.render(renderer);view.render(renderer);return stats();
}
window.nx53b={info,configure,clear,stats};window.nx53bReady=true;
