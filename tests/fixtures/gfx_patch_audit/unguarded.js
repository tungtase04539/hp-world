export const checked=(source,anchor,value)=>{
 return source.replace(anchor,value);
};
export function patch(shader){
 const anchor='float nxGuardedExposure=';
 shader.fragmentShader=checked(shader.fragmentShader,anchor,'float nxTint=1.0;\n'+anchor);
}
