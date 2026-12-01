import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {envSkip} from './env_gate.mjs';

export const NX20_INPUTS_VERSION = 1;
const FIXTURES = fileURLToPath(new URL('../fixtures/nx20/', import.meta.url));
const MANIFEST_SHA256 = 'c09d7833f759640e32ec4c409492efb1ada16565014c3842ffbc3f76d5f9b1bc';
const INPUTS = {xd3:'XD3_INPUT', g4b:'G4B_INPUT', g5a:'HPW_G5A_ATTACH',
  g5b:'G5b legacy fixture override', g5d:'G5D_INPUT', g7:'G7_D3_DATA'};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const lf = text => text.replaceAll('\r\n', '\n');
const safe = name => typeof name === 'string' && name.length > 0 &&
  !path.posix.isAbsolute(name) && !name.includes('\\') && !name.includes(':') &&
  name.split('/').every(part => part && part !== '.' && part !== '..');

// No host reads at import. Overrides are strict original-source inputs; callers
// retain ownership. Defaults materialize verified raw bytes in an owned temp dir.
export function resolveNx20Inputs(group, {override} = {}) {
  const fail = (member, message) => {
    const input = INPUTS[group] || group;
    const diagnostic = override === undefined ? '' : (envSkip(input, {
      missing:[String(override) + '/' + member], owner:'NX20/' + group,
      hint:'supply the complete original source directory; invalid overrides never fall back',
    }) || `ENV ${input}: invalid explicit input (owner NX20/${group})`);
    throw Error(`NX20 ${group}/${member}: ${message}${diagnostic ? '; ' + diagnostic : ''}`);
  };
  const regular = file => {
    if (!fs.lstatSync(file).isFile()) throw Error('required regular file');
    return fs.readFileSync(file);
  };
  let manifest;
  try {
    const text = lf(regular(path.join(FIXTURES, 'manifest.json')).toString('utf8'));
    manifest = JSON.parse(text);
    if (manifest.version !== NX20_INPUTS_VERSION) throw Error('unsupported fixture version ' + manifest.version);
    if (sha(text) !== MANIFEST_SHA256) throw Error('fixture manifest SHA256 mismatch');
  } catch (error) { fail('manifest.json', error.message); }
  if (!Object.hasOwn(INPUTS, group) || !Array.isArray(manifest.groups[group])) fail('manifest.json', 'unknown input group');
  const explicit = override !== undefined;
  let dir;
  if (explicit) {
    try {
      if (typeof override !== 'string' || !override.trim()) throw Error('empty explicit override');
      dir = path.resolve(override);
      if (!fs.lstatSync(dir).isDirectory()) throw Error('required source directory');
    } catch (error) { fail('<directory>', error.message); }
  }
  const data = manifest.groups[group].map(record => {
    const member = record.member;
    try {
      if (!safe(member) || !safe(record.stored)) throw Error('unsafe fixture member');
      let bytes;
      if (explicit) {
        // Reject links in member ancestors as well as the file itself.
        let current = dir;
        for (const component of member.split('/')) {
          current = path.join(current, component);
          if (fs.lstatSync(current).isSymbolicLink()) throw Error('source link is not a regular input');
        }
        bytes = regular(path.join(dir, member));
      } else {
        const stored = regular(path.join(FIXTURES, record.stored));
        if (stored.length !== record.storedBytes || sha(stored) !== record.storedSha256) throw Error('compressed fixture SHA256/size mismatch');
        bytes = gunzipSync(stored, {maxOutputLength: record.rawBytes});
      }
      if (bytes.length !== record.rawBytes || sha(bytes) !== record.rawSha256) throw Error('raw source SHA256/size mismatch');
      const text = lf(bytes.toString('utf8'));
      if (sha(text) !== record.textLFSha256) throw Error('canonical LF text SHA256 mismatch');
      if (record.semanticSha256 && sha(JSON.stringify(JSON.parse(text))) !== record.semanticSha256) throw Error('semantic JSON SHA256 mismatch');
      return [member, bytes];
    } catch (error) { fail(member, error.message); }
  });
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    if (!explicit && dir) {
      try { fs.rmSync(dir, {recursive:true, force:true}); }
      catch (error) { fail('<temporary directory>', error.message); }
    }
    disposed = true;
  };
  if (!explicit) {
    try {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx20-' + group + '-'));
      for (const [member, bytes] of data) {
        const file = path.join(dir, member);
        fs.mkdirSync(path.dirname(file), {recursive:true});
        fs.writeFileSync(file, bytes);
      }
    } catch (error) { dispose(); fail('<temporary directory>', error.message); }
  }
  return {dir, dispose};
}
