import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { offGraph } from '../../../tools/qa/i1_offgraph.mjs';
import { sourceClosure } from '../../helpers/nx21_port_isolation.mjs';

// Copy a parser-derived source closure, not the whole checkout or its Git DB,
// dependencies or assets. This also works when the source itself has no Git.
export function sourceExport(root) {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
  const graph = offGraph(root, { readFile: read });
  const producers = fs.readdirSync(path.join(root, 'js/jobs4/port')).filter(name => name.endsWith('.js')).map(name => 'js/jobs4/port/' + name);
  const seeds = [...graph.files, ...graph.gated.map(edge => edge.file), ...producers,
    'content/v2/jobs_port.json', 'content/v2/jobs.json',
    'tests/v2/g3a_isolation.test.mjs', 'tests/v2/g3c_isolation.test.mjs',
    'tests/v2/nx21_port_isolation.test.mjs', 'tests/fixtures/nx21/source_export.mjs',
    'tests/fixtures/nx21/register.mjs', 'tests/fixtures/nx21/loader.mjs', 'tests/fixtures/nx21/probe.mjs',
    'tests/net/register.mjs', 'tests/net/loader.mjs', 'tests/net/stubs/world.js', 'tests/net/stubs/device.js'];
  const sources = sourceClosure(read, seeds);
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nx21-source-'));
  let bytes = 0;
  try {
    for (const [file, source] of sources) {
      fs.mkdirSync(path.dirname(path.join(directory, file)), { recursive: true });
      fs.writeFileSync(path.join(directory, file), source); bytes += Buffer.byteLength(source);
    }
    return { directory, files: sources.size, bytes, dispose: () => fs.rmSync(directory, { recursive: true, force: true }) };
  } catch (error) { fs.rmSync(directory, { recursive: true, force: true }); throw error; }
}
