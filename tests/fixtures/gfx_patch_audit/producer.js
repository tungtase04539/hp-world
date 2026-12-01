export const MAP_FRAGMENT=/* glsl */`
float nxGuardedExposure=1.0;
`;
export function produce(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',MAP_FRAGMENT);
}
