// QA only: bound Wasm compilation and isolate socket tests from browser Compose.
import {registerHooks} from 'node:module';
import v8 from 'node:v8';
v8.setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1');
registerHooks({load(url,context,next){
 const r=next(url,context);
 if(url.endsWith('/server/src/main.js'))r.source=String(r.source).replace('config = config || loadConfig({ env, envFile, overrides });',`ports={game:12556+((globalThis.__ov7bPair=((globalThis.__ov7bPair??-1)+1)%2)*2),admin:12557+globalThis.__ov7bPair*2};config = config || loadConfig({ env, envFile, overrides });`);
 return r;
}});
