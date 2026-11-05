import fs from 'node:fs';
import path from 'node:path';
import {OUT,save} from './act1_common.mjs';
const read=file=>JSON.parse(fs.readFileSync(path.join(OUT,file),'utf8')),checks=[];
const check=(name,pass,details)=>checks.push({name,pass:!!pass,details});
const report=read('evidence/summary.json');
for(const final of report.kite.filter(r=>r.revision==='final')){
  const base=report.kite.find(r=>r.revision==='base'&&r.profile===final.profile&&r.hour===final.hour&&r.spot===final.spot&&r.run===final.run),id=[final.profile,final.hour,final.spot,final.run].join('/');
  check('kite rotation '+id,final.max<=(final.profile==='landscape'?6:8)+1e-6,{max:final.max});
  if(final.profile!=='landscape')check('kite cap frames '+id,final.capFrames<=2,final.capFrames);
  if(final.profile==='portrait'){
    check('kite safe '+id,final.safe===final.total,{safe:final.safe,total:final.total});
    check('kite edge '+id,final.kiteX<=base.kiteX+1e-6,{base:base.kiteX,final:final.kiteX});
    check('kite settle '+id,final.settleMs<=base.settleMs+300,{base:base.settleMs,final:final.settleMs});
    check('kite restore '+id,final.restorePeak<=6+1e-6,final.restorePeak);
  }
  check('kite health '+id,!final.errors.length&&!final.http.length,{errors:final.errors,http:final.http});
}
for(const final of report.chess.filter(r=>r.revision==='final')){
  const base=report.chess.find(r=>r.revision==='base'&&r.profile===final.profile&&r.table===final.table),id=final.profile+'/'+final.table;
  check('chess contrast '+id,final.rim.min>=3&&final.silhouette.min>=2&&final.bodyContrast.min>=2,{rim:final.rim,silhouette:final.silhouette,body:final.bodyContrast});
  check('chess body colour '+id,final.darkBody.every((v,k)=>Math.abs(v.median-base.darkBody[k].median)<=3),{base:base.darkBody,final:final.darkBody});
  check('chess continuity '+id,final.continuity.min>=.9&&final.longestGap<=3,{coverage:final.continuity,gap:final.longestGap});
  check('chess light gradient '+id,final.gradient.min>=1.15&&final.lightMax<250,{gradient:final.gradient,maxChannel:final.lightMax});
  check('chess captured '+id,final.captured.every(r=>!r.outsideFrame&&!r.outsideSlab),final.captured);
  if(final.ao){
    check('chess AO '+id,final.ao.darkness<=.5*base.ao.darkness,{base:base.ao.darkness,final:final.ao.darkness});
    for(const cell of final.ao.cells)check('chess AO '+id+'/'+cell,final.ao.perCell[cell]<=.5*base.ao.perCell[cell],{base:base.ao.perCell[cell],final:final.ao.perCell[cell]});
  }
  check('chess health '+id,!final.errors.length&&!final.http.length,{errors:final.errors,http:final.http});
}
for(const run of report.coach.filter(r=>r.revision==='final'&&r.profile==='portrait')){
  for(const c of run.cases)check('coach '+run.hour+'/'+c.name,c.overlaps===0&&c.minGap>=8&&c.lines<=2&&c.font==='14px'&&c.lineHeight==='20px'&&c.close.width===44&&c.close.height===44&&c.pill.width===250&&c.pill.height===54,c);
  for(const t of run.transitions)check('coach motion '+run.hour+'/'+t.reduced,t.changes===0&&t.maxStep===0&&t.overlaps===0,t);
}
for(const r of report.fps)check('FPS '+r.profile,r.pairs.length>=5&&r.pairedMedianFPS>=-.02&&r.pairedMedianP95<=.05,r);
const costFile=path.join(OUT,'evidence/final-cost.json');
if(fs.existsSync(costFile))for(const run of read('evidence/final-cost.json').runs){const base=[10560,17872,37936,52688][run.tier],limit=run.tier?2:1;check('piece budget TIER '+run.tier,run.stats.pieces.calls<=(run.tier?12:6)&&run.stats.pieces.triangles<=base*limit,run.stats.pieces);}
const knightFile=path.join(OUT,'evidence/final-knights.json');
if(fs.existsSync(knightFile)){
  const before=read('evidence/base-knights.json').rows;
  for(const final of read('evidence/final-knights.json').rows){const base=before.find(r=>r.tier===final.tier&&r.pitch===final.pitch);
    for(const piece of final.pieces){const old=base.pieces.find(p=>p.cell===piece.cell);check('Knight fill '+final.tier+'/'+final.pitch+'/'+piece.side,old.fill-piece.fill>=.08,{base:old.fill,final:piece.fill,reduction:old.fill-piece.fill});}
  }
}
const missing=[];if(report.kite.filter(r=>r.revision==='final').length!==24)missing.push('24 final kite runs');if(report.chess.filter(r=>r.revision==='final').length!==6)missing.push('6 final chess device/table rows');if(report.coach.filter(r=>r.revision==='final').length!==6)missing.push('6 final coach device/hour rows');if(report.fps.length!==2)missing.push('2 FPS devices');
for(const file of ['evidence/final-cost.json','evidence/final-knights.json'])if(!fs.existsSync(path.join(OUT,file)))missing.push(file);
for(const run of report.coach.filter(r=>r.revision==='final'))check('coach health '+run.profile+'/'+run.hour,!run.errors.length&&!run.http.length,{errors:run.errors,http:run.http});
const fpsFile=path.join(OUT,'evidence/fps.json');
if(fs.existsSync(fpsFile))for(const run of read('evidence/fps.json').runs)check('FPS health '+run.profile+'/'+run.pair+'/'+run.revision,run.tier===(run.profile==='pc'?3:1)&&/RTX 4060/.test(run.gpu)&&!run.errors.length&&!run.httpErrors.length,{tier:run.tier,gpu:run.gpu,errors:run.errors,http:run.httpErrors});
const result={checks,failed:checks.filter(c=>!c.pass),missing,pass:checks.length>0&&!checks.some(c=>!c.pass)&&!missing.length};save(path.join(OUT,'evidence/gates.json'),result);
console.log(JSON.stringify({checks:checks.length,failed:result.failed,missing,pass:result.pass}));if(!result.pass)process.exitCode=1;
