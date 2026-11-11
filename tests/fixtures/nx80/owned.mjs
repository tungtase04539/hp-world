// Ownership belongs to these queue fixtures, not the shared server helpers.
import assert from 'node:assert/strict';
import { Client } from '../../../server/test/core_util.mjs';
import { deadline, until } from './runner.mjs';
export function ownClients(t) {
  const clients = new Set();
  const open = Client.open;
  t.mock.method(Client, 'open', async function (...args) {
    const client = await open.apply(this, args);
    clients.add(client); // Capture before connectPlayer can fail during HELLO/WORLD.
    return client;
  });
  return {
    clients,
    async close() {
      const results = await Promise.allSettled([...clients].map(client => deadline(client.close(), 'owned client close', 3000)));
      const failures = results.filter(result => result.status === 'rejected').map(result => result.reason);
      if (failures.length) {
        await Promise.all([...clients].map(client => deadline(client.terminate(), 'owned client terminate', 1000)));
        throw new AggregateError(failures, 'client close exceeded its deadline');
      }
      assert.ok([...clients].every(client => client.closed && client.ws.readyState === 3), 'all owned client close events observed');
    },
  };
}
export async function stopFixture(server, ownership) {
  // Stop is still attempted if closing a client fails; neither failure is swallowed.
  const errors = [];
  try { await ownership.close(); } catch (error) { errors.push(error); }
  try {
    await until(() => server.app.ws.connections === 0, 'server observed all disconnects');
  } catch (error) { errors.push(error); }
  try { await deadline(server.app.stop(), 'owned app stop'); } catch (error) { errors.push(error); }
  if (errors.length) throw new AggregateError(errors, 'fixture cleanup failed');
}
export { deadline, until };
