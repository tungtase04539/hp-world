import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../src/', import.meta.url);
const sources = new Map();
function readSources(directory, prefix = '') {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (entry.isDirectory()) readSources(new URL(entry.name + '/', directory), path + '/');
    else if (entry.isFile() && entry.name.endsWith('.js')) sources.set(path, readFileSync(new URL(entry.name, directory), 'utf8'));
  }
}
readSources(root);

// Grep-style census, including direct registry lookups and injected aliases.
// Every ID-only site is reviewed below; a new site must establish its lifetime.
const calls = /\b(?:(?:(?:[\w$]+\.)*[\w$]+\(\s*['"]quest3Authority['"]\s*\)\s*\)*|(?:engine\.)?authority|auth|a)\s*(?:\?\.|\.)\s*context\s*(?:\?\.)?\s*\(|authority\s*\?\.\s*\()([^)]*)\)/g;
const outside = [
  ['api/clubs.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/cups.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/economy.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/fleet.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/homes.js', 'c.sub', 1, 'HTTP identity before service transaction'],
  ['api/interiors.js', 'c.sub', 1, 'HTTP identity before service transaction'],
  ['api/jobs3.js', 'account', 1, 'post-commit paid-shift notification'],
  ['api/jobs3.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/jobs4.js', 'id', 1, 'eligibleContext is resolved before jobs4 db.tx'],
  ['api/jobs4.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/kite_feats.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/life.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/life2.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/needs.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/quan.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/quest3.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/rare_items.js', 'accountId', 1, 'eligibility before rare-item transaction'],
  ['api/rep.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/resident.js', 'account', 1, 'cohort reader has no db.tx'],
  ['api/services.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/shop4.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/shuttle.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/so.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/talents.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['api/world_v2.js', 'id', 1, 'explicit pre-transaction authority snapshot'],
  ['game/gateway.js', 's.accountId', 3, 'WS command eligibility before downstream transaction'],
  ['game/jobs4/port.js', 'id', 1, 'warm(ids) before checkout transaction'],
  ['game/jobs4/port.js', 'claims.sub', 1, 'HTTP identity before checkout transaction'],
  ['game/jobs4/service.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['game/jobs4/service_tour.js', 'id', 1, 'warm(ids) before checkout transaction'],
  ['game/jobs4/service_tour.js', 'claims.sub', 1, 'HTTP identity before checkout transaction'],
  ['game/jobs4/task.js', 'account', 1, 'eligibleContext before accept/finish transaction'],
  ['game/origin.js', 'account', 1, 'advanceFacts before quest/story transactions'],
  ['game/origin.js', 'payload.accountId', 1, 'bus consumption before quest/story transactions'],
  ['game/origin.js', 'claims.sub', 1, 'HTTP identity before service transaction'],
  ['game/services.js', 'id', 1, 'service authority snapshot before db.tx'],
  ['game/v2/features/goals.js', 'claims.sub', 1, 'HTTP identity before feature transaction'],
  ['game/v2/features/player_rep.js', 'claims.sub', 1, 'HTTP identity before feature transaction'],
  ['game/v2/features/tri_ky.js', 'claims.sub', 1, 'HTTP identity before feature transaction'],
  ['game/v2/integration/jobs.js', 'id', 1, 'warm snapshot; contextInTx reads venues with q directly'],
  ['game/v2/npc_gift.js', 'id', 1, 'authority resolved before gift db.tx'],
  ['game/v2/service_work.js', 'id', 1, 'warm(ids) before service-work transaction'],
  ['game/v2/service_work.js', 'claims.sub', 1, 'HTTP identity before service-work transaction'],
  ['game/v2/street_help.js', 'id', 1, 'initial authority before street-help db.tx'],
  ['social/shuttle_duo.js', 's.accountId', 1, 'WS eligibility before shuttle reward transaction'],
];
const transactional = [
  'api/talents.js', 'game/jobs4/port.js', 'game/jobs4/service_tour.js',
  'game/npc_rel.js', 'game/talent/v2.js',
];
const adapters = ['api/npc.js', 'api/talents.js', 'game/jobs4/port.js', 'game/jobs4/service_tour.js'];
const compact = source => source.replace(/\s+/g, '');

function audit(tree) {
  const errors = [], counts = new Map(), transactions = new Set(), wrappers = new Set();
  const counted = key => counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const [path, source] of tree) {
    for (const match of source.matchAll(calls)) {
      const args = compact(match[1]), key = path + ':' + args;
      counted(key);
      // This separate talent effects API takes (q,accountId,reference), not an
      // account-ID gateway context; keep its contract distinct and explicit.
      if (path === 'game/talent/effects-a.js' && args === 'q,accountId,reference') continue;
      const options = args.slice(args.indexOf(',') + 1);
      if (args.includes(',') && /^\{.*\}$/.test(options) && /(?:^\{|,)q(?::q)?(?=,|\})/.test(options)) {
        transactions.add(path);
      } else if (args === 'id,options' && adapters.includes(path)) {
        wrappers.add(path);
        const prefix = compact(source.slice(0, match.index));
        if (!/\(id,options\)=>[^;{}]*$/.test(prefix)) errors.push(path + ': adapter must accept (id,options)');
      } else if (!outside.some(([file, input]) => file === path && input === args)) {
        errors.push(key + ': unreviewed authority call; inside db.tx pass {q}');
      }
    }
  }
  for (const [path, args, expected, reason] of outside) {
    if (counts.get(path + ':' + args) !== expected) errors.push(path + ': ID-only count changed (' + reason + ')');
  }
  for (const path of transactional) if (!transactions.has(path)) errors.push(path + ': missing transaction {q}');
  for (const path of adapters) if (!wrappers.has(path)) errors.push(path + ': missing forwarding of (id,options)');
  return errors;
}

test('NX168FFU every registered authority context in a transaction carries q through its adapters', () => {
  assert.deepEqual(audit(sources), []);
  assert.match(compact(sources.get('game/gateway.js')), /readVenues\(opts\?\.q\?\?app\.db,accountId\)/);
  const mixed = sources.get('game/v2/integration/jobs.js').split('async contextInTx(q,id)')[1]?.split('sessionOf:session')[0];
  assert.ok(mixed, 'the warmed I1 transactional context must remain audited');
  assert.match(compact(mixed), /readVenues\(q,id,tables\)/);
  assert.doesNotMatch(mixed, calls, 'I1 must not re-enter the warmed global authority inside q');
});

test('NX168FFU census rejects each omitted transaction q and each adapter that drops options', () => {
  for (const path of transactional) {
    const before = sources.get(path);
    const after = before.replace(/\(id,\s*\{\s*q(?:,\s*now:\s*at)?\s*\}\)/, '(id)');
    assert.notEqual(after, before, path + ': negative control must remove q');
    assert.ok(audit(new Map(sources).set(path, after)).some(error => error.startsWith(path + ':')),
      path + ': census must reject the ID-only transaction call');
  }
  for (const path of adapters) {
    const before = sources.get(path);
    const after = before.replace(/\.context\(id,options\)/, '.context(id)');
    assert.notEqual(after, before, path + ': negative control must drop options');
    assert.ok(audit(new Map(sources).set(path, after)).some(error => error.startsWith(path + ':')),
      path + ': census must reject the dropped adapter options');
    const signature = before.replace(/\(id,options\)=>/, '(id)=>');
    assert.notEqual(signature, before, path + ': negative control must drop the options parameter');
    assert.ok(audit(new Map(sources).set(path, signature)).some(error => error.startsWith(path + ':')),
      path + ': census must reject an adapter referencing unbound options');
  }
  const added = new Map(sources).set('game/nx168_new_caller.js', "app.get('quest3Authority').context(id)");
  assert.ok(audit(added).some(error => error.startsWith('game/nx168_new_caller.js:')),
    'a new ID-only registered caller must be reviewed instead of escaping the census');
});
