// QA only: owned loopback ports and the documented Windows/PGlite workaround.
import {registerHooks} from 'node:module';
import {setFlagsFromString} from 'node:v8';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1');
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace(
  'config = config || loadConfig({ env, envFile, overrides });',
  `ports={game:13790+((globalThis.__ov9cPair=((globalThis.__ov9cPair??-1)+1)%4)*2),admin:13791+globalThis.__ov9cPair*2};config = config || loadConfig({ env, envFile, overrides });`);
 return result;
}});
