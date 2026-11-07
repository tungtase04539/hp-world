import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {startWorldMeshes} from '../../js/v2/world_meshes.js';
import {shareI1StreetPrograms} from '../../js/v2/integration/world.js';

const tables=Object.fromEntries(['transit','transit_geo'].map(name=>[name,
  JSON.parse(fs.readFileSync(new URL(`../../content/v2/${name}.json`,import.meta.url)))]));

test('I1c low-tier G15 program sharing retains identical shaders, surfaces and streamed materials',()=>{
  for(const tier of [0,1,2]){
    let pos={x:0,z:0};const scene=new THREE.Scene();
    const producer=startWorldMeshes({tables,tier,scene,nowMs:()=>0,player:{pos:()=>pos}},
      {surfaceY:()=>0,pState:{pos:{y:0}}});
    const originals=new Map(),capture=()=>producer.root.traverse(o=>{
      if(!o.material||originals.has(o.material))return;
      const shader={vertexShader:'#include <common>\n#include <begin_vertex>',
        fragmentShader:'#include <common>\nfloat roughnessFactor = roughness;\nfloat metalnessFactor = metalness;\n#include <emissivemap_fragment>'};
      o.material.onBeforeCompile(shader);
      originals.set(o.material,{shader,key:o.material.customProgramCacheKey()});
    });
    // Visit authored positions to collect all producer classes, then stream
    // again after installing the integration seam.
    for(const row of producer.plan){pos=row.pose;producer.update();capture();}
    const low=[...originals].filter(([m])=>/^g15.street.(concrete|metal|soft|glass)$/.test(m.name));
    if(tier<=1){
      assert.equal(low.length,4);assert.equal(new Set(low.map(([,v])=>v.key)).size,4);
      assert.equal(new Set(low.map(([,v])=>JSON.stringify(v.shader))).size,1,'sharing must not collapse different shader source');
    }
    const shared=shareI1StreetPrograms(producer,tier);
    for(const row of producer.plan){pos=row.pose;shared.update();}
    for(const [material,original]of originals){
      const shader={vertexShader:'#include <common>\n#include <begin_vertex>',
        fragmentShader:'#include <common>\nfloat roughnessFactor = roughness;\nfloat metalnessFactor = metalness;\n#include <emissivemap_fragment>'};
      material.onBeforeCompile(shader);
      const atlas=tier<=1&&/^g15.street.(sign|emit)$/.test(material.name);
      if(atlas&&material.name==='g15.street.sign'){
        assert.equal(material.emissive.getHex(),0,'sign must stay unlit, including at night');
        assert.equal(material.emissiveMap,material.map);
        const emit=[...originals].find(([m])=>m.name==='g15.street.emit')[1];
        assert.deepEqual(shader,emit.shader,'atlas classes must compile identical source');
      }else assert.deepEqual(shader,original.shader);
      const sharedClass=tier<=1&&low.some(([m])=>m===material);
      assert.equal(material.customProgramCacheKey(),sharedClass?'g15-surface-opaque':atlas?'g15-surface-atlas':original.key);
    }
    shared.dispose();assert.equal(scene.children.length,0);
  }
});
