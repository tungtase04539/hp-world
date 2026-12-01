import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const commit='816c2193',files=['js/audio.js','js/audio_files.js','js/audio_policy.js','js/audio_catalog.js','js/audio_ui.js','js/audio_game.js','content/audio/manifest.json','content/audio/provenance.jsonl','tools/audio_assets.mjs','tests/audio.test.mjs'];
for(const f of files){fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,execFileSync('git',['show',commit+':'+f],{maxBuffer:4*1024*1024}));}
const catalog=JSON.parse(fs.readFileSync('content/audio/manifest.json'));
for(const e of catalog.entries)for(const variant of ['full','lite']){const p=e[variant].path;fs.mkdirSync(path.dirname(p),{recursive:true});if(!fs.existsSync(p)){const source='C:/Users/Admin/hp-world-work/env5/wt/'+p;if(fs.existsSync(source))fs.linkSync(source,p);else fs.writeFileSync(p,execFileSync('git',['show',catalog.storageSha+':'+p],{maxBuffer:8*1024*1024}));}}
let ignore=fs.readFileSync('.gitignore','utf8');for(const s of ['assets/audio/','assets_lite/audio/'])if(!ignore.includes(s))ignore+='\n'+s+'\n';fs.writeFileSync('.gitignore',ignore);
const checker='tools/check_assets.mjs';let s=fs.readFileSync(checker,'utf8');if(!s.includes("import {checkAudioAssets}"))s="import {checkAudioAssets} from './audio_assets.mjs';\n"+s;if(!s.includes('const a=checkAudioAssets()'))s=s.replace('let bad = 0;',"let bad = 0;\ntry{const a=checkAudioAssets();console.log('Audio paired/hash checked:',a.files);}catch(e){console.error(e.message);bad++;}");fs.writeFileSync(checker,s);
console.log(JSON.stringify({sourceCommit:commit,files:files.length,audioFiles:catalog.entries.length*2,production:catalog.production}));
