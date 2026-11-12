export function reinsert(shader){
 const anchor='float nxGuardedExposure=';
 shader.fragmentShader=shader.fragmentShader.replace(anchor,'float nxOther=1.0;\n'+anchor);
}
