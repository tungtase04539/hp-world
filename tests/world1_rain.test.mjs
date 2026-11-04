import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import * as weather from '../js/weatherfx.js';

if(process.env.WORLD1_RAIN_PROBE){
  assert.equal(typeof weather.rainParticleSpec,'function','rain specification must expose the actual rendered shaders');
  console.log(JSON.stringify(weather.rainParticleSpec()));
}else{
  test('all tiers preserve particle budgets, shelter space and lit depth-aware rain',()=>{
    const rows=[];
    for(const tier of [0,1,2,3]){
      const row=JSON.parse(execFileSync(process.execPath,['--import','./tests/net/register.mjs','tests/world1_rain.test.mjs'],{
        env:{...process.env,HP_TIER:String(tier),WORLD1_RAIN_PROBE:'1'},encoding:'utf8'}));rows.push(row);
      assert.equal(row.count,[200,800,2400,5000][tier]);assert.equal(row.splashCount,tier>=2?128:0);
      assert.match(row.vertexShader,/vRoofUV=clamp\(p.xz\/36\.\+\.5/,'shelter remains world offset / 36, regardless of spawn span');
      assert.match(row.vertexShader,/depthFade/);assert.match(row.fragmentShader,/vRainLight/);
      assert.match(row.vertexShader,/uLightColor/);assert.doesNotMatch(row.fragmentShader,/vec4\(\.32,\.40,\.48/);
      assert.match(row.fragmentShader,/#include <colorspace_fragment>/,'direct and composed render paths need the same color contract');
      if(tier>=2){
        const height=row.vertexShader.match(/p.y=uFloorBase\+floorMask.g\*63.75\+([\d.]+);/);
        assert.ok(height,'splash centre uses a fixed floor offset');assert.ok(+height[1]>.0&&+height[1]<=.08);
        assert.match(row.vertexShader,/floorMask.b/);assert.match(row.vertexShader,/uLamps/);
        assert.match(row.fragmentShader,/vSplashSquash/,'ground rings flatten with view angle');
      }
    }
    assert.ok(rows[1].spawnSize<rows[3].spawnSize);assert.equal(rows[1].spawnSize,24);
  });
}
