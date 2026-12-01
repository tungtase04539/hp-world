// Self-authored QA cases. No runtime installer or production mapping defaults.
import { createStevedoreProps } from '../../../../js/jobs4/port/stevedore_props.js';
import { createCraneProps } from '../../../../js/jobs4/port/crane_props.js';
import { createPilotProps } from '../../../../js/jobs4/port/pilot_props.js';
import { createWelderProps } from '../../../../js/jobs4/port/welder_props.js';
import { createTruckProps } from '../../../../js/jobs4/port/truck_props.js';
import { stevedorePlugin } from '../../../../js/shared/v2/jobs/port/stevedore.js';
import { cranePlugin } from '../../../../js/shared/v2/jobs/port/crane.js';
import { pilotPlugin } from '../../../../js/shared/v2/jobs/port/pilot.js';
import { welderPlugin } from '../../../../js/shared/v2/jobs/port/welder.js';

export const consumers = Object.freeze({ stevedore: createStevedoreProps, crane: createCraneProps,
  pilot: createPilotProps, welder: createWelderProps, truck: createTruckProps });
export const profiles = Object.freeze(['T0', 'T1', 'T2M', 'T2', 'T3']);
// Probe-only NX03 mappings: concrete fenders are QA inputs, not approved art.
export const materialIds = Object.freeze({
  'prop.container_paint': 'XD2-F10-12/f12_kiosk_container_neutral',
  'veh.rubber': 'XD5/road_concrete_slab_a',
  'ground.concrete_yard': 'XD5/road_concrete_slab_a',
});
export function makeTasks(jobsTable) {
  const crane = structuredClone(cranePlugin.makeTask(1818, 'tho_ca', { jobsTable }));
  crane.orders = crane.orders.slice(0, 1); crane.cellGuides = true;
  return {
    stevedore: stevedorePlugin.makeTask(18, 'tho_ca', { jobsTable }),
    crane,
    pilot: pilotPlugin.makeTask(18, 'tho_ca', { jobsTable: jobsTable.rows, gameHour: 21,
      weather: { kind: 'fog' }, scenario: { vesselKind: 'feeder_120' } }),
    welder: welderPlugin.makeTask(18, 'tho_ca', { jobsTable, gameHour: 21 }),
    truck: [{ x: -3, z: 0, width: 3 }, { x: 3, z: 0, width: 3 }],
  };
}
export function canvasFixture() {
  const commands = [], state = {}, gradient = () => ({ addColorStop(...args) { commands.push(['addColorStop', ...args]); } });
  const ctx = new Proxy(state, {
    get(t, key) {
      if (key === 'createRadialGradient' || key === 'createLinearGradient') return (...args) => { commands.push([key, ...args]); return gradient(); };
      if (key === 'measureText') return s => ({ width: String(s).length * 10 });
      return (...args) => commands.push([key, ...args]);
    },
    set(t, key, value) { commands.push([key, typeof value === 'object' ? 'gradient' : value]); t[key] = value; return true; },
  });
  return { width: 0, height: 0, commands, getContext: () => ctx };
}
export function drawables(root) { const out = []; root.traverse(o => { if (o.isMesh || o.isLine || o.isPoints) out.push(o); }); return out; }
export function census(root) {
  const objects = drawables(root);
  return { calls: objects.length, tris: objects.filter(m => m.isMesh).reduce((n, m) => n +
    (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1), 0) };
}
