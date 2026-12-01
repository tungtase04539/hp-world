import fs from 'node:fs';
import {spawn} from 'node:child_process';
const out='C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2a-evidence';
fs.mkdirSync(out+'/solo',{recursive:true});
const file='tools/qa/.pre_c2a_solo_public.mjs';
const source=fs.readFileSync('tools/qa/solo_public.mjs','utf8')
  .replace("const OUT='C:/Users/Admin/hp-world-work/rel/qa/solo'",`const OUT='${out}/solo'`)
  .replace('const PORT=9663','const PORT=10213')
  .replace("await pg.keyboard.press('Enter');",'')
  .replace("await pg.locator('#btnMoto').click();", "await pg.locator('#phoneLauncher').click();await pg.getByRole('button',{name:'Danh bạ',exact:true}).click();await pg.getByRole('button',{name:'Gọi xe máy gần đây',exact:true}).click();await pg.locator('#phoneClose').click();")
  .replace("await pg.locator('.diagnostics-open:visible').first().click();", "await pg.locator('#phoneLauncher').click();await pg.getByRole('button',{name:'Cài đặt',exact:true}).click();await pg.getByRole('button',{name:'Mở cài đặt đồ hoạ',exact:true}).click();")
  .replace("pg.locator('#minimap').click()", "pg.locator('#hud-map > .hud-toggle').click()")
  .replace("pg.locator('#map2Close').click()","pg.locator('#phoneClose').click()")
  .replace("const walkFrom=await pg.evaluate", "if(await pg.locator('#phoneClose').isVisible())await pg.locator('#phoneClose').click();\n await pg.evaluate(()=>document.activeElement?.blur());\n const walkFrom=await pg.evaluate");
fs.writeFileSync(file,source);
const fd=fs.openSync(out+'/solo-http.log','w');
const server=spawn('python',['-m','http.server','10213','--bind','127.0.0.1','--directory',out+'/solo-site'],{windowsHide:true,stdio:['ignore',fd,fd]});
let runner;
try{
  for(let i=0;i<40;i++){try{if((await fetch('http://127.0.0.1:10213/')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  const log=fs.openSync(out+'/solo-public.log','w');
  const code=await new Promise(resolve=>{runner=spawn(process.execPath,[file],{windowsHide:true,stdio:['ignore',log,log]});runner.on('close',resolve);});
  fs.closeSync(log);fs.writeFileSync(out+'/solo-public.exit',String(code));
  if(code!==0)process.exitCode=1;
}finally{runner?.kill();server.kill();fs.closeSync(fd);fs.unlinkSync(file);}
