// Keep existing regression helpers inside this task's allocated listener range.
import {registerHooks} from 'node:module';
registerHooks({load(url, context, nextLoad) {
  const loaded = nextLoad(url, context);
  if (url.endsWith('/server/test/helpers/client.mjs')) {
    loaded.source = String(loaded.source).replace('ports: { game: 0, admin: 0 }',
      'ports: { game: 10220 + ((globalThis.__preC2bPortPair = ((globalThis.__preC2bPortPair ?? -1) + 1) % 9) * 2), admin: 10221 + globalThis.__preC2bPortPair * 2 }');
  }
  return loaded;
}});
