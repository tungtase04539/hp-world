import {registerHooks} from 'node:module';
registerHooks({load(url,context,next){
  const result=next(url,context);
  if(url.endsWith('/server/test/helpers/client.mjs'))result.source=String(result.source).replace(
    'ports: { game: 0, admin: 0 }, ...opts',
    '...opts, ports: {game:10220+((globalThis.__c2bPair=((globalThis.__c2bPair??-1)+1)%9)*2),admin:10221+globalThis.__c2bPair*2}');
  return result;
}});
