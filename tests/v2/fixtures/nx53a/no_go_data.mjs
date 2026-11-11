// Synthetic DTOs for the graph's required hard-failure path, not shop content.
export const SHOP_KIT_TYPES=Object.freeze(['blocked','oversized']);
export function getShopKitLayout(shopType,level){
  const room=shopType==='oversized'?{W:50,D:50,H:3}:{W:10,D:6,H:3};
  const entry={id:'entry',act:'enter',x:-1.2,y:0,z:3,yaw:90,o:{}};
  const trap={id:'trap',act:'station',x:8,y:0,z:3,yaw:0,o:{}};
  return {version:1,units:'m',yaw:'deg',shopType,designType:shopType,level,room,entry,
    points:[entry,trap],seats:[],solids:shopType==='blocked'?[{id:'block',x:0,z:0,w:10,d:6,yaw:0}]:[]};
}
