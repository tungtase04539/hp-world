import fs from 'node:fs';
import path from 'node:path';
import {cli,OUT,save} from './act1_common.mjs';
import {traceRows} from './act1_trace.mjs';
const median=a=>a.length?a.slice().sort((x,y)=>x-y)[a.length>>1]:null;
const stats=a=>({min:Math.min(...a),median:median(a),max:Math.max(...a)});
const report={generated:new Date().toISOString(),chess:[],kite:[],coach:[],fps:[]};
for(const revision of ['base','final']){
  for(const profile of ['portrait-t1','landscape-t1','pc-t3']){
    const name=(revision==='base'?'base-':'')+profile+'-summary.json';
    let file=path.join(OUT,'raw/chess',revision,name);if(!fs.existsSync(file))file=path.join(OUT,'evidence/chess',revision,name);if(!fs.existsSync(file))continue;
    const s=JSON.parse(fs.readFileSync(file,'utf8'));
    for(const c of s.cases){
      const checks=s.contrastChecks.filter(x=>x.table===c.table),detail=c.probes.filter(p=>/^dark-on/.test(p.name)).flatMap(p=>p.detail?.pieces||[]).filter(p=>p.side==='dark'),lights=c.probes.filter(p=>/^light-on/.test(p.name)).flatMap(p=>p.detail?.pieces||[]).filter(p=>p.side==='light');
      const bodies=c.probes.filter(p=>/^dark-on/.test(p.name)).flatMap(p=>p.pieces).filter(p=>p.side==='dark').map(p=>p.body.rgb);
      const onSquares=Object.fromEntries(['dark','light'].map(square=>{const pieces=c.probes.filter(p=>p.name==='dark-on-'+square).flatMap(p=>p.pieces).filter(p=>p.side==='dark'),boundary=detail.filter(p=>p.square===square);return [square,{rim:stats(pieces.map(p=>p.rim?.contrast).filter(Number.isFinite)),silhouette:stats(pieces.map(p=>p.silhouette.contrast)),body:stats(checks.filter(x=>x.probe==='side separation '+square).map(x=>x.measured)),continuity:stats(boundary.map(p=>p.continuity)),gap:Math.max(...boundary.map(p=>p.longestGap))}];}));
      report.chess.push({revision,profile,table:c.table,device:s.device,pass:s.pass,errors:s.pageerrors.concat(s.errors,s.bootErrors||[]),http:s.httpErrors||[],rim:stats(checks.filter(x=>x.region==='grazing rim').map(x=>x.measured)),silhouette:stats(checks.filter(x=>x.region==='whole silhouette').map(x=>x.measured)),bodyContrast:stats(checks.filter(x=>x.region==='facing body').map(x=>x.measured)),onSquares,darkBody:[0,1,2].map(k=>stats(bodies.map(b=>b[k]))),continuity:stats(detail.map(p=>p.continuity)),longestGap:Math.max(...detail.map(p=>p.longestGap)),gradient:stats(lights.map(p=>p.gradient)),lightMax:Math.max(...lights.map(p=>p.maxChannel)),knightFill:stats(detail.filter(p=>p.kind==='n').map(p=>p.fill)),ao:c.aoProof?{darkness:c.aoProof.darkness,cells:c.aoProof.cells,strengths:c.aoProof.strengths,perCell:Object.fromEntries(c.aoProof.cells.map(cell=>{const a=c.aoProof.samples.filter(p=>p.cell===cell);return [cell,a.reduce((s,p)=>s+p.luminances[0]-p.luminances[1],0)/a.length];}))}:null,captured:c.captured.rows.map(r=>({kind:r.kind,outsideFrame:r.outsideFrame,outsideSlab:r.outsideSlab})),stats:c.stats});
    }
  }
  for(const type of ['kite','coach']){
    const file=path.join(OUT,'evidence',revision+'-'+type+'.json');if(!fs.existsSync(file))continue;
    const s=JSON.parse(fs.readFileSync(file,'utf8'));
    if(type==='kite')for(const r of s.runs){const rows=traceRows(r),launch=rows.filter(v=>v.phase==='launch'&&v.mode==='launch');report.kite.push({revision,profile:r.profile,hour:r.hour,spot:r.spot,run:r.run,...r.summary,ndc:Object.fromEntries(['kite','head','foot'].map(k=>[k,[0,1].map(axis=>stats(launch.map(v=>v[k][axis])))])),errors:r.errors,http:r.httpErrors});}
    if(type==='coach')for(const r of s.runs)report.coach.push({revision,profile:r.profile,hour:r.hour,cases:r.cases.map(c=>({name:c.name,pill:c.pill,overlaps:c.overlaps,minGap:c.minGap,near:c.near,lines:c.lines,font:c.font,lineHeight:c.lineHeight,close:c.close})),transitions:r.transitions.map(({trace,...r})=>r),fish:r.fish,errors:r.errors,http:r.httpErrors});
  }
}
const fpsFile=path.join(OUT,'evidence/fps.json');
if(fs.existsSync(fpsFile)){
  const runs=JSON.parse(fs.readFileSync(fpsFile,'utf8')).runs;
  for(const profile of ['portrait','pc']){const pairs=[];for(const a of runs.filter(r=>r.profile===profile&&r.revision==='base')){const b=runs.find(r=>r.profile===profile&&r.pair===a.pair&&r.revision==='final');if(a.sample&&b?.sample)pairs.push({pair:a.pair,baseFPS:a.sample.fps,finalFPS:b.sample.fps,fpsChange:b.sample.fps/a.sample.fps-1,baseP95:a.sample.p95,finalP95:b.sample.p95,p95Change:b.sample.p95/a.sample.p95-1});}report.fps.push({profile,pairs,pairedMedianFPS:median(pairs.map(p=>p.fpsChange)),pairedMedianP95:median(pairs.map(p=>p.p95Change))});}
}
save(path.join(OUT,'evidence/summary.json'),report);
const table=(headers,rows)=>'| '+headers.join(' | ')+' |\n| '+headers.map(()=> '---').join(' | ')+' |\n'+rows.map(row=>'| '+row.join(' | ')+' |').join('\n')+'\n';
const number=n=>Number.isFinite(n)?n.toFixed(3):'-';
let md='# ACT1 measured tables\n\n';
md+=table(['Revision','Profile/table','Rim min','Silhouette min','Body min','Dark RGB median','Continuity min','Gap px','Gradient min','AO darkness'],report.chess.map(r=>[r.revision,r.profile+'/'+r.table,number(r.rim.min),number(r.silhouette.min),number(r.bodyContrast.min),r.darkBody.map(x=>x.median).join(','),number(r.continuity.min),r.longestGap,number(r.gradient.min),number(r.ao?.darkness)]));
md+='\n'+table(['Revision','Profile/table/square','Rim min/median','Silhouette min/median','Body min/median','Continuity min/median','Gap'],report.chess.flatMap(r=>Object.entries(r.onSquares).map(([square,s])=>[r.revision,r.profile+'/'+r.table+'/'+square,...[s.rim,s.silhouette,s.body,s.continuity].map(v=>number(v.min)+'/'+number(v.median)),s.gap])));
md+='\n'+table(['Revision','Profile/hour/spot/run','Cap frames','Max degrees','Safe','Kite abs x','Settle ms','Restore degrees','Restore ms','Avatar min ratio'],report.kite.map(r=>[r.revision,[r.profile,r.hour,r.spot,r.run].join('/'),r.capFrames,number(r.max),r.safe+'/'+r.total,number(r.kiteX),number(r.settleMs),number(r.restorePeak),number(r.restoreCompleteMs),number(r.avatarMinRatio)]));
md+='\n'+table(['Revision','Profile/hour/spot/run','Kite x / y','Head x / y','Feet x / y'],report.kite.map(r=>[r.revision,[r.profile,r.hour,r.spot,r.run].join('/'),...['kite','head','foot'].map(k=>r.ndc[k].map(a=>number(a.min)+'..'+number(a.max)).join(' / '))]));
md+='\n'+table(['Revision','Profile/hour','Case','Overlaps','Min gap','Pill','Lines'],report.coach.flatMap(r=>r.cases.map(c=>[r.revision,r.profile+'/'+r.hour,c.name,c.overlaps,number(c.minGap),[c.pill.x,c.pill.y,c.pill.width,c.pill.height].join(','),c.lines])));
md+='\n'+table(['Revision','Profile/hour','Reduced motion','Position changes','Max step px','Overlapping frames'],report.coach.flatMap(r=>r.transitions.map(t=>[r.revision,r.profile+'/'+r.hour,t.reduced,t.changes,number(t.maxStep),t.overlaps])));
md+='\n'+table(['Device','Pair','Base FPS','Final FPS','FPS change %','Base p95 ms','Final p95 ms','p95 change %'],report.fps.flatMap(r=>r.pairs.map(p=>[r.profile,p.pair,number(p.baseFPS),number(p.finalFPS),number(p.fpsChange*100),number(p.baseP95),number(p.finalP95),number(p.p95Change*100)])));
fs.writeFileSync(path.join(OUT,'ACT1_TABLES.md'),md);console.log(JSON.stringify({chess:report.chess.length,kite:report.kite.length,coach:report.coach.length,fps:report.fps.length}));
