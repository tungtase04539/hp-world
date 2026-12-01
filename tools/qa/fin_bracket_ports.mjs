// QA only. Keep production flags unchanged; serialize PGlite's Wasm compilation
// on the shared Windows Node24 runner and isolate this package's listeners.
import v8 from 'node:v8';
import {registerHooks} from 'node:module';
v8.setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1');
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace(
  'config = config || loadConfig({ env, envFile, overrides });',
  'ports={game:12344+((globalThis.__finBracketPair=((globalThis.__finBracketPair??-1)+1)%7)*2),admin:12345+globalThis.__finBracketPair*2};config = config || loadConfig({ env, envFile, overrides });');
 return result;
}});
