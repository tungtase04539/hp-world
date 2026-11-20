import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { signalPhase, signalState, trafficNow } from './traffic_rules.js';

// Presentation only. Never duplicate phase durations or grant right of way here.
const ARM = 3.4, H = 5.7;
export const SIGNAL_GEOMETRY = Object.freeze({
  arm:ARM,height:H,
  vehicle:Object.freeze({radius:.105,halfWidth:.17,halfCell:.13,faceZ:-.125,hoodBack:-.12,hoodFront:-.32,depth:.20,yawDegrees:8,cutoffDegrees:55}),
  pedestrian:Object.freeze({x:.215,y:1.85,depth:.35,halfWindow:.13,scale:1.4,boxHeight:.868,boxWidth:.476}),
});
export const SIGNAL_SLOTS = Object.freeze({ high: 0, low: 3, digits: 6, pedestrian: 20, count: 38 });
const DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
// a,b,c,d,e,f,g; normalized positions, widths and heights.
const SEGMENTS = [[0,.43,.60,.13],[.34,.22,.13,.34],[.34,-.22,.13,.34],
  [0,-.43,.60,.13],[-.34,-.22,.13,.34],[-.34,.22,.13,.34],[0,0,.60,.13]];
let sharedAtlas;

export function signalDigitAtlas() {
  if (sharedAtlas) return sharedAtlas;
  const masks = Uint8Array.from(DIGITS);
  let texture = null;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 64;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff';
    for (let digit = 0; digit < 10; digit++) for (let k = 0; k < 7; k++) if (DIGITS[digit] & (1 << k)) {
      const [x,y,w,h] = SEGMENTS[k];
      ctx.fillRect(digit*32+16+(x-w/2)*32,32+(-y-h/2)*64,w*32,h*64);
    }
    texture = new THREE.CanvasTexture(canvas);
    texture.name = 'traffic_digits_0_9';
    // Bake the shared texture's seven segment stencil into the EXISTING lamp batch.
    // This avoids a mapped shader variant, per-instance UV shader, or ten digit draws.
    // DIGITS is the canonical atlas index; do not sample antialiased canvas edges.
  }
  return sharedAtlas = { texture, masks };
}

// Find the next two vehicle transitions with the authority's public state query.
// The second deadline covers the half-second between a transition and cache refresh.
function forecast(s, now, read) {
  const initial = read(s, now), changes = [];
  let before = initial.vehicle, previous = now, pedUntil = Infinity;
  for (let dt=.5;dt<=150;dt+=.5) {
    const at=now+dt, next=read(s,at);
    if(initial.pedestrian && !next.pedestrian && pedUntil===Infinity)pedUntil=at;
    if(next.vehicle!==before) {
      let lo=previous,hi=at;
      for(let k=0;k<6;k++) { const mid=(lo+hi)/2; if(read(s,mid).vehicle===before)lo=mid;else hi=mid; }
      changes.push({at:(lo+hi)/2,from:before,to:next.vehicle}); before=next.vehicle;
    }
    previous=at;
    if(changes.length>=2 && (!initial.pedestrian || pedUntil<Infinity))break;
  }
  return { changes, pedUntil };
}

export function createSignalCountdown(signals, read = signalPhase) {
  const nodes = new Map();
  for(const s of signals) {
    const key=`${s.jx},${s.jz}`;
    let node=nodes.get(key); if(!node)nodes.set(key,node={checked:-Infinity,phases:new Map()});
    if(!node.phases.has(s.phase))node.phases.set(s.phase,{s,changes:[],pedUntil:Infinity});
  }
  let probes=0;
  function update(now) {
    for(const node of nodes.values()) {
      if(now>=node.checked && now-node.checked<.5)continue;
      node.checked=now; probes++;
      for(const phase of node.phases.values()) {
        const next=forecast(phase.s,now,read);
        // Binary-search error is <8 ms; retain the previous absolute deadline.
        for(const change of next.changes) {
          const old=phase.changes.find(c=>c.from===change.from && c.to===change.to && Math.abs(c.at-change.at)<.02);
          if(old)change.at=old.at;
        }
        Object.assign(phase,next);
      }
    }
  }
  function get(s, now, vehicle) {
    const phase=nodes.get(`${s.jx},${s.jz}`).phases.get(s.phase);
    const change=phase.changes.find(c=>c.at>now-.004 && c.from===vehicle);
    // No change in 150 s: a steady phase has no finite countdown, show blank.
    return { seconds:change?Math.max(1,Math.ceil(change.at-now)):null, pedestrianUntil:phase.pedUntil };
  }
  return {update,get,get probes(){return probes;},nodes};
}

// Both red/green pedestrian figures use only circles and line segments, no text.
const STANDING = [[0,.085,.028,.028],[0,.015,.023,.055],[-.035,.012,.012,.055],
  [.035,.012,.012,.055],[-.017,-.063,.012,.045],[.017,-.063,.012,.045],
  [-.025,.055,.022,.012],[.025,.055,.022,.012],[0,-.025,.025,.014]];
const WALKING = [[.014,.085,.028,.028],[0,.018,.024,.05],[-.035,.035,.032,.012,-.65],
  [.038,.005,.035,.012,-.65],[-.028,-.059,.012,.047,-.5],[.034,-.055,.012,.047,.6],
  [-.059,.013,.025,.012,.6],[.058,.031,.025,.012,.6],[0,-.025,.024,.014]];

export function createTrafficSignals(input, { readPhase = signalState, lite = false } = {}) {
  const signals=input.filter(s=>s.inbound!==false).map(s=>({...s,
    dx:s.tx==null?s.dx:-s.tx,dz:s.tz==null?s.dz:-s.tz,
    on:-1,pedestrian:null,seconds:null,blink:false}));
  if(!signals.length)return null;
  const parts=[];
  function colored(g,hex) {
    const c=new THREE.Color(hex),a=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}
    g.setAttribute('color',new THREE.BufferAttribute(a,3));parts.push(g);
  }
  const pole=new THREE.CylinderGeometry(.085,.12,H+.3,8,1,true);pole.translate(0,(H+.3)/2,0);colored(pole,0x7a7f84);
  const base=new THREE.CylinderGeometry(.16,.18,.5,8,1,true);base.translate(0,.25,0);colored(base,0x55595e);
  const arm=new THREE.CylinderGeometry(.05,.065,ARM,6,1,true);arm.rotateZ(Math.PI/2);arm.translate(ARM/2,H,0);colored(arm,0x7a7f84);
  const brace=new THREE.CylinderGeometry(.025,.025,1.6,4,1,true);brace.rotateZ(Math.PI/2-.42);brace.translate(.72,H-.33,0);colored(brace,0x7a7f84);
  function box(w,h,d,x,y,z=0){const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);colored(g,0x1b1d20);}
  box(.34,1,.24,ARM-.15,H-.62);box(.34,1,.24,.26,2.75);
  const headParts=[{g:parts[4],x:ARM-.15,y:H-.62},{g:parts[5],x:.26,y:2.75}];
  box(.70,.52,.16,ARM-.88,H-.32); // two digits, blank above 99 seconds
  const pg=SIGNAL_GEOMETRY.pedestrian,vg=SIGNAL_GEOMETRY.vehicle;
  box(.18,pg.boxHeight,pg.boxWidth,.12,pg.y); // front is local +X, across the zebra
  // Outward-facing sheets share the housing material and merged pole draw.
  // No hidden thickness faces: the closed boxes already provide the backs.
  function panel(points,normal) {
    const a=new THREE.Vector3(...points[0]),b=new THREE.Vector3(...points[1]),c=new THREE.Vector3(...points[2]);
    if(b.sub(a).cross(c.sub(a)).dot(new THREE.Vector3(...normal))<0)[points[1],points[3]]=[points[3],points[1]];
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);
    g.computeVertexNormals();colored(g,0x1b1d20);
  }
  for(const [x,y]of [[ARM-.15,H-.62],[.26,2.75]]){
    const start=parts.length;
    for(let k=0;k<3;k++){
    const cy=y+.3-k*.3,w=vg.halfWidth,h=vg.halfCell,back=vg.hoodBack,front=vg.hoodFront;
    panel([[x-w,cy+h,back],[x+w,cy+h,back],[x+w,cy+h,front],[x-w,cy+h,front]],[0,1,0]);
    for(const side of [-1,1])panel([[x+side*w,cy-h,back],[x+side*w,cy+h,back],[x+side*w,cy+h,front],[x+side*w,cy-h,front]],[side,0,0]);
    }
    for(const g of parts.slice(start))headParts.push({g,x,y});
  }
  // Aim slightly into the carriageway, so a far-kerb repeater serves its own
  // inbound lanes without opening its hoods to the cross street.
  for(const {g,x,y}of headParts)g.translate(-x,-y,0).rotateY(-vg.yawDegrees*Math.PI/180).translate(x,y,0);
  const back=.21,front=back+pg.depth,w=pg.halfWindow,h=pg.boxHeight/2;
  panel([[back,pg.y+h,-w],[back,pg.y+h,w],[front,pg.y+h,w],[front,pg.y+h,-w]],[0,1,0]);
  for(const side of [-1,1])panel([[back,pg.y-h,side*w],[back,pg.y+h,side*w],[front,pg.y+h,side*w],[front,pg.y-h,side*w]],[0,0,side]);
  const nonIndexed=parts.map(g=>g.toNonIndexed());
  const poleGeo=mergeGeometries(nonIndexed);parts.forEach(g=>g.dispose());nonIndexed.forEach(g=>g.dispose());
  const material=new THREE.MeshLambertMaterial({vertexColors:true});
  const mirroredCount=signals.filter(s=>s.side===-1).length;
  const poles=new THREE.InstancedMesh(poleGeo,material,signals.length-mirroredCount);
  poles.name='traffic_signal_poles';
  let mirrored=null;
  if(mirroredCount){
    const g=poleGeo.clone().scale(-1,1,1);
    // A reflection reverses winding. Swap complete vertices so FrontSide and normals agree.
    for(const attribute of Object.values(g.attributes))for(let i=0;i<attribute.count;i+=3)for(let k=0;k<attribute.itemSize;k++){
      const a=(i+1)*attribute.itemSize+k,b=(i+2)*attribute.itemSize+k,t=attribute.array[a];
      attribute.array[a]=attribute.array[b];attribute.array[b]=t;
    }
    mirrored=new THREE.InstancedMesh(g,material,mirroredCount);mirrored.name='traffic_signal_poles_mirrored';
    poles.add(mirrored); // existing world callers add this complete housing tree
  }
  const lampGeo=new THREE.CircleGeometry(1,8);lampGeo.rotateY(Math.PI);
  const lamps=new THREE.InstancedMesh(lampGeo,new THREE.MeshBasicMaterial({color:0xffffff}),signals.length*SIGNAL_SLOTS.count);
  lamps.name='traffic_signal_lamps';lamps.userData.noCull=true;
  lamps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Stable indexing for dynamic matrices/colours, independent of pole culling.
  lamps.userData.signals=signals;
  const bases=[],pedBases=[],headBases=[],M=new THREE.Matrix4(),local=new THREE.Matrix4(),out=new THREE.Matrix4(),scale=new THREE.Vector3();
  let positiveIndex=0,negativeIndex=0;
  signals.forEach((s)=> {
    M.makeBasis(new THREE.Vector3(s.nx,0,s.nz),new THREE.Vector3(0,1,0),new THREE.Vector3(-s.dx,0,-s.dz));
    M.setPosition(s.x,s.y,s.z);
    if(s.side===-1)mirrored.setMatrixAt(negativeIndex++,M);else poles.setMatrixAt(positiveIndex++,M);
    bases.push(M.clone());
    // Rotate -Z to +X. The visible face points across the road toward the opposite sidewalk.
    const side=s.side===-1?-1:1;
    headBases.push([[ARM-.15,H-.62],[.26,2.75]].map(([x,y])=>{
      const head=new THREE.Matrix4().makeRotationY(-side*vg.yawDegrees*Math.PI/180);
      head.setPosition(side*x,y,0);return head.premultiply(M);
    }));
    const ped=new THREE.Matrix4().makeRotationY(-side*Math.PI/2);ped.setPosition(side*pg.x,pg.y,0);ped.premultiply(M);pedBases.push(ped);
    // Public presentation metadata names the visible road-facing normal. Keep the
    // authored right-handed frame explicitly; phase readers use neither normal.
    s.frameNx=s.nx;s.frameNz=s.nz;s.nx*=side;s.nz*=side;
  });
  const COL=[new THREE.Color(1,.12,.06),new THREE.Color(1,.62,0),new THREE.Color(.1,1,.45)];
  const DIM=new THREE.Color(.008,.008,.008),atlas=signalDigitAtlas();
  // Production uses one exact authority state per pole. Forecast only custom legacy readers.
  const countdown=readPhase===signalState?null:createSignalCountdown(signals,readPhase);
  lamps.userData.digitAtlas = atlas.texture;
  let matrixDirty=false,colorDirty=false;
  function place(slot,base,x,y,z,sx,sy,angle=0,visible=true) {
    local.makeRotationZ(angle);local.scale(scale.set(visible?sx:0,visible?sy:0,1));local.setPosition(x,y,z);
    out.multiplyMatrices(base,local);lamps.setMatrixAt(slot,out);matrixDirty=true;
  }
  function paint(slot,color){lamps.setColorAt(slot,color);colorDirty=true;}
  const glyphMasks=atlas.masks;
  function digits(i,seconds,on) {
    const text=seconds===null || seconds>99?'':String(Math.min(99,seconds));
    for(let digit=0;digit<2;digit++) {
      const ch=text[digit-(2-text.length)],mask=ch===undefined?0:glyphMasks[+ch];
      SEGMENTS.forEach(([x,y,w,h],k)=> {
        const slot=i*SIGNAL_SLOTS.count+SIGNAL_SLOTS.digits+digit*7+k;
        // TRAFDIGIT1 (chủ dự án 20/11: "đồng hồ ở các đèn giao thông đang bị ngược"): the lamp face looks along local -Z, so a driver
        // facing it sees local +X on the LEFT. Only the housing centre follows the pole side; the glyph (digit order and
        // segment offsets) is laid out for the viewer: tens on the left, segments unmirrored, on both pole sides.
        place(slot,bases[i],(signals[i].side===-1?-1:1)*(ARM-.88)-((digit-.5)*.265+x*.25),H-.32+y*.40,-.086,w*.125,h*.20,0,!!(mask&(1<<k)));
        paint(slot,COL[on]);
      });
    }
  }
  let lastNow=-Infinity;
  function update(now=trafficNow(), viewer=null) {
    matrixDirty=false;colorDirty=false;
    // freezeStatic enables shadow casting later; luminous faces never cast shadows.
    lamps.castShadow=false;
    countdown?.update(now);
    signals.forEach((s,i)=> {
      const state=readPhase(s,now),on=state.vehicle,remaining=countdown?countdown.get(s,now,on):{seconds:Math.ceil(state.remaining),pedestrianUntil:now+state.walkRemaining};
      const base=i*SIGNAL_SLOTS.count;
      if(s.on!==on) {
        // A single state read drives BOTH vehicle heads, in one synchronous update.
        headBases[i].forEach((headBase,head)=> {
          for(let k=0;k<3;k++) { const slot=base+head*3+k; place(slot,headBase,0,.3-k*.3,vg.faceZ,vg.radius,vg.radius,0,k===on); paint(slot,COL[on]); }
        });
      }
      let seconds=remaining.seconds;
      if(s.on===on && now>=lastNow && now-lastNow<1 && s.seconds!==null && seconds!==null)seconds=Math.min(s.seconds,seconds);
      if(s.on!==on || s.seconds!==seconds)digits(i,seconds,on);
      const ped=!!state.pedestrian;
      const flashing=ped && (state.pedestrianBlink || state.pedestrianFlashing || remaining.pedestrianUntil-now<=3);
      const blink=!!flashing && Math.floor(now*2)%2===1;
      const hidden=!!(lite && viewer && (s.x-viewer.x)**2+(s.z-viewer.z)**2>120**2);
      if(s.pedestrian!==ped || s.blink!==blink || s.hidden!==hidden) {
        [STANDING,WALKING].forEach((figure,cell)=>figure.forEach(([x,y,sx,sy,angle=0],k)=> {
          const slot=base+SIGNAL_SLOTS.pedestrian+cell*9+k;
          place(slot,pedBases[i],x*pg.scale,(y+(cell===0?.15:-.15))*pg.scale,-.001,sx*pg.scale,sy*pg.scale,angle,!hidden);
          paint(slot,cell===(ped?1:0) && !blink?COL[ped?2:0]:DIM);
        }));
      }
      Object.assign(s,{on,seconds,pedestrian:ped,blink,hidden});
    });
    if(matrixDirty)lamps.instanceMatrix.needsUpdate=true;
    if(colorDirty)lamps.instanceColor.needsUpdate=true;
    lastNow=now;
  }
  update();
  lamps.instanceColor.setUsage(THREE.DynamicDrawUsage);
  poles.computeBoundingSphere();
  if(mirrored){mirrored.computeBoundingSphere();poles.boundingSphere.union(mirrored.boundingSphere);}
  // Include every possible lamp placement, even when the initial countdown is blank.
  lamps.boundingSphere=poles.boundingSphere.clone();lamps.boundingSphere.radius+=1;
  return {poles,lamps,signals,update,countdown,atlas};
}
