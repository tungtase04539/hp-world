import { actorLook } from './gfx/actors/look.js';
// Actor-only fill: preserve texture colour without changing street exposure or sky lighting.
export function actorMaterial(material) {
  if ('envMapIntensity' in material) material.envMapIntensity = 0.85;
  if (material.emissive) {
    material.emissive.setRGB(1, 1, 1);
    material.emissiveMap = material.map;
    material.emissiveIntensity = 0.085;
  }
  actorLook()?.applySkinned(material);
  return material;
}
