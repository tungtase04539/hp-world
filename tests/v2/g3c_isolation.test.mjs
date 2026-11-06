import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const root=new URL('../../',import.meta.url);
// SHA-256 of the dormant G3a bytes delivered with G3c. No branch name, object
// database, working-tree diff or git executable is needed to compute actuals.
const dormant={
  'js/shared/v2/jobs/port/common.js':'a715cebee34e9fab7a436b9413f4a3623aa6076290a0b787fb2fc082db8c9c64',
  'js/shared/v2/jobs/port/design.js':'a7fe5833de85c7223c17a5ecad751f4666fd7ff06667c211bdfed3ff33dd2b21',
  'js/jobs4/port/frame.js':'1bc0c9c46e71cef32536ca86977fc264d3bb20f1a64b3b59b1dddc50cf174cdd',
  'js/jobs4/port/props.js':'e92fcaf757f054ec6890cb37ebb9f9a8b9cda5d189d99e3e67100d494d23fd17',
  'tools/qa/g3a_shots.mjs':'b36142e9159fec90b505e1bad6b223a39c1e588224a863b21f6c0f389426c5fb',
  'tools/qa/g3a_stage.html':'7ef2e7a41d08a2f3c791ab5a1871df3e5c8399ad228b559dd7424c6324ccc2c4',
  'tools/v2/gen_g3_design.mjs':'e439fe7e346b859735151aaf9596631cb48e59be681df8d228f9a5bfd7859445',
  'css/v2/port.css':'52956c05a90c69803289445ef562a3981cf4096b58029b16a6d2b9ca948be2fa',
  'content/v2/jobs_port.json':'153f2d0021df3cefc1435d6caa5e150ffc4bb0b74505e059d9cda17cdd856af5'
};
test('G3c is not imported by the default entry points or Pages manifest',()=>{
  for(const p of ['index.html','js/main.js','js/v2/registry.js','js/phone/v2_apps.js','tools/pages_manifest.json']){
    assert.doesNotMatch(fs.readFileSync(new URL(p,root),'utf8'),/["'][^"'\n]*port\/crane/,p);
  }
});
test('G3c leaves dormant G3a files byte-identical to the delivered baseline',t=>{
  if(!fs.existsSync(new URL('.git',root))){t.skip('Git metadata absent in this source export');return;}
  for(const [p,expected] of Object.entries(dormant)){
    assert.equal(createHash('sha256').update(fs.readFileSync(new URL(p,root))).digest('hex'),expected,p);
  }
});
