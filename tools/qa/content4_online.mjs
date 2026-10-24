// Local staging fixture. Import withOnlineFixture(callback); it never starts on import.
// Keep credentials in memory. The callback owns Chrome and must close it before returning.
import { startServer, FEATURES } from '../../server/src/main.js';
import { testConfig } from '../../server/test/helpers/client.mjs';
import { nullLogger } from '../../server/src/log.js';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DAY_LENGTH } from '../../js/shared/constants.js';
import { generateSecrets } from '../../server/src/config.js';

export async function withOnlineFixture(run) {
  if (typeof run !== 'function') throw new TypeError('fixture_callback_required');
  const durable=process.env.F_FIXTURE_DIR;let saved=null, secretOverrides={};if(durable){fs.mkdirSync(durable,{recursive:true});const f=path.join(durable,'credentials.json');if(fs.existsSync(f))saved=JSON.parse(fs.readFileSync(f,'utf8'));secretOverrides=saved?.secrets??generateSecrets();}
  const clock=saved?.clock??{dayEpoch:Math.floor(Date.now()-9/24*DAY_LENGTH*1000),dayLength:DAY_LENGTH};
  const config = testConfig({ DAY_EPOCH:String(clock.dayEpoch),DAY_LENGTH:String(clock.dayLength), ...secretOverrides, ...(durable?{PGLITE_DIR:path.join(durable,'db')}:{}), QUEST3_ENABLED: 'true', INVITE_REQUIRED: 'false',
    GAME_HOST: '127.0.0.1', ADMIN_HOST: '127.0.0.1',
    PUBLIC_WS_URL: 'ws://127.0.0.1:9715/play',
    ALLOWED_ORIGINS: 'http://127.0.0.1:9714,http://127.0.0.1:9713,http://127.0.0.1:9714,http://127.0.0.1:9714,http://localhost:9714,http://127.0.0.1:9715' });
  const features = [['qa/staging', { register(app) { app.provide('quest3Staging', true); } }], ...FEATURES];
  const app = await startServer({ config, log: nullLogger, features, ports: { game: 9715, admin: 9716 } });
  const origin = 'http://127.0.0.1:9715';
  const created={};
  async function account(nickname, ageBand) {
    if(saved?.accounts?.[nickname]){const response=await fetch(origin+'/v1/auth/recover',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:saved.accounts[nickname].recoveryCode,deviceId:'fixture-'+randomUUID()})});if(!response.ok)throw new Error('fixture_recover_'+response.status);return response.json();}
    const response = await fetch(origin + '/v1/auth/guest', { method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nickname, ageBand, deviceId: 'fixture-' + randomUUID() }) });
    if (!response.ok) throw new Error('fixture_auth_' + response.status);
    const result=await response.json();created[nickname]={recoveryCode:result.recoveryCode};return result;
  }
  try {
    const adult = await account('KhachPho', '18+');
    const minor = await account('BanPho', '12-13');
    const returning = await account('KhachCu', '18+');
    // Explicit returning save fixture: this tests preservation rather than creating
    // a forged trusted tutorial event. No production data or server is touched.
    if(!saved)await app.db.query('UPDATE characters SET pos_x=-10.7,pos_z=75.6,yaw=1 WHERE account_id=$1', [returning.account.id]);
    if(durable&&!saved)fs.writeFileSync(path.join(durable,'credentials.json'),JSON.stringify({secrets:secretOverrides,accounts:created,clock}),{mode:0o600});
    const state = { app, origin, adult, minor, returning, resumed:!!saved,
      url: 'http://127.0.0.1:9714/?quest3=1&server=' + encodeURIComponent(origin),
      async install(context, who) {
        const data = { origin, refreshToken: who.refreshToken, account: who.account, legacy: who.account.id === returning.account.id };
        await context.addInitScript(({ origin, refreshToken, account, legacy }) => {
          if(legacy)localStorage.setItem('hp3d.progress.v1',JSON.stringify({flowers:2,flowerIdx:[0,1],food:true,discovered:['opera'],allDone:false}));
          localStorage.setItem('hp3d.server', origin);
          localStorage.setItem('hp3d.mp.v1', JSON.stringify({ [origin]: { refreshToken, account } }));
        }, data);
      },
      async fresh(nickname = 'KhachMoi', ageBand = '18+') { return account(nickname, ageBand); },
      // Terminate a real transport; client must reconnect and recover its DB state.
      disconnect(who) {
        const session = app.get('sessions').byAccount.get(who.account.id);
        if (!session?.conn) throw new Error('fixture_session_missing');
        session.conn.close(4000, 'QA reconnect');
      },
    };
    return await run(state);
  } finally { await app.stop(); }
}

