import * as THREE from 'three';
import LOP_IMPORT from '../../../content/nq/rooms/lop_hoc.json' with {type:'json'};
import {contentTable,contentText,uiFormat,setUiText} from '../../shared/ui_text.js';
import {assertCell} from '../contract.js';
import {createNamesakePanel} from '../tex/namesake_panel.js';
import {buildCellGroup,canvasTexture,checkTier,createTracker,instanced,measure,mergeParts,rectMatrix} from '../kit.js';
import {createClassroomAudio} from '../tex/classroom_audio.js';
import {createBlackboard as createChalk} from '../tex/blackboard.js';
import {createClassroomAtlas,atlasFaces,CLASSROOM_ATLAS_KEYS,CLASSROOM_ATLAS_REGIONS} from '../tex/classroom_atlas.js';

const LOP=contentTable(LOP_IMPORT,'content/nq/rooms/lop_hoc.json');
const DEG=Math.PI/180;

function twoSeatDesks(rects) {
  return rects.flatMap(rect => {
    // The 1.30 m layout already seats two. A 2.30 m solid serves four
    // positions on one bench, with two desks and a 4 cm gap between them.
    if (rect.w <= 1.3) return [rect];
    const width = (rect.w - .04) / 2;
    const base = rectMatrix(rect);
    return [0, rect.w - width].map(x => {
      const local = new THREE.Matrix4().makeScale(width / rect.w, 1, 1);
      return base.clone().multiply(local.setPosition(x, 0, 0));
    });
  });
}

export function makeClassroom(cfg) {
const CELL=assertCell(cfg.cell),CELL_ID=cfg.id;
if(CELL.id!==CELL_ID||!Object.isFrozen(CELL))throw new TypeError('nq_classroom_config');
const CLASSROOM_ACTIONS=Object.freeze(['class_step','class_switch','class_window','class_door','class_tv','class_clock','class_mic','class_drink','class_shelf']);
function cellData(){return CELL;}
const partsAt=(key,tier)=>CELL.parts[key].filter(p=>tier>=(p.minTier??0)&&tier<=(p.maxTier??3));

function chalkFace(texture,{tier,tracker}) {
  const r=CELL.rects.find(r=>r.key==='blackboard'),p=CELL.parts.blackboard.find(p=>p.m==='matte');
  const batch=mergeParts([{...p,p:[p.p[0],p.p[1],p.p[2]+.03]}],CELL.palette,{tier,tracker,transforms:[r]});
  const mesh=batch.children[0],geometry=mesh.geometry,normal=geometry.attributes.normal,indices=[];
  for(let i=0;i<normal.count;i++)if(normal.getZ(i)>.99)indices.push(i);
  for(const [key,attr] of Object.entries(geometry.attributes)){
    const array=new attr.array.constructor(indices.length*attr.itemSize);
    for(let i=0;i<indices.length;i++)array.set(attr.array.subarray(indices[i]*attr.itemSize,(indices[i]+1)*attr.itemSize),i*attr.itemSize);
    geometry.setAttribute(key,new THREE.BufferAttribute(array,attr.itemSize));
  }
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  mesh.material=tracker.own(new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));mesh.userData.nqChalk=true;return mesh;
}
function inkFaces() {
  const faces=[
    {key:'portrait',p:[4,2.755,.091],s:[.40,.55,.005]},
    {key:'teach',p:[3,2.65,.096],s:[.63,.26,.005]},
    {key:'learn',p:[5.3,2.65,.096],s:[.73,.26,.005]},
    {key:'clock',p:[4,2.28,.111],s:[.26,.26,.005]},
    {key:'tv',p:[1.9,1.65,.105],s:[1.31,.71,.005]},
    {key:'number',p:[7.195,2.99,2.1],s:[.30,.15,.005],ry:-90},
    {key:'number',p:[7.405,2.99,2.1],s:[.30,.15,.005],ry:90},
    {key:'corner',p:[.70,1.90,7.449],s:[.80,.80,.005],side:-1},
    {key:'round_clock',p:[6.65,2.40,7.465],s:[.27,.27,.005],side:-1},
    {key:'memory',p:[5.92,.58,6.33],s:[.21,.14,.005],ry:90}
  ];
  for(const frame of CELL.galleryFrames)faces.push({key:frame.key,p:frame.p,s:frame.s,side:-1});
  for(const r of CELL.rects.filter(r=>r.prop==='desk'||r.prop==='bench')){
    const windowEnd=r.x<2,bench=r.prop==='bench';
    // Mount the mark on the desk end apron or the recessed bench support.
    const inset = bench ? .0675 * r.w / 2.3 : 0;
    faces.push({key:'stencil',p:[windowEnd?r.x+inset:r.x+r.w-inset,bench ? .27 : .69,r.z+r.d/2],s:[.20,.08,.002],ry:windowEnd?-90:90});
  }
  return faces;
}
function buildCell({tier=1,chalk,lang='vi',now=Date.now,storage,doc=globalThis.document,win=globalThis.window}={}) {
  checkTier(tier);contentText(LOP,'header',lang);
  if(chalk!==undefined&&(!chalk?.texture?.isTexture||typeof chalk.update!=='function'))throw new TypeError('nq_chalk_required');
  const tracker=createTracker(),group=new THREE.Group();group.name=CELL_ID;
  const instances=new Set(['desk','bench','fan','door_leaf']);
  let base,writing,atlas,panel,audio,disposed=false,dialog=null;
  let store=storage;if(store===undefined){try{store=globalThis.localStorage;}catch{store=null;}}
  let memoryDay=null,lastBell=-Infinity,elapsed=0,fanAngle=0,doorAngle=0,doorTarget=0,propSeconds=0,wiping=0;
  let renderCamera=null,viewActor=null,viewAt=null;
  const viewTarget=new THREE.Vector3(3.7,1.35,7.1);
  const state={platformView:false,fans:false,lights:false,windows:[false,false],door:false,tv:false,memory:false};
  const windowAngles=new Float64Array(2),windowTargets=new Float64Array(2);
  const lightBaselines=new WeakMap(),dummy=new THREE.Object3D(),matrix=new THREE.Matrix4();
  const fanSpots=CELL.rects.filter(r=>r.prop==='fan').map(r=>[r.x+.6,2.96,r.z+.6]);
  let lastDaylight=-1,lastLighting=null;
  let fanMeshes=[],louvreMeshes=[],doorMeshes=[],tubeMaterials=[],cup,duster,propAnchor=null;
  let noteDeadline=0,noteHover=false;const notePointers=new Set(),noteOff=[];
  function closeDialog(){for(const off of noteOff.splice(0))off();dialog?.remove();dialog=null;notePointers.clear();noteHover=false;}
  function showText(t){
    if(disposed)return;closeDialog();dialog=doc.createElement('section');dialog.dataset.nqClassroom='1';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
    Object.assign(dialog.style,{position:'fixed',zIndex:'1460',left:'50%',bottom:'18%',transform:'translateX(-50%)',width:'min(520px,85vw)',padding:'20px',background:'#f2e5ca',color:'#302a23',border:'2px solid #94734c',borderRadius:'12px',font:'18px "Be Vietnam Pro",sans-serif'});
    const p=doc.createElement('p');setUiText(p,t);const b=doc.createElement('button');b.type='button';b.className='nqDialogClose';b.style.minWidth='44px';b.style.minHeight='44px';setUiText(b,contentText(LOP.strings,'close',lang));b.onclick=closeDialog;dialog.append(p,b);doc.body.append(dialog);
    noteDeadline=now()+4000;
    const listen=(target,type,fn)=>{target?.addEventListener?.(type,fn);noteOff.push(()=>target?.removeEventListener?.(type,fn));};
    listen(dialog,'pointerenter',()=>{noteHover=true;});
    listen(dialog,'pointerleave',()=>{noteHover=false;noteDeadline=now()+4000;});
    listen(dialog,'pointerdown',event=>{notePointers.add(event.pointerId);});
    const release=event=>{if(notePointers.delete(event.pointerId))noteDeadline=now()+4000;};
    for(const target of [dialog,win])for(const type of ['pointerup','pointercancel'])listen(target,type,release);
    noteOff.push(()=>{b.onclick=null;});
  }
  // The controller yields Esc to this room even when it was built by changeCell.
  const handlesEscape=()=>state.tv||dialog!==null;
  function keydown(e){if(e.key==='Escape'&&(state.tv||dialog)){e.preventDefault?.();e.stopImmediatePropagation?.();if(state.tv){state.tv=false;atlas.setTv(false);}closeDialog();}}
  function setInstances(meshes,positions,angle,axis='y') {
    for(let i=0;i<positions.length;i++){
      dummy.position.set(...positions[i]);dummy.rotation.set(axis==='x'?angle:0,axis==='y'?angle:0,axis==='z'?angle:0);dummy.scale.set(1,1,1);dummy.updateMatrix();
      for(const mesh of meshes)mesh.setMatrixAt(i,dummy.matrix);
    }
    for(const mesh of meshes)mesh.instanceMatrix.needsUpdate=true;
  }
  function louvres(){
    for(let i=0;i<CELL.louvres.length;i++){
      const p=CELL.louvres[i];dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,0,(28-windowAngles[p.window]*80)*DEG);dummy.scale.set(1,1,1);dummy.updateMatrix();
      for(const mesh of louvreMeshes)mesh.setMatrixAt(i,dummy.matrix);
    }
    for(const mesh of louvreMeshes)mesh.instanceMatrix.needsUpdate=true;
  }
  function doors(){
    for(let i=0;i<2;i++){
      dummy.position.set(7.32,0,i?3.2:1);dummy.rotation.set(0,i?Math.PI-doorAngle:doorAngle,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
      for(const mesh of doorMeshes)mesh.setMatrixAt(i,dummy.matrix);
    }
    for(const mesh of doorMeshes)mesh.instanceMatrix.needsUpdate=true;
  }
  function handProp(kind,seconds){
    cup.visible=kind==='cup';duster.visible=kind==='duster';propSeconds=seconds;wiping=kind==='duster'?seconds:0;
    const actor=group.parent?.children.find(o=>o.name==='nq-player');
    propAnchor=null;
    actor?.traverse(o=>{if(!propAnchor&&/^(?:mixamorig)?(?:RightHand|hand_r|r_hand)$/i.test(o.name))propAnchor=o;});
    // Procedural and N1 actors both keep the prop in their right-hand space.
    const parent=propAnchor??actor??group;parent.add(cup,duster);
    cup.position.set(.27,propAnchor?0:1.08,.19);duster.position.set(.27,propAnchor?0:1.08,.19);
    if(propAnchor){cup.position.set(0,.025,.025);duster.position.set(0,.025,.025);}
  }
  function handleAction(point){
    if(disposed)throw new Error('nq_cell_disposed');
    const act=typeof point==='string'?point:point.act,o=point.o??{};
    if(!CLASSROOM_ACTIONS.includes(act))throw new TypeError('nq_classroom_action');
    if(act==='class_switch'){
      const target=o.target;if(!['fans','lights'].includes(target))throw new TypeError('nq_classroom_switch');
      state[target]=!state[target];if(target==='fans')audio.setFans(state.fans);else audio.play('switch');showText(contentText(LOP.strings,target+(state[target]?'_on':'_off'),lang));
    }else if(act==='class_window'){
      const index=o.window;if(index!==0&&index!==1)throw new TypeError('nq_classroom_window');state.windows[index]=!state.windows[index];windowTargets[index]=state.windows[index]?1:0;showText(contentText(LOP.strings,state.windows[index]?'window_open':'window_closed',lang));
    }else if(act==='class_door'){state.door=!state.door;audio.play('door');doorTarget=state.door?100*DEG:0;showText(contentText(LOP.strings,state.door?'door_open':'door_closed',lang));
    }else if(act==='class_tv'){state.tv=!state.tv;atlas.setTv(state.tv);closeDialog();
    }else if(act==='class_clock'){const date=new Date(now()+7*3600000),time=String(date.getUTCHours()).padStart(2,'0')+':'+String(date.getUTCMinutes()).padStart(2,'0');showText(uiFormat(contentText(LOP.strings,'clock_time',lang),{time}));
    }else if(act==='class_mic'){
      if(now()-lastBell<30000){showText(contentText(LOP.strings,'mic_wait',lang));return {bell:false};}lastBell=now();showText(contentText(LOP.strings,'mic_ready',lang));return {bell:true};
    }else if(act==='class_drink'){handProp('cup',2.4);audio.play('water');showText(contentText(LOP.strings,'drink_done',lang));
    }else if(act==='class_shelf'){
      const day=new Date(now()+7*3600000).toISOString().slice(0,10);let saved=memoryDay;
      try{saved=store?.getItem(cfg.memoryKey)??saved;}catch{store=null;}
      if(saved===day){showText(contentText(LOP.strings,'memory_done',lang));return {collected:false};}
      memoryDay=day;try{store?.setItem(cfg.memoryKey,day);}catch{store=null;}
      state.memory=true;audio.play('shelf');showText(contentText(LOP.strings,'memory_found',lang));
      const card=doc.createElement('canvas');card.width=384;card.height=256;card.style.width='min(100%,384px)';card.style.display='block';card.style.margin='12px auto';atlas.drawMemory(card.getContext('2d'),card.width,card.height);dialog?.prepend?.(card);return {collected:true};
    }else if(act==='class_step'){state.platformView=!state.platformView;viewAt={x:point.x,z:point.z};viewActor=group.parent?.children.find(o=>o.name==='nq-player')??null;closeDialog();}
    return {ok:true};
  }
  try {
    const fixed=CELL.rects.filter(r=>!instances.has(r.prop)&&!['ceiling','dispenser'].includes(r.prop));
    // All static props are batched by material class. Shell is independently faded by the cutaway camera.
    const shell=fixed.filter(r=>r.prop==='enclosure'),props=fixed.filter(r=>r.prop!=='enclosure');
    const tierParts=Object.fromEntries(Object.keys(CELL.parts).map(key=>[key,partsAt(key,tier)]));
    base=buildCellGroup({...CELL,parts:tierParts,rects:props},{tier});group.add(base.group);
    const shellBatch=mergeParts(partsAt('enclosure',tier),CELL.palette,{tier,tracker,transforms:shell});
    shellBatch.traverse(o=>{if(o.isMesh)o.userData.nqCutaway=true;});group.add(shellBatch);
    // A down-facing Lambert/Standard ceiling receives the green hemisphere ground
    // colour, not the warm sky. Bake neutral diffuse bounce into this surface only;
    // the walls/floor keep their existing lighting and the tile grid keeps its ink.
    const ceiling=mergeParts(partsAt('ceiling',tier).map(p=>({...p,m:'emissive'})),CELL.palette,{tier,tracker});
    ceiling.userData.nqCeiling=true;ceiling.traverse(o=>{if(o.isMesh){o.userData.nqCutaway=true;o.material.reflectivity=0;}});group.add(ceiling);
    // Keep the opaque white/black appliance out of the battens' switched material.
    const dispenser=mergeParts(partsAt('dispenser',tier).map(p=>({...p,m:'emissive'})),CELL.palette,{tier,tracker,transforms:CELL.rects.filter(r=>r.prop==='dispenser')});
    dispenser.userData.nqPart='dispenser';dispenser.traverse(o=>{if(o.isMesh)o.material.reflectivity=0;});group.add(dispenser);
    for(const key of ['desk','bench','fan']){
      const rects=CELL.rects.filter(r=>r.prop===key),transforms=key==='desk'?twoSeatDesks(rects):rects;
      const batch=instanced(partsAt(key,tier),CELL.palette,{tier,tracker,transforms});batch.userData.nqPart=key;
      if(key==='desk'||key==='bench')batch.traverse(o=>{if(o.material?.isMeshStandardMaterial){o.material.roughness=.22;o.material.envMapIntensity=.55;}});
      group.add(batch);
    }
    const fans=instanced(partsAt('fan_blades',tier),CELL.palette,{tier,tracker,transforms:fanSpots.map(()=>matrix)});fans.userData.nqPart='fan_blades';fanMeshes=fans.children.slice();for(const m of fanMeshes)m.frustumCulled=false;group.add(fans);setInstances(fanMeshes,fanSpots,0);
    const slats=instanced(partsAt('louvre_leaf',tier),CELL.palette,{tier,tracker,transforms:CELL.louvres.map(()=>matrix)});slats.userData.nqPart='louvre_leaves';louvreMeshes=slats.children.slice();for(const m of louvreMeshes)m.frustumCulled=false;group.add(slats);louvres();
    // Centre thickness on the hinge; rotate the opposite leaf instead of unsupported negative instance scale.
    const doorParts=partsAt('door_leaf',tier).map(p=>({...p,p:[p.p[0]-.1,p.p[1],p.p[2]]}));
    const leaves=instanced(doorParts,CELL.palette,{tier,tracker,transforms:[matrix,matrix]});leaves.userData.nqPart='door_leaves';doorMeshes=leaves.children.slice();for(const m of doorMeshes)m.frustumCulled=false;group.add(leaves);doors();
    const tiles=canvasTexture({width:128,height:128,tracker,draw:ctx=>{
      ctx.fillStyle=CELL.palette.floor;ctx.fillRect(0,0,128,128);ctx.fillStyle=CELL.palette.grout;ctx.fillRect(0,0,128,1.5);ctx.fillRect(0,0,1.5,128);
      ctx.fillStyle='rgba(255,255,255,.06)';for(let i=0;i<120;i++)ctx.fillRect(i*37%128,i*71%128,2,1);
    }});tiles.wrapS=tiles.wrapT=THREE.RepeatWrapping;tiles.repeat.set(CELL.W/.6,CELL.D/.6);
    base.group.traverse(o=>{if(o.isMesh&&o.material.userData.nqMaterialClass==='floor'){o.material.map=tiles;o.material.needsUpdate=true;
      const {position,normal,uv}=o.geometry.attributes;
      for(let i=0;i<position.count;i++){uv.setXY(i,(Math.abs(normal.getX(i))>.9?position.getZ(i):position.getX(i))/CELL.W,(Math.abs(normal.getY(i))>.9?position.getZ(i):position.getY(i))/CELL.D);}}if(o.material?.userData.nqMaterialClass==='emissive')tubeMaterials.push(o.material);});
    // NQENTER1: ordinary rooms share the same furniture/actions with generic ink.
    writing=chalk??(cfg.createChalk??createChalk)({tier,lang});group.add(chalkFace(writing.texture,{tier,tracker}));
    atlas=(cfg.createAtlas??createClassroomAtlas)({tier,tracker,lang,now,isDisposed:()=>disposed,room:{card:cfg.card?.node,cardDecor:cfg.card?.decor,number:cfg.number,stencil:cfg.stencil}});
    const ink=atlasFaces(inkFaces(),atlas.texture,{tier,tracker,keys:CLASSROOM_ATLAS_KEYS,regions:CLASSROOM_ATLAS_REGIONS});
    ink.onBeforeRender=(_renderer,_scene,camera)=>{renderCamera=camera;};group.add(ink);
    if(cfg.namesake){ // NQENTER1: no invented namesake for an ordinary classroom.
    panel=createNamesakePanel({tier,tracker,namesake:cfg.namesake,lang,isDisposed:()=>disposed});
    const panelInk=atlasFaces([{key:'panel',p:[.034,1.75,3.45],s:[1.40,1.20,.004],ry:90}],panel.texture,{tier,tracker,keys:['panel'],columns:1,rows:1});
    panelInk.userData.nqAtlas=false;panelInk.userData.nqNamesakePanel=true;group.add(panelInk);
    }
    cup=mergeParts(partsAt('cup',tier),CELL.palette,{tier,tracker});duster=mergeParts(partsAt('duster',tier),CELL.palette,{tier,tracker});cup.name='nq-cup';duster.name='nq-duster';cup.visible=duster.visible=false;group.add(cup,duster);
    audio=createClassroomAudio({doc,win});win?.addEventListener?.('keydown',keydown,true);
    const ready=Promise.all([writing.ready,atlas.ready,panel?.ready]);group.updateMatrixWorld(true);
    return {group,cell:CELL,ready,info:{portraitSource:CELL.portraitSource,atlasCount:1,panelCount:panel?1:0,panelLayout:panel?.layout,schoolPhotos:atlas.photoStatus},
      entriesFor(id){return id==='view_namesake'?(panel?.entries()??[]):id==='gallery_w'?atlas.entries.slice(0,Math.ceil(atlas.entries.length/2)):id==='gallery_e'?atlas.entries.slice(Math.ceil(atlas.entries.length/2)):[];},
      handleAction,showText,handlesEscape,beginWipe(){writing.wipe?.(0);handProp('duster',3);},stopWipe(){wiping=0;propSeconds=0;duster.visible=false;},
      state(){return {...state,windows:[...state.windows],doorAngle,fanAngle,windowAngles:[...windowAngles]};},
      setMessages(messages,opts){if(disposed)throw new Error('nq_cell_disposed');writing.update(messages,opts);},
      tick(dt,lights){
        if(disposed||!group.visible)return;
        if(dialog&&!noteHover&&!notePointers.size&&now()>=noteDeadline)closeDialog();
        if(state.platformView&&viewActor&&Math.hypot(viewActor.position.x-viewAt.x,viewActor.position.z-viewAt.z)>1.2)state.platformView=false;
        if(state.platformView&&renderCamera){renderCamera.clearViewOffset();renderCamera.fov=65;renderCamera.position.set(viewAt.x,1.80,viewAt.z);renderCamera.lookAt(viewTarget);renderCamera.updateProjectionMatrix();renderCamera.updateMatrixWorld(true);}
        // The aisle camera sees through the side before its player ray reaches the roof.
        // Hide the roof above the room even when that ray does not intersect it.
        if(renderCamera)ceiling.visible=renderCamera.position.y<CELL.H-.02;
        const seconds=Math.max(0,Math.min(.1,dt));elapsed+=seconds;
        if(state.fans&&seconds){fanAngle=(fanAngle+seconds*8)%(Math.PI*2);setInstances(fanMeshes,fanSpots,fanAngle);}
        let changed=false;for(let i=0;i<2;i++){const delta=windowTargets[i]-windowAngles[i];if(Math.abs(delta)>1e-6){windowAngles[i]+=Math.sign(delta)*Math.min(Math.abs(delta),seconds*1.7);changed=true;}}
        if(changed)louvres();
        const delta=doorTarget-doorAngle;if(Math.abs(delta)>1e-6){doorAngle+=Math.sign(delta)*Math.min(Math.abs(delta),seconds*1.4);doors();}
        const daylight=.68+(windowAngles[0]+windowAngles[1])*.16;
        if(daylight!==lastDaylight||state.lights!==lastLighting){
          if(lights)for(const light of lights){if(!lightBaselines.has(light))lightBaselines.set(light,light.intensity);light.intensity=lightBaselines.get(light)*(daylight+(state.lights ? .32 : 0));}
          for(const material of tubeMaterials)material.color.set(state.lights?'#fff9dc':'#797c73');
          lastDaylight=daylight;lastLighting=state.lights;
        }
        if(propSeconds>0){propSeconds-=seconds;if(wiping>0){wiping-=seconds;duster.rotation.z=Math.sin(elapsed*8)*.35;writing.wipe?.(1-wiping/3);}else if(cup.visible)cup.rotation.z=-.25*Math.sin(Math.max(0,2.4-propSeconds)*Math.PI/2.4);if(propSeconds<=0){cup.visible=duster.visible=false;wiping=0;}}
        atlas.update(now());
      },stats:()=>measure(group),dispose(){
        if(disposed)return;disposed=true;win?.removeEventListener?.('keydown',keydown,true);closeDialog();audio.dispose();atlas.dispose();panel?.dispose();cup.removeFromParent();duster.removeFromParent();group.clear();base.dispose();tracker.dispose();if(chalk===undefined)writing.dispose();
      }};
  }catch(error){disposed=true;win?.removeEventListener?.('keydown',keydown,true);closeDialog();group.clear();base?.dispose();tracker.dispose();atlas?.dispose();panel?.dispose();audio?.dispose();if(chalk===undefined)writing?.dispose();throw error;}
}

return Object.freeze({CELL_ID,CLASSROOM_ACTIONS,cellData,buildCell});
}
