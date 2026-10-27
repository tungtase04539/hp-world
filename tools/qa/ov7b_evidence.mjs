// Inventory reports and owned evidence; never reads runtime credential files.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const out=path.resolve('phaseD/qa/ov7b'),external='C:/Users/Admin/hp-world-work/phaseD';
const hash=b=>createHash('sha256').update(b).digest('hex');
const wanted=[
 'qa/OV6_REPORT.md','qa/HOI_QA_REPORT.md','qa/CONTENT_QA_REPORT.md','qa/DEMO16_REPORT.md',
 'qa/FIN-HQ_REPORT.md','qa/FIN-BRACKET_REPORT.md','qa/FIN-DISBAND_REPORT.md','qa/FIN-ASSETS_REPORT.md',
 'qa/QA-PC_REPORT.md','qa/QA-MOBILE_REPORT.md','qa/QA-MP_REPORT.md','qa/SEC2_REPORT.md',
 'rel/RELEASE_CHECKLIST.md','rel/GOLIVE_PLAN.md','rel/OPS_DRILL_REPORT.md',
 'tour/TOUR_SCRIPT.md','DEMO_DECISIONS.md','memory/DEMO_DECISIONS.md',
 'c2/C2A_REPORT.md','c2/C2B_REPORT.md','c2/C2C_REPORT.md'
];
for(const name of fs.readdirSync('phaseD/c2'))if(/^(FIX-|GATE-|G2-).*_REPORT\.md$/.test(name))wanted.push('c2/'+name);
const inputs=wanted.map(relative=>{
 const file=[path.resolve('phaseD',relative),path.join(external,relative)].find(f=>fs.existsSync(f));
 if(!file)return {relative,missing:true};
 const bytes=fs.readFileSync(file),text=bytes.toString('utf8');
 return {relative,file,bytes:bytes.length,sha256:hash(bytes),status:text.split(/\r?\n/).filter(s=>/^STATUS:/.test(s))};
});
fs.writeFileSync(path.join(out,'inputs.json'),JSON.stringify(inputs,null,2));
const files=[];
for(const entry of fs.readdirSync(out,{recursive:true,withFileTypes:true}))if(entry.isFile()){
 const file=path.join(entry.parentPath,entry.name),relative=path.relative(out,file).replaceAll('\\','/');
 if(relative==='EVIDENCE_INDEX.json'||entry.name.startsWith('.'))continue;
 const bytes=fs.readFileSync(file);files.push({file:relative,bytes:bytes.length,sha256:hash(bytes)});
}
fs.writeFileSync(path.join(out,'EVIDENCE_INDEX.json'),JSON.stringify({observedAt:new Date().toISOString(),files},null,2));
if(process.argv.includes('--publish-local')){
 const destination=path.join(external,'qa/ov7b');fs.mkdirSync(destination,{recursive:true});fs.cpSync(out,destination,{recursive:true});
 fs.copyFileSync('phaseD/qa/OV7-B_REPORT.md',path.join(external,'qa/OV7-B_REPORT.md'));
}
console.log(JSON.stringify({inputs:inputs.length,files:files.length,screens:files.filter(f=>f.file.endsWith('.png')).length}));
