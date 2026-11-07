/** Follow-up colour controls; no game imports or GPU timing claims. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {withPage,streetInputs,comparePng,runProbe,probeSourceShas} from './xb2b_probe.mjs';

export async function flatCardControl(out){
 const [input]=await streetInputs();
 const result=await withPage({out},page=>page.evaluate(async input=>{
  const untinted=await window.runFlatCardProbe(input);
  const tinted=await window.runFlatCardProbe({...input,qaFlatWall:'XD5/wall_plaster_rough_a',
   params:{...input.params,paint:'#a27357'}});
  return {pass:untinted.pass&&tinted.pass,
   rows:[...untinted.rows,...tinted.rows],images:[...untinted.images,...tinted.images],
   shaderErrors:tinted.shaderErrors,glErrors:tinted.glErrors};
 },input));
 for(const image of result.images){
  await fs.writeFile(path.join(out,image.name+'.png'),Buffer.from(image.data.split(',')[1],'base64'));
 }
 delete result.images;
 for(const row of result.rows){
  const name=row.control+'_'+row.profile+'_day_'+row.angle;
  Object.assign(row,await comparePng(path.join(out,name+'_l0.png'),path.join(out,name+'_l1.png'),out,name));
 }
 result.sourceShas=await probeSourceShas();
 result.pass&&=result.rows.every(row=>row.pass);
 await fs.writeFile(path.join(out,'flat.json'),JSON.stringify(result,null,2)+'\n');
 return result;
}

export async function ablateCards(out,catalog){
 const results=[];
 for(const ablation of ['ground','roof']){
  const result=await runProbe({out:path.join(out,ablation),catalog,qa:{ablation,
   profiles:['T3','T2','T2M','T1'],phases:['near'],angles:[0,60],conditions:[{id:'day',hour:12,wet:0}]}});
  results.push({ablation,profiles:result.profiles.map(row=>({profile:row.profile,deltaE:row.deltaE})),
   pageErrors:result.pageErrors,shaderErrors:result.shaderErrors});
 }
 await fs.writeFile(path.join(out,'ablations.json'),JSON.stringify(results,null,2)+'\n');
 return results;
}

/** A failing street gate stays failing even if all synthetic hash fixtures pass. */
export async function streetNightEquality(out,catalog){
 const result=await runProbe({out,catalog,qa:{profiles:['T3','T2','T2M','T1'],phases:['near'],
  conditions:[{id:'night',hour:20,wet:0}]}});
 const rows=result.profiles.flatMap(profile=>profile.frames.map(frame=>({profile:profile.profile,
  angle:frame.angle,...frame.nightCells})));
 const gate={pass:rows.length===12&&rows.every(row=>row.pass)&&result.parity.idOcclusion.pass,rows,
  idOcclusion:result.parity.idOcclusion,
  errors:result.pageErrors.concat(result.shaderErrors,result.glErrors)};
 gate.pass&&=gate.errors.length===0;
 await fs.writeFile(path.join(out,'street-night-equality.json'),JSON.stringify(gate,null,2)+'\n');
 return gate;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),get=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
 const out=get('--out','/work/evidence/xb2bcfufu/controls');
 if(args.includes('--flat'))await flatCardControl(out);
 else if(args.includes('--night')){const result=await streetNightEquality(out,get('--catalog'));if(!result.pass)process.exitCode=1;}
 else await ablateCards(out,get('--catalog'));
}
