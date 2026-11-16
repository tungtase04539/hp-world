await import('../../../tests/net/register.mjs');
const {buildLayout}=await import('../nqcampus/layout_probe.mjs');
const {drumPose,r1Frame,r1UV}=await import('../../../js/lm/thptnq_r1_pose.js');
const fs=await import('node:fs');
const b=await buildLayout(),pose=drumPose(b.info.campus),f=r1Frame(b.info.campus.elements.D8),rows=[];
for(const feature of b.info.campus.features.filter(f=>f.id==='R1'||/^S9_(lower|upper|shell)$/.test(f.id))){
  const row={id:feature.id,triangles:0,opposed:0,minGeometricDot:1,head:0,headInward:0,barrel:0,barrelInward:0,risers:0,riserInward:0};
  for(const r of feature.ranges){const buf=b.buffers.get(r.key);for(let j=r.start;j<r.start+r.count;j+=3){
    const ids=buf.i.slice(j,j+3),P=ids.map(i=>new b.T.Vector3(...buf.p.slice(i*3,i*3+3))),normal=P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).normalize();row.triangles++;
    const centre=P.reduce((s,p)=>s.add(p),new b.T.Vector3()).multiplyScalar(1/3),uv=r1UV(f,[centre.x,centre.z]),height=centre.y-b.k.F.y0-pose.axisY;
    for(const i of ids){const n=new b.T.Vector3(...buf.n.slice(i*3,i*3+3)),d=n.dot(normal);row.minGeometricDot=Math.min(row.minGeometricDot,d);if(d<0)row.opposed++;}
    if(feature.id==='R1'&&r.key.startsWith('sign_')&&Math.abs(Math.abs(uv[1]-pose.local.n)-(.44-.002))<1e-6){row.head++;if(normal.dot(new b.T.Vector3(pose.axis[0],0,pose.axis[1]))*(uv[1]-pose.local.n)<0)row.headInward++;}
    if(feature.id==='R1'&&r.key.startsWith('flat')&&height>-.3){row.barrel++;if(normal.dot(new b.T.Vector3((uv[0]-pose.local.u)*f.u[0],height,(uv[0]-pose.local.u)*f.u[1]))<0)row.barrelInward++;}
    if(feature.id!=='R1'&&feature.id!=='S9_shell'&&Math.abs(normal.y)<.01){row.risers++;const sign=feature.id==='S9_lower'?-1:1;if(normal.dot(new b.T.Vector3(...[f.n[0],0,f.n[1]]))*sign<.99)row.riserInward++;}
  }}rows.push(row);
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(rows,null,2)+'\n');console.log(JSON.stringify(rows));
