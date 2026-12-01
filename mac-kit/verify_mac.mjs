import * as HPW from '../phaseD/env.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { checked, run } from './process.mjs';
import { atomicJSON } from './protocol.mjs';
import { executeCodex, accountEnv } from './oa_codex_mac.mjs';
import { chromeSmoke, safariSmoke } from './smoke_mac.mjs';
import { acquireGpu } from './mac_gpulock.mjs';

const kit=path.dirname(fileURLToPath(import.meta.url));
const work=HPW.HPW_WORK;
const repo=HPW.HPW_REPO;
async function verify(){
  if(process.platform!=='darwin'||process.arch!=='arm64')throw new Error('Native Apple Silicon Mac required');
  const versions={node:process.version,arch:process.arch,cpuCores:os.cpus().length,memoryGiB:os.totalmem()/1024**3,git:await checked('git',['--version']),
    blender:await checked(process.env.BLENDER_PATH,['--version'],{timeoutMs:30000}),
    chrome:await checked(process.env.CHROME_PATH,['--version'],{timeoutMs:30000}),
    codex:await checked('codex',['--version']),claude:await checked('claude',['--version'])};
  if(!process.version.startsWith('v24.')||!versions.blender.startsWith('Blender 5.2.'))throw new Error('Node 24 / Blender 5.2 required');
  await checked('/usr/bin/lipo',['-verify_arch','arm64',path.join(os.homedir(),'.local/bin/gltfpack')]);
  const gltf=await run('gltfpack',['-v'],{timeoutMs:15000});versions.gltfpack=Buffer.concat([gltf.stdout,gltf.stderr]).toString().slice(0,500);
  if(gltf.timedOut||!versions.gltfpack.includes('1.3'))throw new Error('Pinned native gltfpack 1.3 required');
  if(process.argv.includes('--versions'))return {ok:true,versions};
  fs.rmSync(path.join(kit,'ready.json'),{force:true});
  const evidence=path.join(kit,'verification');fs.mkdirSync(evidence,{recursive:true});
  // Only inspect exit/boolean status; never save or print authentication output.
  const codexAuth=await run('codex',['login','status'],{env:accountEnv(),timeoutMs:20000});
  if(codexAuth.code!==0)throw new Error('Owner must sign in to CODEX_HOME=$HOME/.codex-mac');
  // 10/11: chủ dự án chưa có tài khoản Claude riêng cho Mac ⇒ --no-claude bỏ đúng probe Claude (soát vẫn chạy ở laptop); mọi probe khác giữ nguyên.
  const noClaude=process.argv.includes('--no-claude');
  const claudeEnv={HOME:os.homedir(),PATH:process.env.PATH,LANG:process.env.LANG||'en_US.UTF-8',
    CLAUDE_CONFIG_DIR:HPW.HPW_CLAUDE_REVIEW};
  if(!noClaude){
  const claudeAuth=await run('claude',['auth','status','--json'],{env:claudeEnv,timeoutMs:20000});
  let auth;try{auth=JSON.parse(claudeAuth.stdout.toString());}catch{}
  if(claudeAuth.code!==0||auth?.loggedIn!==true)throw new Error('Owner must sign in to CLAUDE_CONFIG_DIR=$HOME/.claude-mac-review');
  }
  const id=`MAC_ONBOARD_${Date.now()}`,cwd=path.join(work,'macq','wt',id);
  const baseSha=await checked('git',['-C',repo,'rev-parse','refs/remotes/laptop/noibo']);
  await checked('git',['-C',repo,'worktree','add','-b',`mac/${id}`,cwd,baseSha],{timeoutMs:1200000});
  const taskFile=path.join(evidence,'tiny-task.md');
  fs.writeFileSync(taskFile,'In this temporary onboarding worktree only, create MAC_ONBOARD_OK.txt containing exactly MAC_ONBOARD_OK followed by a newline. Commit that one file. No other implementation, no child agents, no push, no deployment, no full test suite. Finish by saying MAC_ONBOARD_OK.');
  const codex=await executeCodex({cwd,taskFile,out:path.join(evidence,'tiny-codex'),timeoutMin:10});
  if(!codex.ok||await checked('git',['-C',cwd,'show','HEAD:MAC_ONBOARD_OK.txt'])!=='MAC_ONBOARD_OK')throw new Error('Tiny Codex task failed');
  if(!noClaude){
  const review=await run('claude',['-p','--output-format','json','--tools','','--strict-mcp-config','--mcp-config','{"mcpServers":{}}','--setting-sources','',
    '--model','sonnet','--max-turns','2'],{env:claudeEnv,cwd:kit,input:'REVIEW ONLY: this onboarding diff adds one file containing MAC_ONBOARD_OK. Review its safety. If there is no issue, reply exactly MAC_REVIEW_OK. No implementation or tools.',timeoutMs:120000});
  let reviewed;try{reviewed=JSON.parse(review.stdout.toString());}catch{}
  if(review.code!==0||review.timedOut||reviewed?.is_error||!String(reviewed?.result).includes('MAC_REVIEW_OK'))throw new Error('Separate Claude review account probe failed');
  atomicJSON(path.join(evidence,'claude-review.json'),{ok:true,reviewOnly:true,result:reviewed.result});
  }
  const chrome=await chromeSmoke({cwd,out:path.join(evidence,'chrome.json')});
  // 10/11: Safari WebDriver treo không hộp thoại (AllowRemoteAutomation chưa bật) ⇒ --no-safari để mở làn Mac; Safari chỉ cho kiểm lỗi iPhone, làm sau.
  const safari=process.argv.includes('--no-safari')?{skipped:true,why:'Safari remote automation not enabled yet (10/11)'}:await safariSmoke({cwd,out:path.join(evidence,'safari.json')});
  const release=await acquireGpu('Blender Metal onboarding',60000);
  let blender;
  try{
    const script=`import bpy,json; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices(); d=[x for x in p.devices if x.type=='METAL']; assert d, 'No Metal render device'; [(setattr(x,'use',x.type=='METAL')) for x in p.devices]; s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='GPU'; s.cycles.samples=1; s.render.resolution_x=32; s.render.resolution_y=32; s.render.resolution_percentage=100; bpy.ops.render.render(); print('BLENDER_METAL_OK '+json.dumps([x.name for x in d]))`;
    blender=await run(process.env.BLENDER_PATH,['--background','--factory-startup','--python-exit-code','1','--python-expr',script],{timeoutMs:180000});
    fs.writeFileSync(path.join(evidence,'blender-metal.log'),Buffer.concat([blender.stdout,blender.stderr]));
    if(blender.code!==0||blender.timedOut||!blender.stdout.toString().includes('BLENDER_METAL_OK'))throw new Error('Blender Metal render failed');
  }finally{release();}
  await checked('/bin/launchctl',['print',`gui/${process.getuid()}/vn.hpworld.caffeinate`],{timeoutMs:15000});
  const assertions=await checked('/usr/bin/pmset',['-g','assertions'],{timeoutMs:15000});if(!assertions.includes('caffeinate'))throw new Error('caffeinate assertion missing');
  const result={ok:true,at:new Date().toISOString(),baseSha,versions,codex:{ok:codex.ok},claude:noClaude?{skipped:true,why:'no Mac Claude account yet (10/11)'}:{reviewOnly:true,ok:true},chrome,safari,blenderMetal:true,caffeinate:true};
  atomicJSON(path.join(evidence,'verification.json'),result);
  if(process.argv.includes('--accept'))atomicJSON(path.join(kit,'ready.json'),result);
  return {...result,gateEnabled:process.argv.includes('--accept')};
}
// The public command has a finite wall-clock budget and kills its own process tree.
if(!process.argv.includes('--worker')){
  const controller=new AbortController(),abort=()=>controller.abort();process.once('SIGINT',abort);process.once('SIGTERM',abort);
  try{const r=await run(process.execPath,[fileURLToPath(import.meta.url),...process.argv.slice(2),'--worker'],{inherit:true,timeoutMs:1500000,signal:controller.signal});process.exitCode=r.timedOut?124:r.code;}
  finally{process.removeListener('SIGINT',abort);process.removeListener('SIGTERM',abort);}
}else verify().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.message);process.exitCode=1;});
