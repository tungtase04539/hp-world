// Tổng hợp từ output thô; không sửa/pin test kế thừa. Chạy lại khi suite/ảnh đã xong.
import fs from 'node:fs';
import path from 'node:path';
import {readJSON,writeJSON} from './rb_table.mjs';
const dir=process.argv[2]||'/work/evidence/e3b';
function tests(file){
  const text=fs.readFileSync(file,'utf8'),failed=new Set(),counts={},todos=[];
  for(const line of text.split('\n')){
    const fail=line.codePointAt(0)===0x2716?line.slice(2):line.match(/^not ok [0-9]+ - (.*)/)?.[1];
    if(fail&&fail!=='failing tests:'&&!line.includes('# TODO'))failed.add(fail.replace(/ \([0-9.]+ms\).*$/,'').replaceAll('\\#','#'));
    const n=line.match(/^[^A-Za-z]*(tests|suites|pass|fail|cancelled|skipped|skip|todo) ([0-9]+)$/);if(n)counts[n[1]]=+n[2];
    if(line.includes('J5F:')&&!todos.some(t=>t===line))todos.push(line);
  }
  return {file,counts,failed:[...failed].sort(),todos};
}
const out={};
if(fs.existsSync(path.join(dir,'tests_final.txt'))){
  const a=tests(path.join(dir,'tests_base.txt')),b=tests(path.join(dir,'tests_final.txt'));
  out.tests={base:a,final:b,new:b.failed.filter(n=>!a.failed.includes(n)),inherited:b.failed.filter(n=>a.failed.includes(n)),resolved:a.failed.filter(n=>!b.failed.includes(n))};
}
out.visuals={};
for(const variant of ['base-t1','base-t3','base-night','final-t1','final-t3','final-night']){
  const f=path.join(dir,variant,'shots.json');if(!fs.existsSync(f))continue;const s=readJSON(f);
  out.visuals[variant]={started:s.started,finished:s.finished||null,shots:s.shots.length,tier:s.actualTier,errors:s.errors,requests:s.requests,fatal:s.fatal||null,
    houses:s.runtime?.houses||s.runtimeEarly?.houses||[],scatterIntersections:s.runtime?.scatterIntersections||[],wallBoxes:s.runtime?.anchorWall||s.runtimeEarly?.anchorWall||[],diag:s.runtime?.diag};
}
for(const which of ['base','final']){
  const f=path.join(dir,'diag_'+which+'.txt');if(fs.existsSync(f)){const s=fs.readFileSync(f,'utf8');out['diag_'+which]={herokit:s.split('\n').find(s=>s.includes('herokit')),result:s.split('\n').filter(s=>s.includes('THỰC THỂ')||s.includes('lỗi JS'))};}
}
if(fs.existsSync(path.join(dir,'scope.json.gz')))out.scope=readJSON(path.join(dir,'scope.json.gz')).summary;
writeJSON(path.join(dir,'results.json'),out);
console.log(JSON.stringify({tests:out.tests&&{base:out.tests.base.counts,final:out.tests.final.counts,new:out.tests.new,inherited:out.tests.inherited.length,resolved:out.tests.resolved},visuals:Object.fromEntries(Object.entries(out.visuals).map(([k,v])=>[k,{shots:v.shots,finished:!!v.finished,errors:v.errors.length,requests:v.requests.length,fatal:v.fatal,houses:v.houses.map(h=>({id:h.id.slice(0,8),matches:h.matches?.map(m=>({dead:m.dead,fabricAt:m.fabricAt,b:m.b})),fabricAt:h.fabricAt}))}]))}));
