// QA-only: keep old fixed test ports inside P-APPS3's assigned range.
import {registerHooks} from 'node:module';
import {setFlagsFromString} from 'node:v8';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace(
  'config = config || loadConfig({ env, envFile, overrides });',
  'ports={game:15164+((globalThis.__apps3Pair=((globalThis.__apps3Pair??-1)+1)%6)*2),admin:15165+globalThis.__apps3Pair*2};config = config || loadConfig({ env, envFile, overrides });');
 return result;
}});
