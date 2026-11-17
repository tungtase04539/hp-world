// Job-local wrapper: the pinned selector is unchanged. Existing fixtures can
// retain Node handles after their assertions, so force exit at each test group.
import childProcess from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
const spawnSync=childProcess.spawnSync;
childProcess.spawnSync=function(command,args,options){
  if(args?.includes('--test')&&!args.includes('--test-force-exit'))args=['--test-force-exit',...args];
  return spawnSync.call(this,command,args,options);
};
syncBuiltinESMExports();
const {main}=await import('/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs');
process.exitCode=await main(process.argv.slice(2));
