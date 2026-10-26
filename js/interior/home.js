import * as THREE from 'three';
import { furnitureById, footprint } from '../shared/home.js';
// No assets, shadows or postprocessing. Maximum 32 pieces + 9 residents.
export function createHomeScene() {
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xadc9c5);
  const camera=new THREE.PerspectiveCamera(45,1,.1,80);camera.position.set(15,17,20);camera.lookAt(5,0,4);
  scene.add(new THREE.HemisphereLight(0xfff8e9,0x68817d,1.2));
  const light=new THREE.DirectionalLight(0xffe4b1,1.2);light.position.set(1,8,4);scene.add(light);
  const resources=[],mats=new Map(),geometry=new THREE.BoxGeometry(1,1,1);resources.push(geometry);
  const material=color=>{if(!mats.has(color)){const m=new THREE.MeshStandardMaterial({color,roughness:.85});mats.set(color,m);resources.push(m);}return mats.get(color);};
  function box(parent,x,y,z,w,h,d,color){const m=new THREE.Mesh(geometry,material(color));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;}
  box(scene,5.5,-.15,4.5,12.2,.3,10.2,0xdac9aa);
  box(scene,5.5,1.6,-.6,12.2,3.2,.18,0xf5e6cb);box(scene,-.6,1.6,4.5,.18,3.2,10.2,0x96b9ac);
  box(scene,7,1.8,-.48,3,1.6,.1,0x456d74);box(scene,7,1.8,-.4,.08,1.6,.1,0xf7e8ca);box(scene,7,1.8,-.39,3,.08,.1,0xf7e8ca);
  box(scene,-.48,1.1,0,.1,2.2,1.1,0x8c6848);box(scene,-.39,1.1,.35,.12,.1,.1,0xf3ca6a);
  const lines=[];for(let x=-.5;x<12;x++)lines.push(x,.015,-.5,x,.015,9.5);for(let z=-.5;z<10;z++)lines.push(-.5,.015,z,11.5,.015,z);
  const gridGeometry=new THREE.BufferGeometry();gridGeometry.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));const gridMaterial=new THREE.LineBasicMaterial({color:0xb6a386});scene.add(new THREE.LineSegments(gridGeometry,gridMaterial));resources.push(gridGeometry,gridMaterial);
  const furnishings=new THREE.Group(),people=new THREE.Group();scene.add(furnishings,people);
  let signature='';
  let latestSnapshot=null;
  function update(snapshot){
    const key=JSON.stringify(snapshot.layout);if(key!==signature){signature=key;furnishings.clear();
      for(const p of snapshot.layout){const item=furnitureById(p.item);if(!item)continue;const f=footprint(p),g=new THREE.Group();g.position.set(p.x+(f.w-1)/2,0,p.z+(f.d-1)/2);g.rotation.y=-p.rotation*Math.PI/2;furnishings.add(g);
        if(item.id==='home_rug'){box(g,0,.025,0,item.w-.1,.035,item.d-.1,item.color);continue;}
        if(item.id==='home_plant'){box(g,0,.23,0,.5,.45,.5,0xb77848);box(g,0,.8,0,.6,.8,.6,item.color);continue;}
        const height=item.id==='home_shelf'?1.8:.5;
        if(item.seat){box(g,0,.46,0,item.w-.12,.16,item.d-.12,item.color);box(g,0,.85,-.36,item.w-.12,.7,.16,item.color);for(const x of [-item.w/2+.18,item.w/2-.18])for(const z of [-.3,.3])box(g,x,.2,z,.12,.4,.12,item.color);}
        else box(g,0,height/2,0,item.w-.12,height,item.d-.12,item.color);
        if(item.id==='home_shelf')for(let i=0;i<5;i++)box(g,-.7+i*.32,1.3,.48,.22,.5,.08,[0x427c7d,0xd4a95e,0xb65d51][i%3]);
      }
    }
    latestSnapshot=snapshot;
    people.clear();for(const [i,p] of snapshot.people.entries()){
      const g=new THREE.Group();g.userData.account=p.account_id;g.position.set(p.x,0,p.z);people.add(g);
      const seat=snapshot.layout.find(item=>item.item===p.seat);if(seat)g.rotation.y=-seat.rotation*Math.PI/2;
      box(g,0,p.seat ? .85 : 1.075,0,.46,.65,.32,i?0xd29466:0x427c7d);box(g,0,p.seat?1.38:1.605,0,.34,.36,.34,0xe5b78e);
      for(const x of [-.13,.13])if(p.seat){box(g,x,.57,.18,.17,.14,.5,0x36505d);box(g,x,.285,.43,.17,.57,.2,0x36505d);}else box(g,x,.375,0,.17,.75,.2,0x36505d);
    }
  }
  const size=new THREE.Vector2();
  function render(renderer,options={}){renderer.getSize(size);camera.aspect=size.x/size.y;const k=Math.max(1,.95/camera.aspect);camera.position.set(5.5+10*k,17*k,4.5+15.5*k);camera.lookAt(5.5,0,4.5);camera.fov=45;camera.near=.1;const first=options.fpv?.applyRoomCamera(camera,latestSnapshot?.people.find(p=>p.account_id===options.account));for(const actor of people.children){const head=actor.children[1];if(head)head.visible=!(first&&actor.userData.account===options.account);}camera.updateProjectionMatrix();renderer.setRenderTarget(null);renderer.render(scene,camera);}
  return {scene,camera,update,render,dispose(){for(const r of resources)r.dispose();scene.clear();}};
}
