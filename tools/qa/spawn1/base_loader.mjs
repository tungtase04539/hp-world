import {readFile} from 'node:fs/promises';
const root=new URL('../../../',import.meta.url);
const files=new Set(['js/shared/spawns.js','server/src/config.js','server/src/game/spawn.js',
  'server/src/api/join.js','js/net/net.js','js/nq/glue/install.js']);
export async function load(url,context,next) {
  const file=url.startsWith(root.href)?url.slice(root.href.length):'';
  if(files.has(file))return {format:'module',source:await readFile(new URL('E/base/'+file,root),'utf8'),shortCircuit:true};
  return next(url,context);
}
