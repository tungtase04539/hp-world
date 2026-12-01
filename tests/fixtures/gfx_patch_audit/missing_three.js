export function patch(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <nxAbsentChunk>','float nxMissing=1.0;');
}
