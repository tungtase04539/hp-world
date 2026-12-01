// Independent payload oracle. Only copied road vertices survive a tile visit;
// no generator placement predicates or file-system state participate here.
const CELL=16;
const SAMPLE_LIMIT=8;

function unpack(attribute){
  const bytes=Uint8Array.from(Buffer.from(attribute.data,'base64'));
  return new globalThis[attribute.type](bytes.buffer);
}

function horizontalTriangles(encoded,curbsOnly,visit){
  const position=unpack(encoded.position),index=unpack(encoded.index);
  const aFac=curbsOnly?unpack(encoded.aFac):null;
  for(let k=0;k<index.length;k+=3){
    const ids=Array.from(index.slice(k,k+3));
    const v=ids.map(i=>Array.from(position.slice(i*3,i*3+3)));
    const [a,b,c]=v;
    const nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);
    const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
    const nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    if(Math.abs(ny)/Math.hypot(nx,ny,nz)<.95)continue;
    if(curbsOnly&&aFac[ids[0]*4+2]!==6)continue;
    visit(v,k/3);
  }
}

function height(v,x,z){
  const [a,b,c]=v,d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
  if(Math.abs(d)<1e-10)return null;
  const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d;
  const w=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;
  return u>=-1e-7&&w>=-1e-7&&u+w<=1+1e-7?u*a[1]+w*b[1]+(1-u-w)*c[1]:null;
}

/**
 * Synchronously read every manifest row twice, in order. readTile(row) must
 * return one decoded JSON tile without caching it. The first pass builds the
 * road index; the second checks each tile's props and horizontal curb caps.
 * Samples follow manifest order, props before curbs within each tile, and
 * contain copied coordinates only. checked.tiles counts the complete inventory
 * once, rather than counting both reads of each row.
 */
export function auditCityxPlacement({manifest,readTile}){
  const cells=new Map();
  function indexRoads(tile){
    for(const [kind,encoded] of Object.entries(tile.meshes)){
      if(kind!=='roads'&&kind!=='roadsBand')continue;
      horizontalTriangles(encoded,false,v=>{
        const r={v,band:kind==='roadsBand'};
        for(let x=Math.floor(Math.min(...v.map(p=>p[0]))/CELL);x<=Math.floor(Math.max(...v.map(p=>p[0]))/CELL);x++)
          for(let z=Math.floor(Math.min(...v.map(p=>p[2]))/CELL);z<=Math.floor(Math.max(...v.map(p=>p[2]))/CELL);z++){
            const key=`${x},${z}`;
            if(!cells.has(key))cells.set(key,[]);
            cells.get(key).push(r);
          }
      });
    }
  }
  function roadAt(x,z){
    for(const r of cells.get(`${Math.floor(x/CELL)},${Math.floor(z/CELL)}`)||[]){
      if(r.band?Math.hypot(x,z)>manifest.roadAudit.roadSeam:Math.hypot(x,z)<=manifest.roadAudit.roadSeam)continue;
      if(height(r.v,x,z)!==null)return true;
    }
    return false;
  }
  for(const row of manifest.tiles){
    let tile=readTile(row);
    try{indexRoads(tile);}finally{tile=null;}
  }

  const checked={tiles:0,props:0,curbs:0},violations={props:0,curbs:0},samples=[];
  function record(kind,row,index,x,z){
    violations[kind==='prop'?'props':'curbs']++;
    if(samples.length<SAMPLE_LIMIT)samples.push({kind,tile:row.key,index,point:[x,z]});
  }
  function checkTile(tile,row){
    for(let i=0;i<tile.props.length;i++){
      const p=tile.props[i];
      checked.props++;
      if(roadAt(p[0],p[1]))record('prop',row,i,p[0],p[1]);
    }
    if(tile.meshes.ground)horizontalTriangles(tile.meshes.ground,true,(v,index)=>{
      checked.curbs++;
      // Preserve all three corners and the centroid, including cross-tile hits.
      const points=[...v,[0,1,2].map(i=>v.reduce((sum,p)=>sum+p[i],0)/3)];
      const hit=points.find(p=>roadAt(p[0],p[2]));
      if(hit)record('curb',row,index,hit[0],hit[2]);
    });
    checked.tiles++;
  }
  for(const row of manifest.tiles){
    let tile=readTile(row);
    try{checkTile(tile,row);}finally{tile=null;}
  }
  return {violations,samples,checked};
}
