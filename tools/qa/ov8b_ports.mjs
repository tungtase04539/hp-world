// QA-only test isolation; never imported by the production image entrypoint.
import {registerHooks} from 'node:module';
import {setFlagsFromString} from 'node:v8';
// Documented Node24/PGlite teardown workaround, without changing assertions.
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1');
registerHooks({load(url, context, next) {
 const r=next(url,context);
 if(url.endsWith('/server/src/main.js'))r.source=String(r.source).replace(
  'config = config || loadConfig({ env, envFile, overrides });',
  `ports={game:13290+((globalThis.__ov8bPair=((globalThis.__ov8bPair??-1)+1)%4)*2),admin:13291+globalThis.__ov8bPair*2};config = config || loadConfig({ env, envFile, overrides });`);
 return r;
}});
