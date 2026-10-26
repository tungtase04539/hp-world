import {lockAccount} from './store.js';

// GROUP start/finish and instance.save touch every member. Locking only the
// actor first lets two clients each hold their own account and wait forever
// for the other. Serialize roster changes, then take the complete account set
// in UUID order, before any instance or talent row lock.
export async function lockCommandAccounts(q,id,command) {
 if(command.instanceId) {
  // PostgreSQL UUIDs are case insensitive; the text advisory key must be too.
  await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 193))',[command.instanceId.toLowerCase()]);
  const members=(await q.query('SELECT account_id FROM game.talent_members WHERE instance_id=$1',[command.instanceId])).rows;
  const ids=[...new Set([id,...members.map(m=>m.account_id)])].sort();
  await q.query('SELECT id FROM accounts WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[ids]);
 }
 return lockAccount(q,id);
}
