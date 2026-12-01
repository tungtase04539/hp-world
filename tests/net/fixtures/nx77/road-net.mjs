// One immutable road source per child. Every traffic factory still owns a new
// graph/controller; the boot-time trafficContext is handed off only once.
let source;
export async function roadNet(){
  source||=(async()=>{
    const [{buildRoadNet},{ROADS_DT},{OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}]=await Promise.all([
      import('../../../../js/roadnet.js'),import('../../../../js/mapdata.js'),import('../../../../js/roadmarks.js'),
    ]);
    const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
    // These tests consume the complete junctions and surface queries, never the
    // renderer's vertex buffers. Drop those buffers before allocating a fleet.
    net.tiles.clear();return net;
  })();
  const net=await source,trafficContext=net.trafficContext;
  net.trafficContext=null;
  return {...net,trafficContext};
}
