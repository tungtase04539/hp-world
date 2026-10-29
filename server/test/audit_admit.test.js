import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bootCore,guest,joinTicket,Client} from './core_util.mjs';
import {eraseAccount} from '../src/admin/erase.js';
import {S2C,SYS,KICK_REASON,CLOSE} from '../../js/shared/protocol.js';

test('AUDIT: HELLO revalidates erasure and age after a changed-band budget await', async t => {
  const server = await bootCore({HP_VOICE_ENABLED:'false'});
  t.after(() => server.app.stop());
  for (const reason of ['erase','u12']) await t.test(reason, async () => {
    const g = await guest(server,'DoiTuoi');
    const ticket = await joinTicket(server,g.accessToken);
    const playtime = server.app.get('playtime'), original = playtime.blocked;
    let release, parked, calls = 0;
    const waiting = new Promise(resolve => { parked = resolve; });
    const gate = new Promise(resolve => { release = resolve; });
    playtime.blocked = async (id,band) => {
      if (++calls === 1) await server.app.db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[id]);
      else if (calls === 2) { parked(); await gate; }
      return original(id,band);
    };
    try {
      const client = await Client.open(server.ws+'/play');
      client.hello(ticket.body.ticket);
      await waiting;
      if (reason === 'erase') await eraseAccount(server.app,g.account.id);
      else {
        await server.app.db.query("UPDATE accounts SET age_band='u12' WHERE id=$1",[g.account.id]);
      }
      release();
      const message = await client.wait(m => m.op === S2C.WELCOME || m.op === S2C.SYSTEM && m.code === SYS.KICK,5000);
      assert.equal(message.op,S2C.SYSTEM,'ineligible account must not receive WELCOME after the last await');
      assert.equal(message.arg,reason === 'erase' ? KICK_REASON.ACCOUNT_DELETED : KICK_REASON.ADMIN);
      assert.equal((await client.closedP).code,CLOSE.KICKED);
      assert.equal(server.app.get('sessions').get(g.account.id),null);
    } finally { release(); playtime.blocked = original; }
  });
});

test('AUDIT: a timed ban committed during HELLO cannot be bypassed by its earlier ban snapshot', async t => {
  const server = await bootCore({HP_VOICE_ENABLED:'false'});
  t.after(() => server.app.stop());
  const g = await guest(server,'CamVao'), ticket = await joinTicket(server,g.accessToken);
  const playtime = server.app.get('playtime'), original = playtime.blocked;
  let release, parked;
  const waiting = new Promise(resolve => { parked = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  playtime.blocked = async (...args) => { parked(); await gate; return original(...args); };
  t.after(() => { release(); playtime.blocked = original; });
  const client = await Client.open(server.ws+'/play');
  client.hello(ticket.body.ticket);
  await waiting;
  await server.app.get('chat').sanction({accountId:g.account.id,kind:'ban',ms:60000,reason:'audit'});
  release();
  const message = await client.wait(m => m.op === S2C.WELCOME || m.op === S2C.SYSTEM && m.code === SYS.BANNED,5000);
  assert.equal(message.op,S2C.SYSTEM,'timed ban must be checked immediately before attachment');
  assert.equal(message.code,SYS.BANNED);
  assert.equal((await client.closedP).code,CLOSE.BANNED);
  assert.equal(server.app.get('sessions').get(g.account.id),null);
});

test('AUDIT: a permanent ban row cannot be bypassed before its account status update', async t => {
  const server = await bootCore({HP_VOICE_ENABLED:'false'});
  t.after(() => server.app.stop());
  const g = await guest(server,'CamVinh'), ticket = await joinTicket(server,g.accessToken);
  const playtime = server.app.get('playtime'), original = playtime.blocked;
  let release, parked;
  const waiting = new Promise(resolve => { parked = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  playtime.blocked = async (...args) => { parked(); await gate; return original(...args); };
  t.after(() => { release(); playtime.blocked = original; });
  const client = await Client.open(server.ws+'/play');
  client.hello(ticket.body.ticket);
  await waiting;
  // chat.sanction writes the permanent row and changes accounts.status in two
  // statements. The final HELLO read must reject the committed row even in
  // the short interval before the status UPDATE lands.
  await server.app.db.query(`INSERT INTO sanctions (account_id,kind,reason,source,created_by)
    VALUES ($1,'ban','audit','admin','audit')`, [g.account.id]);
  release();
  const message = await client.wait(m => m.op === S2C.WELCOME || m.op === S2C.SYSTEM && m.code === SYS.BANNED,5000);
  assert.equal(message.op,S2C.SYSTEM,'permanent ban rows must deny admission');
  assert.equal(message.code,SYS.BANNED);
  assert.equal(message.arg,0xffffffff);
  assert.equal((await client.closedP).code,CLOSE.BANNED);
  assert.equal(server.app.get('sessions').get(g.account.id),null);
});

test('AUDIT: timed mute and shadow sanctions do not become bans during final HELLO validation', async t => {
  const server = await bootCore({HP_VOICE_ENABLED:'false'});
  t.after(() => server.app.stop());
  for (const kind of ['mute','shadow']) await t.test(kind, async () => {
    const g = await guest(server,'ChatGate');
    await server.app.get('chat').sanction({accountId:g.account.id,kind,ms:60000,reason:'audit'});
    const ticket = await joinTicket(server,g.accessToken);
    const client = await Client.open(server.ws+'/play');
    try {
      client.hello(ticket.body.ticket);
      const message = await client.wait(m => m.op === S2C.WELCOME || m.op === S2C.SYSTEM && m.code === SYS.BANNED);
      assert.equal(message.op,S2C.WELCOME,`${kind} must restrict chat without denying admission`);
      assert.ok(server.app.get('sessions').get(g.account.id).lastSanctionMs > 0);
    } finally { await client.terminate(); }
  });
});
