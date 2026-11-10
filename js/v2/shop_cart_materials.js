import * as THREE from 'three';
import {SHOP_CART_LOOK} from './shop_cart_data.js';

// One owner per cart; no street material cache or shader hook is borrowed.
export function createShopCartMaterials(){
  const materials=new Map();let disposed=false;
  try{
    for(const [token,params]of Object.entries(SHOP_CART_LOOK.materials)){
      const transparent=params.opacity<1;
      const material=new THREE.MeshStandardMaterial({...params,vertexColors:true,
        transparent,depthWrite:!transparent,side:THREE.DoubleSide});
      material.name='shop-cart/'+token;if(!transparent)material.forceSinglePass=true;
      materials.set(token,material);
    }
  }catch(error){for(const material of materials.values())material.dispose();throw error;}
  return Object.freeze({materials,dispose(){
    if(disposed)return;disposed=true;
    for(const material of materials.values())material.dispose();
    materials.clear();
  }});
}
