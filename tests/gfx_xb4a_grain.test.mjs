import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createClouds } from '../js/gfx/sky/clouds.js';
import { createCloudShadow } from '../js/gfx/sky/cloud_shadow.js';
import { sunDirectionAt } from '../js/gfx/sky/tod.js';
const baseline=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb4a/fallback_baseline.json',import.meta.url)));

test('XB4aFUFU fallback reduces high frequency energy while retaining eye-level edges and smooth fades',t=>{
  const sun=sunDirectionAt(15.5,278),size=256;
  for(const previous of baseline.rows){
    const {profile,seed}=previous,c=createClouds({profile,seed});
    try{
      c.update({weather:{state:'cloudy'}});const sh=createCloudShadow({clouds:c,profile});sh.update({sunDir:sun});
      const data=Float64Array.from({length:size*size},(_,i)=>c.sample((i%size+.5)/size,(Math.floor(i/size)+.5)/size));
      let energy=0;
      for(let y=0;y<size;y++)for(let x=0;x<size;x++)energy+=Math.abs(4*data[y*size+x]-data[y*size+(x+1)%size]-data[y*size+(x+size-1)%size]-data[(y+1)%size*size+x]-data[(y+size-1)%size*size+x]);
      energy/=data.length;
      // Pinhole ground intersections match the four cardinal pedestrian views.
      let bestEdges=0;const tangent=Math.tan(65*Math.PI/360);
      // GFX2FIXbR: coherent clouds can cover the entire old 600m C8 window.
      // Observe the same pedestrian rays at positions across the 6000m tile.
      for(const [offsetX,offsetZ]of [[0,0],[-2000,0],[-1000,0],[1000,0],[2000,0],[0,-2000],[0,-1000],[0,1000],[0,2000]])for(const [cx,cz]of [[0,300],[300,0],[0,-300],[-300,0]])for(const row of [16,64,128,192,224,240,248,252]){
        const fy=(2*(row+.5)/512-1)*tangent,distance=-1.7/fy;if(distance>6000)continue;
        const fx=-cx/300,fz=-cz/300;let edges=0,last;
        for(let x=0;x<512;x++){
          const sideways=(2*(x+.5)/512-1)*tangent,wx=cx+distance*(fx-sideways*fz),wz=cz+distance*(fz+sideways*fx);
          if(Math.abs(wx)>1000||Math.abs(wz)>1000){last=undefined;continue;}
          const mask=sh.sample(wx+offsetX,wz+offsetZ,sun).mask>=.5;if(last!==undefined&&mask!==last)edges++;last=mask;
        }
        bestEdges=Math.max(bestEdges,edges);
      }
      c.update({weather:{state:'clear'}});let last,maxStep=0;
      for(let second=0;second<=60;second++){
        c.update({dt:second?1:0,weather:{state:'showers',from:'clear',transitionStart:0,transitionEnd:60000,now:second*1000}});
        let mean=0;for(let y=0;y<16;y++)for(let x=0;x<16;x++)mean+=c.sample((x+.5)/16,(y+.5)/16)/256;
        if(last!==undefined)maxStep=Math.max(maxStep,Math.abs(mean-last));last=mean;
      }
      t.diagnostic(JSON.stringify({profile,seed,meanAbsLaplacian:energy,baseline:previous.meanAbsLaplacian,bestEdges,maxStep}));
      assert.ok(energy<previous.meanAbsLaplacian*.8,`${profile}/${seed}: ${energy} vs ${previous.meanAbsLaplacian}`);
      assert.ok(bestEdges>=2,`${profile}/${seed}: ${bestEdges} edges`);assert.ok(maxStep<=.05);
    }finally{c.dispose();}
  }
});
