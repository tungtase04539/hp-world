// Reproducible arithmetic over private, manually reviewed photo correspondences.
// This is an evidence audit, not an automatic aesthetic score or a game asset.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const E=path.resolve(process.argv[2]);
const cameras=JSON.parse(fs.readFileSync(path.join(E,'cameras.json')));
const annotations=JSON.parse(fs.readFileSync(path.join(E,'scores.annotations.json')));
assert.equal(cameras.frozen,true);
const [w,h]=cameras.viewport,diagonal=Math.hypot(w,h),categories=['proportions','detail','palette','ground'];
const rows=[];
for(const view of cameras.views){
  const a=annotations.rows.find(r=>r.photo===view.photo);assert.ok(a,'review every prescribed view');
  assert.ok(a.landmarks.length>=4,'record four attempted structural correspondences');
  for(const tier of [1,3]){
    const scores=a.scores['T'+tier];assert.equal(scores.length,4);
    assert.ok(scores.every(n=>Number.isInteger(n)&&n>=0&&n<=5));
    const ties=a.landmarks.map(l=>{
      const actual=l['T'+tier]??l.final??null;
      const error=actual?Math.hypot((actual[0]-l.reference[0])*w,(actual[1]-l.reference[1])*h):null;
      return {name:l.name,referenceNormalized:l.reference,finalNormalized:actual,errorPixels:error,errorDiagonalFraction:error===null?null:error/diagonal,pass:error!==null&&error<=.05*diagonal,reason:l.reason??null};
    });
    const total=scores.reduce((s,n)=>s+n,0),passingTies=ties.filter(t=>t.pass).length;
    rows.push({photo:view.photo,label:view.label,tier,scores:Object.fromEntries(categories.map((c,i)=>[c,scores[i]])),total,scorePass:total>=16&&scores.every(n=>n>=3),ties,passingTies,tiePass:passingTies>=4,pass:total>=16&&scores.every(n=>n>=3)&&passingTies>=4,mismatches:a.mismatches,shot:`A4/final/T${tier}/`+path.basename(view.photo).replace('.jpg','.png')});
  }
}
const result={method:annotations.method,viewport:cameras.viewport,diagonalPixels:diagonal,maximumTieErrorPixels:.05*diagonal,cameraFile:'cameras.json',categories,rows,pass:rows.every(r=>r.pass)};
fs.writeFileSync(path.join(E,'scores.json'),JSON.stringify(result,null,2)+'\n');
console.log('NQCAMPUS_A4 '+JSON.stringify({rows:rows.length,scorePass:rows.filter(r=>r.scorePass).length,tiePass:rows.filter(r=>r.tiePass).length,min:Math.min(...rows.map(r=>r.total)),max:Math.max(...rows.map(r=>r.total)),pass:result.pass}));
