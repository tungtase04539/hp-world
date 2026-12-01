import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
const out=path.resolve('jobs-out/GBG2'),results=[];
for(const mode of ['uncapped','vsync'])for(const tier of [3,1]){
 const dir=path.join(out,'planner-t'+tier+'-'+mode),file=path.join(dir,'planner.cpuprofile.json.gz');
 if(!fs.existsSync(file))continue;
 const p=JSON.parse(gunzipSync(fs.readFileSync(file))),nodes=new Map(p.nodes.map(n=>[n.id,n])),parents=new Map(),self=new Map(),inclusive=new Map();
 for(const n of p.nodes)for(const child of n.children??[])parents.set(child,n.id);
 for(let i=0;i<(p.samples?.length??0);i++){
  const id=p.samples[i],ms=(p.timeDeltas?.[i]??0)/1000;self.set(id,(self.get(id)??0)+ms);
  for(let n=id;n;n=parents.get(n))inclusive.set(n,(inclusive.get(n)??0)+ms);
 }
 const describe=([id,ms])=>{const n=nodes.get(id);return {id,ms,function:n.callFrame.functionName,url:n.callFrame.url,line:n.callFrame.lineNumber+1};};
 const top=map=>[...map].sort((a,b)=>b[1]-a[1]).slice(0,30).map(describe);
 const result={tier,mode,scope:'whole boot and planner diagnostic; sample attribution, not isolated pass CPU or acceptance timing',
  durationMs:(p.endTime-p.startTime)/1000,samples:p.samples.length,self:top(self),inclusive:top(inclusive)};
 const traceFile=path.join(dir,'planner.trace.json.gz');
 if(fs.existsSync(traceFile)){
  const trace=JSON.parse(gunzipSync(fs.readFileSync(traceFile))),groups=new Map();
  for(const e of trace.traceEvents??[])if(/GC|Scaveng|MarkCompact/i.test(e.name)){
   const key=e.name+'|'+e.ph,row=groups.get(key)??{name:e.name,phase:e.ph,count:0,durationUs:0};
   row.count++;row.durationUs+=e.dur??0;groups.set(key,row);
  }
  result.gcEvents=[...groups.values()].sort((a,b)=>b.durationUs-a.durationUs);
  result.gcNote='Trace categories can nest/overlap; duration sums are per event name, not total GC time or proof of slice causation.';
 }
 results.push(result);
}
fs.writeFileSync(path.join(out,'profile-analysis.json'),JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify(results.map(r=>({tier:r.tier,mode:r.mode,durationMs:r.durationMs,top:r.self.slice(0,5)}))));
