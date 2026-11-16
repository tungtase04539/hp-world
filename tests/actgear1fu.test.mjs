await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {mountGearBag}=await import('../js/hobby/gear_bag.js');
const {GEAR_STALLS}=await import('../js/shared/gear_shops.js');
const {MARKET,ownsGear}=await import('../js/shared/life2.js');
const {waterSD}=await import('../js/terrain.js');
const {ROADS_DT}=await import('../js/mapdata.js');
const {polyDistance,segmentDistance}=await import('../tools/gen_kite_spots.mjs');
class Element {
 constructor(tag,doc){Object.assign(this,{tagName:tag,doc,children:[],dataset:{},attrs:{},style:{},className:'',classList:{add(){}},value:'',listeners:{},isConnected:true});}
 set textContent(value){this.value=String(value);this.children=[];}
 get textContent(){return this.value+this.children.map(row=>row.textContent).join('');}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 prepend(...nodes){this.children.unshift(...nodes);}
 replaceChildren(...nodes){this.value='';this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 addEventListener(k,v){this.listeners[k]=v;}
 focus(){this.doc.activeElement=this;}
 scrollIntoView(){}
 getContext(){return new Proxy({},{get:()=>()=>{}});}
}
const all=node=>[node,...node.children.flatMap(all)];
function fixture(t,mode){
 const doc={createElement(tag){return new Element(tag,this);}};
 const before=Object.getOwnPropertyDescriptor(globalThis,'document');globalThis.document=doc;t.after(()=>Object.defineProperty(globalThis,'document',before));
 const host=doc.createElement('main'),using={rod:'life2_rod',bait:'life2_bait_cam',kite:'life2_kite_giay'};
 const shop=mode==='shop'?GEAR_STALLS[0]:MARKET;
 const view=mountGearBag(host,{game:{pState:{pos:{...shop.door||shop}}},mode,params:{shop:shop.id},count:()=>0,owns:id=>ownsGear(id,0),equip:()=>using,setEquip(){},command:async()=>null,balance:()=>40000,shopOptions:()=>({stallsLive:true}),directions(){}});
 t.after(()=>view.dispose());return host;
}
test('ACTGEAR1FU shop has one name, one place-distance line and no repeated category heading',t=>{
 const host=fixture(t,'shop'),nodes=all(host),headings=nodes.filter(n=>n.tagName==='h3');
 assert.deepEqual(headings.map(n=>n.textContent),[GEAR_STALLS[0].vi]);
 const meta=nodes.find(n=>n.className==='gear-shop-meta gear-muted');
 assert.ok(meta,'a single meta line accompanies the shop name');assert.match(meta.textContent,/ · 0 m$/);
 const tabs=nodes.filter(n=>n.tagName==='button'&&'aria-pressed' in n.attrs);
 assert.equal(tabs.filter(n=>n.attrs['aria-pressed']==='true').length,1);
});
test('ACTGEAR1FU bag keeps the name and ownership chips together, leaving only actions at the right',t=>{
 const host=fixture(t,'bag'),row=all(host).find(n=>n.dataset.item==='life2_rod');
 const words=all(row).find(n=>n.className==='gear-words'),actions=all(row).find(n=>n.className==='gear-actions');
 assert.match(words.textContent,/Cần tre mộc.*Mặc định.*Đang dùng/);assert.equal(actions.textContent,'');
 assert.equal(all(host).filter(n=>n.className==='gear-equipped').length,0,'equipped status is already in the item row');
});
function nearestRoad(p){
 let best=null,d=Infinity;
 for(const road of ROADS_DT)for(let i=1;i<road.pts.length;i++){
  const a=road.pts[i-1],b=road.pts[i],distance=segmentDistance(p.x,p.z,a,b);if(distance>=d)continue;d=distance;
  const dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz||1)));
  best={x:a[0]+dx*u,z:a[1]+dz*u};
 }return best;
}
test('ACTGEAR1FU regenerated doors have six clear metres to a road and Tam Bac is on the bank',()=>{
 const stall=GEAR_STALLS.find(s=>s.id==='gs_song_tam_bac');assert.ok(waterSD(stall.x,stall.z)<=25,'Tam Bac stall must be within 25 m of water');
 const child=spawnSync(process.execPath,['tools/gear_shop_obstacles.mjs'],{encoding:'utf8',timeout:120000,maxBuffer:32*1024*1024});assert.equal(child.status,0,child.stderr);
 const obstacles=JSON.parse(child.stdout);
 for(const shop of GEAR_STALLS){
  const road=nearestRoad(shop),length=Math.hypot(road.x-shop.door.x,road.z-shop.door.z);assert.ok(length>=6,shop.id+' approach length');
  for(let step=0;step<=Math.ceil(length/.2);step++){
   const t=step/Math.ceil(length/.2),x=shop.door.x+(road.x-shop.door.x)*t,z=shop.door.z+(road.z-shop.door.z)*t;
   assert.ok(waterSD(x,z)>=1.2,shop.id+' walkable land');
   for(const obstacle of obstacles)if(Math.abs(obstacle.poly[0][0]-x)<25&&Math.abs(obstacle.poly[0][1]-z)<25)assert.ok(polyDistance(obstacle.poly,x,z)>=1.2,shop.id+' '+obstacle.kind+' blocks door line');
  }
 }
});
test('ACTGEAR1FU sign grows to readable dimensions, has a warm strip and keeps three batches without lights',async t=>{
 const THREE=await import('../lib/three.module.js'),{createGearStalls}=await import('../js/hobby/gear_stall.js'),paint=[];
 const before=Object.getOwnPropertyDescriptor(globalThis,'document');t.after(()=>Object.defineProperty(globalThis,'document',before));
 globalThis.document={createElement(){return {getContext(){return {fillStyle:'',fillRect(x,y,w,h){paint.push({color:this.fillStyle,w,h});},fillText(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};}};}};
 const scene=new THREE.Scene(),view=createGearStalls({scene,surfaceY:()=>2},GEAR_STALLS,{tier:1});t.after(()=>view.dispose());view.update(GEAR_STALLS[0].x,GEAR_STALLS[0].z);
 const labels=scene.getObjectByName('gear_stall_labels');labels.geometry.computeBoundingBox();const size=labels.geometry.boundingBox.getSize(new THREE.Vector3());
 assert.ok(size.x>=1.49&&size.y>=.44,'readable 1.5 x 0.45 m panel');
 assert.ok(paint.some(row=>row.h>0&&row.h<8&&row.w>=256&&row.color!=='#F4E9CF'),'small luminous warm strip in the sign atlas');
 assert.equal(scene.children.length,3);assert.equal(scene.children.some(n=>n.isLight),false);assert.equal(view.stats().drawCalls,3);assert.ok(view.stats().trianglesPerStall<=900);
});
