// QA-only: reserved loopback test sockets and the repository's established
// workaround for Windows Node24/PGlite native Wasm disposal crashes.
import { registerHooks } from 'node:module';
import v8 from 'node:v8';
v8.setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1');
registerHooks({ load(url,context,next) {
  const result = next(url,context);
  if(url.endsWith('/server/test/core.test.js')) result.source=String(result.source).replace("t.listen('127.0.0.1', 0)", "t.listen('127.0.0.1', 12469)");
  if(url.endsWith('/server/src/main.js')) result.source=String(result.source).replace('config = config || loadConfig({ env, envFile, overrides });',
    `ports={game:12470+((globalThis.__anticheatPair=((globalThis.__anticheatPair??-1)+1)%5)*2),admin:12471+globalThis.__anticheatPair*2};config = config || loadConfig({ env, envFile, overrides });`);
  return result;
} });
