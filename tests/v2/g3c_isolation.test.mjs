import test from 'node:test';
import { assertPortIsolation, assertHistoricalPortIsolation } from '../helpers/nx21_port_isolation.mjs';
import { STRICT } from '../helpers/env_gate.mjs';

export function assertG3cIsolation(options = {}) {
  return assertPortIsolation({ ...options, consumer: 'G3c' });
}

export function auditG3cHistory(options = {}) {
  return assertHistoricalPortIsolation({ ...options, scope: 'g3c' });
}

test('G3c current port integration boundary: default graph, flag, inert imports and contracts', { timeout: 45000 }, async () => {
  await assertG3cIsolation();
});

test('G3c historical delivered G3a bytes audit is explicit opt-in', t => {
  const result = auditG3cHistory();
  if (!result) t.diagnostic(`NX21 history unrequested (strict=${Number(STRICT)}): set HP_G3A_BASE or NX21_HISTORICAL_ROOT to audit the historical boundary; current invariants ran independently`);
});
