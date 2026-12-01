import fs from 'node:fs';
import path from 'node:path';
import {runAttempt} from './repeat.mjs';
import {entries} from './nx76_evidence.mjs';
const out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:false});
const mode=process.argv[3]??'isolated';
const rows=[];for(const entry of entries){const row=await runAttempt(entry,{mode,run:1,out});rows.push(row);console.log(JSON.stringify({entry:entry.id,elapsedMs:row.elapsedMs,complete:row.complete,exit:row.exit,signal:row.signal,tap:row.tap.counts,errors:row.cleanupErrors}));}

process.exitCode=rows.every(row=>row.complete)?0:1;
