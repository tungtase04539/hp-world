// Optional baseline replay: load the exact exported base source at its original
// URL, so all relative imports and the real I1d mount path stay unchanged.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const source = readFileSync(process.env.NX43_BASE_SOURCE, 'utf8');
const origin = new URL('../../../../js/phone/origin.js', import.meta.url).href;
registerHooks({load(url, context, next) {
  return url === origin ? {format:'module', source, shortCircuit:true} : next(url, context);
}});
