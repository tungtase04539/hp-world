// These loader controls are synthetic; no graph, browser or GPU is constructed.
const metricsURL = new URL('../../../../tools/qa/traffic_wave_metrics.mjs', import.meta.url).href;
const graphURL = new URL('./graph.mjs', import.meta.url).href;
let importOnly = process.env.NX301_WAVE_IMPORT_ONLY === '1';
export function initialize(data) {
  if (data?.importOnly) importOnly = true;
}
const moduleSource = source => ({url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true});

export async function resolve(specifier, context, nextResolve) {
  if (context.parentURL !== metricsURL) return nextResolve(specifier, context);
  const world = ['../../js/roadnet.js', '../../js/mapdata.js', '../../js/roadmarks.js', '../../js/traffic_boxes.js'];
  if (importOnly && (world.includes(specifier) || specifier === 'node:fs' || specifier === 'node:fs/promises' || specifier.endsWith('/js/traffic_rules.js'))) {
    throw new Error('NX301_IMPORT_SIDE_EFFECT: ' + specifier);
  }
  if (specifier === '../../js/roadnet.js') return moduleSource(`
    import assert from 'node:assert/strict';
    import {syntheticGraph} from ${JSON.stringify(graphURL)};
    export function buildRoadNet(roads, deps) {
      assert.equal(roads.synthetic, true);
      assert.equal(deps.groundHeightNoDeck(), 2);
      assert.equal(deps.isWater(), false);
      assert.equal(deps.R, 1600);
      assert.deepEqual([deps.OSM_SIGNALS, deps.OSM_CROSSINGS, deps.MARKS], [[], [], []]);
      return {junctions: syntheticGraph(process.env.NX301_WAVE_FIXTURE)};
    }
  `);
  if (specifier === '../../js/mapdata.js') return moduleSource('export const ROADS_DT = {synthetic: true};');
  if (specifier === '../../js/roadmarks.js') return moduleSource('export const OSM_SIGNALS = [], OSM_CROSSINGS = [], ROAD_MARK_EVIDENCE = [];');
  if (specifier === '../../js/traffic_boxes.js') return moduleSource('export const compoundBoxes = junctions => junctions;');
  if (specifier.endsWith('/js/traffic_rules.js')) return moduleSource(`
    import {legacySignalPhase} from ${JSON.stringify(graphURL)};
    export const signalPhase = process.env.NX301_WAVE_BASELINE === 'zero-green'
      ? () => ({vehicle: 0}) : legacySignalPhase;
  `);
  return nextResolve(specifier, context);
}
