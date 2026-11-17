await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {ACTION,EVENT,CAPS,PROTO_VERSION}=await import('../../js/shared/protocol.js');
test('DACAU2B fails on dispatch BASE: live protocol carries the additive paid-duo capability',()=>{
 assert.equal(ACTION.SHUTTLE_KICK,40);
 assert.equal(ACTION.SHUTTLE_INVITE,41);assert.equal(ACTION.SHUTTLE_ANSWER,42);assert.equal(ACTION.SHUTTLE_QUICK,43);
 assert.deepEqual([EVENT.SHUTTLE_FLIGHT,EVENT.SHUTTLE_POINT,EVENT.SHUTTLE_END,EVENT.SHUTTLE_INVITE,EVENT.SHUTTLE_QUICK],[90,91,92,93,94]);assert.equal(CAPS.SHUTTLE2,64);assert.equal(typeof PROTO_VERSION,'number');
 assert.equal(Object.keys(ACTION).includes('SHUTTLE_KICK'),false);
});
