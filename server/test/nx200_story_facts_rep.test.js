import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {readStoryFacts, loadOriginTables} from '../src/game/origin.js';
import {readV2StoryFacts} from '../src/game/v2/story_facts.js';
import {createPlayerRep} from '../src/game/v2/player_rep.js';
import {evalRequirement, chapterGates} from '../../js/shared/v2/story/gates.js';

const chapter = JSON.parse(await readFile(new URL('../../content/v2/story/ch6.json', import.meta.url), 'utf8'));
const reputationRequirement = chapter.requires.find(row => row.kind === 'reputation');
const shopRequirement = chapter.requires.find(row => row.kind === 'shop_level');

test('NX200 online: account ledger facts open chapter six inside the caller transaction without writes', async t => {
  const db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  t.after(() => db.close());
  await migrate(db);
  const tables = await loadOriginTables();
  const account = async () => (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  const id = await account(), other = await account(), empty = await account();
  const rep = createPlayerRep({db, bus: {emit() {assert.fail('facts must not emit');}}});
  const receipt = (q, accountId, receiptKey, zone, delta) => rep.record(q,
    {accountId, receiptKey, lotId: 'lot.k3.f01', zone, delta}, []);
  await db.query('INSERT INTO v2_shop4_accounts(account_id,level) VALUES($1,$3),($2,$3)', [id, empty, shopRequirement.min]);
  await db.tx(async q => {
    await receipt(q, id, 'nx200:first', 'k3', 600);
    await receipt(q, id, 'nx200:second', 'cho_sat', reputationRequirement.min - 601);
    await receipt(q, other, 'nx200:other', 'k2', 5000);
  });
  const counts = async () => (await db.query(`SELECT 'ledger' AS name,count(*) AS n FROM v2_player_rep_ledger
    UNION ALL SELECT 'shops',count(*) FROM v2_shop4_accounts
    UNION ALL SELECT 'holders',count(*) FROM v2_shop4_holders
    UNION ALL SELECT 'xp',count(*) FROM v2_job_xp
    UNION ALL SELECT 'wallet',count(*) FROM wallet_ledger`)).rows;
  const selectOnly = q => Object.fromEntries(['query', 'one'].map(method => [method, (sql, args) => {
    assert.match(sql.trim(), /^SELECT\b/i);
    assert.doesNotMatch(sql, /\b(?:INSERT|UPDATE|DELETE|CALL|FOR UPDATE)\b/i);
    assert.equal(args[0], id);
    assert.doesNotMatch(sql, /v2_rep_boards|v2_rep_votes/);
    return q[method](sql, args);
  }]));
  const read = accountId => db.tx(q => readStoryFacts(q, accountId, {tables, chapters: [chapter]}));

  await t.test('999 fails reputation while level two already passes', async () => {
    const before = await counts(), facts = await read(id);
    assert.deepEqual(await counts(), before);
    assert.equal(facts.reputation, reputationRequirement.min - 1);
    assert.equal(facts.shopLevel, shopRequirement.min);
    assert.equal(evalRequirement(reputationRequirement, facts, tables), false);
    assert.equal(evalRequirement(shopRequirement, facts, tables), true);
    assert.equal(chapterGates([chapter], [], facts, tables).ch6, false);
  });
  await t.test('an uncommitted receipt makes 1000 visible to the same q and survives no writes from facts', async () => {
    await db.tx(async q => {
      await receipt(q, id, 'nx200:third', 'k3', 1);
      const before = await q.query('SELECT receipt_key,zone,delta FROM v2_player_rep_ledger ORDER BY account_id,receipt_key');
      const facts = await readStoryFacts(selectOnly(q), id, {tables, chapters: [chapter]});
      assert.deepEqual(await q.query('SELECT receipt_key,zone,delta FROM v2_player_rep_ledger ORDER BY account_id,receipt_key'), before);
      assert.equal(facts.reputation, reputationRequirement.min);
      assert.equal(facts.shopLevel, shopRequirement.min);
      assert.equal(evalRequirement(reputationRequirement, facts, tables), true);
      assert.equal(evalRequirement(shopRequirement, facts, tables), true);
      assert.equal(chapterGates([chapter], [], facts, tables).ch6, true);
      assert.ok(Object.isFrozen(facts));
    });
  });
  await t.test('no ledger rows is zero, cannot borrow another account reputation, and seeds nothing', async () => {
    const before = await counts(), facts = await read(empty);
    assert.deepEqual(await counts(), before);
    assert.equal(facts.reputation, 0);
    assert.equal(facts.shopLevel, shopRequirement.min);
    assert.equal(chapterGates([chapter], [], facts, tables).ch6, false);
    const otherFacts = await read(other);
    assert.equal(otherFacts.reputation, 5000);
    assert.equal(otherFacts.shopLevel, null);
    assert.equal(chapterGates([chapter], [], otherFacts, tables).ch6, false);
  });
  await t.test('direct v2 facts retain other fields, and repeated reads change no row counts', async () => {
    const before = await counts();
    const facts = await db.tx(q => readV2StoryFacts(selectOnly(q), id, {tables}));
    assert.deepEqual(facts, {ranks: {}, relLevels: null, qualityShifts: null, owns: null,
      reputation: reputationRequirement.min, shopLevel: shopRequirement.min});
    await read(id); await read(empty);
    assert.deepEqual(await counts(), before);
  });
});
