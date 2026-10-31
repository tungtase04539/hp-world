// Read-only heading fixture. It is supplementary evidence, never a headline observer.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const [source,out]=process.argv.slice(2);
if(!source||!out)throw Error('traffic_cd7_heading.mjs <immutable-source-root> <out.json>');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'cd7-heading-'));
process.on('exit',()=>fs.rmSync(temporary,{recursive:true,force:true}));
const fixture=fs.readFileSync(new URL('../../tests/net/traffic_sim_fixture.mjs',import.meta.url),'utf8');
const transformed=fixture.replace("'../../js/traffic.js'",JSON.stringify(pathToFileURL(path.join(source,'js/traffic.js')).href));
if(transformed===fixture)throw Error('fixture import changed');
const modulePath=path.join(temporary,'fixture.mjs');fs.writeFileSync(modulePath,transformed);
const {setup}=await import(pathToFileURL(modulePath));
const cases=[];
for(const type of ['bike','car']){
 const {traffic,a,step,player}=setup(type);player.x=-45;player.z=77;player.y=2;
 const samples=[];
 for(let frame=0;frame<100;frame++){
  const x=a.x,z=a.z;step();const dx=a.x-x,dz=a.z-z,distance=Math.hypot(dx,dz);
  samples.push({frame,x:a.x,z:a.z,dx,dz,distance,heading:a.h,v:a.v,
   slipDegrees:distance>.001?Math.abs(Math.atan2(Math.sin(a.h-Math.atan2(dx,dz)),Math.cos(a.h-Math.atan2(dx,dz))))*180/Math.PI:null});
 }
 cases.push({type,samples,recovered:traffic.stats().recovered});
}
fs.writeFileSync(out,JSON.stringify({source,kind:'existing isolated player-avoidance fixture',
 acceptance:{minimumMovingSamples:20,maxSlipDegrees:3.01},
 samplerHash:createHash('sha256').update(fs.readFileSync(new URL(import.meta.url))).digest('hex'),
 fixtureHash:createHash('sha256').update(fixture).digest('hex'),
 sourceManifestHash:createHash('sha256').update(fs.readFileSync(path.join(source,'manifest.json'))).digest('hex'),cases}));
