// Reproduce the N031 fit before any optional gate elevation change. CPU only.
import fs from 'node:fs';
import path from 'node:path';
import {annotations,fit} from '../../nq/campus4b_survey.mjs';
const out=path.resolve(process.argv[2]||'E/height_fit.json'),row=annotations().find(r=>r.id==='N031');
const fits=[3.50,3.55].map(crown=>({crown,...fit({...row,ties:row.ties.map(t=>t.name==='crown'?{...t,world:[t.world[0],2+crown,t.world[2]]}:t)})}));
const report={
  method:'Same five manually annotated N031 ties and bounded pinhole fitter as NQCAMPUS4B. Only the crown tie changes; no photo pixels enter runtime.',
  survey:{crown:3.55,relativeUncertainty:.10,signBottom:3.91,signHeight:.74,relativeSignUncertainty:.10},
  kept:{crown:3.50,spring:2.80,signBottom:4.20,signTop:4.93},
  decision:'0.05 m crown difference is inside the new survey uncertainty. Re-fitting improves RMS by only 0.151 px (0.0104 percentage points), insufficient to move the previously fitted massing. The five N031 ties do not independently constrain the sign, so its inherited elevations remain; do not claim a new sign-height measurement.',
  small:{before:{crown:3.05,rise:.85,spring:2.20},after:{crown:2.75,rise:.24,spring:2.51},evidence:'17/11 small photo: width 1.65, rise approximately 0.24, crown approximately 2.75 (+/-12%). Replaces the old near-semicircle, with >2.05 m headroom.'},fits,
};
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log('NQGATE1_HEIGHTS '+JSON.stringify({kept:report.kept,fits:fits.map(r=>({crown:r.crown,rmsPixels:r.rmsPixels,rmsPercent:r.rmsWidth*100})),small:report.small}));
