import fs from 'node:fs';
import path from 'node:path';
import {openCity,destination} from './session_b.mjs';
await openCity(240,426,new Set(),async(page,gpu)=>{
  const rows=await page.evaluate(async()=>(await import('/__hen/film_kerb.mjs')).scoutBollards());
  const nearest=rows[0],family=nearest.id.split('/bollard/')[0];
  const pair=rows.filter(p=>p.id.startsWith(family+'/bollard/'));
  if(pair.length<2)throw Error('Missing real kerb row');
  fs.writeFileSync(path.join(destination,'probe/kerb.json'),JSON.stringify({revision:gpu.revision,rows:pair},null,2));
},{street:true});
