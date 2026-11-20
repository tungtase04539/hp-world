await import('../../../tests/net/register.mjs');
const {default:fs}=await import('node:fs');
const {default:path}=await import('node:path');
const {default:assert}=await import('node:assert/strict');
const {serveDist,launchDist}=await import('./browser.mjs');
const {prepare}=await import('../nqcampus/collision_audit.mjs');
const {frame,junctionRoutes}=await import('../nqlink/graph.mjs');
const {at}=await import('../../../js/lm/thptnq_geometry.js');
const {centralRoute,entranceRoute}=await import('./walk.mjs');
const arg=(k,d)=>process.argv.includes('--'+k)?process.argv[process.argv.indexOf('--'+k)+1]:d;
const out=path.resolve(arg('out','/Users/macstudio/hp-world-work/jobs-out/D6_SHARED')),dist=arg('dist','E/dist');
const p=await prepare(),f=frame(p.ctx.E.D6),pose=(u,v,y=2.08)=>{const [x,z]=at(f,u,v);return {x,y,z};};
const entrance=entranceRoute(p.ctx),stair=centralRoute(p.ctx),junctions=junctionRoutes(p.ctx,1),runs=[];
const report={version:JSON.parse(fs.readFileSync(path.join(dist,'version.json'))),runs,placement:'one initial yard pose per device; all subsequent movement uses keyboard/touch or normal room entry/exit'};
const save=()=>fs.writeFileSync(path.join(out,'continuous-walk.json'),JSON.stringify(report,null,2)+'\n');
fs.mkdirSync(out,{recursive:true});const server=await serveDist(dist);let game;
try{for(const tier of arg('tiers','3,1').split(',').map(Number)){
  const run={tier,legs:[],rooms:[],shots:[]};runs.push(run);save();
  try{
    game=await launchDist(server.port,tier);const pg=game.pg,phone=tier===1;
    assert.equal(game.tier,tier);assert.match(game.gpu,/Apple|Metal/i);assert.doesNotMatch(game.gpu,/SwiftShader|software/i);run.gpu=game.gpu;
    await pg.evaluate(first=>{__hp.teleport(first.x,first.z,0,.25,4);__hp.pState.pos.y=first.y;__hp.pState.vy=0;},entrance[0]);
    await pg.waitForTimeout(7000);
    const cdp=phone?await pg.context().newCDPSession(pg):null,view=pg.viewportSize(),joy={x:view.width*.23,y:view.height*.55};
    if(phone)await pg.exposeFunction('__d6Touch',async({forward,right})=>cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:joy.x+50*right,y:joy.y-50*forward,id:1}]}));
    const shot=async name=>{const file='walk_T'+tier+'_'+name+'.jpg';await pg.screenshot({path:path.join(out,file),type:'jpeg',quality:88});assert.ok(fs.statSync(path.join(out,file)).size<=2e6);run.shots.push(file);};
    const state=()=>pg.evaluate(async()=>{const h=__hp,s=h.nq.state(),{nearestCampusDoor}=await import('/js/nq/world/interactions.js');return {pos:{...h.pState.pos},indoor:s.indoor,entryId:s.room?.entryId,nearest:nearestCampusDoor(h.pState.pos,h.pState.yaw)?.id,prompt:document.querySelector('[data-nq-context]')?.textContent,visible:h.player.group.visible};});
    async function leg(id,points){
      if(phone)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...joy,id:1}]});else await pg.keyboard.down('KeyW');
      let result;
      try{result=await pg.evaluate(async({id,points,phone})=>{
        const h=__hp,start=performance.now(),samples=[];let i=0,last=start,best=Infinity;
        return await new Promise(resolve=>{
          const done=reason=>resolve({id,reason,pass:i===points.length,reached:i,points,seconds:(performance.now()-start)/1000,samples});
          async function tick(){try{
            const now=performance.now(),p=h.pState.pos,t=points[i],d=Math.hypot(p.x-t.x,p.z-t.z);
            samples.push({x:p.x,y:p.y,z:p.z,visible:h.player.group.visible,forward:h.input.forward,right:h.input.right});
            if(d<.13&&Math.abs(p.y-t.y)<.28){i++;last=now;best=Infinity;if(i===points.length)return done('complete');}
            else if(d<best-.04){best=d;last=now;}
            if(now-start>120000||now-last>12000)return done('stalled');
            const q=points[i],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz),yaw=Math.atan2(-dx,-dz),delta=Math.atan2(Math.sin(yaw-h.camYaw()),Math.cos(yaw-h.camYaw()));
            if(phone){const s=Math.sin(h.camYaw()),c=Math.cos(h.camYaw()),scale=Math.min(1,len/.15)/len;await window.__d6Touch({forward:(-s*dx-c*dz)*scale,right:(c*dx-s*dz)*scale});}
            else {const e={pointerId:73,pointerType:'mouse',button:0,buttons:1,clientX:640,clientY:350,bubbles:true};h.renderer.domElement.dispatchEvent(new PointerEvent('pointerdown',e));window.dispatchEvent(new PointerEvent('pointermove',{...e,clientX:640-delta/.0052}));window.dispatchEvent(new PointerEvent('pointerup',{...e,buttons:0}));}
            requestAnimationFrame(tick);
          }catch(e){done('error: '+e.message);}}requestAnimationFrame(tick);
        });
      },{id,points,phone});}finally{if(phone)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await pg.keyboard.up('KeyW');}
      run.legs.push(result);save();await shot(id);console.log('D6CORE1_WALK '+JSON.stringify({tier,id,pass:result.pass,reason:result.reason,reached:result.reached,seconds:result.seconds}));assert.ok(result.pass,id+' '+result.reason);
    }
    async function room(id){
      const row={id,before:await state()};run.rooms.push(row);assert.equal(row.before.nearest,id);assert.equal(row.before.indoor,false);
      if(phone)await pg.locator('[data-nq-context]').tap();else await pg.keyboard.press('KeyE');
      await pg.waitForFunction(id=>__hp.nq.state().indoor&&__hp.nq.state().room?.entryId===id,id,{timeout:15000});
      await pg.waitForTimeout(800);row.inside=await state();await shot(id+'_inside');
      if(phone){await pg.locator('[data-nq-hub-button]').tap();await pg.locator('[data-nq-hub-action=leave]').tap();}else await pg.keyboard.press('Escape');
      await pg.waitForFunction(()=>!__hp.nq.state().indoor,null,{timeout:15000});await pg.waitForTimeout(350);row.back=await state();
      assert.ok(Math.abs(row.back.pos.y-row.before.pos.y)<.1);await shot(id+'_back');save();
    }
    await shot('yard');await leg('centre_entrance',entrance.slice(1));
    await leg('P6_door',[pose(f.L/6,-1.1),pose(f.L/6,-1.48)]);await room('P6');
    await leg('stair_lower',[pose(f.L/6,-1.25),stair[0],...stair.slice(1,4)]);
    await leg('stair_upper',stair.slice(4));
    await leg('P27_door',[pose(f.L/6,-1.1,7.08),pose(f.L/6,-1.48,7.08)]);await room('P27');
    for(const r of junctions.slice().reverse()){
      await leg(r.junction+'_out',[pose(f.L/6,-1.25,7.08),...r.points.slice().reverse()]);
      await leg(r.junction+'_back',r.points.slice(1));
    }
    await leg('stair_down_upper',[stair.at(-1),...stair.slice(4,7).reverse()]);
    await leg('stair_down_lower',stair.slice(0,4).reverse());
    await leg('yard_return',[entrance.at(-1),...entrance.slice(0,-1).reverse()]);
    await cdp?.detach();assert.deepEqual(game.errors,[]);assert.deepEqual(game.failedResponses,[]);run.ok=true;
    run.stairHidden=run.legs.filter(r=>r.id.startsWith('stair_')).reduce((n,r)=>n+r.samples.filter(s=>!s.visible).length,0);assert.equal(run.stairHidden,0,'avatar remains visible on the new stair');
  }catch(e){run.ok=false;run.error=e.stack;process.exitCode=1;}
  finally{run.errors=game?.errors||[];run.http=game?.failedResponses||[];await game?.close();game=null;save();}
  console.log('D6CORE1_TOUR '+JSON.stringify({tier,ok:run.ok,error:run.error,stairHidden:run.stairHidden}));
}}finally{await game?.close();await server.close();save();}
