import {writeFileSync,appendFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {watchdogReady} from './watchdog.mjs';
const [root,journal]=process.argv.slice(2);
process.on('SIGTERM',()=>{});
setInterval(()=>{
  if(existsSync(root))writeFileSync(join(root,'descendant-tick'),String(process.hrtime.bigint()));
  else appendFileSync(journal,'post-cleanup write\n');
},20);
await watchdogReady;
process.send({descendant:process.pid});
