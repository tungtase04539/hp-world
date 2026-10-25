import fs from 'node:fs';
import { openGame } from './launch.mjs';
const out = process.argv[2];
const g = await openGame({port:+(process.argv[3] || 9910), quality:'lite', seed:1616});
try {
  if (!g.hpReadyMs) throw Error('World not ready');
  await g.pg.waitForTimeout(5000);
  const data = await g.pg.evaluate(async () => {
    const hp=window.__hp, samples=[];
    for(let i=0;i<80;i++){ await new Promise(r=>setTimeout(r,100)); samples.push(hp.traffic.stats().ms); }
    return {tier:hp.tier,gpu:hp.gpu,samples,stats:hp.traffic.stats(),check:hp.traffic.check()};
  });
  data.errors=g.errors; fs.writeFileSync(out,JSON.stringify(data,null,2));
} finally { await g.close(); }
