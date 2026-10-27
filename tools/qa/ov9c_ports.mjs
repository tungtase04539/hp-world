// QA only: owned loopback ports and the documented Windows/PGlite workaround.
import {registerHooks} from 'node:module';
import {setFlagsFromString} from 'node:v8';
// Node24/Windows can tear down lazy PGlite code while V8 still owns its JIT
// allocation. Eager single-thread compilation and retaining Wasm code until
// worker exit bound that lifecycle; SQL, database instances and assertions stay
// unchanged. This preload is never imported by the production image.
const wasmFlags='--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc';
setFlagsFromString(wasmFlags);
// Bot forks replace execArgv. Their HTTP client also uses Wasm (undici/llhttp),
// so propagate the same QA lifecycle bound explicitly to those processes.
if(process.env.FINAL_REG1_OUT&&!process.env.HPBOT_EXEC_ARGV)process.env.HPBOT_EXEC_ARGV=wasmFlags;
const gamePort=process.env.FINAL_REG1_OUT?(process.env.FINAL_REG1_BOT_PROBE==='1'?14424:14430):13790;
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace(
  'config = config || loadConfig({ env, envFile, overrides });',
  `ports={game:${gamePort}+((globalThis.__ov9cPair=((globalThis.__ov9cPair??-1)+1)%4)*2),admin:${gamePort+1}+globalThis.__ov9cPair*2};config = config || loadConfig({ env, envFile, overrides });`);
 return result;
}});
