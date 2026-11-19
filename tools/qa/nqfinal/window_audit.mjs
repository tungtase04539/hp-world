import {rayScene} from './audit.mjs';

export function windowBackingAudit(built){
  const ray=rayScene(built),rows=[];
  for(const [key,b]of built.buffers){
    if(b.mk!=='nq_louvres')continue;
    for(let j=0;j<b.i.length;j+=3){
      const ids=b.i.slice(j,j+3),p=[0,1,2].map(k=>ids.reduce((s,i)=>s+b.p[i*3+k]/3,0)),n=b.n.slice(ids[0]*3,ids[0]*3+3);
      for(const side of [-1,1]){
        const eye=p.map((v,i)=>v+n[i]*.04*side),direction=n.map(v=>-v*side);
        rows.push({key,triangle:j/3,side,eye,hit:ray(eye,direction,.06,{filter:r=>r.key===key&&r.j===j})});
      }
    }
  }
  return {tested:rows.length,failures:rows.filter(r=>!r.hit),rows};
}
