// Footprint parity test, shared by runtime collision and CPU boundary tests.
export function pointInRing(P,x,z){
  let inside=false;for(let i=0,j=P.length-1;i<P.length;j=i++){
    const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }return inside;
}
