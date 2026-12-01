// One bounded live DB owner, released by the repeated entry's completion.
// No migration boot: the target remains the only owner of its schema history.
import '../nx07/wasm.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createDb} from '../../../../server/src/db/db.js';
import {sleep} from './process.mjs';
const control = process.argv[2];
const end = Date.now() + 180000;
let db;
try {
  db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  await db.exec('CREATE TABLE nx75_owner (seed integer PRIMARY KEY); INSERT INTO nx75_owner VALUES (75);');
  assert.equal((await db.one('SELECT seed FROM nx75_owner')).seed, 75);
  const readiness = path.join(control, 'competitor-ready.json');
  await fs.writeFile(readiness + '.pending', JSON.stringify({pid: process.pid, at: Date.now(), seed: 75}) + '\n');
  await fs.rename(readiness + '.pending', readiness);
  let released = false;
  while (Date.now() < end) {
    try {await fs.access(path.join(control, 'competitor-release')); released = true; break;}
    catch (error) {if (error.code !== 'ENOENT') throw error;}
    await sleep(10);
  }
  assert.equal(released, true, 'competitor must be released before its deadline');
} finally {
  await db?.close();
  await fs.writeFile(path.join(control, 'competitor-closed.json'), JSON.stringify({at: Date.now()}) + '\n');
}
