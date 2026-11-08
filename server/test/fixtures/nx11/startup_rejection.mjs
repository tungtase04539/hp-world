import test from 'node:test';
import assert from 'node:assert/strict';
import { bootWorld } from './world_fixture.mjs';

test('NX11 isolated startup rejection: full production graph is disposed before child exit', async () => {
  await assert.rejects(bootWorld({ rejectAfterFeatures: true }), error => {
    assert.equal(error.message, 'NX11 startup rejection after production FEATURES');
    assert.equal(error.nx11Startup.provideAttempts, 1);
    assert.equal(error.nx11Startup.provided, 1);
    assert.equal(error.nx11Startup.worldRoutes.length, 2);
    assert.equal(error.nx11Startup.schedulerTimers, 1);
    assert.equal(error.nx11Teardown.timers, 0);
    assert.equal(error.nx11Teardown.busListeners, 0);
    assert.equal(error.nx11Teardown.v2Listeners, 0);
    assert.equal(error.nx11Teardown.dbClosed, true);
    assert.equal(error.nx11Teardown.listenersClosed, true);
    console.log('NX11 rejected startup:', JSON.stringify({
      provideAttempts: error.nx11Startup.provideAttempts, provided: error.nx11Startup.provided,
      worldRoutes: error.nx11Startup.worldRoutes, teardown: error.nx11Teardown,
    }));
    return true;
  });
});
