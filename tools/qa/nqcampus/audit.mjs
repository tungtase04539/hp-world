await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');
const path=await import('node:path');
const {createHash}=await import('node:crypto');
const probe=await import('./probe.mjs');
const E=path.resolve(process.argv[2]);
const built=await probe.buildTarget(),tier=built.k.tier;
const base=JSON.parse(fs.readFileSync(path.join(E,`base-T${tier}.json`)));
const featureRanges=built.info.campus.features.flatMap(f=>f.ranges.map(r=>({...r,id:f.id})));
const rows=(buffers,current)=>buffers.flatMap(([key,b])=>{
  const out=[];
  for(let j=0;j<b.i.length;j+=3){
    const ids=b.i.slice(j,j+3),p=ids.map(i=>b.p.slice(i*3,i*3+3)),n=ids.map(i=>b.n.slice(i*3,i*3+3));
    const attrs=ids.map((i,k)=>[...p[k].map(v=>Math.round(v*1000)),...n[k].map(v=>Math.round(v*1e6)),...b.c.slice(i*3,i*3+3).map(v=>Math.round(v*1e6)),...b.u.slice(i*2,i*2+2).map((v,k)=>Math.round((current&&key.startsWith('sign_thptnq|')&&k===1&&v>=2/3-1e-8?3*v-2:v)*1e5))].join(','));
    const centre=p[0].map((_,k)=>p.reduce((s,q)=>s+q[k],0)/3),N=built.site.toSide(centre[0],centre[2]),Ee=built.site.toSide(centre[0],centre[2],'E');
    const material=key.split('|')[0],normal=n[0],ns=built.site.SIDES.N,es=built.site.SIDES.E;
    const northFront=N.v<1.6&&N.u>=0&&N.u<=ns.L&&-(normal[0]*ns.n[0]+normal[2]*ns.n[1])>.45;
    const cornerBack=N.u<15.2&&N.v>12.5&&Ee.u<16.1;
    const eastFront=!cornerBack&&Ee.v<8.7&&Ee.u>=0&&Ee.u<=es.L&&-(normal[0]*es.n[0]+normal[2]*es.n[1])>.45;
    const roof=material==='tileFR'&&((N.v<7.05&&N.u>=0&&N.u<=64.6)||(Ee.v<8.7&&Ee.u>=0&&Ee.u<=es.L));
    const leaf=N.u>16.3&&N.u<19.7&&N.v>0&&N.v<1.7&&centre[1]-built.k.F.y0<3.7&&(material==='flat'||material==='sign_thptnq');
    out.push({key,j,p,n,centre,N,E:Ee,signature:key+'|'+attrs.sort().join('|'),protected:(northFront||eastFront||roof)&&!leaf,roof,leaf,owner:current?featureRanges.find(r=>r.key===key&&j>=r.start&&j<r.start+r.count)?.id:null});
  }return out;
});
const before=rows(base.buffers.map(b=>[b.key,b]),false),after=rows([...built.buffers],true);
const signatures=new Set(after.map(t=>t.signature)),protectedRows=before.filter(t=>t.protected),missing=protectedRows.filter(t=>!signatures.has(t.signature));
const matches=new Map(after.map(t=>[t.signature,t]));
const roofRows=protectedRows.filter(t=>t.roof);
const roofDrift=Math.max(0,...roofRows.filter(t=>matches.has(t.signature)).flatMap(t=>t.p.map(p=>Math.min(...matches.get(t.signature).p.map(q=>Math.hypot(...q.map((v,i)=>v-p[i])))))));
const geom=t=>t.p.map(p=>p.map(v=>Math.round(v*1000)).join(',')).sort().join('|');
const old=new Set(after.filter(t=>!t.owner).map(geom));
const duplicate=after.filter(t=>t.owner&&old.has(geom(t)));
function plane(t){
  const a=t.p[1].map((v,i)=>v-t.p[0][i]),b=t.p[2].map((v,i)=>v-t.p[0][i]),n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=Math.hypot(...n);
  if(len<1e-10)return null;
  const axis=n.reduce((k,v,i)=>Math.abs(v)>Math.abs(n[k])?i:k,0),sg=n[axis]<0?-1:1,nn=n.map(v=>v/len*sg),d=nn.reduce((s,v,i)=>s+v*t.p[0][i],0),axes=[0,1,2].filter(i=>i!==axis),p=t.p.map(q=>axes.map(i=>q[i]));
  return {key:nn.map(v=>Math.round(v*1e4)).join(',')+','+Math.round(d*1000),p,box:[0,1].map(i=>[Math.min(...p.map(q=>q[i])),Math.max(...p.map(q=>q[i]))])};
}
function overlap(a,b){
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const sign=cross(...b)<0?-1:1;let poly=a;
  for(let i=0;i<3;i++){
    const x=b[i],y=b[(i+1)%3],out=[];
    for(let j=0;j<poly.length;j++){
      const c=poly[j],d=poly[(j+1)%poly.length],dc=sign*cross(x,y,c),dd=sign*cross(x,y,d);
      if(dc>=-1e-9)out.push(c);
      if((dc>1e-9&&dd< -1e-9)||(dc< -1e-9&&dd>1e-9)){const t=dc/(dc-dd);out.push(c.map((v,k)=>v+t*(d[k]-v)));}
    }poly=out;if(poly.length<3)return 0;
  }
  return Math.abs(poly.reduce((s,p,i)=>s+p[0]*poly[(i+1)%poly.length][1]-p[1]*poly[(i+1)%poly.length][0],0))/2;
}
const planes=new Map(),coplanar=[];
for(const t of after.filter(t=>!t.owner)){const p=plane(t);if(p){const list=planes.get(p.key)||[];list.push({t,...p});planes.set(p.key,list);}}
for(const t of after.filter(t=>t.owner)){
  const p=plane(t);if(!p)continue;
  for(const q of planes.get(p.key)||[]){
    if(p.box.some((r,i)=>r[1]<=q.box[i][0]+1e-7||q.box[i][1]<=r[0]+1e-7))continue;
    const area=overlap(p.p,q.p);if(area>1e-5)coplanar.push({feature:t.owner,newIndex:t.j,oldMaterial:q.t.key,oldIndex:q.t.j,projectedArea:area});
  }
}
const hash=ts=>createHash('sha256').update(ts.map(t=>t.signature).sort().join('\n')).digest('hex');
const detail=t=>({material:t.key,index:t.j,centre:t.centre,N:t.N,E:t.E,roof:t.roof,owner:t.owner});
const result={tier,quantizationMetres:.001,protectedDefinition:'Outward N/E facade normals in the street envelope, excluding the inventoried inward corner back, plus their tile roof faces; opened side-gate leaves (old curved top <=3.7m) excluded explicitly. Full buffers retained for audit.',signatureAttributes:'Material/band key, position, normal, vertex colour and original-atlas UV. This does not compare every Three.js material property: louvre side changes from DoubleSide to FrontSide and is disclosed separately.',protectedTriangles:protectedRows.length,protectedRoofTriangles:roofRows.length,maximumProtectedRoofDriftMetres:roofDrift,matched:protectedRows.length-missing.length,missing:missing.map(detail),baseSignature:hash(protectedRows),matchedSignature:hash(protectedRows.filter(t=>signatures.has(t.signature))),exactOldNewDuplicates:duplicate.map(detail),coplanarOldNewOverlaps:coplanar,school:probe.summary(built),access:probe.accessGate(built),support:await probe.supportGate(built),plants:await probe.installedInventory(built)};
fs.writeFileSync(path.join(E,`geometry-audit-T${tier}.json`),JSON.stringify(result,null,2)+'\n');
fs.writeFileSync(path.join(E,`final-T${tier}.json`),JSON.stringify({info:built.info,frame:built.k.F,buffers:[...built.buffers].map(([key,b])=>({key,...b})),solids:built.pend.solids,colliders:built.pend.colliders,plants:built.pend.plants,terraces:built.pend.terraces}));
console.log('NQCAMPUS_AUDIT '+JSON.stringify({tier,protected:result.protectedTriangles,missing:missing.length,oldNewDuplicates:duplicate.length,coplanarOldNewOverlaps:coplanar.length,installedTotal:result.plants.installedTotal}));
if(missing.length||duplicate.length||coplanar.length||roofDrift>.01)process.exitCode=1;
