// Import-map adapter for the camera session only. The live installer still builds,
// colours and updates every lamp and headlight using the city's own implementation.
export * from '/js/gfx/light/lightgrid.js?city';
import {createLightGrid as cityGrid} from '/js/gfx/light/lightgrid.js?city';
import {lampActivity} from '/js/gfx/light/lamps.js';

export const filmPower = {L:1, W:1, lamps:[]};
export let gridEvidence;
export function createLightGrid(options) {
  const grid=cityGrid(options), set=grid.setSources, update=grid.update;
  let lights=[], shops=[], warmed=[];
  grid.setSources = sources => {
    lights=sources.lamps??lights;shops=sources.spill??shops;
    warmed=lights.map(lamp=>lampActivity({sunEl:-30,realSeconds:180,lamp}));
    set(sources);
  };
  grid.update = frame => {
    // index.js has just restored the physical lampActivity and cityActivity.
    // Apply the take here, before the live grid hashes and splats these sources.
    for (const [i,lamp] of lights.entries()) {
      const local=filmPower.lamps.find(p=>Math.hypot(p.x-lamp.x,p.z-lamp.z)<2.4);
      // Match the native grid to the legacy night exposure used on the film camera.
      lamp.intensity=.085*warmed[i].intensity*(local?.k??filmPower.L);
      lamp.on=lamp.intensity>0;
      lamp.color=local?.color??warmed[i].color;
    }
    for(const shop of shops)shop.intensity=filmPower.W;
    if(filmPower.distantTraffic&&frame.headlights){
      const [x,z,radius]=filmPower.distantTraffic;
      const sources=frame.headlights.sources.filter(p=>Math.hypot(p.x-x,p.z-z)>=radius);
      return update({...frame,headlights:{sources}});
    }
    return update(frame);
  };
  gridEvidence={lights:()=>lights, shops:()=>shops, sample:(x,y,z)=>grid.sample(x,y,z),info:grid.info};
  return grid;
}
