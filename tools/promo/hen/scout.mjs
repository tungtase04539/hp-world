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
    ['night_bow',[97,44,-1061],[400,12,-1128],19.0,56],
    ['night_row',[37,32,-1036],[335,13,-1111],19.1,57],
    ['night_lamps',[-310,59,-992],[194,12,-1091],19.2,50],
    ['fleet_east',[990,190,-1308],[-51,5,-1054],19.1,54],
    ['fleet_high',[1120,310,-1290],[291,1,-1148],19.1,48],
    ['gold_boats',[-36,13,-998],[167,7,-1104],17.65,49],
    ['gold_west',[282,26,-1220],[-136,7,-1055],17.8,44],
    ['lone_ship',[-20,4,-1006],[-433,8,-1169],18.12,25],
    ['lone_east',[-24,3.5,-1011],[378,9,-1257],18.12,24],
    ['port_quay',[152.4,3.8,-981.1],[149.9,3.10,-985],14,50],
    ['pier', [bx-7,5,bz+7], [bx,2.7,bz-3],17.6,49],
    ['market',[mx-5,4.3,mz+5],[mx,3,mz],8,53],
    ['park',[-357.91,3.65,173.88],[-360.82,2.93,177.88],9.15,40],
  ];
  await page.evaluate(()=>__promoClock.engage(30));
  for (const [name,eye,look,hour,fov] of shots) {
    await page.evaluate(args=>{henStage.activate(...args); __hp.teleport(args[0][0],args[0][2]);},[eye,look,hour,fov]);
    for(let i=0;i<28;i++) await page.evaluate(()=>henStage.step());
    const png=Buffer.from(await page.evaluate(()=>henStage.still()),'base64');
    fs.writeFileSync(path.join(dir,name+'.png'),png);
  }
});
