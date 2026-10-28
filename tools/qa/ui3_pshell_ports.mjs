// QA only: same Windows/PGlite lifecycle bound as ov9c_ports, own 15110-15119.
import {registerHooks} from 'node:module';
import {setFlagsFromString} from 'node:v8';
import fs from 'node:fs';
// Tier tests import the real device module; keep document absent so atlas tests
// retain their existing pure pixel path rather than a synthetic 2D canvas.
if(process.argv.some(arg=>arg.endsWith('d13_tier.test.mjs')))globalThis.window??={};
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
registerHooks({load(url,context,next){
  const result=next(url,context);
  if(url.endsWith('/server/src/main.js'))result.source=fs.readFileSync(new URL(url),'utf8').replace(
    'config = config || loadConfig({ env, envFile, overrides });',
    'ports={game:15110+((globalThis.__pshellPair=((globalThis.__pshellPair??-1)+1)%4)*2),admin:15111+globalThis.__pshellPair*2};config = config || loadConfig({ env, envFile, overrides });');
  if(url.endsWith('/tests/ov9a_http.test.mjs'))result.source=fs.readFileSync(new URL(url),'utf8').replaceAll('13738','15118');
  return result;
}});
