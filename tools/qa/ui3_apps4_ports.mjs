// QA only. Never loaded by product; isolate HTTP tests in P-APPS4's allocation.
import { registerHooks } from 'node:module';
import { setFlagsFromString } from 'node:v8';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
registerHooks({ load(url, context, next) {
  const result = next(url, context);
  if (url.endsWith('/server/src/main.js')) result.source = String(result.source).replace(
    'config = config || loadConfig({ env, envFile, overrides });',
    'ports={game:15182+((globalThis.__apps4Pair=((globalThis.__apps4Pair??-1)+1)%4)*2),admin:15183+globalThis.__apps4Pair*2};config = config || loadConfig({ env, envFile, overrides });');
  return result;
} });
