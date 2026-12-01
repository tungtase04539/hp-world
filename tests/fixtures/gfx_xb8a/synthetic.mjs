// Self-made packed triangle soup; never contains a real horizon tile.
export function packed(){
 const n=12,b=new ArrayBuffer(4+18*n);new DataView(b).setUint32(0,n,true);
 new Float32Array(b,4,n*3).set([0,10,0,4,10,0,0,10,4, 0,0,0,4,10,0,4,0,0, 999,0,0,1000,80,0,1000,0,4, 0,8,0,4,8,0,0,8,4]);
 const normal=new Int8Array(b,4+12*n,3*n),col=new Uint8Array(b,4+15*n,3*n);
 for(let i=0;i<n;i++){normal.set(i<3||i>=9?[0,127,0]:[127,0,0],3*i);col.set(i<3?[121,81,51]:i>=9?[111,111,111]:[201,181,161],3*i);}return b;
}
export const hashInput={x:0,z:0,key:'synthetic',url:'fixture:packed'};
export const shader=()=>({uniforms:{},vertexShader:'#include <common>\nvoid main(){\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <worldpos_vertex>\n}',fragmentShader:'#include <common>\nvoid main(){\n#include <alphatest_fragment>\n#include <emissivemap_fragment>\n#include <fog_fragment>\n}'});
