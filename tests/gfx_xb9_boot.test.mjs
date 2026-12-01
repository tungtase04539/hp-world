import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseCaptureArgs, captureOptions } from '../tools/qa/gfx/xb9_boot.mjs';

test('XB9 capture defaults preserve the small software viewport',()=>{
 const args=parseCaptureArgs([]),options=captureOptions(args);
 assert.deepEqual(args,{width:640,height:360,dpr:1,gpu:false,phone:false});
 assert.deepEqual(options.context,{viewport:{width:640,height:360},deviceScaleFactor:1,isMobile:false,hasTouch:false,serviceWorkers:'block'});
 assert.ok(options.rendererArgs.includes('--use-angle=swiftshader'));
});

test('XB9 phone capture parses 390x844 DPR3 and configures touch hardware capture',()=>{
 const args=parseCaptureArgs(['--gpu','--phone','--width','390','--height','844','--dpr','3','--tier','1','--flag','gfx2=materials','--limit','1']);
 assert.deepEqual(args,{width:390,height:844,dpr:3,gpu:true,phone:true});
 const options=captureOptions(args);
 assert.deepEqual(options.context,{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 assert.doesNotMatch(options.rendererArgs.join(' '),/--use-angle=swiftshader|--disable-gpu(?:\s|$)/);
 assert.ok(options.rendererArgs.includes('--enable-unsafe-swiftshader=false'));
 assert.ok(options.rendererArgs.includes('--enable-gpu'));
 assert.ok(options.rendererArgs.some(arg=>/^--hpw-slot=(i|d)gpu$/.test(arg)));
});

test('XB9 PC capture parses 1280x720 DPR1 without phone emulation',()=>{
 const args=parseCaptureArgs(['--width','1280','--height','720','--dpr','1','--gpu','--tier','3']);
 assert.deepEqual(args,{width:1280,height:720,dpr:1,gpu:true,phone:false});
 assert.deepEqual(captureOptions(args).context,{viewport:{width:1280,height:720},deviceScaleFactor:1,isMobile:false,hasTouch:false,serviceWorkers:'block'});
});

test('XB9 DPR accepts a positive fractional device scale',()=>{
 assert.equal(captureOptions(parseCaptureArgs(['--dpr','1.25'])).context.deviceScaleFactor,1.25);
});

test('XB9 capture rejects missing, nonfinite and invalid dimensions before launch',()=>{
 for(const name of ['width','height','dpr']){
  for(const tail of [[],['--gpu'],['0'],['-1'],['NaN'],['Infinity'],[''],[' ']]){
   assert.throws(()=>parseCaptureArgs(['--'+name,...tail]),new RegExp('--'+name),`${name}: ${JSON.stringify(tail)}`);
  }
 }
 for(const name of ['width','height'])for(const value of ['1.5','9007199254740992']){
  assert.throws(()=>parseCaptureArgs(['--'+name,value]),new RegExp('--'+name));
 }
});

test('XB9 CLI rejects invalid capture size without importing Playwright or opening a browser',()=>{
 const script=fileURLToPath(new URL('../tools/qa/gfx/xb9_boot.mjs',import.meta.url));
 const run=spawnSync(process.execPath,[script,'--width','0'],{encoding:'utf8',timeout:10000,env:{...process.env,PW_PATH:'/xb9fu-no-playwright/index.mjs',CHROME_PATH:'/xb9fu-no-chrome'}});
 assert.equal(run.status,2,run.stderr);
 assert.match(run.stderr,/--width must be a positive integer/);
 assert.equal(run.stdout,'');
});
