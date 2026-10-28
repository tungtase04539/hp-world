// Package approved design art without regenerating brand-owned logos or fonts.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const sharp=createRequire(new URL('../server/package.json',import.meta.url))('sharp');

const design=path.resolve(process.argv[2]||'../..','design');
const spend=JSON.parse('[]');
for(const line of (await fs.readFile(path.join(design,'../openai/spend.jsonl'),'utf8')).split(/\r?\n/)){
  if(!line.trim())continue;
  try{spend.push(JSON.parse(line));}catch{/* preserve only parseable records */}
}
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const entries=[];
await fs.mkdir('assets/brand/ui3-out',{recursive:true});
for(const [source,name,width] of [['heroDay.jpg','hero-day',1536],['heroNight.jpg','hero-night',1536],['wallA.jpg','wall-day',780],['wallB.jpg','wall-night',780]]){
  const input=await fs.readFile(path.join(design,'v3/img',source));
  const output=width ? await sharp(input).resize({width,withoutEnlargement:true}).webp({quality:86}).toBuffer() : input;
  await fs.writeFile(`assets/brand/ui3-out/${name}.webp`,output);
  const label=source.replace(/\.(jpg|webp)$/,'');
  const record=spend.findLast(r=>JSON.stringify(r).includes(label));
  // Select only art provenance; never copy unrelated spend or authentication fields.
  function findPrompt(value){if(!value||typeof value!=='object')return null;for(const [k,v] of Object.entries(value)){if(/prompt/i.test(k)&&typeof v==='string')return v;}for(const v of Object.values(value)){const found=findPrompt(v);if(found)return found;}return null;}
  function findModel(value){if(!value||typeof value!=='object')return null;if(typeof value.model==='string')return value.model;for(const v of Object.values(value)){const model=findModel(v);if(model)return model;}return null;}
  entries.push({file:`assets/brand/ui3-out/${name}.webp`,sha256:sha(output),source:`design/v3/img/${source}`,sourceSha256:sha(input),model:findModel(record),prompt:findPrompt(record),generation:'Owner-approved original art generated through tools/ai/oa_image.mjs; no new generation. C-BRAND owns all logos and derivatives.',transform:width?{width,format:'webp',quality:86}:{copy:'unchanged approved design reference'}});
}
await fs.writeFile('docs/brand/ui3-out-art.json',JSON.stringify({assets:entries},null,2)+'\n');
console.log(entries.map(({file,sha256,prompt})=>({file,sha256,hasPrompt:!!prompt})));
