// Administrative command only. Never give DB_ADMIN_URL_FILE to the game container.
import fs from 'node:fs';
import {scramVerifier} from './scram.mjs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { readMigrationPlan } from './migration-plan.mjs';

const adminFile = process.env.DB_ADMIN_URL_FILE;
const roleFile = process.env.DB_ROLE_URL_FILE;
if (!adminFile || !roleFile || !process.env.DB_CA_FILE) throw new Error('Set DB_ADMIN_URL_FILE, DB_ROLE_URL_FILE, DB_CA_FILE');
let db;
try {
  const args = process.argv.slice(2);
  if (args.some(a => !['--dry-run', '--rotate-password'].includes(a)) || (args.includes('--dry-run') && args.includes('--rotate-password'))) throw new Error('Usage: supabase-provision.mjs [--dry-run | --rotate-password]');
  if (args.includes('--dry-run')) {
    // Branch BEFORE role creation/password rotation, schema setup or migrate().
    db = await createDb({driver:'pg',urlFile:adminFile,caFile:process.env.DB_CA_FILE,schema:'game',poolMax:1,backgroundOnly:true});
    const plan = await readMigrationPlan(db);
    console.log(JSON.stringify(plan));
    if (plan.conflicts.length || !plan.roleSafe || plan.tablesWithoutForcedRls) process.exitCode = 1;
  } else {
  // File contains the ORIGINAL pooler URL; it is never copied into repository config.
  const url = new URL(fs.readFileSync(adminFile, 'utf8').trim());
  db = await createDb({ driver: 'pg', urlFile: adminFile, caFile: process.env.DB_CA_FILE, poolMax: 1 });
  const existingRole = await db.one("SELECT 1 AS n FROM pg_roles WHERE rolname='hp_game'");
  if (existingRole && !fs.existsSync(roleFile)) throw new Error('Existing hp_game role needs its original credential file; rotate deliberately during maintenance');
  const rotate=process.argv.includes('--rotate-password');
  let password; let staged=false;
  if (fs.existsSync(roleFile) && !rotate) password = decodeURIComponent(new URL(fs.readFileSync(roleFile, 'utf8').trim()).password);
  else {
    password = crypto.randomBytes(36).toString('base64url');
    const ref = decodeURIComponent(url.username).split('.').slice(1).join('.');
    if (!ref) throw new Error('Expected session-pooler username with project suffix');
    url.username = 'hp_game.' + ref;
    url.password = password;
    staged=true;fs.writeFileSync(roleFile+'.next', url.href + '\n', { mode: 0o600, flag: 'w' });
    if (process.platform === 'win32') execFileSync('icacls', [roleFile+'.next', '/inheritance:r', '/grant:r', `${process.env.USERDOMAIN}\\${process.env.USERNAME}:(F)`], { stdio: 'ignore' });
  }
  // Password is generated or read from the private file, never accepted as SQL text from a caller.
  if (!/^[A-Za-z0-9_-]{40,}$/.test(password)) throw new Error('Unexpected role password format');
  const verifier=scramVerifier(password);
  await db.exec(`DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='hp_game') THEN CREATE ROLE hp_game LOGIN; END IF; END $$`);
  if(!existingRole || rotate)await db.exec(`ALTER ROLE hp_game PASSWORD '${verifier}'`);
  await db.exec('ALTER ROLE hp_game CONNECTION LIMIT 26');
  if(staged) fs.renameSync(roleFile+'.next',roleFile);
  if(rotate) { try { await db.query('SELECT extensions.pg_stat_statements_reset()'); } catch { console.log('Statement reset requires database owner permission'); } }
  const flags = await db.one("SELECT rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname='hp_game'");
  if (Object.values(flags).some(Boolean)) throw new Error('Existing hp_game role is privileged; refusing runtime setup');
  const inherited = await db.one("SELECT count(*) AS n FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname='hp_game')");
  if (Number(inherited.n)) throw new Error('hp_game must not inherit other roles');
  await db.exec('CREATE SCHEMA IF NOT EXISTS game');
  await db.close(); db = null;
  db = await createDb({ driver: 'pg', urlFile: adminFile, caFile: process.env.DB_CA_FILE, schema: 'game', poolMax: 1, backgroundOnly:true, statementTimeoutMs:0 });
  const result = await migrate(db);
  console.log(JSON.stringify({ applied: result.applied, current: result.current }));
  }
} catch (e) { console.error('Supabase provision failed:', e.code || e.name, String(e.message).replace(/postgres(?:ql)?:\/\/\S+/g, '[redacted]')); process.exitCode = 1; }
finally { await db?.close(); }
