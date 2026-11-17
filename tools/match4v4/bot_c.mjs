// Local-only owner fixture: PGlite memory and real websocket MATCH_INPUT.
// No live account/session store is read; all fixture identities die with app.stop.
import {bootTestServer,openWs} from '../../server/test/helpers/client.mjs';
import {FEATURES} from '../../server/src/main.js';
import {register} from '../../server/src/game/match4v4/index.js';
import {Writer,encodeHello,encodeReady,encodeAction,encodeMatchInput,encodePing,decodeS2C} from '../../js/shared/codec.js';
import {CAPS,ACTION,EVENT,PROTO_VERSION,S2C} from '../../js/shared/protocol.js';
import {M4_IN as I,M4_OUT as O} from '../../js/shared/match4v4/consts.js';
import {DUGOUTS} from '../../js/shared/match4v4/field.js';
import {unpackTug} from '../../js/shared/match4v4/wire.js';
import {beatAt} from '../../js/match4v4/modes/tug.js';
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function until(fn,ms=15000){const at=Date.now();while(!fn()){if(Date.now()-at>ms)throw Error('owner fixture condition timeout');await pause(20);}}
let serial=0;
export async function startLocalMatchServer(){
  const features=FEATURES.map(([name,mod])=>[name,name==='game/match4v4'?{register:app=>register(app,{env:{HPW_LT4V4:'1'},test:true})}:mod]);
  const host=await bootTestServer({INVITE_REQUIRED:'false',HP_VOICE_CREDENTIALS:'owner-c-no-voice.json'},{features});
  await until(()=>host.app.get('match4v4').live());return host;
}
export async function fixtureIdentity(app,seat,{kit=false}={}){
  const n=++serial,point=DUGOUTS[seat>>2].seats[seat%4],name='Đồng đội '+n;
  const account=await app.db.one("INSERT INTO accounts(kind,age_band,play_seconds) VALUES('full','18+',3600) RETURNING id");
  await app.db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name,pos_x,pos_z) VALUES($1,$2,1,$2,$3,$4)',[account.id,name,point.x,point.z]);
  if(kit)await app.db.query('UPDATE characters SET appearance=$2 WHERE account_id=$1',[account.id,new Uint8Array([12,16,2,0,4,127,1,0])]);
  return {id:account.id,ticket:app.get('tickets').issue(account.id).ticket,point,seat};
}
export async function createBot(host,seat,options={}){
  const identity=await fixtureIdentity(host.app,seat,options),ws=await openWs(host.ws+'/play'),writer=new Writer(1024),messages=[];
  let netId=0,proof=false,seq=0,snap=null,lastBeat=-1;
  const send=(kind,a=0,b=0)=>ws.readyState===1&&ws.send(encodeMatchInput(writer,kind,seq++&65535,a,b,host.app.nowMs()>>>0));
  ws.on('message',data=>{const msg=decodeS2C(data);messages.push(msg);if(messages.length>500)messages.shift();
    if(msg.op===S2C.WELCOME){netId=msg.netId;ws.send(encodeReady(writer));ws.send(encodeAction(writer,1,ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.M4));}
    if(msg.op===S2C.EVENT&&msg.type===EVENT.M4_CAPS)proof=true;
    if(msg.op===S2C.MATCH_STATE&&(msg.kind===O.TICK||msg.kind===O.SPECTATE))snap=unpackTug(msg.vals);
  });
  ws.send(encodeHello(writer,{proto:PROTO_VERSION,ticket:identity.ticket}));await until(()=>proof);
  const session=host.app.get('sessions').get(identity.id);host.app.get('serverMove').move(session,identity.point);
  const beat=setInterval(()=>{if(!snap)return;const now=host.app.nowMs(),nearest=beatAt(snap,seat>>2,now);const jitter=((nearest.index*17+seat*13)%71)-35;
    if(nearest.index!==lastBeat&&Math.abs(now-nearest.time-jitter)<32){lastBeat=nearest.index;send(I.TAP,nearest.index);}},15);
  const ping=setInterval(()=>{if(ws.readyState===1)ws.send(encodePing(writer,performance.now()>>>0));},2000);
  return {netId,identity,session,messages,send,ws,close:async()=>{clearInterval(beat);clearInterval(ping);ws.close();await pause(40);}};
}
