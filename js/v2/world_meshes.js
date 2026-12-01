import * as THREE from 'three';
import { STREET_KIT } from '../gfx/street/street_data.js';
import { gameHourFloat } from '../shared/v2/clock.js';
import { BENCHES_V2 } from '../shared/benches.js';
import transitCopy from '../../content/v2/transit.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiJoin } from '../shared/ui_text.js';

const T = contentTable(transitCopy, 'content/v2/transit.json');

// XD3 uses 300m streaming cells. D7 budgets supply the per-model radius and
// triangle ceiling. There is no T2M device export at this source revision.
export const STREET_CELL_M = 300;
export const streetProfile = tier => tier >= 2 ? 'T3' : 'T1';
const bucket = m => m === 'emit' ? 'emit' : ['sign', 'decal', 'card'].includes(m) ? 'sign' : ['glass', 'translucent'].includes(m) ? 'glass' : m === 'concrete' ? 'concrete' : ['metal_paint', 'metal_rust', 'inox'].includes(m) ? 'metal' : 'soft';
const B = (id, p, s, m = 'metal_paint', c = 's.steel_grey') => ({ id, t: 'b', p, s, m, c });
const P = (id, p, s, m, c, extra = {}) => ({ id, t: 'p', p, s, m, c, ...extra });
const shifted = (parts, offset, prefix) => parts.map(p => ({ ...p, id: `${prefix}.${p.id || 'part'}`, p: p.p.map((v, i) => v + offset[i]) }));
const byId = id => STREET_KIT.items.find(i => i.id === id);
const stableHash = s => { let n = 2166136261; for (const c of s) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0; return n; };
const estimate = p => p.t === 'b' ? 12 : p.t === 'p' ? 2 : p.t === 'cone' ? (p.seg || 8) : (p.open ? 2 : 4) * (p.seg || 8);
export const partsTriangles = parts => parts.reduce((n, p) => n + estimate(p), 0);

export function streetPlacementPlan(tables) {
  const rows = [];
  for (const object of tables.transit_geo.objects) {
    if (object.render.existingGeometry && object.kind !== 'tea_stall') continue;
    rows.push({ id: object.id, modelId: object.render.modelId, pose: object.render.pose, footprint: object.footprint, sellerOnly: object.render.existingGeometry === true, source: object.source, surface: 'land' });
  }
  for (const prop of tables.transit_geo.fixedProps) {
    let pose = prop.pose;
    if (!pose && prop.from && prop.to) pose = { x: (prop.from[0] + prop.to[0]) / 2, z: (prop.from[1] + prop.to[1]) / 2, yaw: Math.atan2(prop.to[0] - prop.from[0], prop.to[1] - prop.from[1]) };
    rows.push({ ...prop, pose });
  }
  return rows;
}

function lowParts(modelId, model) {
  const src = model.parts.filter(p => !p.ref && !p.variant).map(p => ({ ...p, p: [...p.p], s: [...p.s] }));
  const get = id => src.find(p => p.id === id);
  const face = (id, plane = 'front') => {
    const p = get(id);
    return { ...p, t: 'p', s: plane === 'ground' ? [p.s[0], p.s[2]] : [p.s[0], p.s[1]], ...(plane === 'ground' ? { rx: -90 } : {}) };
  };
  if (modelId === 'bench_stone') return [B('lod-box', [0, .22, 0], [2, .44, .45], 'concrete', 's.concrete')];
  if (modelId === 'public_tap') return [get('pillar')];
  if (modelId === 'vending') return [get('cabinet'), ...['display', 'panel', 'bay', 'word_band'].map(id => face(id))];
  if (modelId === 'ward_board') return [get('case'), face('post_l'), face('post_r'), face('header'), face('notices'), face('roof', 'ground')];
  if (modelId === 'bus_stop_shelter') return [get('roof'), get('post_l'), get('post_r'), get('bench'), face('back_glass'), { ...get('side_glass'), t: 'p', s: [.85, 1.9], ry: 90 }, { ...get('route_panel'), t: 'p', s: [.6, 1], ry: 90 }, face('map_panel'), face('lamp', 'ground')];
  if (modelId === 'bus_stop_pole') return [{ ...get('pole'), seg: 4 }, face('sign')];
  if (modelId === 'ferry_gangway') return [get('deck'), ...['rail_l', 'rail_r'].map(id => ({ ...get(id), t: 'p', s: [10, .9], ry: 90 }))];
  if (modelId === 'ferry_shed') return [get('roof'), ...src.filter(p => /^post_/.test(p.id)).map(p => ({ ...p, t: 'p', s: [.12, 2.9] })), get('bench_a'), get('bench_b'), get('ticket_booth'), face('fare_board'), face('lamp', 'ground')];
  if (modelId === 'chess_table') return [face('top', 'ground'), B('pedestal', [0, .35, 0], [.36, .7, .36], 'concrete', 's.concrete_dark'), ...[-1, 1].map(z => B('stool', [0, .22, z], [.4, .44, .4], 'concrete', 's.concrete'))];
  if (modelId === 'court_da_cau') return [{ ...get('lines'), rx: -90, atlas: 'court' }, ...['net_post_l', 'net_post_r'].map(id => ({ ...get(id), seg: 4, open: true })), { ...get('net'), t: 'p', s: [6.5, .6], ry: 90, atlas: 'net' }];
  if (modelId === 'ferry_pontoon') return [get('pontoon'), face('deck', 'ground'), face('rail_back'), ...['rail_l', 'rail_r'].map(id => ({ ...get(id), t: 'p', s: [4.8, 1], ry: 90 })), ...['bollard_l', 'bollard_r'].map(id => ({ ...get(id), seg: 4 })), { ...get('ring_post'), t: 'p', s: [.6, .6], rx: 0 }, get('tyres')];
  return src.map(p => p.t === 'c' ? { ...p, seg: Math.min(p.seg || 8, 4) } : p);
}
function lampParts(scale = .5, low = false) {
  // Reference XD3 pole_round_10_lamp, retaining shaft + LED arm/head. Meters
  // and telecom clutter are not required on the pier's 5m reference lamp.
  const source = byId('pole_round_10_lamp').parts;
  const parts = [source[0], ...source.filter(p => (p.p[0] === .9 || p.p[0] === 1.9) && p.p[1] > 8)];
  return parts.map((p, i) => ({ ...p, id: `lamp.${i}`, seg: low ? 4 : 8, p: p.p.map(v => v * scale), s: p.s.map(v => v * scale) }));
}

/** Recipes retain authored dimensions and class/colour tokens. The T1 variants
 * simplify topology within D7's ceilings; seating uses the shared seat offsets. */
export function streetModelParts(tables, placement, tier) {
  const profile = streetProfile(tier), low = profile === 'T1', id = placement.modelId;
  if (id === 'footpath_decal') return [P('access', [0, .018, 0], [placement.widthM, Math.hypot(placement.to[0] - placement.from[0], placement.to[1] - placement.from[1])], 'decal', 's.concrete', { rx: -90 })];
  if (id === 'pole_round_10_lamp') return lampParts(placement.scale || .5, low);
  const model = tables.transit_geo.kit.models[id];
  if (!model) throw new Error(`unknown_street_model:${id}`);
  let parts;
  if (id === 'tea_stall') {
    parts = model.parts.filter(p => !p.ref).map(p => ({ ...p, p: [...p.p], s: [...p.s], ...(p.t === 'c' ? { seg: low ? 4 : p.seg } : {}) }));
    const stool = (offset, prefix) => low ? [B(prefix, [offset[0], .14, offset[2]], [.27, .28, .27], 'plastic', 'p.red')] : shifted(byId('stool_low_red').parts, offset, prefix);
    parts.push(...(low?[B('seller',[-.85,.14,.05],[.27,.28,.27],'plastic','p.blue')]:shifted(byId('stool_low_blue').parts,[-.85,0,.05],'seller')));
    if (!placement.sellerOnly) {
      const row = BENCHES_V2.find(b => b.id === placement.id);
      if (!row) throw new Error(`missing_street_seats:${placement.id}`);
      const seats = row.seats;
      for (let i = 0; i < seats.length; i++) parts.push(...stool([seats[i][0], 0, seats[i][1]], `seat${i}`));
      parts.push(...(low ? [B('table', [.35, .225, .15], [.6, .45, .4], 'plastic', 'p.blue')] : shifted(byId('table_low_blue').parts, [.35, 0, .15], 'table')));
    }
    // Existing tea sites retain their one table and four public stools; only
    // seller cabinet/thermos/ice/tea ware/bulb and its seller stool are added.
    const teaTop=placement.sellerOnly?[0,.6,0]:[.35,.45,.15];
    parts.push(...shifted(byId('tea_kit').parts, teaTop, 'tea').map(p => ({ ...p, seg: low ? 3 : Math.min(6, p.seg || 6) })));
    if (stableHash(placement.id) / 0x100000000 < .35) parts.push(...byId('umb_round_20_tilt').parts.filter(p => !low || p.t === 'cone' || (p.t === 'c' && p.s[2] > 1)).map((p, i) => ({ ...p, id: `umbrella${i}`, seg: low ? 6 : (p.seg || 8) })));
    // Full XD3 stool legs can exceed D7's 700 when the optional umbrella is
    // present. Use the authored stool's box LOD for public seats in that case.
    if (!low && partsTriangles(parts) > model.budget.tris[profile]) {
      parts = parts.filter(p => !/^seat\d\./.test(p.id));
      if (!placement.sellerOnly) for (const [i, s] of BENCHES_V2.find(b => b.id === placement.id).seats.entries()) parts.push(B(`seat${i}.lod`, [s[0], .14, s[1]], [.27,.28,.27], 'plastic', 'p.red'));
    }
    if (low && partsTriangles(parts) > model.budget.tris[profile]) {
      // Tea ware LOD is the two boxes specified by XD3; no numeric drink effect.
      parts = parts.filter(p => !p.id.startsWith('tea.'));
      parts.push(B('tea.kettle', [teaTop[0]-.15,teaTop[1]+.1,teaTop[2]],[.17,.2,.17],'inox','m.inox'), B('tea.jar',[teaTop[0]+.12,teaTop[1]+.08,teaTop[2]-.08],[.12,.16,.12],'glass','g.clear'));
    }
  } else parts = low ? lowParts(id, model) : model.parts.filter(p => !p.ref && (!p.variant || p.variant === placement.variant)).map(p => ({ ...p, p: [...p.p], s: [...p.s] }));
  if (id === 'ferry_pontoon') parts.push(...shifted(lampParts(.5, low), [7.2,.66,-2.2], 'pier'));
  if (id === 'bus_bay_marking') parts = parts.map(p => ({ ...p, rx: -90, atlas: 'bay' }));
  if (id === 'court_da_cau' && !low) parts = parts.map(p => p.id === 'lines' ? { ...p, rx: -90, atlas: 'court' } : p.id === 'net' ? { ...p, t:'p', s:[6.5,.6], ry:90, atlas:'net' } : p);
  // Words are atlas quads merged into the sign class, never SVG text.
  for (const p of parts) {
    if (p.id === 'word_band') { p.atlas = 'water'; p.c = 'p.white'; }
    if (p.id === 'display') p.atlas = 'bottles';
    if (p.id === 'header') { p.atlas = 'board'; p.c = 'p.white'; }
    if (['route_panel', 'sign'].includes(p.id) && id.startsWith('bus_stop')) { p.atlas = placement.sourceId || placement.id; p.c = 'p.white'; }
    if (p.id === 'fare_board') { p.atlas = 'ferry'; p.c = 'p.white'; }
    if (p.id === 'price_pylon') { p.atlas = 'fuel'; p.c = 'p.white'; p.emissiveNight = true; }
    if (p.id === 'notices') p.atlas = 'notices';
    if (p.atlas) { p.m = p.emissiveNight === true ? 'emit' : 'sign'; if (p.t === 'b') { const d = p.s; p.t = 'p'; if(p.id==='route_panel'){p.s=[d[2],d[1]];p.ry=90;p.p[0]+=d[0]/2+.002;}else{p.s = [d[0], d[1]]; p.p[2] += d[2] / 2 + .002;} } }
    // The authored notices are inset behind the solid case's front. Keep the
    // atlas on that surface (under the T3 glass), including the T1 plane LOD.
    if (id === 'ward_board' && p.id === 'notices') {
      const boardCase = model.parts.find(part => part.id === 'case');
      p.p[2] = boardCase.p[2] + boardCase.s[2] / 2 + .002;
    }
  }
  const count = partsTriangles(parts), ceiling = model.budget.tris[profile];
  if (count > ceiling) throw new Error(`street_triangle_budget:${id}:${profile}:${count}>${ceiling}`);
  return parts;
}

function makeAtlas(tables, tier, doc) {
  const canvas = doc?.createElement?.('canvas');
  if (!canvas?.getContext) return { texture: null, rect: () => [0,0,1,1], bytes: 0, dispose() {} };
  const entries = ['plain','water','bottles','board','notices','ferry','fuel','bay','court','net', ...tables.transit.positions.filter(s => s.kind === 'bus_stop').map(s => s.id)];
  try {
  const cols = 4, slotW = tier <= 1 ? 128 : 256, slotH = tier <= 1 ? 64 : 128;
  canvas.width = cols * slotW; canvas.height = 2 ** Math.ceil(Math.log2(Math.ceil(entries.length / cols) * slotH));
  const o = canvas.getContext('2d'), rects = new Map();
  for (const [i,key] of entries.entries()) {
    const x = i % cols * slotW, y = Math.floor(i / cols) * slotH;
    rects.set(key, [(x+1)/canvas.width, 1-(y+slotH-1)/canvas.height, (slotW-2)/canvas.width, (slotH-2)/canvas.height]);
    o.save(); o.translate(x,y); o.fillStyle=key==='plain'?'#FFFFFF':'#ECE8E0'; o.fillRect(0,0,slotW,slotH);
    o.fillStyle='#243233'; o.textAlign='center'; o.textBaseline='middle'; o.font=`700 ${Math.round(slotH*.23)}px "Be Vietnam Pro",sans-serif`;
    const stop = tables.transit.positions.find(p => p.id === key);
    const words = { water:'NƯỚC MÁT',board:'BẢNG TIN',ferry:'VÉ ĐÒ',fuel:'XĂNG DẦU' };
    if (words[key]) o.fillText(words[key],slotW/2,slotH/2,slotW-8);
    else if (stop) {
      const routes = stop.routes || tables.transit.routes.filter(r => r.stops.includes(key)).map(r => r.id);
      const ids = routes.map(id => contentText(T, ['routes', T.routes.findIndex(r => r.id === id), 'id']));
      drawUiText(o, uiJoin(ids, ' · '),slotW/2,slotH*.28,slotW-8);
      const index = T.positions.findIndex(p => p.id === key);
      o.font=`600 ${Math.round(slotH*.17)}px "Be Vietnam Pro",sans-serif`; drawUiText(o, contentText(T, ['positions', index, 'name'], 'vi'),slotW/2,slotH*.7,slotW-8);
    } else if (key === 'bottles') {
      o.fillStyle='#243233'; o.fillRect(0,0,slotW,slotH);
      for (let b=0;b<12;b++) { o.fillStyle=['#D23A2A','#2F6FB0','#3B8E5A','#ECE8E0'][b%4]; const bx=slotW*.14+(b%4)*slotW*.23,by=slotH*.12+Math.floor(b/4)*slotH*.29; o.fillRect(bx,by,slotW*.08,slotH*.18); o.fillRect(bx+slotW*.02,by-slotH*.03,slotW*.04,slotH*.04); }
    } else if (key === 'notices') {
      o.fillStyle='#34507A';o.fillRect(0,0,slotW,slotH);for(let b=0;b<6;b++){o.fillStyle='#ECE8E0';o.fillRect(4+(b%3)*slotW/3,4+Math.floor(b/3)*slotH/2,slotW/3-8,slotH/2-8);o.fillStyle='#9E9A92';o.fillRect(8+(b%3)*slotW/3,12+Math.floor(b/3)*slotH/2,slotW/3-16,2);}
    } else if (['bay','court','net'].includes(key)) {
      o.clearRect(0,0,slotW,slotH);o.strokeStyle=key==='bay'?'#E9B53A':'#ECE8E0';o.lineWidth=key==='net'?1:3;o.strokeRect(2,2,slotW-4,slotH-4);
      if(key==='court'){o.beginPath();o.moveTo(slotW/2,2);o.lineTo(slotW/2,slotH-2);o.stroke();}
      if(key==='bay'){o.beginPath();for(let b=0;b<8;b++){o.lineTo(4+b*(slotW-8)/7,b%2?slotH*.7:slotH*.3);}o.stroke();}
      if(key==='net')for(let b=1;b<12;b++){o.beginPath();o.moveTo(b*slotW/12,0);o.lineTo(b*slotW/12,slotH);o.moveTo(0,b*slotH/12);o.lineTo(slotW,b*slotH/12);o.stroke();}
    }
    o.restore();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
  return { texture, rect:key=>rects.get(key)||rects.get('plain'), bytes:canvas.width*canvas.height*4, dispose(){try{texture.dispose();}finally{canvas.width=canvas.height=1;}} };
  } catch(error) { canvas.width=canvas.height=1;throw error; }
}

/** G15's untextured opaque buckets differ only in their aSurface/colour data.
 * Compare the full preprocessor input and material defines/state before sharing
 * a program. Keep every material and uniform owner; glass and atlas stay separate.
 */
export function shareStreetSurfacePrograms(materials) {
  const maps=['map','emissiveMap','alphaMap','normalMap','roughnessMap','metalnessMap','aoMap','lightMap','bumpMap','displacementMap','envMap'];
  if(materials.length<2||materials.some(m=>m.type!=='MeshStandardMaterial'||m.transparent||
    !/^g15\.street\.(concrete|metal|soft)$/.test(m.name)||maps.some(key=>m[key])))return materials;
  const signature=material=>{
    const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};
    material.onBeforeCompile(shader);
    const flags=['vertexColors','side','flatShading','fog','toneMapped','alphaTest','alphaToCoverage','premultipliedAlpha','dithering','blending'];
    return JSON.stringify([shader.vertexShader,shader.fragmentShader,Object.entries(material.defines??{}).sort(),flags.map(key=>material[key])]);
  };
  const expected=signature(materials[0]);
  if(materials.some(material=>signature(material)!==expected))return materials;
  for(const material of materials)material.customProgramCacheKey=()=> 'g15-surface-opaque';
  return materials;
}

function materials(atlas, low, batchSurfaces) {
  const out={};
  try { for(const key of ['concrete','metal','soft','glass','sign','emit']) {
    const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:0,side:THREE.DoubleSide,...(key==='glass'&&!low?{transparent:true,opacity:.35,depthWrite:false}:{}),...(['sign','emit'].includes(key)?{map:atlas.texture,alphaTest:.2,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}:{}),...(key==='emit'?{emissive:0xffffff,emissiveIntensity:0,emissiveMap:atlas.texture}:{})});
    m.name=`g15.street.${key}`;
    m.forceSinglePass=true;
    m.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aSurface;varying vec2 vSurface;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSurface=aSurface;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vSurface;').replace('float roughnessFactor = roughness;','float roughnessFactor = vSurface.x;').replace('float metalnessFactor = metalness;','float metalnessFactor = vSurface.y;');
      if(key==='emit')shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.rgb;');
      if(key==='emit'&&batchSurfaces){
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float aStreetEmit; varying float vStreetEmit;').replace('#include <begin_vertex>','#include <begin_vertex>\nvStreetEmit=aStreetEmit;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vStreetEmit;').replace('totalEmissiveRadiance*=vColor.rgb;', 'totalEmissiveRadiance*=vColor.rgb*vStreetEmit;');
      }
    };
    m.customProgramCacheKey=()=>batchSurfaces&&key==='emit'?'g15-surface-atlas-batch':`g15-surface-${key}`;out[key]=m;
  }
    if(!low)shareStreetSurfacePrograms(['concrete','metal','soft'].map(key=>out[key]));
  } catch(error) { Object.values(out).forEach(m=>m.dispose()); throw error; }
  return out;
}
const geometryBytes = g => Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(g.index?.array.byteLength||0);

// NX05_WORLD_MATERIAL_V1: the supplied port is ready and synchronous. The
// renderer owns these descriptors and resources, never the supplied port.
const materialStateKeys=['side','shadowSide','transparent','opacity','depthWrite','depthTest','alphaTest','alphaToCoverage','premultipliedAlpha','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','forceSinglePass','vertexColors','flatShading','fog','toneMapped'];
const isThenable = value => value != null && typeof value.then === 'function';
function synchronousResult(value, method){
  if(isThenable(value)){Promise.resolve(value).catch(()=>{});throw new TypeError(`world_material_${method}_must_be_synchronous`);}
}
function checkedBinding(value, key) {
  if(isThenable(value)) {
    // A broken async port is rejected immediately; release a late result too.
    Promise.resolve(value).then(v=>v?.release?.()).catch(()=>{});
    throw new TypeError('world_material_binding_must_be_synchronous');
  }
  if(!value?.material?.isMaterial || !['converted','local'].includes(value.route) ||
    typeof value.update!=='function' || typeof value.release!=='function' ||
    (['concrete','metal','soft'].includes(key)&&value.route!=='converted')) {
    if(typeof value?.release==='function')synchronousResult(value.release(),'release');throw new TypeError('invalid_world_material_binding');
  }
  let released=false;
  return {material:value.material,route:value.route,update(state){
    synchronousResult(value.update(state),'update');
  },release(){if(released)return;released=true;synchronousResult(value.release(),'release');}};
}

export function startWorldMeshes(ctx, gameCtx, { document:doc=globalThis.document, materialPort, batchLowTier=false } = {}) {
  if(isThenable(materialPort)){Promise.resolve(materialPort).catch(()=>{});throw new TypeError('invalid_world_material_port');}
  if(materialPort!=null&&(materialPort.version!==1||typeof materialPort.bind!=='function'||typeof materialPort.dispose!=='function'))throw new TypeError('invalid_world_material_port');
  const plan=streetPlacementPlan(ctx.tables), profile=streetProfile(ctx.tier), low=profile==='T1';
  // Local T1 surfaces share fixed state (including opaque glass). Keep the
  // atlas in its own draw for alpha test and polygon offset. Material ports
  // retain their individual bindings and source descriptors.
  const batchSurfaces=batchLowTier&&ctx.tier===1&&!materialPort;
  const root=new THREE.Group();root.name='g15-street';root.userData={gfxSys:'street',noCull:true};
  const primitivePool=new Map(), cells=new Map();let atlas,mats={};
  const recipes=new Map();let disposed=false,lastKey='';
  const stats={profile,cellM:STREET_CELL_M,placementCount:plan.length,legacyMeshSitesAdded:0,sellerOnlySites:plan.filter(p=>p.sellerOnly).length,objects:[],cells:[],calls:0,triangles:0,geometryBytes:0,textureBytes:0,primitiveBytes:0,materialRoutes:{converted:0,local:0},bindingCount:0,ownedAdapterClones:0,adapterAttributeBytes:0};
  const primitive = p => {
    const key=JSON.stringify([p.t,p.s,p.seg,p.open]);if(primitivePool.has(key))return primitivePool.get(key);
    let g;
    if(p.t==='b')g=new THREE.BoxGeometry(...p.s);
    else if(p.t==='p')g=new THREE.PlaneGeometry(...p.s);
    else if(p.t==='c')g=new THREE.CylinderGeometry(p.s[0],p.s[1],p.s[2],p.seg||8,1,p.open===true);
    else if(p.t==='cone') { // Authored umbrella: unclosed radial cloth, not a solid cone.
      const n=p.seg||8,vertices=[],uv=[];for(let i=0;i<n;i++){for(const v of [[0,p.s[1],0],[p.s[0]*Math.cos((i+1)/n*Math.PI*2),0,p.s[0]*Math.sin((i+1)/n*Math.PI*2)],[p.s[0]*Math.cos(i/n*Math.PI*2),0,p.s[0]*Math.sin(i/n*Math.PI*2)]]){vertices.push(...v);uv.push(.5+v[0]/p.s[0]/2,.5+v[2]/p.s[0]/2);}}g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    } else throw new Error(`street_part_type:${p.t}`);
    if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose();}g.clearGroups();primitivePool.set(key,g);return g;
  };
  try { atlas=makeAtlas(ctx.tables,ctx.tier,doc);mats=materials(atlas,low,batchSurfaces);stats.textureBytes=atlas.bytes;ctx.scene.add(root);
    for(const row of plan){
    const parts=streetModelParts(ctx.tables,row,ctx.tier);recipes.set(row.id,parts);
    const budget=ctx.tables.transit_geo.kit.models[row.modelId]?.budget;
    const radius=budget?.visibleM[low?'T1/T0':'T3/T2']??(row.modelId==='footpath_decal'?200:low?100:200);
    row.radius=radius;row.cell=`${Math.floor(row.pose.x/STREET_CELL_M)}:${Math.floor(row.pose.z/STREET_CELL_M)}`;
    stats.objects.push({id:row.id,modelId:row.modelId,sellerOnly:!!row.sellerOnly,radiusM:radius,triangles:partsTriangles(parts),ceiling:budget?.tris[profile]??null,cell:row.cell,sourceClasses:[...new Set(parts.map(p=>p.m))]});
    if(!cells.has(row.cell))cells.set(row.cell,{rows:[],signature:null,meshes:[]});cells.get(row.cell).rows.push(row);
  } } catch(error) { releaseResources(); throw error; }
  function clearMeshes(meshes){
    const errors=[];
    for(const {mesh,binding}of meshes){
      try{root.remove(mesh);}catch(e){errors.push(e);}
      try{binding?.release();}catch(e){errors.push(e);}
      try{mesh.geometry.dispose();}catch(e){errors.push(e);}
    }
    if(errors.length)throw new AggregateError(errors,'world_material_release_failed');
  }
  function clearCell(cell){const meshes=cell.meshes;cell.meshes=[];clearMeshes(meshes);}
  function rebuild(cell, selected, hour){
    const groups=new Map(),staged=[];
    try {
    for(const row of selected){
      let ground;
      if(row.surface==='water_deck') ground=0;
      else if(row.surface==='bank_water_access') ground=0;
      else ground=gameCtx.surfaceY(row.pose.x,row.pose.z,gameCtx.pState?.pos.y);
      const world=new THREE.Matrix4().compose(new THREE.Vector3(row.pose.x,ground,row.pose.z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),row.pose.yaw),new THREE.Vector3(1,1,1));
      for(const p of recipes.get(row.id)){
        const source=bucket(p.m),key=batchSurfaces?(['sign','emit'].includes(source)?'emit':'metal'):source;
        if(!groups.has(key))groups.set(key,[]);const g=primitive(p);
        const local=new THREE.Matrix4().compose(new THREE.Vector3(...p.p),new THREE.Quaternion().setFromEuler(new THREE.Euler((p.rx||0)*Math.PI/180,(p.ry||0)*Math.PI/180,(p.rz||0)*Math.PI/180)),new THREE.Vector3(1,1,1));
        const transform=world.clone().multiply(local), normal=new THREE.Matrix3().getNormalMatrix(transform);
        const hex=STREET_KIT.colours[p.c]||(p.c?.startsWith('#')?p.c:p.c==='paper'?'#ECE8E0':p.c==='net'?'#5C6166':STREET_KIT.colours['s.glass_cart']);
        const colour=new THREE.Color(hex), cls=STREET_KIT.material_classes[p.m]||{},surface=[low&&p.m==='inox'?.5:cls.rough??.8,low&&p.m==='inox'?.6:cls.metal??0];
        groups.get(key).push({g,transform,normal,colour,surface,row,ground,paintHex:hex,partId:p.id,sourceClass:p.m,atlasKey:p.atlas||'plain',rect:atlas.rect(p.atlas||'plain')});
      }
    }
    for(const [key,entries]of groups){
      const count=entries.reduce((n,e)=>n+e.g.attributes.position.count,0),position=new Float32Array(count*3),normals=new Float32Array(count*3),uv=new Float32Array(count*2),colors=new Float32Array(count*3),surfaces=new Float32Array(count*2),paint=materialPort?new Array(count):null,rects=[];let at=0;
      const v=new THREE.Vector3(),n=new THREE.Vector3();
      const emission=batchSurfaces&&key==='emit'?new Uint8Array(count):null;
      for(const e of entries){const a=e.g.attributes;
        if(emission&&e.sourceClass==='emit')emission.fill(1,at,at+a.position.count);
        if(materialPort)rects.push(Object.freeze({start:at,count:a.position.count,key:e.atlasKey,rect:Object.freeze([...e.rect]),sourceId:e.row.id,partId:e.partId,sourceClass:e.sourceClass}));
        for(let i=0;i<a.position.count;i++,at++){
        v.fromBufferAttribute(a.position,i).applyMatrix4(e.transform);
        if(e.row.surface==='bank_water_access'){const r=e.row,dx=r.to[0]-r.from[0],dz=r.to[1]-r.from[1],t=((v.x-r.from[0])*dx+(v.z-r.from[1])*dz)/(dx*dx+dz*dz);const bank=gameCtx.surfaceY(r.from[0],r.from[1],gameCtx.pState?.pos.y)+.04;v.y+=(bank+(.675-bank)*t)-.64;}
        else if(e.row.modelId==='footpath_decal')v.y+=gameCtx.surfaceY(v.x,v.z,gameCtx.pState?.pos.y)-e.ground;
        position.set([v.x,v.y,v.z],at*3);n.fromBufferAttribute(a.normal,i).applyMatrix3(e.normal).normalize();normals.set([n.x,n.y,n.z],at*3);colors.set([e.colour.r,e.colour.g,e.colour.b],at*3);surfaces.set(e.surface,at*2);uv.set([e.rect[0]+a.uv.getX(i)*e.rect[2],e.rect[1]+a.uv.getY(i)*e.rect[3]],at*2);
        if(paint)paint[at]=e.paintHex;
      }}
      const g=new THREE.BufferGeometry();for(const [name,array,size]of [['position',position,3],['normal',normals,3],['uv',uv,2],['color',colors,3],['aSurface',surfaces,2]])g.setAttribute(name,new THREE.BufferAttribute(array,size));g.computeBoundingBox();g.computeBoundingSphere();
      if(emission)g.setAttribute('aStreetEmit',new THREE.BufferAttribute(emission,1));
      const mesh=new THREE.Mesh(g,mats[key]);mesh.name=`g15-cell:${selected[0].cell}:${key}`;mesh.userData={gfxSys:'street',noCull:true,cell:selected[0].cell,materialClass:key};mesh.castShadow=false;mesh.receiveShadow=true;
      const item={mesh,binding:null};staged.push(item);
      if(materialPort){
        const descriptor=Object.freeze({owner:root,cell:selected[0].cell,class:key,profile,tier:ctx.tier,
          paint:Object.freeze(paint),surface:Object.freeze(Array.from(surfaces)),uv:g.attributes.uv,aSurface:g.attributes.aSurface,
          atlas:Object.freeze({texture:atlas.texture,rects:Object.freeze(rects)}),
          fixedState:Object.freeze(Object.fromEntries(materialStateKeys.map(k=>[k,mats[key][k]]))),
          feature:['sign','emit'].includes(key)?'atlas':key==='glass'?'glass':'surface',legacyMaterial:mats[key]});
        item.binding=checkedBinding(materialPort.bind(mesh,descriptor),key);mesh.material=item.binding.material;item.binding.update({hour});
      }
    }
    }catch(error){try{clearMeshes(staged);}catch(cleanup){throw new AggregateError([error,cleanup],'world_material_rebuild_failed');}throw error;}
    // Commit only a complete cell. Failed staging leaves its old meshes and
    // signature usable; update's position key is committed only on success.
    try { clearCell(cell);for(const {mesh}of staged)root.add(mesh);cell.meshes=staged; }
    catch(error){cell.signature=null;try{clearMeshes(staged);}catch(cleanup){throw new AggregateError([error,cleanup],'world_material_commit_failed');}throw error;}
  }
  function refreshStats(){
    stats.cells=[...cells.entries()].filter(([,c])=>c.meshes.length).map(([id,c])=>({id,calls:c.meshes.length,triangles:c.meshes.reduce((n,{mesh})=>n+mesh.geometry.attributes.position.count/3,0)}));
    const items=[...cells.values()].flatMap(c=>c.meshes);
    stats.calls=stats.cells.reduce((n,c)=>n+c.calls,0);stats.triangles=stats.cells.reduce((n,c)=>n+c.triangles,0);stats.geometryBytes=items.reduce((n,{mesh})=>n+geometryBytes(mesh.geometry),0);stats.primitiveBytes=[...primitivePool.values()].reduce((n,g)=>n+geometryBytes(g),0);
    stats.materialRoutes={converted:0,local:0};for(const {binding}of items)stats.materialRoutes[binding?.route||'local']++;
    stats.bindingCount=items.filter(i=>i.binding).length;stats.ownedAdapterClones=new Set(items.filter(i=>i.mesh.material.userData.nx05WorldClone).map(i=>i.mesh.material)).size;
    stats.adapterAttributeBytes=items.reduce((n,{mesh})=>n+Object.entries(mesh.geometry.attributes).filter(([k])=>k.startsWith('gfx')).reduce((s,[,a])=>s+a.array.byteLength,0)+(mesh.material.userData.nx05WorldClone&&mesh.geometry.attributes.nx05Paint?mesh.geometry.attributes.color.array.byteLength:0),0);
  }
  function update(force=false){
    if(disposed)return;const p=ctx.player.pos(),key=`${Math.floor(p.x)}:${Math.floor(p.z)}`;
    const hour=gameHourFloat(ctx.nowMs());mats.emit.emissiveIntensity=hour>=18||hour<6?1:0;
    for(const cell of cells.values())for(const {binding}of cell.meshes)binding?.update({hour});
    if(!force&&key===lastKey)return;
    try { for(const cell of cells.values()){
      const selected=cell.rows.filter(r=>Math.hypot(r.pose.x-p.x,r.pose.z-p.z)<=r.radius),signature=selected.map(r=>r.id).join('|');
      if(signature===cell.signature)continue;rebuild(cell,selected,hour);cell.signature=signature;
    }lastKey=key;}catch(error){lastKey='';throw error;}finally{refreshStats();}
  }
  function releaseResources(){
    if(disposed)return;disposed=true;const errors=[],clean=fn=>{try{fn();}catch(e){errors.push(e);}};
    for(const cell of cells.values())clean(()=>clearCell(cell));
    clean(()=>root.removeFromParent());for(const g of primitivePool.values())clean(()=>g.dispose());primitivePool.clear();
    Object.values(mats).forEach(m=>clean(()=>m.dispose()));clean(()=>atlas?.dispose());stats.textureBytes=0;refreshStats();
    if(errors.length)throw new AggregateError(errors,'world_material_dispose_failed');
  }
  try { update(true); } catch(error){releaseResources();throw error;}
  return {root,plan,update,stats:()=>structuredClone(stats),dispose:releaseResources};
}
