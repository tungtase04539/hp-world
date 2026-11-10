import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const root=process.cwd(),out=path.join(root,'jobs-out/GBG1'),assets=path.join(out,'assets-cache'),base=path.join(out,'base');
process.env.PW_PATH=pathToFileURL('C:/Users/Admin/hp-world-work/rev-XB4HFUFU-function/pw/node_modules/playwright-core/index.mjs').href;
process.env.HPW_GPU_SLOTS='1';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',timeout:30000,maxBuffer:32*1024*1024}).trim();
const baseSha=fs.existsSync(path.join(out,'provenance.json'))?JSON.parse(fs.readFileSync(path.join(out,'provenance.json'))).base:git('rev-parse','noibo'),pin=fs.readFileSync('js/assets.js','utf8').match(/export const ASSETS_SHA = '([^']+)'/)[1];
const mode=process.argv[2];
if(mode==='prepare'){
 fs.mkdirSync(out,{recursive:true});
 for(const [target,ref,paths]of [[base,baseSha,[]],[assets,pin,['assets_lite','assets/horizon','assets/audio','assets/n2s']]]){
  fs.mkdirSync(target,{recursive:true});const tar=target+'.tar',fd=fs.openSync(tar,'w');
  try{execFileSync('git',['archive',ref,...paths],{timeout:300000,stdio:['ignore',fd,'inherit']});}finally{fs.closeSync(fd);}
  execFileSync('C:/Windows/System32/tar.exe',['-xf',tar,'-C',target],{timeout:300000,stdio:'inherit'});fs.unlinkSync(tar);
 }
 const test='tests/gfx_gbg1_gpu.test.mjs';fs.copyFileSync(test,path.join(base,test));
 fs.writeFileSync(path.join(out,'provenance.json'),JSON.stringify({base:baseSha,head:git('rev-parse','HEAD'),assets:pin,preparedAt:new Date().toISOString(),assetPaths:['assets_lite','assets/horizon','assets/audio','assets/n2s']},null,2)+'\n');
 console.log('PREPARED '+baseSha+' '+pin);
}else if(mode==='street'){
 const {runStreetGpuMatrix}=await import(pathToFileURL(path.join(root,'tools/qa/gfx/xb5b_accept.mjs')).href);
 const r=await runStreetGpuMatrix({base,assets,out:path.join(out,'street')});console.log('STREET '+r.status+' '+r.rows.length);if(r.status!=='GO')process.exitCode=1;
}else if(mode==='identity'||mode==='night'){
 const commands=[];
 const command=(args,log)=>{const fd=fs.openSync(path.join(out,log),'w'),startedAt=new Date().toISOString();let code=0;try{execFileSync(process.execPath,args,{timeout:1800000,env:process.env,stdio:['ignore',fd,fd]});}catch(e){code=e.status??1;}finally{fs.closeSync(fd);}commands.push({args,log,code,startedAt,finishedAt:new Date().toISOString()});fs.writeFileSync(path.join(out,mode+'-commands.json'),JSON.stringify(commands,null,2)+'\n');console.log(log+' exit='+code);return code;};
 const probe=(dir,extra=[])=>command(['tools/qa/gfx/xb2ch_probe.mjs','--gpu','--asset-root',assets,'--atomic-camera','--settled','--out',path.join(out,dir),...extra],dir+'.log');
 if(mode==='identity'){
  for(let n=1;n<=3;n++){
   probe('off-base-t3-r'+n,['--tier','3','--base',baseSha]);
   probe('off-final-t3-r'+n,['--tier','3']);
   command(['tools/qa/gfx/xb2ch_compare.mjs','identity',path.join(out,'off-base-t3-r'+n),path.join(out,'off-final-t3-r'+n),path.join(out,'identity-t3-r'+n+'.json')],'identity-t3-r'+n+'.log');
  }
  for(const n of [2,3])command(['tools/qa/gfx/xb2ch_compare.mjs','identity',path.join(out,'off-base-t3-r1'),path.join(out,'off-base-t3-r'+n),path.join(out,'base-repeat-t3-r'+n+'.json')],'base-repeat-t3-r'+n+'.log');
  probe('off-base-t1',['--tier','1','--base',baseSha]);
  command(['tools/qa/gfx/xb2ch_compare.mjs','identity',path.join(out,'off-base-t1'),path.join(out,'off-final-t1'),path.join(out,'identity-t1.json')],'identity-t1.log');
 }else{
  probe('off-final-t1',['--tier','1']);
  probe('on-final-t1',['--tier','1','--kits','--scenes','C2','--conditions','night']);
  command(['tools/qa/gfx/xb2ch_compare.mjs','night',path.join(out,'off-final-t1'),path.join(out,'on-final-t1'),path.join(out,'night-t1.json')],'night-t1.log');
 }
 if(commands.some(c=>c.code!==0))process.exitCode=1;
}else throw Error('prepare|street|identity|night');
