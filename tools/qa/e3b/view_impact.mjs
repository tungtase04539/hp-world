// Đo phụ thuộc thật gen_view_evidence → rbGrid. Bỏ từng nhóm nhà chỉ trong RAM để tìm nguồn drift.
// Không dùng kết quả giả lập để phát hành: sau đó chuỗi đầy đủ phải sinh lại đúng byte.
import fs from 'node:fs';
import { rbData } from '../../../js/rbdata.js';
import { centroid } from '../../bgeom.mjs';
import { sha,writeJSON } from './rb_table.mjs';
const D=rbData(),candidates=JSON.parse(fs.readFileSync(new URL('../../../tests/e3b_hd_candidates.json',import.meta.url)));
const matches=candidates.filter(c=>c.status==='restore').map(c=>{
  let index=-1,best=3;for(let b=0;b<D.nB;b++){const p=[];for(let v=D.vStart[b];v<D.vStart[b+1];v++)p.push([D.x[v],D.z[v]]);const cc=centroid(p),d=Math.hypot(cc[0]-c.c[0],cc[1]-c.c[1]);if(d<best){index=b;best=d;}}
  return {id:c.id,index};
});
const baseline=fs.readFileSync('/work/base-ro/js/view_evidence.js'),saved=fs.readFileSync('js/view_evidence.js'),originalLog=console.log,results=[];
console.log=()=>{};
try{
  const groups=[[],matches.map(m=>m.id),...matches.map(m=>matches.filter(o=>o.id!==m.id).map(o=>o.id))];
  for(let k=0;k<groups.length;k++){
    D.dead.fill(0);for(const m of matches)if(groups[k].includes(m.id)&&m.index>=0)D.dead[m.index]=1;
    await import(new URL(`../../gen_view_evidence.mjs?e3b=${k}`,import.meta.url));
    const output=fs.readFileSync('js/view_evidence.js');results.push({hidden:groups[k],only:k>=2?matches[k-2].id:null,hash:sha(output),equal:output.equals(baseline)});
  }
}finally{console.log=originalLog;fs.writeFileSync('js/view_evidence.js',saved);}
writeJSON('/work/evidence/e3b/hd_view_impact.json',results);
console.log(JSON.stringify(results.map(r=>({only:r.only?.slice(0,8),hidden:r.hidden.length,equal:r.equal}))));
