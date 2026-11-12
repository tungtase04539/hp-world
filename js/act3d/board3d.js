import * as THREE from 'three';
import { stoneTexture,foldTexture,markAtlas,MARK_KINDS,installAtlas } from './textures.js';
import { cellToLocal,cellMarkSize,capturedSlot } from './board-math.js';
import { ease,clamp01 } from './fx-timeline.js';
const stoneGeo=new THREE.PlaneGeometry(1.2,.95).rotateX(-Math.PI/2),quadGeo=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const foldGeo=new THREE.BoxGeometry(.33,.006,.66).translate(.165,.003,0);
for(let i=0;i<foldGeo.attributes.position.count;i++)foldGeo.attributes.uv.setXY(i,foldGeo.attributes.position.getX(i)/.33,(.33-foldGeo.attributes.position.getZ(i))/.66);
export function createBoard3D({tier,table,groundY=0,now=()=>performance.now(),reducedMotion=()=>false}) {
  const root=new THREE.Group();root.name='board3d_session';root.userData.dyn=true;root.position.set(table.x,groundY+table.topY+.001,table.z);
  const surface=new THREE.Group(),boardGroup=new THREE.Group();root.add(surface,boardGroup);
  const stoneMat=new THREE.MeshStandardMaterial({map:stoneTexture(tier),roughness:.95}),stone=new THREE.Mesh(stoneGeo,stoneMat);stone.receiveShadow=tier>=2;root.add(stone);
  const foldMat=new THREE.MeshStandardMaterial({map:foldTexture(tier),roughness:.66,side:THREE.DoubleSide,forceSinglePass:true}),foldGeometry=foldGeo.clone();
  foldGeometry.setAttribute('boardHalf',new THREE.InstancedBufferAttribute(new Float32Array([0,1]),1));
  foldMat.onBeforeCompile=s=>{s.vertexShader='attribute float boardHalf;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x=boardHalf<.5?.5-.5*uv.x:.5+.5*uv.x;if(boardHalf<.5)vMapUv.y=1.0-uv.y;\n#endif\n#ifdef USE_EMISSIVEMAP\nvEmissiveMapUv=vMapUv;\n#endif');};
  foldMat.customProgramCacheKey=()=> 'board-fold-halves';
  const fold=new THREE.InstancedMesh(foldGeometry,foldMat,2);fold.frustumCulled=false;fold.visible=false;fold.receiveShadow=tier>=2;surface.add(fold);
  const marksGeometry=quadGeo.clone(),markCells=new THREE.InstancedBufferAttribute(new Float32Array(128*2),2);marksGeometry.setAttribute('atlasCell',markCells);const alphaAttribute=new THREE.InstancedBufferAttribute(new Float32Array(128).fill(1),1);marksGeometry.setAttribute('markAlpha',alphaAttribute);
  const markMat=new THREE.MeshBasicMaterial({map:markAtlas(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});installAtlas(markMat,4,3);const atlasCompile=markMat.onBeforeCompile;markMat.onBeforeCompile=s=>{atlasCompile(s);s.vertexShader='attribute float markAlpha; varying float vMarkAlpha;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMarkAlpha=markAlpha;');s.fragmentShader='varying float vMarkAlpha;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.a*=vMarkAlpha;');};markMat.customProgramCacheKey=()=> 'board-marks-alpha';
  const marks=new THREE.InstancedMesh(marksGeometry,markMat,128);marks.frustumCulled=false;marks.renderOrder=2;marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);boardGroup.add(marks);
  const overlayGeo=quadGeo.clone(),overlayCells=new THREE.InstancedBufferAttribute(new Float32Array(2),2);overlayGeo.setAttribute('atlasCell',overlayCells);
  const overlayMat=markMat.clone();installAtlas(overlayMat,4,3);overlayMat.depthTest=false;overlayMat.opacity=.85;
  const overlay=new THREE.InstancedMesh(overlayGeo,overlayMat,1);overlay.frustumCulled=false;overlay.renderOrder=9;overlay.visible=false;boardGroup.add(overlay);
  // instcull owns static world instances; session slots are board-local and animate.
  for(const mesh of [fold,marks,overlay])mesh.userData.noCull=true;
  const position=new THREE.Vector3(),quat=new THREE.Quaternion(),euler=new THREE.Euler(),scale=new THREE.Vector3(),matrix=new THREE.Matrix4(),tmp={x:0,y:0,z:0};
  const poses=new Float32Array(128*9),base=new Float32Array(128*3),restAngles=new Float32Array(128*3),owned=new Uint8Array(128),alive=new Uint8Array(128),captured=new Uint8Array(128),meta=Array(128).fill(null),ids=new Map(),cellSlots=new Int16Array(128).fill(-1);
  const markPositions=new Float32Array(128*4),markKinds=new Int8Array(128),markSlots=new Int16Array(128).fill(-1),markOpacity=new Float32Array(128).fill(1),shadowWeight=new Float32Array(128).fill(1),originalStone=new THREE.Color(),originalBody=new Map(),muteGray=new THREE.Color(),tableMaterials=[stoneMat,foldMat],mutableMaterials=[stoneMat,foldMat];
  let pieceSet=null,grid=null,points=null,count=0,markCount=0,selected=-1,selectionAt=0,selectionFrom=0,wiggleSlot=-1,wiggleAt=0,night=false,nightU=-1,foldStart=-1,foldOpening=false,folded=false,dirty=true,marksDirty=true,muted=-1;
  let last=null,check=null,targets=[],focus=-1,checkScale=1,checkAlpha=1,effectCheck=-1,impactCell=-1,impactScale=1,impactAlpha=1,calmNear=-1,calmFar=-1,calmAlpha=1;
  originalStone.copy(stoneMat.color);
  const flyingSlots=new Int16Array(2).fill(-1),flyingParts=[],flyingMatrix=new THREE.Matrix4(),hiddenMatrix=new THREE.Matrix4().makeScale(0,0,0);
  function disposeFlying(){for(const part of flyingParts){part.mesh.removeFromParent();part.mesh.dispose();part.mesh.geometry.dispose();for(const mat of part.materials)mat.dispose();}flyingParts.length=0;flyingSlots.fill(-1);}
  function setupFlying(){
    const sources=[];pieceSet.object3d.traverse(o=>{if(o.isInstancedMesh)sources.push(o);});
    for(const source of sources){const geometry=new THREE.BufferGeometry(),attributes=[];geometry.setIndex(source.geometry.index);geometry.groups=source.geometry.groups;
      for(const [name,attribute] of Object.entries(source.geometry.attributes)){if(attribute.isInstancedBufferAttribute){const copy=new THREE.InstancedBufferAttribute(new attribute.array.constructor(2*attribute.itemSize),attribute.itemSize,attribute.normalized);geometry.setAttribute(name,copy);attributes.push({source:attribute,copy});}else geometry.setAttribute(name,attribute);}
      const originals=Array.isArray(source.material)?source.material:[source.material],materials=originals.map(original=>{const mat=original.clone();mat.onBeforeCompile=original.onBeforeCompile;mat.customProgramCacheKey=original.customProgramCacheKey;mat.depthWrite=false;mat.transparent=true;return mat;}),mesh=new THREE.InstancedMesh(geometry,Array.isArray(source.material)?materials:materials[0],2);mesh.name='board-flying-'+source.name;mesh.renderOrder=6;mesh.visible=false;mesh.frustumCulled=false;mesh.userData.noCull=true;mesh.matrixAutoUpdate=false;mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(6).fill(1),3);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);for(let i=0;i<2;i++)mesh.setMatrixAt(i,hiddenMatrix);source.parent.add(mesh);const shared=source.userData.chessOutline?flyingParts.find(p=>p.source.name===source.userData.chessOutline):null;
      if(shared){mesh.instanceMatrix=shared.mesh.instanceMatrix;mesh.instanceColor=shared.mesh.instanceColor;mesh.onBeforeRender=source.onBeforeRender;mesh.renderOrder=5;}
      flyingParts.push({source,mesh,attributes,originals,materials,shared});
    }
  }
  // @frame
  function fly(slot,on){let index=-1;for(let i=0;i<2;i++)if(flyingSlots[i]===slot)index=i;if(on){if(index<0)for(let i=0;i<2;i++)if(flyingSlots[i]<0){index=i;break;}if(index>=0)flyingSlots[index]=slot;}else if(index>=0){flyingSlots[index]=-1;for(let i=0;i<flyingParts.length;i++){const part=flyingParts[i];part.mesh.setMatrixAt(index,hiddenMatrix);part.mesh.instanceMatrix.needsUpdate=true;}}for(let i=0;i<flyingParts.length;i++)flyingParts[i].mesh.visible=flyingSlots[0]>=0||flyingSlots[1]>=0;}
  // @frame
  function resetFlying(){for(let i=0;i<2;i++)if(flyingSlots[i]>=0)fly(flyingSlots[i],false);}
  // @frame
  function flyingPose(slot){
    let index=-1;for(let i=0;i<2;i++)if(flyingSlots[i]===slot)index=i;if(index<0)return;
    for(let i=0;i<flyingParts.length;i++){
      const part=flyingParts[i];part.mesh.matrix.copy(part.source.matrix);
      // The body already copied this live stream before hiding its seat instance.
      if(!part.shared){
        part.source.getMatrixAt(slot,flyingMatrix);part.mesh.setMatrixAt(index,flyingMatrix);part.mesh.instanceMatrix.needsUpdate=true;part.source.setMatrixAt(slot,hiddenMatrix);
        if(part.source.instanceColor){part.mesh.instanceColor.copyAt(index,part.source.instanceColor,slot);part.mesh.instanceColor.needsUpdate=true;}
        for(let j=0;j<part.attributes.length;j++){const attr=part.attributes[j];attr.copy.copyAt(index,attr.source,slot);attr.copy.needsUpdate=true;}
      }
      for(let j=0;j<part.materials.length;j++){const mat=part.materials[j],source=part.originals[j];mat.map=source.map;mat.color.copy(source.color);if(mat.emissive){mat.emissive.copy(source.emissive);mat.emissiveMap=source.emissiveMap;mat.emissiveIntensity=source.emissiveIntensity;}}
    }
  }
  function muteTexture(mat){if(mat.userData.boardMute)return;const uniform={value:0},compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();mat.userData.boardMute=uniform;mat.onBeforeCompile=s=>{compile(s);s.uniforms.boardMute=uniform;s.fragmentShader='uniform float boardMute;\n'+s.fragmentShader;if(mat.map)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat boardGray=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))*.9;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(boardGray),boardMute);');s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\ntotalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(dot(totalEmissiveRadiance,vec3(.2126,.7152,.0722))*.9),boardMute);');};mat.customProgramCacheKey=()=>key+':board-mute';mat.needsUpdate=true;}
  function bind(game){disposeFlying();muted=-1;pieceSet=game.pieceSet;grid=game.grid;mutableMaterials.length=2;originalBody.clear();pieceSet.object3d.traverse(o=>{if(o.isInstancedMesh)o.userData.noCull=true;if(o.material?.color)mutableMaterials.push(o.material);});for(const mat of mutableMaterials){originalBody.set(mat,mat.color.clone());muteTexture(mat);}setupFlying();boardGroup.add(pieceSet.object3d);points=new Float32Array(grid.files*grid.ranks*2);for(let c=0;c<grid.files*grid.ranks;c++){cellToLocal(grid,c,0,tmp);points[c*2]=tmp.x;points[c*2+1]=tmp.z;}switchSurface(grid.surface);markMat.map=overlayMat.map=markAtlas(night,pieceSet.style==='disc');}
  function switchSurface(kind){if(kind!=='fold'&&!folded){fold.visible=false;return;}foldOpening=kind==='fold';foldStart=now();folded=foldOpening;fold.visible=true;foldMat.transparent=!!reducedMotion();foldMat.opacity=1;foldMat.needsUpdate=true;boardGroup.position.y=foldOpening?.006:0;}
  function orientation(angle){boardGroup.rotation.y=surface.rotation.y=angle;}
  function setPieces(pieces){
    const old=new Map(ids);ids.clear();alive.fill(0);captured.fill(0);owned.fill(0);restAngles.fill(0);cellSlots.fill(-1);count=0;
    for(const p of pieces){let slot=old.get(p.id);if(slot==null||alive[slot]){slot=0;while(alive[slot]||[...old.values()].includes(slot)&&pieces.some(q=>q.id!==p.id&&old.get(q.id)===slot))slot++;}
      if(slot>=Math.min(128,pieceSet.capacity))continue;ids.set(p.id,slot);meta[slot]=p;alive[slot]=1;count=Math.max(count,slot+1);cellSlots[p.cell]=slot;pieceSet.setKind(slot,p.kind,p.side);base[slot*3]=points[p.cell*2];base[slot*3+1]=0;base[slot*3+2]=points[p.cell*2+1];
    }
    selected=-1;marksDirty=dirty=true;
    for(let i=0;i<pieceSet.capacity;i++)if(!alive[i])pieceSet.setPose(i,0,0,0,0,0,0,0,false);
    rebuildMarks();
  }
  function slot(id){return ids.get(id)??-1;}
  function point(cell,out){out.x=points[cell*2]||0;out.y=0;out.z=points[cell*2+1]||0;return out;}
  function finishMove(id,to){const i=slot(id);if(i<0)return;const old=meta[i];cellSlots[old.cell]=-1;meta[i]={...old,cell:to};cellSlots[to]=i;base[i*3]=points[to*2];base[i*3+2]=points[to*2+1];owned[i]=0;dirty=marksDirty=true;}
  function promote(id,kind){const i=slot(id);if(i<0)return;meta[i]={...meta[i],kind};pieceSet.setKind(i,kind,meta[i].side);}
  function capturedPlace(id,capturerSide,out){const i=slot(id);let n=0;for(let k=0;k<count;k++)if(captured[k]&&meta[k]?.side===meta[i]?.side)n++;return capturedSlot(n,capturerSide,out,grid);}
  let gameNearSide=null;
  function setNearSide(fn){gameNearSide=fn;}
  function captureEnd(id,x,z,rx=0,ry=0,rz=0,y=0){const i=slot(id);if(i<0)return;cellSlots[meta[i].cell]=-1;captured[i]=1;owned[i]=0;base[i*3]=x;base[i*3+1]=y;base[i*3+2]=z;restAngles[i*3]=rx;restAngles[i*3+1]=ry;restAngles[i*3+2]=rz;marksDirty=dirty=true;}
  function select(cell){const i=cell<0?-1:cellSlots[cell];if(selected===i)return;selected=i;selectionAt=now();selectionFrom=0;dirty=true;rebuildMarks();}
  function wiggle(cell){wiggleSlot=cellSlots[cell];wiggleAt=now();dirty=true;}
  function updateMarks(snapshot,legal=[],cursor=-1){last=snapshot.last;check=snapshot.check;targets=legal;focus=cursor;rebuildMarks();}
  function addMark(kind,x,z,size){if(markCount>=128)return;const i=markCount++;markPositions[i*4]=x;markPositions[i*4+1]=.0012;markPositions[i*4+2]=z;markPositions[i*4+3]=size;markKinds[i]=MARK_KINDS.indexOf(kind);markOpacity[i]=1;markSlots[i]=-1;}
  function cellMark(kind,cell,size){if(cell>=0&&cell<grid.files*grid.ranks){const slot=cellSlots[cell],occupied=slot>=0&&(kind==='select'||kind==='capture'||kind==='check'||kind==='calm'||kind==='last-to');addMark(kind,points[cell*2],points[cell*2+1],size??cellMarkSize(grid.pitchM,occupied?pieceSet.radiusOf(meta[slot].kind):0)*(kind==='check'?checkScale:1));}}
  function rebuildMarks(){
    if(!grid)return;markCount=0;
    for(let i=0;i<count;i++)if(alive[i]){addMark('shadow',base[i*3],base[i*3+2],pieceSet.radiusOf(meta[i].kind)*2.4);markSlots[markCount-1]=i;const cell=meta[i].cell;shadowWeight[markCount-1]=grid.kind==='squares'&&!captured[i]&&(cell%grid.files+Math.floor(cell/grid.files))%2===1?.6:1;}
    if(last){cellMark(grid.kind==='squares'?'last-square':'last-from',last.from);cellMark(grid.kind==='squares'?'to-square':'last-to',last.to);}
    for(const target of targets)cellMark(target.capture?'capture':'legal',target.capture?target.captureCell??target.to:target.to);
    if(selected>=0)cellMark('select',meta[selected].cell);
    if(effectCheck>=0||check){cellMark('check',effectCheck>=0?effectCheck:check.kingCell);markOpacity[markCount-1]=checkAlpha;}
    if(focus>=0)cellMark('cursor',focus);if(calmNear>=0){cellMark('calm',calmNear);markOpacity[markCount-1]=calmAlpha;}if(calmFar>=0){cellMark('calm',calmFar);markOpacity[markCount-1]=calmAlpha;}
    if(impactCell>=0){cellMark('impact',impactCell,grid.pitchM*impactScale);markOpacity[markCount-1]=impactAlpha;}
    marks.count=markCount;marksDirty=true;
  }
  function checkRing(scale,cell=effectCheck,alpha=checkAlpha){if(checkScale!==scale||effectCheck!==cell||checkAlpha!==alpha){checkScale=scale;effectCheck=cell;checkAlpha=alpha;rebuildMarks();}}
  function impact(cell,scale,alpha=1){if(impactCell===cell&&impactScale===scale&&impactAlpha===alpha)return;impactCell=cell;impactScale=scale;impactAlpha=alpha;rebuildMarks();}
  function calm(near,far,alpha=1){if(calmNear===near&&calmFar===far&&calmAlpha===alpha)return;calmNear=near;calmFar=far;calmAlpha=alpha;rebuildMarks();}
  // @frame
  function pose(i,x,y,z,rx,ry,rz,s,visible) {
    const j=i*9;poses[j]=x;poses[j+1]=y;poses[j+2]=z;poses[j+3]=rx;poses[j+4]=ry;poses[j+5]=rz;poses[j+6]=s;poses[j+7]=visible?1:0;
    pieceSet.setPose(i,x,y,z,rx,ry+(meta[i]?pieceSet.baseYaw(meta[i].kind,meta[i].side):0),rz,s,visible);
    flyingPose(i);
  }
  function ghost(source){if(!pieceSet.setOpacity||count>=pieceSet.capacity||source<0)return -1;const p=meta[source];meta[count]=p;pieceSet.setKind(count,p.kind,p.side);return count;}
  function opacity(slot,value){if(slot>=0)pieceSet.setOpacity?.(slot,value);}
  function restoreOpacity(){if(pieceSet?.setOpacity)for(let i=0;i<pieceSet.capacity;i++)pieceSet.setOpacity(i,1);}
  // @frame
  function step(t,foldTime=null) {
    if(!pieceSet)return;
    for(let i=0;i<count;i++)if(alive[i]&&!owned[i]){
      let y=base[i*3+1],rz=0,s=1;
      let alpha=1;
      if(i===selected&&!reducedMotion())y+=.012*ease('lift',(t-selectionAt)/120);
      if(i===wiggleSlot){const u=(t-wiggleAt)/(reducedMotion()?150:260);if(u<1){if(reducedMotion())alpha=1-.75*Math.sin(u*Math.PI);else rz=Math.sin(u*Math.PI*4)*7*Math.PI/180*(1-u);}else wiggleSlot=-1;}
      opacity(i,alpha);
      pose(i,base[i*3],y,base[i*3+2],restAngles[i*3],restAngles[i*3+1],restAngles[i*3+2]+rz,s,true);
    }
    if(foldStart>=0){const p=clamp01((foldTime??(t-foldStart))/(reducedMotion()?150:foldOpening?400:300)),a=reducedMotion()?0:(foldOpening?1-ease('slide',p):ease('slide',p))*Math.PI/2;
      for(let i=0;i<2;i++){position.set(0,0,0);euler.set(0,i===0?Math.PI:0,a);quat.setFromEuler(euler);scale.set(1,1,1);matrix.compose(position,quat,scale);fold.setMatrixAt(i,matrix);}fold.instanceMatrix.needsUpdate=true;const placement=foldOpening?p:1-p;fold.position.z=(gameNearSide?.()==='dark'?-1:1)*(reducedMotion()?0:.14*(1-placement)*(1-placement)*(1-placement)-.06*Math.sin(Math.PI*placement));if(reducedMotion())foldMat.opacity=foldOpening?p:1-p;pieceSet.object3d.visible=p>=1;
      if(p===1){fold.visible=foldOpening;}
    }
    for(let i=0;i<markCount;i++){const slot=markSlots[i];if(slot<0)continue;const j=i*4,k=slot*9,alpha=Math.max(.15,1-poses[k+1]/.15)*shadowWeight[i];if(markPositions[j]!==poses[k]||markPositions[j+2]!==poses[k+2]||markOpacity[i]!==alpha){markPositions[j]=poses[k];markPositions[j+2]=poses[k+2];markOpacity[i]=alpha;marksDirty=true;}}
    if(marksDirty){for(let i=0;i<markCount;i++){const j=i*4;position.set(markPositions[j],markPositions[j+1],markPositions[j+2]);quat.identity();scale.set(markPositions[j+3],1,markPositions[j+3]);matrix.compose(position,quat,scale);marks.setMatrixAt(i,matrix);markCells.setXY(i,markKinds[i]%4,2-Math.floor(markKinds[i]/4));alphaAttribute.setX(i,markOpacity[i]);}markCells.needsUpdate=true;alphaAttribute.needsUpdate=true;marks.instanceMatrix.needsUpdate=true;marksDirty=false;}
    overlay.visible=selected>=0&&pieceSet.style==='standing';
    if(overlay.visible){position.set(base[selected*3],.002,base[selected*3+2]);quat.identity();scale.set(grid.pitchM*.96,1,grid.pitchM*.96);matrix.compose(position,quat,scale);overlay.setMatrixAt(0,matrix);overlayCells.setXY(0,0,2);overlayCells.needsUpdate=true;overlay.instanceMatrix.needsUpdate=true;}
    pieceSet.commit();root.updateMatrixWorld(true);dirty=false;
  }
  function setNight(u){
    pieceSet?.setNight?.(u);const n=u>.5;if(n!==night){night=n;markMat.map=overlayMat.map=markAtlas(n,pieceSet?.style==='disc');markMat.needsUpdate=overlayMat.needsUpdate=true;}
    if(Math.abs(u-nightU)>.01){nightU=u;for(const mat of tableMaterials){mat.emissiveMap=mat.map;mat.emissive.setHex(0xffffff);mat.emissiveIntensity=n?Math.min(.18,(u-.5)*.36):0;mat.needsUpdate=true;}}
  }
  // @frame
  function mute(amount){if(!pieceSet||muted===amount)return;muted=amount;for(let i=0;i<mutableMaterials.length;i++){const mat=mutableMaterials[i],col=originalBody.get(mat),v=col.r*.2126+col.g*.7152+col.b*.0722;muteGray.setRGB(v*.9,v*.9,v*.9);mat.color.copy(col);if(mat.userData.boardMute)mat.userData.boardMute.value=amount*.65;if(!mat.map)mat.color.lerp(muteGray,amount*.65);}}
  function dispose(){disposeFlying();root.removeFromParent();marks.dispose();overlay.dispose();fold.dispose();marksGeometry.dispose();overlayGeo.dispose();foldGeometry.dispose();stoneMat.dispose();foldMat.dispose();markMat.dispose();overlayMat.dispose();}
  return {apiVersion:1,root,boardGroup,stone,fold,bind,setPieces,slot,point,finishMove,promote,capturedPlace,captureEnd,setNearSide,orientation,select,wiggle,updateMarks,checkRing,impact,calm,pose,ghost,opacity,restoreOpacity,step,setNight,mute,dispose,
    fly,resetFlying,poses,base,owned,alive,meta,cellSlots,get pieceSet(){return pieceSet;},get grid(){return grid;},get selected(){return selected;},get foldStart(){return foldStart;},get surfaceY(){return root.position.y+boardGroup.position.y;},get count(){return count;}};
}
