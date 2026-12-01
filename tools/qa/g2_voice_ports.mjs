import {registerHooks} from 'node:module';
// Every server started by the sequential G2 regression run stays in its allocation.
registerHooks({load(url,context,next){const r=next(url,context);if(url.endsWith('/server/src/main.js'))r.source=String(r.source).replace('config = config || loadConfig({ env, envFile, overrides });',`ports={game:11664+((globalThis.__g2VoicePair=((globalThis.__g2VoicePair??-1)+1)%8)*2),admin:11665+globalThis.__g2VoicePair*2};config = config || loadConfig({ env, envFile, overrides });`);return r;}});
