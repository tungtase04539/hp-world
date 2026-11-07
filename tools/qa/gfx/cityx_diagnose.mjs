import fs from 'node:fs';
import path from 'node:path';
import {inventory} from './cityx_inventory.mjs';
import {validateCityxDirectory} from './cityx_validate.mjs';
export async function diagnose(dir,options={}){
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'))),inv=inventory(dir),validation=await validateCityxDirectory(dir,options);
  return {schema:'hp.gfx.cityx.diagnostics/1',source:'node-only',manifest:{schema:manifest.schema,tiles:manifest.tiles?.length||0},inventorySha256:inv.sha256,profiles:Object.fromEntries(['T3','T2','T2M','T1','T0'].map(p=>[p,{bytes:manifest.tiles?.reduce((n,t)=>n+(t.profileCosts?.[p]?.bytes||0),0)||0}])),validation:{ok:validation.ok,failures:validation.failures}};
}
if(process.argv[1]===new URL(import.meta.url).pathname){const arg=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1];},dir=arg('--dir');if(!dir)throw Error('Usage: cityx_diagnose.mjs --dir <dir> --legacy <dir> --csv <csv> [--out <json>]');const r=await diagnose(dir,{legacy:arg('--legacy'),csv:arg('--csv')}),out=arg('--out');if(out)fs.writeFileSync(out,JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify(r,null,2));if(!r.validation.ok)process.exitCode=2;}
