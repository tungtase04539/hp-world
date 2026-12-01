// QA-only Windows/PGlite stability and FIX-SET loopback port isolation.
import {registerHooks} from 'node:module';
import {setFlagsFromString} from 'node:v8';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace(
  'config = config || loadConfig({ env, envFile, overrides });',
  'ports={game:16840+((globalThis.__fixsetPair=((globalThis.__fixsetPair??-1)+1)%5)*2),admin:16841+globalThis.__fixsetPair*2};config = config || loadConfig({ env, envFile, overrides });');
 return result;
}});
