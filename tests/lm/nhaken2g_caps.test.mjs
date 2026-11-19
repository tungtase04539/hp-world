await import('../net/register.mjs');
// INTEG2: base 74882c498 (8844/8898/20220/23708 T0/T1/T2/T3, 6 calls) + NQFINAL d5c6fe756 Stage 1 (+49/+49/+61/+61) + NQFENCE1 abd896d2 (+549/+549/+613/+613, calls +1) + NQROOF1 ae9bd3d4c (-51/-51/-43/-43) + STAIRCAM1 5c6e475e5 (+120/+120/+372/+372) = 9511/9565/21223/24711, 7 calls (commit a688606f4, no windows); + NQWIN2 fe6ec1825 (+2864/+2864/+7259/+7259, calls +1 shared opaque opening atlas) - 105 at every tier (finishCampusMesh removes the D2 street-wall faces that lie in the plane of NQROOF1's parapet face above 7.82 m; D2_NDC_facade is the only feature whose delta differs) = 12270/12324/28377/31865; 8 calls. owner 19/11: campus shell integrity fixes; T1 cap 12324 + 150 = 12474; T3 exceeded 25000, cap 31865 + 500 = 32365.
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
  assert.equal(total,tier===3?322420:137495,'NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md) adds the two-storey D7-J1-D6 corridor link (+123 T3 / +51 T1 from 314140/134018); RIDGE1 removes 9 floating campus ridge caps (-36 T3 / -4 T1 from 314176/134022); CVHFLAG1 OFF removes only CVHKHU2 (10088/7628); re-measured upstream + CVHKHU2 + NQCLOCK + NQCAMPUS4B + NQCAMPUS4C + TRONG1F + ACTGEAR3 kiosk + NQGATE1 decisions 1/4 (+4231 T3 / +111 T1) + CVHKHU2GFUFU podium (+2 each tier) and actual queued flames; THCSNQ1 street gates reduce each tier by 14');
  assert.ok(total<=report.limit,`T${tier} LM + queued flames ${total} exceeds checker cap ${report.limit}`);
  assert.equal(report.limit,tier===3?340000:142000,'owner option A cap reaches the checker');
  console.log('NHAKEN2G_LEDGER '+JSON.stringify({tier,modules:report.total,flames,total,limit:report.limit,hvt:report.hvt.tris}));
});
