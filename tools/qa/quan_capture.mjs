import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const {chromium}=await import(PW_URL),out=process.env.QUAN_OUT?new URL('file:///'+process.env.QUAN_OUT.replaceAll('\\','/')+'/'):new URL('../../phaseD/ld/quan_review/',import.meta.url);fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu',...gpuChromeArgs()]});
const errors=[],pages=[];try{
 const {ids}=await (await fetch(`http://127.0.0.1:${process.env.QUAN_FIXTURE_PORT||10021}/ids`)).json();
 const a=await browser.newPage({viewport:{width:1280,height:900}}),b=await browser.newPage({viewport:{width:390,height:844}});pages.push(a,b);
 for(const [page,id,slot]of [[a,ids[0],1],[b,ids[1],2]]){page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.goto(`http://127.0.0.1:${process.env.QUAN_PORT||10020}/tools/qa/quan.html?id=${id}&slot=${slot}`);await page.getByText('Dựng quán ở lối chợ').waitFor();}
 await a.getByLabel('Tên quán').fill('Quán Bên Chợ');await a.getByRole('button',{name:'Mở quán tại đây'}).click();await a.getByText('Quán Bên Chợ').waitFor();
 await a.getByRole('button',{name:/Mua 5 phần/}).click();await a.getByText('Nguyên liệu: 5').waitFor();
 await a.getByRole('button',{name:'Nấu một phần'}).click();for(const label of ['Rửa rau','Nêm nước','Dọn bát'])await a.getByRole('button',{name:label}).click();await a.getByText('Món sẵn: 1').waitFor();
 await b.reload();await b.getByText('Quán Bên Chợ').waitFor();await b.getByRole('button',{name:'Mua một phần'}).click();await b.getByText('Bánh đa cua × 1').waitFor();
 await b.getByRole('button',{name:'Ăn một phần'}).click();await b.getByText('Bánh đa cua × 1').waitFor({state:'detached'});
 await a.screenshot({path:fileURLToPath(new URL('online-owner.png',out)),fullPage:true});await b.screenshot({path:fileURLToPath(new URL('online-buyer.png',out)),fullPage:true});
 const solo=await browser.newPage({viewport:{width:390,height:844}});pages.push(solo);solo.on('pageerror',e=>errors.push(e.message));solo.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await solo.goto(`http://127.0.0.1:${process.env.QUAN_PORT||10020}/tools/qa/quan.html?solo=1`);await solo.getByLabel('Tên quán').fill('Gánh Nhà Mình');await solo.getByRole('button',{name:'Mở quán tại đây'}).click();await solo.getByText('Gánh Nhà Mình').waitFor();
 await solo.getByRole('button',{name:/Mua 5 phần/}).click();await solo.getByRole('button',{name:'Nấu một phần'}).click();for(const label of ['Rửa rau','Nêm nước','Dọn bát'])await solo.getByRole('button',{name:label}).click();await solo.getByRole('button',{name:'Cất một phần vào túi'}).click();await solo.getByText('Bánh đa cua × 1').waitFor();
 await solo.reload();await solo.getByText('Gánh Nhà Mình').waitFor();await solo.getByText('Bánh đa cua × 1').waitFor();await solo.screenshot({path:fileURLToPath(new URL('solo-local.png',out)),fullPage:true});
 for(const page of [b,solo])assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'mobile horizontal overflow');
 assert.deepEqual(errors,[]);fs.writeFileSync(fileURLToPath(new URL('browser.json',out)),JSON.stringify({ok:true,checks:['two online clients: open, buy ingredients, cook, purchase, eat','solo: open, cook, pack, reload persists'],errors},null,2));
}catch(error){console.error('quan capture diagnostics',JSON.stringify({errors,bodies:await Promise.all(pages.map(p=>p.locator('body').innerText().catch(()=>'')))}));throw error;}finally{await browser.close();}
