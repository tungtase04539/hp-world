// Static early content audit. Does not certify linguistic quality, raster images or release readiness.
import fs from 'node:fs';
import { audit, checkPair } from './check_i18n.mjs';
import { COPY as ONLINE } from '../js/demo_content_online.js';
import { compileRules, checkContent, releaseText, parseSignBaseline } from './build_pages.mjs';
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(`${d}/${e.name}`):[`${d}/${e.name}`]);
const rules=compileRules(JSON.parse(fs.readFileSync('tools/pages_manifest.json','utf8')));
rules.signBaseline=parseSignBaseline(JSON.parse(fs.readFileSync('tools/pages_sign_baseline.json','utf8')));
const result={scope:'source text; images and legal rights require separate review',files:0,vietnameseStrings:0,errors:[...audit(),...checkPair(ONLINE.vi,ONLINE.en,'online.')],asciiReview:[],signKnown:{}};
const damaged=/\uFFFD|[\p{L}]\?[\p{L}]|\u00e1[\u00ba\u00bb]|\u00c4\u2018/u;
for(const file of [...walk('content'),...walk('js'),'index.html','cam-nang/index.html','terms.html','privacy.html','download.html']){
 if(!/\.(json|js|html)$/.test(file))continue;
 const src=fs.readFileSync(file,'utf8');result.files++;
 if(file.endsWith('.json')){
  const scan=(v,key='')=>{if(!v||typeof v!=='object')return;for(const[k,x]of Object.entries(v)){
   if((k==='vi'||k==='en')&&typeof x==='string'){if(k==='vi')result.vietnameseStrings++;if(damaged.test(x)||/\?{2,}/.test(x))result.errors.push(`${file}:${key}.${k}: damaged text`);if(k==='vi'&&x.length>24&&!/[^\x00-\x7f]/.test(x))result.asciiReview.push({file,key,text:x});}
   else scan(x,`${key}.${k}`);
  }};scan(JSON.parse(src));
 }
 // Release scanner strips comments, so internal reference brands are not treated as signs.
 // Not shipped by the release manifest; online copy is rewritten to demo_content.js by its build.
 if(['content/npc4/presets.json','js/lm/_dummy.js','js/lm/_dummy2.js'].includes(file))continue;
 const clean=releaseText(file,src).check;
 const c=checkContent(file==='js/demo_content_online.js'?'js/demo_content.js':file,clean,rules,src);
 result.errors.push(...c.errors);
 if(c.signKnown)result.signKnown[file]=c.signKnown;
}
console.log(JSON.stringify(result,null,2));
process.exitCode=result.errors.length?1:0;
