// Isolated child process so browser acceptance restarts the actual game process.
import { bootTestServer } from '../../server/test/helpers/client.mjs';
import { ALERT_CATALOG } from '../../server/src/alert-catalog.js';
import { makeAccount } from '../../server/test/helpers/safety.mjs';
import {setFlagsFromString} from 'node:v8';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
let server;
process.on('message', async message => {
  try {
    if (message.type === 'start') {
      const port=Number(process.env.ALERT_QA_PORT_BASE||12282);
      if(!Number.isInteger(port)||!(port===12282||(port>=12560&&port<=12578)||port===13306||port===13786))throw Error('Owned alert QA ports required');
      server = await bootTestServer(message.overrides, { ports: { game: port, admin: port+1 } });
      if (message.seed) for (const kind of Object.keys(ALERT_CATALOG)) {
        await server.app.get('alerts').send(kind, 'PRIVATE Alice 0901234567');
        await server.app.get('alerts').send(kind, 'PRIVATE Bob');
      }
      if(message.seed&&process.env.ALERT_QA_MODERATION==='1'){
        const db=server.app.db,target=await makeAccount(db,'TrucQA#0701'),other=await makeAccount(db,'BoQuaQA#0702');
        for(const id of [target,target,other])await db.query("INSERT INTO reports(source,target_id,target_name,reason,context,evidence) VALUES('filter',$1,$2,2,$3::jsonb,true)",[id,id===target?'TrucQA#0701':'BoQuaQA#0702',JSON.stringify([{name:'TrucQA#0701',text:'Nội dung giả lập để kiểm trực',at:Date.now(),ref:1}])]);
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
