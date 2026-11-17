import * as THREE from 'three';
import {shuttleSkin,shuttleThumbnail} from '../shared/shuttle_skins.js';

const geometries=new Map(),textures=new Map();
const quality=tier=>tier<=1?1:3;
function geometryFor(tier){
 const key=quality(tier);let value=geometries.get(key);if(value){value.refs++;return value;}
 const base=key===1?new THREE.OctahedronGeometry(.065):new THREE.SphereGeometry(.065,10,6),feathers=new THREE.BufferGeometry(),positions=[],uv=[];
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a),px=-dz*.046,pz=dx*.046;
  const corners=[[dx*.015+px,.02,dz*.015+pz],[dx*.015-px,.02,dz*.015-pz],[dx*.13-px,.29,dz*.13-pz],[dx*.13+px,.29,dz*.13+pz]];
  for(const [j,u,v] of [[0,0,1],[1,1,1],[2,1,0],[0,0,1],[2,1,0],[3,0,0]]){positions.push(...corners[j]);uv.push((i+u)/6,v);}
 }
 feathers.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));feathers.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));feathers.computeVertexNormals();
 value={base,feathers,refs:1,triangles:(base.index?.count||base.attributes.position.count)/3+positions.length/9};geometries.set(key,value);return value;
}
function featherPath(c,w,h){c.beginPath();c.moveTo(w*.48,h*.96);c.bezierCurveTo(w*.04,h*.65,w*.03,h*.13,w*.5,h*.04);c.bezierCurveTo(w*.97,h*.13,w*.96,h*.65,w*.52,h*.96);c.closePath();}
export function paintShuttleFeathers(c,id,width,height){
 const skin=shuttleSkin(id),w=width/6;c.clearRect(0,0,width,height);
 for(let i=0;i<6;i++){
  c.save();c.translate(i*w,0);featherPath(c,w,height);
  const colour=skin.feathers[i%skin.feathers.length],gradient=c.createLinearGradient?.(0,0,0,height);
  gradient?.addColorStop?.(0,colour);gradient?.addColorStop?.(.6,skin.feathers[(i+1)%skin.feathers.length]);gradient?.addColorStop?.(1,skin.default?skin.feathers[2]:skin.base);
  c.fillStyle=gradient||colour;c.fill();c.clip();
  if(skin.pattern==='stripe'){c.fillStyle=i%2?'#FFFFFF':'#263747';for(let y=height*.08;y<height;y+=height*.19)c.fillRect(0,y,w,height*.065);}
  c.strokeStyle=skin.pattern==='leaf'?'#8B4936':'#FFFFFF';c.globalAlpha=skin.pattern==='leaf'?.8:.35;c.lineWidth=Math.max(1,width/350);
  c.beginPath();c.moveTo(w*.5,height*.96);c.lineTo(w*.5,height*.08);c.stroke();
  for(let j=1;j<8;j++){const y=height*(.15+j*.095);c.beginPath();c.moveTo(w*.5,y+height*.09);c.lineTo(w*.16,y-height*.05);c.moveTo(w*.5,y+height*.09);c.lineTo(w*.84,y-height*.05);c.stroke();}
  c.restore();
 }
}
function textureFor(id,tier){
 const size=quality(tier)===1?256:512,key=id+':'+size;let value=textures.get(key);if(value){value.refs++;return value;}
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;paintShuttleFeathers(canvas.getContext('2d'),id,size,size);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=1;
 value={texture,size,key,refs:1};textures.set(key,value);return value;
}
// No lights: the lantern is an emissive base and ONE additive sprite at night.
export function createShuttleSkin(id,tier=1){
 const skin=shuttleSkin(id),geometry=geometryFor(tier),atlas=textureFor(skin.id,tier),root=new THREE.Group();root.name='shuttle_cosmetic';
 const base=new THREE.MeshStandardMaterial({color:skin.base,roughness:.65,emissive:skin.base,emissiveIntensity:0});
 const feathers=new THREE.MeshStandardMaterial({map:atlas.texture,alphaTest:.45,side:THREE.DoubleSide,roughness:.9});
 root.add(new THREE.Mesh(geometry.base,base),new THREE.Mesh(geometry.feathers,feathers));
 let glow=null,glowTexture=null,sparkles=null,sparkleGeometry=null,sparkleMaterial=null,dead=false;
 if(skin.nightGlow){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d'),g=c.createRadialGradient(32,32,1,32,32,32);g.addColorStop(0,'rgba(255,225,157,.9)');g.addColorStop(.25,'rgba(255,196,100,.35)');g.addColorStop(1,'rgba(255,196,100,0)');c.fillStyle=g;c.fillRect(0,0,64,64);glowTexture=new THREE.CanvasTexture(canvas);
  glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,color:skin.trail,transparent:true,opacity:.65,blending:THREE.AdditiveBlending,depthWrite:false}));glow.scale.set(.36,.36,1);glow.visible=false;root.add(glow);
 }
 if(skin.sparkle&&tier>=2){
  sparkleGeometry=new THREE.BufferGeometry();sparkleGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(24*3),3));sparkleMaterial=new THREE.PointsMaterial({color:skin.trail,size:.015,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending});sparkles=new THREE.Points(sparkleGeometry,sparkleMaterial);sparkles.frustumCulled=false;root.add(sparkles);
 }
 function update({night=false,time=0,reducedMotion=false}={}){
  if(dead)return;base.emissiveIntensity=skin.nightGlow&&night?.65:0;if(glow)glow.visible=night;
  if(sparkles){sparkles.visible=!reducedMotion;const a=sparkleGeometry.attributes.position;
   for(let i=0;i<24;i++){const phase=((time*.0005+i/24)%1),angle=i*2.39996;a.setXYZ(i,Math.cos(angle)*phase*.16,.05+phase*.65,Math.sin(angle)*phase*.16);}a.needsUpdate=true;
  }
 }
 function dispose(){
  if(dead)return;dead=true;root.removeFromParent();base.dispose();feathers.dispose();glow?.material.dispose();glowTexture?.dispose();sparkleGeometry?.dispose();sparkleMaterial?.dispose();
  if(--atlas.refs===0){atlas.texture.dispose();textures.delete(atlas.key);}
  if(--geometry.refs===0){geometry.base.dispose();geometry.feathers.dispose();geometries.delete(quality(tier));}
 }
 return {id:skin.id,root,materials:{base,feathers},glow,update,dispose,texture:atlas.texture,textureSize:atlas.size,triangles:geometry.triangles,trailColour:skin.trail,trailSegments:tier<=1?8:24,sparkles};
}
export function shuttleCss(id){const skin=shuttleSkin(id);return {'--shuttle-c-base':skin.base,'--shuttle-c-feather':skin.feathers[0],'--shuttle-swatch':'url('+shuttleThumbnail(id,64).toDataURL()+')'};}
export const shuttleSkinCache=()=>({geometries:geometries.size,textures:textures.size});

export {shuttleThumbnail} from '../shared/shuttle_skins.js';
