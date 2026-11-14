// Independent separating-axis OBB oracle, including every interpolated body pose.
export function bodyOverlap(a,b){
  const shape=b=>({l:b.len?b.len/2:b.type==='walk'?.3:b.type==='car'?(b.kind==='van'||b.kind==='truck'?2.9:2.25):1.05,w:b.hw??(b.type==='walk'?.3:b.type==='car'?1:.48)});
  const A=shape(a),B=shape(b);
  const axes=[[Math.sin(a.h),Math.cos(a.h)],[Math.cos(a.h),-Math.sin(a.h)],
    [Math.sin(b.h),Math.cos(b.h)],[Math.cos(b.h),-Math.sin(b.h)]];
  const dx=b.x-a.x,dz=b.z-a.z;
  for(const [x,z]of axes){
    const ar=A.l*Math.abs(x*Math.sin(a.h)+z*Math.cos(a.h))+A.w*Math.abs(x*Math.cos(a.h)-z*Math.sin(a.h));
    const br=B.l*Math.abs(x*Math.sin(b.h)+z*Math.cos(b.h))+B.w*Math.abs(x*Math.cos(b.h)-z*Math.sin(b.h));
    if(Math.abs(dx*x+dz*z)>=ar+br-1e-8)return false;
  }
  return true;
}


// Between each pair of 50 ms observations, inspect the complete interpolated
// centre/yaw sweep at eight subdivisions, independently of runtime collision code.
export function sweptOverlap(beforeA,a,beforeB,b){
  const pose=(before,after,t)=>{
    let dh=after.h-before.h;while(dh>Math.PI)dh-=2*Math.PI;while(dh< -Math.PI)dh+=2*Math.PI;
    return {...after,x:before.x+(after.x-before.x)*t,z:before.z+(after.z-before.z)*t,h:before.h+dh*t};
  };
  for(let i=0;i<=8;i++)if(bodyOverlap(pose(beforeA,a,i/8),pose(beforeB,b,i/8)))return true;
  return false;
}
