import assert from 'node:assert/strict';
import {nullLogger} from '../../../../server/src/log.js';
import {createBus} from '../../../../server/src/app.js';
import {scope} from './nx74_resources.mjs';

export function host(t){
 const owner=scope(t),services=new Map(),routes=[],timers=new Set();
 const add=(method,p)=>{assert.ok(!routes.some(r=>r[0]===method&&r[1]===p),'duplicate '+p);routes.push([method,p]);};
 return {config:{v2:{enabled:true}},db:{tx(){throw Error('registration_DB_IO');},one(){throw Error('registration_DB_IO');},query(){throw Error('registration_DB_IO');}},log:nullLogger,nowMs:()=>Date.UTC(2026,10,6),bus:createBus(nullLogger),
  get:n=>{if(!services.has(n))throw Error('missing_service:'+n);return services.get(n);},has:n=>services.has(n),provide:(n,s)=>{assert.ok(!services.has(n));services.set(n,s);},
  onStop:f=>owner.defer(f,'host-stop'),http:{get:p=>add('GET',p),post:p=>add('POST',p)},
  timers:{every(_ms,name){assert.ok(!timers.has(name));timers.add(name);let done=false;return owner.defer(()=>{if(done)return;done=true;timers.delete(name);},'timer:'+name);}},
  snapshot:()=>({routes:[...routes].sort(),services:[...services.keys()].sort(),timers:[...timers].sort()}),
  stop:owner.close,timersLive:timers};
}
