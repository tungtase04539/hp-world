import { icon } from '../ui3/icon.js';
import { text as domText, attribute as domAttribute, hidden as domHidden, style as domStyle, createMapGeometry } from './dom.js';
import { callNearbyMoto } from '../phone/moto.js';
// Bản đồ V2: API Đợt 3 + UI. Toàn bộ lớp này là Canvas2D, không thêm draw call WebGL.
import { ROADS_DT, STREETS } from '../mapdata.js';
import { LANDMARKS } from '../landmarks.js';
import { NPC_DATA } from '../npcs.js';
import { quests } from '../quests.js';
import { waterSD } from '../terrain.js';
import { buildRoadGraph } from '../roadgraph.js';
import { groundHeightNoDeck, BUILD_RADIUS, BUILD_RADIUS_REDUCED } from '../world.js';
import { toast } from '../ui.js';
import * as THREE from 'three';
import { LIMIT, SPEED, validPoint, search, route, worldToScreen, screenToWorld, zoomBy, fitRouteBounds, distanceToPolyline, createReroutePolicy, nearestExperience } from './core.js';
import { openPhone, notify } from '../phone/registry.js';
import { drawBase, drawLabels, palette, refreshPalette, portraitLabelExclusions } from './render.js';
import { lang, onLangChange } from '../i18n.js';
const local=(vi,en)=>lang==='en'?en:vi;
import { createLabelPlacer } from './labels.js';
import { cdeImage } from '../ui/cde_art.js';
import { TIER } from '../device.js';
import {CITYX_BOUNDS} from '../cityx_policy.js';
import {createRouteChip,routeUiHidden} from './route_chip.js';
import {createRouteBeacon} from './route_beacon.js';
import {focusText,blurText} from '../ui/soft_focus.js';

const coachEvent=(event,extra)=>document.dispatchEvent(new CustomEvent('hp:coach-event',{detail:{event,...extra}}));
const $ = (id) => document.getElementById(id);
const LAYER_LABELS = { landmarks: 'Địa danh', quests: 'Nhiệm vụ', jobs: 'Việc làm', friends: 'Bạn bè', parking: 'Bãi xe', food: 'Ăn uống', collectibles: 'Sưu tầm' };
const LAYER_EN={landmarks:'Landmarks',quests:'Quests',jobs:'Jobs',friends:'Friends',parking:'Parking',food:'Food',collectibles:'Collections'};
const state = { style: 'clean', night: false, paletteMode: 'normal', northUp: true, northUpUser: false, arrows: true, fog: true, layers: Object.fromEntries(Object.keys(LAYER_LABELS).map((k) => [k, true])), metres: 420, center: { x: 0, z: 0 }, open: false, destination: null, route: null, mode: 'walk', markers: [], pins: [], points: new Map(), custom: new Map(), visited: new Set(), speeds: { ...SPEED }, world: null, provider: null, social: null, big: null, mini: null, overlay: null };
state.layers.experience = true;
state.experience = [];
state.experienceKind = 'all';
export function setExperienceSpots(spots) { state.experience = spots; refreshControls(); refreshExperienceList(); drawLarge(); }
export function openExperienceLayer() { state.layers.experience = true; state.experienceKind = 'all'; refreshControls(); refreshExperienceList(); openPhone('maps');$('map2Sheet')?.classList.add('expanded');$('map2SheetHandle')?.setAttribute('aria-expanded','true'); }
const saveKey = 'hp3d.map2.v1';
const reroutePolicy = createReroutePolicy();
function save() { try { localStorage.setItem(saveKey, JSON.stringify({ pins: state.pins, visited: [...state.visited], style: state.style, night: state.night, northUp: state.northUp, northUpUser: state.northUpUser, arrows: state.arrows, fog: state.fog })); } catch {} }
function load() { try { const o = JSON.parse(localStorage.getItem(saveKey) || '{}'); state.pins = Array.isArray(o.pins) ? o.pins.filter(validPoint).slice(0, 12).map((p)=>({id:String(p.id||'').slice(0,40),x:p.x,z:p.z,color:p.color===''?'':/^#[0-9a-f]{6}$/i.test(p.color)?p.color:palette().accent,note:String(p.note||'').slice(0,80)})) : []; state.visited = new Set(Array.isArray(o.visited) ? o.visited.filter((n) => Number.isInteger(n)).slice(0, 1000) : []); if (['clean', 'paper'].includes(o.style)) state.style = o.style; for (const k of ['night', 'arrows', 'fog']) if (typeof o[k] === 'boolean') state[k] = o[k]; if (o.northUpUser === true && typeof o.northUp === 'boolean') { state.northUp = o.northUp; state.northUpUser = true; } } catch {} } // MAPARROW1 (chủ dự án 20/11): mặc định bắc ở trên, mũi tên xoay theo hướng; chỉ giữ lựa chọn người chơi tự bấm
const pos = () => state.provider?.() || { x: 0, z: 0, yaw: Math.PI, speed: 0, type: null };
const modeOf = (p) => p.type === 'boat' ? 'boat' : p.type ? 'drive' : 'walk';
const routeSpeed = p => state.preferredMode ? state.speeds[state.mode==='drive'?'motorbike':state.mode] : (state.speeds[p.type]||state.speeds.walk);
let roadGraph = null, boatGraph = null;
function waterGraph() {
  if (boatGraph) return boatGraph;
  const step = 48, nodes = [], edges = [], grid = new Map(), key = (i, j) => `${i},${j}`;
  for (let j = -34; j <= 34; j++) for (let i = -34; i <= 34; i++) {
    const x = i * step, z = j * step;
    if (x * x + z * z > LIMIT * LIMIT || waterSD(x, z) > -4) continue;
    grid.set(key(i, j), nodes.length); nodes.push({ x, z, out: [] });
  }
  for (let j = -34; j <= 34; j++) for (let i = -34; i <= 34; i++) {
    const a = grid.get(key(i, j)); if (a == null) continue;
    for (const [di, dj] of [[1, 0], [0, 1]]) {
      const b = grid.get(key(i + di, j + dj)); if (b == null) continue;
      const mx = (nodes[a].x + nodes[b].x) / 2, mz = (nodes[a].z + nodes[b].z) / 2;
      if (waterSD(mx, mz) > -3) continue;
      const ei = edges.length; edges.push({ a, b, c: 'water', L: step, xs: [nodes[a].x, nodes[b].x], zs: [nodes[a].z, nodes[b].z] });
      nodes[a].out.push(ei * 2); nodes[b].out.push(ei * 2 + 1);
    }
  }
  return (boatGraph = { nodes, edges });
}
function makeRoute() {
  state.lastRouteAttempt=performance.now();
  state._etaKey=null;
  if (!state.destination) { state.route = null; return; }
  if (!validPoint(state.destination)) { state.mode=state.preferredMode||modeOf(pos());state.route=null;return; }
  const p = pos(); state.mode = state.preferredMode || modeOf(p);
  if (state.mode==='boat' && (waterSD(p.x,p.z)>-.5 || waterSD(state.destination.x,state.destination.z)>-.5)) { state.route=null; if($('map2Status'))$('map2Status').textContent=local('Thuyền cần điểm đến trên mặt nước','Boat destinations must be on water'); return; }
  const graph = state.mode === 'boat' ? waterGraph() : (roadGraph ||= buildRoadGraph(state.world?.trafficRoads?.() || ROADS_DT, { radius: LIMIT, margin: 50, includeFootways: true }));
  state.route = route(graph, p, state.destination, state.mode);
  fitDestination();
  if ($('map2Status')) $('map2Status').textContent = state.route ? local('Đang chỉ đường','Following route') : local('Không tìm được tuyến phù hợp','No suitable route found');
}
function fitDestination() {
  if(!state.open || !state.route?.points?.length || !state.big?.closest('#phone.phoneNative[data-phone-layout=portrait]:not([hidden])'))return;
  const {width,height}=mapGeometry.get($('map2Canvas'));
  const padding={top:Math.min(140,.35*height),right:80,bottom:Math.min(sheetHeight+24,.4*height),left:80};
  // A short tray prioritises the two endpoints over distant bends; keep the 90m minimum extent.
  const points=height-padding.top-padding.bottom<120?[state.route.points[0],state.route.points.at(-1)]:state.route.points;
  const fit=fitRouteBounds(points,width,height,padding);
  if(fit){state.center=fit.center;state.metres=fit.metres;}
}
export function addPoint(point) {
  if (!validPoint(point) || !point.id) return false;
  state.points.set(String(point.id), { ...point, label: String(point.label || '').slice(0, 80), layer: String(point.layer || 'collectibles'), found: point.found !== false }); return true;
}
export function removePoint(id) { return state.points.delete(String(id)); }
export function registerLayer(id, layer) {
  if (!/^[a-z][\w-]{0,30}$/i.test(String(id)) || typeof layer?.draw !== 'function') return false;
  state.custom.set(id, { label: String(layer.label || id).slice(0, 40), draw: layer.draw }); state.layers[id] = layer.enabled !== false; refreshControls(); return true;
}
export function unregisterLayer(id) { delete state.layers[id]; const ok = state.custom.delete(id); refreshControls(); return ok; }
export function setDestination(p) {
 const b=CITYX_BOUNDS;
 const cityGuide=p?.guide===true&&state.world?.cityx&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ;
 if(!validPoint(p)&&!cityGuide)return false;
 // iOS (BUILD_RADIUS_REDUCED, js/build_radius.js): ngoài vùng đã dựng không có thế giới — không dẫn đường ra đó.
 if(BUILD_RADIUS_REDUCED&&!cityGuide&&Math.hypot(p.x,p.z)>BUILD_RADIUS-14){toast(local('🚧 Khu này chưa mở trên máy iOS','🚧 This area is not open on iOS yet'));return false;}
 state.destination={x:p.x,z:p.z,label:String(p.label||local('Điểm đến','Destination')).slice(0,80),id:p.id,kind:p.kind,guide: p.guide===true};
 state.placeFresh=false; // đích mới nhất thắng: thẻ địa điểm chọn TRƯỚC lần đặt đích này không còn "mới"
 reroutePolicy.reset();makeRoute();drawLarge();
 if(state.route||state.destination.guide)coachEvent('map:destination',{id:p.id,kind:p.kind});
 if(!state.destination.guide){state.routeChip?.hide();state.routeBeacon?.hide();}
 updateRouteUi(true);return true;
}
export function setTravelSpeed(kind, metresPerSecond) { if (!(kind in SPEED) || !Number.isFinite(metresPerSecond) || metresPerSecond<.5 || metresPerSecond>60) return false; state.speeds[kind]=metresPerSecond;state._etaKey=null;drawLarge();return true; }
export function clearDestination() { state.destination = null; state.route = null; reroutePolicy.reset();state.routeChip?.hide();state.routeBeacon?.hide();drawLarge(); }
export function openMap() { if (!state.big) return; if(!state.big.closest('#phone')){openPhone('maps');return;} state.open = true; state.big.hidden = false; state.center = { x: pos().x, z: pos().z }; fitDestination();refreshExperienceList();drawLarge(); receivePins(); }
export function hudMapStatus() {const p=pos();return {nearPin:state.pins.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<60)};}
export function closeMap() { if (!state.big) return; state.open = false; state.big.hidden = true; state.stampView=(state.stampView||0)+1; }
export function mountMap(container,ctx) {
 state.phoneContext=ctx;state.ownedStamps=[];const view=state.stampView=(state.stampView||0)+1;
 container.append(state.big);openMap();
 Promise.resolve().then(()=>ctx.game?.readTourStamps?.()).then(ids=>{if(view===state.stampView&&state.open){state.ownedStamps=Array.isArray(ids)?ids:[];drawLarge();}}).catch(()=>{});
}
export function getMapInfo() { const p=pos(), near=state.route ? distanceToPolyline(p,state.route.points) : null; return { destination:state.destination, route:state.route, mode:state.mode, remaining:near?.remaining ?? null, position:p }; }
// A coach preview shares the real street graph without replacing the player's destination.
export function previewRoute(destination) {
  if(!validPoint(destination))return null;const p=pos(),mode=modeOf(p);
  const graph=mode==='boat'?waterGraph():(roadGraph ||= buildRoadGraph(state.world?.trafficRoads?.()||ROADS_DT,{radius:LIMIT,margin:50,includeFootways:true}));
  return route(graph,p,destination,mode);
}
function fitCanvas(canvas, w, h) { const dpr = Math.min(TIER<=1?1:2, window.devicePixelRatio || 1); if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); } const o = canvas.getContext('2d'); o.setTransform(dpr, 0, 0, dpr, 0, 0); return o; }
let labelPool=[],labelCount=0,largeLabels=false;
let mapGeometry,sheetHeight=0;
const labelMetrics=new Map();
function measureLabel(o,text){
 const p=palette(),key=p.labelFont+':'+text;
 if(!labelMetrics.has(key)){o.font=p.labelFont;if(labelMetrics.size>=512)labelMetrics.clear();labelMetrics.set(key,{width:o.measureText(text).width+16,height:p.labelHeight});}
 return labelMetrics.get(key);
}
// initMinimap runs before the player's position state exists. Refresh colours only.
function syncMapPalette() {
  state.night = document.documentElement.dataset.theme === 'night';
  state.paletteMode = document.documentElement.dataset.pcColor || 'normal';
  state.colorVision = ['red-green','blue-yellow'].includes(state.paletteMode) ? state.paletteMode : null;
  refreshPalette(); labelMetrics.clear(); drawLarge();
}
const sem=n=>palette()['map-'+n]||palette()[n];
function mapLabel(text,x,y,kind='point',place){
 if(!largeLabels||!text)return;const layer=$('map2Labels');if(!layer)return;
 let n=labelPool[labelCount];const tag=place?'BUTTON':'SPAN';if(n&&n.tagName!==tag){n.remove();n=null;}if(!n){n=document.createElement(tag.toLowerCase());layer.append(n);labelPool[labelCount]=n;}labelCount++;
 if(place){
  const stamp=state.stampCatalog?.find(s=>s.landmarkId===place.id),order=stamp?String(stamp.displayOrder):'',selected=state.destination?.id===place.id,owned=!!stamp&&state.ownedStamps?.includes(stamp.id);
  const appearance=owned?'check':order||place.glyph||'pin';
  if(n.dataset.place!==String(place.id)||n.dataset.label!==text||n.dataset.appearance!==appearance){
   n.replaceChildren();if(order&&!owned){const number=document.createElement('b');number.textContent=order;n.append(number);}else n.append(icon(owned?'check':place.glyph||'pin',{size:24}));
   const caption=document.createElement('span');caption.textContent=text;n.append(caption);n.dataset.place=String(place.id);n.dataset.label=text;n.dataset.appearance=appearance;n.type='button';n.onclick=()=>showPlace({...n.mapPlace,name:n.dataset.label});
  }
  n.mapPlace=place;
  domAttribute(n,'aria-label',text+(order?` · ${local('Điểm','stop')} ${order}`:'')+' · '+(selected?local('đang chọn','selected'):owned?local('Đã đóng tem','Stamped'):local('Xem địa điểm','View place')));
  domAttribute(n,'class','map2-poi map2-poi-'+(place.glyph||'stamp')+(selected?' is-selected':'')+(owned?' is-collected':''));domAttribute(n,'aria-pressed',selected);
 }
 else{domText(n,text);domAttribute(n,'class','map2-label map2-label-'+kind);}domHidden(n,false);domStyle(n,'transform',`translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`);
}
function point(o,x,y,color,text,radius=6,labels=null,forceLabel=false,shape='circle'){
  o.fillStyle=color;o.beginPath();
  if(shape==='square')o.rect(x-radius,y-radius,radius*2,radius*2);
  else if(shape==='triangle'){o.moveTo(x,y-radius-2);o.lineTo(x+radius+2,y+radius);o.lineTo(x-radius-2,y+radius);o.closePath();}
  else if(shape==='diamond'){o.moveTo(x,y-radius-2);o.lineTo(x+radius+2,y);o.lineTo(x,y+radius+2);o.lineTo(x-radius-2,y);o.closePath();}
  else if(shape==='pin'){o.arc(x,y-radius*.45,radius*.7,Math.PI*.15,Math.PI*.85,true);o.lineTo(x,y+radius);o.closePath();}
  else o.arc(x,y,radius,0,Math.PI*2);
  o.fill();o.lineWidth=1.5;o.strokeStyle=palette().card;o.stroke();
  if(text&&(forceLabel||labels?.claim(text,x,y-20,13,`${text}:${Math.round(x/12)}:${Math.round(y/12)}`)))mapLabel(text,x,y-20);
}
function drawFog(o, w, h, cx, cz, ppm, yaw, northUp) {
  if (!state.fog) return;
  const cell = 120, reach = Math.hypot(w, h) / ppm / 2;
  o.fillStyle = palette()['fill-quiet'];
  for (let iz = Math.floor((cz - reach) / cell); iz <= Math.ceil((cz + reach) / cell); iz++) for (let ix = Math.floor((cx - reach) / cell); ix <= Math.ceil((cx + reach) / cell); ix++) {
    if (state.visited.has((ix + 100) * 1000 + iz + 100)) continue;
    const [x, y] = worldToScreen(ix * cell, iz * cell, cx, cz, ppm, yaw, northUp);
    o.save(); o.translate(w / 2 + x, h / 2 + y); o.rotate(northUp ? 0 : Math.PI - yaw); o.fillRect(0, 0, cell * ppm + 1, cell * ppm + 1); o.restore();
  }
}
function drawRoute(o, w, h, cx, cz, ppm, yaw, northUp) {
  const pts = state.route?.points; if (!pts?.length) return;
  o.beginPath(); pts.forEach(([x, z], i) => { const q = worldToScreen(x, z, cx, cz, ppm, yaw, northUp); if (i) o.lineTo(q[0] + w / 2, q[1] + h / 2); else o.moveTo(q[0] + w / 2, q[1] + h / 2); });
  o.lineCap = 'round'; o.lineJoin = 'round';
  if(state.night){o.strokeStyle=palette().route;o.globalAlpha=.14;o.lineWidth=22;o.stroke();o.globalAlpha=.30;o.lineWidth=12;o.stroke();o.globalAlpha=1;o.lineWidth=5.5;o.stroke();}
  else{o.strokeStyle = palette().card; o.lineWidth = 9; o.stroke(); o.strokeStyle = palette().route; o.lineWidth = 5; o.stroke();}
  // A broken centre line is distinct from the filled player arrow at any hue.
  if(state.colorVision){o.save();o.setLineDash([7,8]);o.strokeStyle=palette().card;o.lineWidth=1.5;o.stroke();o.restore();}
}
function drawDynamic(o, w, h, cx, cz, metres, yaw, northUp, large) {
  if(large)updateFilterFade();
  const ppm = w / metres, plot = (x, z) => { const q = worldToScreen(x, z, cx, cz, ppm, yaw, northUp); return [q[0] + w / 2, q[1] + h / 2]; };
  const labels=createLabelPlacer(w,h,ppm,large?text=>measureLabel(o,text):null,portraitLabelExclusions(large));
  let destinationLabelVisible=false;
  const destinationPlace=large&&state.destination?.id?LANDMARKS.find(l=>l.id===state.destination.id):null;
  if(large&&state.destination){const [dx,dy]=plot(state.destination.x,state.destination.z);destinationLabelVisible=destinationPlace?labels.claim(state.destination.label,dx,dy+12,13,'destination',{height:68}):labels.claim(state.destination.label,dx,dy-20,13,'destination');}
  drawFog(o, w, h, cx, cz, ppm, yaw, northUp);
  drawRoute(o, w, h, cx, cz, ppm, yaw, northUp);
  drawLabels(o, w, h, cx, cz, ppm, yaw, northUp, state.style, state.night, large, state.layers, quests.discovered,labels,mapLabel);
  if (state.layers.quests) for (const lm of LANDMARKS) if (Math.hypot(lm.x, lm.z) < LIMIT && !quests.discovered.has(lm.id)) { const [x,y] = plot(lm.x,lm.z); if (x>=0&&x<w&&y>=0&&y<h) point(o,x,y,sem('sun'),'',large?4:3,null,false,state.colorVision?'triangle':'circle'); }
  if (state.layers.jobs || state.layers.food) for (const n of NPC_DATA) {
    const food = /quán|bánh|ăn|phở|cà phê/i.test(n.name?.vi || ''); if (!((food && state.layers.food) || (!food && state.layers.jobs))) continue;
    const [x,y]=plot(n.x,n.z);if(x<0||x>=w||y<0||y>=h)continue;
    const caption=food?local('Quán ăn','Food'):local('Việc làm','Jobs');
    if(large&&(food||labels.showMinor)&&labels.claim(caption,x,y+12,13,`npc:${n.id}`,{height:68}))mapLabel(caption,x,y,'point',{id:n.id,x:n.x,z:n.z,imageKind:'portrait',glyph:food?'bowl':'briefcase'});
    else point(o,x,y,food?sem('sun-ink'):sem('teal'),'',large?5:3,null,false,food?'circle':'square');
  }
  if (state.layers.parking) for (const v of state.world?.vehicleSpawns || []) if (v.type !== 'boat') { const [x,y]=plot(v.x,v.z);if(x>=0&&x<w&&y>=0&&y<h)point(o,x,y,sem('ink-2'),large&&labels.showMinor?local('Bãi xe','Parking'):'',4,labels); }
  if (state.layers.friends) for (const [index,m] of (state.markers || []).entries()) if (m.kind === 'friend' || m.kind === 'party') {
    let [x,y]=plot(m.x,m.z);const edge=x<8||y<8||x>w-8||y>h-8;x=Math.min(w-9,Math.max(9,x));y=Math.min(h-9,Math.max(9,y));
    const caption=local('Bạn bè','Friends');
    // The published marker contract contains positions only, never names or invented initials.
    if(large&&!edge&&labels.claim(caption,x,y+12,13,`friend:${index}`,{height:68}))mapLabel(caption,x,y,'point',{id:`friend:${index}`,x:m.x,z:m.z,glyph:'friends'});
    else point(o,x,y,edge?sem('sun'):sem('teal'),'',edge?7:5);
  }
  for (const pin of state.pins) { const [x,y]=plot(pin.x,pin.z); if(x>=-10&&x<w+10&&y>=-10&&y<h+10) point(o,x,y,pin.color||sem('accent'),large&&labels.showMinor?pin.note:'',7,labels,false,'pin'); }
  for (const p of state.points.values()) if (p.found && state.layers[p.layer] === true) { const [x,y]=plot(p.x,p.z); if(x>=0&&x<w&&y>=0&&y<h) point(o,x,y,sem('accent'),large&&labels.showMinor?p.label:'',5,labels); }
  if(state.layers.experience) for(const s of state.experience) if(state.experienceKind==='all'||state.experienceKind===s.kind){const [x,y]=plot(s.x,s.z);if(x>=0&&x<w&&y>=0&&y<h){point(o,x,y,sem('sun'),large&&labels.showMinor?(lang==='en'?s.name.en:s.name.vi):'',large?9:7,labels,false,state.colorVision?'triangle':'circle');}}
  for (const [id, layer] of state.custom) if (state.layers[id]) { try { layer.draw({ ctx:o, width:w, height:h, project:plot, metres, center:{x:cx,z:cz}, large }); } catch(e) { console.warn('[map2] layer',id,e); } }
  if (state.destination) { const [x,y]=plot(state.destination.x,state.destination.z); if(x>=0&&x<w&&y>=0&&y<h){if(destinationPlace&&destinationLabelVisible)mapLabel(state.destination.label,x,y,'landmark',destinationPlace);else point(o,x,y,sem('accent'),destinationLabelVisible?state.destination.label:'',9,labels,true,'diamond');} else if (!large) { const ex=Math.min(w-12,Math.max(12,x)),ey=Math.min(h-12,Math.max(12,y)); point(o,ex,ey,sem('accent'),'',6,null,false,'diamond'); } }
  const p=pos(), [px,py]=plot(p.x,p.z); o.save(); o.translate(px,py); o.rotate(northUp?Math.PI-p.yaw:0); o.fillStyle=sem('teal'); o.strokeStyle=palette().card; o.lineWidth=2; o.beginPath(); o.moveTo(0,-10); o.lineTo(7,8); o.lineTo(0,4); o.lineTo(-7,8); o.closePath(); o.fill(); o.stroke(); o.restore();
}
function drawCanvas(canvas, center, metres, yaw, northUp, large) {
  // CSS owns layout; ResizeObserver caches its content box outside the draw loop.
  const {width:w,height:h}=mapGeometry.get(canvas); if(!w||!h)return;
  largeLabels=large;labelCount=0;const o=fitCanvas(canvas,w,h); o.clearRect(0,0,w,h); drawBase(o,w,h,center.x,center.z,metres,yaw,northUp,state.style,state.night); drawDynamic(o,w,h,center.x,center.z,metres,yaw,northUp,large);if(large)for(let i=labelCount;i<labelPool.length;i++)domHidden(labelPool[i],true);largeLabels=false;
}
const EXPERIENCE_KINDS={cafe:['Cà phê','Coffee'],chess:['Cờ tướng','Xiangqi'],exercise:['Thể dục','Exercise'],shuttle:['Đá cầu','Shuttlecock'],fish:['Câu cá','Fishing'],kite:['Thả diều','Kites'],checkin:['Check-in','Check-in'],quan:['Mở quán','Food stall'],shipper:['Giao hàng','Delivery'],photographer:['Thợ ảnh','Photographer'],musician:['Nhạc công','Musician'],guide:['Hướng dẫn','Guide'],quancoc:['Quán cóc','Tea stall'],shop:['Cửa hàng','Shop'],mall:['TT thương mại','Shopping centre']};
function drawLarge(){
 if(!state.open)return;drawCanvas($('map2Canvas'),state.center,state.metres,Math.PI,true,true);
 const p=pos(),near=state.route?distanceToPolyline(p,state.route.points):null,speed=routeSpeed(p);
 domText($('map2Info'),state.destination?.label||local('Khám phá Hải Phòng','Explore Hải Phòng'));
 const stamp=state.stampCatalog?.find(s=>s.landmarkId===state.destination?.id);const order=$('map2PlaceOrder');domHidden(order,!stamp);if(stamp)domText(order,stamp.displayOrder);
 const kind=$('map2PlaceKind');domHidden(kind,!state.destination);domText(kind,stamp?`${local('Điểm','Stop')} ${stamp.displayOrder} ${local('của chuyến làm quen','of the city tour')}`:EXPERIENCE_KINDS[state.destination?.kind]?.[lang==='en'?1:0]||state.destination?.kind||local('Điểm đến','Destination'));
 const width=mapGeometry.get($('map2Canvas')).width,raw=70*state.metres/width,mag=10**Math.floor(Math.log10(raw)),units=(raw/mag>=5?5:raw/mag>=2?2:1)*mag,scale=$('map2Scale');if(scale&&Number.isFinite(units)){domText(scale.lastChild,units+' m');domStyle(scale.firstChild,'width',units*width/state.metres+'px');}
 domText($('map2Distance'),state.route?`${Math.round(near.remaining)} m · ${local('khoảng','about')} ${Math.ceil(near.remaining/speed/60)} ${local('phút','min')}`:state.destination?local('Không tìm được tuyến phù hợp','No suitable route found'):local('Chạm bản đồ để đặt điểm đến','Tap the map to set a destination'));
 domHidden($('map2RouteAction'),!state.destination);refreshModes();
}
function refreshModes() {
  const box=$('map2Modes');if(!box)return;const p=pos();
  const etaKey=state.destination?`${state.destination.x}:${state.destination.z}:${Math.round(p.x/25)}:${Math.round(p.z/25)}:${state.mode}`:'none';
  const updateEta=state._etaKey!==etaKey;state._etaKey=etaKey;
  for(const button of box.querySelectorAll('button')){
    const mode=button.dataset.mode,selected=(state.preferredMode||modeOf(p))===mode;domAttribute(button,'aria-checked',selected);domAttribute(button,'aria-pressed',selected);domAttribute(button,'tabindex',selected?0:-1);
    const unavailable=mode==='boat'&&!!state.destination&&(waterSD(p.x,p.z)>-.5||waterSD(state.destination.x,state.destination.z)>-.5);domAttribute(button,'aria-disabled',unavailable);if(button.classList.contains('is-unavailable')!==unavailable)button.classList.toggle('is-unavailable',unavailable);
    const estimate=button.querySelector('small');if(!estimate)continue;
    if(!updateEta)continue;
    if(!state.destination){domText(estimate,'');continue;}
     if(mode==='boat'&&(waterSD(p.x,p.z)>-.5||waterSD(state.destination.x,state.destination.z)>-.5)){domText(estimate,local('Không có tuyến','No route'));continue;}
    const graph=mode==='boat'?waterGraph():(roadGraph ||= buildRoadGraph(state.world?.trafficRoads?.() || ROADS_DT,{radius:LIMIT,margin:50,includeFootways:true}));
    const result=mode===state.mode?state.route:route(graph,p,state.destination,mode);
     domText(estimate,result?`${Math.ceil(result.metres/(state.speeds[mode==='drive'?'motorbike':mode]||SPEED.walk)/60)} ${local('phút','min')}`:local('Không có tuyến','No route'));
  }
}
function refreshPins() {
  const box=$('map2Pins');if(!box)return;box.replaceChildren();
  for(const pin of state.pins){const row=document.createElement('div');row.className='map2Pin';
    const label=document.createElement('button');label.type='button';label.textContent=`${pin.note||local('Ghim','Pin')} (${pin.x}, ${pin.z})`;label.onclick=()=>{state.center={x:pin.x,z:pin.z};setDestination(pin);};row.append(label);
    const color=document.createElement('input');color.type='color';color.value=pin.color||palette().accent;color.setAttribute('aria-label',local('Màu ghim','Pin color'));color.onchange=()=>{pin.color=color.value;save();drawLarge();};row.append(color);
    const edit=document.createElement('button');edit.type='button';edit.textContent=local('Sửa','Edit');edit.onclick=()=>{const s=prompt(local('Ghi chú ghim (tối đa 80 ký tự):','Pin note (up to 80 characters):'),pin.note||'');if(s!==null){pin.note=s.slice(0,80);save();refreshPins();drawLarge();}};row.append(edit);
    const del=document.createElement('button');del.type='button';del.textContent=local('Xóa','Delete');del.onclick=()=>{state.pins=state.pins.filter(x=>x!==pin);save();refreshPins();drawLarge();};row.append(del);
    if(state.social?.()){const share=document.createElement('button');share.type='button';share.textContent=local('Gửi bạn','Send to friend');share.onclick=async()=>{
      const api=state.social(), r=await api.friends();if(!r.ok){$('map2Status').textContent=local('Chưa lấy được danh sách bạn','Could not load friends');return;}
      const friends=r.friends||[];if(!friends.length){$('map2Status').textContent=local('Chưa có bạn để gửi ghim','No friends to share a pin with');return;}
      const select=document.createElement('select');select.setAttribute('aria-label',local('Chọn bạn nhận ghim','Choose a friend'));for(const f of friends){const op=document.createElement('option');op.value=f.fno;op.textContent=f.displayName||`${local('Bạn','Friend')} ${f.fno}`;select.append(op);}row.append(select);
      share.textContent=local('Gửi ghim','Send pin');share.onclick=async()=>{const out=await api.pinSend(Number(select.value),pin);$('map2Status').textContent=out.ok?local('Đã gửi ghim','Pin sent'):local('Máy chủ không cho chia sẻ ghim','Pin sharing is unavailable');};
    };row.append(share);}
    box.append(row);
  }
}
async function receivePins(){const api=state.social?.();if(!api)return;const r=await api.pinInbox();if(!r.ok||!Array.isArray(r.pins)||!r.pins.length)return;for(const p of r.pins)if(validPoint(p)){if(state.pins.length>=12)state.pins.shift();state.pins.push({id:`friend-${Date.now()}-${state.pins.length}`,x:p.x,z:p.z,color:p.color,note:'Bạn chia sẻ'});}save();refreshPins();drawLarge();}
function updateFilterFade() {
 const row=$('map2Filters');
 if (!row || !row.closest('#phone.phoneNative[data-phone-layout=portrait]:not([hidden])')) return;
 row.classList.toggle('at-end',row.scrollLeft+row.clientWidth>=row.scrollWidth-1);
}
function refreshControls(){
 const layers={...LAYER_LABELS,experience:'Trải nghiệm',...Object.fromEntries([...state.custom].map(([id,l])=>[id,l.label]))};
 const glyphs={landmarks:'pin',quests:'flag',jobs:'work',friends:'friends',parking:'motorcycle',food:'quan',collectibles:'stamp',experience:'spark'};
 for(const [box,ids] of [[$('map2Layers'),Object.keys(layers)],[$('map2Filters'),['landmarks','food','experience','friends','jobs']]]){if(!box)continue;box.replaceChildren();for(const id of ids){const chip=document.createElement('button');chip.type='button';chip.className='map2LayerChip';chip.textContent=lang==='en'?(id==='experience'?'Experiences':LAYER_EN[id]||layers[id]):layers[id];chip.prepend(icon(glyphs[id]||'layers',{size:18}));chip.setAttribute('aria-pressed',String(state.layers[id]!==false));chip.onclick=()=>{state.layers[id]=state.layers[id]===false;refreshControls();refreshExperienceList();drawLarge();};box.append(chip);}}
 requestAnimationFrame(updateFilterFade);
}
function refreshExperienceList(){const box=$('map2Experience');if(!box)return;const p=state.experience.length?pos():{x:0,z:0},rows=state.experience.filter(s=>state.experienceKind==='all'||s.kind===state.experienceKind).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)).slice(0,12);const key=JSON.stringify([lang,state.layers.experience,state.experienceKind,state.experience,rows.map(s=>[s.id,Math.round(Math.hypot(s.x-p.x,s.z-p.z))])]);if(box.mapExperienceKey===key)return;box.mapExperienceKey=key;box.replaceChildren();if(!state.layers.experience)return;const title=document.createElement('strong');title.textContent=local('Gần bạn · Trải nghiệm','Near you · Experiences');box.append(title);const filters=document.createElement('div');filters.className='map2ExperienceFilters';box.append(filters);for(const kind of ['all',...new Set(state.experience.map(s=>s.kind))]){const b=document.createElement('button');b.type='button';b.textContent=kind==='all'?local('Tất cả','All'):EXPERIENCE_KINDS[kind]?.[lang==='en'?1:0]||kind;b.setAttribute('aria-pressed',String(kind===state.experienceKind));b.onclick=()=>{state.experienceKind=kind;refreshExperienceList();drawLarge();};filters.append(b);}if(!state.experience.length)return;for(const s of rows){const b=document.createElement('button');b.type='button';b.className='map2ExperienceRow';b.textContent=`${lang==='en'?s.name.en:s.name.vi} · ${Math.round(Math.hypot(s.x-p.x,s.z-p.z))} m`;b.onclick=()=>showExperience(s);box.append(b);}}
function showExperience(s){const box=$('map2Place');box.replaceChildren();box.hidden=false;$('map2Sheet').classList.add('expanded');const h=document.createElement('strong');h.textContent=lang==='en'?s.name.en:s.name.vi;box.append(h);for(const line of [s.host,lang==='en'?s.description.en:s.description.vi,`${s.minutes} ${local('phút','min')} · ${lang==='en'?s.receives.en:s.receives.vi}`,s.online?local('Cần chơi trực tuyến','Online play required'):null])if(line){const p=document.createElement('p');p.textContent=line;box.append(p);}const talent=window.hpTalentAPI;if(talent){const p=document.createElement('p');p.textContent=`${local('Nhánh','Talent')}: ${s.talent}`;box.append(p);}const go=document.createElement('button');go.type='button';go.textContent=local('Chỉ đường','Directions');go.onclick=()=>setDestination({...s,label:h.textContent});box.append(go);state.center={x:s.x,z:s.z};drawLarge();}
function placeCenter(item){const canvas=$('map2Canvas'),sheet=$('map2Sheet'),top=132,bottom=Math.max(top,canvas.clientHeight-sheet.clientHeight),focusY=(top+bottom)/2;return {x:item.x,z:item.z+(canvas.clientHeight/2-focusY)*state.metres/Math.max(1,canvas.clientWidth)};}
function showPlace(item) { state.place=item; state.placeFresh=true;const box=$('map2Place');box.replaceChildren();box.hidden=false;$('map2Sheet').classList.add('expanded');$('map2SheetHandle').setAttribute('aria-expanded','true');const img=item.id?cdeImage(item.imageKind||'stamp',item.id):null;if(img)box.append(img);const text=document.createElement('span');text.textContent=`${item.name} · ${Math.round(Math.hypot(pos().x-item.x,pos().z-item.z))} m`;box.append(text);const go=document.createElement('button');go.type='button';go.dataset.coach='map.route';go.textContent=local('Chỉ đường','Directions');go.onclick=()=>{setDestination({...item,label:item.name});$('map2Sheet').classList.remove('expanded');$('map2SheetHandle').setAttribute('aria-expanded','false');state.center=placeCenter(item);drawLarge();};box.append(go);const pin=document.createElement('button');pin.type='button';pin.textContent=local('Ghim','Pin');pin.onclick=()=>addPin(item);box.append(pin);state.center=placeCenter(item);drawLarge();}
function refreshLegend() {
  const legend=$('map2Legend');if(!legend)return;
  legend.setAttribute('aria-label',local('Ký hiệu bản đồ','Map symbols'));
  const entries=[['food','Ăn uống','Food','tròn','circle'],['jobs','Việc làm','Jobs','vuông','square'],['quests','Nhiệm vụ','Quests','tam giác','triangle'],['parking','Bãi xe','Parking','chấm nhỏ','small dot'],['route','Tuyến','Route','nét đứt','dash'],['player','Bạn','You','mũi tên','arrow'],['destination','Điểm đến','Destination','thoi','diamond'],['pin','Ghim','Pin','giọt nước','teardrop']];
  legend.replaceChildren();
  for(const [role,vi,en,shapeVi,shapeEn] of entries){
    const item=document.createElement('li'),symbol=document.createElement('span');
    symbol.className='map2-key map2-key-'+role;symbol.setAttribute('aria-hidden','true');
    item.setAttribute('aria-label',local(vi+' · '+shapeVi,en+' · '+shapeEn));
    item.append(symbol,document.createTextNode(local(vi,en)));legend.append(item);
  }
}
function relabelMap(){
 // A click can synchronously navigate out of the map before it bubbles here.
 if(!state.big||!$('map2Search'))return;
 state.big.setAttribute('aria-label',local('Bản đồ Hải Phòng','Hải Phòng map'));
 $('minimap').setAttribute('aria-label',local('Mở bản đồ lớn','Open large map'));
 const searchLabel=local('Tìm địa điểm, món ăn, bạn bè','Find places, food, friends');$('map2Search').placeholder=searchLabel;$('map2Search').setAttribute('aria-label',searchLabel);
 const names={map2Style:local('Vân giấy','Paper grain')+': '+(state.style==='paper'?local('bật','on'):local('tắt','off')),map2Night:local('Giao diện · Cài đặt','Appearance · Settings'),map2North:state.northUp?local('Xoay theo hướng','Follow heading'):local('Bắc trên','North up'),map2Arrow:local('Vệt sáng','Trail')+': '+(state.arrows?local('bật','on'):local('tắt','off')),map2Fog:local('Sương mù','Fog')+': '+(state.fog?local('bật','on'):local('tắt','off')),map2Clear:local('Xóa tuyến','Clear route')};
 for(const [id,s] of Object.entries(names))$(id).textContent=s;
 const aria={map2Locate:local('Về vị trí của tôi','Return to my location'),map2LayerButton:local('Lớp bản đồ','Map layers'),map2Zoom:local('Phóng to','Zoom in'),map2Expand:local('Mở bản đồ toàn màn hình','Expand map'),map2SheetHandle:local('Mở rộng thông tin bản đồ','Expand map information'),map2Modes:local('Cách đi','Travel mode')};
 for(const [id,s] of Object.entries(aria))$(id).setAttribute('aria-label',s);
 $('map2LayerPanel').querySelector('strong').textContent=local('Lớp bản đồ','Map layers');
 $('map2Options').querySelector('summary').textContent=local('Tuỳ chọn bản đồ','Map options');
 $('map2RouteAction').setAttribute('aria-label',local('Đóng thẻ địa điểm','Close place card'));
 for(const b of $('map2Modes').querySelectorAll('button')){let label=b.querySelector('span');if(!label){label=document.createElement('span');b.firstChild?.remove();label.append(icon({walk:'walk',drive:'motorcycle',boat:'boat'}[b.dataset.mode],{size:18}));label.append(document.createElement('span'));b.prepend(label);}label.lastChild.textContent={walk:local('Đi bộ','Walk'),drive:local('Xe máy','Motorbike'),boat:local('Thuyền','Boat')}[b.dataset.mode];}
 $('map2Go').lastChild.textContent=local('Chỉ đường','Directions');$('map2Ride').lastChild.textContent=local('Gọi xe ôm','Call a ride');
  refreshLegend();

}
onLangChange(()=>{relabelMap();refreshControls();refreshPins();drawLarge();});
function toggleLayerPanel() {
  const panel=$('map2LayerPanel');panel.hidden=!panel.hidden;
  $('map2LayerButton').setAttribute('aria-expanded',String(!panel.hidden));
  if(!state.big.closest('#phone[data-phone-layout=desktop]'))return;
  const sheet=$('map2Sheet'),expanded=panel.hidden&&panel.map2SheetExpanded===true;
  if(!panel.hidden)panel.map2SheetExpanded=sheet.classList.contains('expanded');
  sheet.classList.toggle('expanded',expanded);
  $('map2SheetHandle').setAttribute('aria-expanded',String(expanded));
}
function buildUI() {
  const root=document.createElement('section'); root.id='map2'; root.hidden=true; root.setAttribute('aria-label','Bản đồ Hải Phòng'); root.innerHTML=`<div id="map2View"><canvas id="map2Canvas" aria-label="Bản đồ đường phố"></canvas><div id="map2Labels" aria-hidden="true"></div><div id="map2Top"><input id="map2Search" type="search" placeholder="Tìm đường, địa danh, quán ăn" aria-label="Tìm trên bản đồ"><div id="map2Results"></div></div><div id="map2Filters" role="group" aria-label="Lọc bản đồ"></div><div id="map2Actions"><button id="map2Locate" type="button" aria-label="Vị trí tôi">⌖</button><button id="map2LayerButton" type="button" aria-label="Lớp bản đồ" aria-expanded="false">▧</button><button id="map2Zoom" type="button" aria-label="Phóng to">＋</button><button id="map2Expand" type="button" aria-label="Mở bản đồ toàn màn hình">⛶</button></div><div id="map2LayerPanel" hidden><strong>Lớp bản đồ</strong><div id="map2Layers"></div></div><div id="map2Status" role="status"></div><small id="map2Attribution">© OpenStreetMap contributors (ODbL) · Overture Maps Foundation</small><div id="map2Sheet"><button id="map2SheetHandle" type="button" aria-label="Mở rộng thông tin bản đồ" aria-expanded="false"><span></span></button><div id="map2Summary"><div id="map2Info"></div><button id="map2RouteAction" type="button" hidden>Kết thúc</button></div><p id="map2Distance"></p><div id="map2Modes" role="group" aria-label="Cách đi"><button type="button" data-mode="walk">Đi bộ <small></small></button><button type="button" data-mode="drive">Xe máy <small></small></button><button type="button" data-mode="boat">Thuyền <small></small></button></div><div id="map2PrimaryActions"><button id="map2Go" type="button">Chỉ đường</button><button id="map2Ride" type="button">Gọi xe ôm</button></div><div id="map2Details"><div id="map2Place" hidden></div><div id="map2Pins"></div><details id="map2Options"><summary>Tuỳ chọn bản đồ</summary><div id="map2OptionButtons"><button id="map2Style" type="button">Giấy phố Cảng</button><button id="map2Night" type="button">Đêm</button><button id="map2North" type="button">Bắc trên</button><button id="map2Arrow" type="button">Vệt sáng: bật</button><button id="map2Fog" type="button">Sương mù: bật</button><button id="map2Clear" type="button">Kết thúc tuyến</button></div></details></div></div></div>`;
  document.body.append(root); state.big=root;
  const info=$('map2Info'),copy=document.createElement('div'),kind=document.createElement('small'),order=document.createElement('span');kind.id='map2PlaceKind';order.id='map2PlaceOrder';order.hidden=true;kind.hidden=true;info.before(copy);copy.append(kind,info);$('map2Summary').prepend(order);
  const scale=document.createElement('div');scale.id='map2Scale';scale.setAttribute('aria-hidden','true');scale.append(document.createElement('span'),document.createElement('small'));$('map2View').append(scale);
  fetch('content/tour/stamps.json').then(r=>r.ok?r.json():null).then(c=>{if(c){state.stampCatalog=c.stamps;drawLarge();}}).catch(()=>{});
  $('map2Labels').removeAttribute('aria-hidden');
  $('map2Modes').setAttribute('role','radiogroup');
  for(const chip of $('map2Modes').querySelectorAll('button')){chip.setAttribute('role','radio');chip.onkeydown=e=>{const keys={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1};if(!(e.key in keys))return;e.preventDefault();const items=[...$('map2Modes').querySelectorAll('button')].filter(b=>b.getAttribute('aria-disabled')!=='true');const next=items[(items.indexOf(chip)+keys[e.key]+items.length)%items.length];next?.click();next?.focus();};}
  for(const [id,glyph] of [['map2Locate','locate'],['map2LayerButton','layers'],['map2Zoom','plus'],['map2Expand','fullscreen']])$(id).replaceChildren(icon(glyph));
  const searchIcon=icon('search',{size:20});searchIcon.id='map2SearchIcon';$('map2Top').prepend(searchIcon);
  $('map2Attribution').textContent=local('Dữ liệu bản đồ © OpenStreetMap contributors (ODbL) · Overture Maps Foundation','Map data © OpenStreetMap contributors (ODbL) · Overture Maps Foundation');
  $('map2Go').prepend(icon('navigate',{size:20}));$('map2Ride').prepend(icon('ride',{size:20}));
  $('map2Go').onclick=()=>{
    // 18/11 chủ dự án (iOS): đã chọn địa điểm mà bấm Chỉ đường thì dẫn tới đó luôn; màn cảm ứng KHÔNG tự bật bàn phím.
    // NQVERIFY1 M1: đang có tuyến cũ (vd Nhà hát) mà vừa chọn địa điểm khác (vd THPT Ngô Quyền) ⇒ nút chính dẫn tới địa điểm VỪA CHỌN, không giữ đích cũ.
    if(state.place&&(!state.destination||state.placeFresh)&&!setDestination({...state.place,label:state.place.name})&&state.destination)return;
    if(state.destination){$('map2Search').classList.remove('map2-need-dest');makeRoute();drawLarge();document.getElementById('phoneClose')?.click();}
    else if(!focusText($('map2Search')))$('map2Search').classList.add('map2-need-dest'); // ô tìm sáng viền (css/map2.css) thay cho bàn phím tự bật
  };
  $('map2Ride').onclick=()=>callNearbyMoto(state.phoneContext||{notify});
  syncMapPalette(); window.addEventListener('hp3d:theme-change', syncMapPalette);
  document.fonts?.ready.then(()=>{labelMetrics.clear();drawLarge();});
  $('map2Sheet').append($('map2Attribution'));
  $('map2View').append($('map2Locate'));
  const extraControls=document.createElement('div');extraControls.id='map2ExtraControls';extraControls.append($('map2Zoom'),$('map2Expand'));$('map2LayerPanel').append(extraControls);
  const legend=document.createElement('ul');legend.id='map2Legend';legend.className='map2Legend';$('map2LayerPanel').append(legend);
  $('map2Canvas').setAttribute('aria-describedby','map2Legend');$('minimap')?.setAttribute('aria-describedby','map2Legend');
  new ResizeObserver(entries=>{const e=entries[0],height=Math.ceil(e.borderBoxSize?.[0]?.blockSize??e.borderBoxSize?.blockSize??e.target.offsetHeight);if(height===sheetHeight)return;sheetHeight=height;domStyle(root,'--map2-sheet-height',height+'px');fitDestination();drawLarge();}).observe($('map2Sheet'));
  $('map2RouteAction').replaceChildren(icon('close-map',{size:20}));$('map2RouteAction').setAttribute('aria-label',local('Đóng thẻ địa điểm','Close place card'));
 const experience=document.createElement('div');experience.id='map2Experience';root.querySelector('#map2Details').prepend(experience);refreshControls();refreshExperienceList();refreshPins();
  const sheet=$('map2Sheet'),handle=$('map2SheetHandle');const expandSheet=expanded=>{if(expanded&&!$('map2LayerPanel').hidden&&root.closest('#phone[data-phone-layout=desktop]'))toggleLayerPanel();sheet.classList.toggle('expanded',expanded);handle.setAttribute('aria-expanded',String(expanded));};
  handle.onclick=()=>expandSheet(!sheet.classList.contains('expanded'));
  let startY=null;sheet.addEventListener('touchstart',e=>{startY=e.touches[0]?.clientY??null;},{passive:true});sheet.addEventListener('touchend',e=>{if(startY===null)return;const delta=(e.changedTouches[0]?.clientY??startY)-startY;if(Math.abs(delta)>35)expandSheet(delta<0);startY=null;},{passive:true});
  $('map2LayerButton').onclick=toggleLayerPanel;
  $('map2Zoom').onclick=()=>{state.metres=zoomBy(state.metres,1.5);drawLarge();};
  for(const chip of $('map2Modes').querySelectorAll('button'))chip.onclick=()=>{if(chip.getAttribute('aria-disabled')==='true')return;state.preferredMode=chip.dataset.mode;reroutePolicy.reset();makeRoute();drawLarge();};
  $('map2Style').textContent=state.style==='clean'?'Giấy phố Cảng':'Hiện đại sạch';$('map2Night').textContent=state.night?'Ngày':'Đêm';$('map2North').textContent=state.northUp?'Xoay theo hướng':'Bắc trên';$('map2Arrow').textContent=`Vệt sáng: ${state.arrows?'bật':'tắt'}`;$('map2Fog').textContent=`Sương mù: ${state.fog?'bật':'tắt'}`;
  const guide=document.createElement('canvas');guide.id='map2Guidance';document.body.append(guide);state.overlay=guide;
  const turn=document.createElement('div');turn.id='map2Turn';turn.hidden=true;document.body.append(turn);state.turn=turn;
  state.routeChip=createRouteChip({cancel:clearDestination,open:()=>openPhone('maps'),local});
  $('minimap').setAttribute('role','button'); $('minimap').setAttribute('tabindex','0'); $('minimap').setAttribute('aria-label','Mở bản đồ trong điện thoại'); $('minimap').addEventListener('click',()=>openPhone('maps'));$('minimap').addEventListener('keydown',(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openPhone('maps');}});
  $('map2Expand').onclick=()=>{document.getElementById('phone')?.classList.toggle('phoneExpanded');drawLarge();};
  $('map2Locate').onclick=()=>{state.center={x:pos().x,z:pos().z};drawLarge();};
  $('map2Style').onclick=()=>{state.style=state.style==='clean'?'paper':'clean';$('map2Style').textContent=state.style==='clean'?'Giấy phố Cảng':'Hiện đại sạch';save();drawLarge();};
  $('map2Night').onclick=()=>openPhone('settings',{section:'theme'});
  $('map2North').onclick=()=>{state.northUp=!state.northUp;state.northUpUser=true;$('map2North').textContent=state.northUp?'Xoay theo hướng':'Bắc trên';save();};
  $('map2Arrow').onclick=()=>{state.arrows=!state.arrows;$('map2Arrow').textContent=`Vệt sáng: ${state.arrows?'bật':'tắt'}`;save();};
  $('map2Fog').onclick=()=>{state.fog=!state.fog;$('map2Fog').textContent=`Sương mù: ${state.fog?'bật':'tắt'}`;save();drawLarge();};
  $('map2Clear').onclick=clearDestination;
  $('map2RouteAction').onclick=clearDestination;
  const entries=()=>[...STREETS.map(s=>({name:s.n,x:s.x,z:s.z,kind:local('Đường','Street')})),...LANDMARKS.filter(l=>Math.hypot(l.x,l.z)<LIMIT).map(l=>({id:l.id,name:l.name[lang]||l.name.vi,x:l.x,z:l.z,kind:local('Địa danh','Landmark')})),...NPC_DATA.map(n=>{const name=n.name?.vi||'',specialty=name.match(/bánh đa cua|cà phê|phở|bún/i),food=/quán|bánh|ăn|phở|cà phê/i.test(name);return {id:n.id,imageKind:'portrait',name:lang==='en'?(n.name?.en||name):food?(specialty?`Quán ${specialty[0]}`:'Quán ăn'):name,x:n.x,z:n.z,kind:local('Điểm','Place')};})];
  $('map2Search').addEventListener('input',()=>{const results=search($('map2Search').value,entries());if($('map2Search').value.trim())coachEvent('map:search');const box=$('map2Results');box.replaceChildren();for(const item of results){const b=document.createElement('button');b.type='button';b.dataset.coach='map.result';b.textContent=`${item.kind} · ${item.name}`;b.onclick=()=>{showPlace(item);box.replaceChildren();blurText($('map2Search'));};box.append(b);}});
  const cv=$('map2Canvas'); let drag=null,moved=false; const active=new Map();
  cv.addEventListener('pointerdown',(e)=>{cv.setPointerCapture(e.pointerId);active.set(e.pointerId,{x:e.clientX,y:e.clientY});if(active.size===1){drag={x:e.clientX,y:e.clientY,cx:state.center.x,cz:state.center.z};moved=false;}});
  cv.addEventListener('pointermove',(e)=>{if(!active.has(e.pointerId))return;const old=active.get(e.pointerId);active.set(e.pointerId,{x:e.clientX,y:e.clientY});if(active.size===2){const arr=[...active.values()],d=Math.hypot(arr[0].x-arr[1].x,arr[0].y-arr[1].y);if(state._pinch){state.metres=zoomBy(state._pinch.metres,d/state._pinch.dist);drawLarge();}state._pinch={dist:d,metres:state.metres};moved=true;return;}if(!drag)return;const ppm=cv.getBoundingClientRect().width/state.metres;state.center={x:drag.cx-(e.clientX-drag.x)/ppm,z:drag.cz-(e.clientY-drag.y)/ppm};if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)moved=true;drawLarge();});
  cv.addEventListener('pointerup',(e)=>{active.delete(e.pointerId);state._pinch=null;if(!moved&&active.size===0){const r=cv.getBoundingClientRect(),p=screenToWorld(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,state.center.x,state.center.z,r.width/state.metres);const near=state.layers.experience?nearestExperience(state.experience,p,Math.max(20,state.metres/r.width*16),state.experienceKind):null;if(near)showExperience(near);else if(validPoint(p)){setDestination(p);}}drag=null;});
  cv.addEventListener('pointercancel',(e)=>{active.delete(e.pointerId);drag=null;state._pinch=null;});
  cv.addEventListener('wheel',(e)=>{e.preventDefault();state.metres=zoomBy(state.metres,e.deltaY<0?1.2:1/1.2);drawLarge();},{passive:false});
  window.addEventListener('resize',drawLarge);
  $('map2Filters').addEventListener('scroll',updateFilterFade,{passive:true});
  window.addEventListener('resize',updateFilterFade);
  root.addEventListener('click',relabelMap);relabelMap();
}
// Empty colour follows the live palette; explicit colours from older pins remain overrides.
function addPin(p) { const note=prompt(local('Ghi chú ghim (tối đa 80 ký tự, để trống nếu không cần):','Pin note (up to 80 characters, optional):'),'');if(note===null)return;if(state.pins.length>=12)state.pins.shift();state.pins.push({id:Date.now().toString(36),x:Math.round(p.x),z:Math.round(p.z),color:'',note:String(note).slice(0,80)});save();refreshPins();drawLarge(); }
export function initMinimap({ world, provider, social, scene }={}) { state.scene=scene;state.world=world;state.provider=provider;state.social=social;state.mini=$('minimap');mapGeometry=createMapGeometry(()=>{fitDestination();drawLarge();});load();buildUI();mapGeometry.observe(state.mini);mapGeometry.observe($('map2Canvas')); }
export function drawMinimap(px,pz,yaw,markers=[]) {
  if ((document.documentElement.dataset.pcColor || 'normal') !== state.paletteMode) syncMapPalette();
  if(!state.mini)return;state.markers=markers||[];const p=pos(),v=Math.abs(Number(p.speed)||0),metres=v>7?540:v>3?440:360;
  drawCanvas(state.mini,{x:px,z:pz},metres,yaw,state.northUp,false);
  const ix=Math.floor(px/120),iz=Math.floor(pz/120);let changed=false;for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const key=(ix+dx+100)*1000+iz+dz+100;if(!state.visited.has(key)){state.visited.add(key);changed=true;}}if(changed)save();
  if(state.destination){const m=state.preferredMode||modeOf(p); if(m!==state.mode||(!state.route&&validPoint(state.destination)&&performance.now()-state.lastRouteAttempt>2000)){reroutePolicy.reset();makeRoute();} else if(state.route&&reroutePolicy.update({position:p,points:state.route.points,mode:m,now:performance.now(),passenger:!!p.passenger})){makeRoute();if(state.route)coachEvent('map:reroute');notify({app:'maps',title:local('Đã tìm đường mới','New route found'),body:local('Tuyến từ vị trí hiện tại đã cập nhật.','Route updated from your current position.')});} if(Math.hypot(p.x-state.destination.x,p.z-state.destination.z)<12){const {id,kind}=state.destination;clearDestination();coachEvent('map:arrive',{id,kind});notify({app:'maps',title:local('Đã tới nơi','You have arrived'),body:local('Chỉ đường đã kết thúc.','Directions have ended.')});}}
  updateRouteUi();
  if(state.open&&performance.now()-(state.lastExperienceList||0)>5000){state.lastExperienceList=performance.now();refreshExperienceList();}
  if(state.open && (!state.lastLargeFrame || performance.now()-state.lastLargeFrame > (TIER<=1?200:100))){state.lastLargeFrame=performance.now();drawLarge();}
}
const v3=new THREE.Vector3();
function atDistance(points, target) {
  let walked=0;
  for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(walked+len>=target){const t=(target-walked)/len;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}walked+=len;}
  return points.at(-1);
}
function nextTurn(p,near) {
  const points=state.route.points, from=near.along, step=20;
  for(let d=from+step;d<Math.min(from+350,state.route.metres-step);d+=step){
    const a=atDistance(points,d-12),b=atDistance(points,d),c=atDistance(points,d+12);
    const cross=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
    const dot=(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]);
    const ang=Math.atan2(cross,dot);if(Math.abs(ang)<.58)continue;
    let street=null,dist=65;for(const s of STREETS){const n=Math.hypot(s.x-b[0],s.z-b[1]);if(n<dist){dist=n;street=s.n;}}
    return `${ang>0?local('Rẽ phải','Turn right'):local('Rẽ trái','Turn left')}${street?local(' vào ',' onto ')+street:''}${local(' sau ',' in ')}${Math.round((d-from)/10)*10} m`;
  }
  return `${local('Đi thẳng','Continue straight')} ${Math.round(near.remaining/10)*10} m`;
}
// DOM updates are capped at 2 Hz; beacon follows the same destination and hide rules.
function updateRouteUi(force=false){
 if(!state.routeChip)return;const now=performance.now();
 if(!force&&now-(state.lastRouteUi??-Infinity)<500)return;state.lastRouteUi=now;
 const info=getMapInfo(),p=info.position,near=state.route?distanceToPolyline(p,state.route.points):null;
 state.routeChip.update(info,{now,force,lang,speed:routeSpeed(p),turnText:near?nextTurn(p,near):''});
 const d=state.destination;
 if(d?.guide&&state.scene&&!state.routeBeacon)state.routeBeacon=createRouteBeacon(state.scene,{tier:TIER});
 if(state.routeBeacon){const distance=d?Math.hypot(d.x-p.x,d.z-p.z):0;state.routeBeacon.update(d,distance,d?groundHeightNoDeck(d.x,d.z):0,state.night,routeUiHidden());}
}
export function destroyMinimap(){state.routeChip?.destroy();state.routeBeacon?.destroy();state.overlay?.remove();state.turn?.remove();state.routeChip=state.routeBeacon=null;}
// Vệt hướng nhẹ: canvas phủ trên scene, chiếu điểm thật trên đường qua camera. Không chiếm WebGL draw call.
const guideA=[0,0],guideB=[0,0],projectA=[0,0],projectB=[0,0],edgePoint={x:0,y:0,angle:0};
export const GUIDANCE_DOTS=Object.freeze([Object.freeze({end:30,step:4}),Object.freeze({end:80,step:2})]);
function sampleGuidance(points,target,out){
 let walked=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(walked+len>=target){const t=len?(target-walked)/len:0;out[0]=a[0]+(b[0]-a[0])*t;out[1]=a[1]+(b[1]-a[1])*t;return out;}walked+=len;}
 const last=points[points.length-1];out[0]=last[0];out[1]=last[1];return out;
}
function projectGuidance(pt,camera,w,h,out){v3.set(pt[0],groundHeightNoDeck(pt[0],pt[1])+.28,pt[1]).project(camera);out[0]=w*(v3.x+1)/2;out[1]=h*(1-v3.y)/2;return v3.z<1&&v3.z>-1;}
export function guidanceEdge(dx,dy,w,h,out){
 if(Math.hypot(dx,dy)<.001){dx=1;dy=0;}
 const cx=w/2,cy=(120+h-140)/2,halfW=Math.max(1,w/2-40),halfH=Math.max(1,(h-294)/2);
 const scale=1/Math.max(Math.abs(dx)/halfW,Math.abs(dy)/halfH);
 out.x=cx+dx*scale;out.y=cy+dy*scale;out.angle=Math.atan2(dy,dx)+Math.PI/2;return out;
}
export function drawGuidance(camera,p) {
 const cv=state.overlay;if(!cv)return;const turn=state.turn,guide=state.destination?.guide===true;
 if(!state.route&&!guide){if(!turn.hidden)turn.hidden=true;if(state.guidancePainted){cv.getContext('2d').clearRect(0,0,cv.width,cv.height);state.guidancePainted=false;}state.routeChip?.setEdge(false);return;}
 const w=window.innerWidth,h=window.innerHeight,o=fitCanvas(cv,w,h);o.clearRect(0,0,w,h);state.guidancePainted=true;
 if(guide&&routeUiHidden()){if(!turn.hidden)turn.hidden=true;state.routeChip?.setEdge(false);return;}
 const near=state.route?distanceToPolyline(p,state.route.points):null,onRoute=near&&near.metres<=45;
 if(!guide&&onRoute){if(turn.hidden)turn.hidden=false;const label=`${nextTurn(p,near)} · ${Math.ceil(near.remaining/routeSpeed(p)/60)} ${local('phút','min')}`;if(turn.textContent!==label)turn.textContent=label;}
 else if(!turn.hidden)turn.hidden=true;
 if(guide){
  const d=state.destination;v3.set(d.x,groundHeightNoDeck(d.x,d.z)+1,d.z).applyMatrix4(camera.matrixWorldInverse);
  const behind=v3.z>=0,dx=v3.x*camera.projectionMatrix.elements[0],dy=-v3.y*camera.projectionMatrix.elements[5];v3.applyMatrix4(camera.projectionMatrix);
  const sx=w*(v3.x+1)/2,sy=h*(1-v3.y)/2;
  const show=state.arrows&&(behind||v3.z>1||sx<48||sx>w-48||sy<48||sy>h-48||!onRoute);
  if(show){guidanceEdge(dx,dy,w,h,edgePoint);o.save();o.translate(edgePoint.x,edgePoint.y);o.rotate(edgePoint.angle);o.fillStyle='#ffe2a1';o.beginPath();o.moveTo(0,-17);o.lineTo(12,12);o.lineTo(0,6);o.lineTo(-12,12);o.closePath();o.fill();o.restore();}
  // Keep the complete arrow and its 30px DOM label outside both HUD/control bands.
  const edgeLabelY=edgePoint.y+52>h-140?edgePoint.y-52:edgePoint.y+22;
  state.routeChip?.setEdge(show,Math.max(44,Math.min(w-100,edgePoint.x-25)),edgeLabelY);
 }
 if(!onRoute||!state.arrows||state.mode==='boat')return;
 if(guide){
  const dots=GUIDANCE_DOTS[TIER<=1?0:1];
  for(let d=near.along+2;d<=Math.min(near.along+dots.end,state.route.metres);d+=dots.step){
   sampleGuidance(state.route.points,d,guideA);if(!projectGuidance(guideA,camera,w,h,projectA))continue;
   const distance=Math.hypot(camera.position.x-guideA[0],camera.position.y-groundHeightNoDeck(guideA[0],guideA[1]),camera.position.z-guideA[1]);
   const radius=Math.max(2,Math.min(7,h*camera.projectionMatrix.elements[5]*.09/Math.max(1,distance)));
   o.globalAlpha=.72*(1-(d-near.along)/(dots.end+12));o.fillStyle='#ffe2a1';o.beginPath();o.arc(projectA[0],projectA[1],radius,0,Math.PI*2);o.fill();
  }o.globalAlpha=1;
 }
 for(let d=near.along+12;d<Math.min(near.along+30,state.route.metres);d+=14){
  sampleGuidance(state.route.points,d,guideA);sampleGuidance(state.route.points,d+4,guideB);
  if(!projectGuidance(guideA,camera,w,h,projectA)||!projectGuidance(guideB,camera,w,h,projectB))continue;
  const dx=projectB[0]-projectA[0],dy=projectB[1]-projectA[1],len=Math.hypot(dx,dy);if(len<1||len>100)continue;
  o.save();o.translate(projectA[0],projectA[1]);o.rotate(Math.atan2(dy,dx)+Math.PI/2);o.globalAlpha=Math.max(.24,.60-(d-near.along)/380);o.fillStyle='#ffe2a1';o.shadowColor='#ffe1a0';o.shadowBlur=8;o.beginPath();o.moveTo(0,-11);o.lineTo(8,9);o.lineTo(0,4);o.lineTo(-8,9);o.closePath();o.fill();o.restore();
 }
}
export const map2State=state;
