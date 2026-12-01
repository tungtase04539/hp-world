import fs from 'node:fs';
import path from 'node:path';
import {makeClient} from '../ai/meshy.mjs';
import {entries,spent,cost} from '../ai/oa_image_budget.mjs';
const root='C:/Users/Admin/hp-world-work/npc4';
const c=makeClient({root}),tasks=[...c.state().tasks.values()];
const images=entries().filter(r=>String(r.tag||'').startsWith('bulk:npc4_'));
const read=f=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')):null;
const characters=['P1','P2','P3','P4','P5','P6'].map(id=>({id,renderDevice:read(root+'/renders/'+id+'/render_device.json'),export:read(root+'/'+id+'_export.json'),motion:read(root+'/renders/'+id+'/motion.json'),video:fs.existsSync(root+'/video/'+id+'_dong_tac.mp4')?{file:root+'/video/'+id+'_dong_tac.mp4',bytes:fs.statSync(root+'/video/'+id+'_dong_tac.mp4').size}:null}));
const report={at:new Date().toISOString(),authorization:{meshCredits:600,imageUsd:8,push:false,release:false,runtimeIntegration:false},cost:{meshCreditsReservedOrConsumed:c.state().used,imageUsd:images.reduce((s,r)=>s+(r.usd??cost(r.usage)),0),imageCount:images.length,sharedImageUsdIncludingReservations:spent()},tasks:tasks.map(t=>({tag:t.tag,id:t.task_id,endpoint:t.endpoint,status:t.status,credits:t.consumed_credits??t.estimate})),characters,environment:read(root+'/final_environment.json'),mediaAudit:read(root+'/media_audit.json'),localMotionEdits:{P4:'gentle first half forward/reverse; analytic joint-head leg correction and baked foot orientation'},archiveAudit:read(root+'/archive_audit.json'),motionAudit:read(root+'/motion_audit.json'),gear:read(root+'/gear_manifest.json'),validation:read(root+'/validation.json'),acceptance:{humanBlindRecognition:'pending; no human results collected',contactAndFootSlip:'keyframes reviewed; 48-sample stationary foot range screening passed; full stance/contact acceptance pending',runtime:'not in scope; no integration/perf claim',presetCount:72,approvedPresetCount:0,contactSheet:root+'/pilot_contact.jpg'}};
if(report.cost.meshCreditsReservedOrConsumed>600||report.cost.imageUsd>8)throw Error('Authorized ceiling exceeded');
for(const ch of report.characters)if(ch.export)for(const e of ch.export.exports)e.bytes=fs.statSync(e.file).size;
fs.writeFileSync(root+'/PILOT_REPORT.json',JSON.stringify(report,null,2));
// Commit only compact sanitized data, not receipts, signed URLs, image bytes or API metadata.
const compact={...report,characters:characters.map(({motion,...ch})=>({...ch,motion:motion?{role:motion.role,secondary:motion.secondary,frames:motion.frames,fps:motion.fps}:null})),validation:report.validation?.map(({issues,...v})=>v)};
fs.mkdirSync('docs/npc4',{recursive:true});fs.writeFileSync('docs/npc4/PILOT_REPORT.json',JSON.stringify(compact,null,2)+'\n');
console.log(JSON.stringify({cost:report.cost,tasks:tasks.length,characters:characters.map(c=>({id:c.id,exported:!!c.export,video:!!c.video}))}));
