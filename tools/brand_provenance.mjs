import fs from 'node:fs';
import {createHash} from 'node:crypto';
const root='C:/Users/Admin/hp-world-work/phaseD/art-source';
const ledger=fs.readFileSync(`${root}/spend.jsonl`,'utf8').trim().split('\n').map(JSON.parse);
let input=0,output=0;
for(const row of ledger){input+=row.usage.input_tokens;output+=row.usage.output_tokens;}
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const report={task:'D7',date:'2026-10-24',model:'gpt-image-2.5-sunburst',budgetUsd:10,requests:ledger.length,inputTokens:input,outputTokens:output,conservativeEstimateUsd:(input+output)*30/1e6,costNote:'Conservative planning estimate at $30/M for every input/output token, not an invoice. Approved bulk ledger pricing excludes image input and therefore understates edits. Actual invoice remains provider-side.',font:{name:'Be Vietnam Pro Bold',license:'SIL OFL 1.1',source:'https://github.com/google/fonts/tree/main/ofl/bevietnampro',sha256:hash(`${root}/BeVietnamPro-Bold.ttf`),outline:'opentype.js; flipY:false; precomposed Vietnamese glyphs'},reference:{source:'Owner project N1 Meshy selected renders, not a third-party photo',paths:['char/meshy_compare.jpg','meshy/out/male_selected/render/front.png','meshy/out/female_selected/render/front.png']},originals:fs.readdirSync(root).filter(n=>/^d7-.*\.png$/.test(n)).map(name=>({name,sha256:hash(`${root}/${name}`)})),ledger};
report.webDerivatives=fs.readdirSync('assets/brand').sort().map(name=>({path:`assets/brand/${name}`,bytes:fs.statSync(`assets/brand/${name}`).size,sha256:hash(`assets/brand/${name}`)}));
fs.mkdirSync('docs/brand',{recursive:true});fs.writeFileSync('docs/brand/provenance.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({requests:ledger.length,input,output,upperEstimate:report.conservativeEstimateUsd}));
