// Runs before freezeStatic releases CPU buffers; preserves object provenance.
export function scanGeometry(scene) {
  const rows=[],seen=new Set();
  scene.updateMatrixWorld(true);
  scene.traverse(o=>{
    if(!o.isMesh||seen.has(o.geometry))return;
    seen.add(o.geometry);
    const g=o.geometry,p=g?.attributes.position,uv=g?.attributes.uv;
    if(!p?.array)return;
    let source='';for(let q=o;q;q=q.parent)source ||= q.userData.placementSource||'';
    const row=(type,detail)=>rows.push({type,object:o.name,source,detail,x:o.matrixWorld.elements[12],z:o.matrixWorld.elements[14]});
    for(const [name,a] of Object.entries(g.attributes))if(a.array)for(let i=0;i<a.array.length;i++)if(!Number.isFinite(a.array[i])){row('NaN-attribute',{name,index:i});break;}
    if(!uv?.array||!/pav|tile|sidewalk|plaza|lake|walk/i.test(o.name))return;
    const idx=g.index,n=idx?idx.count:p.count;let collapsed=0,stretched=0,triangles=0;const samples=[];
    for(let k=0;k+2<n;k+=3){
      const ids=[0,1,2].map(j=>idx?idx.getX(k+j):k+j),v=ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i)]),u=ids.map(i=>[uv.getX(i),uv.getY(i)]);
      const ab=v[1].map((x,j)=>x-v[0][j]),ac=v[2].map((x,j)=>x-v[0][j]);
      const area=Math.hypot(ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]);
      if(area<.01)continue;triangles++;
      const ua=Math.abs((u[1][0]-u[0][0])*(u[2][1]-u[0][1])-(u[1][1]-u[0][1])*(u[2][0]-u[0][0]));
      if(ua<1e-9)collapsed++;
      const scales=[0,1,2].map(j=>{const t=(j+1)%3;return Math.hypot(...v[j].map((x,i)=>x-v[t][i]))/Math.max(1e-8,Math.hypot(u[j][0]-u[t][0],u[j][1]-u[t][1]));});
      const ratio=Math.max(...scales)/Math.min(...scales);
      if(ratio>30)stretched++;
      if((ua<1e-9||ratio>30)&&samples.length<8) samples.push({triangle:k/3,vertices:v,uv:u,ratio});
    }
    if(collapsed||stretched)row('UV-degenerate-or-stretched',{triangles,collapsed,stretched,samples,review:true});
  });
  return rows;
}
