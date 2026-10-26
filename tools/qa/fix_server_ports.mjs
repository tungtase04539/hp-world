import {registerHooks} from 'node:module';
// Test-only import hook: one sequential suite owns10880..10897; browser owns10898.
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace(
  'config = config || loadConfig({ env, envFile, overrides });',
  `ports={game:10880+((globalThis.__fixServerPair=((globalThis.__fixServerPair??-1)+1)%9)*2),admin:10881+globalThis.__fixServerPair*2};
  config = config || loadConfig({ env, envFile, overrides });`);
 return result;
}});
