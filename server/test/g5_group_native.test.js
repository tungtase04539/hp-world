import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {bootTestServer} from './helpers/client.mjs';
import {guest,connectPlayer,post,clk,sleep} from './core_util.mjs';
import {S2C} from '../../js/shared/protocol.js';
import {missionDefinitions} from '../src/game/talent/group/index.js';
import {groupStepPlan} from '../src/game/talent/group/authority.js';
import {instanceStore} from '../src/game/talent/store.js';

test('G5 native gateway + HTTP D4: accepted wire STATE only, private photo ticket and atomic single-use capture',async()=>{
  const server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'false'},{ports:{game:11920,admin:11921}});
  let player,timer;
  try {
    const auth=await guest(server,'AnhNhom'),id=auth.account.id,def=missionDefinitions.find(m=>m.id==='neighborhood_games'),step=def.steps[3],plan=groupStepPlan({definitionId:def.id},step);
    await server.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2 WHERE account_id=$3',[plan.anchor.x,plan.anchor.z,id]);
    player=await connectPlayer(server,'AnhNhom',{auth});await player.c.op(S2C.SNAPSHOT);
    const send=()=>player.c.state({clientMs:clk(),x:player.welcome.spawn.x,z:player.welcome.spawn.z});
    timer=setInterval(send,300);send();
    const world=server.app.get('talentGroupWorld');let p,chain;
    for(let i=0;i<20;i++) {await sleep(300);p=world.current(id);if(p)chain=world.continuous(id,Date.now()-2500,Date.now(),{epoch:p.epoch,sessionId:p.sessionId,mode:'walk'});if(chain)break;}
    assert.ok(p);assert.ok(Number.isSafeInteger(p.at));assert.ok(Math.hypot(p.x-plan.anchor.x,p.z-plan.anchor.z)<=4);
    assert.ok(chain,'at least two accepted wire samples must reach the private collector');
    const instanceId=randomUUID(),startedAt=Date.now()-10000,s={id:instanceId,kind:'group',definitionId:def.id,catalogSnapshot:def,catalogVersion:'talent-1',state:'active',revision:0,ownerId:id,practice:true,startedAt,createdAt:startedAt,steps:def.steps.slice(0,3).map(s=>({stepId:s.id,accountId:id,sourceId:'fixture:'+s.id,at:startedAt})),members:[{accountId:id,roleId:'arts',ready:true,joinedAt:startedAt}]};
    // The prior three stages are a labelled fixture. The capture itself is HTTP
    // against the normal production registration, with real STATE and source q.
    await server.app.db.tx(q=>instanceStore().save(q,s));
    const headers={authorization:'Bearer '+auth.accessToken},state=await server.app.get('talents').state(id);
    const prepared=await post(server,'/v1/talents/command',{apiVersion:1,reqId:randomUUID(),expectedRevision:state.revision,kind:'group_action',instanceId,actionId:'perform',payload:{stepId:step.id,optionId:'capture'}},headers);
    assert.equal(prepared.status,200,JSON.stringify(prepared.body));const captureId=prepared.body.result.stepProgress.captureId;
    // Synthetic raster is only an HTTP image fixture; no claim of pixel-origin
    // attestation or a real browser screenshot is made by this test.
    const bytes=await sharp({create:{width:384,height:216,channels:3,background:'#487d79'}}).webp().toBuffer(),image='data:image/webp;base64,'+bytes.toString('base64');
    const body={image,groupCapture:{instanceId,captureId}};
    const uploaded=await post(server,'/v1/platform/photos',body,headers);assert.equal(uploaded.status,200,JSON.stringify(uploaded.body));
    const count=await server.app.db.one('SELECT count(*)::int n FROM game.player_photo WHERE account_id=$1',[id]);
    const replay=await post(server,'/v1/platform/photos',body,headers);assert.equal(replay.status,403,JSON.stringify(replay.body));assert.equal((await server.app.db.one('SELECT count(*)::int n FROM game.player_photo WHERE account_id=$1',[id])).n,count.n);
    const saved=await server.app.db.tx(q=>instanceStore().load(q,instanceId));assert.equal(saved.authorityState.steps[step.id].photoId,uploaded.body.id);assert.equal(saved.stepProgress.photoId,uploaded.body.id);
    clearInterval(timer);timer=null;
    // A rejected teleport must never enter the GROUP collector as an accepted position.
    player.c.state({clientMs:clk(),x:p.x+2000,z:p.z});await sleep(150);
    const after=world.current(id);assert.ok(!after||Math.abs(after.x-p.x)<1);
    let departed;
    for(let i=0;i<70;i++) {departed=await server.app.db.tx(q=>instanceStore().load(q,instanceId));if(departed.replacementUntil)break;await sleep(100);}
    assert.ok(departed.replacementUntil>Date.now(),'registered maintenance starts the 60s replacement window');
    assert.ok(departed.members[0].leftAt);assert.equal(departed.fullRoles,false);
  } finally {if(timer)clearInterval(timer);if(player)await player.c.close();await server.app.stop();}
});
