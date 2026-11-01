import * as THREE from 'three';
import { faceAtlas, FACE_KEYS, installAtlas, loadBoardFonts } from './textures.js';
const geometries=new Map();
const PROFILE=[[0,0],[.0322,0],[.034,.0025],[.034,.0185],[.0318,.0215],[.029,.022],[0,.022]];
function geometry(tier) {
  const seg=tier>=2?24:tier===1?16:12;
  if(!geometries.has(seg))geometries.set(seg,{body:new THREE.LatheGeometry(PROFILE.map(p=>new THREE.Vector2(...p)),seg),face:new THREE.CircleGeometry(.029,seg).rotateX(-Math.PI/2)});
  return geometries.get(seg);
}
export async function createXqPieces({tier=1,labels='han',capacity=40,maxAnisotropy=1}={}) {
  await loadBoardFonts();
  const geo=geometry(tier),group=new THREE.Group(),bodyMat=new THREE.MeshStandardMaterial({color:'#C49A63',roughness:.72}),faceMat=new THREE.MeshStandardMaterial({map:faceAtlas(tier,labels),roughness:.78,polygonOffset:true,polygonOffsetFactor:-1});
  function filterFace(){faceMat.map.anisotropy=maxAnisotropy;faceMat.map.minFilter=THREE.LinearMipmapLinearFilter;faceMat.map.needsUpdate=true;}filterFace();
  const bodyGeo=geo.body.clone(),faceGeo=geo.face.clone(),cells=new THREE.InstancedBufferAttribute(new Float32Array(capacity*2),2),opacity=new THREE.InstancedBufferAttribute(new Float32Array(capacity).fill(1),1);faceGeo.setAttribute('atlasCell',cells);installAtlas(faceMat,4,4);
  for(const [geometry,material] of [[bodyGeo,bodyMat],[faceGeo,faceMat]]){geometry.setAttribute('pieceOpacity',opacity);const compile=material.onBeforeCompile;material.transparent=true;material.onBeforeCompile=s=>{compile(s);s.vertexShader='attribute float pieceOpacity; varying float vPieceOpacity;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPieceOpacity=pieceOpacity;');s.fragmentShader='varying float vPieceOpacity;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.a*=vPieceOpacity; if(diffuseColor.a<.001)discard;');};material.customProgramCacheKey=()=>geometry===bodyGeo?'xq-body-opacity':'xq-face-opacity';}
  const bodies=new THREE.InstancedMesh(bodyGeo,bodyMat,capacity),faces=new THREE.InstancedMesh(faceGeo,faceMat,capacity);bodies.count=faces.count=0;bodies.name='xq-bodies';faces.name='xq-faces';group.add(bodies,faces);
  bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);faces.instanceMatrix.setUsage(THREE.DynamicDrawUsage);bodies.frustumCulled=faces.frustumCulled=false;
  const kinds=Array(capacity).fill(null),sides=Array(capacity).fill(null),heights=new Float32Array(capacity).fill(.022),matrix=new THREE.Matrix4(),faceMatrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale3=new THREE.Vector3(),quat=new THREE.Quaternion(),euler=new THREE.Euler(),offset=new THREE.Vector3();
  let dirty=false,opacityDirty=false,night=false,nightValue=-1;
  function setKind(slot,kind,side) {
    kinds[slot]=kind;sides[slot]=side;
    const key=side==='red'?kind.toUpperCase():kind.toLowerCase(),i=Math.max(0,FACE_KEYS.indexOf(key));heights[slot]=key.toLowerCase()==='k'?.026:.022;
    bodies.count=faces.count=Math.max(bodies.count,slot+1);cells.setXY(slot,i%4,3-Math.floor(i/4));cells.needsUpdate=true;
  }
  // @frame
  function setPose(slot,x,y,z,rx,ry,rz,scale,visible) {
    position.set(x,y,z);euler.set(rx,ry,rz);quat.setFromEuler(euler);scale3.setScalar(visible?scale:0);scale3.y*=heights[slot]/.022;
    matrix.compose(position,quat,scale3);bodies.setMatrixAt(slot,matrix);
    offset.set(0,heights[slot]+.00015,0).applyQuaternion(quat).multiplyScalar(scale);position.add(offset);scale3.setScalar(visible?scale:0);
    faceMatrix.compose(position,quat,scale3);faces.setMatrixAt(slot,faceMatrix);dirty=true;
  }
  // @frame
  function commit() {if(dirty){bodies.instanceMatrix.needsUpdate=true;faces.instanceMatrix.needsUpdate=true;dirty=false;}if(opacityDirty){opacity.needsUpdate=true;opacityDirty=false;}}
  // Optional v1 extension: the host can fade one slot without changing other adapters.
  // @frame
  function setOpacity(slot,value){if(opacity.getX(slot)!==value){opacity.setX(slot,value);opacityDirty=true;}}
  function redraw(){faceMat.map=faceAtlas(tier,labels,night);filterFace();faceMat.emissiveMap=faceMat.map;faceMat.needsUpdate=true;}
  function setLabels(mode){labels=mode==='viet'?'viet':'han';for(let i=0;i<capacity;i++)if(kinds[i])setKind(i,kinds[i],sides[i]);redraw();}
  function setNight(u){const n=u>.5;if(n!==night){night=n;redraw();}if(Math.abs(u-nightValue)>.01){nightValue=u;faceMat.emissive.setHex(0xffffff);faceMat.emissiveMap=faceMat.map;faceMat.emissiveIntensity=night?.18*(u-.5)*2:0;bodyMat.emissive.setHex(0xc49a63);bodyMat.emissiveIntensity=night?.12*(u-.5)*2:0;}}
  for(let i=0;i<capacity;i++)setPose(i,0,0,0,0,0,0,1,false);commit();
  return {apiVersion:1,object3d:group,style:'disc',capacity,setKind,setPose,setOpacity,baseYaw:(_kind,side)=>labels==='han'&&side==='black'?Math.PI:0,heightOf:kind=>kind.toLowerCase()==='k'?.026:.022,radiusOf:()=>.034,commit,setLabels,setNight,
    dispose(){group.removeFromParent();bodies.dispose();faces.dispose();bodyGeo.dispose();faceGeo.dispose();bodyMat.dispose();faceMat.dispose();}};
}
