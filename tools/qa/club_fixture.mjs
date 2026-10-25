// LOCAL TEST FIXTURE ONLY. Never registered by the game server or shipped in Pages.
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {createClubs} from '../../server/src/game/clubs.js';
import {createQuest3Store} from '../../server/src/game/quest3_store.js';
const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);
let clock=Date.now();const loc=new Map(),points=[{id:'station',x:0,z:0},{id:'opera',x:100,z:0},{id:'quanhoa',x:100,z:100}];
const clubs=createClubs({db,now:()=>clock,points,position:async id=>({...loc.get(id),at:clock,epoch:1,mode:13})});
const ids=[];for(let i=0;i<2;i++){const a=await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id");ids.push(a.id);loc.set(a.id,points[0]);await createQuest3Store(db).grantStartMoney(a.id);}
const server=http.createServer(async(req,res)=>{
 res.setHeader('access-control-allow-origin','http://127.0.0.1:9730');res.setHeader('access-control-allow-headers','content-type,authorization');res.setHeader('access-control-allow-methods','GET,POST,OPTIONS');
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
 try{
  let raw='';for await(const chunk of req){raw+=chunk; if(raw.length>4096)throw Error('body_limit');}const b=raw?JSON.parse(raw):{};
  const id=req.headers.authorization?.slice(7);let data;
  if(req.url==='/fixture')data={ids,now:clock,points};
  else if(!ids.includes(id))throw Error('test_identity_required');
  else if(req.url==='/advance'){clock+=b.ms??10000;if(b.point)loc.set(id,points.find(p=>p.id===b.point));data={ok:true,now:clock};}
  else if(req.url==='/jobs'){
   clock=Math.max(clock,Date.now()+1000);
   for(let i=0;i<3;i++)await db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,finished_at,expires_at) VALUES($1,$2,'shipper','done',$3,$4)",[id,randomUUID(),new Date(clock),new Date(clock+86400000)]);
   await createQuest3Store(db).walletEntry(id,{key:`fixture-earned:${id}`,source:'job_wage',amount:3000});
   data={ok:true};
  } else if(req.url==='/season-title'){
   await db.query("INSERT INTO game.club_items(account_id,item_id,badge) SELECT $1,'season-2-title',c.badge FROM game.clubs c JOIN game.club_members m ON m.club_id=c.id WHERE m.account_id=$1 ON CONFLICT DO NOTHING",[id]);data={ok:true};
  } else if(req.url==='/state')data=await clubs.state(id);
  else if(req.url==='/command')data=await clubs.command(id,b);
  else throw Error('unknown_path');
  res.setHeader('content-type','application/json');res.end(JSON.stringify({...data,ok:true}));
 }catch(e){res.statusCode=e.status||400;res.end(JSON.stringify({ok:false,error:e.code||e.message}));}
});
server.listen(9731,'127.0.0.1',()=>console.log('D10 fixture ready 9731'));
async function stop(){await new Promise(r=>server.close(r));await db.close();process.exit();}
process.on('SIGTERM',stop);process.on('SIGINT',stop);
