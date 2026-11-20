// Count algorithmic work independently of machine load, plus exact shoreline values.
import {createHash} from 'node:crypto';
export async function sampleWork(T,strip,terrain){
  const g=new T.PlaneGeometry(24,16,24,16).rotateX(-Math.PI/2).translate(60,2,60);
  const plan={parcels:[[[-1,-1],[1,-1],[1,1],[-1,1]]],exclusions:[],bounds:[-2,-2,2,2]};
  const subtract=T.Vector3.prototype.subVectors;
  let subtractions=0;
  T.Vector3.prototype.subVectors=function(a,b){subtractions++;return subtract.call(this,a,b);};
  try{const r=strip.partitionStripSurface(g,plan);r.inside.dispose();r.outside.dispose();}
  finally{T.Vector3.prototype.subVectors=subtract;g.dispose();}
  const coords=[];
  for(let x=-2000;x<=2000;x+=41)for(let z=-2000;z<=2000;z+=43)coords.push([x,z]);
  for(const {pts,holes=[]} of terrain.WATER_ALL){
    for(const ring of [pts,...holes]) for(const [x,z] of ring){
      coords.push([x,z],[x-1e-9,z+1e-9],[x+1e-9,z-1e-9]);
    }
  }
  const values=new Float64Array(coords.length*3);
  const has=Set.prototype.has;
  let lookups=0,i=0;
  Set.prototype.has=function(k){lookups++;return has.call(this,k);};
  try{
    for(const [x,z] of coords){
      values[i++]=terrain.waterSD(x,z);
      values[i++]=terrain.fullLakeSD(x,z);
      values[i++]=terrain.groundHeight(x,z);
    }
  }finally{Set.prototype.has=has;}
  return {subtractions,lookups,samples:coords.length,sha256:createHash('sha256').update(Buffer.from(values.buffer)).digest('hex')};
}
