// INTEG2: immutable single-module replay for geometry provenance, never runtime.
import {execFileSync} from 'node:child_process';
let source;
export function initialize({ref}) { source=execFileSync('git',['show',ref+':js/lm/thptnq_campus.js'],{cwd:process.cwd(),encoding:'utf8',timeout:30000,maxBuffer:8<<20}); }
export async function load(url,context,nextLoad){ if(url.endsWith('/js/lm/thptnq_campus.js'))return {format:'module',source,shortCircuit:true};return nextLoad(url,context); }
