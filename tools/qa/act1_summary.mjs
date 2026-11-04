import fs from 'node:fs';
import path from 'node:path';
import {cli,OUT,save} from './act1_common.mjs';
const median=a=>a.length?a.slice().sort((x,y)=>x-y)[a.length>>1]:null;
const stats=a=>({min:Math.min(...a),median:median(a),max:Math.max(...a)});
const report={generated:new Date().toISOString(),chess:[],kite:[],coach:[],fps:[]};
for(const revision of ['base','final']){
  for(const profile of ['portrait-t1','landscape-t1','pc-t3']){
    const file=path.join(OUT,'raw/chess',revision,(revision==='base'?'base-':'')+profile+'-summary.json');if(!fs.existsSync(file))continue;
    const s=JSON.parse(fs.readFileSync(file,'utf8'));
    for(const c of s.cases){
      const checks=s.contrastChecks.filter(x=>x.table===c.table),detail=c.probes.filter(p=>/^dark-on/.test(p.name)).flatMap(p=>p.detail?.pieces||[]).filter(p=>p.side==='dark'),lights=c.probes.filter(p=>/^light-on/.test(p.name)).flatMap(p=>p.detail?.pieces||[]).filter(p=>p.side==='light');
      const bodies=c.probes.filter(p=>/^dark-on/.test(p.name)).flatMap(p=>p.pieces).filter(p=>p.side==='dark').map(p=>p.body.rgb);
      report.chess.push({revision,profile,table:c.table,device:s.device,pass:s.pass,errors:s.pageerrors.concat(s.errors,s.bootErrors||[]),http:s.httpErrors||[],rim:stats(checks.filter(x=>x.region==='grazing rim').map(x=>x.measured)),silhouette:stats(checks.filter(x=>x.region==='whole silhouette').map(x=>x.measured)),bodyContrast:stats(checks.filter(x=>x.region==='facing body').map(x=>x.measured)),darkBody:[0,1,2].map(k=>stats(bodies.map(b=>b[k]))),continuity:stats(detail.filter(p=>p.square==='dark').map(p=>p.continuity)),longestGap:Math.max(...detail.filter(p=>p.square==='dark').map(p=>p.longestGap)),gradient:stats(lights.map(p=>p.gradient)),lightMax:Math.max(...lights.map(p=>p.maxChannel)),knightFill:stats(detail.filter(p=>p.kind==='n').map(p=>p.fill)),ao:c.aoProof?{darkness:c.aoProof.darkness,cells:c.aoProof.cells,strengths:c.aoProof.strengths}:null,captured:c.captured.rows.map(r=>({kind:r.kind,outsideFrame:r.outsideFrame,outsideSlab:r.outsideSlab})),stats:c.stats});
    }
  }
  for(const type of ['kite','coach']){
    const file=path.join(OUT,'evidence',revision+'-'+type+'.json');if(!fs.existsSync(file))continue;
    const s=JSON.parse(fs.readFileSync(file,'utf8'));
    if(type==='kite')for(const r of s.runs){const launch=r.rows.filter(v=>v.phase==='launch'&&v.mode==='launch');report.kite.push({revision,profile:r.profile,hour:r.hour,spot:r.spot,run:r.run,...r.summary,ndc:Object.fromEntries(['kite','head','foot'].map(k=>[k,[0,1].map(axis=>stats(launch.map(v=>v[k][axis])))])),errors:r.errors,http:r.httpErrors});}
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
md+='\n'+table(['Revision','Profile/hour/spot/run','Cap frames','Max degrees','Safe','Kite abs x','Settle ms','Restore degrees','Avatar min ratio'],report.kite.map(r=>[r.revision,[r.profile,r.hour,r.spot,r.run].join('/'),r.capFrames,number(r.max),r.safe+'/'+r.total,number(r.kiteX),number(r.settleMs),number(r.restorePeak),number(r.avatarMinRatio)]));
md+='\n'+table(['Revision','Profile/hour','Case','Overlaps','Min gap','Pill','Lines'],report.coach.flatMap(r=>r.cases.map(c=>[r.revision,r.profile+'/'+r.hour,c.name,c.overlaps,number(c.minGap),[c.pill.x,c.pill.y,c.pill.width,c.pill.height].join(','),c.lines])));
fs.writeFileSync(path.join(OUT,'ACT1_TABLES.md'),md);console.log(JSON.stringify({chess:report.chess.length,kite:report.kite.length,coach:report.coach.length,fps:report.fps.length}));
