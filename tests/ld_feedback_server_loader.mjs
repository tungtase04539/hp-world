// Run the server fixture tests from a worktree without installing dependencies
// into the restricted checkout. Only bare packages missing locally are resolved
// from the existing, owner-managed checkout's server node_modules.
import { registerHooks, createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const root=process.env.HPW_SERVER_DEPS;
if(!root) throw new Error('Set HPW_SERVER_DEPS to an installed server directory');
const donor=createRequire(path.join(root,'package.json'));
registerHooks({
  resolve(specifier,context,nextResolve) {
    try { return nextResolve(specifier,context); }
    catch(error) {
      if(error.code!=='ERR_MODULE_NOT_FOUND' || specifier.startsWith('.') || specifier.startsWith('/') || specifier.startsWith('node:')) throw error;
      if(specifier==='ws' && context.conditions.includes('import'))
        return {url:pathToFileURL(path.join(root,'node_modules/ws/wrapper.mjs')).href,shortCircuit:true};
      return {url:pathToFileURL(donor.resolve(specifier)).href,shortCircuit:true};
    }
  },
});
