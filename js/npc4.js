import { MALE_IDLE_VARIANT, maleNpcBase, prepareMaleIdle } from './npc_idle_variant.js';
import { assignCityCast } from './cast/placement.js';
import { acquireCast, castHeights, guardShirt } from './cast/skin.js';
import { castSheet } from './cast/sprites.js';
import { cityStandingClips } from './cast/standing.js';
import { crowdStandingClips } from './npc_standing.js';
import { actorMaterial } from './actor_material.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeHumanoid } from './character.js';
import { riderContacts } from './models_kit.js';
import { attachHelmet } from './helmet.js';
import { waterSD, LM, ROADS_DT, RAIL } from './terrain.js';
import { assetURL } from './assets.js';
import { npc4Budget, chooseLOD, safeNpcPoint, npc4Phase, identityKey, shiftOpen, authoredShift, storyBase, makeCorridorGuard, activityLoop, activityPoint } from './npc4_policy.js';
import { emit } from './gamehooks.js';
import { everydayTalk } from './npc_talk_runtime.js';
import { lang } from './i18n.js';
import { roadHW } from './xsection.js';
import { TIER } from './device.js';

const SHIRTS = [0x647f86, 0xba8470, 0x8b778a, 0x9b9d74];
const decoder = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const soleCache = new WeakMap();
const solePoint = new THREE.Vector3();
function alignSoles(a) {
  if (!a.model || a.sit) return;
  const model = a.model.children[0];
  model.position.y = a.modelBaseY;
  a.model.updateMatrixWorld(true);
  let lowest = Infinity;
  model.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const g = o.geometry, position = g.attributes.position;
    let samples = soleCache.get(g);
    if (!samples) {
      g.computeBoundingBox();
      const limit = g.boundingBox.min.y + Math.min(.35, (g.boundingBox.max.y - g.boundingBox.min.y) * .2);
      samples = [];
      for (let i = 0; i < position.count; i += 3) if (position.getY(i) <= limit) samples.push(i);
      if(a.cast&&samples.length>48)samples=Array.from({length:48},(_,i)=>samples[Math.floor(i*samples.length/48)]);
      soleCache.set(g, samples);
    }
    for (const i of samples) {
      solePoint.fromBufferAttribute(position, i);
      o.applyBoneTransform(i, solePoint);
      o.localToWorld(solePoint);
      if (solePoint.y < lowest) lowest = solePoint.y;
    }
  });
  if (Number.isFinite(lowest)) model.position.y += Math.max(-.08, Math.min(.08, a.y - lowest));
}

// Public crowd controller; main retains ?npc4=0 for QA comparisons.
export async function createNpc4({ scene, world, footprints, points, named, tier, radius, features = {}, greet = () => {}, onEnabled = () => {} }) {
  // NPC80 owns its reusable rigs and reserves its share through our budget.
  // Inactive pool slots are not fixed residents or physical reservations.
  named = named.filter(n => !n.data.npc80);
  const r = await fetch('./content/npc4/expand.json', { signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error('npc4_catalog_unavailable');
  const catalog = await r.json();
  const roles = catalog.roles ?? [];
  const anchorPoints = { ...points };
  for (const id of new Set(roles.flatMap(role => role.anchors ?? []))) {
    if (!anchorPoints[id] && LM[id]) anchorPoints[id] = { x: LM[id][0], z: LM[id][1] };
  }
  const streetPoints = ROADS_DT.flatMap(road => road.pts.filter(p => Math.hypot(p[0], p[1]) < Math.min(radius - 20, 350)))
    .map(([x, z]) => ({ x, z }));
  const budget = npc4Budget(tier, named.length);
  const walkerReserve = [6, 10, 8, 18][Math.max(0, Math.min(3, tier | 0))];
  const actors = [], reservations = named.map(n => ({ x: n.data.x, z: n.data.z, clearance: 4 }));
  const safety = { radius, ground: world.groundHeight, water: waterSD, blocked: (x,z)=>{if(footprints.blocked(x,z,.45))return true;const p={x,z,y:world.groundHeight(x,z)};world.resolveCollisions?.(p,.4);return Math.hypot(p.x-x,p.z-z)>.02;},
    road: (x, z) => world.roadNet?.surfaceAt(x, z), forbidden: makeCorridorGuard(ROADS_DT, RAIL, roadHW), occupied: reservations };
  // A stool is an authored physical anchor. Probe its footprint clearance,
  // without resolving the seated person's own props_people collider.
  const sitSafety = { ...safety, blocked: (x,z) => {
    if (footprints.blocked(x,z,.45)) return true;
    for (let k=0;k<8;k++) if (footprints.blocked(x+Math.cos(k*Math.PI/4)*.45,z+Math.sin(k*Math.PI/4)*.45,.45)) return true;
    return false;
  } };
  const root = new THREE.Group(); root.name = 'npc4_local';
  // props.js mixes vendors, seated customers and walkers into these two dedicated human batches.
  // Layers stay suppressed even when its camera-cull callback changes visible/count each frame.
  const staticPeople = [];
  scene.traverse(o => { if (/^props_people(?:_|$)/.test(o.name)) staticPeople.push({ mesh: o, layers: o.layers.mask, count: o.instanceMatrix?.count ?? o.count ?? 0 }); });
  const v = new THREE.Object3D();
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4(), bounds = new THREE.Sphere(new THREE.Vector3(), 1.2);
  // Distant impostors are a last resort only.  They use the same authored Meshy
  // identity palette as the source GLBs (skin, hair and clothing), with enough
  // pixels to retain a readable head/torso/legs silhouette instead of a dark card.
  // The source GLB remains authoritative for near/mid; this atlas is never a
  // memory-pressure fallback for a loaded Meshy actor.
  const atlasScale=tier<=1?.5:1;
  const canvas=document.createElement('canvas');canvas.width=2048*atlasScale;canvas.height=2048*atlasScale;
  const cx=canvas.getContext('2d'),skins=['#d2ad8d','#c6a17c','#bb9470','#cfa98a','#d1ae8e','#c7a585','#cda98b','#d2ae8d'];
  cx.translate(0,1024*atlasScale);cx.scale(atlasScale*.5,atlasScale*.5);
  for(let base=0;base<8;base++)for(let pose=0;pose<2;pose++)for(let view=0;view<8;view++){
    cx.save();cx.translate((view+pose*8)*128,base*256);cx.scale(2,2);
    const angle=view*Math.PI/4,profile=.5+.5*Math.abs(Math.cos(angle));
    const elder=base===3||base===6,teen=base===4||base===7;
    const shoulder=(base===2?14:base===0||base===6?12:10)*profile;
    const bodyTop=teen?37:39,bodyEnd=elder?86:84,headY=elder?24:21;
    const skin=skins[base],hair=elder?'#b4b2aa':'#302b28';
    cx.fillStyle=hair;if(base===5||base===7){cx.beginPath();cx.ellipse(32-5*Math.sin(angle),34,8*profile,16,0,0,Math.PI*2);cx.fill();}
    cx.fillStyle=skin;cx.beginPath();cx.ellipse(32,headY,7*profile,9,0,0,Math.PI*2);cx.fill();cx.fillRect(29,headY+7,6,10);
    cx.fillStyle=hair;cx.beginPath();cx.ellipse(32,headY-5,7*profile,5,0,Math.PI,Math.PI*2);cx.fill();
    if(Math.cos(angle)<-.2){cx.beginPath();cx.ellipse(32,headY,7*profile,9,0,0,Math.PI*2);cx.fill();}
    if(base===0||base===6){cx.beginPath();cx.arc(32+7*Math.sin(angle),headY-1,4,0,Math.PI*2);cx.fill();}
    cx.fillStyle=['#82677b','#548786','#69818c','#a4aaa0','#e4e4db','#ad7e68','#9b889c','#e1e2dc'][base];
    cx.beginPath();cx.moveTo(32-shoulder,bodyTop);cx.lineTo(32+shoulder,bodyTop);cx.lineTo(32+shoulder*.7,bodyEnd);cx.lineTo(32-shoulder*.7,bodyEnd);cx.closePath();cx.fill();
    cx.lineWidth=5;cx.strokeStyle=cx.fillStyle;cx.beginPath();cx.moveTo(32-shoulder,bodyTop+3);cx.lineTo(30-shoulder,bodyEnd-3);cx.moveTo(32+shoulder,bodyTop+3);cx.lineTo(34+shoulder,bodyEnd-3);cx.stroke();
    cx.fillStyle=skin;cx.fillRect(27-shoulder,bodyEnd-4,5,6);cx.fillRect(32+shoulder,bodyEnd-4,5,6);
    cx.strokeStyle='#394450';cx.lineWidth=6;const step=pose?5:0;cx.beginPath();cx.moveTo(28,bodyEnd);cx.lineTo(27-step,119-step*.4);cx.moveTo(36,bodyEnd);cx.lineTo(37+step,119);cx.stroke();
    cx.strokeStyle='#272a2b';cx.lineWidth=4;cx.beginPath();cx.moveTo(23-step,121-step*.4);cx.lineTo(30-step,121-step*.4);cx.moveTo(34+step,121);cx.lineTo(41+step,121);cx.stroke();cx.restore();
  }
  if(catalog.castAtlas){
    const sheet=await castSheet(tier);
    try{cx.save();cx.setTransform(1,0,0,1,0,0);cx.drawImage(sheet.texture.image,0,0,1536*atlasScale,1024*atlasScale);cx.restore();}
    finally{sheet.release();}
  }
  const atlas=new THREE.CanvasTexture(canvas);atlas.colorSpace=THREE.SRGBColorSpace;
  const farGeometry=new THREE.PlaneGeometry(.85,1.72).translate(0,.86,0);
  const atlasCells=new THREE.InstancedBufferAttribute(new Float32Array(budget.total*2),2);atlasCells.setUsage(THREE.DynamicDrawUsage);farGeometry.setAttribute('aNpcAtlasCell',atlasCells);
  const atlasAlpha=new THREE.InstancedBufferAttribute(new Float32Array(budget.total).fill(1),1);atlasAlpha.setUsage(THREE.DynamicDrawUsage);farGeometry.setAttribute('aNpcAtlasAlpha',atlasAlpha);
  const farMaterial=new THREE.MeshBasicMaterial({map:atlas,alphaTest:.4,side:THREE.DoubleSide,fog:true});
  const atlasShaders=[];
  farMaterial.onBeforeCompile=shader=>{
    shader.uniforms.uNpcAtlasNight={value:farMaterial.userData.hpNight??0};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aNpcAtlasCell; attribute float aNpcAtlasAlpha; varying vec2 vNpcAtlasCell; varying float vNpcAtlasAlpha;').replace('#include <begin_vertex>','#include <begin_vertex>\nvNpcAtlasCell=aNpcAtlasCell; vNpcAtlasAlpha=aNpcAtlasAlpha;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float uNpcAtlasNight; varying vec2 vNpcAtlasCell; varying float vNpcAtlasAlpha;').replace('#include <map_fragment>',THREE.ShaderChunk.map_fragment.replace('vMapUv','vec2((vMapUv.x+vNpcAtlasCell.x)/32.0,(vMapUv.y+vNpcAtlasCell.y)/16.0)')).replace('#include <color_fragment>','diffuseColor.rgb*=mix(vec3(1.0),vec3(.62,.68,.78),uNpcAtlasNight);\nif(fract(dot(floor(gl_FragCoord.xy),vec2(.75487766,.56984029))) < 1.0-vNpcAtlasAlpha) discard;\n#include <color_fragment>');
    atlasShaders.push(shader);
  };
  farMaterial.customProgramCacheKey=()=> 'npc4_directional_atlas_cast_v1';
  const far=new THREE.InstancedMesh(farGeometry,farMaterial,budget.total);
  far.name='npc4_impostor';far.count=0;far.frustumCulled=false;far.userData.noCull=true;root.add(far);
  // Compact eight-view seated silhouettes for traffic beyond the near bike LOD.
  const riderCanvas=document.createElement('canvas');riderCanvas.width=riderCanvas.height=1024*atlasScale;
  const rc=riderCanvas.getContext('2d');
  rc.scale(atlasScale,atlasScale);
  for(let base=0;base<8;base++)for(let view=0;view<8;view++){
    rc.save();rc.translate(view*128,base*128);rc.scale(2,2);
    const side=Math.sin(view*Math.PI/4),front=Math.cos(view*Math.PI/4),sk=skins[base];
    rc.fillStyle=base===3||base===6?'#aaa9a1':'#282725';rc.beginPath();rc.ellipse(31,10,8,6,0,0,Math.PI*2);rc.fill();
    rc.fillStyle=sk;rc.beginPath();rc.ellipse(31,16,7,8,0,0,Math.PI*2);rc.fill();
    rc.fillStyle=['#6d8689','#a48177','#708491','#9a9c87','#e2dfd5','#a87769','#8e8894','#ddd9d2'][base];
    rc.beginPath();rc.moveTo(24,24);rc.lineTo(38,24);rc.lineTo(40+side*5,42);rc.lineTo(25+side*5,43);rc.closePath();rc.fill();
    rc.strokeStyle=rc.fillStyle;rc.lineWidth=5;rc.beginPath();rc.moveTo(24,28);rc.lineTo(15+side*9,43);rc.moveTo(38,28);rc.lineTo(47+side*9,43);rc.stroke();
    rc.strokeStyle='#34414b';rc.lineWidth=7;rc.beginPath();rc.moveTo(27,42);rc.lineTo(21+side*4,48);rc.lineTo(23+side*4,60);rc.moveTo(37,42);rc.lineTo(43+side*4,48);rc.lineTo(41+side*4,60);rc.stroke();
    rc.strokeStyle='#25282a';rc.lineWidth=4;rc.beginPath();rc.moveTo(18+side*4,61);rc.lineTo(26+side*4,61);rc.moveTo(38+side*4,61);rc.lineTo(46+side*4,61);rc.stroke();
    if(front<-.3){rc.fillStyle='#33383a';rc.fillRect(28,13,8,3);}rc.restore();
  }
  const riderTexture=new THREE.CanvasTexture(riderCanvas);riderTexture.colorSpace=THREE.SRGBColorSpace;
  const riderGeometry=new THREE.PlaneGeometry(.68,1.4).translate(0,.7,0);
  const riderCells=new THREE.InstancedBufferAttribute(new Float32Array(1040*2),2);riderCells.setUsage(THREE.DynamicDrawUsage);
  riderGeometry.setAttribute('aNpcRiderCell',riderCells);
  const riderMaterial=new THREE.MeshBasicMaterial({map:riderTexture,alphaTest:.4,side:THREE.DoubleSide,fog:true});
  riderMaterial.onBeforeCompile=shader=>{
    shader.uniforms.uNpcAtlasNight={value:riderMaterial.userData.hpNight??0};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aNpcRiderCell; varying vec2 vNpcRiderCell;').replace('#include <begin_vertex>','#include <begin_vertex>\nvNpcRiderCell=aNpcRiderCell;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float uNpcAtlasNight; varying vec2 vNpcRiderCell;').replace('#include <map_fragment>',THREE.ShaderChunk.map_fragment.replace('vMapUv','vec2((vMapUv.x+vNpcRiderCell.x)/8.0,(vMapUv.y+vNpcRiderCell.y)/8.0)')).replace('#include <color_fragment>','diffuseColor.rgb*=mix(vec3(1.0),vec3(.62,.68,.78),uNpcAtlasNight);\n#include <color_fragment>');
    atlasShaders.push(shader);
  };
  riderMaterial.customProgramCacheKey=()=> 'npc4_rider_atlas_v1';
  const riderFar=new THREE.InstancedMesh(riderGeometry,riderMaterial,1040);riderFar.name='npc4_riders_far';riderFar.count=0;
  riderFar.frustumCulled=false;riderFar.userData.noCull=true;root.add(riderFar);
  // Registry remains stable across hours; visibility is allocated by proximity.
  const perRole = Math.max(8, Math.ceil(budget.ambient / Math.max(1, roles.length)));
  for (let i = 0; i < perRole; i++) for (const role of roles) {
    const preset = catalog.presets?.filter(p => p.archetypeId === role.id)[i % 4];
    const appearance = `${preset?.base ?? role.base}:${preset?.face ?? 0}:${preset?.outfit ?? 0}:${preset?.hair ?? 0}`;
    for (const anchorId of role.anchors ?? []) {
      const p = anchorId === 'street' ? streetPoints[(Number(role.id) * 7 + i * 11) % streetPoints.length] : anchorPoints[anchorId];
      if (!p) continue;
      let chosen = null;
      for (let k = 0; k < 240; k++) {
        const angle = (k * 2.399963 + Number(role.id) * .7 + i), rr = 7 + Math.floor(k / 8) * 3;
        const x = p.x + Math.cos(angle) * rr, z = p.z + Math.sin(angle) * rr;
        if (safeNpcPoint(x, z, safety) && !actors.some(other =>
          Math.hypot(other.x - x, other.z - z) < (other.appearance === appearance ? 20 : other.role.base === (preset?.base ?? role.base) ? 5 : 0))) {
          chosen = { x, z }; break;
        }
      }
      if (!chosen) continue;
      reservations.push(chosen);
      const a = { id: `ambient:${role.id}:${i}`, role: { ...role, base: preset?.base ?? role.base }, preset, appearance, anchorId, identity: identityKey(role, i + Number(role.id)),
        x: chosen.x, z: chosen.z, home: chosen, y: world.footSurfaceY(chosen.x, chosen.z, world.groundHeight(chosen.x, chosen.z)),
        yaw: Number(role.id) * .7, lod: 'hidden', state: 'OFF_SHIFT', tick: 0, aiAt: 0, greetAt: -Infinity,
        scale: 0.96 + ((Number(role.id) * 7 + i) % 9) * .01, rig: null, model: null, mixer: null };
      a.mobile=['patrol','student','run','commute','deliver','carry'].includes(role.loop);
      a.speed=role.loop==='run'?2.2:['P4','P7'].includes(a.role.base)?.65:['P5','P8'].includes(a.role.base)?1.1:1.25;
      if(a.mobile)a.route=activityLoop(a.home,a.yaw,(x,z)=>safeNpcPoint(x,z,{...safety,occupied:reservations.filter(p=>p!==a.home)}));
      a.routePoint={};actors.push(a); break;
    }
  }
  // Recheck paths against the complete set of homes, including actors registered later.
  for(const a of actors)if(a.mobile){a.route=activityLoop(a.home,a.yaw,(x,z)=>safeNpcPoint(x,z,{...safety,occupied:reservations.filter(p=>p!==a.home)}));a.routeDistance=0;}
  // The authored street placements include cafe/chess customers, market stalls,
  // carts and ordinary passers-by. Keep their locations when replacing the two
  // props_people batches, so enabling N4 never removes an entire population.
  const authored = scene.userData.npc4PropsPeople ?? [];
  const openRoles = roles.filter(r => !r.featureGate && !['P5','P8'].includes(r.base));
  const marketRoles=openRoles.filter(r=>['arrange','sort','carry','serve'].includes(r.loop));
  const cafeRoles=openRoles.filter(r=>['pour','serve','read','phone'].includes(r.loop));
  const seatedRoles=openRoles.filter(r=>['read','phone','pour','serve','wait'].includes(r.loop));
  let authoredSnapped=0,authoredSkipped=0,seatedSkipped=0;
  const safePlacement=(x,z,sit=false,occupied=safety.occupied)=>{
    const query={...(sit?sitSafety:safety),occupied};
    if(safeNpcPoint(x,z,query))return {x,z};
    if(sit)return null;
    for(const radius of [.5,1,1.5,2,2.5,3])for(let k=0;k<16;k++){
      const angle=k*Math.PI/8,p={x:x+Math.cos(angle)*radius,z:z+Math.sin(angle)*radius};
      if(safeNpcPoint(p.x,p.z,query))return p;
    }
    return null;
  };
  const appearanceGrid = new Map(), appearanceCell = 16;
  const gridKey = (x,z) => `${Math.floor(x/appearanceCell)}:${Math.floor(z/appearanceCell)}`;
  const addAppearance = a => { const key = gridKey(a.x,a.z), list = appearanceGrid.get(key) ?? []; list.push(a); appearanceGrid.set(key,list); };
  const duplicateNearby = (x,z,appearance) => {
    const ix=Math.floor(x/appearanceCell), iz=Math.floor(z/appearanceCell);
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const a of appearanceGrid.get(`${ix+dx}:${iz+dz}`)??[])
      if(a.appearance===appearance&&Math.hypot(a.x-x,a.z-z)<16)return true;
    return false;
  };
  for (const a of actors) addAppearance(a);
  for (let i = 0; i < authored.length && openRoles.length; i++) {
    const p = authored[i], seed = Math.abs(Math.floor(p.x * 31 + p.z * 73 + i * 17));
    const placed=safePlacement(p.x,p.z,!!p.sit);
    if(!placed){authoredSkipped++;if(p.sit)seatedSkipped++;continue;}
    if(Math.hypot(placed.x-p.x,placed.z-p.z)>.01)authoredSnapped++;
    const roleChoices=(p.mk||p.vendor?marketRoles:p.sp?cafeRoles:p.npc4Kind==='sit'?seatedRoles:openRoles);
    let source, preset, appearance;
    for (let attempt = 0; attempt < Math.min(24, roleChoices.length * 4); attempt++) {
      source = roleChoices[(seed + attempt * 7) % roleChoices.length];
      const variants = catalog.presets?.filter(v => v.archetypeId === source.id) ?? [];
      preset = variants[((seed >> 2) + attempt) % Math.max(1, variants.length)] ?? { base: source.base, face: seed % 2, outfit: (seed >> 3) % 4, hair: (seed >> 5) % 4 };
      appearance = `${preset.base ?? source.base}:${preset.face ?? 0}:${preset.outfit ?? 0}:${preset.hair ?? 0}`;
      if (!duplicateNearby(placed.x,placed.z,appearance)) break;
    }
    if(duplicateNearby(placed.x,placed.z,appearance)){authoredSkipped++;continue;}
    const role = { ...source, schedule: [[0, 24]], prop: null, loop: p.npc4Kind === 'walk' ? 'commute' : source.loop };
    const base = preset.base ?? role.base, home = placed;
    const a = { id: `street:${i}`, role: { ...role, base }, preset, appearance,
      home, x: placed.x, z: placed.z, y: world.footSurfaceY(placed.x, placed.z, world.groundHeight(placed.x, placed.z)), yaw: p.heading ?? 0,
      lod: 'hidden', state: 'WORK', tick: 0, aiAt: 0, greetAt: -Infinity, scale: p.sc?.[0] ?? 1,
      rig: null, model: null, mixer: null, sit: !!p.sit, authored: true, authoredKind: p.npc4Kind, timeSeed: seed,
      seatAt: p.sit ? {x:p.x,z:p.z} : undefined, seatTop: p.sit ? p.seatTop ?? .28 : undefined,
      mobile: p.npc4Kind === 'walk', speed: p.walk?.[1] ?? 1.2, routePoint: {} };
    if (a.mobile) { a.route = activityLoop(home, a.yaw, (x,z) => safeNpcPoint(x,z,{...safety,occupied:reservations})); a.routeDistance = 0; }
    actors.push(a); addAppearance(a);
  }
  // Keep interaction, collision and the visible named actor at the same safe
  // sidewalk point when an older quest coordinate falls in the carriageway.
  let namedSnapped=0;
  for(const n of named){
    const occupied=reservations.filter(p=>Math.hypot(p.x-n.data.x,p.z-n.data.z)>.01);
    if(safeNpcPoint(n.data.x,n.data.z,{...safety,occupied}))continue;
    let safe=null;
    for(const radius of [.75,1.5,2.25,3,4,5,6]){
      for(let k=0;k<16;k++){const angle=k*Math.PI/8,x=n.data.x+Math.cos(angle)*radius,z=n.data.z+Math.sin(angle)*radius;
        if(safeNpcPoint(x,z,{...safety,occupied})){safe={x,z};break;}}
      if(safe)break;
    }
    if(!safe)continue;
    const slot=reservations.find(p=>Math.hypot(p.x-n.data.x,p.z-n.data.z)<.01);
    if(slot){slot.x=safe.x;slot.z=safe.z;}
    n.data.x=safe.x;n.data.z=safe.z;
    const y=world.footSurfaceY(safe.x,safe.z,world.groundHeight(safe.x,safe.z));
    n.rig.group.position.set(safe.x,y,safe.z);n.sprite.position.set(safe.x,y+3,safe.z);
    if(n.board)n.board.position.set(safe.x,y+2,safe.z);
    namedSnapped++;
  }
  // Named quest registry/data stays in npcs.js and server adapters. Only its visual joins N4 allocation.
  for (const n of named) {
    const roleId = catalog.storyRole?.[n.data.id], originalRole = roles.find(r => r.id === roleId);
    const seed = [...n.data.id].reduce((value, char) => Math.imul(value, 33) + char.charCodeAt(0) | 0, 5381) >>> 0;
    // New story characters keep their ID and dialogue even before an explicit
    // storyRole entry is added. Match the authored scheme when one is present.
    const baseForStory=storyBase(n.data,seed);
    const fallback = roles.find(r => r.base === baseForStory && !r.featureGate) ?? openRoles[seed % openRoles.length] ?? roles[seed % roles.length];
    if (!fallback) continue;
    const role = { ...(originalRole ?? fallback), base: catalog.storyBase?.[n.data.id] ?? (originalRole ?? fallback).base };
    const home = { x: n.data.x, z: n.data.z };
    actors.unshift({ id: n.data.id, role, preset: { look: seed % 3, outfit: (seed >> 3) % 4, hair: (seed >> 5) % 3, identitySeed: seed }, namedRef: n, identity: `story:${n.data.id}`, home,
      x: home.x, z: home.z, y: n.rig.group.position.y, yaw: n.baseFace, lod: 'hidden', state: 'WORK', tick: 0, aiAt: 0,
      greetAt: -Infinity, scale: 1, rig: n.rig, borrowedRig: true, model: null, mixer: null,
      boardScale: n.board?.scale.clone(), labelScale: n.sprite.scale.clone(), labelY: n.sprite.position.y });
    n.data.lines.forEach((line, i) => { line.clip ??= `npc4_story_${n.data.id}_${String(i + 1).padStart(2, '0')}`; });
  }
  let ambientSnapped=0;
  for(const a of actors)if(!a.namedRef&&!a.authored){
    const occupied=reservations.filter(p=>p!==a.home),placed=safePlacement(a.x,a.z,false,occupied);
    if(!placed||Math.hypot(placed.x-a.x,placed.z-a.z)<.01)continue;
    a.home.x=a.x=placed.x;a.home.z=a.z=placed.z;
    a.y=world.footSurfaceY(a.x,a.z,world.groundHeight(a.x,a.z));ambientSnapped++;
    if(a.mobile){a.route=activityLoop(a.home,a.yaw,(x,z)=>safeNpcPoint(x,z,{...safety,occupied}));a.routeDistance=0;}
  }
  if(catalog.cityCast)assignCityCast(actors,authored,world,radius,world.props?.stats?.life?.fishStalls,safePlacement);
  const actorCells = new Map(), actorCell = 64, namedActors = actors.filter(a => a.namedRef);
  const cellId = (x,z) => `${Math.floor(x/actorCell)}:${Math.floor(z/actorCell)}`;
  for (const a of actors) if (!a.namedRef) {
    const key = cellId(a.home.x,a.home.z), list = actorCells.get(key) ?? [];
    list.push(a); actorCells.set(key,list);
  }
  let previousActive = new Set();
  const localActors = point => {
    const found = new Set([...namedActors,...previousActive]);
    const ix=Math.floor(point.x/actorCell), iz=Math.floor(point.z/actorCell);
    for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++)for(const a of actorCells.get(`${ix+dx}:${iz+dz}`)??[])found.add(a);
    return [...found];
  };
  const routeCount = actors.filter(a => a.route).length;
  const riderActors=new Map(),riderPassengers=new Map(),trafficWalkers=new Map();
  const templates = new Map(), failures = new Set(), memoryDeferred = new Set();
  // A source failure is a session decision.  It is allowed only for the very
  // first Meshy request (the documented startup fallback); later failures must
  // leave the N4 population in place instead of resurrecting the old walkers.
  let fetching = false, dead = false, enabled = true, firstAssetAttempted = false, sessionFallback = false;
  const stats = { cap: budget.total, ambientCap: budget.ambient, near: 0, mid: 0, far: 0, active: 0, cpuMs: 0,
    modelLoads: 0, modelFailures: 0, registry: actors.length, oldWalkers: 0, riderBudgetSeparate: true, riderNear: 0, riderFar: 0,
    staticSuppressed: authored.length ? Math.max(0, ...staticPeople.map(p => p.count)) : 0, staticBatchesSuppressed: authored.length ? staticPeople.length : 0,
    authoredRegistry: authored.length-authoredSkipped,authoredSkipped,authoredSnapped,ambientSnapped,namedSnapped };
  function ensureRig(a) {
    if (a.rig) return;
    const elderly = ['P4', 'P7'].includes(a.role.base), teen = ['P5', 'P8'].includes(a.role.base);
    const rig = makeHumanoid({ shirt: SHIRTS[Number(a.role.id) % 4], shorts: 0x43505b,
      hair: elderly ? 0x85817a : 0x211d1a, hat: a.role.loop !== 'ride' && Number(a.role.id) % 5 === 0 ? 'cap' : null, backpack: teen ? 0x777058 : 0,
      helmetSeed: a.helmetSeed });
    rig.sit(a.sit ? 'stool' : a.role.loop==='guitar', {seatTop:a.seatTop});
    rig.group.scale.setScalar(a.scale * (teen ? .91 : 1)); rig.group.name = a.id; root.add(rig.group); a.rig = rig;
    const prop = a.role.loop === 'ride' ? null : makeWorkProp(a.role.prop ?? a.role.propSet ?? '');
    if (prop) {
      const torsoProp = /guitar|backpack|satchel/i.test(String(a.role.prop));
      const headProp = /helmet|hat/i.test(String(a.role.prop));
      const socket = headProp ? rig.head : torsoProp ? rig.torso : rig.mesh.skeleton.bones.find(b => b.name === 'foreR') ?? rig.armR;
      socket.add(prop); if(headProp)prop.position.y=.17;else if(torsoProp){prop.position.y=.1;prop.position.z=a.role.prop==='guitar'?.16:-.15;} if(a.role.prop==='guitar')prop.rotation.z=Math.PI/2-.12; a.prop = prop;
    }
  }
  // The two directional atlases are resident even before a GLB arrives.  Tier
  // 0 therefore needs room for both atlases plus at least one lite source;
  // otherwise every first request is deferred forever and the crowd vanishes.
  const memoryLimits = [24,32,64,96].map(m=>m*1024*1024);
  let idleSource;
  const idlePrepared = new WeakSet();
  async function prepareNpc4Idle(gltf) {
    if(gltf.authoredCastIdle)return;
    if (idlePrepared.has(gltf) || !gltf.animations.some(c => /^idle$/i.test(c.name))) return gltf;
    const data = await (idleSource ??= import('../content/npc4/idle_n1.json', { with: { type: 'json' } })
      .then(module => module.default)
      .catch(error => { idleSource = undefined; throw error; }));
    const tracks = data.tracks.map(track => {
      const bone = gltf.scene.getObjectByName(track.bone);
      if (!bone?.isBone) throw new Error(`npc4_idle_bone_missing:${track.bone}`);
      // Apply N1's local delta on top of this NPC's own rest (including P7's
      // hunched posture). Rotations only: retain the NPC's hip height/feet.
      const delta = bone.quaternion.clone().multiply(new THREE.Quaternion().fromArray(track.rest).invert());
      const values = new Float32Array(track.values.length), q = new THREE.Quaternion();
      for (let i = 0; i < values.length; i += 4) q.fromArray(track.values, i).premultiply(delta).normalize().toArray(values, i);
      return new THREE.QuaternionKeyframeTrack(`${track.bone}.quaternion`, track.times, values,
        track.interpolation === 'STEP' ? THREE.InterpolateDiscrete : THREE.InterpolateLinear);
    });
    const idle = new THREE.AnimationClip('Idle', data.duration, tracks);
    gltf.animations = gltf.animations.map(clip => /^idle$/i.test(clip.name) ? idle : clip);
    idlePrepared.add(gltf);
    return gltf;
  }
  const wrapYaw = yaw => Math.atan2(Math.sin(yaw), Math.cos(yaw));
  function easeYaw(current, target, dt, maxSpeed) {
    const delta = wrapYaw(target - current), step = Math.min(Math.abs(delta) * (1 - Math.exp(-4 * dt)), maxSpeed * dt);
    return current + Math.sign(delta) * step;
  }
  function facePlayer(a, player, dt) {
    a.headYaw = Number.isFinite(a.headYaw) ? a.headYaw : 0;
    if (a.sit) { a.headYaw = 0; return; }
    a.baseYaw ??= a.yaw;
    if (a.walking) a.baseYaw = a.yaw;
    const near = Math.hypot(player.x - a.x, player.z - a.z) < 8;
    const desired = near ? Math.atan2(player.x - a.x, player.z - a.z) : a.baseYaw;
    const headOnly = a.walking || ['guitar','pour','serve','sew','repair'].includes(a.role.loop);
    if (!headOnly) {
      const gap = wrapYaw(desired - a.yaw), deadZone = THREE.MathUtils.degToRad(20), limit = THREE.MathUtils.degToRad(40);
      const target = near ? a.yaw + Math.sign(gap) * Math.max(0, Math.abs(gap) - deadZone) : a.baseYaw;
      a.yaw = easeYaw(a.yaw, a.baseYaw + Math.max(-limit, Math.min(limit, wrapYaw(target - a.baseYaw))), dt, THREE.MathUtils.degToRad(120));
    }
    const headLimit = THREE.MathUtils.degToRad(25);
    const headTarget = near ? Math.max(-headLimit, Math.min(headLimit, wrapYaw(desired - a.yaw))) : 0;
    a.headYaw = easeYaw(a.headYaw, headTarget, dt, THREE.MathUtils.degToRad(90));
  }
  const headUp = new THREE.Vector3(0, 1, 0), headParent = new THREE.Quaternion(), headTurn = new THREE.Quaternion();
  function turnHead(a) {
    const head = a.modelBones?.head;
    if (!head || a.sit) return;
    a.headPose ??= { bone: head, quaternion: head.quaternion.clone() };
    a.headPose.quaternion.copy(head.quaternion);
    // World-up yaw conjugated into the Meshy parent frame; local Euler Y is
    // not the neck's up axis. Always overlay the fresh mixer pose, never add.
    head.parent.updateWorldMatrix(true, false);
    head.parent.getWorldQuaternion(headParent);
    headTurn.setFromAxisAngle(headUp, a.headYaw || 0);
    headTurn.premultiply(headParent.clone().invert()).multiply(headParent);
    head.quaternion.premultiply(headTurn);
  }
  // Full crowd skins belong to the bounded near ring. Named/low-tier actors
  // retain their original policy. Selection is separate from resident swaps.
  function npc4WantsLite(a, tier, lod) {
    if (tier <= 1) return true;
    if (a.namedRef) return false;
    return !(a.npc4QualityNear ?? lod === 'near');
  }
  function npc4HeadScale(a) {
    const seed = ((a.preset?.identitySeed ?? 0) ^ ((a.preset?.face ?? 0) << 1)) >>> 0;
    return 1 + ((seed % 9) - 4) * .004;
  }
  const npc4NearSkins = new Set();
  function npc4People(riders = false) {
    return riders ? [...riderActors.values(), ...riderPassengers.values()]
      : [...actors, ...trafficWalkers.values()];
  }
  function npc4SelectNearSkin(a, lod) {
    a.npc4QualityLod = lod;
    const cap = [2, 3, 5, 7][tier];
    if (a.role.loop === 'ride') {
      const distance = a.npc4CamDist ?? Infinity, edge = [12,16,20,24][tier];
      if (distance > edge + 4) a.npc4PressureLite = false;
      const eligible = npc4People(true).filter(p => !p.npc4PressureLite && (p.npc4CamDist ?? Infinity) <= edge + (p.npc4QualityNear ? 4 : 0));
      eligible.sort((p,q) => ((p.npc4CamDist ?? Infinity) - (p.npc4QualityNear ? 4 : 0))
        - ((q.npc4CamDist ?? Infinity) - (q.npc4QualityNear ? 4 : 0)) || p.id.localeCompare(q.id));
      const selected = new Set(eligible.slice(0,cap));
      for (const p of npc4People(true)) p.npc4QualityNear = selected.has(p);
    } else {
      // chooseLOD already has a four-metre hysteresis on the near boundary.
      for (const p of npc4NearSkins) if (p !== a && p.lod !== 'near') {
        npc4NearSkins.delete(p); p.npc4QualityNear = false; p.npc4PressureLite = false;
      }
      if (lod !== 'near') { npc4NearSkins.delete(a); a.npc4PressureLite = false; }
      else if (!a.npc4PressureLite && npc4NearSkins.size < cap) npc4NearSkins.add(a);
      a.npc4QualityNear = npc4NearSkins.has(a) && !a.npc4PressureLite;
    }
  }
  function npc4PendingPerson(self) {
    return npc4People().some(p => p !== self && ['near','mid'].includes(p.lod) && !p.model)
      || npc4People(true).some(p => p !== self && (p.npc4CamDist ?? Infinity) <= [12,16,20,24][tier] + 4 && !p.model);
  }
  function npc4LiteShadow(key) {
    return tier >= 2 && key.endsWith(':1') && [...npc4People(), ...npc4People(true)]
      .some(p => !p.namedRef && (p.model && p.modelSourceKey === key.slice(0,-1) + '0'
        || !p.model && p.lod !== 'hidden' && p.npc4RequestedKey === key.slice(0,-1) + '0'));
  }
  const npc4PendingTemplates = new Map(), npc4LoadedAt = new Map(), npc4FullBytes = new Map(), npc4UpgradeAfter = new Map();
  const npc4RetryMs = 5000;
  function npc4SkipUpgrade(a) {
    const key = templateKey({ ...a, useLite: false }), until = performance.now() + npc4RetryMs;
    a.npc4UpgradeAfter = until; npc4UpgradeAfter.set(key, until);
    stats.upgradeSkipped = (stats.upgradeSkipped ?? 0) + 1;
    return false;
  }
  function npc4ProtectedSource(key) {
    if (tier <= 1) return sourceInUse(key);
    // A delivered source belongs to its waiting first clone, too. The full
    // body's lite twin remains owned throughout its residence on screen.
    return sourceInUse(key) || npc4LiteShadow(key) || npc4PendingTemplates.has(key)
      || [...npc4People(), ...npc4People(true)].some(p => !p.model && p.lod !== 'hidden' && p.npc4RequestedKey === key);
  }
  function npc4CanEvict(key) {
    return !npc4ProtectedSource(key) && (tier <= 1 || !key.endsWith(':0')
      || performance.now() - (npc4LoadedAt.get(key) ?? -Infinity) >= npc4RetryMs);
  }
  function npc4YieldFullSkins() {
    let changed = false;
    for (const [key, value] of templates) {
      if (!key.endsWith(':0') || key.split(':')[2] !== '0'
        || performance.now() - (npc4LoadedAt.get(key) ?? -Infinity) < npc4RetryMs) continue;
      if (!npc4CanEvict(key)) continue;
      disposeTemplate(value.scene); templates.delete(key); npc4LoadedAt.delete(key);
      npc4UpgradeAfter.set(key, performance.now() + npc4RetryMs); changed = true;
    }
    return changed;
  }
  function npc4FullRoom(a) {
    const wanted = templateKey({ ...a, useLite: false }), now = performance.now();
    if (now < Math.max(a.npc4UpgradeAfter ?? 0, npc4UpgradeAfter.get(wanted) ?? 0)) return false;
    const people = npc4People(a.role.loop === 'ride');
    if (!a.modelSourceKey?.endsWith(':0') && people.filter(p => !p.namedRef && p.model && p.modelSourceKey?.endsWith(':0')).length >= [2,3,5,7][tier]) return npc4SkipUpgrade(a);
    if (npc4PendingPerson(a)) return npc4SkipUpgrade(a);
    if (templates.has(wanted)) return templates.has(templateKey({ ...a, useLite: true }));
    if (fetching) return false;
    const lite = templates.get(templateKey({ ...a, useLite: true }));
    // At the pinned catalogue every full image has twice the lite dimensions.
    const liteBytes = lite?.npcMemory.texture ?? ((a.preset?.look ?? 0) ? 4 : 2) * 1024 * 1024;
    const bytes = (npc4FullBytes.get(wanted) ?? liteBytes * 4) + (lite ? 0 : liteBytes);
    const pending = [...npc4PendingTemplates.values()].reduce((sum, bytes) => sum + bytes, 0);
    // Admission never evicts: upgrades use spare slots/bytes after every
    // resident and pending source, including an initial full body's lite twin.
    if (templates.size + npc4PendingTemplates.size + (lite ? 1 : 2) > [8,10,14,16][tier]
      || resident().texture + pending + bytes > memoryLimits[tier]) return npc4SkipUpgrade(a);
    return true;
  }
  function npc4SwapSkin(a, useLite) {
    const next = { ...a, useLite, model: null, mixer: null, trafficHelmet: null, prop: null,
      modelProp: null, modelLeftProp: null, hardhat: null, ridePoseState: null, rideRest: null };
    setModel(next, a.npc4QualityLod);
    if (!next.model) return false;
    next.model.position.copy(a.model.position); next.model.quaternion.copy(a.model.quaternion); next.model.visible = a.model.visible;
    if (next.mixer && a.mixer) next.mixer.setTime(a.mixer.time);
    next.maleIdlePose?.copyFrom(a.maleIdlePose);
    const station = a.station; a.station = null;
    releaseActor(a, root); Object.assign(a, next); a.station = station;
    return true;
  }
  function templateBytes(scene) {
    const textures=new Set(), geometries=new Set();let texture=0,geometry=0;
    scene.traverse(o=>{if(o.geometry&&!geometries.has(o.geometry)){geometries.add(o.geometry);for(const a of Object.values(o.geometry.attributes))geometry+=a.array.byteLength;geometry+=o.geometry.index?.array.byteLength??0;}
      for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])for(const v of Object.values(m))if(v?.isTexture&&!textures.has(v)){textures.add(v);const im=v.image;texture+=v.isCompressedTexture?v.mipmaps.reduce((n,m)=>n+m.data.byteLength,0):(im?.width??0)*(im?.height??0)*4*(v.generateMipmaps?4/3:1);}});
    return {texture:Math.ceil(texture),geometry};
  }
  const resident = () => [...templates.values()].reduce((a,v)=>({texture:a.texture+v.npcMemory.texture,geometry:a.geometry+v.npcMemory.geometry}),{texture:Math.ceil((canvas.width*canvas.height+riderCanvas.width*riderCanvas.height)*4*4/3),geometry:0});
  const templateKey = a => a.cast ? a.role.base+':0:0:'+(a.useLite?1:0) : a.role.base + ':' + (a.preset?.look ?? 0) + ':' + (a.namedRef ? 1 : 0) + ':' + (a.useLite ? 1 : 0);
  const sourceInUse=key=>actors.some(other=>other.modelSourceKey===key&&other.model)||[...riderActors.values(),...riderPassengers.values(),...trafficWalkers.values()].some(other=>other.modelSourceKey===key&&other.model);
  async function requestBase(a) {
    if (tier >= 2 && !a.namedRef && a.npc4QualityLod && !a.npc4VariantOnly) {
      if (a.role.loop === 'ride') npc4SelectNearSkin(a, 'near');
      let wantedLite = npc4WantsLite(a, tier, a.npc4QualityLod);
      const currentLite = a.modelSourceKey?.endsWith(':1');
      const liteKey = templateKey({ ...a, useLite: true });
      // Visible baseline people take priority over upgrades. A pressure
      // downgrade stays latched until the actor leaves the hysteresis band.
      if (a.model && !currentLite && npc4PendingPerson(a)) {
        wantedLite = true; a.npc4PressureLite = true; a.npc4QualityNear = false;
        npc4SkipUpgrade(a);
      }
      const wantedKey = templateKey({ ...a, useLite: wantedLite });
      if (a.model) {
        a.useLite = currentLite;
        if (a.modelSourceKey === wantedKey) return;
        if (!wantedLite && !npc4FullRoom(a)) return;
        if (templates.has(wantedKey)) { npc4SwapSkin(a, wantedLite); return; }
        return requestBase({ ...a, useLite: wantedLite, model: null, npc4VariantOnly: true, npc4UpgradeOwner: wantedLite ? null : a });
      }
      a.useLite = wantedLite || !npc4FullRoom(a);
    }
    const needsLiteTwin = tier >= 2 && !a.namedRef && !a.useLite && !!a.npc4QualityLod && !a.npc4VariantOnly;
    const base = templateKey(a);
    if (tier >= 2 && !a.model && !a.npc4VariantOnly) a.npc4RequestedKey = base;
    if(templates.has(base)){const value=templates.get(base);templates.delete(base);templates.set(base,value);return;}
    if (fetching || failures.has(base)) return;
    const startupRequest = !firstAssetAttempted;
    firstAssetAttempted = true;
    if(memoryDeferred.has(base)){
      if(![...templates.keys()].some(npc4CanEvict))return;
      memoryDeferred.delete(base);
    }
    // One fetch/decode at a time, bounded resident sources.  A deferred source
    // stays Meshy-only; it is never replaced with the procedural kit.
    // Eight 2 MiB lite bases plus the tier-0 atlases fit in 24 MiB.  The old
    // two-entry cap could permanently starve a third live rider identity even
    // after the texture accounting was fixed; bytes remain the hard limit.
    const cacheCap = [8,10,14,16][tier];
    if (templates.size >= cacheCap) {
      if (a.npc4UpgradeOwner) { npc4SkipUpgrade(a.npc4UpgradeOwner); return; }
      let unused = [...templates.keys()].find(npc4CanEvict);
      if (!unused && tier >= 2 && npc4YieldFullSkins()) return requestBase(a);
      if (!unused) return;
      if (tier >= 2 && unused.endsWith(':0')) npc4UpgradeAfter.set(unused, performance.now() + npc4RetryMs);
      disposeTemplate(templates.get(unused).scene); templates.delete(unused);
    }
    fetching = true;
    npc4PendingTemplates.set(base, (a.useLite ? 1 : 4) * ((a.preset?.look ?? 0) ? 4 : 2) * 1024 * 1024);
    try {
      const entry = catalog.cityCast?.[a.role.base] ?? catalog.assets?.[a.role.base] ?? catalog.assetSource?.[a.role.base];
      const source = entry?.variants?.find(v => v.look === (a.preset?.look ?? 0) && v.face === (a.namedRef ? 1 : 0)) ?? entry;
      const url = typeof source === 'string' ? source : source?.[tier <= 1 || a.useLite ? 'lite' : 'full'];
      const gltf = a.cast ? await acquireCast(assetURL(url)) : await decoder.loadAsync(assetURL(url ?? `assets/npc4_${a.role.base}_l0_f0.glb`));
      if (dead) { disposeTemplate(gltf.scene); return; }
      try {
        if (gltf.animations.some(c => /^idle$/i.test(c.name))) await prepareNpc4Idle(gltf);
        if (gltf.animations.length && maleNpcBase(a.role.base)) {
          const authored = gltf.animations;
          await prepareMaleIdle(gltf, MALE_IDLE_VARIANT);
          gltf.animations = authored; // Sitting/riding retain NPCIDLE1 clips.
        }
      }
      catch (error) { disposeTemplate(gltf.scene); throw error; }
      if (dead) { disposeTemplate(gltf.scene); return; }
      gltf.npcMemory=templateBytes(gltf.scene);
      if (!a.useLite) npc4FullBytes.set(base, gltf.npcMemory.texture);
      while(resident().texture+gltf.npcMemory.texture>memoryLimits[tier]){
        if(a.npc4UpgradeOwner||needsLiteTwin){disposeTemplate(gltf.scene);npc4SkipUpgrade(a.npc4UpgradeOwner??a);return;}
        let unused=[...templates.keys()].find(npc4CanEvict);
        if(!unused&&tier>=2&&npc4YieldFullSkins())continue;
        if(!unused){disposeTemplate(gltf.scene);memoryDeferred.add(base);stats.actorDeferred=(stats.actorDeferred??0)+1;stats.memoryDeferred=(stats.memoryDeferred??0)+1;
          console.warn('[npc4] texture budget exceeded; deferring Meshy source until a resident slot is free');return;}
        if(tier>=2&&unused.endsWith(':0'))npc4UpgradeAfter.set(unused,performance.now()+npc4RetryMs);
        disposeTemplate(templates.get(unused).scene);templates.delete(unused);
      }
      templates.set(base, gltf); npc4LoadedAt.set(base, performance.now()); stats.modelLoads++;
    } catch (error) {
      failures.add(base); stats.modelFailures++;
      if (startupRequest) {
        // Only a startup delivery failure may select the legacy session.  Once
        // Meshy has appeared, a later per-variant failure cannot change the
        // character family while the player is moving through LOD boundaries.
        sessionFallback = true;
        stats.startupFallback = true;
        console.warn('[npc4] startup Meshy delivery failed; keeping one legacy session fallback', error);
        controller.setEnabled(false);
      } else {
        stats.runtimeAssetFailures = (stats.runtimeAssetFailures ?? 0) + 1;
        console.warn('[npc4] Meshy variant unavailable; retaining the current N4 session', error);
      }
    }
    finally { fetching = false; npc4PendingTemplates.delete(base); }
    if (needsLiteTwin && templates.has(base) && !templates.has(templateKey({ ...a, useLite: true }))) {
      await requestBase({ ...a, useLite: true, model: null, npc4VariantOnly: true });
    }
  }
  // Current npc4 atlases are opaque and share one skin/clothes/hair material.
  // Only explicit hair materials may use cutout coverage; never cut the body.
  function configureNpc4HairMaterial(material) {
    if (!/(?:^|[_.\s-])hair(?:$|[_.\s-])|tóc/i.test(material.name ?? '')) return material;
    material.alphaTest = .5;
    const beforeRender = material.onBeforeRender;
    material.onBeforeRender = function(renderer, ...args) {
      beforeRender?.call(this, renderer, ...args);
      // MSAA is on SceneAOPass.sceneRT at TIER 2–3; the canvas is not antialiased.
      const target = renderer.getRenderTarget();
      this.alphaToCoverage = TIER >= 2 && (target
        ? target.samples > 1
        : renderer.getContext().getContextAttributes()?.antialias === true);
    };
    return material;
  }
  function setModel(a, lod = 'near') {
    if (a.model || !templates.has(templateKey(a))) return;
    const source = templates.get(templateKey(a)), model = cloneRig(source.scene), lodGeometries = [];
    // All 3D distances keep the complete source surface and skeleton.  The
    // existing lite GLB is already simplified; dropping triangles is not LOD.
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    if (!(size.y > .1)) return;
    const heights = { P1: 1.59, P2: 1.64, P3: 1.84, P4: 1.67, P5: 1.65, P6: 1.75, P7: 1.54, P8: 1.58 };
    const targetHeight=a.cast?castHeights[a.role.base]:a.role.base==='P3'&&a.role.id!=='17'?1.73:heights[a.role.base]??1.7;
    const scale = targetHeight / size.y;
    model.scale.multiplyScalar(scale * (a.scale || 1)); if(a.role.base==='P3' && a.role.id!=='17')model.scale.x*=.93; model.position.set(-((box.min.x + box.max.x) / 2) * scale * (a.scale || 1), -box.min.y * scale * (a.scale || 1), -((box.min.z + box.max.z) / 2) * scale * (a.scale || 1));
    const group = new THREE.Group(); group.add(model); group.name = `${a.id}:mesh`; root.add(group); a.model = group;
    a.modelSourceKey = templateKey(a);
    a.meshFade = { value: 1 };
    a.modelBaseY = model.position.y;
    a.modelBones = {}; a.headPose = null;
    a.maleIdleClip = source.maleIdleClip;
    a.maleIdlePose = source.createMaleIdlePose?.(model, a.preset?.identitySeed ?? a.id) ?? null;
    model.traverse(o => {
      if (!o.isBone) return;
      if (/head/i.test(o.name)) a.modelBones.head ??= o;
      if (/rightarm|upperarm_r|upperarm\.r|armr/i.test(o.name)) a.modelBones.armR ??= o;
      if (/leftarm|upperarm_l|upperarm\.l|arml/i.test(o.name)) a.modelBones.armL ??= o;
      if (/spine|torso/i.test(o.name)) a.modelBones.torso ??= o;
      if(/^LeftHand$/i.test(o.name))a.modelBones.handL=o;
      if(/^RightHand$/i.test(o.name))a.modelBones.handR=o;
      if (/leftupleg|thigh_l|legl/i.test(o.name)) a.modelBones.legL ??= o;
      if (/rightupleg|thigh_r|legr/i.test(o.name)) a.modelBones.legR ??= o;
      if (/leftleg$|leftshin|shin_l|calf_l/i.test(o.name)) a.modelBones.shinL ??= o;
      if (/rightleg$|rightshin|shin_r|calf_r/i.test(o.name)) a.modelBones.shinR ??= o;
    });
    const prop = a.role.loop === 'ride' ? null : makeWorkProp(a.role.prop ?? '');
    if (prop) {
      let socket = null;
      const headProp = /helmet|hat/i.test(String(a.role.prop));
      const torsoProp = /guitar|backpack|satchel/i.test(String(a.role.prop));
      model.traverse(o => { if (o.isBone && (headProp ? /head/i.test(o.name) : torsoProp ? /spine|torso/i.test(o.name) : /righthand|hand_r|hand\.r|handr/i.test(o.name))) socket ??= o; });
      if (socket) { socket.add(prop); prop.scale.setScalar(1 / scale); prop.position.set(0, 0, torsoProp ? (a.role.prop==='guitar'?.16:-.15) / scale : 0);if(headProp){model.updateMatrixWorld(true);const top=socket.getWorldPosition(new THREE.Vector3());top.y=targetHeight-.09;socket.worldToLocal(top);prop.position.copy(top);} }
      else { model.add(prop); prop.scale.setScalar(1 / scale); prop.position.set(.22 / scale, 1 / scale, .1 / scale); }
      if(a.role.prop==='guitar')prop.rotation.z=Math.PI/2-.12;
      if(a.role.prop==='parcel'&&a.modelBones.handL&&a.modelBones.handR){a.model.add(prop);prop.scale.setScalar(1);a.twoHandProp=true;}
      a.modelProp = prop;
      if(!a.cast&&a.role.id==='17'&&a.modelBones.head){a.hardhat=makeWorkProp('helmet');a.hardhat.scale.setScalar(1/scale);model.updateMatrixWorld(true);const top=a.modelBones.head.getWorldPosition(new THREE.Vector3());top.y=targetHeight-.09;a.modelBones.head.worldToLocal(top);a.hardhat.position.copy(top);a.modelBones.head.add(a.hardhat);}
    }
    const leftKind=a.role.prop==='ladle'?'bowl':a.role.prop==='kettle'||a.role.id==='08'?'cup':null;
    if(leftKind&&a.modelBones.handL){a.modelLeftProp=makeWorkProp(leftKind);a.modelLeftProp.scale.setScalar(1/scale);a.modelLeftProp.position.set(0,0,0);a.modelBones.handL.add(a.modelLeftProp);}
    // Small head-bone variation changes geometry silhouette without touching UV/skin weights.
    model.traverse(o => { if (o.isBone && /head/i.test(o.name)) { const f = a.namedRef ? 1.035 + ((a.preset?.identitySeed ?? 0) % 13) * .005 : a.preset?.face ? .97 : 1.03; a.faceRest = o.scale.clone(); a.faceFactor = f; if (!a.namedRef && !a.useLite) o.scale.setScalar(npc4HeadScale(a)); else { o.scale.x *= f; o.scale.z *= 2 - f; } } });
    a.ownedGeometries = lodGeometries; a.ownedMaterials = [];
    model.traverse(o => {
      if (!o.isSkinnedMesh || !o.geometry.attributes.skinIndex) return;
      if(a.cast){
        if(a.role.base==='P15'&&a.role.id==='25'){o.material=guardShirt(o.material,o.geometry);a.ownedMaterials.push(o.material);}
        return;
      }
      const g = o.geometry.clone(), pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      g.computeBoundingBox(); const box = g.boundingBox, h = box.max.y - box.min.y, center = (box.min.x + box.max.x) / 2;
      const mask = new Float32Array(pos.count), channels = ['getX', 'getY', 'getZ', 'getW'];
      const softSurface = !a.namedRef && !a.useLite;
      for (let i = 0; i < pos.count; i++) {
        const relY = (pos.getY(i) - box.min.y) / h;
        if(a.preset?.hair&&relY>.9){let head=0;for(const ch of channels)if(/^Head$/i.test(o.skeleton.bones[si[ch](i)]?.name??''))head+=sw[ch](i);if(softSurface){const t=Math.min(1,(relY-.9)/.1),w=THREE.MathUtils.smoothstep(head,.5,.9);pos.setXYZ(i,center+(pos.getX(i)-center)*(1+.05*t*w),pos.getY(i)+h*.015*t*t*w,pos.getZ(i)-h*.008*t*t*w);}else if(head>.7){const t=Math.min(1,(relY-.9)/.1);pos.setXYZ(i,center+(pos.getX(i)-center)*(1+.05*t),pos.getY(i)+h*.015*t*t,pos.getZ(i)-h*.008*t*t);}}
        if (!softSurface && (relY < .07 || relY > .71 || Math.abs(pos.getX(i) - center) > (box.max.x - box.min.x) * .24)) continue;
        let clothWeight = 0;
        for (const ch of channels) if (/spine|hips|chest|thigh|upleg/i.test(o.skeleton.bones[si[ch](i)]?.name ?? '')) clothWeight += sw[ch](i);
        if (softSurface) {
          const band = THREE.MathUtils.smoothstep(relY,.07,.10) * (1-THREE.MathUtils.smoothstep(relY,.68,.71))
            * (1-THREE.MathUtils.smoothstep(Math.abs(pos.getX(i)-center)/(box.max.x-box.min.x),.21,.24));
          mask[i] = THREE.MathUtils.smoothstep(clothWeight,.4,.8) * band;
        } else mask[i] = clothWeight > .6 ? 1 : 0;
      }
      // Explicit clothing-only mask excludes head, hands and feet; shared source textures stay immutable.
      if(a.preset?.hair){pos.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();}
      g.setAttribute('aNpcCloth', new THREE.BufferAttribute(mask, 1)); o.geometry = g; a.ownedGeometries.push(g);
      const tint = new THREE.Color(a.role.id==='22'?0xe5e8df:a.role.id==='21'?0x6faaa9:a.role.id==='25'?0x70787c:a.role.id==='17'?0xcba04b:SHIRTS[a.preset?.outfit ?? Number(a.role.id) % 4]);
      const materials = (Array.isArray(o.material) ? o.material : [o.material]).map(original => {
        const material = actorMaterial(original.clone());
        const compile = material.onBeforeCompile, cacheKey = material.customProgramCacheKey();
        material.onBeforeCompile = function(shader, renderer) {
          compile.call(this, shader, renderer);
          shader.uniforms.uNpcClothTint = { value: tint }; shader.uniforms.uNpcClothSolid = { value: ['21','22','25','17'].includes(a.role.id) ? .85 : 0 };
          shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aNpcCloth; varying float vNpcCloth;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNpcCloth = aNpcCloth;');
          shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uNpcClothTint; uniform float uNpcClothSolid; varying float vNpcCloth;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), vec3(0.55) + uNpcClothTint * 0.65, vNpcCloth); diffuseColor.rgb=mix(diffuseColor.rgb,uNpcClothTint,vNpcCloth*uNpcClothSolid);');
        };
        material.customProgramCacheKey = () => cacheKey + ':npc4_clothmask_v1'; a.ownedMaterials.push(material); return material;
      });
      o.material = Array.isArray(o.material) ? materials : materials[0];
    });
    // A complementary screen-door mask crossfades every model/prop material
    // against its far atlas instance without changing transparency programs.
    model.traverse(o => {
      if (!o.isMesh) return;
      const materials = (Array.isArray(o.material) ? o.material : [o.material]).map(original => {
        let material = original;
        if (!a.ownedMaterials.includes(material)) { material=original.clone(); a.ownedMaterials.push(material); }
        configureNpc4HairMaterial(material);
        const compile=material.onBeforeCompile, cacheKey=material.customProgramCacheKey();
        material.onBeforeCompile=function(shader,renderer){
          compile.call(this,shader,renderer);
          shader.uniforms.uNpcMeshFade=a.meshFade;
          shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float uNpcMeshFade;').replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nif(fract(dot(floor(gl_FragCoord.xy),vec2(.75487766,.56984029))) >= uNpcMeshFade) discard;');
        };
        material.customProgramCacheKey=()=>cacheKey+':npc4_dither_v1';
        return material;
      });
      o.material=Array.isArray(o.material)?materials:materials[0];
    });
    if (source.animations.length) {
      a.mixer = new THREE.AnimationMixer(model);
      a.clips = source.animations;
      a.standingClips = source.standingClips ??= a.cast ? cityStandingClips(source) : crowdStandingClips(source);
      playWorkClip(a);
    }
    if (a.role.loop === 'ride') {
      a.trafficHelmet = attachHelmet(group, a.modelBones.head, { tier, seed: a.helmetSeed, ownedGeometry: true });
      a.trafficHelmet?.set({ mounted: true, type: 'motorbike', role: a.passenger ? 'passenger' : 'driver' });
    }
  }
  // Every visible N4 LOD uses a clone of the same Meshy source.  The lite GLB
  // is still the Meshy character (shared materials/pose), rather than the old
  // pedestrian kit.  Far actors update less often to keep the frame budget.
  function renderMeshyActor(a, lod, dt, time) {
    if (sessionFallback) {
      ensureRig(a);
      a.rig.group.visible = true;
      a.rig.group.position.set(a.x, a.y, a.z);
      a.rig.group.rotation.y = a.yaw;
      if (lod === 'near' && !a.sit) a.rig.animate(dt, a.walking ? .65 : 0, time + Number(a.role.id));
      return true;
    }
    // Keep the displayed skin until its replacement template is resident.
    // Tier 0/1 and named identities retain their original fixed variant.
    if (tier >= 2 && !a.namedRef) { npc4SelectNearSkin(a, lod); a.useLite = npc4WantsLite(a, tier, lod); }
    else a.useLite ??= npc4WantsLite(a, tier, lod);
    // Near and mid share the same skinned Meshy actor.  Keeping that actor
    // across the boundary preserves identity, clothing, and seated poses while
    // the update interval supplies the cheaper mid-tier cadence.
    requestBase(a); if (!a.model) setModel(a, lod); if (a.model) a.modelLod = lod;
    if (!a.model) return false; // async source is still loading; never show a different family
    const target = a.model;
    if(a.cast)target.userData.castBase=a.role.base;
    target.visible = true;
    target.position.set(a.x, a.y, a.z);
    target.rotation.order = 'YZX';
    target.rotation.set(0, a.yaw, a.lean || 0);
    target.userData.hpLod = lod;
    // Capture the bind/rest transforms before the first mixer tick, including
    // standing story actors that may receive storySeat later in the session.
    npc4SeatRest(a);
    if (a.headPose?.bone === a.modelBones?.head) a.headPose.bone.quaternion.copy(a.headPose.quaternion);
    a.maleIdlePose?.restore();
    a.tick += dt;
    const interval = lod === 'near' ? 1 / 30 : lod === 'mid' ? 1 / 12 : 1 / 5;
    if (a.tick >= interval) {
      if (a.mixer) { playWorkClip(a); a.mixer.update(a.tick); alignSoles(a); }
      else if (lod === 'near' && !a.sit) { a.rig?.animate(a.tick, a.walking ? .65 : 0, time + Number(a.role.id)); }
      a.tick = 0;
    }
    if (a.modelBones?.head && a.faceRest) { if (!a.namedRef && !a.useLite) a.modelBones.head.scale.setScalar(npc4HeadScale(a)); else { a.modelBones.head.scale.copy(a.faceRest); a.modelBones.head.scale.x *= a.faceFactor; a.modelBones.head.scale.z *= 2 - a.faceFactor; } }
    a.maleIdlePose?.apply(dt, !a.sit && a.role.loop !== 'ride' && a.clip?.name === 'Idle' && !a.walking);
    if (a.sit) npc4StoolPose(a);
    else turnHead(a);
    return true;
  }
  const npc4SeatRests = new WeakMap();
  function npc4SeatRest(a) {
    const group=a.model,model=group?.children[0];
    if(!model)return null;
    let rest=npc4SeatRests.get(group);
    if(!rest){
      // A resident skin swap may already have called mixer.setTime(). The
      // immutable template still owns the actual rest TRS in that case.
      const source=templates.get(a.modelSourceKey)?.scene,bones=[];
      model.traverse(b=>{if(b.isBone){const base=source?.getObjectByName(b.name)??b;bones.push([b,base.position.clone(),base.quaternion.clone(),(/head/i.test(b.name)?b:base).scale.clone()]);}});
      rest={bones,position:model.position.clone(),pose:null,key:null};npc4SeatRests.set(group,rest);
    }
    if(!a.sit&&rest.pose){
      for(const [b,p,q,s] of rest.bones){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}
      model.position.copy(rest.position);rest.pose=null;rest.key=null;
    }
    return rest;
  }
  function npc4SeatAim(bone,child,target) {
    const start=bone.getWorldPosition(new THREE.Vector3()),from=child.getWorldPosition(new THREE.Vector3()).sub(start),to=target.clone().sub(start);
    if(from.lengthSq()<1e-10||to.lengthSq()<1e-10)return;
    const turn=new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()),parent=bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));bone.updateMatrixWorld(true);
  }
  // Solve in world space, then conjugate the turn into the actual parent
  // frame. Meshy thigh rest quaternions are almost a half turn, not kit axes.
  function npc4SeatJoint(start,target,upper,lower,pole,limits) {
    const axis=target.clone().sub(start),raw=axis.length(),distance=Math.max(Math.abs(upper-lower)+.0001,Math.min(raw,(upper+lower)*.98));
    axis.normalize();target.copy(start).addScaledVector(axis,distance);
    const along=(upper*upper-lower*lower+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,upper*upper-along*along));
    const bend=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize();
    if(limits&&height>1e-6){
      const centreY=start.y+axis.y*along,currentY=centreY+bend.y*height;
      const wanted=Math.max(limits.min,Math.min(limits.max,currentY));
      if(Math.abs(wanted-currentY)>1e-6){
        const up=new THREE.Vector3(0,1,0).addScaledVector(axis,-axis.y).normalize();
        const lateral=new THREE.Vector3().crossVectors(up,axis).normalize();
        if(lateral.dot(limits.side)<0)lateral.negate();
        const amount=Math.max(-1,Math.min(1,(wanted-centreY)/Math.max(1e-6,height*up.y)));
        bend.copy(up).multiplyScalar(amount).addScaledVector(lateral,Math.sqrt(1-amount*amount));
      }
    }
    return start.clone().addScaledVector(axis,along).addScaledVector(bend,height);
  }
  function npc4StoolPose(a) {
    const group=a.model,model=group?.children[0],hips=model?.getObjectByName('Hips'),rest=npc4SeatRest(a);
    if(!hips||!rest)return false;
    const seat=a.seatAt??{x:a.x,z:a.z},top=Math.max(.25,Math.min(.50,a.seatTop??.28));
    const key=JSON.stringify([a.x,a.y,a.z,a.yaw,seat.x,seat.z,top,a.feetAvoid,a.kneeMax]);
    if(rest.key===key&&rest.pose){
      model.position.copy(rest.pose.position);
      for(const [b,p,q,s] of rest.pose.bones){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}
      return true;
    }
    for(const [b,p,q,s] of rest.bones){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}
    model.position.copy(rest.position);group.updateMatrixWorld(true);
    const groupQ=group.getWorldQuaternion(new THREE.Quaternion()),parentQ=hips.parent.getWorldQuaternion(new THREE.Quaternion());
    const feet=['LeftFoot','RightFoot'].map(name=>model.getObjectByName(name));
    if(feet.some(b=>!b))return false;
    const footRest=feet.map((b,i)=>{
      const ankle=b.getWorldPosition(new THREE.Vector3()),toe=model.getObjectByName(i?'RightToeBase':'LeftToeBase')?.getWorldPosition(new THREE.Vector3());
      // Normalise the rest ankle to the lowest foot joint. A GLB's skinned
      // bounding box can extend below its rest bones and is not ankle height.
      return {q:b.getWorldQuaternion(new THREE.Quaternion()),height:Math.max(.04,Math.min(.15,ankle.y-Math.min(ankle.y,toe?.y??ankle.y)+.025))};
    });
    const lean=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0).applyQuaternion(groupQ),.15);
    hips.quaternion.premultiply(parentQ.clone().invert().multiply(lean).multiply(parentQ));group.updateMatrixWorld(true);
    const target=new THREE.Vector3(seat.x-Math.sin(a.yaw)*.04,a.y+top+.08,seat.z-Math.cos(a.yaw)*.04);
    model.position.add(model.parent.worldToLocal(target.clone()).sub(model.parent.worldToLocal(hips.getWorldPosition(new THREE.Vector3()))));
    group.updateMatrixWorld(true);
    const seatOrigin=new THREE.Vector3(seat.x,a.y,seat.z),inverseQ=groupQ.clone().invert();
    const toWorld=p=>p.clone().applyQuaternion(groupQ).add(seatOrigin),toLocal=p=>p.clone().sub(seatOrigin).applyQuaternion(inverseQ);
    const boxes=a.feetAvoid??[],inside=(p,b,margin=.06)=>p.x>=b.x0-margin&&p.x<=b.x1+margin&&p.z>=b.z0-margin&&p.z<=b.z1+margin;
    const knees=[];
    for(let i=0;i<2;i++){
      const side=i===0?1:-1,upper=model.getObjectByName(i?'RightUpLeg':'LeftUpLeg'),lower=model.getObjectByName(i?'RightLeg':'LeftLeg'),end=feet[i];
      if(!upper||!lower)return false;
      const start=upper.getWorldPosition(new THREE.Vector3()),mid=lower.getWorldPosition(new THREE.Vector3()),tip=end.getWorldPosition(new THREE.Vector3());
      const upperLen=start.distanceTo(mid),lowerLen=mid.distanceTo(tip);
      let x=side*.14,z=.35,joint,ankle,ceilingPass=false;
      // The cap and avoid boxes are tiny seat-local constraints, solved only
      // when the model or seat parameters change, never in the steady frame.
      for(let attempt=0;attempt<48;attempt++){
        ankle=toWorld(new THREE.Vector3(x,footRest[i].height,z));
        const pole=new THREE.Vector3(side*.08,1,1).applyQuaternion(groupQ);
        const minKnee=top<=.30?target.y:a.y+top-.05;
        joint=npc4SeatJoint(start,ankle,upperLen,lowerLen,pole,{
          min:minKnee,max:ceilingPass?a.y+a.kneeMax-.00001:Infinity,side:new THREE.Vector3(side,0,0).applyQuaternion(groupQ)});
        if(a.kneeMax!=null&&joint.y>a.y+a.kneeMax+.000001&&z>.22){z=Math.max(.22,z-.01);ceilingPass=true;continue;}
        const kneeLocal=toLocal(joint),ankleLocal=toLocal(ankle);
        const kneeBox=boxes.find(b=>inside(kneeLocal,b)),footBox=boxes.find(b=>inside(ankleLocal,b));
        if(kneeBox||footBox){
          const b=kneeBox??footBox,bound=side>0?b.x1+.075:b.x0-.075;
          x=side>0?Math.max(x+.025,bound):Math.min(x-.025,bound);
          if(Math.abs(x)>.34)z=Math.max(.22,z-.015);
          continue;
        }
        if(joint.y<minKnee&&z<.38){z=Math.min(.38,z+.01);continue;}
        break;
      }
      npc4SeatAim(upper,lower,joint);npc4SeatAim(lower,end,ankle);
      // Keep the sole in its rest world orientation after changing both legs.
      end.quaternion.copy(end.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(footRest[i].q));end.updateMatrixWorld(true);
      knees.push(lower.getWorldPosition(new THREE.Vector3()));
    }
    for(let i=0;i<2;i++){
      const side=i===0?1:-1,upper=model.getObjectByName(i?'RightArm':'LeftArm'),lower=model.getObjectByName(i?'RightForeArm':'LeftForeArm'),end=model.getObjectByName(i?'RightHand':'LeftHand');
      if(!upper||!lower||!end)continue;
      const start=upper.getWorldPosition(new THREE.Vector3()),mid=lower.getWorldPosition(new THREE.Vector3()),tip=end.getWorldPosition(new THREE.Vector3());
      const hand=toLocal(knees[i]);hand.x-=side*.015;hand.y+=.045;hand.z-=.055;
      const goal=toWorld(hand),joint=npc4SeatJoint(start,goal,start.distanceTo(mid),mid.distanceTo(tip),new THREE.Vector3(side*.8,-.6,-.2).applyQuaternion(groupQ));
      npc4SeatAim(upper,lower,joint);npc4SeatAim(lower,end,goal);
    }
    rest.key=key;rest.pose={position:model.position.clone(),bones:rest.bones.map(([b])=>[b,b.position.clone(),b.quaternion.clone(),b.scale.clone()])};
    return true;
  }
  let lastGlobalGreet = -Infinity,avoidAt=0;const crowdGrid=new Map();
  const cellKey=(x,z)=>Math.floor(x/2)+':'+Math.floor(z/2);
  function occupiedNow(x,z,self){const ix=Math.floor(x/2),iz=Math.floor(z/2);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const other of crowdGrid.get((ix+dx)+':'+(iz+dz))??[])if(other!==self&&Math.hypot(other.x-x,other.z-z)<1.4)return true;return false;}

  const bikeNear=[12,16,20,24][tier],bikeDraw=[170,170,230,260][tier];
  const riderContactCache=new Map();
  const rideContact=(kind,passenger)=>{
    const key=`${kind}:${passenger?1:0}`;
    if(!riderContactCache.has(key))riderContactCache.set(key,riderContacts(kind,passenger,0));
    return riderContactCache.get(key);
  };
  let chosenRiders=new Set(),modelRiders=new Set(),riderPrepAt=0,riderFarAt=0,nextFarCrowdAt=0;
  function prepareRiders(agents,camera){
    if(!enabled)return;
    const started=performance.now();
    if(started<riderPrepAt)return;
    riderPrepAt=started+150;
    const p=camera.position??camera;
    const bikes=agents.filter(a=>a.type==='bike').map(a=>({a,d:Math.hypot(a.x-p.x,a.z-p.z)})).sort((a,b)=>a.d-b.d);
    // Distance controls 3D versus atlas; nearby people are always represented.
    chosenRiders=new Set(bikes.filter(v=>v.d<bikeNear+5).map(v=>v.a));
    // The cap limits animation work, not whether a nearby person exists.  All
    // chosen riders receive a Meshy clone; pose updates are already throttled
    // by ridePoseState and the shared source template keeps geometry resident.
    modelRiders=new Set(chosenRiders);
    const farMeshCap = [0, 2, 4, 8][tier];
    for(const [index,{a}] of bikes.entries()){
      a.npc4Skinned=true;a.npc4RiderFar=!chosenRiders.has(a);
      a.npc4RiderModel = a.npc4RiderFar && index < chosenRiders.size + farMeshCap;
    }
    stats.riderPrepMs=performance.now()-started;
  }
  function makeRider(agent,passenger=false){
    const seed=agent.audioId+(passenger?17:0),female=passenger?agent.audioRole!=='V14':agent.audioRole==='V14';
    const bases=female?['P2','P6','P1']:['P3','P4'],base=bases[seed%bases.length];
    const role={id:String((seed%40)+1).padStart(2,'0'),base,loop:'ride',prop:'helmet',schedule:[[0,24]]};
    const a={id:`rider:${agent.audioId}${passenger?':p':''}`,role,preset:{look:0,face:seed%2,outfit:seed%4,hair:seed%3},
      scale:1,lod:'near',state:'WORK',tick:1,rig:null,model:null,mixer:null,x:agent.x,y:agent.y,z:agent.z,yaw:agent.h,helmetSeed:seed,passenger};
    (passenger?riderPassengers:riderActors).set(agent,a);return a;
  }
  function poseRider(a,agent,passenger=false){
    const group=a.model,model=group?.children[0],hips=model?.getObjectByName('Hips');
    if(!model||!hips)return false;
    const chains=[['LeftArm','LeftForeArm','LeftHand',1],['RightArm','RightForeArm','RightHand',-1],
      ['LeftUpLeg','LeftLeg','LeftFoot',1],['RightUpLeg','RightLeg','RightFoot',-1]].map(([u,l,p,side])=>[model.getObjectByName(u),model.getObjectByName(l),model.getObjectByName(p),side]);
    if(chains.some(c=>c.slice(0,3).some(b=>!b)))return false;
    a.rideRest??=(()=>{const out=[];model.traverse(o=>{if(o.isBone)out.push([o,o.position.clone(),o.quaternion.clone()]);});return out;})();
    for(const [bone,position,quaternion] of a.rideRest){bone.position.copy(position);bone.quaternion.copy(quaternion);}
    model.position.y=a.modelBaseY;
    group.updateMatrixWorld(true);
    const c=rideContact(agent.kind,passenger),seat=new THREE.Vector3(0,c.seat[1],c.seat[2]);
    const hip=hips.getWorldPosition(new THREE.Vector3()),targetSeat=group.localToWorld(seat);
    model.position.add(model.parent.worldToLocal(targetSeat).sub(model.parent.worldToLocal(hip)));
    hips.rotation.x+=passenger?.02:agent.kind==='bigscooter'?.35:.24;
    group.updateMatrixWorld(true);
    const shoulder=new THREE.Vector3(),elbow=new THREE.Vector3(),hand=new THREE.Vector3(),target=new THREE.Vector3();
    const axis=new THREE.Vector3(),bend=new THREE.Vector3(),parentQ=new THREE.Quaternion(),turn=new THREE.Quaternion(),localTurn=new THREE.Quaternion();
    const aim=(bone,child,point)=>{
      bone.getWorldPosition(shoulder);child.getWorldPosition(elbow);
      const from=elbow.sub(shoulder).normalize(),to=point.clone().sub(shoulder).normalize();
      if(from.lengthSq()<.5||to.lengthSq()<.5)return;
      turn.setFromUnitVectors(from,to);bone.parent.getWorldQuaternion(parentQ);
      localTurn.copy(parentQ).invert().multiply(turn).multiply(parentQ);bone.quaternion.premultiply(localTurn);bone.updateMatrixWorld(true);
    };
    const solve=(chain,local,bendDir)=>{
      const [upper,lower,end,side]=chain;
      upper.getWorldPosition(shoulder);lower.getWorldPosition(elbow);end.getWorldPosition(hand);
      target.set(side*local[0],local[1],local[2]);group.localToWorld(target);
      const aLen=shoulder.distanceTo(elbow),bLen=elbow.distanceTo(hand);
      axis.copy(target).sub(shoulder);const distance=Math.max(.01,Math.min(axis.length(),aLen+bLen-.005));axis.normalize();
      const along=(aLen*aLen-bLen*bLen+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,aLen*aLen-along*along));
      group.getWorldQuaternion(parentQ);bend.set(side*bendDir[0],bendDir[1],bendDir[2]).applyQuaternion(parentQ).addScaledVector(axis,-bend.dot(axis)).normalize();
      const joint=shoulder.clone().addScaledVector(axis,along).addScaledVector(bend,height);
      aim(upper,lower,joint);aim(lower,end,target);
    };
    for(const chain of chains.slice(0,2))solve(chain,passenger?[.15,c.seat[1]-.08,c.seat[2]+.14]:[c.grip[0],c.grip[1]+.025,c.grip[2]-.05],[.8,-.6,-.2]);
    for(const chain of chains.slice(2))solve(chain,[c.foot[0],c.foot[1],c.foot[2]],[.3,0,1]);
    return true;
  }
  function updateRiders(agents,camera,dt,player){
    if(!enabled)return;
    const started=performance.now(),refreshFar=started>=riderFarAt;
    if(refreshFar)riderFarAt=started+66;
    if(!refreshFar&&!chosenRiders.size&&!riderActors.size&&!riderPassengers.size){stats.riderCpuMs=performance.now()-started;return;}
    const p=camera.position??camera,seen=new Set();let nf=0,nn=0,models=0;
    const farPerson=(agent,passenger=false)=>{
      if(nf>=1040)return;
      const pose=agent.renderPose??agent;
      const seed=agent.audioId+(passenger?17:0),base=agent.audioRole==='V14'?[1,5,0][seed%3]:[2,3][seed%2];
      const c=rideContact(agent.kind,passenger),offset=c.seat[2];
      const relative=Math.atan2(p.x-pose.x,p.z-pose.z)-pose.h,view=((Math.round(relative/(Math.PI/4))%8)+8)%8;
      v.position.set(pose.x+Math.sin(pose.h)*offset,agent.y+.22,pose.z+Math.cos(pose.h)*offset);
      v.rotation.set(0,Math.atan2(p.x-v.position.x,p.z-v.position.z),0);v.scale.setScalar(1);v.updateMatrix();
      riderFar.setMatrixAt(nf,v.matrix);riderCells.setXY(nf,view,7-base);nf++;
    };
    const nearPerson=(agent,passenger=false,forceFarMeshy=false)=>{
      const map=passenger?riderPassengers:riderActors,a=map.get(agent)??makeRider(agent,passenger),pose=agent.renderPose??agent;
      seen.add(agent);a.x=pose.x;a.y=agent.y;a.z=pose.z;a.yaw=pose.h;
      const meshSession = !sessionFallback;
      // Low tiers retain lite. Higher tiers request the nearest bounded ring;
      // resident swaps reset the seated joints before this frame draws them.
      a.useLite = tier <= 1;
      if (tier >= 2) { a.npc4CamDist = Math.hypot(a.x-p.x,a.z-p.z); a.npc4QualityLod = 'near'; }
      if (!meshSession) ensureRig(a);
      if(modelRiders.has(agent)||forceFarMeshy){requestBase(a);setModel(a);}
      else if(a.model){releaseActor(a,root);if(!meshSession)ensureRig(a);}
      const target=a.model??a.rig?.group;
      if(!target)return;
      target.position.set(pose.x,agent.y,pose.z);target.rotation.order='YZX';target.rotation.set(0,pose.h,agent.lean||0);
      let posed=false;
      if(a.model){
        // Riding joints are fixed to seat, grips and footrests in bike-local
        // space. The parent transform follows the moving bike every frame.
        const poseState='seated';
        if(a.ridePoseState!==poseState){posed=poseRider(a,agent,passenger);if(posed)a.ridePoseState=poseState;}
        else posed=true;
        a.model.visible=posed;if(posed)models++;
      }
      if(a.rig){a.rig.group.visible=!a.model||!posed;
        if(a.rig.group.visible){a.rig.ride(true,{type:agent.kind,passenger,stopped:agent.v<.2});a.rig.group.position.copy(target.position);a.rig.group.rotation.copy(target.rotation);}}
      nn++;
    };
    for(const agent of agents){
      if(agent.type!=='bike'||!agent.npc4Skinned||Math.hypot(agent.x-player.x,agent.z-player.z)>bikeDraw)continue;
      if(agent.npc4RiderFar){
        if(agent.npc4RiderModel){
          // Keep Meshy riders alive between the 66 ms atlas refreshes and move
          // their parent with the bike every frame.  Cleanup must see both the
          // rider and passenger on those skipped refreshes.
          nearPerson(agent,false,true);
          if((agent.opt|0)&1)nearPerson(agent,true,true);
        } else if(refreshFar){
          farPerson(agent);if((agent.opt|0)&1)farPerson(agent,true);
        }
      }else if(chosenRiders.has(agent)){
        nearPerson(agent);if((agent.opt|0)&1)nearPerson(agent,true);
      }
    }
    for(const [agent,a] of riderActors)if(!seen.has(agent)){releaseActor(a,root);riderActors.delete(agent);}
    for(const [agent,a] of riderPassengers)if(!seen.has(agent)||!((agent.opt|0)&1)){releaseActor(a,root);riderPassengers.delete(agent);}
    if(refreshFar){riderFar.count=nf;riderCells.needsUpdate=true;riderFar.instanceMatrix.needsUpdate=true;}
    stats.riderNear=nn;stats.riderFar=riderFar.count;stats.riderModels=models;
    stats.riderKitFallback=agents.filter(a=>a.type==='bike'&&!a.npc4Skinned).length;
    stats.riderCpuMs=performance.now()-started;
  }

  function updateTrafficWalkers(agents,camera,dt,time,player){
    if(!enabled)return;
    const started=performance.now();
    const p=camera.position??camera,visible=agents.filter(a=>a.type==='walk'&&Number.isFinite(a.y)&&Math.hypot(a.x-player.x,a.z-player.z)<160)
      .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)).slice(0,walkerReserve);
    const seen=new Set(visible);let near=0,mid=0,distant=0;
    for(const agent of visible){
      let a=trafficWalkers.get(agent);
      if(!a){
        const seed=(agent.audioId??Math.abs(Math.floor(agent.x*71+agent.z*29)))>>>0;
        const base=['P1','P2','P3','P4','P6','P7'][seed%6],role=roles.find(r=>r.base===base&&!r.featureGate)??roles[0];
        a={id:`traffic:${seed}`,role:{...role,base,prop:null,loop:'commute'},preset:{look:seed%3,face:seed%2,outfit:(seed>>2)%4,hair:(seed>>4)%3},
          scale:agent.sc||1,lod:'hidden',state:'COMMUTE',tick:0,rig:null,model:null,mixer:null,walking:true,speed:agent.walkV??1.25};
        trafficWalkers.set(agent,a);
      }
      a.x=agent.x;a.z=agent.z;a.y=agent.y;a.yaw=agent.h;a.speed=agent.v??agent.walkV??1.25;
      a.walking=a.speed>.05;a.state=a.walking?'COMMUTE':'BREAK';
      const distance=Math.hypot(a.x-p.x,a.z-p.z);
      let lod=chooseLOD(distance,a.lod,tier);
      if(lod==='near'&&stats.near+near>=budget.near)lod='mid';
      if(lod==='mid'&&stats.mid+mid>=budget.mid)lod='far';
      if(lod==='far'&&stats.far+distant>=budget.far)lod='hidden';
      if(lod==='hidden') releaseActor(a,root);
      a.lod=lod;
      if(lod==='near') { if (renderMeshyActor(a,lod,dt,time)) near++; }
      else if(lod==='mid') { if (renderMeshyActor(a,lod,dt,time)) mid++; }
      else if(lod==='far') { if (renderMeshyActor(a,lod,dt,time)) distant++; }
    }
    for(const [agent,a] of trafficWalkers)if(!seen.has(agent)){releaseActor(a,root);trafficWalkers.delete(agent);}
    stats.trafficWalkNear=near;stats.trafficWalkMid=mid;stats.trafficWalkFar=distant;
    stats.oldWalkers=0;stats.active=stats.total+near+mid+distant;stats.walkerSource=sessionFallback?'legacy-session':'meshy';
    stats.trafficWalkCpuMs=performance.now()-started;
  }

  function update(dt, time, player, hour, camera, interacting = false) {
    if (!enabled) return;
    // Distant atlas/kit residents need fewer pose and placement updates. A
    // nearby skinned actor or an interaction still follows every frame.
    if(tier>=2&&!interacting&&stats.near===0&&time<nextFarCrowdAt)return;
    nextFarCrowdAt=time+.05;
    const started = performance.now();
    const viewPos = camera.position ?? camera;
    if (camera.isCamera) { camera.updateMatrixWorld(); projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(projection); }
    const pool = localActors(viewPos);
    for (const a of pool) {
      if(a.namedRef){
        const s=a.namedRef.data.storySeat,changed=s?a.storySeatKey!==JSON.stringify(s):!!a.storySeatActive;
        if(s){
          a.x=s.x;a.z=s.z;a.yaw=s.yaw;a.sit=true;a.seatAt={x:s.x,z:s.z};a.seatTop=s.seatTop??.28;a.feetAvoid=s.feetAvoid;a.kneeMax=s.kneeMax;a.storySeatActive=true;
        }else if(a.storySeatActive){a.sit=false;a.seatAt=undefined;a.seatTop=undefined;a.feetAvoid=undefined;a.kneeMax=undefined;a.storySeatActive=false;}
        if(s||a.namedRef.data.storyAnchor){const p=s??a.namedRef.data.storyAnchor;a.x=p.x;a.z=p.z;a.home={x:p.x,z:p.z};a.y=world.footSurfaceY(a.x,a.z,world.groundHeight(a.x,a.z));}
        if(changed){a.storySeatKey=JSON.stringify(s??null);if(a.mixer)playWorkClip(a);a.rig?.sit(a.sit?'stool':a.role.loop==='guitar',{seatTop:a.seatTop});}
      }

      a.dist = Math.hypot(a.x - player.x, a.z - player.z);
      a.camDist = Math.hypot(a.x - viewPos.x, a.z - viewPos.z);
      bounds.center.set(a.x, a.y + .9, a.z);
      a.inView = !camera.isCamera || frustum.intersectsSphere(bounds);
      a.open = a.namedRef ? (!a.namedRef.data.quest3 || shiftOpen(a.namedRef.data.hourRanges ?? [a.namedRef.data.hours], hour, a.namedRef.data.requires, features))
        : a.authored ? authoredShift(a.authoredKind, hour, a.timeSeed)
        : shiftOpen(a.role.schedule, hour, a.role.featureGate, features);
      a.interactingNow=!!(interacting&&a.namedRef&&a.dist<4);
      if (a.interactingNow) a.open = true; // finish an open conversation in its reserved slot
      if(a.namedRef?.data.storySceneHidden)a.open=false;
    }
    if(time>=avoidAt){avoidAt=time+.1;crowdGrid.clear();for(const a of pool)if(a.open){const key=cellKey(a.x,a.z),list=crowdGrid.get(key)??[];list.push(a);crowdGrid.set(key,list);}}
    const candidates = pool.filter(a => a.open && (a.interactingNow||a.inView&&a.camDist < (tier === 0 ? 84 : 144)))
      .sort((a, b) => Number(b.interactingNow)-Number(a.interactingNow)||Number(!!b.namedRef) - Number(!!a.namedRef) || a.camDist - b.camDist).slice(0, budget.total-walkerReserve);
    const selected = new Set(candidates); let nn = 0, nm = 0, nf = 0, atlasCount = 0;
    const drawAtlas=(a,alpha)=>{
      if(alpha<=0||atlasCount>=budget.total)return;
      v.position.set(a.x,a.y,a.z);v.rotation.set(0,Math.atan2(viewPos.x-a.x,viewPos.z-a.z),0);v.scale.setScalar(a.scale);if(a.cast){v.scale.x*=1.1/.85;v.scale.y*=2/1.72;}v.updateMatrix();far.setMatrixAt(atlasCount,v.matrix);
      const relative=Math.atan2(viewPos.x-a.x,viewPos.z-a.z)-a.yaw,view=((Math.round(relative/(Math.PI/4))%8)+8)%8;
      if(a.cast){const row=a.role.base==='P15'&&a.role.id==='25'?7:Number(a.role.base.slice(1))-9;
        atlasCells.setXY(atlasCount,view+(a.sit?16:a.walking?8:0),15-row);}
      else atlasCells.setXY(atlasCount,view+(a.walking?(Math.floor(time*3)%2)*8:0),7-(Number(a.role.base.slice(1))-1));atlasAlpha.setX(atlasCount,alpha);atlasCount++;
    };
    // Bound the high-frequency animation ring; overflow keeps the same Meshy
    // skin and identity with the slower mid animation cadence.
    const nearMeshCap = [2, 3, 5, 7][tier];
    const ordered=interacting?[...pool].sort((a,b)=>Number(b.interactingNow)-Number(a.interactingNow)):pool;
    for (const a of ordered) {
      let lod = selected.has(a) ? a.interactingNow?'near':chooseLOD(a.camDist, a.lod, tier) : 'hidden';
      if (lod === 'near' && nn >= nearMeshCap && !a.interactingNow) lod = 'mid';
      if (lod === 'near' && nn >= budget.near) lod = 'mid';
      if (lod === 'mid' && nm >= budget.mid) lod = 'far';
      if (lod === 'far' && nf >= budget.far) lod = 'hidden';
      a.lod = lod;
      if(a.sit){a.walking=false;a.yieldTarget=null;}
      if (a.rig) { if (a.borrowedRig) a.rig.mesh.visible = false; else a.rig.group.visible = false; }
      if (a.namedRef) {
        if(a.namedRef.board){a.namedRef.board.visible=!a.open&&a.camDist<20;a.namedRef.board.scale.set(3.6,.9,1);}
        a.namedRef.sprite.visible = a.open && a.camDist < 12;
        a.namedRef.sprite.scale.set(3.6, .9, 1);
        a.namedRef.sprite.position.set(a.sit ? a.x : (a.namedRef.data.storyAnchor?.x ?? a.namedRef.sprite.position.x), a.y + (a.sit ? 1.7 : 2.2), a.sit ? a.z : (a.namedRef.data.storyAnchor?.z ?? a.namedRef.sprite.position.z));
      }
      if (a.model) a.model.visible = false;
      if (lod === 'hidden' && (a.rig || a.model)) releaseActor(a, root);
      if (lod === 'hidden') { a.walking=false; a.state = a.open ? 'COMMUTE' : 'OFF_SHIFT'; continue; }
      const aiStep = lod === 'near' ? .2 : lod === 'mid' ? 1 : 5;
      if (time >= a.aiAt) {
        a.aiAt = time + aiStep;
        a.state = interacting && a.dist < 4 ? 'INTERACT' : npc4Phase(a.role, hour, time + Number(a.role.id), a.dist, a.greetAt, features);
        if(a.namedRef&&a.state==='GREET')a.state='WORK';
        if(!a.namedRef&&time-a.greetAt<1.2)a.state='GREET';
        else if(a.state==='GREET'&&time-lastGlobalGreet<5)a.state='WORK';
      if (a.state === 'GREET' && time-a.greetAt>=30 && !a.namedRef && !interacting && time - lastGlobalGreet >= 5) {
          a.greetAt = time; lastGlobalGreet = time;
          const line = everydayTalk(a.role.id, a.id, { npcAge:a.role.talkAge, sameCohort:a.sameCohort === true });
          if (line) {
            greet(line[lang] ?? line.vi ?? 'Chào bạn nhé.');
            const detail = { clip: line.clip, originalClip: line.originalClip, recorded: !!line.recorded, text: { vi: line.vi, en: line.en }, situation: line.situation, priority: 1, npcId: a.id, roleId: a.role.id, ambient: true, position: { x: a.x, y: a.y + 1.5, z: a.z } };
            emit('npcVoice', detail); window.dispatchEvent(new CustomEvent('hp:npc4-speech', { detail }));
          }
        }
        // Yield within the reserved safe patch; never move towards a carriageway/water/another slot.
        const dx = a.x - player.x, dz = a.z - player.z, d = Math.hypot(dx, dz) || 1;
        const moving=['COMMUTE','LEAVE'].includes(a.state)||a.mobile&&a.state==='WORK'&&(a.role.loop!=='deliver'||(time+Number(a.role.id))%a.role.loopSeconds<a.role.loopSeconds*.55);
        a.walking=!!(!a.sit&&moving&&a.route);
        if(!a.sit&&!a.namedRef&&!a.walking&&a.state==='YIELD'&&a.role.loop!=='guitar'){
          const tx=a.x+dx/d*.9,tz=a.z+dz/d*.9;
          if(Math.hypot(tx-a.home.x,tz-a.home.z)<8&&safeNpcPoint(tx,tz,{...safety,occupied:reservations.filter(p=>p!==a.home)})){a.yieldTarget={x:tx,z:tz};}
        }else a.yieldTarget=null;
      }
      if(!a.namedRef&&!a.sit){
        const previousX=a.x,previousZ=a.z;
        if(a.walking){let p=activityPoint(a.route,a.routeDistance??0,a.routePoint);const distance=Math.hypot(a.x-p.x,a.z-p.z);
          a.returningToRoute=distance>.015;
          if(distance>.015){const step=Math.min(1,dt*a.speed/distance);a.x+=(p.x-a.x)*step;a.z+=(p.z-a.z)*step;a.yaw=Math.atan2(p.x-a.x,p.z-a.z);}
          else{a.routeDistance=(a.routeDistance??0)+dt*a.speed;p=activityPoint(a.route,a.routeDistance,a.routePoint);a.x=p.x;a.z=p.z;a.yaw=p.yaw;}
        }
        else if(a.yieldTarget){const distance=Math.hypot(a.yieldTarget.x-a.x,a.yieldTarget.z-a.z);const step=Math.min(1,dt*.9/Math.max(.001,distance));a.x+=(a.yieldTarget.x-a.x)*step;a.z+=(a.yieldTarget.z-a.z)*step;}
        if((a.x!==previousX||a.z!==previousZ)&&(occupiedNow(a.x,a.z,a)||(a.yieldTarget||a.returningToRoute)&&!safeNpcPoint(a.x,a.z,{...safety,occupied:reservations.filter(p=>p!==a.home)}))){a.x=previousX;a.z=previousZ;a.walking=false;a.state='BREAK';}
        a.y=world.footSurfaceY(a.x,a.z,world.groundHeight(a.x,a.z));
      }
      facePlayer(a, player, Math.max(0, dt));
      const previousLod = a.renderedLod;
      if (a.meshWeight === undefined) a.meshWeight = a.cast || lod === 'far' || previousLod === 'far' ? 0 : 1;
      a.renderedLod = lod;
      if (lod === 'near' || lod === 'mid') {
        if(a.role.loop==='guitar'&&!a.station&&sessionFallback){a.station=makeWorkProp('seat');a.station.position.set(a.home.x,a.y,a.home.z);a.station.rotation.y=a.yaw;root.add(a.station);}
        const ready=renderMeshyActor(a,lod,dt,time);
        if (ready) {
          if (a.borrowedRig) a.rig.mesh.visible = sessionFallback && !a.model;
          if (lod === 'near') nn++; else if (lod === 'mid') nm++; else nf++;
        }
        if(!sessionFallback){
          // Do not retire the atlas on return until the identity's GLB is
          // ready.  Reversing direction simply reverses the same fade weight.
          if(ready)a.meshWeight=Math.min(1,a.meshWeight+Math.max(0,dt)/.18);
          if(a.meshFade)a.meshFade.value=a.meshWeight;
          if(a.meshWeight<1)drawAtlas(a,1-a.meshWeight);
        }
      } else if (lod === 'far' && !sessionFallback) {
        a.meshWeight=a.model?Math.max(0,a.meshWeight-Math.max(0,dt)/.18):0;
        drawAtlas(a,1-a.meshWeight);
        if (a.model) {
          a.model.visible=a.meshWeight>0;a.model.position.set(a.x,a.y,a.z);a.model.rotation.set(0,a.yaw,0);
          a.meshFade.value=a.meshWeight;
          if (a.meshWeight <= 0) releaseActor(a, root);
        }
        nf++;
      } else if (sessionFallback && lod === 'far') {
        if (renderMeshyActor(a,'near',dt,time)) { if(lod==='mid')nm++; else nf++; }
      }
    }
    far.count = atlasCount; atlasCells.needsUpdate=true; atlasAlpha.needsUpdate=true;far.instanceMatrix.needsUpdate=true;
    if(tier<=1&&catalog.cityCast){
      const nearby=new Set(pool.filter(a=>a.cast&&(a.lod==='near'||a.lod==='mid'||a.model)).map(a=>a.role.base));
      for(const [key,source] of templates)if(catalog.cityCast[key.split(':')[0]]&&!nearby.has(key.split(':')[0])){
        disposeTemplate(source.scene);templates.delete(key);npc4LoadedAt.delete(key);
      }
    }
    previousActive=new Set(pool.filter(a=>a.lod!=='hidden'));
    const states={};for(const a of pool)states[a.state]=(states[a.state]??0)+1;
    Object.assign(stats, { near: nn, mid: nm, far: nf, active: nn + nm + nf, named: candidates.filter(a => a.namedRef && a.lod !== 'hidden').length, total: nn + nm + nf,
      cpuMs: 0, residentTextureBytes: resident().texture, residentSourceGeometryBytes: resident().geometry, residentTextureLimit: memoryLimits[tier], residentBases: templates.size, sourceModels: pool.filter(a => a.model).length, activityRoutes: routeCount, walking: pool.filter(a=>a.walking).length,
      trianglesMid: [...templates.values()][0]?.scene ? (()=>{let n=0;[...templates.values()][0].scene.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});return n;})() : 0,
      streetlifeExcluded: false, states });
    stats.cpuMs = performance.now() - started;
    stats.sessionMode = sessionFallback ? 'legacy-startup' : 'meshy-single-source';
  }
  let warmSources;
  function prefetchWarmup() {
    // Resolve failures as data immediately: boot does not wait for this optional
    // cache, and a rejected fetch must not become an unhandled rejection.
    if(tier<=1)return Promise.resolve([]);
    return warmSources ??= Promise.all(['P1', 'P2'].map(base =>
      decoder.loadAsync(assetURL(`${tier === 3 ? 'assets' : 'assets_lite'}/npc4_${base}_l0_f0.glb`))
        .then(async value => {
          try { if (value.animations?.some(c => /^idle$/i.test(c.name))) await prepareNpc4Idle(value); return value; }
          catch (error) { disposeTemplate(value.scene); throw error; }
        })
        .then(value => ({ value }), error => ({ error }))));
  }
  const controller = { update, prepareRiders, updateRiders, updateTrafficWalkers, walkerReserve, isEnabled:()=>enabled,
    seatNamed(id, seat) {
      const a = actors.find(a => a.namedRef?.data.id === id);
      if (!a) return false;
      if (seat !== null && (!seat || ![seat.x, seat.z, seat.yaw, seat.seatTop].every(Number.isFinite) || seat.seatTop < .25 || seat.seatTop > .50))
        throw new TypeError('Invalid named actor seat');
      const n = a.namedRef;
      if (seat === null) {
        delete n.data.storySeat;
        if (a.legacyStorySeat) {
          n.rig.group.position.copy(a.legacyStorySeat.position); n.rig.group.quaternion.copy(a.legacyStorySeat.rotation);
          delete a.legacyStorySeat; n.rig.sit(false);
        }
      } else {
        n.data.storySeat = { ...seat, ...(seat.feetAvoid ? { feetAvoid: seat.feetAvoid.map(b => ({ ...b })) } : {}) };
        if (!enabled) {
          a.legacyStorySeat ??= { position: n.rig.group.position.clone(), rotation: n.rig.group.quaternion.clone() };
          const gy = world.footSurfaceY(seat.x, seat.z, world.groundHeight(seat.x, seat.z));
          n.rig.group.position.set(seat.x, gy, seat.z); n.rig.group.rotation.y = seat.yaw;
          n.rig.sit('stool', { seatTop: seat.seatTop });
        }
      }
      return true;
    },
    get pendingTemplates() { return npc4PendingTemplates.size; },
    stats: () => ({ ...stats, enabled, castSources:[...templates.keys()].filter(k=>catalog.cityCast?.[k.split(':')[0]]) }), actors, catalog, budget,
    prefetchWarmup,
    async warmupVariants({ signal, active = () => !signal?.aborted, sync = fn => fn(), frame = () => new Promise(resolve => requestAnimationFrame(resolve)) } = {}) {
      // All catalogue Meshy bodies share one PBR layout. Build real actors for
      // each prop/pose through setModel; never enter population or traffic maps.
      const loaded = await prefetchWarmup();
      if(!loaded.length)return [];
      if (loaded.some(entry => entry.error)) {
        // Released ImageBitmaps must not remain in the prefetch Promise. A
        // later owner (the kit warm barrier) needs live sources, not width=0
        // images from an earlier cancelled/failed warm-up.
        warmSources = undefined;
        for (const entry of loaded) if (entry.value) disposeTemplate(entry.value.scene);
        throw loaded.find(entry => entry.error).error;
      }
      const [source, rider] = loaded.map(entry => entry.value);
      if (signal?.aborted || dead) { warmSources = undefined; disposeTemplate(source.scene); disposeTemplate(rider.scene); return []; }
      const selected = new Map();
      for (const role of roles) selected.set(`${role.prop || ''}:${role.loop === 'ride'}`, role);
      selected.set('helmet:true', { id: '11', base: 'P1', loop: 'ride', prop: 'helmet' });
      const groups = [], key = tier === 3 ? 'P1:0:0:0' : 'P1:0:0:1';
      try {
        for (const role of selected.values()) {
          if (!active() || dead) break;
          const a = { id: `warm:${role.id}`, role: { ...role, base: 'P1' },
            preset: { look: 0, face: 0, outfit: 0, hair: 0 }, useLite: tier !== 3,
            scale: 1, state: 'WORK', tick: 0, x: 15, y: 2, z: 80, yaw: 0,
            helmetSeed: 0, model: null, rig: null, mixer: null };
          // Temporary source ownership never spans the yield below: a normal
          // actor/requestBase must not see the warm-only template in its cache.
          sync(() => {
            const previous = templates.get(key);
            templates.set(key, role.loop === 'ride' ? rider : source);
            try { setModel(a); }
            finally { if (previous) templates.set(key, previous); else templates.delete(key); }
          });
          if (!a.model) continue;
          a.mixer?.stopAllAction(); a.model.removeFromParent();
          a.model.traverse(o => { if (o.isMesh) o.castShadow = tier >= 2 && o.name !== 'traffic-helmet'; });
          a.model.position.set(a.x, a.y, a.z); a.model.updateMatrixWorld(true);
          let released = false;
          a.model.userData.hpWarmReleaseGeometry = () => {
            if (released) return;
            released = true;
            a.trafficHelmet?.dispose();
            for (const geometry of a.ownedGeometries) geometry.dispose();
            a.model.traverse(o => o.skeleton?.dispose());
            a.mixer?.uncacheRoot(a.mixer.getRoot());
          };
          groups.push(a.model);
          if (active()) await frame();
        }
      } catch (error) {
        for (const group of groups) group.userData.hpWarmReleaseGeometry();
        throw error;
      }
      // Materials (and their shared textures) are retained by warmupScene for
      // the whole session, even after representative geometry is released.
      return groups;
    },
    reportFault(error) { stats.runtimeFaults = (stats.runtimeFaults ?? 0) + 1; if (stats.runtimeFaults < 3) console.warn('[npc4] retained session after visual fault', error); return stats.runtimeFaults; },
    setNight(value) { const night = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0; farMaterial.userData.hpNight = night; riderMaterial.userData.hpNight = night; for (const shader of atlasShaders) if (shader.uniforms.uNpcAtlasNight) shader.uniforms.uNpcAtlasNight.value = night; return night; },
    setEnabled(value) { enabled = !!value; root.visible = enabled;
      for (const p of staticPeople) p.mesh.layers.mask = enabled && authored.length ? 1 << 31 : p.layers;
      for (const a of actors) if (a.namedRef && !enabled) { a.rig.mesh.visible = true; a.namedRef.sprite.visible = a.namedRef.data.active !== false;
        a.namedRef.sprite.scale.copy(a.labelScale); a.namedRef.sprite.position.y = a.labelY; if(a.namedRef.board&&a.boardScale)a.namedRef.board.scale.copy(a.boardScale); }
      onEnabled(enabled);
      return enabled; },
    check() { const invalid = actors.filter(a => !a.namedRef && !safeNpcPoint(a.x, a.z, { ...(a.sit?sitSafety:safety), occupied: reservations.filter(p => p !== a.home) }));
      return { actors: actors.length, invalid: invalid.map(a => a.id), overCap: stats.active > budget.total, enabled,
        anchors: Object.fromEntries([...new Set(actors.filter(a => !a.namedRef).map(a => a.anchorId))].map(id => [id, actors.filter(a => a.anchorId === id).length])), ...stats,
        seatedSkipped,seatedSnapped:actors.filter(a=>a.sit&&a.authored&&Math.hypot(a.x-a.seatAt.x,a.z-a.seatAt.z)>.01).length }; },
    seatReport() { return actors.filter(a=>a.sit).map(a=>{
      const model=a.model?.children[0],group=a.model??a.rig?.group,hips=model?.getObjectByName('Hips')??a.rig?.hips;
      const footNames=['LeftFoot','LeftToeBase','RightFoot','RightToeBase'],feet=model?footNames.map(n=>model.getObjectByName(n)).filter(Boolean):[];
      const read=b=>{if(!b)return null;const p=b.getWorldPosition(new THREE.Vector3());return {x:p.x,y:p.y,z:p.z};};
      const hip=read(hips),points=feet.map(read),knees=model?['LeftLeg','RightLeg'].map(n=>read(model.getObjectByName(n))):[read(a.rig?.shinL),read(a.rig?.shinR)];
      if(!model&&a.rig?.mesh){
        const mesh=a.rig.mesh,p=new THREE.Vector3();let lowest=Infinity;
        for(let i=0;i<mesh.geometry.attributes.position.count;i++){p.fromBufferAttribute(mesh.geometry.attributes.position,i);mesh.applyBoneTransform(i,p);mesh.localToWorld(p);if(p.y<lowest)lowest=p.y;}
        if(Number.isFinite(lowest))points.push({x:a.x,y:lowest,z:a.z});
      }
      const bones=[];if(model)model.traverse(b=>{if(b.isBone)bones.push(read(b));});else for(const b of a.rig?.mesh.skeleton.bones??[])bones.push(read(b));
      return {id:a.id,base:a.role.base,actorScale:a.scale,sourceKey:a.modelSourceKey,x:a.x,y:a.y,z:a.z,yaw:a.yaw,seatAt:{x:a.seatAt?.x??a.x,z:a.seatAt?.z??a.z},seatTop:a.seatTop??.28,lod:a.lod,
        hips:hip,head:read(model?.getObjectByName('Head')??a.rig?.head),feet:points,knees,lowestFoot:points.length?Math.min(...points.map(p=>p.y))-a.y:null,
        lowestBone:bones.length?Math.min(...bones.map(p=>p.y))-a.y:null,
        stoolDist:hip?Math.hypot(hip.x-(a.seatAt?.x??a.x),hip.z-(a.seatAt?.z??a.z)):null,
        clip:a.clip?.name??(a.rig?'stool':null),scale:model?.scale.toArray()??group?.scale.toArray(),model:!!model,visible:!!group?.visible};
    }); },
    dispose() { dead = true; for (const p of staticPeople) p.mesh.layers.mask = p.layers; for (const a of actors) releaseActor(a, root); for(const a of riderActors.values())releaseActor(a,root);for(const a of riderPassengers.values())releaseActor(a,root);for(const a of trafficWalkers.values())releaseActor(a,root);scene.remove(root); far.geometry.dispose(); far.material.dispose(); atlas.dispose(); riderGeometry.dispose();riderMaterial.dispose();riderTexture.dispose();for (const x of templates.values()) disposeTemplate(x.scene); } };
  // Commit the visual swap only after all N4 objects are constructed. A boot
  // exception leaves the original street batches visible for main's catch.
  scene.add(root);
  if (authored.length) for (const p of staticPeople) p.mesh.layers.set(31);
  return controller;
}
function releaseActor(a, root) {
  a.trafficHelmet?.dispose(); a.trafficHelmet = null; a.rig?.disposeHelmet?.();
  a.ridePoseState=null;a.rideRest=null;
  a.modelSourceKey=null;a.meshFade=null;
  if (a.model) { a.mixer?.stopAllAction(); if(a.mixer)a.mixer.uncacheRoot(a.mixer.getRoot()); a.action=null; a.clips=null; a.standingClips=null; a.modelBones=null; a.headPose=null; a.maleIdlePose=null; a.maleIdleClip=null; a.faceRest=null; a.model.traverse(o => o.skeleton?.dispose()); for(const g of a.ownedGeometries??[])g.dispose(); for(const m of a.ownedMaterials??[])m.dispose(); a.ownedGeometries=null; a.ownedMaterials=null; root.remove(a.model); a.model = null; a.modelLod = null; a.mixer = null; a.clip = null; }
  if (a.rig && !a.borrowedRig) { root.remove(a.rig.group); a.rig.mesh.geometry.dispose(); a.rig.mesh.skeleton.dispose(); a.rig.blob?.geometry.dispose(); a.rig.blob?.material.dispose(); a.rig = null; }
  if (a.prop) { disposeTemplate(a.prop); a.prop = null; }
  if (a.modelProp) { disposeTemplate(a.modelProp); a.modelProp = null; }
  if (a.hardhat) {disposeTemplate(a.hardhat);a.hardhat=null;}
  if (a.modelLeftProp) {disposeTemplate(a.modelLeftProp);a.modelLeftProp=null;}a.twoHandProp=false;
  if (a.station) { root.remove(a.station); disposeTemplate(a.station); a.station=null; }
  for (const g of a.ownedGeometries ?? []) g.dispose(); a.ownedGeometries = [];
  for (const m of a.ownedMaterials ?? []) m.dispose(); a.ownedMaterials = [];
}
function playWorkClip(a) {
  const preferred = { pour: 'Serve', serve: 'Serve', arrange: 'Serve', deliver: 'Deliver', carry: 'Carry', net: 'Idle', exercise: 'Exercise',
    student: 'StudentWalk', run: 'Run|Walk', guitar: 'Guitar', commute: 'Walk', patrol: 'Walk' };
  const clips = !a.sit && !a.walking && a.role.loop !== 'ride' ? a.standingClips ?? a.clips : a.clips;
  const wanted = a.sit ? (a.clips.some(c=>/^sit$/i.test(c.name)) ? /^sit$/i : /idle|rest/i)
    : a.state === 'BREAK' || a.state === 'INTERACT' || a.mobile&&!a.walking ? /idle|rest/i : a.state === 'GREET' ? /wave|greet/i
    : a.walking ? (a.role.prop==='parcel'?/carry/i:/walk/i) : new RegExp(a.cast&&a.role.loop==='phone'?'Phone':preferred[a.role.loop] ?? 'idle', 'i');
  const clip = (!a.sit && a.role.loop !== 'ride' && /idle|rest/i.test(wanted.source) && a.maleIdleClip) || (clips.find(c => wanted.test(c.name)) ?? clips.find(c => /idle|rest/i.test(c.name)));
  if (!clip) { a.mixer.stopAllAction(); a.usingWorkClip = false; a.clip = null; return; }
  a.usingWorkClip = wanted.source !== 'idle' && wanted.test(clip.name);
  const rate=a.walking?(a.speed??1.25)/(['P4','P7'].includes(a.role.base)?.65:['P5','P8'].includes(a.role.base)?1.1:1.25):1;
  if (a.clip === clip) {a.action?.setEffectiveTimeScale(rate);return;}
  const previous = a.action, action = a.mixer.clipAction(clip);
  if (previous && previous !== action) action.reset().setEffectiveWeight(1);
  action.time = (Number(a.role.id) * .61 + (a.preset?.identitySeed ?? 0) * .37) % Math.max(.001, clip.duration);
  action.setEffectiveTimeScale(rate);action.play();
  if (previous && previous !== action) action.crossFadeFrom(previous, .25, false);
  a.action=action; a.clip = clip;
}
function disposeTemplate(scene) {
  if(scene.userData?.releaseCastTemplate){scene.userData.releaseCastTemplate();return;}
  const geometries=new Set(),materials=new Set(),textures=new Set();
  scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});
  for(const t of textures){t.dispose();t.image?.close?.();}for(const m of materials)m.dispose();for(const g of geometries)g.dispose();
}
// Clone skeleton bindings while sharing immutable geometry/textures. Vendor r160 lacks SkeletonUtils.
function cloneRig(source) {
  const result = source.clone(true), mapping = new Map();
  function map(a, b) { mapping.set(a, b); a.children.forEach((c, i) => map(c, b.children[i])); }
  map(source, result);
  source.traverse(node => {
    if (!node.isSkinnedMesh) return;
    const target = mapping.get(node), skeleton = node.skeleton.clone();
    skeleton.bones = node.skeleton.bones.map(b => mapping.get(b));
    target.bind(skeleton, node.bindMatrix.clone());
  });
  return result;
}
function makeWorkProp(kind) {
  const text = String(kind).toLowerCase(); if (!text || text === 'none') return null;
  const parts = [], color = new THREE.Color();
  function part(geo, xyz = [0, 0, 0], tint = 0x8d7457, rotateX = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose();
    g.rotateX(rotateX); g.translate(...xyz); color.setHex(tint);
    const arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) { arr[i] = color.r; arr[i + 1] = color.g; arr[i + 2] = color.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); parts.push(g);
  }
  const box = (x, y, z, p, c) => part(new THREE.BoxGeometry(x, y, z), p, c);
  const cyl = (r, len, p, c, rot = 0) => part(new THREE.CylinderGeometry(r, r, len, 8), p, c, rot);
  if(text==='seat'){box(.44,.045,.42,[0,.43,0],0x77674f);box(.44,.23,.035,[0,.64,-.18],0x77674f);for(const x of [-.16,.16])for(const z of [-.15,.15])cyl(.018,.42,[x,.21,z],0x5a605c);}
  else if(text==='bowl'||text==='cup'){part(new THREE.CylinderGeometry(text==='cup'?.045:.085,text==='cup'?.035:.055,text==='cup'?.085:.05,10,1,true),[0,-.04,0],0xd8d3bf);part(new THREE.TorusGeometry(text==='cup'?.045:.085,.007,4,12).rotateX(Math.PI/2),[0,text==='cup'?0:-.015,0],0xe0dccb);}
  else if (text === 'camera') { box(.25, .16, .1, [0, 0, 0], 0x292c30); cyl(.055, .12, [0, 0, .09], 0x1a2633, Math.PI / 2); box(.07, .04, .06, [.06, .1, 0], 0x353b40); }
  else if (text === 'guitar') { part(new THREE.SphereGeometry(.17, 10, 7).scale(1, 1.3, .3), [0, -.18, 0], 0x9a5d35); box(.055, .5, .045, [0, .17, 0], 0x47362c); cyl(.035, .012, [0, -.12, .055], 0x292321, Math.PI / 2); }
  else if (text === 'broom') { cyl(.016, 1.05, [0, -.35, 0], 0x9e8759); box(.22, .11, .045, [0, -.91, 0], 0xb7a06b); }
  else if (text === 'watering_can' || text === 'kettle') { cyl(.09, .17, [0, -.07, 0], 0x6c8284); cyl(.018, .24, [.11, -.01, .04], 0x7b9393, -Math.PI / 3); part(new THREE.TorusGeometry(.085, .014, 4, 10), [-.07, .02, 0], 0x6c8284); }
  else if (text === 'helmet' || text === 'hat') { part(new THREE.SphereGeometry(.14, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), [0, 0, 0], text === 'helmet' ? 0xc9b46e : 0x79766c); cyl(.17, .012, [0, 0, 0], 0x9e987b); }
  else if (text === 'basket' || text === 'flowers') { part(new THREE.CylinderGeometry(.16, .11, .16, 8, 1, true), [0, -.1, 0], 0xb49b6e); part(new THREE.TorusGeometry(.16, .012, 4, 10).rotateX(Math.PI / 2), [0, -.02, 0], 0x91784d);
    if (text === 'flowers') for (let i = 0; i < 5; i++) { cyl(.006, .3, [(i - 2) * .04, .1, 0], 0x63805b); part(new THREE.SphereGeometry(.045, 5, 4), [(i - 2) * .04, .25, 0], i % 2 ? 0xd7aaab : 0xd8c888); } }
  else if (text === 'book' || text === 'map' || text === 'cloth') { box(.19, .26, .025, [0, -.09, 0], 0x758b91); box(.17, .24, .028, [0, -.09, .004], 0xd3ceb4); }
  else if (text === 'ladle' || text === 'tongs' || text === 'wrench' || text === 'key') { cyl(.012, .24, [0, -.1, 0], 0xa5aaab); if (text === 'ladle') part(new THREE.SphereGeometry(.04, 6, 4), [0, -.24, 0], 0xb6bbbc); else box(.065, .025, .025, [0, -.23, 0], 0xa7acae); }
  else if (text === 'bottle') { cyl(.035, .17, [0, -.06, 0], 0x728e91); cyl(.018, .035, [0, .04, 0], 0xd9dbcc); }
  else if (text === 'rod') { part(new THREE.CylinderGeometry(.004,.012,1.7,6),[0,.58,.62],0x92774f,.81); }
  else if (text === 'rope') part(new THREE.TorusGeometry(.12, .025, 5, 12), [0, -.1, 0], 0xb69e74);
  else if (text === 'phone' || text === 'radio') { box(.065, .125, .023, [0, -.04, 0], 0x343d43); box(.05, .09, .025, [0, -.03, .002], 0x7b9298); }
  else { box(text === 'parcel' ? .3 : .24, .22, .16, [0, -.1, 0], text === 'parcel' ? 0xaa8e62 : 0x677a76); if (text !== 'parcel') part(new THREE.TorusGeometry(.07, .012, 4, 8), [0, .055, 0], 0x3d4849); }
  const merged = mergeGeometries(parts); for (const g of parts) g.dispose();
  const mesh = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = `npc4_prop_${text}`; const group = new THREE.Group(); group.add(mesh); group.position.y = -.22; return group;
}
function workPose(a, time) {
  if (a.state === 'BREAK') return;
  const rig = a.model ? a.modelBones : a.rig;
  if (!rig?.armR || !rig?.armL || !rig?.head || !rig?.torso) return;
  // LD-LIFE1 nearby, stationary neighbours share the activity without moving N4 anchors.
  if(a.lifeActivity==='exercise'){
    rig.armL.rotation.z=.6+Math.sin(time*Math.PI*2)*.45;rig.armR.rotation.z=-rig.armL.rotation.z;return;
  }
  if(a.lifeActivity==='chess'||a.lifeActivity==='cafe'){
    rig.armR.rotation.x=-.55+Math.sin(time*.7)*.12;rig.head.rotation.x=.12;return;
  }
  if(a.lifeActivity==='shuttle'&&rig.legR){rig.legR.rotation.x=-Math.max(0,Math.sin(time*2))*.6;return;}
  const phase = time * (['P4', 'P7'].includes(a.role.base) ? .7 : 1.1) + Number(a.role.id) + (a.preset?.identitySeed ?? 0) * .17;
  if (a.walking && rig.legL && rig.legR) { rig.legL.rotation.x = Math.sin(phase * 3) * .22; rig.legR.rotation.x = -Math.sin(phase * 3) * .22; }
  const work = String(a.role.loop ?? '') + String(a.role.prop ?? '');
  if (a.state === 'GREET') { rig.armR.rotation.z = -1.5; rig.armR.rotation.x = -.4 + Math.sin(phase * 3) * .15; }
  else if (/exercise/.test(work)) { rig.armL.rotation.x = -.35 - Math.sin(phase) * .2; rig.armR.rotation.x = -.35 - Math.sin(phase) * .2; rig.armL.rotation.z = .2 + Math.sin(phase) * .15; rig.armR.rotation.z = -.2 - Math.sin(phase) * .15; }
  else if (/guitar|nhạc|music|play/.test(work)) { rig.armL.rotation.x = -.8; rig.armR.rotation.x = -.7 + Math.sin(phase * 4) * .12; }
  else if (/net/.test(work)) {rig.armL.rotation.x=-.7+Math.sin(phase)*.2;rig.armR.rotation.x=-.7-Math.sin(phase)*.2;rig.torso.rotation.x=.05+Math.sin(phase)*.04;}
  else if (/sweep|quét|water|tưới|repair|sửa|sew/.test(work)) { rig.armR.rotation.x = -.6 + Math.sin(phase) * .35; rig.torso.rotation.x = .05 + Math.sin(phase) * .03; }
  else if (/carry|mang|pour|rót|serve|múc|food|read|photo|point|arrange|sort|phone/.test(work)) { rig.armL.rotation.x = -.8; rig.armR.rotation.x = -.7 + Math.sin(phase) * .15; }
  else { rig.head.rotation.x = Math.sin(phase * .3) * .012; }
}
