import fs from 'node:fs';
import fsp from 'node:fs/promises';
import childProcess from 'node:child_process';
import {registerHooks, syncBuiltinESMExports} from 'node:module';
import {pathToFileURL} from 'node:url';

const target = pathToFileURL(process.argv[2]).href;
const source = fs.readFileSync(process.argv[2], 'utf8');
registerHooks({load(url, context, nextLoad) {
  return url === target ? {format: 'module', source, shortCircuit: true} : nextLoad(url, context);
}});
const deny = () => { throw Error('import performed I/O'); };
for (const name of ['readFileSync', 'readFile', 'readdirSync', 'readdir', 'statSync', 'lstatSync', 'openSync',
  'writeFileSync', 'writeFile', 'mkdirSync', 'mkdir', 'createWriteStream']) fs[name] = deny;
for (const name of ['readFile', 'readdir', 'stat', 'lstat', 'open', 'writeFile', 'mkdir']) fsp[name] = deny;
for (const name of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) childProcess[name] = deny;
process.exit = deny;
syncBuiltinESMExports();
process.argv = [process.execPath, '/inert-import.mjs', '--unknown', '--json', '/must-not-write'];
await import(target);
