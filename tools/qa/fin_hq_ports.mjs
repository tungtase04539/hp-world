// QA only: isolate all server sockets and bound PGlite Wasm compilation.
import {registerHooks} from 'node:module';
import v8 from 'node:v8';
v8.setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1');
registerHooks({load(url,context,next){
 const r=next(url,context);
 if(url.endsWith('/server/src/main.js'))r.source=String(r.source).replace('config = config || loadConfig({ env, envFile, overrides });',`ports={game:12330+((globalThis.__finHqPair=((globalThis.__finHqPair??-1)+1)%5)*2),admin:12331+globalThis.__finHqPair*2};config = config || loadConfig({ env, envFile, overrides });`);
 return r;
}});
