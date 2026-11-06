import test from 'node:test';
import assert from 'node:assert/strict';
import { deltaE2000, uvDensity } from '../tools/qa/gfx/xb9_audit.mjs';
test('XB9 audit uses CIEDE2000 reference pair and checks both UV density axes',()=>{
 assert.ok(Math.abs(deltaE2000([50,2.6772,-79.7751],[50,0,-82.7485])-2.0425)<.0001);
 const b={p:[0,0,0,2,0,0,0,2,0],u:[0,0,.5,0,0,.5],i:[0,1,2]};
 assert.equal(uvDensity(b,4).badAreaShare,0);
 const stretched={...b,u:[0,0,1,0,0,.25]};
 assert.equal(uvDensity(stretched,4).badAreaShare,1,'area-preserving stretch is still authored UV');
 assert.equal(uvDensity({...b,u:[0,0,0,0,0,0]},4).badAreaShare,1,'collapsed UV is not metre density');
});
