import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {freezeData} from '../../../js/shared/v2/econ.js';

// NYFc left shops.json unchanged: its 150 stalls are the pre-overlay catalog.
// Pin the input recorded in docs/NX154_REPORT.md, without requiring Git history.
export const PRE_OVERLAY_SHOPS_SHA256='c296bf01ec43ca6c7bd176e88e9c6555775ab8c88d5663b74d0e9642f307c9f6';
export async function preOverlayShopTables(content){
  const source=fs.readFileSync(new URL('../../../content/v2/shops.json',import.meta.url),'utf8').replace(/\r\n/g,'\n');
  assert.equal(createHash('sha256').update(source).digest('hex'),PRE_OVERLAY_SHOPS_SHA256,
    'the original pre-overlay shops input must remain identical');
  const shops=await content.json('content/v2/shops.json');
  assert.deepEqual(shops,JSON.parse(source));
  assert.equal(shops.lots.length,150);
  assert.ok(shops.lots.every(row=>row.kind==='stall'));
  // Only the separate shop_world overlay changed these tables in NYFc.
  // Use the real loader/cache for all inputs and the actual raw shops input
  // for the saved-session fixture; current admission still uses full preflight.
  const {tables}=await content.preflight();
  return freezeData({...tables,shops});
}
