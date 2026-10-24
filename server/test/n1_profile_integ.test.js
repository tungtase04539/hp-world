import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, connectPlayer } from './core_util.mjs';
import { ACTION, ACTION_RESULT, CAPS, EVENT, S2C } from '../../js/shared/protocol.js';
import { genderOf } from '../../js/shared/n1.js';
import { loadPlayer } from '../src/game/persist.js';

const event = (type, id) => m => m.op === S2C.EVENT && m.type === type && (id === undefined || m.args[0] === id);
function bytesOfLook(m) {
  const b = new Uint8Array(8), lo = m.args[1] >>> 0, hi = m.args[2] >>> 0;
  for (let i = 0; i < 4; i++) { b[i] = lo >>> (8 * i); b[i + 4] = hi >>> (8 * i); }
  return b;
}
test('N1 real WS: legacy self LOOK, selected gender to neighbour, database restoration and invalid action', async () => {
  const s = await bootCore();
  try {
    const auth = await guest(s, 'NguoiMot', { appearance: '000000000000a400' });
    const A = await connectPlayer(s, 'NguoiMot', { auth });
    const observer = await guest(s, 'NguoiBen');
    await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2 WHERE account_id = $3', [A.welcome.spawn.x + 2, A.welcome.spawn.z, observer.account.id]);
    const B = await connectPlayer(s, 'NguoiBen', { auth: observer });
    await A.c.op(S2C.SNAPSHOT); await B.c.op(S2C.SNAPSHOT);
    A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    const initial = await A.c.wait(event(EVENT.LOOK, A.welcome.netId)).catch(e => { throw new Error('initial own LOOK: ' + e.message); });
    assert.equal(genderOf(bytesOfLook(initial)), 'male', 'legacy random byte must not select female');
    A.c.action(2, ACTION.APPEARANCE, 0, 1);
    const result = await A.c.wait(event(EVENT.ACTION_RESULT, 2)).catch(e => { throw new Error('gender result: ' + e.message); });
    assert.equal(result.args[1], ACTION_RESULT.OK);
    const other = await B.c.wait(event(EVENT.LOOK, A.welcome.netId)).catch(e => { throw new Error('neighbour LOOK: ' + e.message); });
    assert.equal(genderOf(bytesOfLook(other)), 'female');
    assert.equal(genderOf((await loadPlayer(s.app.db, auth.account.id)).character.appearance), 'female');
    A.c.action(3, ACTION.APPEARANCE, 0, 3);
    assert.equal((await A.c.wait(event(EVENT.ACTION_RESULT, 3))).args[1], ACTION_RESULT.INVALID);
    const R = await connectPlayer(s, 'NguoiMot', { auth });
    await R.c.op(S2C.SNAPSHOT);
    R.c.action(4, ACTION.CAPS, 0, CAPS.SOCIAL1);
    assert.equal(genderOf(bytesOfLook(await R.c.wait(event(EVENT.LOOK, R.welcome.netId)).catch(e => { throw new Error('restored own LOOK: ' + e.message); }))), 'female');
  } finally { await s.app.stop(); }
});
