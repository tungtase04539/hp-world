// Read the planning input that the live street subsystem receives at startup.
export * from '/js/gfx/street/place.js?city';
import {placeStreet as planCity} from '/js/gfx/street/place.js?city';
let input,profile;
export function placeStreet(data,options){
  if(!input){input=data;profile=options?.profile;}
  return planCity(data,options);
}
export function scoutBollards(){
  if(!input)throw Error('Missing live street input');
  const plan=planCity(input,{profile});
  return plan.items.filter(row=>row.item==='bollard')
    .map(row=>({side:row.side,id:row.id,...row.pose}))
    .sort((a,b)=>Math.hypot(a.x+24,a.z-70)-Math.hypot(b.x+24,b.z-70));
}
