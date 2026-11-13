// Static phone QA authority: disposable PGlite, published G17/G11 engines.
// No world boot, token storage, application bootstrap or settlement substitute.
import {resourceScope} from '../../tests/v2/fixtures/nx76/nx76_resources.mjs';
import {setup,MONDAY} from '../../tests/v2/fixtures/g17b_server.mjs';
import {createClubCups} from '../../server/src/game/club_cups.js';
import {createRepBoards} from '../../server/src/game/rep_boards.js';
import {createServices} from '../../server/src/game/services.js';
import {createPassive} from '../../server/src/game/passive.js';
import {ledger} from '../../server/src/game/quest3_store.js';
import {createShop4} from '../../server/src/game/shop4.js';
export async function createI1dServer(tables,{after}={}){
 const scope=resourceScope(),dispose=()=>scope.close();
 try{
 after?.(dispose);
 const f=await setup({after:fn=>scope.own(fn)},{factory:createClubCups,at:MONDAY+10*3600000});
 const club=await f.club('Hội Bến Phố'),buyer=await f.actor({clubId:club}),seller=await f.actor({clubId:club}),unlinked=await f.actor({linked:false});
 for(const [id,name]of [[buyer,'An'],[seller,'Bình'],[unlinked,'Chi']]){
  await f.db.query('UPDATE accounts SET created_at=$2 WHERE id=$1',[id,new Date(f.now()-100*86400000)]);
  await f.db.query('INSERT INTO game.homes(account_id) VALUES($1)',[id]);
  await f.db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,0,$2)',[id,name]);
  await f.db.query("INSERT INTO identities(provider,subject,account_id) VALUES('device',$1,$2)",['i1d:'+id,id]);
  await f.db.query('INSERT INTO refresh_tokens(account_id,token_hash,device_id,expires_at) VALUES($1,$2,$3,$4)',[id,Buffer.from(id),'i1d:'+id,new Date(f.now()+86400000)]);
  await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,'fixture',1000000,1000000,1,$3)",[id,'i1d:'+id,new Date(f.now())]);
 }
 await f.db.query('INSERT INTO game.home_presence(account_id,owner_id,expires_at) VALUES($1,$2,$3)',[buyer,seller,new Date(f.now()+3600000)]);
 const sessions={byAccount:new Map([[buyer,{trust:{level:1}}],[seller,{trust:{level:1}}]])};
 const rep=createRepBoards({db:f.db,tables,now:f.now,sessions});await rep.sampleVisits();await rep.refresh();
 const passive=createPassive({tables,now:f.now});
 passive.registerCapSource('i1d-fixture-holdings',()=>({shopLevel:1,shops:[{place:'cart',open:true}]}));
 const shop=createShop4({db:f.db,tables,now:f.now,passive,position:async()=>({x:0,z:0,at:f.now(),sidewalk:true}),frontDoors:async()=>[],hotspots:async()=>[]});
 await f.db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'quancoc',7,0)",[buyer]);
 await f.db.exec('CREATE TEMP TABLE i1d_delivery(order_id uuid PRIMARY KEY,kind text NOT NULL)');
 const services=createServices({db:f.db,tables,now:f.now,passive,ledger,sessions:()=>sessions,social:()=>({blocked:()=>false}),authority:()=>({context:async()=>({canPlay:true,dailyLimitReached:false})})});
 services.registerProvider('eat',{bucket:'shop',jobId:()=> 'phu_bep',
  quote:async()=>({price:tables.economy.services.find(r=>r.id==='eat').buyerMin,priceFactor:1,details:{dish:{vi:'Bánh đa cua',en:'Crab noodle soup'},satiety:45}}),
  verify:async()=>({seconds:300,quality:1,hasVenue:true}),
  deliver:async(q,order)=>q.query('INSERT INTO i1d_delivery(order_id,kind) VALUES($1,$2)',[order.id,order.kind]),
 });
 const bodies=[];
 async function request({path,body,account=buyer}){
  const url=new URL(path,'http://fixture.invalid');if(body)bodies.push({path:url.pathname,body:structuredClone(body),account});
  if(url.pathname==='/v1/rep')return rep.board(account);
  if(url.pathname==='/v1/rep/board')return rep.board(account,Object.fromEntries(url.searchParams));
  if(url.pathname==='/v1/rep/votes')return rep.votes(account);
  if(url.pathname==='/v1/rep/vote')return rep.vote(account,body);
  if(url.pathname==='/v1/cups')return f.cups.state(account);
  if(url.pathname==='/v1/cups/register')return f.cups.register(account,body);
  if(url.pathname.startsWith('/v1/cups/relay/'))return f.cups.relay(account,url.pathname.split('/').at(-1),body);
  if(url.pathname==='/v1/services'){if(!body)return services.state(account);const {action,...input}=body;return services[action](account,input);}
  if(url.pathname==='/v1/shop4')return shop.state(account);
  if(url.pathname==='/v1/shop4/command')return shop.command(account,body);
  throw Error('unknown_i1d_fixture_route:'+path);
 }
 return {...f,buyer,seller,unlinked,rep,services,passive,shop,bodies,request,
  game(account=buyer){return {tier:1,net:{online:true,cfg:{v2:true},economyAccountId:()=>account},v2:{getV2Enabled:()=>true,solo(){throw Error('online_solo_adapter');},whenV2Ready:async()=>({enabled:true,content:{tables},ports:{account,request:args=>request({...args,account})}})}};},
  dispose,
 };
 }catch(error){return scope.run(()=>{throw error;});}
}
