import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {register} from 'node:module';
// Preloads executed before this tracer must also be explicitly pinned.
const file=new URL(import.meta.url);
fs.appendFileSync(process.env.CD12RA_TRACE,JSON.stringify({url:file.href,diskHash:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),preload:true})+'\n');
register('./trace_loader.mjs',import.meta.url);
