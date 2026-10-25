// Optional small OSM refresh; stores raw licensed source outside the code branch.
import fs from 'node:fs';
import path from 'node:path';
const target=process.argv[2];if(!target)throw Error('Usage: node tools/tiles/fetch_malls.mjs EXTERNAL_JSON');
const query='[out:json][timeout:30];nwr["shop"="mall"](20.82,106.65,20.87,106.74);out geom;';
const response=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'User-Agent':'HaiPhong3D-open-data/1.0','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(45000)});
if(!response.ok)throw Error(`Overpass ${response.status}`);
const text=await response.text(),data=JSON.parse(text);if(data.remark||!Array.isArray(data.elements))throw Error('Incomplete Overpass response');
fs.mkdirSync(path.dirname(path.resolve(target)),{recursive:true});fs.writeFileSync(target,text);console.log(JSON.stringify({elements:data.elements.length,bytes:Buffer.byteLength(text),target}));
