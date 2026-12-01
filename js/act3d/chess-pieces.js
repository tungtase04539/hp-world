// Self-made wooden chess set, exclusively in board-local metres.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import data from './chess-set-data.js';
import {createChessOutlines} from './chess-outline.js';
export const apiVersion=1;
const TYPES=['p','n','b','r','q','k'];
const TYPE_INDEX={p:0,n:1,b:2,r:3,q:4,k:5};
const HEIGHTS=new Float32Array(TYPES.map(k=>data.pieces[k].h));
const RADII=new Float32Array(TYPES.map(k=>Math.max(...data.pieces[k].profile.map(p=>p[0]))));
const CACHE=new Array(4);
let grain=null;
// Silhouette decimation uses the maximum distance of ALL original samples to
// the replacement segment, not local triangle area (which erases small finials).
// Keep the flat base, collar band, axial joins and true tip at every tier.
export function decimateProfile(profile, limit) {
  if(profile.length<=limit)return profile.map(p=>p.slice());
  // The invisible base-axis vertex carries no silhouette information. Close
  // the base with a small cap below, spending this profile sample on the head.
  if(profile[0][0]===0 && profile[0][1]===profile[1][1])profile=profile.slice(1);
  const kept=profile.map((p,i)=>({p,i,locked:i===0 || i===profile.length-1 || (p[0]===0 && profile[i-1]?.[0]!==0)}));
  let base=0, collar=1;
  for(let i=1;i<profile.length;i++) if(profile[i][0]>profile[base][0])base=i;
  kept[base].locked=true;
  const maxY=Math.max(...profile.map(p=>p[1]));let strength=-1;
  for(let i=1;i<profile.length-1;i++) {
    const a=profile[i-1],p=profile[i],b=profile[i+1];
    if(p[1]<maxY*.45 || p[1]>maxY*.8)continue;
    // Prefer the actual collar's radial maximum, including its flat band.
    const band=p[0]>=a[0]&&p[0]>=b[0];
    const bend=Math.abs((p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]));
    const score=band?1+p[0]:bend;
    if(score>strength){strength=score;collar=i;}
  }
  // The flare into the shaft is the other defining part of the base.
  let shoulder=-1,shoulderBend=-1;
  for(let i=1;i<profile.length-1;i++){
    const a=profile[i-1],p=profile[i],b=profile[i+1];
    if(p[1]<maxY*.1 || p[1]>maxY*.25)continue;
    const bend=Math.abs((p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]));
    if(bend>shoulderBend){shoulderBend=bend;shoulder=i;}
  }
  if(shoulder>=0)kept[shoulder].locked=true;
  kept[collar].locked=true;
  if(collar+1<kept.length-1 && Math.abs(profile[collar+1][0]-profile[collar][0])<.0001)kept[collar+1].locked=true;
  if(collar>1 && Math.abs(profile[collar-1][0]-profile[collar][0])<.0001)kept[collar-1].locked=true;
  let join=-1;
  for(let i=1;i<profile.length-1;i++)if(profile[i][0]===0)join=i;
  if(join>=0){
    let peak=join+1;
    for(let i=join+1;i<profile.length-1;i++)if(profile[i][0]>profile[peak][0] || (profile[i][0]===profile[peak][0] && Math.abs(profile[i][1]-(profile[join][1]+maxY)/2)<Math.abs(profile[peak][1]-(profile[join][1]+maxY)/2)))peak=i;
    kept[peak].locked=true;
  }
  while(kept.length>limit){
    let best=-1,error=Infinity;
    for(let i=1;i<kept.length-1;i++){
      if(kept[i].locked)continue;
      const a=kept[i-1].p,b=kept[i+1].p,dx=b[0]-a[0],dy=b[1]-a[1],length2=dx*dx+dy*dy;let cost=0;
      for(let j=kept[i-1].i+1;j<kept[i+1].i;j++){
        const p=profile[j],t=length2?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length2)):0;
        const weight=p[1]>profile[collar][1]?8:1;
        cost=Math.max(cost,weight*((p[0]-a[0]-dx*t)**2+(p[1]-a[1]-dy*t)**2));
      }
      if(cost<error){error=cost;best=i;}
    }
    if(best<0)throw new Error('Silhouette anchors exceed profile budget');
    kept.splice(best,1);
  }
  return kept.map(x=>x.p.slice());
}
function finishPart(g, shade=1) {
  // One attribute schema, one material, no draw groups in the merged geometry.
  const out=g.index?g.toNonIndexed():g;
  if(out!==g)g.dispose();
  const n=out.attributes.position.count, colours=new Float32Array(n*3).fill(shade);
  out.setAttribute('color',new THREE.BufferAttribute(colours,3));
  if(!out.attributes.uv)out.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));
  out.clearGroups(); return out;
}
function lathe(profile, segments) { return new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(p[0],p[1])),segments); }
// The provided knight path only uses absolute M/L/C/Z. Parsing it here keeps
// the shipped model tied to the design source rather than a traced substitute.
function knightShape(path) {
  const tokens=path.match(/[MLCZ]|-?\d+(?:\.\d+)?/g), shape=new THREE.Shape();let i=0;
  while(i<tokens.length){const op=tokens[i++];
    if(op==='M')shape.moveTo(Number(tokens[i++])*.001,-Number(tokens[i++])*.001);
    else if(op==='L')shape.lineTo(Number(tokens[i++])*.001,-Number(tokens[i++])*.001);
    else if(op==='C')shape.bezierCurveTo(Number(tokens[i++])*.001,-Number(tokens[i++])*.001,Number(tokens[i++])*.001,-Number(tokens[i++])*.001,Number(tokens[i++])*.001,-Number(tokens[i++])*.001);
    else if(op==='Z')shape.closePath();else throw new Error('Unsupported design path');
  }return shape;
}
function strip(points,width,axis='x') {
  const verts=[];
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],u=axis==='x'?[width,0,0]:[0,width,0];
    verts.push(a[0]-u[0],a[1]-u[1],a[2],b[0]-u[0],b[1]-u[1],b[2],b[0]+u[0],b[1]+u[1],b[2],a[0]-u[0],a[1]-u[1],a[2],b[0]+u[0],b[1]+u[1],b[2],a[0]+u[0],a[1]+u[1],a[2]);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.computeVertexNormals();return g;
}
// Horizontal sections retain the authored X silhouette.

function knightWidth(x,y,width){
  const muzzle=1-Math.max(0,Math.min(1,(x+.013)/.0015));
  const ear=Math.max(0,Math.min(1,(y-.06615)/.0015));
  const neck=Math.min(1,.65+.35*Math.max(0,(y-.021)/.02));
  const poll=.0035*Math.max(0,Math.min(1,(y-.052)/.01));
  // Hollow only the back of the neck below the poll. The jaw and ear keep
  // their full width, so their steps remain visible from either seat.
  const nape=.0055*Math.max(0,Math.min(1,(x+.008)/.014))
    *Math.max(0,Math.min(1,(y-.025)/.012,(.063-y)/.012));
  return width*neck-poll-.00385*muzzle-.00385*ear-nape;
}
function knightLoft(shape,tier,height,bevel){const path=shape.getPoints([3,5,8,12][tier]);path.pop();let area=0;for(let i=0;i<path.length;i++){const p=path[i],q=path[(i+1)%path.length];area+=p.x*q.y-q.x*p.y}const edge=path.map((p,i)=>{const a=path[(i+path.length-1)%path.length],b=path[(i+1)%path.length],u=new THREE.Vector2().subVectors(p,a).normalize(),v=new THREE.Vector2().subVectors(b,p).normalize(),n=new THREE.Vector2(u.y+v.y,-u.x-v.x).multiplyScalar(Math.sign(area)).normalize(),dot=Math.abs(n.x*u.y-n.y*u.x);return p.clone().addScaledVector(n,Math.min(bevel*2,bevel/Math.max(.5,dot)))});edge.push(edge[0].clone());const top=Math.max(...edge.map(p=>p.y)),sy=(height-.021)/top,width=.0276*.6075-5e-5;
const levels=(tier===1?[0,21,24,25,27,40,42,46,47,49,50,51,55,56]:[0,6,12,21,24,25,27,34,40,42,46,47,49,50,51,55,56]).map(y=>y*.001);levels.push(Math.min(...edge.map(p=>p.y)),top,(.06615-.021)/sy,(.06765-.021)/sy);for(let i=1;i<edge.length-1;i++)if((edge[i].y-edge[i-1].y)*(edge[i+1].y-edge[i].y)<=0)levels.push(edge[i].y);levels.sort((a,b)=>a-b);
const slices=tier===3?3:1,ys=[];for(let i=0;i<levels.length-1;i++)for(let j=0;j<slices;j++)ys.push(levels[i]+(levels[i+1]-levels[i])*j/slices);ys.push(top);
const verts=[],indices=[];
function cuts(y){const xs=[];for(let i=0;i<edge.length-1;i++){const a=edge[i],b=edge[i+1];if(a.y<=y&&b.y>y||b.y<=y&&a.y>y)xs.push(a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y))}return xs.sort((a,b)=>a-b)}
function ring(lo,hi,y){const xs=[lo,Math.max(lo,Math.min(hi,-.013)),Math.max(lo,Math.min(hi,-.0115)),hi],start=verts.length,Y=.021+y*sy;for(const x of xs)verts.push(new THREE.Vector3(x+.01*y*sy/.054,Y,-knightWidth(x,Y,width)/2));for(let i=xs.length-1;i>=0;i--)verts.push(new THREE.Vector3(xs[i]+.01*y*sy/.054,Y,knightWidth(xs[i],Y,width)/2));return start}for(let i=0;i<ys.length-1;i++){const lo=ys[i],hi=ys[i+1];if(hi-lo<1e-9)continue;const bottom=cuts(lo+1e-10),top=cuts(hi-1e-10);for(let j=0;j<bottom.length;j+=2){const a=ring(bottom[j],bottom[j+1],lo),b=ring(top[j],top[j+1],hi);for(let k=0;k<8;k++){const n=(k+1)%8;indices.push(a+k,b+k,b+n,a+k,b+n,a+n)}}}for(let i=0;i<edge.length-1;i++){const a=edge[i],b=edge[i+1];if(Math.abs(a.y-b.y)>1e-10)continue;const lo=Math.min(a.x,b.x),hi=Math.max(a.x,b.x),r=ring(lo,hi,a.y);for(let k=0;k<3;k++){const tri=[r+k,r+k+1,r+6-k,r+k,r+6-k,r+7-k];if(a.x>b.x)for(let j=0;j<tri.length;j+=3){const t=tri[j+1];tri[j+1]=tri[j+2];tri[j+2]=t}indices.push(...tri)}}const tris=[];for(let i=0;i<indices.length;i+=3){const a=verts[indices[i]],b=verts[indices[i+1]],c=verts[indices[i+2]],ab=new THREE.Vector3().subVectors(b,a),ac=new THREE.Vector3().subVectors(c,a);if(ab.cross(ac).lengthSq()>1e-20)tris.push(indices[i],indices[i+1],indices[i+2])}const g=new THREE.BufferGeometry().setFromPoints(verts);g.setIndex(tris);g.computeVertexNormals();const normals=g.attributes.normal,sums=new Map,keys=[];for(let i=0;i<verts.length;i++){const v=verts[i],key=[Math.round(v.x*1e6),Math.round(v.y*1e6),Math.round(v.z*1e6)].join();keys.push(key);if(!sums.has(key))sums.set(key,new THREE.Vector3);sums.get(key).add(new THREE.Vector3().fromBufferAttribute(normals,i))}for(const n of sums.values())n.normalize();for(let i=0;i<verts.length;i++){const n=sums.get(keys[i]);normals.setXYZ(i,n.x,n.y,n.z)}
function sideAt(x,y){let z=0;for(let i=0;i<tris.length;i+=3){const a=verts[tris[i]],b=verts[tris[i+1]],c=verts[tris[i+2]],d=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(d)<1e-15)continue;const u=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/d,v=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/d;if(Math.min(u,v,1-u-v)>=-1e-6)z=Math.max(z,u*a.z+v*b.z+(1-u-v)*c.z)}return z}return{geometry:g,sy,width,sideAt}}

function makeGeometry(kind,tier) {
  const spec=data.pieces[kind],segments=[12,16,24,32][tier],limit=tier===0?12:tier===1?16:Infinity;
  let profile=decimateProfile(spec.profile,limit);
  if(kind==='r') {
    // The JSON profile's outer wall reaches the merlon top. Lower its rim to
    // 59mm so the four 6mm merlons actually form the designed crenellations.
    profile=profile.map(([r,y])=>[r,y>.059?.059:y]);
  }
  const parts=[finishPart(lathe(profile,segments))];
  if(profile[0][0]>0){const cap=new THREE.CircleGeometry(profile[0][0],segments);cap.rotateX(Math.PI/2);cap.translate(0,profile[0][1],0);parts.push(finishPart(cap));}
  if(kind==='r')for(let i=0;i<4;i++){
    const s=spec.merlons, angle=i*Math.PI/2;
    const g=new THREE.BoxGeometry(...s.size);g.rotateY(angle);g.translate(Math.sin(angle)*s.ring,s.top-s.size[1]/2,Math.cos(angle)*s.ring);parts.push(finishPart(g));
  }
  if(kind==='q')for(let i=0;i<8;i++){
    const s=spec.coronet, angle=i*Math.PI/4;
    const g=new THREE.SphereGeometry(s.r,[4,6,8,10][tier],[3,4,5,6][tier]);g.translate(Math.sin(angle)*s.ringR,s.y,Math.cos(angle)*s.ringR);parts.push(finishPart(g));
  }
  if(kind==='k') {
    parts.push(finishPart(lathe(spec.finial.lathe,segments)));
    // Four thin teardrop petals clasp the bud, tapering to its own top.
    for(let i=0;i<4;i++){
      const g=new THREE.LatheGeometry([new THREE.Vector2(0,.105),new THREE.Vector2(.0049,.107),new THREE.Vector2(.0048,.110),new THREE.Vector2(.002,.1135),new THREE.Vector2(0,.1146)],Math.max(3,segments/8),-.32,.64);
      g.rotateY(i*Math.PI/2);parts.push(finishPart(g,.94));
    }
  }
  if(kind==='n'){
    const e=spec.extrude;
    const headPath=tier===0?e.pathMm:e.pathMm
      .replace('L4 -56L-1 -51','L4 -56L0 -55L-2 -49')
      .replace('C-24 -24 -22 -21 -19 -21L-13 -22','L-24 -25L-22 -21L-14 -21L-14 -24L-9 -24');
    let sy,head=null;
    if(tier===0){
      const g=new THREE.ExtrudeGeometry(knightShape(headPath),{depth:e.depthM,bevelEnabled:true,bevelSize:e.bevelM,bevelThickness:e.bevelM,bevelSegments:[1,1,2,3][tier],curveSegments:[3,5,8,12][tier],steps:1});
      g.computeBoundingBox();sy=(spec.h-.021)/g.boundingBox.max.y;
      g.scale(1,sy,1);g.translate(0,.021,-e.depthM/2);parts.push(finishPart(g));
    }else{head=knightLoft(knightShape(headPath),tier,spec.h,e.bevelM);sy=head.sy;parts.push(finishPart(head.geometry));}
    function paint(g,face,shade){
      if(head){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)+.01*(p.getY(i)-.021)/.054,y=p.getY(i);p.setXYZ(i,x,y,face*(head.sideAt(x,y)+.000025));}g.computeVertexNormals();}
      parts.push(finishPart(g,shade));
    }
    for(const face of [-1,1]){
      const z=face*(e.depthM/2+e.bevelM+.000025);
      const eye=new THREE.CircleGeometry(.00145,tier?12:6);if(face<0)eye.rotateY(Math.PI);
      eye.translate(-.009,.021+.040*sy,z);paint(eye,face,.22);
      const points=[];for(let j=0;j<=6;j++){const t=j/6;points.push([.003+.009*Math.sin(t*Math.PI*.6),.021+(.047-.041*t)*sy,z]);}
      const mane=strip(points,.00042);if(face<0){const a=mane.attributes.position;for(let v=0;v<a.count;v+=3){for(let k=0;k<3;k++){const tmp=a.array[(v+1)*3+k];a.array[(v+1)*3+k]=a.array[(v+2)*3+k];a.array[(v+2)*3+k]=tmp;}}mane.computeVertexNormals();}paint(mane,face,.42);
    }
  }
  if(kind==='b'){
    for(const face of [-1,1]){
      const points=[],steps=tier?10:4;
      for(let i=0;i<=steps;i++){
        const x=-.006+i/steps*.012,y=.071+x*.9;let radius=.011;
        for(let j=1;j<spec.profile.length;j++){const a=spec.profile[j-1],b=spec.profile[j];if(y>=a[1] && y<=b[1] && b[1]>a[1]){radius=a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);break;}}
        // Match the polygonal lathe surface, with a tiny outward paint offset.
        const angle=Math.asin(x/radius), step=Math.PI*2/segments, mid=(Math.floor(angle/step)+.5)*step;
        const radial=radius*Math.cos(step/2)/Math.cos(angle-mid);
        points.push([Math.sin(angle)*radial,y,face*(Math.cos(angle)*radial+.00005)]);
      }
      const groove=strip(points,.00048,'y');if(face<0){const a=groove.attributes.position;for(let v=0;v<a.count;v+=3){for(let k=0;k<3;k++){const t=a.array[(v+1)*3+k];a.array[(v+1)*3+k]=a.array[(v+2)*3+k];a.array[(v+2)*3+k]=t;}}groove.computeVertexNormals();}parts.push(finishPart(groove,.34));
    }
  }
  const merged=mergeGeometries(parts,false);for(const part of parts)part.dispose();
  // Cylindrical-ish UVs in local metres: subtle grain continues vertically.
  const pos=merged.attributes.position, uv=merged.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,(Math.atan2(pos.getX(i),pos.getZ(i))+Math.PI)/(2*Math.PI),pos.getY(i)*22);
  merged.computeBoundingBox();merged.computeBoundingSphere();merged.userData={kind,tier,profilePoints:profile.length};return merged;
}
export function geometriesForTier(tier) {
  tier=Math.max(0,Math.min(3,tier|0));
  if(!CACHE[tier])CACHE[tier]=TYPES.map(kind=>makeGeometry(kind,tier));
  return CACHE[tier];
}
function grainTexture() {
  if(grain)return grain;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#f7f7f7';ctx.fillRect(0,0,256,256);
  // Deterministic hand-authored grain: no photos or external textures.
  for(let x=0;x<256;x+=2){
    const shade=Math.round(201+32*(.5+.5*Math.sin(x*1.71)));ctx.strokeStyle='rgb('+shade+','+shade+','+shade+')';ctx.lineWidth=.35+(Math.sin(x*2.31)+1)*.25;ctx.beginPath();
    for(let y=0;y<=256;y+=4){const xx=x+1.1*Math.sin(y*Math.PI*2/256+x*.09)+.45*Math.sin(y*Math.PI*6/256+x*.13);if(y)ctx.lineTo(xx,y);else ctx.moveTo(xx,y);}ctx.stroke();
  }
  grain=new THREE.CanvasTexture(canvas);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.colorSpace=THREE.SRGBColorSpace;grain.anisotropy=8;grain.name='Phố Cảng · vân gỗ tự vẽ';return grain;
}
export function createPieceSet({tier=2,capacity=32}={}) {
  const geometries=geometriesForTier(tier),texture=grainTexture();
  const material=new THREE.MeshStandardMaterial({map:texture,emissiveMap:texture,vertexColors:true,roughness:.52,metalness:0,emissive:0x000000,emissiveIntensity:0});
  // Per-instance colour identifies the dark side without splitting the six
  // instanced draws. Keep the dark body dark; the stronger, narrow grazing
  // rim separates its edge from dark cells without washing the wood beige.
  // Attenuate the shared grain emissive on dark wood; a small warm response
  // retains the mahogany body instead of crushing it to the tone-mapper floor.
  const nightLight={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.chessNight=nightLight;
    shader.vertexShader='varying float vChessDark;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvChessDark=0.0;\n#ifdef USE_INSTANCING_COLOR\nvChessDark=1.0-step(.15,dot(instanceColor,vec3(.2126,.7152,.0722)));\n#endif');
    shader.fragmentShader='uniform float chessNight; varying float vChessDark;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.0-.4*vChessDark;\nfloat chessRim=smoothstep(.55,.95,1.0-max(dot(normal,normalize(vViewPosition)),0.0));\ntotalEmissiveRadiance+=chessNight*(vChessDark*vec3(.27,.18,.108)*chessRim+(1.0-vChessDark)*vec3(.08,.06,.035));');
  };
  const nightCompile=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    nightCompile(shader);
    if(tier>0){
      shader.vertexShader='varying float vChessHeight;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvChessHeight=position.y;');
      shader.fragmentShader='varying float vChessHeight;\n'+shader.fragmentShader;
      // A small base shadow in the existing pass. Exactly identity in daylight
      // and on dark wood, including the unchanged dark grazing rim.
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nfloat chessBaseShade=1.0-.12*(1.0-vChessDark)*chessNight*(1.0-smoothstep(.004,.032,vChessHeight));\nreflectedLight.directDiffuse*=chessBaseShade;\nreflectedLight.indirectDiffuse*=chessBaseShade;\ntotalEmissiveRadiance*=chessBaseShade;');
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',
      'float chessUp=max(inverseTransformDirection(normal,viewMatrix).y,0.0);\ntotalEmissiveRadiance*=1.0-(1.0-vChessDark)*chessNight*(.6-.6*chessUp);\n#include <lights_fragment_begin>');
  };
  material.customProgramCacheKey=()=> 'chess-night-rim-v5-'+(tier>0?1:0);
  const object3d=new THREE.Group();object3d.name='Bộ cờ vua gỗ';
  const meshes=[],owners=[],free=[],freeCount=new Uint8Array(6).fill(20),dirty=new Uint8Array(6),colourDirty=new Uint8Array(6),reach=new Float64Array(6);
  const slotType=new Int8Array(capacity).fill(-1),slotInstance=new Int16Array(capacity).fill(-1),poses=new Float32Array(capacity*16);
  const dummy=new THREE.Object3D(),zero=new THREE.Matrix4().makeScale(0,0,0),colours=[new THREE.Color(data.woods.light.color),new THREE.Color(data.woods.dark.color)];
  let disposed=false;
  for(let t=0;t<6;t++){
    const mesh=new THREE.InstancedMesh(geometries[t],material,20);mesh.name=TYPES[t];mesh.count=0;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;
    // A cached, conservative sphere supports host raycasts after moves. Never
    // null it per frame: Three would allocate/rebuild it during render sorting.
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(),0);
    reach[t]=geometries[t].boundingSphere.center.length()+geometries[t].boundingSphere.radius;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(60),3);mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    meshes.push(mesh);object3d.add(mesh);owners.push(new Int16Array(20).fill(-1));free.push(new Int16Array(20));for(let i=0;i<20;i++)free[t][i]=19-i;
  }
  const outline=tier>0?createChessOutlines(meshes,nightLight,{darkOnly:tier<3,pixels:tier===1?1.75:1.5}):null;
  if(outline)for(const mesh of outline.meshes)object3d.add(mesh);
  // @frame
  function growBounds(t,x,y,z,scale) { meshes[t].boundingSphere.radius=Math.max(meshes[t].boundingSphere.radius,Math.hypot(x,y,z)+reach[t]*scale); }
  function setKind(slot,kind,side) {
    if(disposed || slot<0 || slot>=capacity)return false;
    const t=TYPE_INDEX[kind];if(t===undefined)return false;
    let index=slotInstance[slot];const old=slotType[slot];
    if(old!==t){
      if(!freeCount[t])return false;
      if(old>=0){meshes[old].setMatrixAt(index,zero);owners[old][index]=-1;free[old][freeCount[old]++]=index;dirty[old]=1;while(meshes[old].count>0 && owners[old][meshes[old].count-1]<0)meshes[old].count--;}
      index=free[t][--freeCount[t]];slotType[slot]=t;slotInstance[slot]=index;owners[t][index]=slot;
      for(let i=0;i<16;i++)meshes[t].instanceMatrix.array[index*16+i]=poses[slot*16+i];
      if(index>=meshes[t].count)meshes[t].count=index+1;dirty[t]=1;
      const o=slot*16,a=poses,s=Math.sqrt(Math.max(a[o]*a[o]+a[o+1]*a[o+1]+a[o+2]*a[o+2],a[o+4]*a[o+4]+a[o+5]*a[o+5]+a[o+6]*a[o+6],a[o+8]*a[o+8]+a[o+9]*a[o+9]+a[o+10]*a[o+10]));
      growBounds(t,a[o+12],a[o+13],a[o+14],s);
    }
    meshes[t].setColorAt(index,colours[side==='dark'||side==='black'?1:0]);colourDirty[t]=1;return true;
  }
  // @frame
  function setPose(slot,x,y,z,rx,ry,rz,scale,visible) {
    const t=slotType[slot];if(disposed || t<0 || t===undefined)return;
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'XYZ');dummy.scale.setScalar(visible?scale:0);dummy.updateMatrix();
    const index=slotInstance[slot];meshes[t].setMatrixAt(index,dummy.matrix);
    for(let i=0;i<16;i++)poses[slot*16+i]=dummy.matrix.elements[i];dirty[t]=1;growBounds(t,x,y,z,visible?Math.abs(scale):0);
  }
  // @frame
  function commit() {
    if(disposed)return;
    for(let t=0;t<6;t++){if(dirty[t]){meshes[t].instanceMatrix.needsUpdate=true;dirty[t]=0;}if(colourDirty[t]){meshes[t].instanceColor.needsUpdate=true;colourDirty[t]=0;}}
    if(outline)outline.sync();
  }
  // @frame
  function baseYaw(kind,side) { return kind==='n'?(side==='dark'||side==='black'?Math.PI/2:-Math.PI/2):0; }
  // @frame
  function heightOf(kind) { return HEIGHTS[TYPE_INDEX[kind]]||0; }
  // @frame
  function radiusOf(kind) { return RADII[TYPE_INDEX[kind]]||0; }
  // @frame
  function setNight(u) { nightLight.value=Math.max(0,Math.min(1,u));material.emissive.setRGB(.34,.26,.18);material.emissiveIntensity=nightLight.value*.15;if(outline)for(let i=0;i<6;i++)outline.meshes[i].visible=nightLight.value>0; }
  function dispose(){if(disposed)return;disposed=true;for(const mesh of meshes)mesh.dispose();if(outline){for(const mesh of outline.meshes)mesh.dispose();outline.material.dispose();}material.dispose();object3d.clear();}
  return {apiVersion:1,object3d,style:'standing',capacity,setKind,setPose,baseYaw,heightOf,radiusOf,commit,setNight,dispose};
}
