import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const base='C:/Users/Admin/hp-world-work/phaseD',out=base+'/qa/ov9a';
fs.mkdirSync(out,{recursive:true});
const required=[['c2',/^(FIX-|GATE-|G2-|C2[ABC]_).*REPORT\.md$/],['qa',/^(QA-PC|QA-MOBILE|QA-MP|SEC2|DEMO16|OV2|OV\d+-A|FX-.+)_REPORT\.md$/],['rel',/^(RELEASE_CHECKLIST|GOLIVE_PLAN|OPS_DRILL_REPORT)\.md$/],['',/^DEMO_DECISIONS\.md$/],['memory',/^DEMO_DECISIONS\.md$/],['tour',/^TOUR_SCRIPT\.md$/]];
const rows=[];
for(const [dir,pattern]of required){const root=path.join(base,dir);if(!fs.existsSync(root)){rows.push({path:root,missing:true});continue;}
 for(const name of fs.readdirSync(root).filter(n=>pattern.test(n))){const file=path.join(root,name),bytes=fs.readFileSync(file),s=bytes.toString('utf8');rows.push({path:file,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,headings:s.split(/\r?\n/).filter(l=>/^#{1,3} |^STATUS:/.test(l)),excerpt:s.slice(0,350)+'\n…\n'+s.slice(-600)});}
}
fs.writeFileSync(path.join(out,'read-inputs.json'),JSON.stringify(rows,null,2));
console.log(JSON.stringify(rows.map(({path,bytes,headings,missing})=>({path,bytes,status:headings?.filter(l=>l.startsWith('STATUS:')),missing})),null,2));
