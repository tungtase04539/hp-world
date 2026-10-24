import assert from 'node:assert/strict';
import crypto from 'node:crypto';
export async function securityRegression(admin,runtime){
 const id=crypto.randomUUID(),image=crypto.randomBytes(16).toString('hex')+'.png';
 await admin.query('INSERT INTO auth.users(id) VALUES($1)',[id]);
 try{
  await runtime.query('INSERT INTO game.accounts(id) VALUES($1)',[id]);
  assert.equal((await admin.one("SELECT count(*) AS n FROM pg_proc WHERE pronamespace='game'::regnamespace AND prosecdef AND NOT ('search_path=pg_catalog, game, pg_temp'=ANY(COALESCE(proconfig,ARRAY[]::text[])))")).n,0);
  await assert.rejects(runtime.exec('CREATE TEMP TABLE d14b_temp_forbidden(id int)'),/permission denied/);
  // Pre-existing temp objects simulate a compromised session before TEMP was revoked.
  const database=(await admin.one('SELECT current_database() AS name')).name;
  const databaseId='"'+database.replaceAll('"','""')+'"';
  await admin.exec('GRANT TEMPORARY ON DATABASE '+databaseId+' TO hp_game');
  try { await runtime.tx(async q=>{
   await q.exec(`CREATE TEMP TABLE accounts (LIKE game.accounts INCLUDING DEFAULTS) ON COMMIT DROP;
    CREATE TEMP TABLE storage_deletions (LIKE game.storage_deletions INCLUDING DEFAULTS) ON COMMIT DROP;
    CREATE TEMP TABLE escalation(actor text) ON COMMIT DROP;
    CREATE FUNCTION pg_temp.capture_actor() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN INSERT INTO pg_temp.escalation VALUES(current_user); RETURN NEW; END $f$;
    CREATE TRIGGER capture BEFORE UPDATE ON pg_temp.accounts FOR EACH ROW EXECUTE FUNCTION pg_temp.capture_actor();
    GRANT ALL ON pg_temp.accounts,pg_temp.storage_deletions,pg_temp.escalation TO PUBLIC;`);
   await q.query('INSERT INTO pg_temp.accounts(id) VALUES($1)',[id]);
   await q.query("INSERT INTO game.wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'test',1,1,1)",[id,'d14b:'+id]);
   await q.query('INSERT INTO game.private_images(id,account_id,bytes) VALUES($1,$2,1)',[image,id]);
   await q.query('DELETE FROM game.private_images WHERE id=$1',[image]);
   assert.equal((await q.one('SELECT count(*) AS n FROM pg_temp.escalation')).n,0,'definer must never execute attacker trigger');
   assert.equal((await q.one('SELECT count(*) AS n FROM pg_temp.storage_deletions')).n,0);
   assert.equal((await q.one('SELECT count(*) AS n FROM game.storage_deletions WHERE id=$1',[image])).n,1);
   assert.ok((await q.one('SELECT quest_cache_version FROM game.accounts WHERE id=$1',[id])).quest_cache_version>0);
  }); } finally {await admin.exec('REVOKE TEMPORARY ON DATABASE '+databaseId+' FROM hp_game');}
  for(const role of ['anon','authenticated']){
   for(const command of ['SELECT * FROM game.accounts','INSERT INTO game.accounts DEFAULT VALUES','UPDATE game.accounts SET status=status','DELETE FROM game.accounts'])
    await assert.rejects(admin.tx(async q=>{await q.exec('SET LOCAL ROLE '+role);await q.exec(command);}),/permission denied/);
  }
 }finally{await admin.query('DELETE FROM auth.users WHERE id=$1',[id]);await runtime.query('DELETE FROM game.storage_deletions WHERE id=$1',[image]);}
}
