import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { siteNetworkSource } from '../../tools/build_pages.mjs';
const manifest = JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json', import.meta.url)));
for (const project of ['phocang', 'haiphong3d']) test(`${project}: bare URL chooses correct network and preserves unknown-host confirmation`, async () => {
  const site = manifest.sites.find(s => s.project === project);
  const source = siteNetworkSource('js/server-config.js', fs.readFileSync(new URL('../../js/server-config.js', import.meta.url), 'utf8'), site)
    .replace("import { PUBLIC_SOLO_SITE } from './site_mode.js';", `const PUBLIC_SOLO_SITE = ${site.publicSolo};`);
  const main = siteNetworkSource('js/main.js', fs.readFileSync(new URL('../../js/main.js', import.meta.url), 'utf8'), site);
  const config = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  assert.equal(config.DEFAULT_SERVER, project === 'phocang' ? 'wss://play.phocang.app' : '');
  assert.ok(main.includes(`const NET_DEFAULT_ON = ${project === 'phocang'};`));
  assert.equal(config.isTrusted(config.parseServer('wss://unknown.example')), false);
  assert.equal(config.isTrusted(config.parseServer('wss://play.phocang.app')), project === 'phocang');
  const bare = config.resolveServer({search:''});
  if(project === 'phocang') {
    assert.equal(bare.ws,'wss://play.phocang.app/play');
    assert.equal(bare.http,'https://play.phocang.app');
    assert.equal(bare.untrusted,undefined);
    assert.equal(config.resolveServer({search:'?server=wss://unknown.example'}).untrusted,true);
  } else assert.equal(bare,null);
});
