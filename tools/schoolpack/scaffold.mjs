#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LEVEL_SPAN, defaultsFor, validatePack, validateIndex, validateUniqueness } from '../../js/schoolpack/schema.js';
import { validate, formatIssue } from './validate.mjs';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const PACKS = 'content/schoolpacks';
const usage = 'usage: scaffold.mjs --id id --short short --level THPT|THCS --name name [--lm key] [--register] [--root dir] [--force]\n       scaffold.mjs --id id --register [--root dir]';
const writeJson = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function substitute(value, tokens) {
  const replace = s => s.replace(/\{(id|short|name)\}/g, (token, key) => tokens[key] ?? token);
  if (typeof value === 'string') return replace(value);
  if (Array.isArray(value)) return value.map(v => substitute(v, tokens));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [replace(k), substitute(v, tokens)]));
  return value;
}

export function main(args = process.argv.slice(2)) {
  const opts = {};
  try {
    const valueOptions = new Set(['--id', '--short', '--level', '--name', '--lm', '--root']);
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '--force' || arg === '--register') opts[arg.slice(2)] = true;
      else if (valueOptions.has(arg)) {
        if (!args[i + 1] || args[i + 1].startsWith('--') || Object.hasOwn(opts, arg.slice(2))) throw new Error('option_value');
        opts[arg.slice(2)] = args[++i];
      } else throw new Error('argument');
    }
    if (!/^[a-z0-9_]{3,40}$/.test(opts.id ?? '') || opts.id.startsWith('_')) throw new Error('id');
    const root = path.resolve(opts.root ?? REPO), rel = PACKS + '/' + opts.id;
    const dir = path.join(root, rel), indexFile = path.join(root, PACKS, 'index.json');
    const existing = fs.existsSync(dir);
    const registerOnly = opts.register && !['short', 'level', 'name', 'lm'].some(k => Object.hasOwn(opts, k));
    if (registerOnly) {
      if (!existing) { console.error(rel + '/pack.json: missing_file'); return 1; }
    } else {
      if (!/^[a-z]{2,6}$/.test(opts.short ?? '') || !Object.hasOwn(LEVEL_SPAN, opts.level ?? '')
          || typeof opts.name !== 'string' || !opts.name.trim()) throw new Error('required_options');
      if (opts.lm !== undefined && !/^[a-z][a-z0-9_]*$/.test(opts.lm)) throw new Error('lm');
      if (existing && !opts.force) { console.error(rel + ': exists'); return 1; }
      const template = path.join(root, PACKS, '_template');
      const tokens = { id: opts.id, short: opts.short, name: opts.name.trim().replace(/\s+/gu, ' ').normalize('NFC') };
      const pending = [];
      function collect(base, suffix = '') {
        for (const entry of fs.readdirSync(base, { withFileTypes: true }).sort((a, b) => order(a.name, b.name))) {
          if (entry.isSymbolicLink()) throw new Error('template_symlink');
          const full = path.join(base, entry.name), name = path.join(suffix, entry.name);
          if (entry.isDirectory()) collect(full, name);
          else if (entry.isFile()) {
            const raw = fs.readFileSync(full, 'utf8');
            let result;
            if (entry.name.endsWith('.json')) {
              result = substitute(JSON.parse(raw), tokens);
              if (name === 'pack.json') {
                result.level = opts.level; result.gradeSpan = LEVEL_SPAN[opts.level];
                result.map.lmKey = opts.lm ?? null;
                result.map.schoolsLayerKey = opts.lm ?? null;
              }
            } else result = substitute(raw, tokens);
            pending.push({ name, result });
          }
        }
      }
      collect(template);
      const pack = pending.find(f => f.name === 'pack.json')?.result;
      const problems = validatePack(pack);
      const otherPacks = [];
      for (const e of fs.readdirSync(path.join(root, PACKS), { withFileTypes: true })) {
        if (!e.isDirectory() || e.name.startsWith('_') || e.name === opts.id) continue;
        otherPacks.push(JSON.parse(fs.readFileSync(path.join(root, PACKS, e.name, 'pack.json'), 'utf8')));
      }
      problems.push(...validateUniqueness([...otherPacks, pack]));
      if (problems.length) {
        for (const e of problems) console.error(rel + '/pack.json:' + e.path + ' ' + e.code);
        return 1;
      }
      // All arguments, substitutions and namespaces are checked before writes.
      if (existing) fs.rmSync(dir, { recursive: true });
      fs.mkdirSync(dir, { recursive: true });
      for (const { name, result } of pending) {
        const full = path.join(dir, name);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        if (typeof result === 'string') fs.writeFileSync(full, result.normalize('NFC'));
        else writeJson(full, result);
      }
      console.log(rel + '/pack.json: created');
    }
    if (!opts.register) return 0;
    const result = validate({ root, id: opts.id, register: true });
    for (const issue of result.issues) console.log(formatIssue(issue));
    if (!result.ok) return 1;
    const pack = JSON.parse(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8'));
    const index = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
    const entry = { id: pack.id, short: pack.short, path: rel + '/pack.json', level: pack.level, tierLevel: pack.tierLevel, flag: defaultsFor(pack).flag };
    index.packs = [...index.packs.filter(p => p.id !== pack.id), entry].sort((a, b) => order(a.id, b.id));
    const problems = validateIndex(index);
    if (problems.length) {
      for (const e of problems) console.error(PACKS + '/index.json:' + e.path + ' ' + e.code);
      return 1;
    }
    const temporary = path.join(root, PACKS, 'index.pending.json');
    writeJson(temporary, index);
    fs.renameSync(temporary, indexFile);
    console.log(rel + '/pack.json: registered');
    return 0;
  } catch (error) {
    console.error(usage + ' (' + error.message + ')');
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = main();
