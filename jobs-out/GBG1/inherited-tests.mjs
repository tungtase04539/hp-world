import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root=process.cwd(),out=path.join(root,'jobs-out/GBG1'),base='C:/Users/Admin/hp-world-work/phaseD/jobs/GBG1-base';
const group=process.argv[2],groups={
 static:['tests/d5_brand.test.mjs','tests/e10_hermetic_census.test.mjs','tests/e3b_polish.test.mjs','tests/e3c1_contract.test.mjs','tests/e3c1_pinned.test.mjs','tests/e3c1_ownerpins.test.mjs','tests/e3c1_strips.test.mjs','tests/e3c1_look.test.mjs','tests/x0a_capture.test.mjs','tests/gfx_patch_audit.test.mjs','tests/v2/g3c_isolation.test.mjs'],
 browser:['tests/v2/g9_phone.test.mjs','tests/v2/g17b_cups_tab_dom.test.mjs'],
 server:['server/test/world_v2_http.test.js'],
};
if(!groups[group])throw Error('static|browser|server');
const results=[];
for(const [side,cwd]of [['base',base],['final',root]]){
 const log=path.join(out,'inherited-'+group+'-'+side+'.tap'),fd=fs.openSync(log,'w');let code=0;
 const args=['--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-reporter=tap','--test-timeout=120000',...groups[group]];
 try{execFileSync(process.execPath,args,{cwd,timeout:1200000,stdio:['ignore',fd,fd],env:{...process.env,PW_PATH:'file:///C:/Users/Admin/hp-world-work/rev-XB4HFUFU-function/pw/node_modules/playwright-core/index.mjs',CHROME_PATH:'C:/Program Files/Google/Chrome/Application/chrome.exe'}});}catch(e){code=e.status??1;}finally{fs.closeSync(fd);}
 const text=fs.readFileSync(log,'utf8'),failures=text.split('\n').filter(l=>/^\s*not ok \d+ - /.test(l)).map(l=>l.replace(/^\s*not ok \d+ - /,''));
 results.push({side,code,files:groups[group],summary:text.split('\n').filter(l=>/^# (tests|pass|fail|skip|todo|duration)/.test(l)),failures,log:path.relative(root,log)});console.log(side+' '+group+' '+code+' '+JSON.stringify(failures));
}
const comparison={group,results,sameFailures:JSON.stringify(results[0].failures)===JSON.stringify(results[1].failures)};
fs.writeFileSync(path.join(out,'inherited-'+group+'.json'),JSON.stringify(comparison,null,2)+'\n');
if(!comparison.sameFailures)process.exitCode=1;
