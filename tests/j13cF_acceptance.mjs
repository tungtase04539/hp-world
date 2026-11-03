// Keep the original J13c whole-silhouette statistic as the strict F1 gate.
// A readable grazing rim is useful evidence, but cannot silently replace it.
import fs from 'node:fs';
import path from 'node:path';
const root=process.argv[2]||'/work/evidence/j13cF',checks=[],pairs=[],bounds=[];
let functional=true;
for(const profile of ['pc-t3','portrait-t1','landscape-t1']){
 const s=JSON.parse(fs.readFileSync(path.join(root,'final',profile+'-summary.json')));functional&&=s.pass;
 for(const c of s.cases){
  for(const p of c.probes){
   if(p.name!=='initial'&&!p.name.startsWith('dark-on-'))continue;
   for(const v of p.pieces.filter(v=>v.side==='dark')){
    const minimum=v.square==='dark'?3:2,measured=v.silhouette.contrast;
    checks.push({profile,table:c.table,probe:p.name,kind:v.kind,cell:v.cell,square:v.square,measured,minimum,pass:measured>=minimum,rim:v.rim.contrast,bodyRGB:v.body.rgb});
   }
  }
  for(const square of ['dark','light']){
   const d=c.probes.find(p=>p.name==='dark-on-'+square).pieces.filter(p=>p.side==='dark'),l=c.probes.find(p=>p.name==='light-on-'+square).pieces.filter(p=>p.side==='light');
   for(const p of d){const other=l.find(v=>v.cell===p.cell&&v.kind===p.kind);pairs.push({profile,table:c.table,square,kind:p.kind,luminanceRatio:other.body.luminance/p.body.luminance,contrastRatio:(other.body.luminance+.05)/(p.body.luminance+.05)});}
  }
  const d=c.probes.find(p=>p.name==='dark-on-dark').pieces.filter(p=>p.side==='dark'),l=c.probes.find(p=>p.name==='dark-on-light').pieces.filter(p=>p.side==='dark');
  for(const p of d){
   const other=l.find(v=>v.kind===p.kind),darkCell=p.background.luminance,lightCell=other.background.luminance;
   bounds.push({profile,table:c.table,kind:p.kind,darkCell,lightCell,
    // For a single dark body tone, the bright-on-dark solution must also fit
    // the dark-on-light upper bound. This is explanatory, not a render model.
    minBodyFor3OnDark:3*(darkCell+.05)-.05,maxDarkBodyFor2OnLight:(lightCell+.05)/2-.05,
    maxBodyIfDarkerThanDarkCell:(darkCell+.05)/3-.05});
  }
 }
}
const failures=checks.filter(c=>!c.pass),pass=functional&&failures.length===0&&pairs.every(p=>p.luminanceRatio>=2);
const result={pass,functionalAndRimChecksPass:functional,metric:'median raycast whole silhouette / median exposed same-cell background, both colours; (Lmax+.05)/(Lmin+.05)',checks,failures,pairedBodyLuminance:pairs,singleBodyToneBounds:bounds};
fs.writeFileSync(path.join(root,'contrast-acceptance.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({pass,functionalAndRimChecksPass:functional,wholeSilhouetteChecks:checks.length,failed:failures.length,failuresBySquare:Object.fromEntries(['dark','light'].map(s=>[s,failures.filter(c=>c.square===s).length]))}));
if(!pass)process.exitCode=1;
