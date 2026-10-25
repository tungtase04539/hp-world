import assert from 'node:assert/strict';
import { test } from 'node:test';
import { footSurfaceLevel } from '../js/foot_surface.js';

const at = (patch = {}) => footSurfaceLevel({ ground: 2, deck: -Infinity, terrain: 2, ...patch });

test('pedestrian sole follows every rendered ground layer', () => {
  for (const [name, input, expected] of [
    ['grass', {}, 2], ['asphalt', { road: .11 }, 2.11],
    ['sidewalk', { road: .25 }, 2.25], ['kerb road side', { road: .11 }, 2.11],
    ['kerb pavement side', { road: .25 }, 2.25],
    ['lake promenade', { lake: true, road: .25 }, 2.27],
    ['lake street connector', { ground: 1.8, lakeJoinY: 2.244 }, 2.244],
    ['theatre plaza', { plaza: true }, 2.045],
    ['landmark step', { ground: 2.3, terrain: 2.3 }, 2.3],
    ['raised bridge', { deck: 7.4, road: .25 }, 7.4],
    ['sloping road', { ground: 2.18, terrain: 2.18, road: .11 }, 2.29],
  ]) assert.ok(Math.abs(at(input) - expected) < .000001, `${name}: ${at(input)} != ${expected}`);
});
