import fs from 'node:fs';
import {openGame,args} from './launch.mjs';
const a=args(),out=a.get('out','C:/Users/Admin/hp-world-work/phaseD/fix-lamps-ref/after');
const g=await openGame({port:a.get('port','10082'),quality:a.get('quality','full'),seed:20261025});
try {
  await g.cleanUI();
  await g.pg.evaluate(()=>{const h=window.__hp;h.setTime(.2);h.teleport(-187,112,-1.36,.03,.1);});
  await g.pg.waitForTimeout(1500);
  await g.pg.screenshot({path:out+'/source-string-on.png'});
  const toggled=await g.pg.evaluate(()=>{
    const found=[];
    window.__hp.scene.traverse(o=>{
      const variant=o.name==='props_furniture'?4:o.name==='props_lamp_glow'?3:null;
      if(variant===null)return;
      const original=o.material, material=original.clone();
      material.onBeforeCompile=shader=>{
        original.onBeforeCompile(shader);
        shader.vertexShader=shader.vertexShader.replace('transformed *= propGate();',
          `transformed *= propGate(); if(abs(iVar-${variant}.0)<.5) transformed=vec3(0.0);`);
      };
      material.customProgramCacheKey=()=>original.customProgramCacheKey()+'-hide-string-'+variant;
      o.material=material;found.push({mesh:o.name,variant});
    });
    return found;
  });
  await g.pg.waitForTimeout(1500);
  await g.pg.screenshot({path:out+'/source-string-off.png'});
  fs.writeFileSync(out+'/source-toggle.json',JSON.stringify({toggled,errors:g.errors,tier:g.tier,gpu:g.gpu},null,2));
  if(g.errors.length||toggled.length!==2)process.exitCode=1;
}finally{await g.close();}
