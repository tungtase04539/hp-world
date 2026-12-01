import { ROADS_DT, RAIL, PARKS, BUILDINGS, STREETS, GARDENS } from '../mapdata.js';
import { WATER_ALL } from '../terrain.js';
import { LANDMARKS } from '../landmarks.js';
import { fabricData } from '../citygen.js';
import { FABRIC } from '../world.js';
import { TIER } from '../device.js';
import { lang } from '../i18n.js';
import { worldToScreen, screenToWorld } from './core.js';

// One geometry snapshot per large portrait frame, before placing any labels.
export function portraitLabelExclusions(large) {
  if (!large || !document.querySelector('#phone.phoneNative[data-phone-layout=portrait]:not([hidden])')) return [];
  const view = document.getElementById('map2View');
  if (!view) return [];
  const origin = view.getBoundingClientRect(), boxes = [];
  if (!origin.width || !origin.height) return boxes;
  for (const id of ['map2Top','map2Filters','map2Actions','map2Locate','map2Sheet','map2LayerPanel','map2Status','map2Scale']) {
    const control = document.getElementById(id);
    if (!control || control.hidden) continue;
    const rect = control.getBoundingClientRect();
    if (!rect.width || !rect.height || getComputedStyle(control).visibility === 'hidden') continue;
    boxes.push([rect.left-origin.left-4,rect.top-origin.top-4,rect.right-origin.left+4,rect.bottom-origin.top+4]);
  }
  return boxes;
}

const TILE = 512, MAX_TILES = TIER <= 1 ? 12 : 36;
let cap = MAX_TILES;   // nới khi một khung nhìn (bản đồ lớn màn rộng + bản đồ nhỏ) cần nhiều ô hơn trần, tránh vẽ lại ô mỗi 0,1 s
const cache = new Map();
// HOTFIX K (18/11): WebKit trên iOS giữ bộ nhớ canvas tới lúc GC và có trần tổng canvas thấp ⇒ kéo/zoom bản đồ là văng.
// Ô bị loại khỏi cache thì thu canvas về 0×0 để trả bộ nhớ NGAY (vô hại trên máy khác).
const freeTile = c => { try { c.width = c.height = 0; } catch (e) { } };
const clearTiles = () => { for (const c of cache.values()) freeTile(c); cache.clear(); };
const bounds = (pts) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; };
const inside = (b, box) => b[0] <= box[2] && b[2] >= box[0] && b[1] <= box[3] && b[3] >= box[1];
const roads = ROADS_DT.filter((r) => r.pts.length > 1).map((r) => ({ ...r, box: bounds(r.pts) }));
const water = WATER_ALL.map((w) => ({ ...w, box: bounds(w.pts) }));
const parks = PARKS.map((p) => ({ pts: p, box: bounds(p) }));
const buildings = BUILDINGS.filter((b) => b.p.length > 2 && Math.hypot(b.p[0][0], b.p[0][1]) < 1800).map((b) => ({ ...b, box: bounds(b.p) }));
let real = null;
function realBuildings() {
  if (real) return real;
  if (FABRIC !== 'real') return (real = { D: null, refs: [] });
  const D = fabricData(), refs = [];
  for (let b = 0; b < D.nB; b++) {
    if (D.dead[b]) continue;
    const s = D.vStart[b], e = D.vStart[b + 1];
    if (Math.hypot(D.x[s], D.z[s]) > 1800) continue;
    let x1=Infinity,z1=Infinity,x2=-Infinity,z2=-Infinity;
    for(let v=s;v<e;v++){x1=Math.min(x1,D.x[v]);z1=Math.min(z1,D.z[v]);x2=Math.max(x2,D.x[v]);z2=Math.max(z2,D.z[v]);}
    refs.push({s,e,box:[x1,z1,x2,z2]});
  }
  return (real={D,refs});
}
const rail = RAIL.map((r) => ({ ...r, box: bounds(r.pts) }));
let colors, paletteKey='';
export function refreshPalette(){
 const css=getComputedStyle(document.documentElement),value=n=>css.getPropertyValue('--'+n).trim();
 const names=['bg','bg-deep','card','glass-solid','ink','ink-2','accent','on-accent','teal','teal-soft','green','green-soft','sun','sun-ink','fill-quiet','line','map-land','map-water','map-water-edge','map-park','map-park-soft','map-building','map-building-alt','map-road-casing','map-road','map-route','map-label-water','label-size','font-ui','label-line','map-accent','map-teal','map-sun','map-sun-ink','map-ink-2','map-green'];
 const next=Object.fromEntries(names.map(n=>[n,value(n)])),key=names.map(n=>next[n]).join('|');
 // Theme phase/source/tier events can arrive without any palette change. Keep
 // already-painted tiles in that case; only a real token change invalidates it.
 if(colors&&key===paletteKey)return colors;
 paletteKey=key;
 colors={...next,labelFont:`600 ${next['label-size']} ${next['font-ui']}`,labelHeight:parseFloat(next['label-line'])+8,land:next['map-land'],sea:next['map-water'],seaEdge:next['map-water-edge'],park:next['map-park'],parkSoft:next['map-park-soft'],building:next['map-building'],buildingAlt:next['map-building-alt'],rail:next['ink-2'],casing:next['map-road-casing'],major:next['map-road'],minor:next['map-road'],foot:next['map-building-alt'],route:next['map-route'],waterLabel:next['map-label-water']};clearTiles();
 return colors;
}
const DISTRICTS = [
  { n: 'Khu Nhà hát', x: 170, z: 95 },
  { n: 'Khu Tam Bạc', x: -900, z: 360 },
  { n: 'Khu Cầu Đất', x: -250, z: -540 },
  { n: 'Khu Bến Bính', x: 350, z: -1050 },
];
export function palette(style,night){if(!colors)refreshPalette();return colors;}
function ring(o, pts, close = false) { o.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) o.lineTo(pts[i][0], pts[i][1]); if (close) o.closePath(); }
function path(o, pts, close = false) { o.beginPath(); ring(o, pts, close); }
function waterPath(o, w) { path(o, w.pts, true); for (const hole of w.holes || []) ring(o, hole, true); }
function paintTile(ix, iz, ppm, style, night) {
  const key = `${ix},${iz},${ppm.toFixed(4)},${style},${night}`;
  if (cache.has(key)) { const v = cache.get(key); cache.delete(key); cache.set(key, v); return v; }
  const off = document.createElement('canvas'); off.width = off.height = TILE;
  const o = off.getContext('2d', { alpha: false });
  const x0 = ix * TILE / ppm, z0 = iz * TILE / ppm, box = [x0 - 20, z0 - 20, x0 + TILE / ppm + 20, z0 + TILE / ppm + 20], p = palette(style, night);
  o.fillStyle = p.land; o.fillRect(0, 0, TILE, TILE);
  if (style === 'paper') {
    // Sợi giấy và nét mực tự sinh theo tọa độ ô; không dùng ảnh hoặc giao diện của ứng dụng bản đồ khác.
    let seed = (ix * 92837111 ^ iz * 689287499) >>> 0;
    const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    o.strokeStyle = p.line; o.lineWidth = .7;
    for (let i = 0; i < 210; i++) { const x = rand() * TILE, y = rand() * TILE, len = 2 + rand() * 14; o.beginPath(); o.moveTo(x, y); o.lineTo(x + len, y + (rand() - .5) * 2); o.stroke(); }
  }
  o.setTransform(ppm, 0, 0, ppm, -x0 * ppm, -z0 * ppm);
  o.fillStyle = p.park;
  for (const w of parks) if (inside(w.box, box)) { path(o, w.pts, true); o.fill(); }
  o.fillStyle = p.sea;
  for (const w of water) if (inside(w.box, box)) { waterPath(o, w); o.fill('evenodd'); }
  o.strokeStyle = p.seaEdge; o.lineWidth = 1.5 / ppm;
  for (const w of water) if (inside(w.box, box)) { waterPath(o, w); o.stroke(); }
  o.fillStyle = p.building;
  const rb = realBuildings();
  if (rb.D) {
    let n=0;o.beginPath();
    for(const r of rb.refs) if(inside(r.box,box)){
      o.moveTo(rb.D.x[r.s],rb.D.z[r.s]);for(let v=r.s+1;v<r.e;v++)o.lineTo(rb.D.x[v],rb.D.z[v]);o.closePath();
      if(++n%64===0){o.fill();o.beginPath();}
    }
    o.fill();
  } else for (const w of buildings) if (inside(w.box, box)) { path(o, w.p, true); o.fill(); }
  o.strokeStyle = p.rail; o.lineWidth = 2 / ppm; o.setLineDash([5 / ppm, 4 / ppm]);
  for (const w of rail) if (inside(w.box, box)) { path(o, w.pts); o.stroke(); }
  o.setLineDash([]); o.lineCap = 'round'; o.lineJoin = 'round';
  for (const casing of [true, false]) for (const cls of ['w', 'h', 'r', 't', 's', 'p']) {
    o.strokeStyle = casing ? p.casing : 'wh'.includes(cls) ? p.foot : 'ps'.includes(cls) ? p.major : p.minor;
    o.lineWidth = ({ w: 2, h: 2.6, r: 5.5, t: 7, s: 9.5, p: 12 }[cls] + (casing ? 2.2 : 0)) ;
    for (const w of roads) if (w.c === cls && inside(w.box, box)) { path(o, w.pts); o.stroke(); }
  }
  if (style === 'paper') {
    o.strokeStyle = p.line; o.lineWidth = .7 / ppm;
    if(rb.D){let n=0;o.beginPath();for(const r of rb.refs)if(inside(r.box,box)){o.moveTo(rb.D.x[r.s],rb.D.z[r.s]);for(let v=r.s+1;v<r.e;v++)o.lineTo(rb.D.x[v],rb.D.z[v]);o.closePath();if(++n%64===0){o.stroke();o.beginPath();}}o.stroke();}
    else for (const b of buildings) if (inside(b.box, box)) { path(o, b.p, true); o.stroke(); }
  }
  o.setTransform(1, 0, 0, 1, 0, 0);
  cache.set(key, off); if (cache.size > cap) { const k0 = cache.keys().next().value; freeTile(cache.get(k0)); cache.delete(k0); }
  return off;
}
export function drawBase(o, w, h, cx, cz, metres, yaw, northUp, style, night) {
  const ppm = w / metres, angle = northUp ? 0 : Math.PI - yaw;
  // ô theo bậc zoom 1/4 quãng tám: chụm/cuộn liên tục dùng lại ô đã vẽ (giãn ≤ 9 %) thay vì vẽ lại toàn bộ
  const tp = 2 ** (Math.round(Math.log2(ppm) * 4) / 4);
  const corners=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y])=>screenToWorld(x,y,cx,cz,ppm,yaw,northUp));
  const loX=Math.floor(Math.min(...corners.map(p=>p.x))*tp/TILE),hiX=Math.floor(Math.max(...corners.map(p=>p.x))*tp/TILE);
  const loZ=Math.floor(Math.min(...corners.map(p=>p.z))*tp/TILE),hiZ=Math.floor(Math.max(...corners.map(p=>p.z))*tp/TILE);
  cap=Math.max(cap,(hiX-loX+1)*(hiZ-loZ+1)+8);
  o.save(); o.translate(w / 2, h / 2); o.rotate(angle); o.scale(ppm, ppm); o.translate(-cx, -cz);
  for (let iz = loZ; iz <= hiZ; iz++) for (let ix = loX; ix <= hiX; ix++) {
    const tile = paintTile(ix, iz, tp, style, night);
    o.drawImage(tile, ix * TILE / tp, iz * TILE / tp, TILE / tp + .3 / tp, TILE / tp + .3 / tp);
  }
  o.restore();
  return ppm;
}
export function drawLabels(o, w, h, cx, cz, ppm, yaw, northUp, style, night, large, layers, discovered, labels, label) {
  const p = palette(style, night), plot = (x, z) => { const q = worldToScreen(x, z, cx, cz, ppm, yaw, northUp); return [q[0] + w / 2, q[1] + h / 2]; };
  o.font=p.labelFont;
  const free=(text,x,y,size,key)=>labels.claim(text,x,y,size,key);
  o.textAlign = 'center'; o.textBaseline = 'middle';
  if (layers?.landmarks !== false) for (const lm of LANDMARKS) {
    if (Math.hypot(lm.x, lm.z) > 1600) continue;
    const [x, y] = plot(lm.x, lm.z); if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue;
    const found = discovered?.has(lm.id), name = lm.name[lang] || lm.name.vi;
    if(!large){o.fillStyle = found ? (p['map-green']||p.green) : (p['map-accent']||p.accent); o.beginPath(); o.arc(x, y, 4, 0, Math.PI * 2); o.fill();}

    if (large && labels.claim(name,x,y+12,12,`lm:${lm.id}`,{height:68})) label?.(name,x,y,'landmark',lm);
  }
  if (labels.showStreet) for (const st of STREETS) {
    const [sx, sy] = plot(st.x, st.z); if (sx < -45 || sy < -15 || sx > w + 45 || sy > h + 15) continue;
    const name = st.n.replace(/^(Đường|Phố) /, ''); if (!free(name,sx,sy,large?12:9,`street:${name}`)) continue;
    if(large)label?.(name,sx,sy,'street');
  }
  if (large) for (const area of water) {
    if(!area.n)continue;const center=area.pts.reduce((p,q)=>[p[0]+q[0]/area.pts.length,p[1]+q[1]/area.pts.length],[0,0]),[x,y]=plot(...center);
    if(free(area.n,x,y,13,`water:${area.n}`))label?.(area.n,x,y,'water');
  }
  if (large) for (const g of GARDENS) { const [x,y]=plot(g.x,g.z);if(free(g.n,x,y,12,`garden:${g.n}`))label?.(g.n,x,y,'garden'); }
  if (large && ppm < 1) for(const d of DISTRICTS){const [x,y]=plot(d.x,d.z);if(free(d.n,x,y,13,`district:${d.n}`))label?.(d.n,x,y,'district');}
}
