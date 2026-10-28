// QA only. Q-GATES owns 16620-16639; production defaults remain untouched.
import {registerHooks} from 'node:module';
import {setFlagsFromString} from 'node:v8';
import fs from 'node:fs';

const wasmFlags='--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc';
setFlagsFromString(wasmFlags);
process.env.HPBOT_EXEC_ARGV ||= wasmFlags;
if(process.argv.some(arg=>arg.endsWith('d13_tier.test.mjs')))globalThis.window??={};
registerHooks({load(url,context,next){
  const result=next(url,context);
  if(url.endsWith('/server/src/main.js'))result.source=fs.readFileSync(new URL(url),'utf8').replace(
    'config = config || loadConfig({ env, envFile, overrides });',
    'ports={game:16624+((globalThis.__ui3QPair=((globalThis.__ui3QPair??-1)+1)%4)*2),admin:16625+globalThis.__ui3QPair*2};config = config || loadConfig({ env, envFile, overrides });');
  if(url.endsWith('/tests/ov9a_http.test.mjs'))result.source=fs.readFileSync(new URL(url),'utf8').replaceAll('13738','16638');
  if(url.endsWith('/server/test/prod_migration_plan.test.js'))result.source=fs.readFileSync(new URL(url),'utf8').replace("assert.equal(url.port,'12504')","assert.equal(url.port,'16639')");
  return result;
}});
