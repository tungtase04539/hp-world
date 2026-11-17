import * as THREE from 'three';
import COPY from '../../content/v2/ui/gear_kiosk.json' with {type:'json'};
import {contentTable,contentText,drawUiText} from '../shared/ui_text.js';
import {GEAR_KIOSK,GEAR_STALL_PALETTE} from '../shared/life2_gear.js';
import {stallBoxes} from '../hobby/gear_stall_parts.js';
const copy=contentTable(COPY,'content/v2/ui/gear_kiosk.json');

function surfaces(tier){
 const canvas=document.createElement('canvas');canvas.width=tier<=1?512:1024;canvas.height=tier<=1?256:512;
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 c.fillStyle='#F4E9CF';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';
 c.fillStyle='#184F4D';c.font='700 '+Math.round(h*.105)+'px "Be Vietnam Pro",sans-serif';
 drawUiText(c,contentText(copy,'goods','vi'),w/2,h*.17,w*.95);
 c.fillStyle='#8B3720';c.font='700 '+Math.round(h*.085)+'px "Be Vietnam Pro",sans-serif';
 drawUiText(c,contentText(copy,'temporary','vi'),w/2,h*.37,w*.94);
 c.fillStyle='#FFD39A';c.fillRect(0,h*.46,w,h*.035);
 c.fillStyle='#184F4D';c.fillRect(0,h*.5,w,h*.5);c.fillStyle='#FFF0C8';
 c.font='700 '+Math.round(h*.10)+'px "Be Vietnam Pro",sans-serif';
 drawUiText(c,contentText(copy,'gate','vi'),w/2,h*.75,w*.94);
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;
 const label=new THREE.MeshLambertMaterial({map,emissiveMap:map,emissive:0x8c8c8c,emissiveIntensity:0});label.name='gear_kiosk_copy';
 const body=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x4d3f2c,emissiveIntensity:0});body.name='gear_kiosk_body';
 // The closed gate shares the artwork but is never registered for night glow.
 const gateLabel=new THREE.MeshLambertMaterial({map});gateLabel.name='gear_gate_copy';
 const gateBody=new THREE.MeshLambertMaterial({vertexColors:true});gateBody.name='gear_gate_body';
 return {label,body,gateLabel,gateBody};
}

export function build(k){
 const q=GEAR_KIOSK,low=k.tier<=1,M=surfaces(k.tier);k.frame(q.x,q.z,q.yaw,2.25);const B=k.builder();
 const night=k.world.facadeMats||(k.world.facadeMats=[]);night.push(M.label,M.body);
 B.use('gear_kiosk_body',M.body);
 for(const [w,h,d,x,y,z,color] of stallBoxes({...q,tier:k.tier,proxy:true}))B.color(color).box(x,y,z,w,h,d);
 if(!low){
  const {dark,cream,teal,wood}=GEAR_STALL_PALETTE;
  // Dark teal back panel so the goods contrast; rod bucket on the left, three kites at the back, shuttle fans and tin on the counter.
  B.color('#1F5F5B').box(0,1.3,-.76,2.7,2.2,.04);
  for(let i=0;i<4;i++)B.color(i%2?0xb3261e:0xcfb36b).box(-1.05+i*.2,1.4,-.6,.06,2.1,.06);
  B.color(wood).box(-.75,.42,-.6,.8,.5,.4);
  for(const [x,color]of [[.15,cream],[.75,'#C8321E'],[1.15,'#E6B422']]){
   B.color(color).poly([[x,2.1,-.7],[x-.24,1.7,-.7],[x,1.3,-.7],[x+.24,1.7,-.7]]);
   B.color(dark).box(x,1.7,-.67,.018,.78,.018);
  }
  for(let i=0;i<3;i++){
   const x=.55+i*.24;
   B.color(cream).poly([[x-.045,.9,.48],[x+.045,.9,.48],[x+.09,1.08,.48],[x-.09,1.08,.48]]);
   B.color(0xa47d4a).box(x,.9,.49,.08,.05,.08);
  }
  B.color('#B3261E').box(-.3,.99,.5,.22,.2,.22);
  // Striped awning valance 0.42 m deep; the sign hangs from the roof edge on two short posts.
  for(let i=0;i<5;i++)B.color(i%2?cream:teal).box(-1.12+i*.56,1.8,.77,.56,.06,.42);
  for(const x of [-1.25,1.25])B.color(dark).box(x,2.56,1,.05,.14,.05);
 }
 const uv=(bottom,top)=>[[0,bottom],[1,bottom],[1,top],[0,top]];
 B.use('gear_kiosk_copy',M.label).color(0xffffff).quad([-1.42,1.9,1.005],[1.42,1.9,1.005],[1.42,2.52,1.005],[-1.42,2.52,1.005],uv(.5,1));
 const footprint=k.solid([[-1.5,-1],[1.5,-1],[1.5,1],[-1.5,1]],q.height);
 // Closed gate on the existing hoarding; the whole 5 m approach remains free.
 // The legacy site remains a construction site, with its original collision.
 const g=q.gate;k.frame(g.x,g.z,0,2.25);const G=k.builder();
 G.use('gear_gate_body',M.gateBody).color(0x25535a).box(0,1.7,0,g.width,3.4,g.depth);
 for(const x of [-g.width/2,g.width/2])G.color(0xc5b583).box(x,1.75,.03,.13,3.5,.18);
 if(!low)for(let i=-2;i<=2;i++)G.color(i%2?0xf0ce67:0x315e62).box(i*.9,.6,.1,.44,.14,.025,{ry:-.35});
 G.use('gear_gate_copy',M.gateLabel).color(0xffffff).quad([-1.9,2.3,.102],[1.9,2.3,.102],[1.9,3.05,.102],[-1.9,3.05,.102],uv(0,.5));
 return {center:[q.x,q.z],counter:q.counter,footprint,width:q.width,depth:q.depth,height:q.height,gate:g,
  proxy:low,nightMaterials:2,clearKerb:3.07,source:'lm_market hoarding / Quang Trung; ACTGEAR3 real-world survey'};
}
export default {build};
