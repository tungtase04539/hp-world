import fs from 'node:fs';import {realNetwork} from './network.mjs';import {candidates,roadTriangles} from './mount_candidates.mjs';
const {net,m}=await realNetwork(process.cwd()),cs=candidates(net,m.BRIDGE_WAYS),ts=roadTriangles(net),rows=[];
for(const side of [-1,1]){
 const a=cs.find(p=>p.side===side&&p.along===-1.5),b=cs.find(p=>p.side===side&&p.along===1.5),intervals=[];
 for(const tri of ts){const [A,B,C]=tri,d=(B[2]-C[2])*(A[0]-C[0])+(C[0]-B[0])*(A[2]-C[2]);if(Math.abs(d)<1e-9)continue;
 const bary=p=>{const u=((B[2]-C[2])*(p.x-C[0])+(C[0]-B[0])*(p.z-C[2]))/d,v=((C[2]-A[2])*(p.x-C[0])+(A[0]-C[0])*(p.z-C[2]))/d;return [u,v,1-u-v];},aa=bary(a),bb=bary(b);let lo=0,hi=1;
 for(let i=0;i<3;i++){const delta=bb[i]-aa[i];if(Math.abs(delta)<1e-12){if(aa[i]<0)hi=-1;}else if(delta>0)lo=Math.max(lo,-aa[i]/delta);else hi=Math.min(hi,-aa[i]/delta);}
 if(lo<=hi)intervals.push([lo,hi]);
 }
 intervals.sort((a,b)=>a[0]-b[0]);const merged=[];for(const p of intervals){const last=merged.at(-1);if(last&&p[0]<=last[1]+1e-9)last[1]=Math.max(last[1],p[1]);else merged.push(p.slice());}
 rows.push({side,from:[a.x,a.z],to:[b.x,b.z],intervals:merged.map(([a,b])=>[a*3-1.5,b*3-1.5]),fullyOnRoad:merged.length===1&&merged[0][0]<=0&&merged[0][1]>=1});
}
fs.writeFileSync('/work/evidence/e15/mount_static_interval.json',JSON.stringify({rule:'Exact barycentric clipping of the full continuous parapet anchor interval against the generated road triangles',rows},null,2));console.log(JSON.stringify(rows));
