import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bot } from '../bots/lib/bot.mjs';
import { MODE } from '../../js/shared/constants.js';

for (const [distance, snap] of [[0.3, false], [0.5, false], [0.6, true], [5, true], [20, true]]) {
  test(`fresh bot rejoin ${distance} m ${snap ? 'snaps' : 'keeps position'}`, () => {
    const bot = {
      x: distance, z: 0, corrEpoch: 19, plaza: {}, mode: MODE.MOTO,
      pendingMode: MODE.RUN, slowSince: 7, v: 3, vTarget: 4,
      _place(x, z, yaw) { this.x = x; this.z = z; this.yaw = yaw; this.placed = true; },
    };
    Bot.prototype._rejoin.call(bot, 0, 0, 1.2);
    assert.equal(bot.corrEpoch, 0);
    assert.equal(!!bot.placed, snap);
    assert.equal(bot.x, snap ? 0 : distance);
    if (snap) {
      assert.equal(bot.yaw, 1.2);
      assert.equal(bot.mode, MODE.WALK);
      assert.equal(bot.plaza, null);
      assert.equal(bot.v, 0);
    }
  });
}
