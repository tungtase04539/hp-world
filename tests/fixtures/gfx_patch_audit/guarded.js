export const checked=(source,anchor,value)=>{
 if(source.indexOf(anchor)<0||source.indexOf(anchor)!==source.lastIndexOf(anchor))throw Error('missing or ambiguous anchor');
 return source.replace(anchor,value);
};
export function patch(shader){
 const anchor='float nxGuardedExposure=';
 shader.fragmentShader=checked(shader.fragmentShader,anchor,'float nxTint=1.0;\n'+anchor);
}
