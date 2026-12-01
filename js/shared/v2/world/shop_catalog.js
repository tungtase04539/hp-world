import {validateRuleTable} from '../index.js';
import {validId} from '../ids.js';
import {SHOP_GEOMETRY_DATA_VERSION,SHOP_GEOMETRY_DATA,shopGeometryDataProblem} from '../../../v2/shop_geometry_data.js';
import {stallLotMap,stallSlots} from '../../../interior/special/layout.js';
import {DATA as MARKET} from '../../../interior/special/data_chosat.js';

export const SHOP_WORLD_SCHEMA = 'shop-world/1';
const fail=reason=>{throw TypeError('shop_world:'+reason);};
const keys=(value,expected)=>value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).sort().join(',')===[...expected].sort().join(',');

/** Compose ordinary G0 shops rows; geometry and prices never enter that schema.
 * Existing rows retain their identity. No caller data is mutated or frozen. */
export function composeShopWorldTables(tables,catalog,{data=SHOP_GEOMETRY_DATA}={}){
  if(SHOP_GEOMETRY_DATA_VERSION!==1||shopGeometryDataProblem(data))fail('geometry_data');
  if(validateRuleTable('shops',tables?.shops)!==true)fail('shops_schema');
  if(!keys(catalog,['schema','frontLots','stallDoorMap','sources'])||catalog.schema!==SHOP_WORLD_SCHEMA)fail('schema');
  const expectedSources={fronts:data.provenance.sources.find(s=>s.file==='fronts.json').sha256,
    cartHotspots:data.provenance.sources.find(s=>s.file==='cart_hotspots.json').sha256,layouts:MARKET.sourceHashes['layouts.json']};
  if(!keys(catalog.sources,Object.keys(expectedSources))||Object.entries(expectedSources).some(([k,v])=>catalog.sources[k]!==v))fail('source_identity');
  const shops=tables.shops,expectedFronts=new Map(data.fronts.map(f=>[f.id,f.zone]));
  if(!Array.isArray(catalog.frontLots)||catalog.frontLots.length!==expectedFronts.size)fail('front_count');
  const frontIds=new Set(),zones=new Map();
  for(const row of catalog.frontLots){
    if(!keys(row,['id','kind','zone'])||row.kind!=='front'||!expectedFronts.has(row.id)||
      expectedFronts.get(row.id)!==row.zone||frontIds.has(row.id))fail('front_row');
    frontIds.add(row.id);zones.set(row.zone,(zones.get(row.zone)??0)+1);
  }
  if(shops.counts.stalls!==150||shops.queue.stallZone!=='cho_sat'||zones.size!==8||
    Object.entries(shops.counts.frontsByZone).some(([zone,count])=>count!==15||zones.get(zone)!==count))fail('core_counts');
  const ids=new Set(),stalls=[];
  for(const row of shops.lots){
    if(!validId('lot',row.id)||ids.has(row.id))fail('duplicate_or_invalid_lot');
    ids.add(row.id);
    if(expectedFronts.has(row.id)){
      if(row.kind!=='front'||row.zone!==expectedFronts.get(row.id))fail('conflicting_front');
    }else if(/^lot\.k[1-8]\./.test(row.id)){
      if(row.kind!=='stall'||row.zone!==shops.queue.stallZone)fail('conflicting_core_lot');
      stalls.push(row);
    }
  }
  if(stalls.length!==shops.counts.stalls)fail('stall_count');
  const mapping=stallLotMap(shops),slots=stallSlots(),slotIds=new Set(slots.map(s=>s.slotId));
  if(slots.length!==150||slotIds.size!==150||mapping.byLot.size!==150||mapping.bySlot.size!==150||
    mapping.unmapped.length||[...mapping.bySlot.values()].some(id=>id===null)||
    !Array.isArray(catalog.stallDoorMap)||catalog.stallDoorMap.length!==150)fail('stall_bijection');
  const mappedLots=new Set(),mappedSlots=new Set();
  for(const row of catalog.stallDoorMap){
    if(!keys(row,['lotId','doorRef'])||mappedLots.has(row.lotId))fail('stall_reference');
    const slot=mapping.byLot.get(row.lotId);
    if(!slotIds.has(slot)||mappedSlots.has(slot)||row.doorRef!=='cho_sat_hall/'+slot)fail('stall_reference');
    mappedLots.add(row.lotId);mappedSlots.add(slot);
  }
  if(stalls.some(row=>!mappedLots.has(row.id)))fail('missing_stall_mapping');
  const lots=[...shops.lots,...catalog.frontLots.filter(row=>!ids.has(row.id)).map(row=>({...row}))];
  const result={...tables,shops:{...shops,lots}};
  if(validateRuleTable('shops',result.shops)!==true||new Set(lots.map(row=>row.id)).size!==lots.length||
    [...zones].some(([zone,count])=>lots.filter(row=>expectedFronts.has(row.id)&&row.zone===zone).length!==count))fail('composed_catalog');
  return result;
}
