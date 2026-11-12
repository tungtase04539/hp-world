#!/usr/bin/env node
// Source registry compiler. JSON never supplies executable commands or output paths.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const XD6='content/gfx/design_src/XD6/data/xd6_look.json';
const XD1='content/gfx/design_src/XD1/';
const weather=['clear','cloudy','overcast','drizzle','showers','thunderstorm','fog','cold','humid'];
const spec=(owner,generator,args,outputs,source,pointers,mode='source')=>({owner,mode,source,generator,args,outputs,pointers});
const prefixes=(sourceId,values)=>values.map(prefix=>({sourceId,prefix}));
export const SECTION_SPECS={
  lut:spec('X0d','tools/gfx/build_luts.mjs',['--in',XD6,'--out','js/gfx/lut_data.js'],['js/gfx/lut_data.js'],XD6,
    ['/lut/recipe','/keys/*/grade',...weather.map(w=>`/weather/${w}/grade`)]),
  sky:spec('XB4a','tools/gfx/xb4a_data.mjs',['--source',XD6,'--out','js/gfx/sky/sky_data.js'],['js/gfx/sky/sky_data.js'],XD6,
    ['/keys/*/grade/evBias','/keys/*/light','/keys/*/city',...weather.flatMap(w=>['cloud','shadow','light','fog/densityMul'].map(p=>`/weather/${w}/${p}`))]),
  light:spec('XB4c','tools/gfx/xb4c_data.mjs',['--input',XD6,'--out','js/gfx/light/light_data.js'],['js/gfx/light/light_data.js'],XD6,
    ['/lamps/ambientAssumed',...['cct','headH','cone','radius','bat','intensity0','headEmissive','interiorEmissive','spill','rangeM','targetsLinear','derivedTargets','mix','emissive','share','alt/cct','alt/share'].map(p=>`/lamps/catalogue/*/${p}`),'/city/windowsLit','/city/shopsOpen','/city/windowMix','/city/hpsWarmup']),
  weather:spec('XB4d','tools/gfx/xb4d_data.mjs',['--input',XD6,'--out','js/gfx/weather/weather_data.js'],['js/gfx/weather/weather_data.js'],XD6,
    [...weather.flatMap(w=>['fog','rain'].map(p=>`/weather/${w}/${p}`)),...['albedoWetMul','satWetMul','roughWet','dryTimeMul'].map(p=>`/wet/classes/*/${p}`),'/splash/sizeM','/riverFog/layer','/riverFog/inland','/riverFog/motion/driftMs','/lightning/flash/pulses','/lightning/flash/pulseMs','/lightning/flash/gapMs','/lightning/flash/totalMs','/lightning/flash/afterglowMs']),
  veg:spec('XB6','tools/gfx/xb6_data.mjs',[],['js/gfx/veg/veg_data.js','js/gfx/surfaces/surface_data.js'],{
    seasons:'content/gfx/veg/seasons.json',species:'content/gfx/veg/species.json',light:'content/gfx/veg/leaf_light.json',understory:'content/gfx/veg/understory.json',atlas:'content/gfx/veg/atlas_layout.json'
  },[...prefixes('seasons',['phuong','bang','sau','xacu','banglang','da','me','cau','co','topi','catcut','lop'].flatMap(s=>['foliageMul','foliage','flush','turn','red','flower','fruit','litter'].map(p=>`/species/${s}/${p}`))),...prefixes('species',['/species/*/leafRough','/species/*/translucency','/species/*/redTranslucency']),...prefixes('light',['/translucency/tint','/translucency/k_by_species'])]),
  surfaces:spec('XB6','tools/gfx/xb6_data.mjs',[],['js/gfx/veg/veg_data.js','js/gfx/surfaces/surface_data.js'],{
    materials:'content/gfx/surfaces/xd1_ground_water.json',wet:'content/gfx/surfaces/xd6_wet.json',ground:'content/gfx/surfaces/xd5_ground.json'
  },[...prefixes('materials',['/materials/*/roughness','/materials/*/normalStrength']),...prefixes('wet',['albedoWetMul','satWetMul','roughWet','dryTimeMul'].map(p=>`/wet/classes/*/${p}`))]),
  street:spec('XB5','tools/gfx/street_rules.mjs',['--in','content/gfx'],['js/gfx/street/street_data.js'],{
    kit:'content/gfx/street_kit.json',rules:'content/gfx/street_rules.json',signs:'content/gfx/sign_system.json'
  },prefixes('kit',['concrete','metal_paint','metal_rust','inox','plastic','fabric','tarp','umbrella','translucent','sign','wood','bamboo','rubber','glass','card'].flatMap(s=>['rough','metal','opacity','transl','alphaTest'].map(p=>`/material_classes/${s}/${p}`)))),
  actors:spec('XB7','tools/gfx/build_actor_look.mjs',['--in','xb7-pristine','--source','xb7','--out','js/gfx/actors/look_data.js'],['js/gfx/actors/look_data.js'],{
    manifest:'tests/fixtures/gfx_xb10b/XB7/MANIFEST.json',readme:'tests/fixtures/gfx_xb10b/XB7/README.txt',lamps:XD1+'data/lamps.json',tokens:XD1+'data/materials_tokens.json',spec:XD1+'SPEC.md',xd6:XD6,xd6spec:'content/gfx/design_src/XD6/SPEC.md'
  },[...prefixes('tokens',['/materials/*/roughness']),...prefixes('xd6',['albedoWetMul','satWetMul','roughWet','dryTimeMul'].map(p=>`/wet/classes/*/${p}`))]),
  materials_render:spec('XB3/XB10',null,[],[], 'content/gfx/materials.json',[
    '/render/cutAlphaTest','/render/detail/strength','/render/detail/frequency','/render/detail/fadeM','/render/flatMetal/metalness','/render/flatMetal/roughness','/render/glassEnv','/render/t1NearM','/render/verticalWet'
  ],'runtime')
};
const sha=b=>createHash('sha256').update(b).digest('hex');
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function need(ok,message,exitCode=1){if(!ok)throw Object.assign(new Error(message),{exitCode});}
function safe(p){return typeof p==='string'&&p.length&&!path.isAbsolute(p)&&!/[\\:\x00-\x1f]/.test(p)&&p.split('/').every(x=>x&&x!=='.'&&x!=='..');}
function bytes(root,rel){
  need(safe(rel),'unsafe registered path '+rel);const base=fs.realpathSync(root),p=fs.realpathSync(path.join(root,rel));
  need(p.startsWith(base+path.sep),'source symlink escape '+rel);return fs.readFileSync(p);
}
const sourceEntries=s=>Object.entries(typeof s.source==='string'?{'':s.source}:s.source);
export function validateRegistry(look){
  need(look?.schema==='hp.gfx.look/1'&&[1,2].includes(look.round),'look schema/round');
  need(equal(Object.keys(look).sort(),['schema','round','sections','overrides','defects'].sort()),'unexpected registry fields');
  need(equal(Object.keys(look.sections??{}),Object.keys(SECTION_SPECS)),'registered section set/order differs');
  need(Array.isArray(look.overrides)&&Array.isArray(look.defects),'override/defect arrays required');
  for(const [name,expected] of Object.entries(SECTION_SPECS)){
    const actual=look.sections[name];need(actual&&equal(Object.keys(actual).sort(),[...Object.keys(expected),'sourceSha256'].sort()),'registered section fields '+name);
    for(const [k,v] of Object.entries(expected))need(equal(actual[k],v),'registered '+name+' '+k+' differs');
    const ids=sourceEntries(actual).map(([id])=>id);
    need(typeof actual.source==='string'?typeof actual.sourceSha256==='string':actual.sourceSha256&&equal(Object.keys(actual.sourceSha256),ids),'source hash shape '+name);
    for(const [id] of sourceEntries(actual))need(/^[a-f0-9]{64}$/.test(typeof actual.sourceSha256==='string'?actual.sourceSha256:actual.sourceSha256[id]),'source hash syntax '+name);
  }
}
function keys(pointer){
  need(typeof pointer==='string'&&pointer.startsWith('/')&&!/~(?![01])/.test(pointer),'invalid pointer');
  const parts=pointer.slice(1).split('/').map(x=>x.replace(/~1/g,'/').replace(/~0/g,'~'));
  need(parts.every(k=>k&&!['__proto__','prototype','constructor'].includes(k)),'protected pointer');return parts;
}
function permits(prefix,pointer){const a=keys(prefix),b=keys(pointer);return a.length<=b.length&&a.every((k,i)=>k==='*'?/^(0|[1-9][0-9]*)$/.test(b[i]):k===b[i]);}
function location(object,pointer){
  const parts=keys(pointer);let parent=object;
  for(const k of parts.slice(0,-1)){need(parent&&typeof parent==='object'&&Object.hasOwn(parent,k),'missing pointer '+pointer);parent=parent[k];}
  const key=parts.at(-1);need(parent&&typeof parent==='object'&&Object.hasOwn(parent,key),'missing pointer '+pointer);return {parent,key};
}
const write=(root,rel,value)=>{const p=path.join(root,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,value);};
function inventory(root){
  const out={};function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);need(!e.isSymbolicLink(),'scratch symlink');if(e.isDirectory())walk(p);else out[path.relative(root,p).split(path.sep).join("/")]=sha(fs.readFileSync(p));}}
  walk(root);return out;
}
function closure(look,section){
  if(!section)return Object.keys(look.sections);need(Object.hasOwn(look.sections,section),'unknown section '+section);
  const selected=new Set([section]);let changed=true;
  while(changed){changed=false;for(const [name,s] of Object.entries(look.sections))for(const old of [...selected]){
    const a=look.sections[old];if(s.generator&&(s.generator===a.generator||sourceEntries(s).some(([,p])=>sourceEntries(a).some(([,q])=>p===q))))if(!selected.has(name)){selected.add(name);changed=true;}
  }}return Object.keys(look.sections).filter(k=>selected.has(k));
}
const dependencies=['tools/ci_brand_grep.mjs','tools/source_text_context.mjs','tools/gfx/patch_audit.mjs','tools/data/brand_denylist_extra.json','js/brands.js','js/skymodel.js'];
const aliases={'README.txt':'readme','xd1/lamps.json':'lamps','xd1/materials_tk.json':'tokens','xd1/XD1_SPEC.md':'spec','xd6/xd6_look.json':'xd6','xd6/XD6_SPEC.md':'xd6spec'};
export function compileLook({root=ROOT,registry,section,check=false,write:shouldWrite=true,outputRoot=root}={}){
  root=path.resolve(root);outputRoot=path.resolve(outputRoot);
  const look=registry??JSON.parse(bytes(root,'content/gfx/look.json'));validateRegistry(look);
  const pristine=new Map(),overlaid=new Map();
  for(const [name,s] of Object.entries(look.sections))for(const [id,p] of sourceEntries(s)){
    const b=bytes(root,p),expected=typeof s.sourceSha256==='string'?s.sourceSha256:s.sourceSha256[id];need(sha(b)===expected,'source hash mismatch '+name+':'+id+' '+p);
    pristine.set(p,b);if(p.endsWith('.json')&&!overlaid.has(p))overlaid.set(p,JSON.parse(b));
  }
  const changed=new Map(),runtimeBranches=new Set();
  for(const row of look.overrides){
    need(row&&equal(Object.keys(row).sort(),['section','pointer','old','new','targetId',...(row.sourceId===undefined?[]:['sourceId'])].sort()),'override row fields');
    need(Object.hasOwn(look.sections,row.section),'unknown override section');const s=look.sections[row.section],id=row.sourceId??'';
    need(typeof row.targetId==='string'&&row.targetId.trim()&&Number.isFinite(row.old)&&Number.isFinite(row.new),'numeric override/target provenance required');
    const p=typeof s.source==='string'?(need(!id,'single source ID must be absent'),s.source):s.source[id];need(p&&overlaid.has(p),'unknown/non-JSON source ID');
    need(s.pointers.some(x=>typeof x==='string'?!id&&permits(x,row.pointer):x.sourceId===id&&permits(x.prefix,row.pointer)),'pointer outside allowlist '+row.pointer);
    const canonical='/'+keys(row.pointer).map(k=>k.replace(/~/g,'~0').replace(/\//g,'~1')).join('/');
    for(const other of changed.get(p)??[])need(!(canonical===other||canonical.startsWith(other+'/')||other.startsWith(canonical+'/')),'duplicate/conflicting physical source pointer '+p+canonical);
    const {parent,key}=location(JSON.parse(pristine.get(p)),row.pointer);need(parent[key]===row.old,'old value mismatch '+row.pointer,2);
    const dest=location(overlaid.get(p),row.pointer);dest.parent[dest.key]=row.new;
    changed.set(p,[...(changed.get(p)??[]),canonical]);if(s.mode==='runtime')runtimeBranches.add(keys(row.pointer)[1]);
  }
  const selected=closure(look,section),scratch=fs.mkdtempSync(path.join(os.tmpdir(),'xb10b-look-')),runs=[],outputs={};
  try{
    write(scratch,'package.json','{"type":"module"}\n');
    for(const rel of [...new Set([...dependencies,...Object.values(SECTION_SPECS).map(s=>s.generator).filter(Boolean)])])write(scratch,rel,bytes(root,rel));
    for(const [p,b] of pristine)write(scratch,p,b);
    for(const [p] of changed)if(Object.values(look.sections).some(s=>s.mode==='source'&&sourceEntries(s).some(([,q])=>p===q)))write(scratch,p,JSON.stringify(overlaid.get(p),null,2)+'\n');
    const actor=look.sections.actors;
    for(const dir of ['xb7-pristine','xb7']){
      // Metadata is always copied verbatim. The source option leaves XB7's
      // original manifest validation intact while reading the overlay separately.
      write(scratch,dir+'/MANIFEST.json',pristine.get(actor.source.manifest));
      for(const [alias,id] of Object.entries(aliases))write(scratch,dir+'/'+alias,dir==='xb7-pristine'?pristine.get(actor.source[id]):fs.readFileSync(path.join(scratch,actor.source[id])));
    }
    const groups=new Map();for(const name of selected){const s=look.sections[name];if(s.mode==='source')groups.set(s.generator+'\0'+JSON.stringify(s.args),s);}
    for(const s of groups.values()){
      for(const p of s.outputs)fs.mkdirSync(path.dirname(path.join(scratch,p)),{recursive:true});
      const before=inventory(scratch),run=spawnSync(process.execPath,[s.generator,...s.args],{cwd:scratch,encoding:'utf8',timeout:60000,env:{...process.env,NODE_OPTIONS:''}});
      need(!run.error&&run.status===0,'generator failed '+s.generator+': '+(run.error?.message??run.stderr));
      const allowed=new Set([...s.outputs,...(s.generator.endsWith('/street_rules.mjs')?['content/gfx/street_kit.json','content/gfx/street_rules.json','content/gfx/sign_system.json']:[])]),after=inventory(scratch);
      for(const p of new Set([...Object.keys(before),...Object.keys(after)]))need(before[p]===after[p]||allowed.has(p),'undeclared generator output '+p);
      for(const p of s.outputs){need(Object.hasOwn(after,p),'missing declared output '+p);outputs[p]=fs.readFileSync(path.join(scratch,p));}
      runs.push({generator:s.generator,args:s.args,outputs:s.outputs});
    }
    const runtime={};if(runtimeBranches.size){const render=overlaid.get(look.sections.materials_render.source).render;runtime.materials_render=Object.fromEntries([...runtimeBranches].sort().map(k=>[k,render[k]]));}
    const lookSha256=sha(JSON.stringify(look));
    outputs['js/gfx/look_data.js']=Buffer.from('// GENERATED by tools/gfx/xb10_look.mjs — do not hand-edit\nconst freeze = value => { if (value && typeof value === \'object\') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };\nexport const LOOK_RUNTIME = freeze('+JSON.stringify(runtime,null,2)+');\nexport const LOOK_SHA256 = '+JSON.stringify(lookSha256)+';\n');
    if(check){const drift=Object.entries(outputs).filter(([p,b])=>!fs.existsSync(path.join(outputRoot,p))||!fs.readFileSync(path.join(outputRoot,p)).equals(b)).map(([p])=>p);need(!drift.length,'generated output drift: '+drift.join(', '));}
    else if(shouldWrite)for(const [p,b] of Object.entries(outputs))write(outputRoot,p,b);
    return {lookSha256,outputs,runs,sections:selected};
  }finally{fs.rmSync(scratch,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const args=process.argv.slice(2);let check=false,section;
    for(let i=0;i<args.length;i++){if(args[i]==='--check'){need(!check,'duplicate --check');check=true;}else if(args[i]==='--section'){need(!section&&args[i+1]&&!args[i+1].startsWith('--'),'--section needs a name');section=args[++i];}else need(false,'unknown argument '+args[i]);}
    const result=compileLook({check,section});console.log(JSON.stringify({status:'PASS',check,lookSha256:result.lookSha256,runs:result.runs,outputs:Object.keys(result.outputs)}));
  }catch(e){console.error(e.message);process.exitCode=e.exitCode??1;}
}
