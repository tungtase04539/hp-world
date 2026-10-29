import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as immediate} from 'node:timers/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {bootTestServer} from './helpers/client.mjs';
import {Writer, encodeAction, encodeHello, decodeS2C} from '../../js/shared/codec.js';
import {ACTION, ACTION_RESULT, AUTH_REASON, CAPS, EVENT, S2C, SYS} from '../../js/shared/protocol.js';

test('AUDIT: AOI scratch releases departed entities for garbage collection', () => {
  const result = spawnSync(process.execPath, ['--expose-gc',fileURLToPath(new URL('./helpers/audit_aoi_gc.mjs',import.meta.url))], {encoding:'utf8',timeout:15000});
  assert.ifError(result.error);
  assert.equal(result.status,0,result.stderr || result.stdout);
});

test('AUDIT: pooled ACTION packets remain isolated across accounts and delayed handlers', async t => {
  const {app} = await bootTestServer({INVITE_REQUIRED:'false', HP_VOICE_ENABLED:'false'});
  t.after(() => app.stop());
  const gateway = app.get('gateway').handlers;
  const sessions = app.get('sessions');
  const make = () => {
    const s = sessions.create(crypto.randomUUID());
    const messages = [];
    const conn = {data:{st:'active',session:s},send(bytes){messages.push(decodeS2C(Uint8Array.from(bytes)));return 1;}};
    s.state='active';s.conn=conn;s.caps=CAPS.SOCIAL1;
    return {s,conn,messages};
  };
  const a=make(),b=make(),w=new Writer(64),seen=[];
  let release;
  const gate=new Promise(resolve=>release=resolve);
  app.get('social').onAction(ACTION.OUTFIT,async (s,m)=>{
    seen.push({account:s.accountId,reqId:m.reqId,arg:m.arg});
    await gate;
    // An asynchronous handler may still read its packet after another decode.
    seen.push({account:s.accountId,reqId:m.reqId,arg:m.arg});
    return ACTION_RESULT.OK;
  });
  gateway.message(a.conn,encodeAction(w,101,ACTION.OUTFIT,0,1),true);
  gateway.message(b.conn,encodeAction(w,202,ACTION.OUTFIT,0,2),true);
  await immediate();
  gateway.message(b.conn,encodeAction(w,303,ACTION.CALL_MOTO),true);
  release();
  await immediate();
  assert.deepEqual(seen,[
    {account:a.s.accountId,reqId:101,arg:1},
    {account:b.s.accountId,reqId:202,arg:2},
    {account:a.s.accountId,reqId:101,arg:1},
    {account:b.s.accountId,reqId:202,arg:2},
  ]);
  const replies=p=>p.messages.filter(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT).map(m=>m.args[0]);
  assert.deepEqual(replies(a),[101]);
  assert.deepEqual(replies(b),[303,202]);
});

test('AUDIT: a delayed RESUME cannot revive an ended, expired or replaced session', async t => {
  const {app} = await bootTestServer({INVITE_REQUIRED:'false', HP_VOICE_ENABLED:'false'});
  t.after(() => app.stop());
  const gateway = app.get('gateway').handlers;
  const sessions = app.get('sessions');
  const resume = app.get('resume');
  const playtime = app.get('playtime');
  const originalBlocked = playtime.blocked;
  t.after(() => { playtime.blocked = originalBlocked; });
  for (const reason of ['ended', 'expired', 'replaced']) await t.test(reason, async () => {
    const s = sessions.create(crypto.randomUUID());
    s.v = app.get('validate').createValidator();
    s.state = 'limbo';
    s.limboUntil = app.nowMs() + 60000;
    const token = resume.issue(s);
    const messages = [];
    const conn = {ip:'127.0.0.1', closed:false,
      send(bytes) { messages.push(decodeS2C(Uint8Array.from(bytes))); return 1; },
      close() { this.closed = true; gateway.close(this, 4001); },
    };
    gateway.open(conn);
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    playtime.blocked = async () => { await gate; return {blocked:false}; };
    gateway.message(conn, encodeHello(new Writer(128), {resumeToken:token}), true);
    await immediate();
    if (reason === 'ended') sessions.end(s, 'audit');
    else if (reason === 'expired') s.limboUntil = app.nowMs() - 1;
    else resume.issue(s); // a newer authenticated attach rotates the token
    release();
    await immediate();
    assert.equal(messages.some(m => m.op === S2C.WELCOME), false, 'stale resume must not send WELCOME');
    assert.ok(messages.some(m => m.op === S2C.SYSTEM && m.code === SYS.AUTH_FAILED && m.arg === AUTH_REASON.BAD_RESUME));
    assert.equal(sessions.active.includes(s), false, 'no ghost avatar in the active list');
    assert.equal(s.entity.inWorld, false);
    if (reason === 'ended') assert.equal(sessions.get(s.accountId), null);
    else sessions.end(s, 'audit_cleanup');
  });
});
