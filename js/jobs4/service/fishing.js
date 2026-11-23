import * as THREE from '../../../lib/three.module.js';
import { createServiceFrame } from './frame.js';
import { fisherPlugin, fishingCue, fishingProgress, isFishingTask, rodPhase } from '../../shared/v2/jobs/service/fishing.js';
import { rollCatches } from '../../shared/v2/jobs/service/fish_catch.js';
import { scoreLog } from '../../shared/v2/jobs_api.js';
import { SERVICE_DESIGN, RIVER_FISH } from '../../shared/v2/jobs/service/design.js';
import { setRiverFishText } from '../../v2/river_fish_text.js';
// The legacy hobby owns this shared module. Load it when the service UI opens.
const { FishKinematics } = await import('../../hobby/fish_sim.js');

const limit = (t, beat, grade) => t.tolerances[beat][grade].predicates.find(p => p.metric === 'timingErrorMs')?.value;
const powerWindow = (t, grade) => t.tolerances.power[grade].predicates.find(p => p.metric === 'powerRatio');
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
// Leaf-owned view copy. IDs, task data and recorder payloads stay in their
// original form; the shared frame owns its feedback and settings labels.
const COPY = {
  read_water: { vi: 'Đọc nước · R', en: 'Read water · R' },
  rod_cast: { vi: 'Quăng cần · Space', en: 'Cast rod · Space' },
  hook: { vi: 'Giật cần · Enter', en: 'Hook · Enter' },
  press: { vi: 'Giữ chài · Space', en: 'Hold net · Space' },
  release: { vi: 'Nhả chài · Space', en: 'Release net · Space' },
  spread: { vi: 'Xòe chài · Enter', en: 'Spread net · Enter' },
  retrieve: { vi: 'Kéo thu · T', en: 'Retrieve catch · T' },
  retrieve_net: { vi: 'Thu lưới · T', en: 'Retrieve net · T' },
  complete: { vi: 'Kết ca · C', en: 'Finish shift · C' },
  cast: { vi: 'Quăng · Space', en: 'Cast · Space' },
  camera: { vi: 'Góc nhìn · Tab', en: 'Camera view · Tab' },
  canvas: { vi: 'Hình khối ngư dân, ghe và chài', en: 'Fisher, boat and net models' },
  fisher: { vi: 'Ngư dân sông', en: 'River fisher' },
  hoc_viec: { vi: 'Học việc', en: 'Apprentice' },
  tho: { vi: 'Thợ', en: 'Worker' },
  tho_ca: { vi: 'Thợ cả', en: 'Master' },
  chu: { vi: 'Chủ', en: 'Owner' },
  title: { vi: '{job} · {rank}', en: '{job} · {rank}' },
  boat: { vi: 'Ghe đánh cá', en: 'Fishing boat' },
  shore: { vi: 'Bờ câu', en: 'Fishing bank' },
  location: { vi: '{place} · {water}', en: '{place} · {water}' },
  gauges: { vi: 'Lực và nhịp đánh cá', en: 'Fishing power and timing' },
  tolerances: {
    vi: 'Lực {powerMin}–{powerMax}% · Khá {goodMin}–{goodMax}% · Xòe ±{spreadPerfect}/{spreadGood} ms · Kéo ±{pullPerfect}/{pullGood} ms',
    en: 'Power {powerMin}–{powerMax}% · Good {goodMin}–{goodMax}% · Spread ±{spreadPerfect}/{spreadGood} ms · Pull ±{pullPerfect}/{pullGood} ms',
  },
  lane_owner: { vi: '{lane} · {owner}', en: '{lane} · {owner}' },
  you: { vi: 'Bạn', en: 'You' },
  npc: { vi: 'NPC', en: 'NPC' },
  teammate: { vi: 'Đồng đội', en: 'Teammate' },
  read_step: { vi: 'đọc nước', en: 'read water' },
  retrieve_step: { vi: 'thu cá', en: 'retrieve fish' },
  partial_catch: { vi: 'Đã thu mẻ · chờ kết ca để xác minh cá', en: 'Catch retrieved · finish the shift to verify fish' },
  unverified_catch: { vi: 'Ca chưa đạt xác minh · chưa có cá', en: 'Shift not verified · no fish yet' },
  confirmed_catch: { vi: 'Mẻ cá đã xác nhận', en: 'Catch confirmed' },
  estimated_catch: { vi: 'Mẻ cá ước tính · chốt sau xác minh ca', en: 'Estimated catch · confirmed after shift verification' },
  catch_weight: { vi: '{weight} g · {rarity}', en: '{weight} g · {rarity}' },
  rare: { vi: 'Hiếm', en: 'Rare' },
  common: { vi: 'Thường', en: 'Common' },
  lane_progress: { vi: 'Làn {current}/{total}', en: 'Lane {current}/{total}' },
  round_progress: { vi: 'Mẻ {current}/{total}', en: 'Round {current}/{total}' },
  pull_lane: { vi: 'Kéo làn {lane} · Space', en: 'Pull lane {lane} · Space' },
  submitted: { vi: 'Đã gửi ca · chờ kết quả', en: 'Shift submitted · awaiting results' },
  watch_water: { vi: 'Quan sát bọt và gợn nước', en: 'Watch the bubbles and ripples' },
  wait_retrieve: { vi: 'Chờ thu mẻ · {seconds} s', en: 'Wait to retrieve · {seconds} s' },
  follow_rhythm: { vi: 'Theo dõi nhịp của bạn', en: 'Follow your rhythm' },
  power: { vi: 'Lực {power}%', en: 'Power {power}%' },
  float_bite: { vi: 'Phao động · giật ở vạch', en: 'Float moving · hook at the mark' },
  float_wait: { vi: 'Chờ phao', en: 'Wait for the float' },
  net_apex: { vi: 'Đỉnh chài {error} ms', en: 'Net apex {error} ms' },
  water_cue: { vi: 'Bọt + gợn nước', en: 'Bubbles + ripples' },
  night_rhythm: { vi: 'Nhịp lưới đêm', en: 'Night net rhythm' },
  shift_complete: { vi: 'Xong ca', en: 'Shift complete' },
  retrieve_cue: { vi: 'Thu mẻ', en: 'Retrieve catch' },
  night_status: { vi: 'Bạn kéo làn {lane} · {npcs} NPC phụ nhịp', en: 'You pull lane {lane} · {npcs} NPC helpers' },
  gear_status: { vi: '{water} · {gear}', en: '{water} · {gear}' },
  net: { vi: 'Chài', en: 'Cast net' },
  rod: { vi: 'Cần câu', en: 'Rod' },
  round_complete: { vi: 'Xong mẻ', en: 'Round complete' },
};

function fishingCopy(language) {
  const lang = language === 'en' ? 'en' : 'vi';
  const numbers = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 0 });
  return {
    word: key => COPY[key][lang],
    number: value => numbers.format(value),
    line: (key, values) => COPY[key][lang].replace(/\{(\w+)\}/g, (_match, name) => String(values[name])),
    supplied: (value, fallback) => [value?.[lang], value?.vi, value?.en].find(text => typeof text === 'string' && text.trim()) || fallback,
  };
}

// Local D5 procedural grey box. All parts, including crew and hand tools, are
// included in the same budget. The shared bowEye texture remains caller-owned.
function buildFishingGeometry(task, profile, bowEye) {
  const borrowedTexture = bowEye?.isTexture ? bowEye : bowEye?.texture?.isTexture ? bowEye.texture : null;
  const group = new THREE.Group(), geometries = [], materials = [], all = [], actors = [];
  const parts = [], personParts = [];
  const add = (list, geo, color, position = [0, 0, 0], scale = [1, 1, 1], rotation = [0, 0, 0]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); geo.dispose();
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(...scale));
    g.applyMatrix4(matrix); const p = g.getAttribute('position'), c = new THREE.Color(color);
    for (let i = 0; i < p.count; i++) list.push([p.getX(i), p.getY(i), p.getZ(i), c.r, c.g, c.b]);
    g.dispose();
  };
  const box = (list, color, p, s, rotation) => add(list, new THREE.BoxGeometry(1, 1, 1), color, p, s, rotation);
  const mesh = (list, opts = {}) => {
    const g = new THREE.BufferGeometry(); geometries.push(g);
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(v => v.slice(0, 3)), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(v => v.slice(3)), 3));
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opts }); materials.push(m);
    const object = new THREE.Mesh(g, m); group.add(object); all.push(object); return object;
  };
  const segments = profile === 'T0' ? 4 : profile === 'T1' ? 6 : profile === 'T2M' ? 8 : 12;
  const waterGeometry = new THREE.PlaneGeometry(22, 22); waterGeometry.rotateX(-Math.PI / 2); geometries.push(waterGeometry);
  const waterMaterial = new THREE.MeshBasicMaterial({ color: task.mode === 'night_net' ? 0x294448 : 0x719fa1 }); materials.push(waterMaterial);
  const water = new THREE.Mesh(waterGeometry, waterMaterial); water.position.set(0, -.12, 1); group.add(water); all.push(water);
  if (task.boat) {
    // 5.8 x 1.4 x .55 m tapered hull, benches and gunwales.
    const hull = new THREE.BufferGeometry(), pts = [[-2.9,.45,0],[-2.2,.45,-.7],[2.2,.45,-.7],[2.9,.45,0],[2.2,.45,.7],[-2.2,.45,.7],[-1.9,-.1,-.36],[1.9,-.1,-.36],[1.9,-.1,.36],[-1.9,-.1,.36]];
    const faces = [[0,1,6],[0,6,9],[1,2,7],[1,7,6],[2,3,7],[3,8,7],[3,4,8],[4,5,9],[4,9,8],[5,0,9],[6,7,8],[6,8,9]];
    hull.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap(f => f.flatMap(i => pts[i])),3)); add(parts,hull,0x756657,[0,0,0]);
    for (const x of [-1.5,0,1.5]) box(parts,0xb3a38b,[x,.35,0],[.28,.12,1.15]);
    for (const z of [-.65,.65]) box(parts,0xa38d75,[0,.47,z],[4.5,.1,.09]);
    box(parts,0x756657,[.6,.52,.9],[2.7,.04,.06],[0,.35,0]);
    const texture = bowEye?.isTexture ? bowEye : bowEye?.texture?.isTexture ? bowEye.texture : null;
    const decalGeometry = new THREE.PlaneGeometry(.24,.18), decalMaterial = new THREE.MeshBasicMaterial({ color:texture?0xffffff:0xc5bfb2, map:texture, side:THREE.DoubleSide });
    geometries.push(decalGeometry);materials.push(decalMaterial);
    // One draw for the two small planes. The QA stage explicitly labels them.
    const decalParts = [];
    for (const z of [-.4,.4]) add(decalParts,decalGeometry.clone(),0xffffff,[2.52,.35,z],[1,1,1],[0,z<0?Math.PI:0,0]);
    const decal = mesh(decalParts);
    // Each transformed plane retains its own UVs; the injected map is borrowed.
    decal.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(Array.from({length:2},()=>[0,1,0,0,1,1,0,0,1,0,1,1]).flat(),2));
    const old = decal.material; decal.material=decalMaterial; old.dispose();
  } else box(parts,0x989384,[0,-.05,-1.7],[7,.2,2]);
  // Basket, bait tin, hands' equipment; T0 drops the extra rim detail.
  add(parts,new THREE.CylinderGeometry(.175,.14,.3,segments),0xa79b7b,[-1,.3,-.45]);
  add(parts,new THREE.CylinderGeometry(.05,.05,.06,segments),0xbfc3bd,[-.5,.2,-.45]);
  if (profile !== 'T0') add(parts,new THREE.TorusGeometry(.175,.018,3,segments),0x615d4d,[-1,.46,-.45],[1,1,1],[Math.PI/2,0,0]);
  const slots = task.mode === 'night_net' ? task.slots : [{ id:'ngu_dan',npc:false }];
  slots.forEach((slot,i) => {
    const x = task.mode === 'night_net' ? (i-(slots.length-1)/2)*.9 : -.4;
    const z = task.boat ? 0 : -1.5, y = task.boat ? .42 : .05;
    actors.push({ id:slot.id,npc:slot.npc,x,y,z });
    box(personParts,slot.id===task.role?0x6c8584:0x8b8478,[x,y+.85,z],[.48,.65,.3]);
    box(personParts,0x4c5660,[x-.13,y+.32,z],[.17,.64,.22]);box(personParts,0x4c5660,[x+.13,y+.32,z],[.17,.64,.22]);
    add(personParts,new THREE.SphereGeometry(.18,segments,4),0xb6a997,[x,y+1.34,z]);
    box(personParts,0xb6a997,[x-.3,y+.85,z+.1],[.13,.5,.13],[.3,0,-.25]);box(personParts,0xb6a997,[x+.3,y+.85,z+.1],[.13,.5,.13],[.3,0,.25]);
    if(profile!=='T0')add(personParts,new THREE.ConeGeometry(.3,.12,segments),0xb7ae96,[x,y+1.54,z]);
  });
  if (task.mode === 'night_net') {
    box(parts,0xa89569,[1.3,.8,-.3],[.2,.42,.2]);box(parts,0xf0ce83,[1.3,.81,-.3],[.13,.24,.13]);
    if (['T3','T2'].includes(profile)) { const light=new THREE.PointLight(0xffc681,1,6,2);light.position.set(1.3,.85,-.3);group.add(light); }
  }
  const staticMesh=mesh(parts), crew=mesh(personParts);
  let net;
  if (task.mode === 'night_net') {
    const list=[]; const panels=profile==='T0'?15:30;
    for(let i=0;i<panels;i++) {
      const x=-15+i*30/panels,w=30/panels;
      list.push(...[[x,0,2],[x+w,0,2],[x+w,-2.5,2],[x,0,2],[x+w,-2.5,2],[x,-2.5,2]].map(p=>[...p,.73,.73,.67]));
      box(parts,0xc3c6bd,[x,0,2],[.12,.12,.12]);
    }
    net=mesh(list,{transparent:true,opacity:.65,depthWrite:false});
    // Floats join the static batch, avoiding per-float draw calls.
    group.remove(staticMesh);staticMesh.geometry.dispose();staticMesh.material.dispose();all.splice(all.indexOf(staticMesh),1);mesh(parts);
  } else {
    const list=[], segmentsNet=profile==='T0'?1:['T1','T2M'].includes(profile)?12:24, rings=profile==='T0'?1:profile==='T1'?3:4;
    if(profile==='T0') list.push(...[[-2.2,0,-2.2],[2.2,0,-2.2],[2.2,0,2.2],[-2.2,0,-2.2],[2.2,0,2.2],[-2.2,0,2.2]].map(p=>[...p,.8,.78,.7]));
    else for(let ring=0;ring<rings;ring++)for(let j=0;j<segmentsNet;j++) {
      const p=(r,n)=>[r/rings*2.2*Math.cos(n/segmentsNet*Math.PI*2),0,r/rings*2.2*Math.sin(n/segmentsNet*Math.PI*2),.8,.78,.7];
      list.push(p(ring,j),p(ring+1,j),p(ring+1,j+1),p(ring,j),p(ring+1,j+1),p(ring,j+1));
    }
    net=mesh(list,{wireframe:profile!=='T0',transparent:true,opacity:.85,depthWrite:false});net.position.set(0,.05,3.2);
  }
  const rodParts=[];box(rodParts,0x625d50,[0,1.8,0],[.035,3.6,.035]);const rod=mesh(rodParts);rod.visible=task.mode!=='night_net';
  // One merged G3 overlay at higher tiers. T0 uses the DOM ring only.
  const cueParts=[];
  if(profile!=='T0'){
    add(cueParts,new THREE.TorusGeometry(.45,.03,3,24),0xe8d3a2,[0,0,0],[1,1,1],[Math.PI/2,0,0]);
    for(let i=0;i<3;i++)add(cueParts,new THREE.TorusGeometry(.45,.03,3,12),0xe8d3a2,[-1+i,.005,-.4+i*.3],[.18,.18,.18],[Math.PI/2,0,0]);
  }
  const waterCue=profile==='T0'?new THREE.Group():mesh(cueParts);waterCue.position.set(0,.02,3.2);
  return {group,net,rod,crew,waterCue,actors,profile,all,
    stats:()=>({calls:all.filter(m=>m.visible).length,tris:all.filter(m=>m.visible).reduce((n,m)=>n+m.geometry.getAttribute('position').count/3,0),texMiB:borrowedTexture?((borrowedTexture.image?.width||256)*(borrowedTexture.image?.height||256)*4/1048576*4/3):0,particles:0,lights:group.children.filter(c=>c.isLight).length,profile,components:{crew:actors.length,boat:task.boat?1:0,net:1,basket:1,bait:1,rod:task.mode==='night_net'?0:1,bowEye:task.boat?2:0,overlay:profile==='T0'?0:1,rope:0},tier0Drop:profile==='T0',placeholder:true}),
    dispose(){for(const g of new Set(geometries))g.dispose();for(const m of new Set(materials))m.dispose();group.clear();},
  };
}

export function createFishingPresentation({ root, task, tier = 1, profile: suppliedProfile, bowEye, settings = {}, lang }) {
  const profile=suppliedProfile||(['T0','T1','T2','T3'][clamp(Math.trunc(tier),0,3)]),model=buildFishingGeometry(task,profile,bowEye),world=new THREE.Scene();world.background=new THREE.Color(task.mode==='night_net'?0x253a40:0xc5cfca);world.add(model.group);
  const camera=new THREE.PerspectiveCamera(50,1,.1,100);camera.position.set(6,6,10);camera.lookAt(0,.6,1);let renderer=null,disposed=false,lastW=0,lastH=0;
  const canvas=root.ownerDocument.createElement('canvas');canvas.className='g6-fish-canvas';canvas.setAttribute('aria-label',fishingCopy(lang).word('canvas'));
  try {if(typeof canvas.getContext==='function'){renderer=new THREE.WebGLRenderer({canvas,antialias:false});renderer.setPixelRatio(1);root.append(canvas);}}catch{canvas.remove();}
  const kinematics=new FishKinematics(),osMotion=root.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');let latest={},measured=false,profiles={};
  const render=()=>{if(!renderer)return;const r=root.getBoundingClientRect(),w=Math.max(1,Math.round(r.width)),h=Math.max(1,Math.round(r.height));if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();lastW=w;lastH=h;}renderer.render(world,camera);};
  function measure(){if(measured)return;measured=true;const saved=model.group.visible;model.group.visible=false;for(const p of SERVICE_DESIGN.budgets.classes.profiles){const m=buildFishingGeometry(task,p,bowEye);world.add(m.group);render();profiles[p]={...m.stats(),...(renderer?{calls:renderer.info.render.calls,tris:renderer.info.render.triangles,rendered:true}:{rendered:false})};world.remove(m.group);m.dispose();}model.group.visible=saved;render();}
  return {update(now,state,localLog,currentSettings=settings){if(disposed)return;latest=state||{};const r=task.rounds[latest.roundIndex],release=localLog?.findLast(e=>e.kind==='release'&&e.payload.roundId===r?.id),cast=localLog?.findLast(e=>e.kind==='rod_cast'&&e.payload.roundId===r?.id);
    const reduced=!!(currentSettings.reducedMotion||osMotion?.matches);
    const phase=latest.completed?'result':r?.gear==='rod'&&cast?(rodPhase(task,r,now,cast.atMs)==='bite'?'bite':'floating'):latest.holding?'casting':'ready';kinematics.step(phase,reduced?0:(now-(cast?.atMs||0))/1000,.5,0);model.rod.rotation.x=(90-kinematics.pitch)*Math.PI/180;model.rod.position.set(-.4,.3,0);
    if(task.mode!=='night_net'){model.net.visible=r?.gear==='net';if(release){const t=clamp((now-release.atMs)/task.net.flightMs,0,1),spread=localLog?.some(e=>e.kind==='spread'&&e.payload.roundId===r.id);model.net.position.set(0,reduced?.1:.1+Math.sin(t*Math.PI)*2,1+t*2);model.net.scale.setScalar(spread?1:.2+.6*t);}else model.net.scale.setScalar(.3);}
    model.waterCue.scale.setScalar(reduced?1:1+(now%task.cueLeadMs)/task.cueLeadMs*.25);render();measure();},
    setView(side){camera.position.set(side?-6:6,side?8:6,side?8:10);camera.lookAt(0,.6,1);render();},
    inspect(){return{profile,profiles:structuredClone(profiles),current:{...model.stats(),...(renderer?{calls:renderer.info.render.calls,tris:renderer.info.render.triangles,rendered:true}:{rendered:false})},renderer:renderer?{revision:THREE.REVISION,gpu:renderer.getContext().getParameter(renderer.getContext().RENDERER)}:null,bowEyePlaceholder:!bowEye?.isTexture&&!bowEye?.texture?.isTexture};},
    dispose(){if(disposed)return;disposed=true;model.dispose();renderer?.dispose();renderer?.forceContextLoss();canvas.remove();world.clear();},
  };
}

export function mountFisher(options) {
  const {root,task,runner,clock,input,assets,scene,prose}=options||{};
  if(options?.enabled===false)throw new TypeError('v2_disabled');
  if(options?.hobbyActive===true||typeof options?.hobbyActive==='function'&&options.hobbyActive())throw new TypeError('hobby_active');
  if(!isFishingTask(task))throw new TypeError('invalid_fishing_task');
  const copy=fishingCopy(options?.lang),jobName=SERVICE_DESIGN.rows.find(row=>row.id===task.jobId)?.name;
  const frame=createServiceFrame({...options,title:copy.line('title',{job:copy.supplied(jobName,copy.word('fisher')),rank:copy.word(task.rank)}),cameraPreset:task.cameraPreset}),doc=root.ownerDocument,keyboard=input?.target||root;
  if(!doc.head.querySelector('[data-g6-fishing-css]')){const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('../../../css/v2/service_fishing.css',import.meta.url).href;link.setAttribute('data-g6-fishing-css','');doc.head.append(link);}
  const make=(tag,cls,text)=>{const el=doc.createElement(tag);el.className=cls;if(text!==undefined)el.textContent=text;return el;};
  const controlText=(el,text)=>{el.textContent=text;el.setAttribute('aria-label',text);};
  const button=(action,text,cls='g6-action')=>{const b=make('button',cls);controlText(b,text);b.type='button';b.setAttribute('data-service-action',action);return b;};
  const previousFocus=doc.activeElement;frame.own(()=>previousFocus?.focus?.());
  const view=make('section','g6-fish-view'),label=make('p','g6-fish-placeholder',copy.line('location',{place:copy.word(task.boat?'boat':'shore'),water:task.spot.water})),hint=make('p','g6-fish-hint'),gauge=make('aside','g6-fish-gauges'),ring=make('div','g6-fish-ring'),ringWord=make('strong','g6-fish-ring-word'),needle=make('i','g6-fish-needle');
  ring.append(needle,ringWord);gauge.setAttribute('data-service-slot','gaugeSide');gauge.setAttribute('aria-label',copy.word('gauges'));hint.setAttribute('role','status');view.append(label,ring);frame.body.append(view,hint,gauge);
  const perfectPower=powerWindow(task,'perfect'),goodPower=powerWindow(task,'good');
  const tolerance=make('p','g6-fish-tolerances',copy.line('tolerances',{powerMin:copy.number(Math.round(perfectPower.min*100)),powerMax:copy.number(Math.round(perfectPower.max*100)),goodMin:copy.number(Math.round(goodPower.min*100)),goodMax:copy.number(Math.round(goodPower.max*100)),spreadPerfect:copy.number(limit(task,'spread','perfect')),spreadGood:copy.number(limit(task,'spread','good')),pullPerfect:copy.number(limit(task,'pull','perfect')),pullGood:copy.number(limit(task,'pull','good'))}));gauge.append(tolerance);
  const status=make('p','g6-fish-status'),lanes=make('div','g6-fish-lanes');gauge.append(status,lanes);
  const laneNodes=task.slots.map((slot,i)=>{const l=make('div','g6-fish-lane'),word=make('span','',copy.line('lane_owner',{lane:copy.number(i+1),owner:copy.word(slot.id===task.role?'you':slot.npc?'npc':'teammate')})),marker=make('i','g6-fish-marker');l.setAttribute('data-lane',String(i));l.append(word,marker);lanes.append(l);return{l,marker};});
  const controls=make('div','g6-fish-controls'),main=button('cast',copy.word('cast')),read=button('read_water',copy.word('read_water'),'g6-secondary'),retrieve=button('retrieve',copy.word('retrieve'),'g6-secondary'),finish=button('complete',copy.word('complete'),'g6-secondary'),cameraButton=button('camera',copy.word('camera'),'g6-secondary');
  controls.append(main,read,retrieve,finish,cameraButton);frame.body.append(controls);
  const cards=make('section','g6-fish-cards');cards.setAttribute('aria-live','polite');frame.body.append(cards);
  for(const prop of task.props)frame.own(assets?.acquire?.(prop.id));
  const actor=(id,kind,x,y,z,sx,sy,sz)=>({id,kind,position:{x,y,z},size:{x:sx,y:sy,z:sz}});
  scene?.set?.({origin:{x:0,y:0,z:0},actors:[actor('fisher','player',0,.9,0,.6,1.8,.5),...task.slots.filter(s=>s.id!==task.role).map((s,i)=>actor(s.id,'npc',-1+i,.9,-1,.6,1.8,.5)),actor('basket','prop',-1,.2,0,.35,.3,.35),...(task.boat?[actor('ghe','boat',0,.1,1,task.boat.LOA,task.boat.depth,task.boat.beam),actor('bow-eye-placeholder','bowEye',2.8,.6,1,.24,.18,1)]:[])]});
  const presentation=frame.own(createFishingPresentation({root:view,task,tier:options.tier,bowEye:options.bowEye,profile:options.profile,settings:frame.settings,lang:options.lang}));
  const log=[...(options.draft?.data.events??[])];
  let held=log.at(-1)?.kind==='press',pointer=null,finished=log.at(-1)?.kind==='complete',lastCard='',cameraSide=0,receipt=null;
  const now=()=>Math.round(clock.now());
  const progress=()=>fishingProgress(log,task,Math.min(task.maxDurationMs,now()));
  function action(detail=progress()){
    const s=detail.state;if(!s)return null;if(s.completed)return 'done';
    if(task.mode==='night_net'){if(!s.nightRead)return 'read_water';if(s.netRetrieved)return 'complete';if(now()>=task.retrieval.scheduledMs)return 'retrieve_net';return 'pull';}
    const r=task.rounds[s.roundIndex];if(!r)return 'complete';
    if(s.stage==='read')return 'read_water';if(s.stage==='cast')return r.gear==='rod'?'rod_cast':'press';if(s.stage==='held')return 'release';
    if(s.stage==='bite'){const cast=log.find(e=>e.kind==='rod_cast'&&e.payload.roundId===r.id);return rodPhase(task,r,now(),cast?.atMs)==='expired'?'retrieve':'hook';}
    if(s.stage==='apex'){const release=log.find(e=>e.kind==='release'&&e.payload.roundId===r.id);return now()>release.atMs+task.net.flightMs+task.cueLeadMs?'retrieve':'spread';}return 'retrieve';
  }
  function payloadFor(kind){if(['complete','retrieve_net'].includes(kind))return{};if(kind==='pull'){const b=task.pulls.find(b=>b.role===task.role&&!log.some(e=>e.kind==='pull'&&e.payload.beatId===b.id)&&now()>=b.scheduledMs&&now()<=b.deadlineMs);return b?{beatId:b.id,lane:b.lane}:null;}return{roundId:task.mode==='night_net'?'night':task.rounds[progress().state.roundIndex]?.id};}
  function record(kind){
    if(frame.disposed||finished)return false;const atMs=now(),p=payloadFor(kind);if(!p)return false;
    const e={atMs,reactionMs:0,kind,payload:{...p,role:task.role}},origin=fishingCue(task,e,log);e.reactionMs=atMs-origin;
    if(!Number.isFinite(origin)||e.reactionMs<task.validation.minReactionMs)return false;
    const result=fishingProgress([...log,e],task,atMs);if(!result.state){frame.feedback('soft_fail');return false;}
    if(runner.record(e)===false)return false;
    log.push(e);frame.setQuality(result.quality);
    const changedId=kind==='pull'?p.beatId:kind==='hook'?`${p.roundId}:rod`:kind==='release'?`${p.roundId}:power`:kind==='spread'?`${p.roundId}:spread`:null;
    if(kind!=='press')frame.feedback(kind==='complete'?'task_done':changedId?result.beats.find(b=>b.id===changedId)?.grade||'miss':'step_done',{step:copy.word(kind==='read_water'?'read_step':'retrieve_step')});
    if(kind==='complete'){finished=true;const result=runner.finish();if(result?.then)result.then(value=>{if(!frame.disposed){receipt=value;renderCards();}}).catch(()=>{});else receipt=result;}
    if(['retrieve','retrieve_net','complete'].includes(kind))renderCards();update();return true;
  }
  function perform(){const a=action();if(['rod_cast','hook','spread','pull'].includes(a))record(a);}
  function press(){if(frame.disposed)return;const a=action();if(a==='press'){if(record('press')){held=true;main.setAttribute('aria-pressed','true');}}else if(['rod_cast','hook','spread','pull'].includes(a))record(a);}
  function release(){if(held){held=false;record('release');}pointer=null;}
  const abortHold=()=>{const active=held;held=false;if(pointer!==null){try{main.releasePointerCapture?.(pointer);}catch{}}pointer=null;if(active&&!frame.disposed)frame.cancel();};
  frame.listen(main,'pointerdown',e=>{e.preventDefault();pointer=e.pointerId;main.setPointerCapture?.(pointer);if(frame.settings.tapToHold&&held)release();else press();});
  frame.listen(main,'pointerup',e=>{e.preventDefault();if(!frame.settings.tapToHold)release();pointer=null;});
  frame.listen(main,'pointercancel',abortHold);frame.listen(keyboard,'blur',abortHold);
  if(doc.defaultView&&doc.defaultView!==keyboard)frame.listen(doc.defaultView,'blur',abortHold);
  if(typeof doc.addEventListener==='function')frame.listen(doc,'visibilitychange',()=>{if(doc.hidden)abortHold();});
  // Click supports activation by assistive technology. Pointer input already
  // handled its action on pointerdown and must not log it a second time.
  frame.listen(main,'click',e=>{if(e.detail===0||e.detail===undefined)perform();});
  frame.listen(read,'click',()=>{if(action()==='read_water')record('read_water');});
  frame.listen(retrieve,'click',()=>{const a=action();if(['retrieve','retrieve_net'].includes(a))record(a);});
  frame.listen(finish,'click',()=>{if(action()==='complete')record('complete');});
  const changeCamera=()=>{cameraSide=1-cameraSide;presentation.setView?.(cameraSide);cameraButton.setAttribute('aria-pressed',String(!!cameraSide));};frame.listen(cameraButton,'click',changeCamera);
  frame.listen(keyboard,'keydown',e=>{if(e.repeat||frame.disposed||finished)return;if(['Space','Enter','KeyR','KeyT','KeyC','Escape','Tab'].includes(e.code))e.preventDefault();if(e.code==='Escape')frame.cancel();else if(e.code==='Space'){if(frame.settings.tapToHold&&held)release();else press();}else if(e.code==='Enter')perform();else if(e.code==='KeyR'&&action()==='read_water')record('read_water');else if(e.code==='KeyT'&&['retrieve','retrieve_net'].includes(action()))record(action());else if(e.code==='KeyC'&&action()==='complete')record('complete');else if(e.code==='Tab')changeCamera();});
  frame.listen(keyboard,'keyup',e=>{if(e.code==='Space'&&!frame.settings.tapToHold)release();});
  frame.own(()=>{held=false;if(pointer!==null){try{main.releasePointerCapture?.(pointer);}catch{}}pointer=null;});
  function renderCards(){
    // A retrieved round is still an unfinished shift. Never turn partial or
    // invalid quality into an eligible catch, even for the labelled preview.
    if(!finished){cards.replaceChildren(make('p','g6-fish-card-note',copy.word('partial_catch')));lastCard='';return;}
    const verified=scoreLog({validation:task.validation},fisherPlugin,log,task);
    if(receipt?.valid===false||receipt?.quality===0||verified.valid!==true){cards.replaceChildren(make('p','g6-fish-card-note',copy.word('unverified_catch')));lastCard='';return;}
    const quality=receipt?.valid===true?receipt.quality:verified.quality;
    const rows=Array.isArray(receipt?.catches)?receipt.catches:rollCatches({task,quality});if(!Array.isArray(rows))return;
    const note=receipt?.catches?'confirmed_catch':'estimated_catch',key=JSON.stringify([note,rows]);if(lastCard===key)return;lastCard=key;cards.replaceChildren();cards.append(make('p','g6-fish-card-note',copy.word(note)));
    for (const caught of rows) {
      const row=RIVER_FISH.find(fish=>fish.id===caught.speciesId);
      if(!row)continue;
      const card=make('article','g6-fish-card'),image=make('img',''),title=make('strong','');
      const supplied=prose?.get?.(row.soId)?.title;
      const locale=options.lang==='en'?'en':'vi';
      const language=[locale,'vi','en'].find(lang=>typeof supplied?.[lang]==='string'&&supplied[lang].trim())??locale;
      setRiverFishText(title,row.soId,'title',language);
      image.src=new URL('../../../'+row.art.path,import.meta.url).href;
      image.alt=title.textContent;image.width=64;image.height=64;
      card.setAttribute('data-rare',String(caught.rare));
      card.append(image,title,make('span','',copy.line('catch_weight',{weight:copy.number(caught.weightG),rarity:copy.word(caught.rare?'rare':'common')})));
      cards.append(card);
    }
  }
  function update(){
    if(frame.disposed)return;const n=now();if(n>task.maxDurationMs){abortHold();frame.dispose();return;}frame.update(n);const detail=progress();if(!detail.state)return;
    const a=action(detail),s=detail.state,r=task.rounds[s.roundIndex];frame.setStep(copy.line(task.mode==='night_net'?'lane_progress':'round_progress',{current:copy.number(task.mode==='night_net'?task.slots.findIndex(v=>v.id===task.role)+1:Math.min(s.roundIndex+1,task.rounds.length)),total:copy.number(task.mode==='night_net'?task.slots.length:task.rounds.length)}));
    const payload=payloadFor(a),origin=payload?fishingCue(task,{kind:a,payload},log):NaN;
    const actionable=Number.isFinite(origin)&&n-origin>=task.validation.minReactionMs;
    main.disabled=!['rod_cast','press','release','hook','spread','pull'].includes(a)||!actionable;read.disabled=a!=='read_water'||!actionable;retrieve.disabled=!['retrieve','retrieve_net'].includes(a)||n<(task.mode==='night_net'?task.retrieval.targetAtMs:r?.retrieve.targetAtMs);finish.disabled=a!=='complete'||n<task.durationMs;
    const castAction=['rod_cast','press','release','hook','spread'].includes(a)?a:r?.gear==='rod'?'rod_cast':'press';
    controlText(main,task.mode==='night_net'?copy.line('pull_lane',{lane:copy.number(task.slots.findIndex(v=>v.id===task.role)+1)}):copy.word(castAction));main.setAttribute('aria-pressed',String(held));controlText(retrieve,copy.word(task.mode==='night_net'?'retrieve_net':'retrieve'));
    hint.textContent=a==='done'?copy.word('submitted'):a==='read_water'?copy.word('watch_water'):a==='retrieve'&&r&&n<r.retrieve.targetAtMs?copy.line('wait_retrieve',{seconds:copy.number(Math.ceil((r.retrieve.targetAtMs-n)/1000))}):COPY[a]?copy.word(a):copy.word('follow_rhythm');
    if(a==='press'||a==='release'){const pressEvent=log.find(e=>e.kind==='press'&&e.payload.roundId===r?.id),power=pressEvent?clamp((n-pressEvent.atMs)/task.net.chargeMs,0,1):0;ringWord.textContent=copy.line('power',{power:copy.number(Math.round(power*100))});ring.style.setProperty('--fish-progress',String(power));}
    else if(a==='hook'){const cast=log.find(e=>e.kind==='rod_cast'&&e.payload.roundId===r?.id),phase=rodPhase(task,r,n,cast?.atMs);ringWord.textContent=copy.word(phase==='bite'?'float_bite':'float_wait');ring.style.setProperty('--fish-progress',String(clamp((n-r.bite.scheduledMs)/(r.bite.targetAtMs-r.bite.scheduledMs),0,1)));}
    else if(a==='spread'){const release=log.find(e=>e.kind==='release'&&e.payload.roundId===r?.id),error=n-release.atMs-task.net.flightMs;ringWord.textContent=copy.line('net_apex',{error:copy.number(Math.round(error))});ring.style.setProperty('--fish-progress',String(clamp(1-Math.abs(error)/task.net.spreadDecayMs,0,1)));}
    else ringWord.textContent=copy.word(a==='read_water'?'water_cue':a==='pull'?'night_rhythm':a==='done'?'shift_complete':'retrieve_cue');
    for(const [i,node]of laneNodes.entries()){const beat=task.pulls.find(b=>b.lane===i&&n>=b.scheduledMs&&n<=b.deadlineMs),played=beat&&(task.slots[i].npc?n>=beat.targetAtMs:log.some(e=>e.kind==='pull'&&e.payload.beatId===beat.id));node.l.setAttribute('data-active',String(!!beat));node.l.setAttribute('data-played',String(!!played));node.marker.hidden=!beat;if(beat)node.marker.style.left=`${clamp(50*(n-beat.scheduledMs)/(beat.targetAtMs-beat.scheduledMs),0,100)}%`;}
    status.textContent=task.mode==='night_net'?copy.line('night_status',{lane:copy.number(task.slots.findIndex(v=>v.id===task.role)+1),npcs:copy.number(task.slots.filter(v=>v.npc).length)}):copy.line('gear_status',{water:task.spot.water,gear:copy.word(r?.gear==='net'?'net':r?.gear==='rod'?'rod':'round_complete')});
    presentation.update(n,detail.state,log,frame.settings);
  }
  update();root.tabIndex=0;root.focus?.();
  return Object.freeze({update,dispose:frame.dispose,setSettings:patch=>{frame.setSettings(patch);update();},inspect:()=>({disposed:frame.disposed,completed:finished,recorded:log.length,holding:held,state:progress().state,graphics:presentation.inspect(),catchCards:cards.textContent}),
    qaPlan({input:mode='keyboard'}={}){
      const plan=[];let count=0;
      const simple=(kind,atMs,cueAtMs,code,action=kind)=>plan.push({atMs,cueAtMs,type:mode==='keyboard'?'key':'tap',code,selector:`[data-service-action="${action}"]`,waitForLogCount:++count});
      if(task.mode==='night_net'){simple('read_water',task.waterCue.targetAtMs,task.waterCue.scheduledMs,'KeyR');for(const b of task.pulls.filter(b=>b.role===task.role))simple('pull',b.targetAtMs,b.scheduledMs,'Space','cast');simple('retrieve_net',task.retrieval.targetAtMs,task.retrieval.scheduledMs,'KeyT','retrieve');}
      else for(const r of task.rounds){simple('read_water',r.read.targetAtMs,r.read.scheduledMs,'KeyR');if(r.gear==='rod'){simple('rod_cast',r.cast.targetAtMs,r.cast.scheduledMs,'Space','cast');simple('hook',r.bite.targetAtMs,r.bite.scheduledMs,'Enter','cast');}
        else{plan.push({atMs:r.hold.targetAtMs,cueAtMs:r.hold.scheduledMs,type:mode==='keyboard'?'keyDown':'pointerDown',code:'Space',selector:'[data-service-action="cast"]',pointer:mode==='touch'?'touch':'mouse',waitForLogCount:++count});plan.push({atMs:r.release.targetAtMs,type:mode==='keyboard'?'keyUp':'pointerUp',code:'Space',selector:'[data-service-action="cast"]',pointer:mode==='touch'?'touch':'mouse',waitForLogCount:++count});simple('spread',r.spread.targetAtMs,r.spread.scheduledMs,'Enter','cast');}simple('retrieve',r.retrieve.targetAtMs,r.retrieve.scheduledMs,'KeyT');}
      simple('complete',task.completion.targetAtMs,task.completion.scheduledMs,'KeyC');return plan;
    },
  });
}
export { mountFisher as mount };
