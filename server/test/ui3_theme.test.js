import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSettings } from '../src/api/platform_core.js';
import { bootTestServer, getJson } from './helpers/client.mjs';
import { guest } from './core_util.mjs';

test('account UI theme is backward compatible and accepts only the three supported modes', () => {
  assert.equal(validateSettings({ textScale: 1.25 }).uiTheme, 'auto');
  for (const uiTheme of ['auto', 'day', 'night']) {
    const settings = validateSettings({ uiTheme, textScale: 1.25, reduceMotion: true });
    assert.equal(settings.uiTheme, uiTheme);
    assert.equal(settings.textScale, 1.25);
    assert.equal(settings.reduceMotion, true);
  }
  for (const uiTheme of ['system', '', null, 3, {}, ['day']]) assert.throws(() => validateSettings({ uiTheme }));
});

test('authenticated theme settings persist independently for each account', async () => {
  const server = await bootTestServer({ INVITE_REQUIRED: 'false' }, { ports: { game: 15012, admin: 15013 } });
  try {
    const one = await guest(server, 'ThemeOne'), two = await guest(server, 'ThemeTwo');
    const headers = { authorization: 'Bearer ' + one.accessToken, 'content-type': 'application/json' };
    const url = server.game + '/v1/platform/settings';
    const post = await getJson(url, { method: 'POST', headers, body: JSON.stringify({ uiTheme: 'night', textScale: 1.25, reduceMotion: true }) });
    assert.equal(post.status, 200);
    const reloaded = await getJson(url, { headers });
    assert.equal(reloaded.body.value.uiTheme, 'night');
    assert.equal(reloaded.body.value.textScale, 1.25);
    assert.equal(reloaded.body.value.reduceMotion, true);
    const other = await getJson(url, { headers: { authorization: 'Bearer ' + two.accessToken } });
    assert.equal(other.body.value.uiTheme, 'auto');
    const rejected = await getJson(url, { method: 'POST', headers, body: JSON.stringify({ uiTheme: 'invalid' }) });
    assert.equal(rejected.status, 400);
    assert.equal((await getJson(url, { headers })).body.value.uiTheme, 'night');
  } finally { await server.app.stop(); }
});
