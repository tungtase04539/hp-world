import http from 'node:http';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {register as registerQuan} from '../../server/src/api/quan.js';
const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);
const ids=[];for(const [i,name] of ['Hàng Bên Chợ','Khách Qua Đường'].entries()){
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;ids.push(id);
 await db.query('UPDATE accounts SET age_band=$2 WHERE id=$1',[id,'18+']);
 await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,1234,$3)",[id,name,name+'#1234']);
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,'quan-fixture:'+id]);
}
const where=new Map(ids.map((id,i)=>[id,{x:-1060+i,z:210+i*5}]));
const routes=new Map(),services=new Map(),sessions={byAccount:new Map(ids.map(id=>[id,{entity:where.get(id),state:'active',v:{pending:false},lastAcceptT:1000}]))};
const app={db,nowMs:()=>1000,http:{get:(path,fn)=>routes.set('GET '+path,fn),post:(path,fn)=>routes.set('POST '+path,fn)},
 provide:(name,service)=>services.set(name,service),has:name=>name==='auth'||name==='sessions'||services.has(name),
 get:name=>name==='auth'?{verifyAccess:async token=>({sub:token})}:name==='sessions'?sessions:services.get(name),log:{warn:()=>{}}};
registerQuan(app);
const server=http.createServer(async(req,res)=>{
 res.setHeader('Access-Control-Allow-Origin',`http://127.0.0.1:${process.env.QUAN_PORT||10020}`);res.setHeader('Access-Control-Allow-Headers','content-type,authorization');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
 try{const u=new URL(req.url,'http://127.0.0.1'),id=u.searchParams.get('id');let result;
  if(u.pathname==='/ids')result={ids};
  else if(!ids.includes(id))throw Object.assign(Error('bad_account'),{status:400});
  else {let body;if(req.method==='POST'){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>2048)throw Error('too_large');}body=JSON.parse(raw);}
   const path=u.pathname==='/state'?'/v1/quan':u.pathname==='/command'?'/v1/quan/command':null;
   const handler=routes.get(req.method+' '+path);if(!handler)throw Object.assign(Error('not_found'),{status:404});
   result=await handler({headers:{authorization:req.headers.authorization||''},json:body});
  }
  res.writeHead(200);res.end(JSON.stringify(result));
 }catch(e){res.writeHead(e.status||500);res.end(JSON.stringify({ok:false,error:e.message}));}
});
server.listen(Number(process.env.QUAN_FIXTURE_PORT||10021),'127.0.0.1',()=>console.log('quan fixture ready'));
process.on('SIGTERM',async()=>{server.close();await db.close();});
