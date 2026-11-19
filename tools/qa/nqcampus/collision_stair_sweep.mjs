// NQCOLLIDE6: standalone runner for historical/head diagnostic sweeps.
import fs from 'node:fs';
import path from 'node:path';
import {prepare} from './collision_audit.mjs';
import {zeroMarginStairSweep} from './collision_stairs.mjs';
const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
const p=await prepare(arg('--root'));
const report=zeroMarginStairSweep(p,{walks:Number(arg('--walks','20')),walkFrames:Number(arg('--walk-frames','2000'))});
const out=arg('--out','E/NQCOLLIDE6-stairs.json');fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log('NQCOLLIDE6_STAIRS '+JSON.stringify({points:report.points,frames:report.frames,stuck:report.stuck.length,rescueStates:report.rescueStates.length,surfaces:report.surfaces,random:report.random,pass:report.pass}));
if(process.argv.includes('--require-safe')&&!report.pass)process.exitCode=2;
