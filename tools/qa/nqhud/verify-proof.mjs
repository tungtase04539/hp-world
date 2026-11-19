// NQHUD1: audit the final recorded GPU evidence, not retired capture attempts.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const shared='/Users/macstudio/hp-world-work/jobs-out/HUD_SHARED',logs='/Users/macstudio/hp-world-work/jobs-out/NQHUD1';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const expected={pc:25,portrait:25,landscape:25,host:18,gift:6,flag:7,walk:1,controls:3,keyboard:1,'clap-hub':3,'clap-context':3,'phone-apps':6,wall:6};
const result={budgets:[],flows:[],baseControls:[],checks:0,pageErrors:0};
for(const folder of ['before-safe-day','before-night']){
  const x=read(shared+'/NQHUD1-'+folder+'/inventory.json');assert.deepEqual(x.errors,[]);assert.equal(x.runs.length,3);
  for(const run of x.runs){assert.equal(run.shots.length,6);assert.equal(run.actualTier,run.variant==='pc'?3:1);assert.match(run.renderer,/ANGLE Metal Renderer/);}
}
for(const theme of ['day','night']){
  const x=read(logs+'/budgets-'+theme+'.json');assert.equal(x.complete,true);assert.equal(x.pass,true);assert.deepEqual(x.errors,[]);
  result.budgets.push({theme,scenes:x.rows.length,maxPhoneTargets:Math.max(...x.rows.filter(r=>r.device!=='pc').map(r=>r.targets)),maxPcGroups:Math.max(...x.rows.filter(r=>r.device==='pc').map(r=>r.groups)),maxText:Math.max(...x.rows.map(r=>r.text))});
}
for(const [name,count] of Object.entries(expected)){
  const x=read(shared+'/NQHUD1-verified-'+name+'/inventory.json');assert.deepEqual(x.errors,[],name);
  let checks=0;
  for(const run of x.runs){
    assert.equal(run.actualTier,run.variant==='pc'?3:1);assert.match(run.renderer,/ANGLE Metal Renderer/);
    const rows=run.flows.filter(r=>Object.hasOwn(r,'ok'));assert.ok(rows.every(r=>r.ok),name+': '+run.variant);checks+=rows.length;
    for(const row of run.flows){
      if(/^timeline-.*-completed$/.test(row.name))assert.ok(row.text.some(r=>/3\/3/.test(r.text)&&/Kết quả|Saved/.test(r.text)),row.name);
      if(/^board-.*-submitted$/.test(row.name))assert.match(row.status,/Đã lưu|saved/i);
      if(name==='wall'&&row.name==='wall-context-submitted')assert.match(row.status,/Đã lưu|has been saved/);
    }
  }
  assert.equal(checks,count,name);result.checks+=checks;result.flows.push({name,checks,dist:x.dist,devices:x.runs.map(r=>r.variant)});
}
const base=read(shared+'/NQHUD1-base-controls/inventory.json');assert.deepEqual(base.errors,[]);assert.equal(base.runs.length,2);
for(const run of base.runs){const red=run.flows.find(r=>r.name==='controls-idle'&&r.ok===false);assert.ok(red,run.variant+' must be red on base');assert.match(red.error,/control faded|walking control missing/);result.baseControls.push({device:run.variant,error:red.error});}
const sheets=read(shared+'/NQHUD1-sheets.json');assert.ok(sheets.length>=50);assert.ok(sheets.every(row=>row.bytes<=2_000_000));result.sheets={count:sheets.length,maxBytes:Math.max(...sheets.map(row=>row.bytes))};
fs.writeFileSync(logs+'/proof-final.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
