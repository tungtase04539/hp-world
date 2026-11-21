import fs from 'node:fs';
import path from 'node:path';
import {session} from './session.mjs';
const dir=path.resolve('E/scout');
fs.mkdirSync(dir,{recursive:true});
await session(360,640,new Set(),async page=>{
  const world = await page.evaluate(()=>henStage.survey());
  fs.writeFileSync(path.join(dir,'world.json'),JSON.stringify(world,null,2));
  console.log(JSON.stringify({quay:world.quay,pier:world.pier,market:world.marketSquare,nq:world.nq}));
  const [x,z]=world.quay, [bx,bz]=world.pier, [mx,mz]=world.marketSquare;
  const shots = [
    ['port_river',[x-160,88,z-145],[x-28,7,z-15],17.2,54],
    ['port_quay',[x-103,5,z+1],[x-32,9,z-41],16,60],
    ['port_west',[x-90,5,z+2],[x-145,4,z-13],18.3,53],
    ['market',[mx-5,4.3,mz+5],[mx,3,mz],8,53],
    ['park',[-357.91,3.65,173.88],[-360.82,2.93,177.88],9.15,40],
    ['tambac',[-982,34,260],[-1075,4,232],16,58],
    ['bridge',[bx+140,48,bz-95],[-55,20,-1275],18,54],
    ['pier',[bx-5,5,bz+10],[bx,2,bz-5],18.1,52],
    ['boat',[bx-6,3.2,bz-4],[bx,1.4,bz-9],18.8,51],
    ['school',[-233,8,303],[-237,5,254],9,57],
  ];
  await page.evaluate(()=>__promoClock.engage(30));
  for (const [name,eye,look,hour,fov] of shots) {
    await page.evaluate(args=>henStage.activate(...args),[eye,look,hour,fov]);
    for(let i=0;i<9;i++) await page.evaluate(()=>henStage.step());
    const png=Buffer.from(await page.evaluate(()=>henStage.still()),'base64');
    fs.writeFileSync(path.join(dir,name+'.png'),png);
  }
});
