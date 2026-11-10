import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {capacity,macEnabled,localJob,localLane} from './ops2_lane.mjs';import {superviseMac} from './mac_supervisor.mjs';import {temp,put,source,read,baselineIssue} from './ops2_test_support.mjs';
test('watchdog is inert without mac.enabled; enabled Mac restarts only when loop is absent',t=>{
  const root=temp(t),pd=`${root}/phaseD`;fs.mkdirSync(pd);let count=0;const spawn=(_cmd,args,opts)=>{count++;assert.match(args[0],/macq\.sh$/);assert.equal(opts.windowsHide,true);return {on(){},unref(){}};};
  assert.equal(superviseMac(pd,'',spawn).disabled,true);assert.equal(count,0);put(`${pd}/mac.enabled`);assert.match(superviseMac(pd,'',spawn).issue,/config/);put(`${root}/mac-kit/macq.config.json`,'{}');
  assert.equal(superviseMac(pd,'node macq.mjs loop --deadline-sec 86400',spawn).started,false);assert.equal(superviseMac(pd,null,spawn).started,false);assert.equal(superviseMac(pd,'',spawn).started,true);assert.equal(count,1);
});
// 08/11 review: util.log line and stall thresholds must stay byte-identical to the live stallwatch while mac.enabled is absent
// (live hostq runs max=8; the shared capacity file says host=4) — Mac jobs only get excluded / counted when the flag exists.
const utilOf=(pd,HQ)=>{const s=source('phaseD/stallwatch.next.mjs'),a=s.indexOf('const utilSample ='),b=s.indexOf('\nfor (;;) {',a),rd=f=>{try{return read(f);}catch{return '';}};
  return new Function('fs','rd','PD','HQ','macEnabled','localJob','localLane',s.slice(a,b).replace('const utilSample =','return '))(fs,rd,pd,HQ,macEnabled,localJob,localLane);};
test('util line is identical to live when Mac is disabled, and Mac jobs are split out only when enabled',{skip:baselineIssue('phaseD/stallwatch.next.mjs')},t=>{
  const pd=temp(t).replaceAll('\\','/'),HQ=`${pd}/jobs/queue`;for(const d of ['jobs/queue','box/queue-vps','box/queue-vps2','box/queue2'])fs.mkdirSync(`${pd}/${d}`,{recursive:true});
  put(`${HQ}/A.running`,'GPU=1\n');put(`${HQ}/X.running`,'CODEX=x20\n');put(`${HQ}/M.running`,'CODEX=mac\n');
  utilOf(pd,HQ)('');let log=read(`${pd}/util.log`);assert.match(log,/ vps1=0\/5 vps2=0\/12 lap=0\/2 host=2\/8 x20=1 ready=0\n$/);
  fs.rmSync(`${pd}/util.log`);put(`${pd}/mac.enabled`);utilOf(pd,HQ)('');log=read(`${pd}/util.log`);assert.match(log,/ host=1\/8 x20=1 ready=0 mac=1\/1\n$/);
  const s=source('phaseD/stallwatch.next.mjs'),live=source('phaseD/stallwatch.next.mjs',true);
  for(const keep of ["['vps', QV, 5, 'vps'], ['vps2', `${PD}/box/queue-vps2`, 17, 'vps2']","hrun < 6 && !(x20 && x20run >= pace.cap)","['boxq-laptop', /boxq\\.sh/]"]){assert.ok(live.includes(keep),keep);assert.ok(s.includes(keep),keep);}
  assert.match(s,/\['gpusmoke', \/gpusmoke\\.mjs\/\], \['twinauto', \/twinauto\\.mjs\/\], \.\.\.\(macEnabled\(PD\) \? \[\['macq'/);
});
test('capacity rejects invalid numbers and keeps explicit host overrides',t=>{
  const pd=temp(t),cap=capacity(pd,{MAX_JOBS:'6',HOST_CX:'2',MAX_LAPTOP:'1'});assert.equal(cap.host.slots,6);assert.equal(cap.host.overflowSlots,2);assert.throws(()=>capacity(pd,{MAX_JOBS:'NaN'}),/Invalid/);
});
