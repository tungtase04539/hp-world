// QA-only host contract fixture. Sixteen cylinders, intentionally no Western chess rules.
export const available=true;
export async function createGame(host,{tableId}){
 const T=host.THREE,capacity=32,geo=new T.CylinderGeometry(.019,.025,.075,12).translate(0,.0375,0),mat=new T.MeshStandardMaterial({color:'#E8CD98',roughness:.6}),mesh=new T.InstancedMesh(geo,mat,capacity),group=new T.Group();group.add(mesh);mesh.frustumCulled=false;mesh.count=16;
 const position=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler(),scale3=new T.Vector3(),m=new T.Matrix4(),heights=new Float32Array(capacity).fill(.075),colour=new T.Color();
 const setKind=(slot,kind,side)=>{heights[slot]=kind==='k'?.115:.075;colour.set(side==='light'?'#E8CD98':'#4A2416');mesh.setColorAt(slot,colour);mesh.instanceColor.needsUpdate=true;};
 const pieceSet={apiVersion:1,object3d:group,style:'standing',capacity,setKind,
  setPose(slot,x,y,z,rx,ry,rz,scale,visible){position.set(x,y,z);e.set(rx,ry,rz);q.setFromEuler(e);scale3.set(visible?scale:0,visible?scale*heights[slot]/.075:0,visible?scale:0);m.compose(position,q,scale3);mesh.setMatrixAt(slot,m);},
  baseYaw:(_kind,side)=>side==='light'?0:Math.PI,heightOf:kind=>kind==='k'?.115:.075,radiusOf:()=>.025,commit(){mesh.instanceMatrix.needsUpdate=true;},dispose(){group.removeFromParent();mesh.dispose();geo.dispose();mat.dispose();}};
 let snapshot=null,started=false,turn='near',promotion=false;const grid={apiVersion:1,kind:'squares',surface:'fold',files:8,ranks:8,pitchM:.075,toFR:c=>[c%8,Math.floor(c/8)],fromFR:(f,r)=>r*8+f};
 function initial(){return Array.from({length:16},(_,i)=>({id:'fixture-'+i,kind:i%8===4?'k':'p',side:i<8?'light':'dark',cell:i<8?i:56+i-8}));}
 function set(pieces=initial()){snapshot={apiVersion:1,pieces,turn,last:null,check:null,result:null,moveNo:0};host.setPieces(pieces,{instant:true});}
 const game={apiVersion:1,id:'chess',grid,pieceSet,nearSide:'light',farSide:'dark',labels:{near:{vi:'Gỗ sáng',en:'Light wood'},far:{vi:'Ông cụ · Gỗ tối',en:'Elder · Dark wood'}},options:[],setOption(){},
  async start(){started=true;turn='near';set();},async resume(){set();return false;},snapshot:()=>snapshot,get started(){return started;},
  canSelect:cell=>started&&snapshot.pieces.some(p=>p.cell===cell&&p.side==='light'),targets(cell){return Array.from({length:64},(_,to)=>({to,capture:snapshot.pieces.some(p=>p.cell===to&&p.side==='dark'),captureCell:to})).filter(t=>t.to!==cell&&!snapshot.pieces.some(p=>p.cell===t.to&&p.side==='light'));},
  async move(from,to){const mover=snapshot.pieces.find(p=>p.cell===from),victim=snapshot.pieces.find(p=>p.cell===to);if(!mover)return {ok:false};let promote=null;if(promotion){promote=await host.pickPromotion(to,[['q','Hậu','Queen'],['r','Xe','Rook'],['b','Tượng','Bishop'],['n','Mã','Knight']].map(([kind,vi,en])=>({kind,label:{vi,en}})));if(promote==null)return {ok:false,error:'cancelled'};}await host.animateMove({pieceId:mover.id,from,to,capture:victim?{pieceId:victim.id,cell:to}:null,also:[],promote,check:null});snapshot={...snapshot,pieces:snapshot.pieces.filter(p=>p!==victim).map(p=>p===mover?{...p,cell:to,kind:promote||p.kind}:p),last:{from,to},moveNo:snapshot.moveNo+1};if(victim?.kind==='k'){snapshot.result={apiVersion:1,outcome:'win',reason:'checkmate',reasonText:{vi:'Chiếu hết',en:'Checkmate'},matingWord:{vi:'Chiếu hết!',en:'Checkmate!'},moves:snapshot.moveNo,kingCell:{near:4,far:to}};await host.result(snapshot.result);}return {ok:true};},
  async resign(){},clocks:()=>clock,async qaLoad(data){started=true;promotion=!!data.promotion;set(data.pieces||initial());return true;},tick(){},dispose(){pieceSet.dispose();}};
 const clock={near:null,far:null,running:null};return game;
}
