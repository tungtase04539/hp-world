// D0-7 — Công tắc mua bán (DOT0_SPEC §2.4, §2.7).
// Player-to-player trade is OFF by the server key TRADE_P2P (Điều 57 Nghị định 147): with the default config
// ACTION.GIVE answers ACTION_RESULT.DENIED (4). Flipped on, the action still has no implementation → UNSUPPORTED (1).
// Every other ACTION keeps its old answer. The switch is read from the frozen server config, never from a client field.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, connectPlayer } from './core_util.mjs';
import { loadConfig, generateSecrets } from '../src/config.js';
import { testConfig } from './helpers/client.mjs';
import { S2C, EVENT, ACTION, ACTION_RESULT } from '../../js/shared/protocol.js';

// READY is followed by EVENT CHAT_MODE and snapshots, so wait for THIS request's result rather than "an EVENT".
const resultOf = (c, reqId, ms = 3000) =>
  c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT && m.args[0] === reqId, ms);

let req = 0;
// send one ACTION and return its result code, checking the event really is [our reqId, code]
async function act(c, type, target = 0, arg = 0) {
  const id = (++req) & 0xffff;
  c.action(id, type, target, arg);
  const m = await resultOf(c, id);
  assert.deepEqual(m.args.slice(0, 1), [id], 'ACTION_RESULT is for our request id');
  assert.equal(m.args.length, 2, 'ACTION_RESULT carries [reqId, code]: ' + JSON.stringify(m.args));
  return m.args[1];
}

test('config: TRADE_P2P defaults to false and follows the existing g.bool parsing', () => {
  assert.equal(testConfig().safety.tradeP2P, false);
  assert.equal(testConfig({ TRADE_P2P: 'true' }).safety.tradeP2P, true);
  assert.equal(testConfig({ TRADE_P2P: '1' }).safety.tradeP2P, true);
  assert.equal(testConfig({ TRADE_P2P: 'on' }).safety.tradeP2P, true);
  assert.equal(testConfig({ TRADE_P2P: '0' }).safety.tradeP2P, false);
  assert.equal(testConfig({ TRADE_P2P: 'off' }).safety.tradeP2P, false);

  // an unparseable value is a config error everywhere — production included, same rule as every other g.bool key
  assert.throws(() => testConfig({ TRADE_P2P: 'maybe' }), /TRADE_P2P/);
  const prodEnv = { NODE_ENV: 'production', ...generateSecrets() };
  assert.throws(() => loadConfig({ env: { ...prodEnv, TRADE_P2P: 'bật' }, envFile: null }), /TRADE_P2P/);
  assert.equal(loadConfig({ env: { ...prodEnv, TRADE_P2P: 'true' }, envFile: null }).safety.tradeP2P, true);
});

test('default config: ACTION.GIVE is DENIED (4), even for a real target', async () => {
  const s = await bootCore();   // no TRADE_P2P override → the real default (off)
  try {
    assert.equal(s.app.config.safety.tradeP2P, false);
    const a = await connectPlayer(s, 'NguoiTang');
    const b = await connectPlayer(s, 'NguoiNhan');
    assert.equal(await act(a.c, ACTION.GIVE), ACTION_RESULT.DENIED);
    // a trade aimed at another player is refused the same way (the switch is not about the target)
    assert.equal(await act(a.c, ACTION.GIVE, b.welcome.netId, 100), ACTION_RESULT.DENIED);
    await b.c.close();
  } finally { await s.app.stop(); }
});

test('TRADE_P2P=true: ACTION.GIVE is UNSUPPORTED (1) — the switch is back on but trading is not implemented', async () => {
  const s = await bootCore({ TRADE_P2P: 'true' });
  try {
    assert.equal(s.app.config.safety.tradeP2P, true);
    const a = await connectPlayer(s, 'MoLai');
    const b = await connectPlayer(s, 'BanHang');
    assert.equal(await act(a.c, ACTION.GIVE, b.welcome.netId, 1), ACTION_RESULT.UNSUPPORTED);
    await b.c.close();
  } finally { await s.app.stop(); }
});

test('other ACTIONS keep their old answers with the trade switch off', async () => {
  const s = await bootCore();
  try {
    const a = await connectPlayer(s, 'HanhDong');
    assert.equal(await act(a.c, ACTION.CALL_MOTO), ACTION_RESULT.OK);
    assert.equal(await act(a.c, ACTION.EMOTE), ACTION_RESULT.OK);
    // types the gateway never implemented still fall into the default branch
    assert.equal(await act(a.c, ACTION.INVITE), ACTION_RESULT.UNSUPPORTED);
    assert.equal(await act(a.c, 99), ACTION_RESULT.UNSUPPORTED);
  } finally { await s.app.stop(); }
});
