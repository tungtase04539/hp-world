import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {createAuth} from '../../../src/api/auth.js';
import {createRouter} from '../../../src/http/router.js';
import {register} from '../../../src/api/shop4.js';
import {CAPS} from '../../../../js/shared/protocol.js';

export const geo={playRadiusM:1500,zones:[
 {id:'K1',seeds:[[0,0]]},{id:'K3',seeds:[[-600,200]]},{id:'K7',seeds:[[700,0]]},
]};
export const session=(x=0,z=0)=>({conn:{},state:'active',caps:CAPS.V2,
 entity:{x,z,state:0},lastAcceptT:10000,connectedAt:9000,v:{pending:false},area:'K8'});

// Real EdDSA access verification, HTTP router/registration and PGlite accounts.
// Only accepted movement sessions and the play-policy port are test doubles.
export async function mount(f,options={}){
 const services=new Map(),byAccount=new Map();
 let at=10000,play={canPlay:true,dailyLimitReached:false},timerCalls=0;
 const {privateKey}=generateKeyPairSync('ed25519');
 const auth=createAuth({db:f.db,config:{db:{schema:'public'},secrets:{
  jwtPrivateKey:privateKey.export({format:'der',type:'pkcs8'}).toString('base64'),jwtKid:'nx49_fixture',
 }}});
 services.set('sessions',{byAccount});
 services.set('auth',auth);
 services.set('quest3Authority',{context:async()=>play});
 const http=createRouter(),app={db:f.db,http,config:{v2:{enabled:true}},
  has:name=>services.has(name),get:name=>services.get(name),provide:(name,value)=>services.set(name,value),
  nowMs:()=>at,timers:{every(){timerCalls++;throw Error('unexpected timer');}},
  onStop(){throw Error('unexpected lifecycle registration');},log:{warn(){}}};
 await register(app,{tables:f.tables,now:f.now,transitGeo:geo,hotspots:()=>[],
  position:async id=>f.positions.get(id)??null,lotDoor:id=>id==='lot.k1.g8_a'?{x:12,z:34,private:'hidden'}:null,...options});
 async function login(id){byAccount.set(id,session());return auth.issueAccess({id,kind:'guest'});}
 async function get(token,{path='/v1/shop4/occupancy',query='',json}={}){
  const req={method:'GET',path,query,json,headers:token?{authorization:'Bearer '+token}:{}};
  let reply;
  const response={sent:false,aborted:false,send(status,headers,body){
   assert.equal(this.sent,false);this.sent=true;reply={status,headers,body:JSON.parse(body)};
  }};
  await http.handle(req,response);return reply;
 }
 return {app,services,byAccount,login,get,shop:services.get('shop4'),
  setAt:value=>at=value,setPlay:value=>play=value,timerCalls:()=>timerCalls};
}

export const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

export async function storedCart(db,account,lotId,data={},open=false){
 await db.query("INSERT INTO v2_shop4_lots(lot_id,kind,zone) VALUES($1,'cart','k1') ON CONFLICT DO NOTHING",[lotId]);
 await db.query(`INSERT INTO v2_shop4_holders(lot_id,kind,account_id,hold,purchase_price,purchase_key,claim_serial,acquired_day,last_open_day,open,data)
  VALUES($1,'cart',$2,'buy',0,$3,1,'2026-11-06','2026-11-06',$4,$5)`,[lotId,account,'fixture:'+lotId,open,data]);
}

export const dto=(area='K1',rows=[],revision='0'.repeat(64))=>({ok:true,schema:'shop-occupancy/1',area,revision,rows});
export const frontRow=(open=true)=>({id:'lot.k1.g8_a',lotId:'lot.k1.g8_a',kind:'front',area:'K1',open,shopType:null,position:null});
export const reply=data=>({ok:true,data,error:null,status:200});

export function requestQueue(){
 const calls=[],waiters=[];
 const request=options=>{const next=deferred(),call={...next,options};calls.push(call);waiters.splice(0).forEach(fn=>fn());return next.promise;};
 async function started(n){while(calls.length<n)await new Promise(resolve=>waiters.push(resolve));return calls[n-1];}
 return {calls,request,started};
}
