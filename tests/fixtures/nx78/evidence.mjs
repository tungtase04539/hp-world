import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

export const cases = JSON.parse(fs.readFileSync(new URL('./cases.json',import.meta.url)));
export const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

export function checkTap(text,entry) {
  assert.equal(/^\s*not ok\b/m.test(text),false,'nested or top-level TAP failure');
  assert.equal(/^\s*Bail out!/m.test(text),false,'TAP bailout');
  assert.equal(/^\s*(?:not )?ok .+ #\s*(?:SKIP|TODO)\b/im.test(text),false,'TAP directive');
  const names = [...text.matchAll(/^ok \d+ - (.+)$/gm)].map(m=>m[1]);
  assert.deepEqual(names,cases.entries[entry],'complete ordered substantive TAP names');
  const count = cases.entries[entry].length;
  for (const [key,value] of Object.entries({tests:count,pass:count,fail:0,cancelled:0,skipped:0,todo:0})) {
    const matches = [...text.matchAll(new RegExp(`^# ${key} (\\d+)$`,'gm'))];
    assert.equal(matches.length,1,`one ${key} total`);
    assert.equal(Number(matches[0][1]),value,`TAP ${key}`);
  }
  assert.match(text,new RegExp(`^1\\.\\.${count}$`,'m'));
  for (const label of cases.negativeLabels) {
    assert.ok(text.includes(`# ${label}: CITYX traffic:`),`negative diagnostic ${label}`);
  }
  return {count,names,negativeCount:cases.negativeLabels.length};
}

export function checkFixture(file,{regression=false,contended=false}={}) {
  const record = JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(record.seed,cases.seed); assert.equal(record.schedule,cases.schedule);
  assert.equal(record.active,0);
  assert.ok(record.events.length>= (regression?3:1));
  for (const row of record.events) {
    assert.ok(row.root.includes('/nx78-fd-')); assert.ok(row.pid>0);
    assert.equal(row.closed,row.acquired); assert.equal(row.activeOwners,0);
    assert.equal(row.removed,true); assert.equal(fs.existsSync(row.root),false);
    if (!row.initializationError) assert.equal(row.ready,true);
  }
  if (regression) {
    const partial = record.events.find(row=>row.initializationError==='NX78 injected initialization fault');
    assert.ok(partial); assert.equal(partial.acquired,3);
    assert.ok(record.events.some(row=>row.cleanupErrors.includes('NX78 injected cleanup fault')));
  }
  if (contended) {
    const competitors = record.events.filter(row=>row.role==='competitor');
    assert.equal(competitors.length,1,'exactly one bounded causal competitor');
    assert.equal(competitors[0].ready,true);
    assert.ok(BigInt(competitors[0].startedNs)<=BigInt(competitors[0].readyNs));
    assert.ok(BigInt(competitors[0].readyNs)<=BigInt(competitors[0].closedNs));
  }
  return record;
}
