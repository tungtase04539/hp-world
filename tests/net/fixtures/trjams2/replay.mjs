import {Scene,PerspectiveCamera} from 'three';
import {buildRoadNet} from '../../../../js/roadnet.js';
import {ROADS_DT} from '../../../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../../../js/roadmarks.js';
import {setTrafficClock} from '../../../../js/traffic_rules.js';

let serial=0;
export async function replay(center,cell) {
  const key=serial++;
  // Match the frozen CD6 harness, including its enumeration fleet and consumed
  // prepared context. Production owner signals are deliberately left intact.
  const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,
    OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
  const clock={now:0};setTrafficClock(()=>clock.now*1000);
  const world={groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net};
  const enumeration=await import(`../../../../js/traffic.js?trjams2-enumeration=${key}`);
  const initial=enumeration.createTraffic(new Scene(),world);
  const module=await import(`../../../../js/traffic.js?cd6bubble=${cell}&trjams2=${key}`);
  const scene=new Scene(),traffic=module.createTraffic(scene,world);
  const player={x:center[0],z:center[1],y:100};
  const camera=new PerspectiveCamera(70,16/9,.1,2000);
  camera.position.set(player.x,170,player.z+20);camera.lookAt(player.x,2,player.z);
  return {traffic,scene,camera,player,clock,initial,net,
    step(tick){clock.now=tick*.05;traffic.update(.05,clock.now,player,camera.position,camera);}};
}
