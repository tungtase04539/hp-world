import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { openGame } from './launch.mjs';

const out='C:/Users/Admin/hp-world-work/phaseD/ld/evidence-feedback';
await fs.mkdir(out,{recursive:true});
async function run(mobile) {
  const g=await openGame({port:9970,quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720},captureNetwork:true});
  try {
    assert.ok(g.hpReadyMs,'game ready');
    assert.ok(g.tier!=null && g.gpu,'GPU identity');
    const p=g.pg;
    assert.equal(await p.locator('#demoFeedbackButton').count(),0,'solo has no feedback launcher');
    assert.equal(g.networkRequests.filter(x=>/\/v1\//.test(x)).length,0,'solo makes zero API requests');
    assert.equal(g.webSockets.length,0,'solo opens no WebSocket');
    await p.evaluate(async isMobile=>{
      if(isMobile){const {setLang}=await import('/js/i18n.js');setLang('en');}
      const {initDemoFeedback}=await import('/js/demo_feedback.js');
      const hp=window.__hp;
      window.__ld={calls:[],next:{ok:true,id:1},online:true};
      initDemoFeedback({renderer:hp.renderer,pState:hp.pState,cam:{yaw:0},tier:hp.tier,input:{},ui:{toast(){}},releaseKeys(){},
        net:{get online(){return window.__ld.online;},demo:async(path,method,body)=>{
          window.__ld.calls.push({path,method,body});
          if(path==='config')return {ok:true};
          if(path==='consent')return {ok:true,enabled:method==='POST'?body.enabled:true};
          if(path==='events')return {ok:true};
          return window.__ld.next;
        }},
      });
    },mobile);
    if(mobile) {
      const hint=p.locator('#rotateHint');
      if(await hint.isVisible()) await p.locator('#rotateDismiss').click();
      if(await p.locator('#dialogue').isVisible())await p.keyboard.press('Escape');
      await p.screenshot({path:`${out}/mobile-before-tap.png`});
      await p.locator('#hud-right > .hud-toggle').tap();
      await p.locator('#demoFeedbackButton').tap();
      await p.screenshot({path:`${out}/mobile-after-tap.png`});
    } else {
      await p.locator('#demoFeedbackButton').focus();await p.keyboard.press('Enter');
    }
    const dlg=p.locator('#demoFeedbackDialog');await dlg.waitFor({state:'visible'});
    assert.equal(await dlg.locator('textarea').count(),2);
    assert.equal(await dlg.locator('a').count(),0,'unconfigured community links stay hidden');
    await dlg.locator('textarea').nth(0).fill('QA: lỗi đèn / light issue');
    await dlg.locator('textarea').nth(1).fill('1. Đi tới bến / Walk to pier');
    await p.getByRole('button',{name:/^Gửi góp ý$|^Send feedback$/}).click();
    await p.waitForFunction(()=>window.__ld.calls.some(c=>c.path==='feedback'));
    await p.waitForFunction(()=>/Đã gửi|Sent\./.test(document.querySelector('#feedbackSendStatus')?.textContent||''));
    const body=await p.evaluate(()=>window.__ld.calls.find(c=>c.path==='feedback').body);
    assert.match(body.screenshot,/^data:image\/jpeg;base64,/);
    assert.ok(body.screenshot.length<=140000);
    assert.match(body.description,/Bước tái hiện|Steps to reproduce/);
    await p.screenshot({path:`${out}/${mobile?'mobile':'desktop'}-success.png`});
    await dlg.locator('textarea').nth(0).fill('QA: kiểm lỗi / error case');
    await dlg.locator('input[type=checkbox]').first().uncheck();
    await p.evaluate(()=>{window.__ld.next={ok:false,error:'rate_limited'};});
    await p.getByRole('button',{name:/^Gửi góp ý$|^Send feedback$/}).click();
    await p.waitForFunction(()=>/Gửi quá nhanh|Too many requests/.test(document.querySelector('#feedbackSendStatus')?.textContent||''));
    await p.screenshot({path:`${out}/${mobile?'mobile':'desktop'}-error.png`});
    await p.keyboard.press('Escape');
    await p.locator('#demoFeedbackButton').click();
    assert.equal(await dlg.locator('textarea').nth(0).inputValue(),'QA: kiểm lỗi / error case');
    await p.getByRole('button',{name:/Khảo sát cuối buổi|End-session survey/}).click();
    assert.equal(await dlg.locator('textarea').count(),2,'survey retains its two optional answers');
    await p.getByRole('button',{name:/Bỏ qua|Skip/}).click();
    await p.locator('#demoFeedbackButton').click();
    await p.getByRole('button',{name:/Cài đặt dữ liệu|Data settings/}).click();
    assert.equal(await dlg.locator('input[type=checkbox]').isChecked(),false);
    await p.getByRole('button',{name:/Không đồng ý|Decline/}).click();
    await p.waitForFunction(()=>/Đã lưu|Choice saved/.test(document.querySelector('#demoFeedbackDialog')?.textContent||''));
    await p.keyboard.press('Escape');
    assert.equal(g.errors.length,0,JSON.stringify(g.errors));
    console.log(`${mobile?'mobile':'desktop'}: tier=${g.tier} gpu=${g.gpu} success/error/keyboard/touch/draft/revoke, 0 JS errors`);
  } finally {await g.close();}
}
if(!process.argv.includes('--mobile-only'))await run(false);
await run(true);
