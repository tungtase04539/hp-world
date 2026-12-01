// Reproducible, read-only acceptance bookkeeping. Run after the final commit.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {brandHits} from '../../ci_brand_grep.mjs';
const out=process.argv[2]||'/work/evidence/xb1';fs.mkdirSync(out,{recursive:true});
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const files=git('diff','--name-status','noibo...HEAD').split('\n').filter(Boolean).map(line=>{const [status,file]=line.split('\t');return {status,file};});
const allowed=/^(js\/gfx\/kits\/(types|grammar|variant|signature|predicate)\.js|content\/gfx\/kits\/(?:variant\/)?[^/]+\.json|content\/gfx\/type_rules\.json|tools\/gfx\/(kits_normalize|type_buildings)\.mjs|tools\/gfx\/xb1_lib\/.+|tests\/gfx_xb1_[^/]+\.test\.mjs|tests\/fixtures\/gfx_xb1\/.+|docs\/XB1_REPORT\.md|docs\/gfx\/XB1_TYPING\.md|KNOWLEDGE\.md)$/;
const violations=files.filter(({status,file})=>!allowed.test(file)||(file!=='KNOWLEDGE.md'&&status!=='A'));
const oldKnowledge=execFileSync('git',['show','noibo:KNOWLEDGE.md'],{maxBuffer:32*1024*1024}),newKnowledge=fs.readFileSync('KNOWLEDGE.md');const suffix=newKnowledge.subarray(oldKnowledge.length).toString(),knowledgeAppend=newKnowledge.subarray(0,oldKnowledge.length).equals(oldKnowledge)&&/^\s*## XB1 \(\d{4}-\d{2}-\d{2}\)/.test(suffix)&&(suffix.match(/^## /gm)||[]).length===1;
const imports=spawnSync('git',['grep','-n','gfx/kits','--','js',':!js/gfx/**'],{encoding:'utf8'});
function suite(file){const text=fs.readFileSync(file,'utf8'),map={};for(const line of text.split('\n')){const m=line.match(/^\s*([✔✖﹣]) (.*?) \([\d.]+ms\)/);if(m)map[m[2]]=m[1];}const counters=Object.fromEntries([...text.matchAll(/^ℹ (tests|pass|fail|skipped|todo|duration_ms) ([\d.]+)/gm)].map(m=>[m[1],+m[2]]));return {map,counters};}
const base=suite(path.join(out,'tests_base.txt')),final=fs.existsSync(path.join(out,'tests_final.exit'))?suite(path.join(out,'tests_final.txt')):null;
const suiteComparison=final?{base:base.counters,final:final.counters,newFailures:Object.entries(final.map).filter(([name,status])=>status==='✖'&&base.map[name]!=='✖').map(([n])=>n),regressions:Object.entries(base.map).filter(([name,status])=>status==='✔'&&final.map[name]==='✖').map(([n])=>n),inheritedFailures:Object.entries(final.map).filter(([n,s])=>s==='✖'&&base.map[n]==='✖').map(([n])=>n),missingBasePasses:Object.entries(base.map).filter(([n,s])=>s==='✔'&&!final.map[n]).map(([n])=>n)}:null;
const kitHits=[];for(const f of fs.readdirSync('content/gfx/kits').filter(f=>f.endsWith('.json')&&f!=='index.json')){const text=fs.readFileSync('content/gfx/kits/'+f,'utf8');for(const hit of brandHits(text)){const line=text.slice(0,hit.index).split('\n').length;kitHits.push({file:f,line,word:hit.text,context:text.split('\n')[line-1].trim()});}}
const runs=[];for(const dir of ['single_a','single_b','threaded']){const p=path.join(out,dir,'report.json');if(fs.existsSync(p)){
 const r=JSON.parse(fs.readFileSync(p)),hashes={};for(const name of Object.keys(r.hashes)){const bytes=gunzipSync(fs.readFileSync(path.join(out,dir,`types_${name}.json.gz`)));hashes[name]={sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length};}
 runs.push({run:dir,hashes,reportHashesMatch:JSON.stringify(hashes)===JSON.stringify(r.hashes)});
}}
const readGz=name=>JSON.parse(gunzipSync(fs.readFileSync(path.join(out,name))));
const brandBase=readGz('brand_base.json.gz'),brandFinal=readGz('brand_final.json.gz');
const brand={baseHits:brandBase.hits.length,finalHits:brandFinal.hits.length,identical:JSON.stringify(brandBase)===JSON.stringify(brandFinal),scansContent:false};
const waterText=fs.readFileSync(path.join(out,'waterbfs.txt'),'utf8'),water={passed:(waterText.match(/TỚI ĐƯỢC/g)||[]).length,total:waterText.split('\n').filter(l=>l.includes(':')&&!l.startsWith('đã ghi')).length};
const focused=Object.fromEntries(['xb1_final','csv_tests_final'].map(name=>[name,fs.existsSync(path.join(out,name+'.exit'))?{...suite(path.join(out,name+'.txt')).counters,exit:Number(fs.readFileSync(path.join(out,name+'.exit')))}:null]));
let bytes=0;const oversizedJson=[],specialFiles=[];function size(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,ent.name);if(ent.isDirectory())size(p);else if(ent.isFile()){const n=fs.statSync(p).size;bytes+=n;if(p.endsWith('.json')&&n>1000000)oversizedJson.push(p);}else specialFiles.push(p);}}size(out);
const commands=['git diff --name-only noibo...HEAD','git grep -n "gfx/kits" -- js :!js/gfx/**','node --test tests/gfx_xb1_variant.test.mjs tests/gfx_xb1_kits.test.mjs tests/gfx_xb1_types.test.mjs tests/gfx_xb1_gate.test.mjs','XB1_CSV=/work/attach/J9F-in/ov_cityx.csv node --test tests/gfx_xb1_types.test.mjs tests/gfx_xb1_gate.test.mjs','node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs','node tools/waterbfs.mjs','node tools/ci_brand_grep.mjs'];
const report={base:git('rev-parse','noibo'),head:git('rev-parse','HEAD'),files,violations,knowledgeAppend,runtimeImportHits:imports.stdout,oldPathUntouched:!violations.length&&knowledgeAppend&&imports.status===1,suiteComparison,focused,brand,water,kitBrandHits:kitHits,commands,determinism:runs,deterministic:runs.length===3&&runs.every(r=>r.reportHashesMatch&&JSON.stringify(r.hashes)===JSON.stringify(runs[0].hashes)),evidenceBytes:bytes,evidenceUnder60MB:bytes<60*1024*1024,oversizedJson,specialFiles};
fs.writeFileSync(path.join(out,'acceptance.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,files:report.files.length,kitBrandHits:kitHits.length}));
