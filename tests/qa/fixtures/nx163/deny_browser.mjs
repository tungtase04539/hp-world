import {registerHooks} from 'node:module';
registerHooks({resolve(specifier, context, next) {
  if (/playwright|(?:^|\/)pw\.mjs(?:$|\?)/.test(specifier)) throw Error('unexpected_browser_import');
  return next(specifier, context);
}});
