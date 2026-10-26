import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/c2/c2a-evidence';
const g=await openGame({port:10200,quality:'lite'});
const checks=[];
try{
 const p=g.pg;
 await p.keyboard.press('Escape');
 await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();(await import('/js/phone/registry.js')).openPhone('maps');});
 const prompts=[];p.on('dialog',async dialog=>{prompts.push(dialog.message());await dialog.dismiss();});
 const before=await p.evaluate(()=>({...localStorage}));
 const canvas=p.locator('#map2Canvas');await canvas.waitFor({state:'visible'});
 const r=await canvas.boundingBox();
 await canvas.click({position:{x:r.width*.36,y:r.height*.3}});
 const destination=await p.evaluate(async()=>(await import('/js/map2/index.js')).getMapInfo().destination);
 assert.ok(destination,'ordinary map click sets a destination');
 assert.deepEqual(prompts,[],'routing must not ask for a pin note');
 const after=await p.evaluate(()=>({...localStorage}));
 const pins=data=>Object.entries(data).filter(([k])=>/map/i.test(k)).map(([k,v])=>{try{return [k,JSON.parse(v).pins];}catch{return [k,null];}});
 assert.deepEqual(pins(after),pins(before),'routing must not create a saved pin');
 checks.push('map click sets destination without prompt or saved pin');
 await p.screenshot({path:out+'/map-route.png'});
 assert.deepEqual(g.errors,[]);
}finally{fs.writeFileSync(out+'/map-route.json',JSON.stringify({checks,errors:g.errors},null,2));await g.close();}
