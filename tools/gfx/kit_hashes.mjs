// Regenerate the reviewed kit-sheet assembly fixtures without clocks or stamps.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {assembleBuilding} from '../../js/gfx/kits/assemble.js';
import {fixture,families} from '../../tests/fixtures/gfx_xb2a/inputs.mjs';
const hashes={};
for(const family of families){hashes[family]={};for(const profile of ['T3','T1'])hashes[family][profile]=createHash('sha256').update(JSON.stringify(assembleBuilding({...fixture(family),profile}))).digest('hex');}
const args=process.argv.slice(2),out=args.includes('--out')?args[args.indexOf('--out')+1]:'tests/fixtures/gfx_xb2a/building_hashes.json',text=JSON.stringify(hashes,null,2)+'\n';
fs.writeFileSync(out,text);console.log(JSON.stringify({out,sha256:createHash('sha256').update(text).digest('hex')}));
