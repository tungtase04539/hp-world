// Public OSM source, written outside the repository. No imagery or business names
// are shipped by process_osm --cityx. Keep this raw response for reproducibility.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const out=process.argv[2];if(!out)throw Error('Pass external output JSON path');
const box='20.8285,106.6598,20.8660,106.7210';
const query=`[out:json][timeout:120];(way["highway"~"^(primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|service|footway|path|living_street)$"](${box});way["leisure"~"^(park|garden)$"](${box});way["landuse"~"^(grass|meadow|forest|brownfield|construction)$"](${box});way["amenity"="parking"](${box}););out geom;`;
let last;
for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']){
  try{
    const r=await fetch(endpoint,{method:'POST',headers:{'User-Agent':'hp-world-3d/1.0 (educational geographic project)'},body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(150000)});
    if(!r.ok)throw Error(`OSM HTTP ${r.status}`);const raw=await r.text(),data=JSON.parse(raw);
    if(!data.elements?.length||data.remark)throw Error(data.remark||'Empty OSM response');
    fs.writeFileSync(out,raw);fs.writeFileSync(out+'.source.json',JSON.stringify({endpoint,query,at:new Date().toISOString(),sha256:createHash('sha256').update(raw).digest('hex'),elements:data.elements.length,license:'ODbL 1.0; OpenStreetMap contributors'},null,2)+'\n');
    console.log(JSON.stringify({file:out,elements:data.elements.length,bytes:Buffer.byteLength(raw)}));process.exit(0);
  }catch(e){last=e;console.error(endpoint,e.message);}
}throw last;
