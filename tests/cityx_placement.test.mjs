// Independent payload audit: query triangle heights, including neighbouring
// cells, instead of trusting the generator's road/prop placement predicates.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {detailContext} from '../tools/cityx_detail.mjs';
import {auditCityxPlacement} from '../tools/qa/cityx_placement_audit.mjs';

test('no shipped prop or horizontal kerb cap occupies a visible carriageway, including tile boundaries',t=>{
  const dir=process.env.CITYX_DATA_DIR||new URL('../content/cityx/',import.meta.url);
  const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',typeof dir==='string'?new URL(`file:///${dir.replaceAll('\\','/')}/`):dir)));
  const read=file=>fs.readFileSync(typeof dir==='string'?`${dir}/${file}`:new URL(file,dir));
  const audit=auditCityxPlacement({manifest,readTile:row=>JSON.parse(gunzipSync(read(row.file)))});
  t.diagnostic(`NX255_PLACEMENT_AUDIT ${JSON.stringify({...audit,rss:process.memoryUsage().rss,maxRSS:process.resourceUsage().maxRSS})}`);
  assert.equal(audit.violations.props,0,`${audit.violations.props} props on carriageway: ${JSON.stringify(audit.samples)}`);
  assert.equal(audit.violations.curbs,0,JSON.stringify(audit.samples));
  assert.deepEqual(audit.samples,[]);
  assert.equal(audit.checked.tiles,manifest.tiles.length);
  assert.ok(audit.checked.curbs>100,'retain safe kerbs');
});

test('actual widened and foreign carriageways block props and kerbs even outside OSM lumen',()=>{
  const ctx=detailContext({roads:[],alleys:[],buildings:[],height:()=>2,isWater:()=>false,nearJunction:()=>false,
    roadTriangles:[[[100,2,100],[120,2,100],[100,2,120]]]});
  assert.equal(ctx.blocked(105,105,.3),true);assert.equal(ctx.blocked(90,90,.3),false);
  assert.equal(ctx.carriagewayCrosses([90,105],[120,105],.13),true,'crossing with both endpoints outside');
  assert.equal(ctx.carriagewayCrosses([90,90],[120,90],.13),false);
});
