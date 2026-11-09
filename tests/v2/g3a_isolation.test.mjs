import test from 'node:test';
import { assertPortIsolation, assertHistoricalPortIsolation } from '../helpers/nx21_port_isolation.mjs';
import { STRICT } from '../helpers/env_gate.mjs';

export function assertG3aIsolation(options = {}) {
  return assertPortIsolation({ ...options, consumer: 'G3a' });
}

export function auditG3aHistory(options = {}) {
  return assertHistoricalPortIsolation({ ...options, scope: 'g3a' });
}

test('G3a current port integration boundary: default graph, flag, inert imports and contracts', { timeout: 45000 }, async () => {
  await assertG3aIsolation();
});

test('G3a historical executable equality audit is explicit opt-in', t => {
  const result = auditG3aHistory();
  if (!result) t.diagnostic(`NX21 history unrequested (strict=${Number(STRICT)}): set HP_G3A_BASE or NX21_HISTORICAL_ROOT to audit the historical boundary; current invariants ran independently`);
});
