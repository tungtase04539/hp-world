import { ACTOR_LOOK } from './look_data.js';
/** Whole include lines only. Duplicate/missing anchors are a contract error. */
export function insertActorChunk(source, chunk, code, after = true) {
  const re = new RegExp('^[ \\t]*#include <' + chunk + '>[ \\t]*$', 'gm');
  if (source.match(re)?.length !== 1) throw Error('xb7: expected exactly one <' + chunk + '>');
  return source.replace(re, line => after ? line + '\n' + code : code + '\n' + line);
}
export const CONTACT_VERTEX_PARS_GLSL = /* glsl */`
// xb7:contact:vertex:pars
varying float xb7_contactY;
`;
export const CONTACT_FRAGMENT_PARS_GLSL = /* glsl */`
// xb7:contact:pars:fragment
varying float xb7_contactY;
uniform vec2 xb7_contact;
`;
export const CONTACT_FRAGMENT_GLSL = /* glsl */`
// xb7:contact:fragment
reflectedLight.indirectDiffuse *= mix(xb7_contact.y, 1.0, smoothstep(0.0, xb7_contact.x, xb7_contactY));
`;
export const CONTACT_KIT_VERTEX_GLSL = '// xb7:contact:height\nxb7_contactY = kitP.y;';
export const CONTACT_SKINNED_VERTEX_GLSL = '// xb7:contact:height\nxb7_contactY = transformed.y;';
export function contactOcclusionPatch(kind) {
  if (kind !== 'kit' && kind !== 'skinned') throw Error('xb7: invalid contact kind ' + kind);
  const uniforms = { xb7_contact: { value: [ACTOR_LOOK.contact.heightM, ACTOR_LOOK.contact.minIndirect] } };
  return {
    id: 'xb7-contact-' + kind, cacheKey: 'xb7-contact:v1:' + kind, uniforms,
    appliesTo: m => !!(m?.isMeshStandardMaterial || m?.isMeshLambertMaterial || m?.isMeshPhongMaterial || m?.isMeshPhysicalMaterial),
    transform(shader) {
      if (shader.fragmentShader.includes('// xb7:contact:fragment\n')) return;
      let vertex = insertActorChunk(shader.vertexShader, 'common', CONTACT_VERTEX_PARS_GLSL);
      vertex = insertActorChunk(vertex, 'project_vertex', kind === 'kit' ? CONTACT_KIT_VERTEX_GLSL : CONTACT_SKINNED_VERTEX_GLSL, false);
      let fragment = insertActorChunk(shader.fragmentShader, 'common', CONTACT_FRAGMENT_PARS_GLSL);
      fragment = insertActorChunk(fragment, 'aomap_fragment', CONTACT_FRAGMENT_GLSL, false);
      shader.vertexShader = vertex; shader.fragmentShader = fragment;
      Object.assign(shader.uniforms, uniforms);
    },
  };
}
