// Gate F1 (định nghĩa lại sau soát xét J13cF): viền grazing/ô tối >=3:1, silhouette tối/ô sáng >=2:1,
// thân sáng/thân tối >=2:1. Median toàn silhouette tối/ô tối (statistic J13c cũ) KHÔNG khả thi với thân tối thật
// (qua ô tối cần L>=.181, qua ô sáng cần L<=.077): vẫn ghi ở wholeSilhouetteDark, không còn chặn exit.
import fs from 'node:fs';
import path from 'node:path';
const root=process.argv[2]||'/work/evidence/j13cF',checks=[],pairs=[],bounds=[];
const hostBase=process.argv.includes('--base');
let functional=true;
for(const profile of ['pc-t3','portrait-t1','landscape-t1']){
 const s=JSON.parse(fs.readFileSync(path.join(root,hostBase?'base':'final',(hostBase?'base-':'')+profile+'-summary.json')));functional&&=s.pass;
 for(const c of s.cases){
  for(const p of c.probes){
   if(p.name!=='initial'&&!p.name.startsWith('dark-on-'))continue;
   for(const v of p.pieces.filter(v=>v.side==='dark')){
    const minimum=v.square==='dark'?3:2,measured=v.square==='dark'?v.rim.contrast:v.silhouette.contrast,whole=v.silhouette.contrast;
    checks.push({profile,table:c.table,probe:p.name,kind:v.kind,cell:v.cell,square:v.square,measured,minimum,pass:measured>=minimum,whole,rim:v.rim.contrast,bodyRGB:v.body.rgb});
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
const result={pass,functionalAndRimChecksPass:functional,metric:'dark cell: grazing rim (N.V<=.25); light cell: median raycast whole silhouette / exposed same-cell background; (Lmax+.05)/(Lmin+.05)',wholeSilhouetteDark:{min:Math.min(...checks.filter(c=>c.square==='dark').map(c=>c.whole)),max:Math.max(...checks.filter(c=>c.square==='dark').map(c=>c.whole)),note:'informational; infeasible for a truly dark body'},checks,failures,pairedBodyLuminance:pairs,singleBodyToneBounds:bounds};
fs.writeFileSync(path.join(root,hostBase?'base-contrast-acceptance.json':'contrast-acceptance.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({pass,functionalAndRimChecksPass:functional,wholeSilhouetteChecks:checks.length,failed:failures.length,failuresBySquare:Object.fromEntries(['dark','light'].map(s=>[s,failures.filter(c=>c.square===s).length]))}));
if(!pass)process.exitCode=1;
