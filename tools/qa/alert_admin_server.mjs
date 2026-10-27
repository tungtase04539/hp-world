// Isolated child process so browser acceptance restarts the actual game process.
import { bootTestServer } from '../../server/test/helpers/client.mjs';
import { ALERT_CATALOG } from '../../server/src/alert-catalog.js';
let server;
process.on('message', async message => {
  try {
    if (message.type === 'start') {
      server = await bootTestServer(message.overrides, { ports: { game: 12282, admin: 12283 } });
      if (message.seed) for (const kind of Object.keys(ALERT_CATALOG)) {
        await server.app.get('alerts').send(kind, 'PRIVATE Alice 0901234567');
        await server.app.get('alerts').send(kind, 'PRIVATE Bob');
      }
      process.send({ type: 'ready' });
    } else if (message.type === 'stop') {
      await server?.app.stop('browser QA restart'); process.exit(0);
    }
  } catch {
    process.send({ type: 'failed' }); await server?.app.stop('QA failed'); process.exit(1);
  }
});
process.on('disconnect', async () => { await server?.app.stop('parent closed'); process.exit(0); });
