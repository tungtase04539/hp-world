import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STREET_KIT } from './street_data.js';
export const MATERIAL_CLASSES = Object.freeze(Object.keys(STREET_KIT.material_classes));
export const COLOUR_ALIASES = Object.freeze({card:'s.concrete','g.clear':'s.glass_cart','g.tint':'s.glass_cart'});
export const itemById = id => STREET_KIT.items.find(i=>i.id===id);
export const triangleCount = g => (g.index ? g.index.count : g.attributes.position.count)/3;
export const materialKey = p => p.m==='emit'||p.emissiveNight ? 'emit' : 'opaque';
export const isShaft = p => p.m==='concrete' && ((p.t==='c'&&p.s[2]>5)||(p.t==='b'&&p.s[1]>5));
const RAD=Math.PI/180;
// Dirty-street tint (art review XB5F): meter boxes and pole shafts were cleaner than the facades.
const GRIME = Object.freeze({'s.meter':.72,'s.telecom_box':.8,'s.concrete':.9,'s.concrete_dark':.92,'s.galv':.9});
export function colour(token) {
 const hex=STREET_KIT.colours[token]||STREET_KIT.colours[COLOUR_ALIASES[token]];
 if(!hex)throw new Error(`Unresolved colour ${token}`);
 return new THREE.Color(hex); // Three r160 converts sRGB input to linear working space.
}
// Three active rotations map +Z to +X at +90 degrees. The spec's -90 is a passive
// frame rotation; use +90 here to match legacy headX and the lamp pools.
export const kitYaw = heading => heading + Math.PI/2;
export function normalizedPart(item, source) {
 const p={...source,p:[...source.p],s:[...source.s]};
 // XD3 crossarms/arms are authored along X although its declared street face is +Z.
 // Shafts of the twin stay along X (the street); its connecting beam stays intact.
 // Slightly fuller fittings survive the C2 street camera without moving wire contacts.
 if(item.cat==='pole'&&p.c==='s.insulator'){p.s=[.055,.075,.24];p.p[1]-=.04;}
 if(item.cat==='pole'&&p.t==='b'&&p.m==='metal_paint'&&p.p[1]>5&&p.s[0]>.5){p.s[1]=Math.max(.1,p.s[1]);p.s[2]=Math.max(.1,p.s[2]);}
 p.streetTurn = item.cat==='pole' && item.id!=='pole_twin_trafo' && p.p[1]>4 && !isShaft(p) && p.m!=='concrete';
 return p;
}
function customSurface(vertices, uvs) {
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.computeVertexNormals();return g;
}
function curved(p, lod) {
 const verts=[],uv=[];const add=(a,b,c)=>{for(const v of [a,b,c]){verts.push(...v);uv.push(v[0],v[2]);}};
 const n=lod?4:(p.seg||8);
 if(p.t==='qcyl') {
  for(let i=0;i<n;i++){
   const a=i/n*Math.PI/2,b=(i+1)/n*Math.PI/2,w=p.s[0]/2,r=p.s[1];
   const q=[[-w,-r*Math.sin(a),r*Math.cos(a)],[w,-r*Math.sin(a),r*Math.cos(a)],[-w,-r*Math.sin(b),r*Math.cos(b)],[w,-r*Math.sin(b),r*Math.cos(b)]];
   add(q[0],q[2],q[1]);add(q[1],q[2],q[3]);
  }
 } else {
  const square=p.t==='pyr',count=square?4:(lod?8:(p.seg||8)),r=p.s[0],rise=p.s[1];
  const rim=i=>square?[[-r/2,0,-r/2],[r/2,0,-r/2],[r/2,0,r/2],[-r/2,0,r/2]][i%4]:[r*Math.cos(i/count*2*Math.PI),0,r*Math.sin(i/count*2*Math.PI)];
  for(let i=0;i<count;i++)add([0,rise,0],rim(i+1),rim(i));
 }
 return customSurface(verts,uv);
}
function primitive(p,lod) {
 const seg=lod?6:(p.seg||8),s=p.s;let g;
 if(p.card||p.billboard||p.face||p.t==='p') {
  g=new THREE.PlaneGeometry(s[0],s[1]);
 } else if(p.t==='b') {
  g=new THREE.BoxGeometry(...s);
  if(p.taper){const a=g.attributes.position;for(let i=0;i<a.count;i++)if(a.getY(i)>0){a.setX(i,a.getX(i)*(p.taper[0]===1?1:p.taper[0]/s[0]));a.setZ(i,a.getZ(i)*(p.taper[1]===1?1:p.taper[1]/s[2]));}g.computeVertexNormals();}
 } else if(p.t==='c')g=new THREE.CylinderGeometry(s[0],s[1],s[2],seg,1,false);
 else if(['cone','pyr','qcyl'].includes(p.t))g=curved(p,lod);
 else if(p.t==='tetra')g=new THREE.TetrahedronGeometry(1,0).scale(s[0]*Math.sqrt(3)/2,s[1]*Math.sqrt(3)/2,s[2]*Math.sqrt(3)/2);
 else if(p.t==='blob')g=new THREE.IcosahedronGeometry(1,0).scale(s[0]/2,s[1]/2,s[2]/2);
 else if(p.t==='hemi')g=new THREE.SphereGeometry(s[0],8,lod?2:3,0,Math.PI*2,0,Math.PI/2);
 else throw new Error(`Part type ${p.t}`);
 if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose();}
 const a=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
 // UVs in metres. Cylinders: U = circumference, V = height (no end-to-end stretch).
 if(p.t==='c'&&!p.card){for(let i=0;i<a.count;i++)u.setXY(i,u.getX(i)*2*Math.PI*Math.max(s[0],s[1]),a.getY(i)+s[2]/2);}
 else if(p.t==='b'&&!p.face&&!p.card){for(let i=0;i<a.count;i++){
  const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i));u.setXY(i,ax>.5?a.getZ(i):a.getX(i),ay>.5?a.getZ(i):a.getY(i));
 }} else if(p.t==='p'||p.card||p.face){for(let i=0;i<a.count;i++)u.setXY(i,u.getX(i)*s[0],u.getY(i)*s[1]);}
 // Static cloth sag (author's amplitude only); endpoints stay at their anchors.
 if(p.cloth&&p.sag){for(let i=0;i<a.count;i++){const t=(a.getX(i)/s[0]+.5);a.setY(i,a.getY(i)-p.sag*4*t*(1-t));}}
 g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((p.rx||0)*RAD,(p.ry||0)*RAD,(p.rz||0)*RAD)));
 g.translate(...p.p);
 if(p.streetTurn)g.rotateY(-Math.PI/2);
 g.computeVertexNormals();g.clearGroups();
 const c=colour(p.c),col=new Float32Array(a.count*3);
 c.multiplyScalar(GRIME[p.c]||1);
 for(let i=0;i<a.count;i++)col.set([c.r,c.g,c.b],i*3);
 g.setAttribute('color',new THREE.BufferAttribute(col,3));
 const mi=MATERIAL_CLASSES.indexOf(p.card||p.billboard?'card':p.face?'sign':p.m);
 g.setAttribute('aMat',new THREE.Float32BufferAttribute(new Float32Array(a.count).fill(mi),1));
 return g;
}
const dimensions = p => p.t==='c'?[p.s[0]*2,p.s[2],p.s[1]*2]:p.s;
function boundPart(parts, t='b', m) {
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const p of parts){let d=dimensions(p),pos=p.p;if(p.streetTurn){d=[d[2]||.02,d[1],d[0]];pos=[-p.p[2],p.p[1],p.p[0]];}for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],pos[i]-(d[i]||.02)/2);hi[i]=Math.max(hi[i],pos[i]+(d[i]||.02)/2);}}
 return {t,p:lo.map((v,i)=>(v+hi[i])/2),s:lo.map((v,i)=>Math.max(.01,hi[i]-v)).slice(0,t==='p'?2:3),m:m||parts[0].m,c:parts[0].c};
}
function lodParts(item,lod) {
 const parts=item.parts.map(p=>normalizedPart(item,p));
 if(!lod)return parts;
 const shafts=parts.filter(isShaft);
 if(lod===2){
  if(!shafts.length)return []; // attachments disappear, not floating boxes at ground level
  const main=boundPart(shafts),h=Math.max(...shafts.map(p=>p.p[1]+dimensions(p)[1]/2));
  const top=parts.filter(p=>!isShaft(p)&&p.p[1]>h-1.6),arm=top.length?boundPart(top):{t:'b',p:[0,h-.8,0],s:[.3,1.6,.3],m:'concrete',c:'s.concrete'};
  arm.s[1]=1.6;arm.p[1]=h-.8;return [main,arm];
 }
 const note=item.lod.lod1;
 if(shafts.length){
  // Four-face solids retain the insulator silhouette from every street direction.
  // Top contacts and authored positions stay fixed; only their LOD1 shape changes.
  const ins=parts.filter(p=>p.c==='s.insulator').map(p=>({...p,t:'tetra',s:[.15,.24,.15]}));
  const arms=parts.filter(p=>p.t==='b'&&p.p[1]>5&&p.s[0]>.5);

  if(item.id==='pole_h_75')return [boundPart(shafts),...arms,...ins];
  if(item.id==='pole_twin_trafo')return [...shafts.map(p=>({...p,t:'b',s:[.38,10,.38]})),boundPart(parts.filter(p=>!isShaft(p)&&p.p[1]<5)),...arms,...ins];
  // Four-face crossarms fit the square shaft's budget and remain visible from behind.
  return [...shafts,...(item.id==='pole_square_85'?arms.map(p=>({...p,t:'tetra'})):arms),...ins];
 }
 if(item.id.startsWith('meter_cluster'))return [boundPart(parts,'p','card')];
 if(item.cat==='awning'){
  const roof=parts.filter(p=>['p','qcyl'].includes(p.t));
  if(roof.length)return roof;
  const p=parts[0];return [{...p,t:'p',s:[p.s[0],p.s[2]],rx:(p.rx||0)-90}];
 }
 if(item.cat==='umbrella'||item.id==='stall_table_umb')return parts.filter(p=>p.t==='cone'||p.t==='pyr'||(p.t==='c'&&p.s[2]>1));
 if(/card|baked|plane/.test(note)){
  const cards=parts.filter(p=>p.t==='p'||p.card||p.face);if(cards.length)return cards;
  return [boundPart(parts,'p','card')];
 }
 if(/cyl|seg 6/.test(note))return parts.filter(p=>p.t==='c').map(p=>({...p,seg:6}));
 if(/blob/.test(note))return [boundPart(parts,'blob')];
 if(/two boxes|2 boxes/.test(note))return parts.filter(p=>p.t==='b').slice(0,2);
 if(item.id.startsWith('lamp_arm'))return parts.map(p=>p.t==='b'?{...p,t:'p',s:[p.s[0],Math.max(p.s[1],p.s[2])]}:p);
 if(/box/.test(note))return [boundPart(parts)];
 return parts.filter(p=>p.t==='p'||Math.min(...dimensions(p))>=.06);
}
export function buildItemGeometry(item, lod=0, opts={}) {
 if(typeof item==='string')item=itemById(item);
 if(!item||![0,1,2].includes(lod))throw new Error('Unknown item or LOD');
 let pp=lodParts(item,lod);
 // LOD1 budget takes precedence over prose: reduce remaining small volumes to cards.
 const full=lod===1?item.parts.map(p=>primitive(normalizedPart(item,p),0)):[];
 const fullTris=full.reduce((s,g)=>s+triangleCount(g),0);full.forEach(g=>g.dispose());
 const budget=Math.max(2,Math.floor(fullTris*.4));
 if(lod===1){
  let gs=pp.map(p=>primitive(p,lod)),n=gs.reduce((s,g)=>s+triangleCount(g),0);gs.forEach(g=>g.dispose());
  if(n>budget){
   pp=pp.map(p=>p.t==='b'||p.t==='c'?{...p,t:'p',s:dimensions(p).slice(0,2)}:p);
   gs=pp.map(p=>primitive(p,lod));n=gs.reduce((s,g)=>s+triangleCount(g),0);gs.forEach(g=>g.dispose());
   if(n>budget)pp=[boundPart(pp,'p','card')];
  }
 }
 // Standalone lamp heads are mounted to the legacy arm's height/reach for lamp pools.
 if(opts.legacyLamp&&item.id.startsWith('lamp_arm'))pp=pp.map(p=>({...p,p:[p.p[0]*(1.78/1.9),p.p[1]-.065,p.p[2]],s:p.s.map((v,i)=>i===0?v*(1.78/1.9):v)}));
 let entries=pp.map(p=>({p,g:primitive(p,lod)}));
 // Raise only canopy/arms and extend their posts. Preserve floor anchors and bases.
 const canopies=entries.filter(({p})=>['fabric','tarp','umbrella','translucent'].includes(p.m)||(item.cat==='awning'&&p.m==='metal_rust'));
 if(canopies.length&&(item.cat==='awning'||item.cat==='umbrella'||item.id==='stall_table_umb')){
  let low=Infinity;for(const {g}of canopies){g.computeBoundingBox();low=Math.min(low,g.boundingBox.min.y);}
  const lift=Math.max(0,2.60001-low);
  if(lift){for(const {p,g}of entries){
   if(canopies.some(e=>e.g===g)||p.p[1]>2)g.translate(0,lift,0);
   else if(p.t==='c'&&p.s[2]>1){const a=g.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)*(p.s[2]+lift)/p.s[2]);g.computeVertexNormals();}
  }}
 }
 if(opts.materialKey){const keep=entries.filter(e=>materialKey(e.p)===opts.materialKey);for(const e of entries)if(!keep.includes(e))e.g.dispose();entries=keep;}
 let g;
 if(entries.length){g=mergeGeometries(entries.map(e=>e.g),false);entries.forEach(e=>e.g.dispose());}
 else {g=new THREE.BufferGeometry();for(const [name,size]of [['position',3],['normal',3],['color',3],['aMat',1],['uv',2]])g.setAttribute(name,new THREE.Float32BufferAttribute([],size));}
 if(item.id.startsWith('meter_cluster')){ // 30% smaller about its own centre
  g.computeBoundingBox();const m=g.boundingBox.getCenter(new THREE.Vector3());
  g.translate(-m.x,-m.y,-m.z);g.scale(.7,.7,.7);g.translate(m.x,m.y,m.z);
 }
 g.computeBoundingBox();g.computeBoundingSphere();
 g.userData={item:item.id,lod,triangles:triangleCount(g)};return g;
}
// World-space MV contacts use the same normalized authored insulators as geometry.
export function poleContacts(item) {
 if(typeof item==='string')item=itemById(item);
 const ins=item.parts.filter(p=>p.c==='s.insulator');
 const h=Math.max(...ins.map(p=>p.p[1]));
 let top=ins.filter(p=>Math.abs(p.p[1]-h)<.1).map(p=>{
  const q=normalizedPart(item,p),v=new THREE.Vector3(...q.p);v.y+=q.s[2]/2;if(q.streetTurn)v.applyAxisAngle(new THREE.Vector3(0,1,0),-Math.PI/2);return v.toArray();
 });
 if(top.length===2)top=[top[0],top[0].map((v,i)=>(v+top[1][i])/2),top[1]];
 return top.slice(0,3);
}
