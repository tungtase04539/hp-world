import assert from 'node:assert/strict';
import fs from 'node:fs';
export async function onlineChecks(g,pg,result){
  const pages=[g.pg,pg];
  for(const p of pages){
    p.setDefaultTimeout(20000);
    const dismiss=async()=>p.evaluate(()=>{
      const dialog=document.querySelector('#demoFeedbackDialog[open]');
      const button=[...(dialog?.querySelectorAll('button')||[])].find(b=>/^(Đóng|Close|Bỏ qua|Skip)$/.test(b.textContent.trim()));
      button?.click();
    });
    await p.addLocatorHandler(p.locator('#demoFeedbackDialog[open]'),dismiss);
    if(await p.locator('#demoFeedbackDialog[open]').isVisible())await dismiss();
  }
  for(const p of pages)await p.evaluate(async()=>{
    const r=await import('./js/phone/registry.js');
    const remove=r.registerPhoneApp({id:'qa-probe',title:{vi:'QA'},icon:'assets/uikit/icons/quest.svg',solo:false,mount(host,ctx){window.preC2aContext=ctx;}});
    r.openPhone('qa-probe');r.closePhone();remove();
  });
  const check=async(name,fn)=>{
    fs.writeFileSync(process.env.PRE_C2A_OUT+'/extra-progress.json',JSON.stringify({phase:name,checks:result.checks,failures:result.extraFailures||[]},null,2));
    try{await fn();result.checks.push(name);console.log('PASS',name);}catch(e){console.log('FAIL',name,String(e));(result.extraFailures??=[]).push({name,error:String(e.stack||e)});}
  };
  const close=p=>p.evaluate(async()=>{(await import('./js/phone/registry.js')).closePhone();});
  await check('two rendered players see each other and exchange moderated preset chat',async()=>{
    for(const p of pages)await p.waitForFunction(()=>__hp.net.players().length>0);
    await g.pg.evaluate(()=>__hp.net.say('Xin chào!'));
    await pg.waitForFunction(()=>__hp.net.chatLines().some(l=>l.text.includes('Xin chào!')));
    await pg.evaluate(()=>__hp.net.say('Cảm ơn bạn!'));
    await g.pg.waitForFunction(()=>__hp.net.chatLines().some(l=>l.text.includes('Cảm ơn bạn!')));
  });
  await check('real wallet UI purchases furniture and retains ownership after reopening',async()=>{
    await g.pg.evaluate(async()=>{(await import('./js/phone/registry.js')).openPhone('wallet');});
    await g.pg.getByRole('button',{name:'Nội thất',exact:true}).click();
    await g.pg.getByRole('button',{name:'Mua',exact:true}).first().click();
    await g.pg.getByRole('button',{name:'Đã sở hữu',exact:true}).first().waitFor();
    const before=await g.pg.evaluate(()=>preC2aContext.net.economy());
    assert.equal(before.ok,true);assert.ok(before.data.items.length>0);
    await close(g.pg);await g.pg.evaluate(async()=>{(await import('./js/phone/registry.js')).openPhone('wallet');});
    const after=await g.pg.evaluate(()=>preC2aContext.net.economy());assert.deepEqual(after.data.items,before.data.items);
    await close(g.pg);
  });
  await check('messages opens live mail API and club UI creates a server-owned club',async()=>{
    await g.pg.evaluate(async()=>{(await import('./js/phone/registry.js')).openPhone('messages');});
    await g.pg.getByText('Chưa có thư.',{exact:true}).waitFor();
    await g.pg.evaluate(async()=>{(await import('./js/phone/registry.js')).openPhone('club');});
    await g.pg.getByLabel('Tên hội',{exact:true}).fill('Ban Pho Cang');
    await g.pg.getByRole('button',{name:'Lập hội',exact:true}).click();
    await g.pg.getByText(/Ban Pho Cang ·/).first().waitFor();
    const state=await g.pg.evaluate(()=>preC2aContext.net.club());assert.equal(state.ok,true);
    const club=state.clubs.find(c=>c.id===state.member?.club_id);assert.equal(club.name,'Ban Pho Cang');
    const guestId=await pg.evaluate(()=>preC2aContext.net.economyAccountId());
    assert.equal((await g.pg.evaluate(target=>preC2aContext.net.club({kind:'invite',target,reqId:crypto.randomUUID()}),guestId)).ok,true);
    assert.equal((await pg.evaluate(clubId=>preC2aContext.net.club({kind:'accept',clubId,reqId:crypto.randomUUID()}),club.id)).ok,true);
    const guestClub=await pg.evaluate(()=>preC2aContext.net.club());assert.equal(guestClub.member.club_id,club.id);
    await close(g.pg);
  });
  await check('passenger asks, driver consents, both render a shared ride then passenger leaves',async()=>{
    for(const p of pages)await close(p);
    await g.pg.evaluate(()=>document.getElementById('btnMoto').click());
    await g.pg.waitForFunction(()=>!!__hp.pState.mounted);
    await g.pg.waitForTimeout(1500);
    const driver=await g.pg.evaluate(()=>__hp.net.status().netId);
    assert.equal(await pg.evaluate(id=>preC2aContext.net.social.rideAsk(id),driver),0);
    await g.pg.locator('#rideCard button').first().waitFor();
    result.rideConsentLabel=await g.pg.locator('#rideCard button').first().innerText();
    await g.pg.locator('#rideCard button').first().click();
    await pg.waitForFunction(()=>!!__hp.pState.ride);
    const from=await g.pg.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
    await g.pg.keyboard.down('w');await g.pg.waitForTimeout(2000);await g.pg.keyboard.up('w');
    assert.ok(await g.pg.evaluate(from=>Math.hypot(__hp.pState.pos.x-from.x,__hp.pState.pos.z-from.z)>1,from));
    assert.equal(await pg.evaluate(()=>!!__hp.pState.ride),true);
    await pg.screenshot({path:process.env.PRE_C2A_OUT+'/ride-two-clients.png'});
    await pg.evaluate(()=>preC2aContext.net.social.rideLeave(0));
    await pg.waitForFunction(()=>!__hp.pState.ride);
    await g.pg.evaluate(()=>document.getElementById('btnMoto').click());
  });
  await check('two online clients agree on live traffic light phases for two complete cycles',async()=>{
    for(let sample=0;sample<105;sample++){
      const phases=[];
      for(const p of pages)phases.push(await p.evaluate(async()=>{
        const r=await import('./js/traffic_rules.js');
        return [...__hp.traffic.junctionControl.controls.values()].filter(c=>c.j.signal).slice(0,12).map(c=>({id:c.j.id,x:c.jx,z:c.jz,axis:c.phase,...r.signalPhase(c)}));
      }));
      assert.equal(phases[0].length,phases[1].length);assert.ok(phases[0].length>0);
      for(let i=0;i<phases[0].length;i++){
        const a=phases[0][i],b=phases[1][i],distance=Math.abs(a.t-b.t);
        assert.ok(Math.min(distance,102-distance)<1,'shared signal clock');
        if(Math.abs(a.t-Math.round(a.t))>.15&&Math.abs(b.t-Math.round(b.t))>.15){assert.equal(a.vehicle,b.vehicle);assert.equal(a.pedestrian,b.pedestrian);}
      }
      if(sample<104)await g.pg.waitForTimeout(2000);
    }
  });
  assert.deepEqual(result.extraFailures||[],[]);
}
