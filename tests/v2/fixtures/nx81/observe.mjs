// Read-only worker observations and explicit negative controls. The oracle is
// imported by the acceptance entry point without a loader transform or mock.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { after, before } from 'node:test';
import { tracingChannel } from 'node:diagnostics_channel';

const file = path.join(process.env.NX81_TRACE_DIR, 'workers.jsonl');
const mode = process.env.NX81_CONTROL_MODE;
const emit = (event, extra = {}) => fs.appendFileSync(file, JSON.stringify({
  event, pid: process.pid, ppid: process.ppid, at: performance.now(), ...extra,
}) + '\n');
emit('preload', { context: process.env.NODE_TEST_CONTEXT ?? null, execArgv: process.execArgv });
process.on('exit', code => emit('exit', { code, memory: process.memoryUsage() }));

if (process.env.NODE_TEST_CONTEXT === 'child-v8') {
  const ended = [];
  tracingChannel('node.test').subscribe({
    start: data => emit('test-start', data),
    end: data => { ended.push(data.name); emit('test-end', data); },
    error: data => emit('test-error', { name: data.name, error: String(data.error) }),
  });
  before(() => {
    emit('before');
    if (mode === 'early-exit') process.exit(23);
    if (mode === 'empty-exit') process.exit(0);
  });
  if (mode === 'assertion') after(() => {
    // This fails only after a substantive, complete real authority invocation.
    // It exercises propagation of a child assertion, rather than an exit flag.
    emit('negative-assertion', { ended });
    assert.deepEqual(ended, [], 'NX81 negative control: completed authority inventory must fail this assertion');
  });
  if (mode === 'late-exit') after(() => {
    emit('late-nonzero', { ended });
    process.once('beforeExit', () => { process.exitCode = 23; });
  });
}
