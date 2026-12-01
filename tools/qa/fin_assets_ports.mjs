// Test-only isolation for serial npm server tests, never loaded by production.
import {registerHooks} from 'node:module';
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(url.endsWith('/server/src/main.js'))result.source=String(result.source).replace(
  'config = config || loadConfig({ env, envFile, overrides });',
  `ports={game:12386+((globalThis.__finAssetsPair=((globalThis.__finAssetsPair??-1)+1)%7)*2),admin:12387+globalThis.__finAssetsPair*2};
  config = config || loadConfig({ env, envFile, overrides });`);
 return result;
}});
