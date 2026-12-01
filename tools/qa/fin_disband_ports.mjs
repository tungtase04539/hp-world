import {registerHooks} from 'node:module';
import v8 from 'node:v8';
// Local Node24/PGlite JIT workaround; no production runtime flags changed.
v8.setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1');
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace('config = config || loadConfig({ env, envFile, overrides });',`ports={game:12370+((globalThis.__finDisbandPair=((globalThis.__finDisbandPair??-1)+1)%5)*2),admin:12371+globalThis.__finDisbandPair*2};config = config || loadConfig({ env, envFile, overrides });`);
 return result;
}});
