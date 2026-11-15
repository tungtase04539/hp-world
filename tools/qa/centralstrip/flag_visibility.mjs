// Raster diagnostic: retain occlusion in the full-world PNG. A red pixel is
// counted only inside an actual projected flag, never in its bounding box.
export function flagVisibility(image, flags, {minPixels=6,minFraction=.2,minRed=45}={}) {
  const {width,height,data}=image;
  const contains=(p,t)=>{
    const cross=(a,b)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
    const s=t.map((a,i)=>cross(a,t[(i+1)%3]));
    return s.every(x=>x>=-1e-7)||s.every(x=>x<=1e-7);
  };
  const rows=flags.map(({id,triangles})=>{
    const mask=new Set();
    for(const t of triangles){
      if(t.some(p=>!p.every(Number.isFinite)))continue;
      const x0=Math.max(0,Math.floor(Math.min(...t.map(p=>p[0])))),x1=Math.min(width-1,Math.ceil(Math.max(...t.map(p=>p[0]))));
      const y0=Math.max(0,Math.floor(Math.min(...t.map(p=>p[1])))),y1=Math.min(height-1,Math.ceil(Math.max(...t.map(p=>p[1]))));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(contains([x+.5,y+.5],t))mask.add(y*width+x);
    }
    let redPixels=0;
    for(const p of mask){const [r,g,b]=data.slice(p*4,p*4+3);if(r>minRed&&r>g*1.35&&r>b*1.2)redPixels++;}
    const fraction=mask.size?redPixels/mask.size:0;
    return {id,projectedPixels:mask.size,redPixels,fraction,visible:redPixels>=minPixels&&fraction>=minFraction};
  });
  return {method:'Red-dominant full-world pixels within projected cloth triangles; diagnostic, not an object-ID first-hit mask',minPixels,minFraction,minRed,visible:rows.filter(r=>r.visible).length,total:rows.length,pass:rows.filter(r=>r.visible).length>=8,flags:rows};
}

// Runs in the browser after publication and world merging. Inspect actual
// world-space triangles, including late worker/cache publication.
export async function projectedFlags(pg) {
  return pg.evaluate(()=>{
    const hp=__hp,T=hp.THREE,frame=hp.world.lmProc?.planned?.trienlam?.frame;
    if(!frame)return [];
    const layout=hp.world.centralstrip?.flags,start=layout?.start??-26.7034862758,end=layout?.end??26.7034862758;
    const red=new T.Color(0xbc242a),flags=Array.from({length:10},(_,id)=>({id,triangles:[]})),diagnostics={namedMeshes:[],colourTriangles:0,heightTriangles:0,start,end};
    hp.scene.updateMatrixWorld(true);
    hp.scene.traverse(m=>{
      if(!m.isMesh||m.isInstancedMesh||!m.geometry)return;
      const P=m.geometry.attributes.position,C=m.geometry.attributes.color,I=m.geometry.index?.array;
      if(/trienlam/.test(m.name))diagnostics.namedMeshes.push({name:m.name,positions:!!P?.array,colours:!!C?.array,vertices:P?.count});
      if(!P?.array||!C?.array||m.geometry.index&&!I)return;
      const sphere=m.geometry.boundingSphere;
      if(sphere){const centre=sphere.center.clone().applyMatrix4(m.matrixWorld);if(Math.hypot(centre.x-frame.ox,centre.z-frame.oz)>sphere.radius+45)return;}
      for(let i=0;i<(I?.length||P.count);i+=3){
        const ids=[0,1,2].map(j=>I?I[i+j]:i+j);
        if(!ids.every(j=>Math.abs(C.getX(j)-red.r)<.004&&Math.abs(C.getY(j)-red.g)<.004&&Math.abs(C.getZ(j)-red.b)<.004))continue;
        diagnostics.colourTriangles++;
        const p=ids.map(j=>new T.Vector3().fromBufferAttribute(P,j).applyMatrix4(m.matrixWorld));
        if(!p.every(p=>Math.hypot(p.x-frame.ox,p.z-frame.oz)<40&&p.y>frame.y0+10.7))continue;
        diagnostics.heightTriangles++;
        const local=p.map(p=>(p.x-frame.ox)*Math.cos(frame.th)-(p.z-frame.oz)*Math.sin(frame.th));
        const id=Math.round((Math.min(...local)-start)/(end-start)*9);
        if(id<0||id>9)continue;
        const q=p.map(p=>p.project(hp._aerialCam||hp.camera));
        if(q.some(p=>p.z< -1||p.z>1))continue;
        flags[id].triangles.push(q.map(p=>[(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]));
      }
    });
    flags[0].diagnostics=diagnostics;return flags;
  });
}

export async function installFlagCapture(pg) {
  // Same read-only CPU-retention probe as OPSQ: the uploaded buffers and all
  // render submissions stay unchanged. These runs make no performance claim.
  await pg.route('**/js/citygen.js',async route=>{
    const response=await route.fetch(),source=await response.text(),anchor='const freeArr = function () { this.array = null; };';
    if(!source.includes(anchor))throw Error('flag capture CPU-retention anchor missing');
    await route.fulfill({response,body:source.replace(anchor,'const freeArr = function () {};')});
  });
}
