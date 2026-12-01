import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {decodePng} from '../../tools/qa/gfx/png.mjs';
const out=path.resolve('jobs-out/GBG1'),read=p=>JSON.parse(fs.readFileSync(path.join(out,p),'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const matrix=read('street/matrix.json'),profiles=['T3','T2','T2M','T1','T0'];
const csv=[['profile','pose','tier','gpu','completed','calls_total_p95','triangles_total_p95','frame_ms_p95','gpu_ms_p95','street_ready','street_failure','cost_status','world_failures','status']];
const profileRows=profiles.map(profile=>{
 const rows=matrix.rows.filter(r=>r.profile===profile),file='street/boots/on_'+profile+'.json.gz';
 const boot=JSON.parse(gunzipSync(fs.readFileSync(path.join(out,file))));
 for(const r of rows){const raw=boot.poses.find(p=>p.pose===r.pose),f=raw?.sample?.frame;
  csv.push([profile,r.pose,r.tier,r.gpu,r.completed,r.calls?.total,r.triangles?.total,r.frameP95,r.gpuP95,f?.ready??false,f?.failure?.message??raw?.error??'',r.costs?.status??'UNMEASURED',(r.budget??[]).filter(x=>!['PASS','N/A'].includes(x.status)).map(x=>x.key+':'+x.status).join('|'),r.status]);
 }
 const max=k=>{const a=rows.map(k).filter(Number.isFinite);return a.length?Math.max(...a):null;};
 return {profile,expected:48,recorded:rows.length,measured:rows.filter(r=>Number.isFinite(r.calls?.total)&&Number.isFinite(r.triangles?.total)&&Number.isFinite(r.frameP95)).length,pass:rows.filter(r=>r.status==='PASS').length,fail:rows.filter(r=>r.status!=='PASS').length,callsMax:max(r=>r.calls?.total),trianglesMax:max(r=>r.triangles?.total),frameMsMax:max(r=>r.frameP95),ready:boot.poses.filter(r=>r.sample?.frame?.ready===true).length,readinessError:boot.readinessError??boot.error??null};
});
fs.writeFileSync(path.join(out,'street-cells.csv'),csv.map(row=>row.map(v=>JSON.stringify(v??null)).join(',')).join('\n')+'\n');
const budgetCsv=[['profile','pose','key','value','limit','unit','status']];
for(const r of matrix.rows)for(const b of r.budget??[])budgetCsv.push([r.profile,r.pose,b.key,b.value,b.limit,b.unit,b.status]);
fs.writeFileSync(path.join(out,'street-budgets.csv'),budgetCsv.map(row=>row.map(v=>JSON.stringify(v??null)).join(',')).join('\n')+'\n');
const identityFiles=['identity-t3-r1.json','identity-t3-r2.json','identity-t3-r3.json','base-repeat-t3-r2.json','base-repeat-t3-r3.json','identity-t1.json'];
for(const n of [2,3])if(fs.existsSync(path.join(out,`final-repeat-t3-r${n}.json`)))identityFiles.push(`final-repeat-t3-r${n}.json`);
const identity=identityFiles.map(file=>{const r=read(file);return {file,pass:r.pass,beforePass:r.beforePass,afterPass:r.afterPass,tier:r.tier,mode:r.comparisonMode,views:r.views.length,exact:r.views.filter(v=>v.identical).length,diffPixels:r.views.reduce((n,v)=>n+v.diffPixels,0),protocol:r.protocol,renderer:r.renderer,behavior:r.behavior,defaultOff:r.defaultOff,failures:r.views.filter(v=>!v.pass)};});
const night=read('night-t1.json');
const historicalPixel={view:'C4_night',xy:[91,107],base:[],final:[]};
for(const side of ['base','final'])for(let n=1;n<=3;n++){
 const d=decodePng(path.join(out,`off-${side}-t3-r${n}/C4_night.png`)),at=(107*d.width+91)*4;
 historicalPixel[side].push({repeat:n,rgba:[...d.data.subarray(at,at+4)]});
}
const inherited=['static','browser','server'].map(g=>read('inherited-'+g+'.json'));
const normalize=s=>s.replaceAll('C:\\Users\\Admin\\hp-world-work\\phaseD\\jobs\\GBG1-base','<TREE>').replaceAll('C:/Users/Admin/hp-world-work/phaseD/jobs/GBG1-base','<TREE>').replaceAll(process.cwd(),'<TREE>').replaceAll(process.cwd().replaceAll('\\','/'),'<TREE>');
for(const group of inherited){
 for(const r of group.results){
  const text=fs.readFileSync(path.resolve(r.log),'utf8'),lines=text.split('\n'),details=[];
  for(let i=0;i<lines.length;i++)if(/^\s*not ok \d+ - /.test(lines[i])){
   const name=lines[i].replace(/^\s*not ok \d+ - /,'');let block=[];
   for(let j=i+1;j<lines.length&&!/^\s*\.\.\.\s*$/.test(lines[j]);j++)block.push(lines[j]);
   const a=block.findIndex(l=>/^\s+error:/.test(l)),b=block.findIndex(l=>/^\s+stack:/.test(l));
   const diagnostic=normalize(block.slice(a<0?0:a,b<0?undefined:b).join('\n'));
   details.push({name,diagnostic,sha256:sha(diagnostic)});
  }
  r.details=details;
 }
 group.sameDiagnostics=JSON.stringify(group.results[0].details)===JSON.stringify(group.results[1].details);
}
const captureDirs=['off-final-t1','on-final-t1','off-base-t1',...[1,2,3].flatMap(n=>[`off-base-t3-r${n}`,`off-final-t3-r${n}`])];
const probeAudits=captureDirs.map(dir=>{const r=read(dir+'/result.json');return {dir,pass:r.pass,phase:r.phase,views:r.views.length,renderer:r.renderer,status:r.browserAudit?.status??'FAIL',...r.browserAudit};});
const selectorFile=path.join(out,'test-select.log');
const selector=fs.existsSync(selectorFile)?fs.readFileSync(selectorFile,'utf8').split('\n').filter(l=>/^TEST_SELECT pass=/.test(l)).at(-1):undefined;
const auditRecaptures=read('audit-recaptures.json');
const selectedBaseline=fs.existsSync(path.join(out,'selected-baseline.json'))?read('selected-baseline.json'):null;
const selectedComparison=fs.existsSync(path.join(out,'selected-comparison.json'))?read('selected-comparison.json'):null;
const summary={base:read('provenance.json').base,assets:read('provenance.json').assets,profiles:profileRows,identity,historicalPixel,probeAudits,auditRecaptures,selectedBaseline,selectedComparison,night:{pass:night.pass,camera:night.camera,environment:night.environment,rows:night.rows},inherited,selector,matrixStatus:matrix.status,browserAudit:matrix.browserAudit,status:matrix.status==='GO'&&identity.every(r=>r.pass)&&night.pass&&probeAudits.every(r=>r.status==='PASS')&&inherited.every(r=>r.sameFailures&&r.sameDiagnostics)&&/\bfail=0\b/.test(selector??'')?'GO':'NO-GO'};
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({status:summary.status,profiles:profileRows,identity,night:summary.night,selector},null,2));
