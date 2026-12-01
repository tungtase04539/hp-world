import fs from 'node:fs';
import path from 'node:path';
import {openGame} from './launch.mjs';

const out=path.resolve('phaseD/story30/jobs_review');
let g;
try{
 g=await openGame({port:10520,quality:'lite',viewport:{width:1366,height:768},software:true});
 const p=g.pg;
 if(!g.hpReadyMs)throw Error('world did not become ready');
 await p.waitForFunction(()=>window.__hp?.experience?.spots?.length===15,null,{timeout:30000});
 await p.evaluate(()=>{document.getElementById('titleScreen')?.remove();document.getElementById('rotateDismiss')?.click();});
 await g.cleanUI();
 await p.evaluate(async()=>{window.__hp.teleport(-1056,210);const {openPhone}=await import('/js/phone/registry.js');openPhone('thu-vui');});
 await p.locator('.life2-tabs button').filter({hasText:'Câu cá'}).first().evaluate(el=>el.click());
 for(const name of ['Mua cần','Mua 5 mồi']){
  await p.locator('.pc-kit button').filter({hasText:name}).first().evaluate(el=>el.click());
  await p.waitForTimeout(600);
 }
 await p.evaluate(()=>window.__hp.teleport(-450,-52));
 await p.locator('.pc-kit button').filter({hasText:'Thả mồi'}).first().evaluate(el=>el.click());
 await p.waitForFunction(()=>window.__hp.experience.tried.has('fish-tambac'),null,{timeout:10000});
 await p.evaluate(async()=>{document.getElementById('phoneClose')?.click();window.__hp.teleport(-1060,210);const {openPhone}=await import('/js/phone/registry.js');openPhone('quan');});
 await p.locator('[data-coach="quan.name"]').fill('Quán thử ở Chợ Sắt');
 await p.locator('[data-coach="quan.open"]').evaluate(el=>el.click());
 await p.waitForFunction(()=>window.__hp.experience.tried.has('quan-chosat'),null,{timeout:10000});
 const result={tried:await p.evaluate(()=>[...window.__hp.experience.tried]),errors:g.errors.filter(e=>!e.startsWith('console: Failed to load resource:'))};
 fs.writeFileSync(path.join(out,'extra.json'),JSON.stringify(result,null,2));
 console.log(result);
 if(result.errors.length)process.exitCode=1;
}catch(error){console.error(error);process.exitCode=1;}
finally{await g?.close();}
