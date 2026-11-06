import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { buildSkyData, serializeSkyData } from '../tools/gfx/xb4a_data.mjs';
import { SKY_DATA } from '../js/gfx/sky/sky_data.js';
import { skyColorJS, lowSunDesat } from '../js/gfx/sky/sky2.js';
import { sunDirection, skyIrradiance, sunIrradiance } from '../js/skymodel.js';
const design=JSON.parse(await fs.readFile(new URL('./fixtures/gfx_xb4a/xd6.json',import.meta.url),'utf8'));
function aces(c,exposure){const v=c.map(x=>x*exposure/.6),i=[.59719*v[0]+.35458*v[1]+.04823*v[2],.076*v[0]+.90834*v[1]+.01566*v[2],.0284*v[0]+.13383*v[1]+.83777*v[2]],f=i.map(x=>(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081));return[1.60475*f[0]-.53108*f[1]-.07367*f[2],-.10208*f[0]+1.10813*f[1]-.00605*f[2],-.00327*f[0]-.07276*f[1]+1.07602*f[2]].map(x=>Math.max(0,Math.min(1,x)));}
const display=c=>c.map(x=>Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)));
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
test('XB4a generated module is reproducible from committed design subset and deeply frozen',async()=>{
  const generated=serializeSkyData(buildSkyData(design));assert.equal(generated,await fs.readFile(new URL('../js/gfx/sky/sky_data.js',import.meta.url),'utf8'));
  const frozen=o=>{if(o&&typeof o==='object'){assert.equal(Object.isFrozen(o),true);Object.values(o).forEach(frozen);}};frozen(SKY_DATA);assert.throws(()=>{SKY_DATA.keys[0].light.fogMul=0;});
});
test('XB4a 14 sky chips use builder gain and r160 ACES; K07 uses approved override',()=>{
  const noon=sunDirection(11.75),ref=+(skyIrradiance(noon)[1]+sunIrradiance(noon[1])[1]*noon[1]).toFixed(3);
  for(const k of design.keys){const[h,m]=k.clock.split(':').map(Number),s=sunDirection(h+m/60),el=Math.asin(s[1])*180/Math.PI,irr=+(skyIrradiance(s)[1]+sunIrradiance(s[1])[1]*Math.max(0,s[1])).toFixed(3),gain=Math.min(4,Math.max(1,Math.sqrt(ref/Math.max(irr,1e-4))))*2**k.grade.evBias;
    const dirs={zenith:[0,1,0],horizonSun:[s[0],.05,s[2]],horizonAway:[-s[0],.05,-s[2]]};for(const[name,d]of Object.entries(dirs)){const n=Math.hypot(...d),dir=d.map(x=>x/n),col=skyColorJS(dir,{sunDir:s,chip:true}),actual=display(aces(col.map(x=>x*(el>3?1.2:.76)),gain)),expected=hex(k.chips[name]);for(let c=0;c<3;c++)assert.ok(Math.abs(actual[c]-expected[c])<=6,`${k.id}/${name}/${c}: ${actual} vs ${expected}`);}
    if(k.id!=='K07')assert.equal(lowSunDesat(el),0,`${k.id} must be unchanged`);
  }
});
