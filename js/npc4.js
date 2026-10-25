import { actorMaterial } from './actor_material.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeHumanoid } from './character.js';
import { pedestrianGeometry, kitMaterial } from './models_kit.js';
import { waterSD, LM, ROADS_DT, RAIL } from './terrain.js';
import { assetURL } from './assets.js';
import { npc4Budget, chooseLOD, safeNpcPoint, npc4Phase, identityKey, shiftOpen, makeCorridorGuard, activityLoop, activityPoint } from './npc4_policy.js';
import { emit } from './gamehooks.js';
import { everydayTalk } from './npc_talk_runtime.js';
import { lang } from './i18n.js';
import { roadHW } from './xsection.js';

const SHIRTS = [0x647f86, 0xba8470, 0x8b778a, 0x9b9d74];
const decoder = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

// No production switch: main only constructs this controller behind the local QA gate.
export async function createNpc4({ scene, world, footprints, points, named, tier, radius, features = {}, greet = () => {}, onEnabled = () => {} }) {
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
  const actors = [], reservations = named.map(n => ({ x: n.data.x, z: n.data.z, clearance: 4 }));
  const safety = { radius, ground: world.groundHeight, water: waterSD, blocked: (x,z)=>{if(footprints.blocked(x,z,.45))return true;const p={x,z,y:world.groundHeight(x,z)};world.resolveCollisions?.(p,.4);return Math.hypot(p.x-x,p.z-z)>.02;},
    road: (x, z) => world.roadNet?.surfaceAt(x, z), forbidden: makeCorridorGuard(ROADS_DT, RAIL, roadHW), occupied: reservations };
  const root = new THREE.Group(); root.name = 'npc4_local'; scene.add(root);
  // props.js mixes vendors, seated customers and walkers into these two dedicated human batches.
  // Layers stay suppressed even when its camera-cull callback changes visible/count each frame.
  const staticPeople = [];
  scene.traverse(o => { if (/^props_people(?:_|$)/.test(o.name)) { staticPeople.push({ mesh: o, layers: o.layers.mask, count: o.instanceMatrix?.count ?? o.count ?? 0 }); o.layers.set(31); } });
  const v = new THREE.Object3D(), col = new THREE.Color();
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4(), bounds = new THREE.Sphere(new THREE.Vector3(), 1.2);
  const geometry = pedestrianGeometry().clone();
  const attrs = {};
  for (const [key, size] of [['aShirt', 3], ['aShirt2', 3], ['aOpt', 1], ['aPhase', 1], ['aWalk', 1]]) {
    attrs[key] = new THREE.InstancedBufferAttribute(new Float32Array(budget.total * size), size);
    attrs[key].setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(key, attrs[key]);
  }
  const middle = new THREE.InstancedMesh(geometry, kitMaterial({ name: 'npc4_mid', shirts: true, walk: 'cpu', std: tier >= 2 }), budget.total);
  middle.name = 'npc4_mid'; middle.count = 0; middle.frustumCulled = false; middle.userData.noCull = true; root.add(middle);
  // Original eight-direction, two-pose atlas, with distinct proportions/hair for all eight bases.
  // Drawn locally: no paid images or GPU readback, one batch/two triangles per far actor.
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
  const cx=canvas.getContext('2d'),skins=['#d2ad8d','#c6a17c','#bb9470','#cfa98a','#d1ae8e','#c7a585','#cda98b','#d2ae8d'];
  for(let base=0;base<8;base++)for(let pose=0;pose<2;pose++)for(let view=0;view<8;view++){
    cx.save();cx.translate((view+pose*8)*64,base*128);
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
  const atlas=new THREE.CanvasTexture(canvas);atlas.colorSpace=THREE.SRGBColorSpace;
  const farGeometry=new THREE.PlaneGeometry(.85,1.72).translate(0,.86,0);
  const atlasCells=new THREE.InstancedBufferAttribute(new Float32Array(budget.total*2),2);atlasCells.setUsage(THREE.DynamicDrawUsage);farGeometry.setAttribute('aNpcAtlasCell',atlasCells);
  const farMaterial=new THREE.MeshBasicMaterial({map:atlas,alphaTest:.4,side:THREE.DoubleSide,fog:true});
  farMaterial.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aNpcAtlasCell; varying vec2 vNpcAtlasCell;').replace('#include <begin_vertex>','#include <begin_vertex>\nvNpcAtlasCell=aNpcAtlasCell;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vNpcAtlasCell;').replace('#include <map_fragment>',THREE.ShaderChunk.map_fragment.replace('vMapUv','vec2((vMapUv.x+vNpcAtlasCell.x)/16.0,(vMapUv.y+vNpcAtlasCell.y)/8.0)'));
  };
  farMaterial.customProgramCacheKey=()=> 'npc4_directional_atlas_v1';
  const far=new THREE.InstancedMesh(farGeometry,farMaterial,budget.total);
  far.name='npc4_impostor';far.count=0;far.frustumCulled=false;far.userData.noCull=true;root.add(far);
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
  // Named quest registry/data stays in npcs.js and server adapters. Only its visual joins N4 allocation.
  for (const n of named) {
    const roleId = catalog.storyRole?.[n.data.id], originalRole = roles.find(r => r.id === roleId);
    const role = originalRole && { ...originalRole, base: catalog.storyBase?.[n.data.id] ?? originalRole.base };
    if (!role) continue;
    const home = { x: n.data.x, z: n.data.z };
    actors.unshift({ id: n.data.id, role, preset: { look: role.base === 'P3' ? 1 : 0, outfit: role.base === 'P3' ? 1 : 0, identitySeed: [...n.data.id].reduce((n,c)=>n+c.charCodeAt(0),0) }, namedRef: n, identity: `story:${n.data.id}`, home,
      x: home.x, z: home.z, y: n.rig.group.position.y, yaw: n.baseFace, lod: 'hidden', state: 'WORK', tick: 0, aiAt: 0,
      greetAt: -Infinity, scale: 1, rig: n.rig, borrowedRig: true, model: null, mixer: null,
      boardScale: n.board?.scale.clone(), labelScale: n.sprite.scale.clone(), labelY: n.sprite.position.y });
    n.data.lines.forEach((line, i) => { line.clip ??= `npc4_story_${n.data.id}_${String(i + 1).padStart(2, '0')}`; });
  }
  const templates = new Map(), failures = new Set(), memoryDeferred = new Set(); let fetching = false, dead = false, enabled = true;
  const stats = { cap: budget.total, ambientCap: budget.ambient, near: 0, mid: 0, far: 0, active: 0, cpuMs: 0,
    modelLoads: 0, modelFailures: 0, registry: actors.length, oldWalkers: 0, riderBudgetSeparate: true,
    staticSuppressed: Math.max(0, ...staticPeople.map(p => p.count)), staticBatchesSuppressed: staticPeople.length };
  function ensureRig(a) {
    if (a.rig) return;
    const elderly = ['P4', 'P7'].includes(a.role.base), teen = ['P5', 'P8'].includes(a.role.base);
    const rig = makeHumanoid({ shirt: SHIRTS[Number(a.role.id) % 4], shorts: 0x43505b,
      hair: elderly ? 0x85817a : 0x211d1a, hat: Number(a.role.id) % 5 === 0 ? 'cap' : null, backpack: teen ? 0x777058 : 0 });
    rig.sit(a.role.loop==='guitar');
    rig.group.scale.setScalar(a.scale * (teen ? .91 : 1)); rig.group.name = a.id; root.add(rig.group); a.rig = rig;
    const prop = makeWorkProp(a.role.prop ?? a.role.propSet ?? '');
    if (prop) {
      const torsoProp = /guitar|backpack|satchel/i.test(String(a.role.prop));
      const headProp = /helmet|hat/i.test(String(a.role.prop));
      const socket = headProp ? rig.head : torsoProp ? rig.torso : rig.mesh.skeleton.bones.find(b => b.name === 'foreR') ?? rig.armR;
      socket.add(prop); if(headProp)prop.position.y=.17;else if(torsoProp){prop.position.y=.1;prop.position.z=a.role.prop==='guitar'?.16:-.15;} if(a.role.prop==='guitar')prop.rotation.z=Math.PI/2-.12; a.prop = prop;
    }
  }
  const memoryLimits = [16,32,64,96].map(m=>m*1024*1024);
  function templateBytes(scene) {
    const textures=new Set(), geometries=new Set();let texture=0,geometry=0;
    scene.traverse(o=>{if(o.geometry&&!geometries.has(o.geometry)){geometries.add(o.geometry);for(const a of Object.values(o.geometry.attributes))geometry+=a.array.byteLength;geometry+=o.geometry.index?.array.byteLength??0;}
      for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])for(const v of Object.values(m))if(v?.isTexture&&!textures.has(v)){textures.add(v);const im=v.image;texture+=(im?.width??0)*(im?.height??0)*4*(v.generateMipmaps?4/3:1);}});
    return {texture:Math.ceil(texture),geometry};
  }
  const resident = () => [...templates.values()].reduce((a,v)=>({texture:a.texture+v.npcMemory.texture,geometry:a.geometry+v.npcMemory.geometry}),{texture:Math.ceil(canvas.width*canvas.height*4*4/3)+actors.reduce((n,a)=>n+(a.model?2304:a.rig&&!a.borrowedRig?1024:0),0),geometry:0});
  const templateKey = a => a.role.base + ':' + (a.preset?.look ?? 0) + ':' + (a.namedRef ? 1 : 0);
  async function requestBase(a) {
    const base = templateKey(a);
    if(templates.has(base)){const value=templates.get(base);templates.delete(base);templates.set(base,value);return;}
    if (fetching || failures.has(base)) return;
    if(memoryDeferred.has(base)){
      if(![...templates.keys()].some(key=>!actors.some(other=>templateKey(other)===key&&other.lod==='near')))return;
      memoryDeferred.delete(base);
    }
    // One fetch/decode at a time, bounded resident sources. Kit remains visible on failure.
    const cacheCap = [2,3,5,6][tier];
    if (templates.size >= cacheCap) {
      const unused = [...templates.keys()].find(key => !actors.some(other => templateKey(other) === key && other.lod === 'near'));
      if (!unused) return;
      disposeTemplate(templates.get(unused).scene); templates.delete(unused);
    }
    fetching = true;
    try {
      const entry = catalog.assets?.[a.role.base] ?? catalog.assetSource?.[a.role.base];
      const source = entry?.variants?.find(v => v.look === (a.preset?.look ?? 0) && v.face === (a.namedRef ? 1 : 0)) ?? entry;
      const url = typeof source === 'string' ? source : source?.[tier <= 1 ? 'lite' : 'full'];
      const gltf = await decoder.loadAsync(assetURL(url ?? `assets/npc4_${base}.glb`));
      if (dead) { disposeTemplate(gltf.scene); return; }
      gltf.npcMemory=templateBytes(gltf.scene);
      while(resident().texture+gltf.npcMemory.texture>memoryLimits[tier]){
        const unused=[...templates.keys()].find(key=>!actors.some(other=>templateKey(other)===key&&other.lod==='near'));
        if(!unused){disposeTemplate(gltf.scene);memoryDeferred.add(base);stats.memoryFallbacks=(stats.memoryFallbacks??0)+1;return;}
        disposeTemplate(templates.get(unused).scene);templates.delete(unused);
      }
      templates.set(base, gltf); stats.modelLoads++;
    } catch (_) { failures.add(base); stats.modelFailures++; }
    finally { fetching = false; }
  }
  function setModel(a) {
    if (a.model || !templates.has(templateKey(a))) return;
    const source = templates.get(templateKey(a)), model = cloneRig(source.scene);
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    if (!(size.y > .1)) return;
    const heights = { P1: 1.59, P2: 1.64, P3: 1.84, P4: 1.67, P5: 1.65, P6: 1.75, P7: 1.54, P8: 1.58 };
    const targetHeight=a.role.base==='P3'&&a.role.id!=='17'?1.73:heights[a.role.base]??1.7;
    const scale = targetHeight / size.y;
    model.scale.multiplyScalar(scale); if(a.role.base==='P3' && a.role.id!=='17')model.scale.x*=.93; model.position.set(-((box.min.x + box.max.x) / 2) * scale, -box.min.y * scale, -((box.min.z + box.max.z) / 2) * scale);
    const group = new THREE.Group(); group.add(model); group.name = `${a.id}:mesh`; root.add(group); a.model = group;
    a.modelBones = {};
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
    });
    const prop = makeWorkProp(a.role.prop ?? '');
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
      if(a.role.id==='17'&&a.modelBones.head){a.hardhat=makeWorkProp('helmet');a.hardhat.scale.setScalar(1/scale);model.updateMatrixWorld(true);const top=a.modelBones.head.getWorldPosition(new THREE.Vector3());top.y=targetHeight-.09;a.modelBones.head.worldToLocal(top);a.hardhat.position.copy(top);a.modelBones.head.add(a.hardhat);}
    }
    const leftKind=a.role.prop==='ladle'?'bowl':a.role.prop==='kettle'||a.role.id==='08'?'cup':null;
    if(leftKind&&a.modelBones.handL){a.modelLeftProp=makeWorkProp(leftKind);a.modelLeftProp.scale.setScalar(1/scale);a.modelLeftProp.position.set(0,0,0);a.modelBones.handL.add(a.modelLeftProp);}
    // Small head-bone variation changes geometry silhouette without touching UV/skin weights.
    model.traverse(o => { if (o.isBone && /head/i.test(o.name)) { const f = a.namedRef ? 1.035 + ((a.preset?.identitySeed ?? 0) % 13) * .005 : a.preset?.face ? .97 : 1.03; a.faceRest = o.scale.clone(); a.faceFactor = f; o.scale.x *= f; o.scale.z *= 2 - f; } });
    a.ownedGeometries = []; a.ownedMaterials = [];
    model.traverse(o => {
      if (!o.isSkinnedMesh || !o.geometry.attributes.skinIndex) return;
      const g = o.geometry.clone(), pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      g.computeBoundingBox(); const box = g.boundingBox, h = box.max.y - box.min.y, center = (box.min.x + box.max.x) / 2;
      const mask = new Float32Array(pos.count), channels = ['getX', 'getY', 'getZ', 'getW'];
      for (let i = 0; i < pos.count; i++) {
        const relY = (pos.getY(i) - box.min.y) / h;
        if(a.preset?.hair&&relY>.9){let head=0;for(const ch of channels)if(/^Head$/i.test(o.skeleton.bones[si[ch](i)]?.name??''))head+=sw[ch](i);if(head>.7){const t=Math.min(1,(relY-.9)/.1);pos.setXYZ(i,center+(pos.getX(i)-center)*(1+.05*t),pos.getY(i)+h*.015*t*t,pos.getZ(i)-h*.008*t*t);}}
        if (relY < .07 || relY > .71 || Math.abs(pos.getX(i) - center) > (box.max.x - box.min.x) * .24) continue;
        let clothWeight = 0;
        for (const ch of channels) if (/spine|hips|chest|thigh|upleg/i.test(o.skeleton.bones[si[ch](i)]?.name ?? '')) clothWeight += sw[ch](i);
        mask[i] = clothWeight > .6 ? 1 : 0;
      }
      // Explicit clothing-only mask excludes head, hands and feet; shared source textures stay immutable.
      if(a.preset?.hair){pos.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();}
      g.setAttribute('aNpcCloth', new THREE.BufferAttribute(mask, 1)); o.geometry = g; a.ownedGeometries.push(g);
      const tint = new THREE.Color(a.role.id==='22'?0xe5e8df:a.role.id==='21'?0x6faaa9:a.role.id==='25'?0x70787c:a.role.id==='17'?0xcba04b:SHIRTS[a.preset?.outfit ?? Number(a.role.id) % 4]);
      const materials = (Array.isArray(o.material) ? o.material : [o.material]).map(original => {
        const material = actorMaterial(original.clone());
        material.onBeforeCompile = shader => {
          shader.uniforms.uNpcClothTint = { value: tint }; shader.uniforms.uNpcClothSolid = { value: ['21','22','25','17'].includes(a.role.id) ? .85 : 0 };
          shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aNpcCloth; varying float vNpcCloth;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNpcCloth = aNpcCloth;');
          shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uNpcClothTint; uniform float uNpcClothSolid; varying float vNpcCloth;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), vec3(0.55) + uNpcClothTint * 0.65, vNpcCloth); diffuseColor.rgb=mix(diffuseColor.rgb,uNpcClothTint,vNpcCloth*uNpcClothSolid);');
        };
        material.customProgramCacheKey = () => 'npc4_clothmask_v1'; a.ownedMaterials.push(material); return material;
      });
      o.material = Array.isArray(o.material) ? materials : materials[0];
    });
    if (source.animations.length) {
      a.mixer = new THREE.AnimationMixer(model);
      a.clips = source.animations;
      playWorkClip(a);
    }
  }
  let lastGlobalGreet = -Infinity,avoidAt=0;const crowdGrid=new Map();
  const cellKey=(x,z)=>Math.floor(x/2)+':'+Math.floor(z/2);
  function occupiedNow(x,z,self){const ix=Math.floor(x/2),iz=Math.floor(z/2);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const other of crowdGrid.get((ix+dx)+':'+(iz+dz))??[])if(other!==self&&Math.hypot(other.x-x,other.z-z)<1.4)return true;return false;}

  function update(dt, time, player, hour, camera, interacting = false) {
    if (!enabled) return;
    const started = performance.now();
    const viewPos = camera.position ?? camera;
    if (camera.isCamera) { camera.updateMatrixWorld(); projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(projection); }
    for (const a of actors) {
      if(a.namedRef?.data.storyAnchor){const p=a.namedRef.data.storyAnchor;a.x=p.x;a.z=p.z;a.home={x:p.x,z:p.z};a.y=world.footSurfaceY(a.x,a.z,world.groundHeight(a.x,a.z));}
      a.dist = Math.hypot(a.x - player.x, a.z - player.z);
      a.camDist = Math.hypot(a.x - viewPos.x, a.z - viewPos.z);
      bounds.center.set(a.x, a.y + .9, a.z);
      a.inView = !camera.isCamera || frustum.intersectsSphere(bounds);
      a.open = a.namedRef ? (!a.namedRef.data.quest3 || shiftOpen(a.namedRef.data.hourRanges ?? [a.namedRef.data.hours], hour, a.namedRef.data.requires, features))
        : shiftOpen(a.role.schedule, hour, a.role.featureGate, features);
      a.interactingNow=!!(interacting&&a.namedRef&&a.dist<4);
      if (a.interactingNow) a.open = true; // finish an open conversation in its reserved slot
      if(a.namedRef?.data.storySceneHidden)a.open=false;
    }
    if(time>=avoidAt){avoidAt=time+.1;crowdGrid.clear();for(const a of actors)if(a.open){const key=cellKey(a.x,a.z),list=crowdGrid.get(key)??[];list.push(a);crowdGrid.set(key,list);}}
    const candidates = actors.filter(a => a.open && (a.interactingNow||a.inView&&a.camDist < (tier === 0 ? 84 : 144)))
      .sort((a, b) => Number(b.interactingNow)-Number(a.interactingNow)||Number(!!b.namedRef) - Number(!!a.namedRef) || a.camDist - b.camDist).slice(0, budget.total);
    const selected = new Set(candidates); let nn = 0, nm = 0, nf = 0;
    const ordered=interacting?[...actors].sort((a,b)=>Number(b.interactingNow)-Number(a.interactingNow)):actors;
    for (const a of ordered) {
      let lod = selected.has(a) ? a.interactingNow?'near':chooseLOD(a.camDist, a.lod, tier) : 'hidden';
      if (lod === 'near' && nn >= budget.near) lod = 'mid';
      if (lod === 'mid' && nm >= budget.mid) lod = 'far';
      if (lod === 'far' && nf >= budget.far) lod = 'hidden';
      a.lod = lod;
      if (a.rig) { if (a.borrowedRig) a.rig.mesh.visible = false; else a.rig.group.visible = false; }
      if (a.namedRef) {
        if(a.namedRef.board){a.namedRef.board.visible=!a.open&&a.camDist<20;a.namedRef.board.scale.set(3.6,.9,1);}
        a.namedRef.sprite.visible = a.open && a.camDist < 12;
        a.namedRef.sprite.scale.set(3.6, .9, 1);
        a.namedRef.sprite.position.y = a.y + 2.2;
      }
      if (a.model) a.model.visible = false;
      if (lod !== 'near' && (a.rig || a.model)) releaseActor(a, root);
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
        a.walking=!!(moving&&a.route);
        if(!a.namedRef&&!a.walking&&a.state==='YIELD'&&a.role.loop!=='guitar'){
          const tx=a.x+dx/d*.9,tz=a.z+dz/d*.9;
          if(Math.hypot(tx-a.home.x,tz-a.home.z)<8&&safeNpcPoint(tx,tz,{...safety,occupied:reservations.filter(p=>p!==a.home)})){a.yieldTarget={x:tx,z:tz};}
        }else a.yieldTarget=null;
        if(a.dist<8){const desired=Math.atan2(player.x-a.x,player.z-a.z);if(a.walking||['guitar','pour','serve','sew','repair'].includes(a.role.loop)){let delta=desired-a.yaw;delta=Math.atan2(Math.sin(delta),Math.cos(delta));a.headYaw=Math.max(-.65,Math.min(.65,delta));}else a.yaw=desired;}
      }
      if(!a.namedRef){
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
      if (lod === 'near') {
        ensureRig(a); requestBase(a); setModel(a);
        if(a.role.loop==='guitar'&&!a.station){a.station=makeWorkProp('seat');a.station.position.set(a.home.x,a.y,a.home.z);a.station.rotation.y=a.yaw;root.add(a.station);}
        const target = a.model ?? a.rig.group;
        if (a.borrowedRig) a.rig.mesh.visible = !a.model;
        target.visible = true; target.position.set(a.x, a.y, a.z); target.rotation.y = a.yaw;
        a.tick += dt;
        if (a.tick >= 1 / 30) {
          if (a.mixer) { playWorkClip(a); a.mixer.update(a.tick); if (!a.usingWorkClip) workPose(a, time); if(a.modelBones.head && a.faceRest){a.modelBones.head.scale.copy(a.faceRest);a.modelBones.head.scale.x*=a.faceFactor;a.modelBones.head.scale.z*=2-a.faceFactor;} }
          else { a.rig.animate(a.tick, a.walking ? .65 : 0, time + Number(a.role.id)); workPose(a, time); }
          if(a.twoHandProp&&a.modelProp&&a.modelBones?.handL&&a.modelBones?.handR){a.model.updateMatrixWorld(true);a.contactL??=new THREE.Vector3();a.contactR??=new THREE.Vector3();a.modelBones.handL.getWorldPosition(a.contactL);a.modelBones.handR.getWorldPosition(a.contactR);a.contactL.add(a.contactR).multiplyScalar(.5);a.model.worldToLocal(a.contactL);a.modelProp.position.copy(a.contactL);}
          const head=a.model?a.modelBones?.head:a.rig.head;if(head&&Number.isFinite(a.headYaw))head.rotation.y=a.headYaw;
          a.tick = 0;
        }
        nn++;
      } else {
        v.position.set(a.x, a.y, a.z); v.rotation.set(0, lod === 'far' ? Math.atan2(viewPos.x - a.x, viewPos.z - a.z) : a.yaw, 0); v.scale.setScalar(a.scale); v.updateMatrix();
        if (lod === 'mid') {
          middle.setMatrixAt(nm, v.matrix); col.setHex(SHIRTS[Number(a.role.id) % 4]); middle.setColorAt(nm, col);
          attrs.aShirt.setXYZ(nm, col.r, col.g, col.b); attrs.aShirt2.setXYZ(nm, .25, .31, .36);
          attrs.aOpt.setX(nm, 0); attrs.aPhase.setX(nm, Math.floor(time * 12) / 12 * 6 + Number(a.role.id)); attrs.aWalk.setX(nm, a.walking ? .7 : 0); nm++;
        } else {
          far.setMatrixAt(nf,v.matrix);
          if(time>=(a.atlasAt??0)){const relative=Math.atan2(viewPos.x-a.x,viewPos.z-a.z)-a.yaw;
            const view=((Math.round(relative/(Math.PI/4))%8)+8)%8;
            const moving=['COMMUTE','LEAVE'].includes(a.state)||['run','student','patrol','deliver'].includes(a.role.loop);
            a.atlasView=view+(moving?(Math.floor(time*3)%2)*8:0);a.atlasAt=time+1/3;
          }
          atlasCells.setXY(nf,a.atlasView??0,7-(Number(a.role.base.slice(1))-1));nf++;
        }
      }
    }
    middle.count = nm; far.count = nf;atlasCells.needsUpdate=true;
    for (const mesh of [middle, far]) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    for (const at of Object.values(attrs)) at.needsUpdate = true;
    const states={};for(const a of actors)states[a.state]=(states[a.state]??0)+1;
    Object.assign(stats, { near: nn, mid: nm, far: nf, active: nn + nm + nf, named: candidates.filter(a => a.namedRef && a.lod !== 'hidden').length, total: nn + nm + nf,
      cpuMs: 0, residentTextureBytes: resident().texture, residentSourceGeometryBytes: resident().geometry, residentTextureLimit: memoryLimits[tier], residentBases: templates.size, sourceModels: actors.filter(a => a.model).length, activityRoutes: actors.filter(a=>a.route).length, walking: actors.filter(a=>a.walking).length,
      trianglesMid: geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3,
      streetlifeExcluded: false, states });
    stats.cpuMs = performance.now() - started;
  }
  return { update, isEnabled:()=>enabled, stats: () => ({ ...stats, enabled }), actors, catalog, budget,
    setEnabled(value) { enabled = !!value; root.visible = enabled;
      for (const p of staticPeople) p.mesh.layers.mask = enabled ? 1 << 31 : p.layers;
      for (const a of actors) if (a.namedRef && !enabled) { a.rig.mesh.visible = true; a.namedRef.sprite.visible = a.namedRef.data.active !== false;
        a.namedRef.sprite.scale.copy(a.labelScale); a.namedRef.sprite.position.y = a.labelY; if(a.namedRef.board&&a.boardScale)a.namedRef.board.scale.copy(a.boardScale); }
      onEnabled(enabled);
      return enabled; },
    check() { const invalid = actors.filter(a => !a.namedRef && !safeNpcPoint(a.x, a.z, { ...safety, occupied: reservations.filter(p => p !== a.home) }));
      return { actors: actors.length, invalid: invalid.map(a => a.id), overCap: stats.total > budget.total, enabled,
        anchors: Object.fromEntries([...new Set(actors.filter(a => !a.namedRef).map(a => a.anchorId))].map(id => [id, actors.filter(a => a.anchorId === id).length])), ...stats }; },
    dispose() { dead = true; for (const p of staticPeople) p.mesh.layers.mask = p.layers; for (const a of actors) releaseActor(a, root); scene.remove(root); geometry.dispose(); middle.material.dispose(); far.geometry.dispose(); far.material.dispose(); atlas.dispose(); for (const x of templates.values()) disposeTemplate(x.scene); } };
}
function releaseActor(a, root) {
  if (a.model) { a.mixer?.stopAllAction(); if(a.mixer)a.mixer.uncacheRoot(a.mixer.getRoot()); a.action=null; a.clips=null; a.modelBones=null; a.faceRest=null; a.model.traverse(o => o.skeleton?.dispose()); root.remove(a.model); a.model = null; a.mixer = null; a.clip = null; }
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
  const wanted = a.state === 'BREAK' || a.state === 'INTERACT' || a.mobile&&!a.walking ? /idle|rest/i : a.state === 'GREET' ? /wave|greet/i
    : a.walking ? (a.role.prop==='parcel'?/carry/i:/walk/i) : new RegExp(preferred[a.role.loop] ?? 'idle', 'i');
  const clip = a.clips.find(c => wanted.test(c.name)) ?? a.clips.find(c => /idle|rest/i.test(c.name));
  if (!clip) { a.mixer.stopAllAction(); a.usingWorkClip = false; a.clip = null; return; }
  a.usingWorkClip = wanted.source !== 'idle' && wanted.test(clip.name);
  const rate=a.walking?(a.speed??1.25)/(['P4','P7'].includes(a.role.base)?.65:['P5','P8'].includes(a.role.base)?1.1:1.25):1;
  if (a.clip === clip) {a.action?.setEffectiveTimeScale(rate);return;}
  a.mixer.stopAllAction(); const action = a.mixer.clipAction(clip);
  action.time = (Number(a.role.id) * .61 + (a.preset?.identitySeed ?? 0) * .37) % Math.max(.001, clip.duration);
  action.setEffectiveTimeScale(rate);action.play(); a.action=action; a.clip = clip;
}
function disposeTemplate(scene) {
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
  else if (/sweep|quét|water|tưới|repair|sửa|sew/.test(work)) { rig.armR.rotation.x = -.6 + Math.sin(phase) * .35; rig.torso.rotation.y = Math.sin(phase) * .08; }
  else if (/carry|mang|pour|rót|serve|múc|food|read|photo|point|arrange|sort|phone/.test(work)) { rig.armL.rotation.x = -.8; rig.armR.rotation.x = -.7 + Math.sin(phase) * .15; }
  else { rig.head.rotation.y = Math.sin(phase * .3) * .08; }
}
