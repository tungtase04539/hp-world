import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {bootTestServer, getJson} from './helpers/client.mjs';
import {guest, post} from './core_util.mjs';

const apiURL = new URL('../src/api/nq_board.js', import.meta.url);
const later = {skip: !fs.existsSync(apiURL) && 'implementation absent on base'};
const templates = JSON.parse(fs.readFileSync(new URL('../../content/nq/board_templates.json', import.meta.url), 'utf8'));
const tpl = {o: templates.openers[0].id, t: templates.targets[0].id, w: templates.wishes[0].id};
const board = (clientId, extra={}) => ({surface:'board', clientId, kind:'tpl', tpl, sig:'student', ...extra});
const wall = (clientId, extra={}) => ({surface:'wall', clientId, kind:'tpl', tpl, khoa:'1990–1993', ...extra});
const headers = account => ({authorization:'Bearer '+account.accessToken});
let s, clock = Date.parse('2026-11-20T08:00:00+07:00');
before(async () => {
  if (!fs.existsSync(apiURL)) return;
  s = await bootTestServer({INVITE_REQUIRED:'false', NQ_BOARD_ENABLED:'true', ADMIN_TOKEN:'nq15-fixture-admin-isolated-only'});
  s.app.nowMs = () => clock;
});
after(async () => { await s?.app.stop(); });
const send = (account, body) => post(s, '/v1/nq/board', body, headers(account));
const read = (account, surface='board') => getJson(s.game+'/v1/nq/board?surface='+surface, {headers:headers(account)});
const count = async clientId => (await s.app.db.one('SELECT count(*)::int AS n FROM nq_board_entries WHERE client_id=$1',[clientId])).n;
async function trusted() {
  const a = await guest(s);
  await s.app.db.query("UPDATE accounts SET created_at=now()-interval '40 days', play_seconds=20000, idle_seconds=0, trust_cap=2 WHERE id=$1",[a.account.id]);
  return a;
}
function publicOnly(value) {
  const raw = JSON.stringify(value);
  assert.doesNotMatch(raw, /account|client_?id|nickname|[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i);
}

test('NQ15 board answers adults when the server flag is on', async () => {
  const server = await bootTestServer({INVITE_REQUIRED:'false', NQ_BOARD_ENABLED:'true'});
  try {
    const adult = await guest(server);
    const r = await fetch(server.game+'/v1/nq/board?surface=board', {headers:headers(adult)});
    assert.equal(r.status, 200, 'nq board unavailable: ' + r.status);
    assert.deepEqual(await r.json(), {enabled:true, entries:[]});
  } finally { await server.app.stop(); }
});

test('NQ15 flag off preserves auth, returns disabled and never writes', later, async () => {
  const server = await bootTestServer({INVITE_REQUIRED:'false'});
  try {
    const a=await guest(server);
    assert.equal((await fetch(server.game+'/v1/nq/board?surface=board')).status,401);
    const r=await getJson(server.game+'/v1/nq/board?surface=board',{headers:headers(a)});
    assert.deepEqual(r.body,{enabled:false,entries:[]});
    const p=await post(server,'/v1/nq/board',board('off'),headers(a));
    assert.equal(p.status,503); assert.equal(p.body.error,'nq_board_off');
    const malformed=await fetch(server.game+'/v1/nq/board',{method:'POST',headers:{...headers(a),'content-type':'application/json'},body:'{'});
    assert.equal(malformed.status,503);
    assert.equal((await server.app.db.one('SELECT count(*)::int AS n FROM nq_board_entries')).n,0);
  } finally { await server.app.stop(); }
});
test('NQ15 template board and wall rows persist with public projections', later, async () => {
  const a=await guest(s);
  assert.equal((await send(a,board('stored-board'))).status,200);
  assert.equal((await send(a,wall('stored-wall'))).status,200);
  for (const surface of ['board','wall']) {
    const r=await read(a,surface); assert.equal(r.status,200);
    const row=r.body.entries.find(e=>e.surface===surface); assert.ok(row);
    assert.deepEqual(row.tpl,tpl); assert.equal(row.kind,'tpl');
    assert.deepEqual(Object.keys(row).sort(),['id','surface','kind','tpl','text','sig','khoa','day','at'].sort());
    publicOnly(r.body);
  }
});
test('NQ15 duplicate clientId is idempotent even at the daily cap', later, async () => {
  const a=await guest(s);
  for(let i=0;i<5;i++){clock+=1100;assert.equal((await send(a,board('idem-'+i))).status,200);}
  clock+=1100;
  const r=await send(a,board('idem-0')); assert.equal(r.status,200); publicOnly(r.body);
  assert.equal(await count('idem-0'),1);
});
test('NQ15 fresh accounts cannot write free text', later, async () => {
  const a=await guest(s), input={surface:'board',clientId:'no-free',kind:'free',text:'Em cảm ơn thầy cô trường Ngô Quyền',sig:'student'};
  const r=await send(a,input);assert.equal(r.status,403);assert.equal(r.body.error,'free_text_not_allowed');assert.equal(await count('no-free'),0);
});
test('NQ15 trusted free text retains the typed school name', later, async () => {
  const a=await trusted(), text='Em cảm ơn thầy cô trường Ngô Quyền';
  const r=await send(a,{surface:'board',clientId:'free-safe',kind:'free',text,sig:'alumni'});
  assert.equal(r.status,200);assert.equal(r.body.entry.text,text);publicOnly(r.body);
});
for (const [name,text] of [['phone','Gọi em 0912 345 678 nhé'],['address','Nhà em ở số 12 Ngô Quyền'],['link','xem tại abc.com nhé'],['long','ơ'.repeat(141)]]) {
  test('NQ15 refuses '+name+' without writing',later,async()=>{
    const a=await trusted(), id='refuse-'+name;
    const r=await send(a,{surface:'board',clientId:id,kind:'free',text,sig:'student'});
    assert.equal(r.status,422);assert.equal(r.body.error,'text_refused');assert.equal(await count(id),0);
  });
}
test('NQ15 refuses runtime BRAND_WATCH values',later,async()=>{
  const {BRAND_WATCH}=await import('../../js/brands.js');
  const a=await trusted(), text=Array.isArray(BRAND_WATCH)?BRAND_WATCH[0]:[...BRAND_WATCH][0];
  assert.equal(typeof text,'string');
  const r=await send(a,{surface:'board',clientId:'refuse-brand',kind:'free',text,sig:'student'});
  assert.equal(r.status,422);assert.equal(await count('refuse-brand'),0);
});
test('NQ15 14-15 viewers receive templates only',later,async()=>{
  const a=await guest(s,'Khach',{ageBand:'14-15'}), r=await read(a);
  assert.equal(r.status,200);assert.ok(r.body.entries.length);assert.ok(r.body.entries.every(e=>e.kind==='tpl'));
  const p=await send(a,{surface:'wall',clientId:'young-free',kind:'free',text:'Em cảm ơn thầy cô',khoa:'1990–1993'});
  assert.equal(p.status,403);
});
test('NQ15 sixth board entry is refused and VN midnight resets quota',later,async()=>{
  const a=await guest(s);clock=Date.parse('2026-11-20T23:59:40+07:00');
  for(let i=0;i<5;i++){clock+=1100;assert.equal((await send(a,board('quota-board-'+i))).status,200);}
  clock+=1100;const r=await send(a,board('quota-board-6'));assert.equal(r.status,409);assert.equal(r.body.error,'daily_limit');
  clock=Date.parse('2026-11-21T00:00:00+07:00');const next=await send(a,board('quota-next-day'));assert.equal(next.status,200);assert.equal(next.body.entry.day,'2026-11-21');
});
test('NQ15 second wall entry on one VN day is refused',later,async()=>{
  const a=await guest(s);assert.equal((await send(a,wall('quota-wall-1'))).status,200);
  const r=await send(a,wall('quota-wall-2'));assert.equal(r.status,409);assert.equal(r.body.error,'daily_limit');
});
test('NQ15 unknown keys, invalid templates, signatures and cohorts are rejected',later,async()=>{
  const a=await guest(s);
  for(const body of [board('bad',{name:'private'}),board('bad',{sig:'principal'}),board('bad',{tpl:{...tpl,extra:true}}),board('bad',{tpl:{...tpl,o:'absent'}}),wall('bad',{khoa:'1919-1922'}),wall('bad',{khoa:'2025-2028'}),wall('bad',{sig:'alumni'})]) {
    clock+=1100;assert.equal((await send(a,body)).status,400);
  }
  assert.equal(await count('bad'),0);
});
test('NQ15 POST has an account burst of at most four before the flag gate',later,async()=>{
  const a=await guest(s), statuses=[];
  for(let i=0;i<5;i++)statuses.push((await send(a,board('burst-'+i))).status);
  assert.deepEqual(statuses,[200,200,200,200,429]);
});
test('NQ15 banned actors are refused before the disabled response',later,async()=>{
  const a=await guest(s);await s.app.db.query("UPDATE accounts SET status='banned' WHERE id=$1",[a.account.id]);
  assert.equal((await read(a)).status,403);assert.equal((await send(a,board('banned'))).status,403);
});
test('NQ15 over-budget 16-17 actors cannot read or write',later,async()=>{
  const a=await guest(s,'Khach',{ageBand:'16-17'}), playtime=s.app.get('playtime'), original=playtime.blocked;
  playtime.blocked=async()=>({blocked:true,retryAfterS:60});
  try{assert.equal((await read(a)).status,403);assert.equal((await send(a,board('over-budget'))).status,403);}
  finally{playtime.blocked=original;}
});
test('NQ15 admin authentication and hide/unhide protect the player feed',later,async()=>{
  const a=await guest(s), row=(await send(a,board('admin-hide'))).body.entry;
  assert.equal((await fetch(s.admin+'/admin/api/nq/board')).status,401);
  const h={authorization:'Bearer nq15-fixture-admin-isolated-only','content-type':'application/json'};
  const hide=hidden=>getJson(s.admin+'/admin/api/nq/board/hide',{method:'POST',headers:h,body:JSON.stringify({id:row.id,hidden})});
  assert.equal((await fetch(s.admin+'/admin/api/nq/board/hide',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:row.id,hidden:true})})).status,401);
  assert.equal((await hide(true)).status,200);assert.ok(!(await read(a)).body.entries.some(e=>e.id===row.id));
  const admin=await getJson(s.admin+'/admin/api/nq/board',{headers:h});assert.equal(admin.status,200);publicOnly(admin.body);assert.ok(admin.body.entries.some(e=>e.id===row.id&&e.hidden));
  assert.equal((await hide(false)).status,200);assert.ok((await read(a)).body.entries.some(e=>e.id===row.id));
});
test('NQ15 account deletion cascades entries',later,async()=>{
  const a=await guest(s);assert.equal((await send(a,board('cascade'))).status,200);
  await s.app.db.query('DELETE FROM accounts WHERE id=$1',[a.account.id]);assert.equal(await count('cascade'),0);
});
test('NQ15 migration reruns without changes and enables RLS',later,async()=>{
  const {migrate}=await import('../src/db/migrate.js');const r=await migrate(s.app.db);assert.deepEqual(r.applied,[]);
  assert.equal((await s.app.db.one("SELECT relrowsecurity FROM pg_class WHERE relname='nq_board_entries'")).relrowsecurity,true);
  const publicGrants=await s.app.db.one(`SELECT count(*)::int AS n FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
    WHERE c.relname IN ('nq_board_entries','nq_board_entries_id_seq') AND a.grantee=0`);
  assert.equal(publicGrants.n,0);
  const indexes=(await s.app.db.query("SELECT indexname FROM pg_indexes WHERE tablename='nq_board_entries'")).rows;
  assert.equal(indexes.length,4);
});
test('NQ15 server uses the Node-inert NQ20 cohort parser and image imports are whitelisted',later,async()=>{
  const {parseKhoa}=await import('../src/api/nq_board.js');
  await import('../../tests/net/register.mjs');
  const wallModule=await import('../../js/nq/wall/wall.js');
  assert.equal(parseKhoa,wallModule.parseKhoa);
  for(const input of [null,'','1990-1993','1990 – 1993','1919-1922','1920-1922','2023-2026','2024-2027','1990-1991','1990-1995','1990–1993x']) {
    assert.deepEqual(parseKhoa(input,{nowMs:clock}),wallModule.parseKhoa(input,{nowMs:clock}));
  }
  const docker=fs.readFileSync(new URL('../Dockerfile',import.meta.url),'utf8'), ignore=fs.readFileSync(new URL('../Dockerfile.dockerignore',import.meta.url),'utf8');
  for(const file of ['js/nq/board/rules.js','js/nq/wall/wall.js','js/nq/tex/wall_tex.js','content/nq/board_templates.json','content/nq/wall_seed.json']) {assert.ok(docker.includes(file));assert.ok(ignore.includes('!'+file));}
});
test('NQ15 feed caps and newest-first ordering apply after viewer filtering',later,async()=>{
  const a=await guest(s);
  await s.app.db.query(`INSERT INTO nq_board_entries(account_id,surface,client_id,kind,tpl,sig,khoa,day,created_at)
    SELECT $1,'board','cap-board-'||i,'tpl',$2::jsonb,'student',NULL,'2026-11-20',now()+i*interval '1 second' FROM generate_series(1,130) i`,[a.account.id,JSON.stringify(tpl)]);
  await s.app.db.query(`INSERT INTO nq_board_entries(account_id,surface,client_id,kind,tpl,sig,khoa,day,created_at)
    SELECT $1,'wall','cap-wall-'||i,'tpl',$2::jsonb,NULL,'1990–1993','2026-11-20',now()+i*interval '1 second' FROM generate_series(1,250) i`,[a.account.id,JSON.stringify(tpl)]);
  for(const [surface,n]of [['board',120],['wall',240]]){const rows=(await read(a,surface)).body.entries;assert.equal(rows.length,n);assert.ok(rows.every((r,i)=>!i||rows[i-1].at>=r.at));publicOnly(rows);}
});
test('NQ15 concurrent wall requests commit a single daily entry',later,async()=>{
  const a=await guest(s), results=await Promise.all([send(a,wall('concurrent-1')),send(a,wall('concurrent-2'))]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal((await s.app.db.one('SELECT count(*)::int AS n FROM nq_board_entries WHERE account_id=$1',[a.account.id])).n,1);
});
test('NQ15 concurrent duplicate retries return the same row',later,async()=>{
  const a=await guest(s), results=await Promise.all([send(a,board('concurrent-idem')),send(a,board('concurrent-idem'))]);
  assert.ok(results.every(r=>r.status===200));assert.equal(results[0].body.entry.id,results[1].body.entry.id);assert.equal(await count('concurrent-idem'),1);
});
test('NQ15 SQL shape checks reject invalid free/template and signature rows',later,async()=>{
  const a=await guest(s);
  const insert=(surface,kind,tplValue,text,sig,khoa)=>s.app.db.query(`INSERT INTO nq_board_entries(account_id,surface,client_id,kind,tpl,text,sig,khoa,day)
    VALUES($1,$2,'sql-shape',$3,$4::jsonb,$5,$6,$7,'2026-11-20')`,[a.account.id,surface,kind,tplValue===null?null:JSON.stringify(tplValue),text,sig,khoa]);
  for(const args of [['board','free',null,'ơ'.repeat(141),'student',null],['board','tpl',tpl,'free','student',null],['board','tpl',{...tpl,extra:true},null,'student',null],['board','tpl',null,null,'student',null],['board','tpl',tpl,null,'principal',null],['wall','tpl',tpl,null,null,'1919–1922'],['wall','tpl',tpl,null,null,'1990–1999']])await assert.rejects(insert(...args),/check constraint/);
  assert.equal(await count('sql-shape'),0);
});
test('NQ15 trust errors and the runtime free-text switch fail closed',later,async()=>{
  const a=await trusted(), trust=s.app.get('trust'), safety=s.app.get('safetySwitch'), inputs=trust.inputs, switchRead=safety.chatFreeText;
  const body={surface:'board',clientId:'trust-failure',kind:'free',text:'Em cảm ơn thầy cô',sig:'student'};
  try {
    trust.inputs=async()=>{throw Error('unavailable');};assert.equal((await send(a,body)).body.error,'free_text_not_allowed');
    trust.inputs=inputs;safety.chatFreeText=()=>false;assert.equal((await send(a,body)).body.error,'free_text_not_allowed');
  }finally{trust.inputs=inputs;safety.chatFreeText=switchRead;}
  assert.equal(await count('trust-failure'),0);
});
test('NQ15 bearer rejection precedes malformed or oversized POST bodies',later,async()=>{
  for(const body of ['{','x'.repeat(5000)]){
    const r=await fetch(s.game+'/v1/nq/board',{method:'POST',headers:{'content-type':'application/json'},body});
    assert.equal(r.status,401);assert.equal((await r.json()).error,'unauthorized');
  }
});
