import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))):x);
export const read=p=>JSON.parse(fs.readFileSync(p));
export const r0=()=>Object.fromEntries(['roads','graph','features','water'].map(k=>[k,JSON.parse(gunzipSync(fs.readFileSync('tools/data/ring/'+k+'.json.gz')))]));
export const elevated=e=>e.br==='viaduct'||e.br==='yes'&&(e.layer??0)>=2;
export const dense=P=>{const out=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3));for(let j=0;j<n;j++)out.push(a.map((v,k)=>v+(b[k]-v)*j/n));}if(P.length)out.push([...P.at(-1)]);return out;};
export function crossing(a,b,c,d){const u=b.map((v,i)=>v-a[i]),v=d.map((q,i)=>q-c[i]),det=u[0]*v[1]-u[1]*v[0];if(Math.abs(det)<1e-9)return null;const w=c.map((q,i)=>q-a[i]),t=(w[0]*v[1]-w[1]*v[0])/det,s=(w[0]*u[1]-w[1]*u[0])/det;return t>=-1e-8&&t<=1+1e-8&&s>=-1e-8&&s<=1+1e-8?{t:Math.max(0,Math.min(1,t)),s,p:a.map((q,i)=>q+t*u[i])}:null;}
export const box=key=>{const[x,z]=key.split(',').map(Number);return [x*450,z*450,(x+1)*450,(z+1)*450];};
export const inside=(p,b)=>p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3];
export function footprintTouches(e,key){const b=box(key),c='pstrwh'.includes(e.c)&&e.c.length===1?e.c:e.c?.startsWith('h')?'h':'r',half=({p:13,s:10,t:8,r:5.5,w:3.5,h:3})[c]/2;
  const square=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]];
  for(let i=1;i<e.pts.length;i++){const a=e.pts[i-1],z=e.pts[i],dx=z[0]-a[0],dz=z[1]-a[1],len=Math.hypot(dx,dz);if(!len)continue;const nx=-dz/len*half,nz=dx/len*half,ux=dx/len*.001,uz=dz/len*.001,P=[[a[0]+nx-ux,a[1]+nz-uz],[z[0]+nx+ux,z[1]+nz+uz],[z[0]-nx+ux,z[1]-nz+uz],[a[0]-nx-ux,a[1]-nz-uz]];
    const axes=[[1,0],[0,1],[dx/len,dz/len],[-dz/len,dx/len]];
    if(axes.every(([x,z])=>{const A=P.map(p=>p[0]*x+p[1]*z),B=square.map(p=>p[0]*x+p[1]*z);return Math.max(...A)>=Math.min(...B)&&Math.max(...B)>=Math.min(...A);}))return true;
  }return false;
}
export const affected=(data,sectors)=>sectors.filter(s=>s.world!=='out'&&data.graph.edges.some(e=>elevated(e)&&footprintTouches(e,s.key))).map(s=>s.key);
export const unpack=g=>Object.fromEntries(Object.entries(g).map(([k,a])=>{const b=Buffer.from(a.data,'base64');return [k,new globalThis[a.type](b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))];}));
