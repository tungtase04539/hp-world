import {registerHooks} from 'node:module';
// Sequential server regression suite owns11083..11098; browser owns11080..11082.
registerHooks({load(url,context,next){const result=next(url,context);if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace('config = config || loadConfig({ env, envFile, overrides });',`ports={game:11083+((globalThis.__tourContentPair=((globalThis.__tourContentPair??-1)+1)%8)*2),admin:11084+globalThis.__tourContentPair*2};config = config || loadConfig({ env, envFile, overrides });`);return result;}});
