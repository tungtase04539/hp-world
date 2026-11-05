export function patch(shader, computed) {
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nfloat hpFixture;');
 shader.fragmentShader=shader.fragmentShader.replace(/#include <map_fragment>/g,'vec4 hpFixtureMap;');
 shader.vertexShader=shader.vertexShader.replace('float hpFixture;','float hpFixture2;');
 shader.fragmentShader=shader.fragmentShader.replace(computed,'');
}
