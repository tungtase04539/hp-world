// E3b (2026-11-05): một vùng giải toả cho bộ sinh và runtime. Trục/bãi cũ giữ nguyên;
// chỉ khoét footprint được pano_016–019 ủng hộ + lề 1,5 m. Không mở cả dải phố.
export const HD_A = [315, -809.5], HD_U = [0.9795, -0.2012], HD_N = [-0.2012, -0.9795], HD_L = 360;
// Nguồn bảng: tools/qa/e3b/candidate_support.mjs, missing.mjs kiểm lại trên base.
// floors: trung vị trọng số floorsSure (1 / 0,35), kẹp 1–4; c là tâm nguồn Overture.
// pts khớp lượng tử footprint cuối; curb chỉ ba footprint có ảnh nhưng nằm trong vỉa danh nghĩa.
export const HD_KEEP = [
  {"id":"b154c40a-ec59-4b3e-8f4d-6fa54070fa49","c":[514.5803,-868.2791],"floors":2,"style":"tube_old","near":2,"mid":7,"curb":false,"pts":[[521.4000244140625,-877.5999755859375],[505.70831298828125,-875.7531127929688],[507.6907653808594,-858.909423828125],[523.3824462890625,-860.7562866210938]]},
  {"id":"ebeef31a-d611-4577-afcd-44c164d1d9e5","c":[526.7769,-873.7026],"floors":1,"style":"tube_old","near":2,"mid":1,"curb":false,"pts":[[529.5999755859375,-868.5],[529.2255249023438,-879.0233154296875],[523.9288940429688,-878.8348388671875],[524.3033447265625,-868.3115234375]]},
  {"id":"3d3238c2-ccc5-4a56-bd70-fbc5327cf530","c":[547.0069,-873.8725],"floors":1,"style":"tube_old","near":4,"mid":2,"curb":false,"pts":[[558.4000244140625,-868.4000244140625],[555.2000122070312,-884.4000244140625],[535.9000244140625,-880.5],[538.7999877929688,-866.2999877929688],[535.5,-865.7000122070312],[536,-863.2999877929688]]},
  {"id":"92f64862-0f2d-4e27-b032-f0536ae2fb2d","c":[463.1068,-854.1953],"floors":3,"style":"tube","near":0,"mid":6,"curb":false,"pts":[[467.5,-848],[466.70001220703125,-861],[457.70001220703125,-860.5],[458.1000061035156,-853.5999755859375],[458.79998779296875,-850.5],[463.5,-850.7999877929688],[463.70001220703125,-847.2999877929688]]},
  {"id":"3fb39c35-ece5-4648-823e-cab9dfa54eff","c":[479.4018,-860.3815],"floors":3,"style":"tube_old","near":3,"mid":9,"curb":false,"pts":[[470.29998779296875,-850.0999755859375],[491.1000061035156,-854.2999877929688],[487.79998779296875,-871],[471,-867.7000122070312],[471.6000061035156,-864.7000122070312],[467.6000061035156,-863.9000244140625]]},
  {"id":"336f12fd-9a95-44c1-ba07-12f2e71bbad9","c":[490.3993,-874.6964],"floors":1,"style":"tube_old","near":0,"mid":2,"curb":false,"pts":[[488.79998779296875,-866.2000122070312],[497.3999938964844,-867.9000244140625],[494.3999938964844,-882.7000122070312],[482.79998779296875,-880.4000244140625],[484.79998779296875,-870.4000244140625],[487.79998779296875,-871]]},
  {"id":"4b26e8e6-9a99-4dba-8f01-d323434de613","c":[498.518,-883.5149],"floors":1,"style":"tube_old","near":0,"mid":2,"curb":false,"pts":[[497.3999938964844,-867.9000244140625],[505.531494140625,-869.513427734375],[499.6539611816406,-899.1359252929688],[491.5224609375,-897.5225219726562]]},
  {"id":"a37bcd1b-b6ed-41e3-b5e4-51ef790fa3c5","c":[448.1803,-864.9312],"floors":4,"style":"construction","near":0,"mid":5,"curb":false,"pts":[[459.29998779296875,-848.5],[450.8717041015625,-884.5272827148438],[437.1131896972656,-881.3085327148438],[445.5414733886719,-845.2813110351562]]},
  {"id":"629175d6-c087-49ad-bf84-3a9c9d8dde19","c":[351.4937,-837.9055],"floors":4,"style":"tube","near":0,"mid":2,"curb":false,"pts":[[348.29998779296875,-829],[358.0028991699219,-831.1115112304688],[354.5921325683594,-846.7847290039062],[344.88922119140625,-844.6731567382812]]},
  {"id":"79c395a0-4df8-46e1-a5d7-315e25bc2f90","c":[366.5696,-842.2837],"floors":3,"style":"tube_old","near":0,"mid":2,"curb":false,"pts":[[365,-836],[370.30743408203125,-836.9955444335938],[368.1393737792969,-848.553955078125],[362.8319396972656,-847.5584106445312]]}
];
export const hdAcross = (x,z) => { const dx=x-HD_A[0],dz=z-HD_A[1];return {along:dx*HD_U[0]+dz*HD_U[1],across:dx*HD_N[0]+dz*HD_N[1]}; };
function inside(P,x,z){let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
function distance(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);}
const inHole=(x,z)=>HD_KEEP.some(k=>inside(k.pts,x,z)||k.pts.some((p,i)=>distance(x,z,p,k.pts[(i+1)%k.pts.length])<=1.5+1e-7));
// keepHoles=false dành cho veto nhà SINH/nguồn không được duyệt: không lấp bãi bằng nhà mới.
export function clearedZone(x,z,keepHoles=true){
  const {along,across}=hdAcross(x,z);
  if(along < -10 || along > HD_L || across < 7 || across > 140)return false;
  if((x-636.5)**2+(z+894.7)**2 < 400)return false;
  return !(keepHoles&&inHole(x,z));
}
function cross(a,b,c,d){
  const orient=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  const ab0=orient(a,b,c),ab1=orient(a,b,d),cd0=orient(c,d,a),cd1=orient(c,d,b);
  return ab0*ab1<0&&cd0*cd1<0;
}
// Bề mặt đầy đủ: bắt cả trường hợp hộp bao một lỗ, hoặc cạnh đi xuyên lỗ dù bốn góc đứng ngoài.
export function hdKeepHit(P){
  return HD_KEEP.some(k=>P.some(p=>inside(k.pts,...p))||k.pts.some(p=>inside(P,...p))||P.some((a,i)=>{
    const b=P[(i+1)%P.length];return k.pts.some((c,j)=>{const d=k.pts[(j+1)%k.pts.length];return cross(a,b,c,d)||Math.min(distance(...a,c,d),distance(...b,c,d),distance(...c,a,b),distance(...d,a,b))<=1.5+1e-7;});
  }));
}
export function hdScatterBox(x,z,w,d,yaw=0,requireZone=true){
  const ca=Math.cos(yaw),sa=Math.sin(yaw),P=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([a,b])=>[x+ca*a+sa*b,z-sa*a+ca*b]);
  return (!requireZone||P.every(p=>clearedZone(...p)))&&!hdKeepHit(P);
}
