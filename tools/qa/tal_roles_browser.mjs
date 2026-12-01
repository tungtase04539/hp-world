import fs from 'node:fs/promises';
import path from 'node:path';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
if(!process.env.HPW_GPU_LOCK_HELD && !process.env.HPW_GPU) throw Error('Run through gpulock and tal_roles.sh');
const {chromium}=await import(PW_URL);
const out=process.env.TAL_ROLES_OUT||'C:/Users/Admin/hp-world-work/phaseD/talent/roles-evidence';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11',...gpuChromeArgs()]});
const errors=[],images=[];
try {
  const page=await browser.newPage({viewport:{width:480,height:900}});
  page.on('pageerror',e=>errors.push(e.message));
  for(const id of ['trade','drive','craft','social','river','heritage','sport','arts']) {
    await page.goto(`http://127.0.0.1:10440/tools/qa/tal_roles.html?role=${id}`);
    await page.waitForFunction(()=>window.rolePreview);
    await page.evaluate(async()=>{
      await window.rolePreview.view.send({kind:'role_action',instanceId:'00000000-0000-4000-8000-000000000001',expectedRevision:0,actionId:'ready',payload:{}});
    });
    await page.getByRole('button',{name:'Gửi lại',exact:true}).click();
    const same=await page.evaluate(()=>JSON.stringify(rolePreview.calls[0])===JSON.stringify(rolePreview.calls[1]));
    if(!same) throw Error('Retry changed intent');
    await page.evaluate(async id=>{
      rolePreview.nextResponse={ok:true,result:{id:'00000000-0000-4000-8000-000000000080',roleId:id,ownerId:'00000000-0000-4000-8000-000000000001',state:'forming',steps:[],members:[{accountId:'00000000-0000-4000-8000-000000000001'},{accountId:'00000000-0000-4000-8000-000000000002'}],plan:{ticketIds:['fixture.ticket.1','fixture.ticket.2','fixture.ticket.3','fixture.ticket.4']}}};
      await rolePreview.view.send({kind:'role_action',actionId:'ready'});
    },id);
    if(await page.getByRole('combobox',{name:'Người hỗ trợ'}).locator('option').count()!==2) throw Error('ACK did not restore roster controls');
    await page.screenshot({path:path.join(out,`${id}.png`)});images.push(`${id}.png`);
    await page.evaluate(()=>window.rolePreview.view.destroy());
    await page.goto(`http://127.0.0.1:10440/tools/qa/tal_roles.html?role=${id}&lang=en`);
    await page.waitForFunction(()=>window.rolePreview);
    await page.evaluate(()=>{document.body.style.fontSize='25px';});
    await page.getByRole('button',{name:'Retry',exact:true}).waitFor();
    await page.evaluate(()=>window.rolePreview.view.destroy());
  }
  if(errors.length) throw Error(JSON.stringify(errors));
  await fs.writeFile(path.join(out,'ui-results.json'),JSON.stringify({testOnly:true,errors,images,checks:['eight views mount','offline is visible','retry retains exact UUID and payload'],gameplay:false},null,2));
  await fs.writeFile(path.join(out,'quick_review.html'),`<!doctype html><meta charset="utf-8"><h1>ROLES: UI contract only</h1><p>Không có adapter CORE. Không chứng nhận gameplay, online hoặc hiệu năng phố.</p>${images.map(file=>`<figure><img width="320" src="${file}"><figcaption>${file}</figcaption></figure>`).join('')}`);
} finally {await browser.close();}
