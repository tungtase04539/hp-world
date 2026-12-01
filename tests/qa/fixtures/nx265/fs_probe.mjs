// Load the reporter in an owned child. All subsequent file/process operations
// are denied or served from the supplied in-memory fixture, including legacy IO.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import childProcess from 'node:child_process';
import {registerHooks, syncBuiltinESMExports} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';

const request = JSON.parse(fs.readFileSync(0, 'utf8'));
// JSON cannot carry these numbers; construct only the requested numeric mutation
// inside this denied-IO child to exercise the public builder's finite checks.
if (request.nonfinite) {
  const {field, value} = request.nonfinite;
  request.input.runs[0].rows[0][field] = value === 'NaN' ? NaN : Infinity;
}
const target = pathToFileURL(path.resolve(process.argv[2])).href;
const source = fs.readFileSync(fileURLToPath(target), 'utf8');
const files = new Map(Object.entries(request.files || {}));
const effects = [], writes = new Map();
const messages = [];
console.log = (...args) => messages.push(args.map(String).join(' '));
const key = value => value instanceof URL ? fileURLToPath(value) : String(value);
const deny = (operation, args) => {
  effects.push({operation, path: key(args[0])});
  throw Error(`denied import IO: ${operation}`);
};
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier === target) return {url: target, shortCircuit: true};
  return nextResolve(specifier, context);
}, load(url, context, nextLoad) {
  if (url === target) return {format: 'module', source, shortCircuit: true};
  if (url.startsWith('node:')) return nextLoad(url, context);
  throw Error('reporter imported another file');
}});
const virtual = request.mode === 'build';
for (const name of ['readFileSync', 'readFile', 'readdirSync', 'readdir', 'existsSync', 'accessSync',
  'access', 'statSync', 'stat', 'lstatSync', 'lstat', 'openSync', 'open', 'realpathSync', 'realpath',
  'readlinkSync', 'readlink', 'opendirSync', 'opendir', 'createReadStream', 'watch', 'watchFile',
  'readSync', 'read', 'readvSync', 'readv', 'fstatSync', 'fstat']) {
  fs[name] = (...args) => {
    if (!virtual) return deny(name, args);
    effects.push({operation: name, path: key(args[0])});
    const filename = key(args[0]);
    if (name === 'existsSync') return files.has(filename) || [...files.keys()].some(f => f.startsWith(filename));
    if (name === 'readdirSync') return [...new Set([...files.keys()].filter(f => f.startsWith(filename))
      .map(f => path.relative(filename, f).split(path.sep)[0]))];
    if (name === 'readFileSync' && files.has(filename)) {
      return args[1] ? files.get(filename) : Buffer.from(files.get(filename));
    }
    throw Object.assign(Error('fixture has no such input'), {code: 'ENOENT'});
  };
}
for (const name of ['writeFileSync', 'writeFile', 'appendFileSync', 'appendFile', 'mkdirSync', 'mkdir',
  'createWriteStream', 'renameSync', 'rename', 'unlinkSync', 'unlink', 'rmSync', 'rm', 'rmdirSync', 'rmdir',
  'copyFileSync', 'copyFile', 'cpSync', 'cp', 'truncateSync', 'truncate', 'linkSync', 'link',
  'symlinkSync', 'symlink', 'chmodSync', 'chmod', 'chownSync', 'chown', 'utimesSync', 'utimes',
  'writeSync', 'write', 'writevSync', 'writev', 'ftruncateSync', 'ftruncate', 'fsyncSync', 'fsync', 'fdatasyncSync', 'fdatasync']) {
  fs[name] = (...args) => {
    if (!virtual) return deny(name, args);
    effects.push({operation: name, path: key(args[0])});
    if (name === 'writeFileSync') writes.set(key(args[0]), String(args[1]));
    else if (name !== 'mkdirSync') return deny(name, args);
  };
}
for (const name of Object.keys(fsp)) if (typeof fsp[name] === 'function') fsp[name] = (...args) => deny(`promises.${name}`, args);
for (const name of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) {
  childProcess[name] = (...args) => deny(name, args);
}
process.exit = (...args) => deny('exit', args);
syncBuiltinESMExports();
process.argv = [process.execPath, request.mode === 'cli-default' ? fileURLToPath(target) : '/nx265-inert-entry.mjs'];
let result;
try {
  const namespace = await import(target);
  if (request.mode === 'build') {
    const before = JSON.stringify(request.input);
    const report = namespace.buildD13Report ? namespace.buildD13Report(request.input) : {
      summary: JSON.parse([...writes].find(([file]) => file.endsWith('d13-summary.json'))?.[1] || '{}'),
      markdown: [...writes].find(([file]) => file.endsWith('CULLING.md'))?.[1] || '',
    };
    result = {report, mutated: JSON.stringify(request.input) !== before};
  } else result = {exports: Object.keys(namespace), additionalViews: namespace.D13_ADDITIONAL_VIEWS,
    cliExitCode: process.exitCode ?? 0};
} catch (error) { result = {error: error.message}; }
process.exitCode = 0;
process.stdout.write(JSON.stringify({...result, effects, messages}) + '\n');
