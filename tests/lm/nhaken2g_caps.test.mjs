await import('../net/register.mjs');
const {default:test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const root=fileURLToPath(new URL('../../',import.meta.url));

function run(args,tier,prefix) {
  const r=spawnSync(process.execPath,args,{cwd:root,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:120000,maxBuffer:8<<20});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  const line=r.stdout.split('\n').find(s=>s.startsWith(prefix));
  assert.ok(line,'missing '+prefix+' from real producer');
  return JSON.parse(line.slice(prefix.length));
}

for(const tier of [3,1])test(`NHAKEN2G T${tier}: checker cap admits the complete LM and queued-flame ledger with HVT separate`,()=>{
  const report=run(['tools/lm_check.mjs','--tier',String(tier),'--machine'],tier,'A11_JSON ');
  const hook=run(['--import','./tests/net/register.mjs','tests/lm/nx142_wave3_register.test.mjs','--hook-probe'],tier,'NX142_HOOK ');
  assert.equal(hook.plants.length,1,'THCSNQ2 queues no tree; Tran Phu retains one');
  assert.ok(hook.plants.every(([kind,,,options])=>kind==='phuong'&&options.variant===0&&options.exact===1));
  const flames=hook.plants.length*(tier===3?1056:562),total=report.total+flames;
  assert.ok(report.modules.nhaken,'pavilion is included in the real inventory');
  assert.equal(report.total,Object.values(report.modules).reduce((n,m)=>n+m.tris,0),'all opt-in modules counted without removal credit');
  assert.ok(report.hvt.tris>0);assert.equal(report.hvt.countedInLandmarks,false);
  assert.equal(total,tier===3?314551:134165,'NQFINAL owner 19/11: long hips, seated caps, shell ceilings, upper-wall junctions and supported gable boundaries with WALLGAME add 411 T3 / 147 T1 to pinned base 0e29e30 ledger 314140/134018; RIDGE1, CVHFLAG1 OFF, NQGATE1 and THCSNQ1 remain included; global caps unchanged');
  assert.ok(total<=report.limit,`T${tier} LM + queued flames ${total} exceeds checker cap ${report.limit}`);
  assert.equal(report.limit,tier===3?340000:142000,'owner option A cap reaches the checker');
  console.log('NHAKEN2G_LEDGER '+JSON.stringify({tier,modules:report.total,flames,total,limit:report.limit,hvt:report.hvt.tris}));
});
