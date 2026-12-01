import {register} from 'node:module';
import {closeDiagnostic} from './diag_launch.mjs';
register('./diag_loader.mjs',import.meta.url);
let stopping=false;
async function stop(error,code){
  if(stopping)return;stopping=true;
  console.error(error?.stack??error);
  try{await closeDiagnostic(error);}finally{process.exit(code);}
}
process.once('uncaughtException',error=>{void stop(error,1);});
process.once('unhandledRejection',error=>{void stop(error,1);});
process.once('SIGTERM',()=>{void stop(Error('NX34b diagnostic deadline'),124);});
