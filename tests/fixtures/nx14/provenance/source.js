// Source-only fixture: the offline resolver must never execute this module.
if(globalThis.__NX14_RUNTIME_PROBE)throw new Error('NX14 runtime shader import is forbidden');
export const PREFIX = 'float ';
export const NAME = 'projectMarker';
export const GLSL = `${PREFIX}${NAME}`;
export const CHUNKS = ['vec3 secondMarker;', 'float otherMarker;'];
export function prior(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', GLSL);
}
