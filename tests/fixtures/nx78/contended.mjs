import {register} from 'node:module';
import {execFileSync} from 'node:child_process';
import {saveEvents,prlimitAvailable} from './resources.mjs';

if (!prlimitAvailable) throw new Error('NX78_PRLIMIT_ABSENT');

// This preload applies to the test-file process too. No competitor process or
// second loader replaces the repository's original net/register.mjs preload.
if (process.env.NODE_TEST_CONTEXT) {
  // A bounded control child sets only this file process's soft limit.
  const hard = execFileSync('/usr/bin/prlimit',['--pid',String(process.pid),'--nofile','--noheadings','--raw','--output','HARD'],{encoding:'utf8',timeout:5000}).trim();
  execFileSync('/usr/bin/prlimit',['--pid',String(process.pid),`--nofile=96:${hard}`],{timeout:5000});
  register('./consumer-loader.mjs',import.meta.url,{data:{contended:true}});
  process.once('exit',()=>{
    if (process.env.NX78_COMPETITOR_STATE) saveEvents(process.env.NX78_COMPETITOR_STATE);
  });
}
