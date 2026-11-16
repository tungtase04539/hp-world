// Keep the pinned selector entry point. Known legacy fixtures retain handles
// after their assertions; close each completed Node test group explicitly.
import childProcess from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
const spawnSync=childProcess.spawnSync;
childProcess.spawnSync=function(command,args,options){
  if(Array.isArray(args)&&args.includes('--test')&&!args.includes('--test-force-exit'))args=['--test-force-exit',...args];
  return spawnSync.call(this,command,args,options);
};
syncBuiltinESMExports();
