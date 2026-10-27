import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

// Read-only proof from the same disposable PG connection as the UI journey.
export async function auditClubOutcomes({db,out}) {
 const result={method:'Read-only PG audit after the real browser requested and observed the server restart',at:new Date().toISOString()};
 result.entries=(await db.query('SELECT e.kind,en.account_id,en.finished,en.score,en.progress FROM game.club_entries en JOIN game.club_events e ON e.id=en.event_id ORDER BY e.kind,en.account_id')).rows;
 result.events=(await db.query('SELECT kind,settled FROM game.club_events ORDER BY kind')).rows;
 result.votes=(await db.query('SELECT account_id,candidate FROM game.club_votes ORDER BY account_id')).rows;
 try {
  const leader='00000000-0000-4000-8000-000000000001';
  assert.equal(result.events.length,11);
  assert.ok(result.events.every(e=>e.settled));
  const finished=result.entries.filter(e=>e.account_id===leader&&e.finished);
  assert.equal(finished.length,11);
  assert.equal(new Set(finished.map(e=>e.kind)).size,11);
  assert.equal(result.votes.length,1);
  assert.equal(result.votes[0].candidate,leader);
  assert.ok(finished.find(e=>e.kind==='contest').progress.photoId);
  result.status='PASS';
 } catch(error) { result.status='FAIL';result.error=error.stack;throw error; }
 finally {fs.writeFileSync(path.join(out,'durable-outcomes.json'),JSON.stringify(result,null,2));}
 return result;
}
