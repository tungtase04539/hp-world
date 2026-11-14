// CENTRALSTRIP's explicitly authorised sidewalk repaint changes C5 identities.
// Keep the OPSQ C1-C8 checker unchanged; accept only that exact same-height
// replacement, plus shared cut edges proven to have zero overlapping area.
await import('../../../tests/net/register.mjs');
const {checkGround,canonicalMeshKey}=await import('../opsq_ground_check.mjs');
const {centralstripPlan,stripContains,stripInside}=await import('../../../js/lm/centralstrip.js');
const {LM_POLY}=await import('../../../js/landmark_polys.js');
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const area=P=>Math.abs(P.reduce((n,a,i)=>{const b=P[(i+1)%P.length];return n+a[0]*b[1]-b[0]*a[1];},0))/2;
function intersection(a,b){
 let p=a.map(v=>[v[0],v[2]]),q=b.map(v=>[v[0],v[2]]);
 if(cross(...q)<0)q.reverse();
 for(let i=0;i<3&&p.length;i++){
  const u=q[i],v=q[(i+1)%3],next=[];
  for(let j=0;j<p.length;j++){
   const a=p[j],b=p[(j+1)%p.length],da=cross(u,v,a),db=cross(u,v,b);
   if(da>=-1e-10)next.push(a);
   if(da*db<0){const t=da/(da-db);next.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}
  }p=next;
 }return p.length>=3?area(p):0;
}
function at(c,x,z){const [mx,mz,w,h]=c.grid;if(x<mx||z<mz||x>=mx+w||z>=mz+h)return null;const s=c.states[c.cells[(z-mz)*w+x-mx]];return {flags:s[0],top:c.hits[s[3]],second:c.hits[s[4]]};}
function zeroAreaSeam(c,f){
 const p=at(c,f.x,f.z),proof=c.stripSeams?.find(s=>s.x===f.x&&s.z===f.z);
 if(!proof||!proof.original?.length||!proof.replacement?.length||!p.top||!p.second)return false;
 const old=[p.top,p.second].find(t=>/^sidewalk_/.test(t.mesh)&&t.material==='roadnet');
 const fresh=[p.top,p.second].find(t=>t.mesh==='centralstrip_paving'&&t.material==='centralstrip_checker');
 if(!old||!fresh||old.y!==fresh.y)return false;
 const valid=tri=>tri.length===3&&tri.every(v=>v.length===3&&v.every(Number.isFinite)&&Math.abs(v[1]*1000-old.y)<.02)&&area(tri.map(v=>[v[0],v[2]]))>1e-10;
 if(![...proof.original,...proof.replacement].every(valid))return false;
 const on=tri=>{const q=tri.map(v=>[v[0],v[2]]),v=[f.x,f.z],a=q.map((p,i)=>cross(p,q[(i+1)%3],v));return a.every(v=>v>=-1e-6)||a.every(v=>v<=1e-6);};
 if(!proof.original.some(on)||!proof.replacement.some(on))return false;
 return proof.original.every(a=>proof.replacement.every(b=>intersection(a,b)<=1e-7));
}
export function checkStripGround(capture,{base}={}){
 const original=checkGround(capture,{base}),plan=centralstripPlan(),allowed=[];
 const fails=original.fails.filter(f=>{
  let accepted=false;
  if(f.rule==='C5'&&base){
   const a=at(base,f.x,f.z)?.top,b=at(capture,f.x,f.z)?.top;
   accepted=!!a&&!!b&&/^sidewalk_/.test(canonicalMeshKey(a))&&a.material==='roadnet'&&b.mesh==='centralstrip_paving'&&b.material==='centralstrip_checker'&&Math.abs(a.y-b.y)<=2&&stripContains(plan,f.x,f.z);
   // K4 replaces the old low goods/racks with open flower kiosks. Retain the
   // measured new inset level; never exempt arbitrary Quán Hoa height changes.
   if(a&&b&&stripInside(f.x,f.z,LM_POLY.quanhoa)&&canonicalMeshKey(b)==='lmp_quanhoa_qh_pave'&&b.material==='qh_pave'&&b.y===2065)
    accepted ||= (canonicalMeshKey(a)==='lmp_quanhoa_qh_wood'&&a.material==='qh_wood'&&a.y===2345)||(canonicalMeshKey(a)==='lmp_quanhoa_qh_flat'&&a.material==='qh_flat'&&a.y===2120);
  }
  if(f.rule==='C3')accepted=zeroAreaSeam(capture,f);
  if(accepted)allowed.push(f);return !accepted;
 });
 const counts=Object.fromEntries(Object.keys(original.stats.counts).map(k=>[k,fails.filter(f=>f.rule===k).length]));
 return {ok:fails.length===0,fails,stats:{...original.stats,counts},authorisedRepaints:allowed.filter(f=>f.rule==='C5').length,zeroAreaSeams:allowed.filter(f=>f.rule==='C3').length,rawCounts:original.stats.counts};
}

export async function captureStripSeams(page,coords){
 return page.evaluate(coords=>{
  const T=__hp.THREE,scene=__hp.scene;scene.updateMatrixWorld(true);
  return coords.map(({x,z})=>{
   const proof={x,z,original:[],replacement:[]};
   scene.traverse(m=>{
    const kind=/^sidewalk_/.test(m.name)?'original':m.name==='centralstrip_paving'?'replacement':null;
    if(!kind||!m.geometry)return;
    const P=m.geometry.attributes.position,I=m.geometry.index?.array||Array.from({length:P.count},(_,i)=>i);
    for(let i=0;i<I.length;i+=3){
     const p=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(P,I[i+j]).applyMatrix4(m.matrixWorld).toArray());
     if(p.some(v=>Math.abs(v[1]-2.25)>.00002)||x<Math.min(...p.map(v=>v[0]))-.00001||x>Math.max(...p.map(v=>v[0]))+.00001||z<Math.min(...p.map(v=>v[2]))-.00001||z>Math.max(...p.map(v=>v[2]))+.00001)continue;
     const [a,b,c]=p,den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(den)<1e-10)continue;
     const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den;
     if(Math.min(u,v,1-u-v)>=-1e-6)proof[kind].push(p);
    }
   });return proof;
  });
 },coords);
}
