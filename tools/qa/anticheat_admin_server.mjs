// Disposable QA identity/evidence fixtures; no remote services or owner keys.
import { bootTestServer } from '../../server/test/helpers/client.mjs';
let server;
process.on('message', async message => {
  try {
    if (message.type === 'start') {
      server = await bootTestServer({ ...message.overrides, ANTICHEAT_LOG_ENABLED: 'true' }, { ports: { game: 12460, admin: 12461 } });
      const { app } = server, svc = app.get('anticheat');
      const id = (await app.db.one("INSERT INTO accounts(kind,age_band) VALUES('guest','18+') RETURNING id")).id;
      const now = Date.now(), session = { accountId: id, joinedAt: now - 120000 };
      for (let i = 0; i < 40; i++) {
        svc.recordPosition(session, { at: now - 120000 + i * 2000, x: -100 + i * 3, z: 100 + Math.sin(i / 4) * 20 });
        svc.recordViolation(session, 'speed');
      }
      svc.recordAction(session, 'quest3:claim', 'ok', { objectId: 'story.1.1' });
      await svc.flush({ traces: true, scores: true });
      // Exercise historical reconstruction from the durable gzip queue, with no
      // dependence on live positions and no network requests.
      await svc.endSession(session);
      process.send({ type: 'ready', id });
    } else if (message.type === 'inspect') {
      const audit = (await server.app.db.query("SELECT action FROM admin_audit WHERE action LIKE 'anticheat_%' ORDER BY id")).rows;
      const sanctions = (await server.app.db.query('SELECT kind FROM sanctions')).rows;
      process.send({ type: 'inspected', audit, sanctions });
    } else if (message.type === 'stop') { await server?.app.stop('anti-cheat QA'); process.exit(0); }
  } catch (e) { process.send({ type: 'failed', error: e.message }); await server?.app.stop('QA failed'); process.exit(1); }
});
process.on('disconnect', async () => { await server?.app.stop('parent closed'); process.exit(0); });
