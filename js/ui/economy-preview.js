import * as THREE from 'three';
import { makeN1Player } from '../n1_character.js';
// Isolated fitting room: never changes the live player or sends a network intent.
export function createFittingRoom(container, gender = 'male') {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(280,260); renderer.domElement.setAttribute('aria-label','360°');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35,280/260,.1,20);
  camera.position.set(0,1.05,3.7); camera.lookAt(0,.9,0);
  scene.add(new THREE.HemisphereLight(0xffffff,0x547b87,2.5));
  const light = new THREE.DirectionalLight(0xffffff,2); light.position.set(2,4,3); scene.add(light);
  const rig = makeN1Player({gender}); scene.add(rig.group); rig.blob.visible = false;
  container.append(renderer.domElement);
  let frame, last = performance.now(), walk = false, closed = false;
  function render(t) {
    if(closed) return;
    const dt=Math.min((t-last)/1000,.1); last=t;
    rig.animate(dt,walk?1:0,t/1000,walk?3:0);rig.tickN1(dt,0);rig.tickEmote(dt);
    renderer.render(scene,camera); frame=requestAnimationFrame(render);
  }
  frame=requestAnimationFrame(render);
  return { show: look => rig.setOutfit(look), rotate: angle => rig.group.rotation.y=angle*Math.PI/180,
    wave: () => rig.playEmote(1), walk: () => walk=!walk,
    dispose() {closed=true;cancelAnimationFrame(frame);rig.disposeN1();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();} };
}
