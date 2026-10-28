// Test-only isolation; never imported by the production image or Pages.
import {registerHooks} from 'node:module';
import {setFlagsFromString} from 'node:v8';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace(
  'config = config || loadConfig({ env, envFile, overrides });',
  'ports={game:16734+((globalThis.__onlinePair=((globalThis.__onlinePair??-1)+1)%3)*2),admin:16735+globalThis.__onlinePair*2};config = config || loadConfig({ env, envFile, overrides });');
 return result;
}});
