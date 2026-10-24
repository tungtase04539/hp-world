import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './cf_game_worker.mjs';
import { ingress } from './cf_prepare.mjs';
test('canonical redirect preserves path and query; asset response fetched once with HSTS', async () => {
  const redirect = await worker.fetch(new Request('https://haiphong3d.example.workers.dev/a?b=1'), {});
  assert.equal(redirect.status, 308); assert.equal(redirect.headers.get('location'), 'https://phocang.app/a?b=1');
  let calls = 0;
  const res = await worker.fetch(new Request('https://phocang.app/a'), { ASSETS: { fetch: async () => { calls++; return new Response('asset', { headers: { etag: 'fixture' } }); } } });
  assert.equal(calls, 1); assert.equal(await res.text(), 'asset'); assert.equal(res.headers.get('etag'), 'fixture');
  assert.match(res.headers.get('strict-transport-security'), /max-age=31536000/);
});
test('ingress restricts status hostname, rejects admin and all unknown paths', () => {
  const match = (host, path) => ingress.find(r => (!r.hostname || r.hostname === host) && (!r.path || new RegExp(r.path).test(path))).service;
  assert.equal(match('play.phocang.app', '/v1/auth/guest'), 'http://game:9100');
  for (const p of ['/', '/status', '/v1/status']) assert.equal(match('status.phocang.app', p), 'http://game:9100');
  for (const p of ['/admin', '/v1/auth/guest', '/robotsXtxt']) assert.equal(match('status.phocang.app', p), 'http_status:404');
  assert.equal(match('play.phocang.app', '/admin'), 'http_status:404');
  assert.equal(match('unknown.phocang.app', '/v1/status'), 'http_status:404');
});

import { prepareSupportEmail } from './cf_email.mjs';
test('prepare preserves enabled support forwarding with an owner-changed name', async () => {
 const rules=[{tag:'owner-rule', name:'Owner renamed',enabled:true,matchers:[{type:'literal',field:'to',value:'hotro@phocang.app'}],actions:[{type:'forward',value:['fixture@example.test']}]}];
 let calls=0; const before=JSON.stringify(rules);
 const result=await prepareSupportEmail(async (path,method)=>{calls++;assert.equal(method,undefined);return rules;},'fixture');
 assert.equal(calls,1);assert.equal(result.id,'owner-rule');assert.equal(result.enabled,true);assert.equal(JSON.stringify(rules),before);
});
