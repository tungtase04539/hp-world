import {freezeData} from '../econ.js';
import {extZones} from '../zones.js';

export function worldRegionAccess(registry, flags) {
  const release = {doson: flags?.doson === true};
  const zones = extZones(registry, release);
  return freezeData({zonesExt: structuredClone(registry), flags: release, zoneIds: Array.isArray(zones) ? zones.map(zone => zone.id) : []});
}
