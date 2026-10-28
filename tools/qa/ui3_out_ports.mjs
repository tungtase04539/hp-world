// QA-only: avoid other UI3 tasks' listeners and the documented Windows Wasm JIT race.
import {registerHooks} from 'node:module';
import {setFlagsFromString} from 'node:v8';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace(
  'config = config || loadConfig({ env, envFile, overrides });',
  'ports={game:15444,admin:15445};config = config || loadConfig({ env, envFile, overrides });');
 return result;
}});
