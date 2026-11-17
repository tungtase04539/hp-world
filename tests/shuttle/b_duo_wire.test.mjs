await import('../net/register.mjs');
const {gitHas}=await import('../helpers/env_gate.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const protocol=await import('../../js/shared/protocol.js');
test('DACAU2B protocol capability is additive and preserves legacy enumerable snapshots',async()=>{
 assert.equal(protocol.ACTION.SHUTTLE_KICK,40);assert.equal(protocol.ACTION.SHUTTLE_INVITE,41);assert.equal(protocol.ACTION.SHUTTLE_ANSWER,42);assert.equal(protocol.ACTION.SHUTTLE_QUICK,43);assert.equal(protocol.CAPS.SHUTTLE2,64);
 const pin='f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43:js/shared/protocol.js';
 assert.equal(gitHas(pin),true,'required pinned integration protocol fixture; never skip');
 const base=execFileSync('git',['show',pin],{encoding:'utf8',timeout:10000});
 const old=await import('data:text/javascript;base64,'+Buffer.from(base).toString('base64'));
 for(const key of ['ACTION','EVENT','CAPS'])assert.deepEqual(Object.entries(protocol[key]),Object.entries(old[key]));assert.equal(protocol.PROTO_VERSION,old.PROTO_VERSION);
 for(const key of ['ACTION','EVENT']){const values=Object.getOwnPropertyNames(protocol[key]).map(n=>protocol[key][n]);assert.equal(new Set(values).size,values.length);}
 assert.deepEqual(['FLIGHT','POINT','END','INVITE','QUICK'].map(k=>protocol.EVENT['SHUTTLE_'+k]),[90,91,92,93,94]);
});
test('duo wire round trips, boundaries and every EVENT shape',async()=>{
 const w=await import('../../js/shared/shuttle_duo.js');
 for(const seq of [0,65535])for(const kind of [0,5])for(const grade of [0,3])for(const aim of [0,7]){const value={seq,kind,grade,aim,dtLocal:65535};assert.deepEqual(w.unpackKick(w.packKick(value)),value);}
 assert.equal(w.packKick({seq:0,kind:0,grade:1,aim:1,dtLocal:70000}).arg,65535);
 assert.throws(()=>w.packKick({seq:65536,kind:0,grade:1,aim:1,dtLocal:0}),/bad_wire/);assert.throws(()=>w.unpackKick({target:0xffffffff,arg:0}),/bad_wire/);
 for(const type of ['flight','point','end','invite','quick']){const a={flight:[1,0,2,3,0,1500,1600,-1],point:[1,2,3,4,2,20,0],end:[1,2,11,9,0,600],invite:[1,2,3,0,60],quick:[1,2,6]}[type];assert.deepEqual(w.packEvent(type,a),a);assert.ok(w.unpackEvent(type,a));assert.throws(()=>w.packEvent(type,[...a,0]),/bad_wire/);}
 assert.equal(w.QUICK_LINES.length,6);assert.deepEqual(w.QUICK_LINES.map(l=>l.id),[1,2,3,4,5,6]);assert.throws(()=>w.unpackEvent('quick',[1,2,7]),/bad_wire/);
});
test('duo server-derived timing defeats early perfect and bounds measured RTT',async()=>{
 const {acceptKick}=await import('../../js/shared/shuttle_duo.js');
 for(const rtt of [0,120,250]){const v=acceptKick({sentAt:1000,arrival:2500+rtt,T:1500,Tdisplay:1500,dtLocal:1500,declaredGrade:3,rtts:[rtt,rtt,rtt]});assert.equal(v.accepted,true);assert.equal(v.grade,3);assert.equal(v.slack,Math.min(rtt,200));}
 assert.equal(acceptKick({sentAt:0,arrival:800,T:1500,Tdisplay:1500,dtLocal:800,declaredGrade:3}).accepted,false);
 assert.equal(acceptKick({sentAt:0,arrival:1350,T:1500,Tdisplay:1500,dtLocal:1350,declaredGrade:3}).grade,1);
 assert.equal(acceptKick({sentAt:0,arrival:1800,T:1500,Tdisplay:1500,dtLocal:1500,declaredGrade:3,rtts:[0,0,0,0]}).reason,'latency');
 assert.equal(acceptKick({sentAt:0,arrival:1400,T:1500,Tdisplay:1500,dtLocal:1500,declaredGrade:3}).accepted,false);
});
