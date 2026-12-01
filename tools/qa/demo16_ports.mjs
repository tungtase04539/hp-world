import {registerHooks} from 'node:module';
// Sequential server tests only; Compose/browser use 11733-11735 separately.
registerHooks({load(url,context,next){
 const r=next(url,context);
 if(url.endsWith('/server/src/main.js'))r.source=String(r.source).replace('config = config || loadConfig({ env, envFile, overrides });',`ports={game:11740+((globalThis.__demo16Pair=((globalThis.__demo16Pair??-1)+1)%5)*2),admin:11741+globalThis.__demo16Pair*2};config = config || loadConfig({ env, envFile, overrides });`);
 return r;
}});
