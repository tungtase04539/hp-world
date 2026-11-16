import * as THREE from 'three';
import WORDS from '../../content/v2/ui/gear_stall.json' with {type:'json'};
import {contentTable,contentText,drawUiText} from '../shared/ui_text.js';
const words=contentTable(WORDS,'content/v2/ui/gear_stall.json');
const variants=['sign_fish','sign_kite','sign_both'];
function merged(parts){
 const positions=[],normals=[],colours=[],uvs=[];
 for(const source of parts){const geo=source.index?source.toNonIndexed():source;positions.push(...geo.attributes.position.array);normals.push(...geo.attributes.normal.array);colours.push(...geo.attributes.color.array);if(geo.attributes.uv)uvs.push(...geo.attributes.uv.array);else for(let i=0;i<geo.attributes.position.count;i++)uvs.push(0,0);if(geo!==source)geo.dispose();source.dispose();}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.computeBoundingSphere();return geometry;
}
function tint(geometry,color){const rgb=new THREE.Color(color),values=new Float32Array(geometry.attributes.position.count*3);for(let i=0;i<values.length;i+=3){values[i]=rgb.r;values[i+1]=rgb.g;values[i+2]=rgb.b;}geometry.setAttribute('color',new THREE.BufferAttribute(values,3));return geometry;}
function stallBody(tier){
 const parts=[];
 function box(w,h,d,x,y,z,color){parts.push(tint(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color));}
 const wood='#9A7146',dark='#5B4935',cream='#F4E9CF',teal='#338E89';
 for(let i=0;i<5;i++)box(.395,.09,1.2,-.8+i*.4,.805,0,wood);
 for(const x of [-.85,.85])for(const z of [-.45,.45])box(.09,.76,.09,x,.38,z,dark);
 for(const x of [-1.08,1.08]){box(.065,2.35,.065,x,1.175,-.5,dark);box(.065,2.35,.065,x,1.175,.5,dark);}
 box(2.4,.07,.08,0,2.3,.68,dark);box(2.4,.07,.08,0,2.3,-.68,dark);
 for(let i=0;i<12;i++)box(.2,.045,1.6,-1.1+i*.2,2.375,0,i%2?teal:cream);
 box(1.7,.07,.07,0,1.1,-.45,dark);box(1.7,.07,.07,0,.35,-.45,dark);
 for(let i=0;i<3;i++){const rod=tint(new THREE.CylinderGeometry(.013,.022,1.85,tier===0?4:7,1),i===1?'#B3261E':'#CFB36B');rod.rotateZ((i-1)*.09);rod.translate(-.6+i*.6,1.16,-.46);parts.push(rod);if(tier>0)for(let k=0;k<3;k++)box(.045,.025,.035,-.6+i*.6,1+k*.4,-.44,'#B79A55');}
 return merged(parts);
}
function kiteQuads(){const parts=[];for(const [x,color]of [[-.75,'#F4E9CF'],[.75,'#C8321E']]){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,.36,0,-.22,0,0,0,-.36,0,.22,0,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([.5,1,0,.5,.5,0,1,.5],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();g.translate(x,1.6,.51);parts.push(tint(g,color));}return merged(parts);}
function kiteCloth(tier){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=tier<2?64:128;
 const ctx=canvas.getContext('2d'),size=canvas.width;ctx.fillStyle='#FFFFFF';ctx.fillRect(0,0,size,size);ctx.strokeStyle='#9B8255';ctx.lineWidth=Math.max(1,size/48);ctx.beginPath();ctx.moveTo(size/2,0);ctx.lineTo(size/2,size);ctx.moveTo(0,size/2);ctx.lineTo(size,size/2);ctx.stroke();
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
function stallAtlas(tier){
 const canvas=document.createElement('canvas');canvas.width=tier<2?256:512;canvas.height=tier<2?128:256;
 const ctx=canvas.getContext('2d'),height=canvas.height/3;ctx.fillStyle='#F4E9CF';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#184F4D';ctx.font='700 '+Math.round(height*.49)+'px "Be Vietnam Pro",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 for(let i=0;i<variants.length;i++){drawUiText(ctx,contentText(words,variants[i],'vi'),canvas.width/2,height*(i+.5),canvas.width*.94);ctx.fillStyle='#FFD39A';ctx.fillRect(0,height*i,canvas.width,Math.max(2,height*.07));ctx.fillStyle='#184F4D';}
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;return texture;
}
export function createGearStalls(game,stalls,{tier=game.tier??0}={}){
 const bodyGeometry=stallBody(tier),kiteGeometry=kiteQuads(),labelGeometry=new THREE.PlaneGeometry(1.5,.45);labelGeometry.translate(0,2.12,.815);
 const offsets=new Float32Array(stalls.length);labelGeometry.setAttribute('gearVariant',new THREE.InstancedBufferAttribute(offsets,1));
 const stallLabelTexture=stallAtlas(tier),kiteClothTexture=kiteCloth(tier),bodyMaterial=new THREE.MeshLambertMaterial({vertexColors:true,emissive:'#E6B77D',emissiveIntensity:.10}),kiteMaterial=new THREE.MeshLambertMaterial({map:kiteClothTexture,vertexColors:true,side:THREE.DoubleSide}),labelMaterial=new THREE.MeshBasicMaterial({map:stallLabelTexture,side:THREE.DoubleSide,toneMapped:false});
 labelMaterial.onBeforeCompile=shader=>{shader.vertexShader='attribute float gearVariant;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.y=(vMapUv.y+gearVariant)/3.0;\n#endif');};labelMaterial.customProgramCacheKey=()=> 'gear-stall-atlas-v1';
 const capacity=Math.max(1,stalls.length),body=new THREE.InstancedMesh(bodyGeometry,bodyMaterial,capacity),labels=new THREE.InstancedMesh(labelGeometry,labelMaterial,capacity),kites=new THREE.InstancedMesh(kiteGeometry,kiteMaterial,capacity),objects=[body,labels,kites];
 body.name='gear_stall_body';labels.name='gear_stall_labels';kites.name='gear_stall_kites';body.castShadow=tier>=2;body.receiveShadow=true;
 for(const mesh of objects){mesh.userData.dyn=true;mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);game.scene.add(mesh);}
 const matrix=new THREE.Matrix4(),range2=(tier===0?150:250)**2;let nextUpdate=-Infinity,disposed=false,visible=0;
 // @frame
 function update(camX,camZ){
  const now=performance.now();if(disposed||now<nextUpdate)return;nextUpdate=now+500;visible=0;
  for(let i=0;i<stalls.length;i++){const stall=stalls[i],dx=camX-stall.x,dz=camZ-stall.z;if(dx*dx+dz*dz>range2)continue;
   matrix.makeRotationY(stall.yaw);matrix.setPosition(stall.x,game.surfaceY(stall.x,stall.z),stall.z);
   body.setMatrixAt(visible,matrix);labels.setMatrixAt(visible,matrix);kites.setMatrixAt(visible,matrix);offsets[visible]=2-variants.indexOf(stall.signKey);visible++;
  }
  body.count=labels.count=kites.count=visible;body.instanceMatrix.needsUpdate=labels.instanceMatrix.needsUpdate=kites.instanceMatrix.needsUpdate=true;labelGeometry.attributes.gearVariant.needsUpdate=true;
 }
 // @endframe
 const trianglesPerStall=(bodyGeometry.attributes.position.count+kiteGeometry.attributes.position.count)/3+2;
 return {update,stats:()=>({visible,drawCalls:visible?3:0,trianglesPerStall,tier}),dispose(){if(disposed)return;disposed=true;for(const mesh of objects){game.scene.remove(mesh);mesh.dispose();}bodyGeometry.dispose();kiteGeometry.dispose();labelGeometry.dispose();bodyMaterial.dispose();kiteMaterial.dispose();labelMaterial.dispose();stallLabelTexture.dispose();kiteClothTexture.dispose();}};
}
