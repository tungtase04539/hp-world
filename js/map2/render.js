import { ROADS_DT, RAIL, WATER, PARKS, BUILDINGS, STREETS, GARDENS } from '../mapdata.js';
import { LAKE_POLY } from '../terrain.js';
import { LANDMARKS } from '../landmarks.js';
import { fabricData } from '../citygen.js';
import { FABRIC } from '../world.js';
import { TIER } from '../device.js';
import { lang } from '../i18n.js';
import { worldToScreen, screenToWorld } from './core.js';

const TILE = 512, MAX_TILES = TIER <= 1 ? 12 : 36;
let cap = MAX_TILES;   // nới khi một khung nhìn (bản đồ lớn màn rộng + bản đồ nhỏ) cần nhiều ô hơn trần, tránh vẽ lại ô mỗi 0,1 s
const cache = new Map();
const bounds = (pts) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; };
const inside = (b, box) => b[0] <= box[2] && b[2] >= box[0] && b[1] <= box[3] && b[3] >= box[1];
const roads = ROADS_DT.filter((r) => r.pts.length > 1).map((r) => ({ ...r, box: bounds(r.pts) }));
const water = WATER.map((w) => ({ ...w, pts: w.n === 'Hồ Tam Bạc' ? LAKE_POLY : w.pts, box: bounds(w.n === 'Hồ Tam Bạc' ? LAKE_POLY : w.pts) }));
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
const PALETTE = {
  clean: { land: '#edf3ed', sea: '#9ed1d9', park: '#b9d4b2', building: '#cbd6d0', rail: '#8b9293', casing: '#a1b2aa', major: '#fffaf0', minor: '#fff', foot: '#dbe5dd', ink: '#244052', accent: '#e45b3e' },
  paper: { land: '#ead9b5', sea: '#a8c1bd', park: '#c6c99b', building: '#d3bb97', rail: '#716553', casing: '#796e55', major: '#f7ebce', minor: '#efe1c0', foot: '#d9cca9', ink: '#4b473d', accent: '#ad6346' },
  'clean-night': { land: '#192a34', sea: '#16435a', park: '#25453e', building: '#324651', rail: '#65747a', casing: '#45606a', major: '#65727b', minor: '#3c5360', foot: '#2d4651', ink: '#e7f1e7', accent: '#ffac71' },
  'paper-night': { land: '#282b2a', sea: '#2d4c52', park: '#34473c', building: '#514638', rail: '#776b58', casing: '#6b5948', major: '#a18a66', minor: '#76674f', foot: '#4f4c3e', ink: '#f2d7a9', accent: '#ffb878' },
};
const DISTRICTS = [
  { n: 'Khu Nhà hát', x: 170, z: 95 },
  { n: 'Khu Tam Bạc', x: -900, z: 360 },
  { n: 'Khu Cầu Đất', x: -250, z: -540 },
  { n: 'Khu Bến Bính', x: 350, z: -1050 },
];
export function palette(style, night) { return PALETTE[style + (night ? '-night' : '')] || PALETTE.clean; }
const markerImages=new Map();
function markerImage(id) {
  const name={station:'map',port:'anchor',market:'shop',opera:'emote',lake:'location',bridge:'compass'}[id] || 'flag';
  if(!markerImages.has(name)){const img=new Image();img.src=new URL(`../../assets/uikit/icons/${name}.svg`,import.meta.url).href;markerImages.set(name,img);}
  const img=markerImages.get(name);return img.complete&&img.naturalWidth?img:null;
}
function path(o, pts, close = false) { o.beginPath(); o.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) o.lineTo(pts[i][0], pts[i][1]); if (close) o.closePath(); }
function paintTile(ix, iz, ppm, style, night, hideLanes) {
  const key = `${ix},${iz},${ppm.toFixed(4)},${style},${night},${hideLanes}`;
  if (cache.has(key)) { const v = cache.get(key); cache.delete(key); cache.set(key, v); return v; }
  const off = document.createElement('canvas'); off.width = off.height = TILE;
  const o = off.getContext('2d', { alpha: false });
  const x0 = ix * TILE / ppm, z0 = iz * TILE / ppm, box = [x0 - 20, z0 - 20, x0 + TILE / ppm + 20, z0 + TILE / ppm + 20], p = palette(style, night);
  o.fillStyle = p.land; o.fillRect(0, 0, TILE, TILE);
  if (style === 'paper') {
    // Sợi giấy và nét mực tự sinh theo tọa độ ô; không dùng ảnh hoặc giao diện của ứng dụng bản đồ khác.
    let seed = (ix * 92837111 ^ iz * 689287499) >>> 0;
    const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    o.strokeStyle = night ? 'rgba(244,213,165,.035)' : 'rgba(112,80,47,.065)'; o.lineWidth = .7;
    for (let i = 0; i < 210; i++) { const x = rand() * TILE, y = rand() * TILE, len = 2 + rand() * 14; o.beginPath(); o.moveTo(x, y); o.lineTo(x + len, y + (rand() - .5) * 2); o.stroke(); }
  }
  o.setTransform(ppm, 0, 0, ppm, -x0 * ppm, -z0 * ppm);
  o.fillStyle = p.sea;
  for (const w of water) if (inside(w.box, box)) { path(o, w.pts, true); o.fill(); }
  o.fillStyle = p.park;
  for (const w of parks) if (inside(w.box, box)) { path(o, w.pts, true); o.fill(); }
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
    if(hideLanes && 'wh'.includes(cls))continue;
    o.strokeStyle = casing ? p.casing : 'wh'.includes(cls) ? p.foot : 'ps'.includes(cls) ? p.major : p.minor;
    o.lineWidth = ({ w: 2, h: 2.6, r: 5.5, t: 7, s: 9.5, p: 12 }[cls] + (casing ? 2.2 : 0)) ;
    for (const w of roads) if (w.c === cls && inside(w.box, box)) { path(o, w.pts); o.stroke(); }
  }
  if (style === 'paper') {
    o.strokeStyle = night ? 'rgba(255,217,165,.12)' : 'rgba(82,62,45,.20)'; o.lineWidth = .7 / ppm;
    if(rb.D){let n=0;o.beginPath();for(const r of rb.refs)if(inside(r.box,box)){o.moveTo(rb.D.x[r.s],rb.D.z[r.s]);for(let v=r.s+1;v<r.e;v++)o.lineTo(rb.D.x[v],rb.D.z[v]);o.closePath();if(++n%64===0){o.stroke();o.beginPath();}}o.stroke();}
    else for (const b of buildings) if (inside(b.box, box)) { path(o, b.p, true); o.stroke(); }
  }
  o.setTransform(1, 0, 0, 1, 0, 0);
  cache.set(key, off); if (cache.size > cap) cache.delete(cache.keys().next().value);
  return off;
}
export function drawBase(o, w, h, cx, cz, metres, yaw, northUp, style, night, knowledge = null) {
  const ppm = w / metres, angle = northUp ? 0 : Math.PI - yaw;
  // ô theo bậc zoom 1/4 quãng tám: chụm/cuộn liên tục dùng lại ô đã vẽ (giãn ≤ 9 %) thay vì vẽ lại toàn bộ
  const tp = 2 ** (Math.round(Math.log2(ppm) * 4) / 4);
  const corners=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y])=>screenToWorld(x,y,cx,cz,ppm,yaw,northUp));
  const loX=Math.floor(Math.min(...corners.map(p=>p.x))*tp/TILE),hiX=Math.floor(Math.max(...corners.map(p=>p.x))*tp/TILE);
  const loZ=Math.floor(Math.min(...corners.map(p=>p.z))*tp/TILE),hiZ=Math.floor(Math.max(...corners.map(p=>p.z))*tp/TILE);
  cap=Math.max(cap,(hiX-loX+1)*(hiZ-loZ+1)+8);
  o.save(); o.translate(w / 2, h / 2); o.rotate(angle); o.scale(ppm, ppm); o.translate(-cx, -cz);
  for (let iz = loZ; iz <= hiZ; iz++) for (let ix = loX; ix <= hiX; ix++) {
    const tile = paintTile(ix, iz, tp, style, night, !!knowledge);
    o.drawImage(tile, ix * TILE / tp, iz * TILE / tp, TILE / tp + .3 / tp, TILE / tp + .3 / tp);
  }
  if(knowledge){
    // Only traversed pieces of footways return; no WebGL resources or tile churn.
    const box=[Math.min(...corners.map(p=>p.x)),Math.min(...corners.map(p=>p.z)),Math.max(...corners.map(p=>p.x)),Math.max(...corners.map(p=>p.z))];
    o.strokeStyle=night?'#ffd178':'#9b571b';o.lineWidth=3/ppm;o.lineCap='round';o.beginPath();
    for(const r of roads)if('wh'.includes(r.c)&&inside(r.box,box))for(let i=1;i<r.pts.length;i++){
      const a=r.pts[i-1],b=r.pts[i],steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6));
      for(let j=0;j<steps;j++){
        const t=(j+.5)/steps,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
        if(!knowledge.known(x,z))continue;
        o.moveTo(a[0]+(b[0]-a[0])*j/steps,a[1]+(b[1]-a[1])*j/steps);
        o.lineTo(a[0]+(b[0]-a[0])*(j+1)/steps,a[1]+(b[1]-a[1])*(j+1)/steps);
      }
    }
    o.stroke();
  }
  o.restore();
  return ppm;
}
export function drawLabels(o, w, h, cx, cz, ppm, yaw, northUp, style, night, large, layers, discovered, labels) {
  const p = palette(style, night), plot = (x, z) => { const q = worldToScreen(x, z, cx, cz, ppm, yaw, northUp); return [q[0] + w / 2, q[1] + h / 2]; };
  const free=(text,x,y,size,key)=>labels.claim(text,x,y,size,key);
  o.textAlign = 'center'; o.textBaseline = 'middle';
  if (layers?.landmarks !== false) for (const lm of LANDMARKS) {
    if (Math.hypot(lm.x, lm.z) > 1600) continue;
    const [x, y] = plot(lm.x, lm.z); if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue;
    const found = discovered?.has(lm.id), name = lm.name[lang] || lm.name.vi;
    o.fillStyle = found ? '#1e9d78' : p.accent; o.beginPath(); o.arc(x, y, large ? 7 : 4, 0, Math.PI * 2); o.fill();
    if(large){const img=markerImage(lm.id);o.fillStyle='#fff3db';o.fillRect(x-10,y-10,20,20);o.strokeStyle=found?'#1e9d78':p.accent;o.lineWidth=2;o.strokeRect(x-11,y-11,22,22);if(img)o.drawImage(img,x-9,y-9,18,18);}
    if ((large || ppm > .5) && free(name,x,y-14,large?12:9,`lm:${lm.id}`)) { o.font = `${large ? 600 : 500} ${large ? 12 : 9}px system-ui`; o.lineWidth = 3; o.strokeStyle = p.land; o.strokeText(name, x, y - 14); o.fillStyle = p.ink; o.fillText(name, x, y - 14); }
  }
  if (labels.showStreet) for (const st of STREETS) {
    const [sx, sy] = plot(st.x, st.z); if (sx < -45 || sy < -15 || sx > w + 45 || sy > h + 15) continue;
    const name = st.n.replace(/^(Đường|Phố) /, ''); if (!free(name,sx,sy,large?12:9,`street:${name}`)) continue;
    o.save(); o.translate(sx, sy);
    let a = Math.atan2(st.d[1], st.d[0]) + (northUp ? 0 : Math.PI - yaw);
    if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
    o.rotate(a); o.font = `${large ? 12 : 9}px system-ui`; o.lineWidth = 3; o.strokeStyle = p.land; o.strokeText(name, 0, 0); o.fillStyle = p.ink; o.fillText(name, 0, 0); o.restore();
  }
  if (large) for (const g of GARDENS) { const [x, y] = plot(g.x, g.z); if (free(g.n,x,y,12,`garden:${g.n}`)) { o.font = 'italic 12px "Times New Roman","Noto Serif",serif'; o.fillStyle = p.ink; o.fillText(g.n, x, y); } }
  if (large && ppm < 1) for (const d of DISTRICTS) { const [x,y]=plot(d.x,d.z);if(free(d.n,x,y,13,`district:${d.n}`)){o.font='600 13px "Times New Roman","Noto Serif",serif';o.fillStyle=p.ink;o.globalAlpha=.65;o.fillText(d.n,x,y);o.globalAlpha=1;} }
}
